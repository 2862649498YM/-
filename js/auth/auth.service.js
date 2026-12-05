/* Account service: register / login / logout with encrypted-at-rest profiles.
   Security model (client-only demo, not a production identity provider):

   - Password verifier: PBKDF2-SHA256, 310,000 iterations, per-user random salt.
     Only the verifier is stored; the password itself never is.
   - Profile encryption: the same PBKDF2 output is 512 bits. The first 256 bits
     become the stored verifier; the second 256 bits are used as an AES-GCM key
     to encrypt {name, email}. The stored verifier cannot decrypt the profile.
   - Lookup index: SHA-256(normalized email). Plaintext email/name are never
     written to localStorage.
   - Session: memory-only for the lifetime of the page (12h cap). A reload signs
     the user out; the encrypted account record survives so login still works.
   - Failure lockouts live in sessionStorage and are keyed by the email hash, not
     by plaintext email.

   Limitations: a static site cannot protect against a compromised browser or a
   malicious extension, and cannot provide cross-device accounts. See
   docs/security.md for the full threat model and SQL-injection policy. */
(function () {
  "use strict";

  var USERS_KEY = "tc.auth.users";
  var FAILS_KEY = "tc.auth.fails";
  var STORE_VERSION = 2;

  var ITERATIONS = 310000;
  var MIN_ITERATIONS = 100000;
  var MAX_ITERATIONS = 1000000;
  var SESSION_TTL = 12 * 60 * 60 * 1000;
  var MAX_FAILS = 5;
  var LOCK_MS = 60 * 1000;
  var GLOBAL_FAIL_CAP = 20;
  var GLOBAL_LOCK_MS = 2 * 60 * 1000;
  var MAX_PW = 128;
  var MAX_EMAIL = 254;
  var MAX_NAME = 40;

  var WEAK_LIST = [
    "12345678", "123456789", "1234567890", "password", "password1", "password123",
    "qwerty123", "qwertyuiop", "abc12345", "abcd1234", "11111111", "88888888",
    "admin123", "admin1234", "iloveyou", "letmein1", "welcome1", "a1234567"
  ];

  var listeners = [];
  var session = { user: null, expiresAt: 0 };
  var memoryFails = {};

  /* ---------- Storage (localStorage: encrypted records; sessionStorage: locks) ---------- */

  function readJSON(store, key, fallback) {
    try {
      var raw = store.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (e) {
      return fallback;
    }
  }

  function writeJSON(store, key, value) {
    try {
      store.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function isRecord(value) {
    return (
      value &&
      typeof value === "object" &&
      value.v === STORE_VERSION &&
      typeof value.id === "string" &&
      typeof value.emailHash === "string" &&
      typeof value.salt === "string" &&
      typeof value.verifier === "string" &&
      typeof value.profile === "object" &&
      value.profile &&
      typeof value.profile.iv === "string" &&
      typeof value.profile.data === "string"
    );
  }

  function readUsers() {
    var list = readJSON(localStorage, USERS_KEY, []);
    if (!Array.isArray(list)) return [];
    var clean = list.filter(isRecord);
    /* Old plaintext-schema records are dropped on sight. The one-time cleanup
       already removes them, but this keeps a stale tab from resurrecting PII. */
    if (clean.length !== list.length) writeJSON(localStorage, USERS_KEY, clean);
    return clean;
  }

  function writeUsers(list) {
    return writeJSON(localStorage, USERS_KEY, list);
  }

  function failsMap() {
    var parsed = readJSON(sessionStorage, FAILS_KEY, null);
    if (parsed && typeof parsed === "object") return parsed;
    return memoryFails;
  }

  function saveFails(map) {
    memoryFails = map;
    writeJSON(sessionStorage, FAILS_KEY, map);
  }

  /* ---------- Encoding / crypto ---------- */

  function toB64(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }

  function fromB64(str) {
    var s = atob(str);
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  function subtle() {
    return window.crypto && window.crypto.subtle ? window.crypto.subtle : null;
  }

  function randomBytes(length) {
    var buf = new Uint8Array(length);
    window.crypto.getRandomValues(buf);
    return buf;
  }

  function randomSalt() {
    return toB64(randomBytes(16));
  }

  function sameHash(a, b) {
    if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  function sha256B64(text) {
    var api = subtle();
    if (!api) return Promise.resolve(null);
    try {
      return api
        .digest("SHA-256", new TextEncoder().encode(text))
        .then(function (buffer) {
          return toB64(new Uint8Array(buffer));
        })
        .catch(function () {
          return null;
        });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  /* 512 bits: first half verifies the password, second half encrypts the profile.
     Storing the verifier therefore does not disclose the encryption key. */
  function derivePair(password, saltB64, iterations) {
    var api = subtle();
    if (!api) return Promise.resolve(null);

    try {
      var enc = new TextEncoder();
      return api
        .importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"])
        .then(function (key) {
          return api.deriveBits(
            {
              name: "PBKDF2",
              salt: fromB64(saltB64),
              iterations: iterations,
              hash: "SHA-256"
            },
            key,
            512
          );
        })
        .then(function (bits) {
          var bytes = new Uint8Array(bits);
          return {
            verifier: toB64(bytes.subarray(0, 32)),
            keyBytes: bytes.slice(32, 64)
          };
        })
        .catch(function () {
          return null;
        });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  function importAesKey(keyBytes) {
    return subtle().importKey("raw", keyBytes, { name: "AES-GCM" }, false, [
      "encrypt",
      "decrypt"
    ]);
  }

  function encryptProfile(profile, keyBytes) {
    var api = subtle();
    if (!api) return Promise.resolve(null);

    try {
      var iv = randomBytes(12);
      return importAesKey(keyBytes)
        .then(function (key) {
          return api.encrypt(
            { name: "AES-GCM", iv: iv },
            key,
            new TextEncoder().encode(JSON.stringify(profile))
          );
        })
        .then(function (cipher) {
          return { iv: toB64(iv), data: toB64(new Uint8Array(cipher)) };
        })
        .catch(function () {
          return null;
        });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  function decryptProfile(cipher, keyBytes) {
    var api = subtle();
    if (!api || !cipher || typeof cipher.iv !== "string" || typeof cipher.data !== "string") {
      return Promise.resolve(null);
    }

    try {
      return importAesKey(keyBytes)
        .then(function (key) {
          return api.decrypt(
            { name: "AES-GCM", iv: fromB64(cipher.iv) },
            key,
            fromB64(cipher.data)
          );
        })
        .then(function (buffer) {
          var profile = JSON.parse(new TextDecoder().decode(buffer));
          return profile && typeof profile === "object" ? profile : null;
        })
        .catch(function () {
          return null;
        });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  /* ---------- Validation ---------- */

  function normalizeEmail(value) {
    if (window.Security) return window.Security.normalizeEmail(value);
    return String(value || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().toLowerCase().slice(0, MAX_EMAIL);
  }

  function sanitizeName(value) {
    if (window.Security) return window.Security.sanitizeText(value, MAX_NAME);
    return String(value || "")
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, MAX_NAME);
  }

  function checkEmail(email) {
    if (window.Security) return window.Security.isEmail(email);
    var value = normalizeEmail(email);
    return value.length > 3 && value.length <= MAX_EMAIL && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  }

  function checkPassword(pw) {
    if (typeof pw !== "string" || pw.length < 8 || pw.length > MAX_PW) return false;
    if (!/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw)) return false;
    return WEAK_LIST.indexOf(pw.toLowerCase()) === -1;
  }

  function safeIterations(value) {
    return (
      typeof value === "number" &&
      isFinite(value) &&
      value >= MIN_ITERATIONS &&
      value <= MAX_ITERATIONS
    );
  }

  /* ---------- Failure lockouts (session-only, hash-keyed) ---------- */

  var GLOBAL_KEY = "__global";

  function lockLeft(emailHash) {
    var rec = failsMap()[emailHash];
    if (!rec || !rec.until) return 0;
    var left = rec.until - Date.now();
    return left > 0 ? left : 0;
  }

  function globalLockLeft() {
    var rec = failsMap()[GLOBAL_KEY];
    if (!rec || !rec.until) return 0;
    var left = rec.until - Date.now();
    return left > 0 ? left : 0;
  }

  function noteFail(emailHash) {
    var now = Date.now();
    var map = failsMap();

    var rec = map[emailHash] || { count: 0, until: 0 };
    rec.count += 1;
    if (rec.count >= MAX_FAILS) {
      rec.count = 0;
      rec.until = now + LOCK_MS;
    }
    map[emailHash] = rec;

    var g = map[GLOBAL_KEY] || { count: 0, until: 0, since: now };
    if (now - g.since > 10 * 60 * 1000) {
      g.count = 0;
      g.since = now;
    }
    g.count += 1;
    if (g.count >= GLOBAL_FAIL_CAP) {
      g.count = 0;
      g.since = now;
      g.until = now + GLOBAL_LOCK_MS;
    }
    map[GLOBAL_KEY] = g;

    saveFails(map);
  }

  function clearFails(emailHash) {
    var map = failsMap();
    if (!map[emailHash]) return;
    delete map[emailHash];
    saveFails(map);
  }

  /* ---------- Session (memory only) ---------- */

  function publicUser(record, profile) {
    return {
      id: record.id,
      email: String(profile.email || ""),
      name: String(profile.name || ""),
      createdAt: Number(record.createdAt) || Date.now()
    };
  }

  function current() {
    if (!session.user) return null;
    if (session.expiresAt && session.expiresAt <= Date.now()) {
      session.user = null;
      session.expiresAt = 0;
      return null;
    }
    return session.user;
  }

  function startSession(record, profile) {
    session.user = publicUser(record, profile);
    session.expiresAt = Date.now() + SESSION_TTL;
    emit();
    return true;
  }

  function resetMemory() {
    session.user = null;
    session.expiresAt = 0;
    emit();
  }

  function emit() {
    var user = current();
    listeners.forEach(function (fn) {
      try {
        fn(user);
      } catch (e) {
        /* One bad subscriber must not affect the others. */
      }
    });
  }

  function normalizeInput(input) {
    var value = input && typeof input === "object" ? input : {};
    return {
      name: value.name,
      email: value.email,
      password: typeof value.password === "string" ? value.password : ""
    };
  }

  /* ---------- Register ---------- */

  function register(input) {
    var data = normalizeInput(input);
    var email = normalizeEmail(data.email);
    var name = sanitizeName(data.name);
    var password = data.password;
    var localPart = email.split("@")[0];

    if (!checkEmail(email)) return Promise.resolve({ ok: false, code: "INVALID_EMAIL" });
    if (!name) return Promise.resolve({ ok: false, code: "NAME_REQUIRED" });
    if (!checkPassword(password) || password.toLowerCase() === localPart) {
      return Promise.resolve({ ok: false, code: "WEAK_PASSWORD" });
    }
    if (!subtle()) return Promise.resolve({ ok: false, code: "CRYPTO_UNAVAILABLE" });

    return sha256B64(email)
      .then(function (emailHash) {
        if (!emailHash) return { ok: false, code: "CRYPTO_UNAVAILABLE" };

        var users = readUsers();
        if (
          users.some(function (u) {
            return u.emailHash === emailHash;
          })
        ) {
          return { ok: false, code: "EMAIL_TAKEN" };
        }

        var salt = randomSalt();
        return derivePair(password, salt, ITERATIONS).then(function (pair) {
          if (!pair) return { ok: false, code: "CRYPTO_UNAVAILABLE" };

          var profile = { name: name, email: email };
          return encryptProfile(profile, pair.keyBytes).then(function (cipher) {
            if (!cipher) return { ok: false, code: "CRYPTO_UNAVAILABLE" };

            var record = {
              v: STORE_VERSION,
              id: "u_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
              emailHash: emailHash,
              salt: salt,
              verifier: pair.verifier,
              iterations: ITERATIONS,
              profile: cipher,
              createdAt: Date.now()
            };

            /* Re-read before writing so another tab cannot create a duplicate. */
            var latest = readUsers();
            if (
              latest.some(function (u) {
                return u.emailHash === emailHash;
              })
            ) {
              return { ok: false, code: "EMAIL_TAKEN" };
            }

            latest.push(record);
            if (!writeUsers(latest)) return { ok: false, code: "STORAGE_UNAVAILABLE" };
            startSession(record, profile);
            return { ok: true, user: publicUser(record, profile) };
          });
        });
      })
      .catch(function () {
        return { ok: false, code: "CRYPTO_UNAVAILABLE" };
      });
  }

  /* ---------- Login ---------- */

  function login(input) {
    var data = normalizeInput(input);
    var email = normalizeEmail(data.email);
    var password = data.password;

    if (!checkEmail(email)) return Promise.resolve({ ok: false, code: "INVALID_EMAIL" });
    if (!password || password.length > MAX_PW) {
      return Promise.resolve({ ok: false, code: "INVALID_CREDENTIALS" });
    }
    if (!subtle()) return Promise.resolve({ ok: false, code: "CRYPTO_UNAVAILABLE" });

    var globalLeft = globalLockLeft();
    if (globalLeft > 0) {
      return Promise.resolve({ ok: false, code: "LOCKED", waitMs: globalLeft });
    }

    return sha256B64(email).then(function (emailHash) {
      if (!emailHash) return { ok: false, code: "CRYPTO_UNAVAILABLE" };

      var left = lockLeft(emailHash);
      if (left > 0) return { ok: false, code: "LOCKED", waitMs: left };

      var user = readUsers().filter(function (u) {
        return u.emailHash === emailHash;
      })[0];

      var salt = user ? user.salt : randomSalt();
      var iterations = user && safeIterations(user.iterations) ? user.iterations : ITERATIONS;

      return derivePair(password, salt, iterations).then(function (pair) {
        if (!pair) return { ok: false, code: "CRYPTO_UNAVAILABLE" };

        if (!user || !sameHash(pair.verifier, user.verifier)) {
          noteFail(emailHash);
          return { ok: false, code: "INVALID_CREDENTIALS" };
        }

        return decryptProfile(user.profile, pair.keyBytes).then(function (profile) {
          if (!profile || normalizeEmail(profile.email) !== email) {
            noteFail(emailHash);
            return { ok: false, code: "INVALID_CREDENTIALS" };
          }

          clearFails(emailHash);
          startSession(user, profile);
          return { ok: true, user: publicUser(user, profile) };
        });
      });
    }).catch(function () {
      return { ok: false, code: "CRYPTO_UNAVAILABLE" };
    });
  }

  function logout() {
    resetMemory();
  }

  function onChange(fn) {
    if (typeof fn !== "function") return function () {};
    listeners.push(fn);
    return function () {
      listeners = listeners.filter(function (item) {
        return item !== fn;
      });
    };
  }

  window.Auth = {
    register: register,
    login: login,
    logout: logout,
    current: current,
    onChange: onChange,
    resetMemory: resetMemory,
    checkEmail: checkEmail,
    checkPassword: checkPassword
  };
})();
