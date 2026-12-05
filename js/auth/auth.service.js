/* 账号服务：注册 / 登录 / 退出 / 会话恢复。
   密码用 PBKDF2-SHA256 加盐派生后存储，不落明文；会话有有效期，过期自动失效。

   局限（别把它当生产后端）：账号库只在本机 localStorage，换设备或清缓存即丢失，
   也无法做找回密码与服务端吊销。要跨端真实账号，需接入服务端或云服务身份模块。 */
(function () {
  var USERS_KEY = "tc.auth.users";
  var SESSION_KEY = "tc.auth.session";
  var FAILS_KEY = "tc.auth.fails";

  var ITERATIONS = 310000;
  var SESSION_TTL = 7 * 24 * 60 * 60 * 1000;
  var MAX_FAILS = 5;
  var LOCK_MS = 60 * 1000;
  var GLOBAL_FAIL_CAP = 20;
  var GLOBAL_LOCK_MS = 2 * 60 * 1000;
  var MIN_PW = 8;
  var MAX_PW = 128;
  var MAX_EMAIL = 254;

  /* 常见弱口令，命中直接拒；不做复杂度评分，规则太细反而逼用户写便签 */
  var WEAK_LIST = [
    "12345678", "123456789", "1234567890", "password", "password1", "password123",
    "qwerty123", "qwertyuiop", "abc12345", "abcd1234", "11111111", "88888888",
    "admin123", "admin1234", "iloveyou", "letmein1", "welcome1", "a1234567"
  ];

  var listeners = [];

  /* ---------- 存储 ---------- */

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (e) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      /* 隐私模式或配额满：写不进去必须让上层知道，不能假装成功 */
      return false;
    }
  }

  function readUsers() {
    var list = readJSON(USERS_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function publicUser(u) {
    return u ? { id: u.id, email: u.email, name: u.name, createdAt: u.createdAt } : null;
  }

  function emit() {
    var user = current();
    listeners.forEach(function (fn) {
      try {
        fn(user);
      } catch (e) {
        /* 单个订阅者出错不该影响其他订阅者 */
      }
    });
  }

  /* ---------- 编码 ---------- */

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

  function randomSalt() {
    var buf = new Uint8Array(16);
    window.crypto.getRandomValues(buf);
    return toB64(buf);
  }

  /* 同步长度后逐字节异或累加，避免提前返回泄露前缀匹配长度 */
  function sameHash(a, b) {
    if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  function derive(password, saltB64, iterations) {
    var api = subtle();
    if (!api) return Promise.resolve(null);
    var enc = new TextEncoder();
    return api
      .importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"])
      .then(function (key) {
        return api.deriveBits(
          { name: "PBKDF2", salt: fromB64(saltB64), iterations: iterations, hash: "SHA-256" },
          key,
          256
        );
      })
      .then(function (bits) {
        return toB64(new Uint8Array(bits));
      });
  }

  /* ---------- 校验 ---------- */

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase().slice(0, MAX_EMAIL);
  }

  function checkEmail(email) {
    var value = normalizeEmail(email);
    return value.length <= MAX_EMAIL && EMAIL_RE.test(value);
  }

  /* 去掉控制字符、压缩空白：姓名最终走 textContent 渲染，这里只做脏数据清洗 */
  function sanitizeName(name) {
    return String(name || "")
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 40);
  }

  /* 公开：给 UI 做即时提示用；规则改这里，登录不再校验复杂度 */
  function checkPassword(pw) {
    if (typeof pw !== "string" || pw.length < MIN_PW || pw.length > MAX_PW) return false;
    if (!/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw)) return false;
    return WEAK_LIST.indexOf(pw.toLowerCase()) === -1;
  }

  /* ---------- 失败限流 ---------- */

  var GLOBAL_KEY = "__global";

  function failsMap() {
    var map = readJSON(FAILS_KEY, {});
    return map && typeof map === "object" ? map : {};
  }

  function lockLeft(email) {
    var rec = failsMap()[email];
    if (!rec || !rec.until) return 0;
    var left = rec.until - Date.now();
    return left > 0 ? left : 0;
  }

  /* 单账号限流挡不住换着邮箱试的脚本，这里再加一个全局熔断 */
  function globalLockLeft() {
    var rec = failsMap()[GLOBAL_KEY];
    if (!rec || !rec.until) return 0;
    var left = rec.until - Date.now();
    return left > 0 ? left : 0;
  }

  function noteFail(email) {
    var now = Date.now();
    var map = failsMap();

    var rec = map[email] || { count: 0, until: 0 };
    rec.count += 1;
    if (rec.count >= MAX_FAILS) {
      rec.count = 0;
      rec.until = now + LOCK_MS;
    }
    map[email] = rec;

    /* 10 分钟内累计失败超过阈值就整体熔断 2 分钟 */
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

    writeJSON(FAILS_KEY, map);
  }

  function clearFails(email) {
    var map = failsMap();
    if (!map[email]) return;
    delete map[email];
    writeJSON(FAILS_KEY, map);
  }

  /* ---------- 会话 ---------- */

  function current() {
    var s = readJSON(SESSION_KEY, null);
    if (!s || !s.userId) return null;
    if (s.expiresAt && s.expiresAt < Date.now()) {
      clearSession();
      return null;
    }
    var user = readUsers().filter(function (u) {
      return u.id === s.userId;
    })[0];
    return publicUser(user);
  }

  function startSession(user) {
    var ok = writeJSON(SESSION_KEY, {
      userId: user.id,
      issuedAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL
    });
    if (!ok) return false;
    emit();
    return true;
  }

  function clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (e) {
      /* 清不掉就等它过期 */
    }
  }

  /* ---------- 对外 ---------- */

  function register(input) {
    var email = normalizeEmail(input && input.email);
    var name = sanitizeName(input && input.name);
    var password = String((input && input.password) || "");
    var localPart = email.split("@")[0];

    if (!checkEmail(email)) return Promise.resolve({ ok: false, code: "INVALID_EMAIL" });
    if (!name) return Promise.resolve({ ok: false, code: "NAME_REQUIRED" });
    /* 用邮箱前缀当密码是最常见的凑数方式，直接按弱口令处理 */
    if (!checkPassword(password) || password.toLowerCase() === localPart) {
      return Promise.resolve({ ok: false, code: "WEAK_PASSWORD" });
    }
    if (!subtle()) return Promise.resolve({ ok: false, code: "CRYPTO_UNAVAILABLE" });

    var users = readUsers();
    var dup = users.some(function (u) {
      return u.email === email;
    });
    if (dup) return Promise.resolve({ ok: false, code: "EMAIL_TAKEN" });

    var salt = randomSalt();
    return derive(password, salt, ITERATIONS).then(function (hash) {
      if (!hash) return { ok: false, code: "CRYPTO_UNAVAILABLE" };
      var user = {
        id: "u_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        email: email,
        name: name,
        salt: salt,
        hash: hash,
        iterations: ITERATIONS,
        createdAt: Date.now()
      };
      /* 重新读一次，避免并发的另一个标签页刚写入被覆盖 */
      var latest = readUsers();
      if (
        latest.some(function (u) {
          return u.email === email;
        })
      ) {
        return { ok: false, code: "EMAIL_TAKEN" };
      }
      latest.push(user);
      if (!writeJSON(USERS_KEY, latest)) return { ok: false, code: "STORAGE_UNAVAILABLE" };
      if (!startSession(user)) return { ok: false, code: "STORAGE_UNAVAILABLE" };
      return { ok: true, user: publicUser(user) };
    });
  }

  function login(input) {
    var email = normalizeEmail(input && input.email);
    var password = String((input && input.password) || "");

    if (!checkEmail(email)) return Promise.resolve({ ok: false, code: "INVALID_EMAIL" });
    if (!password) return Promise.resolve({ ok: false, code: "INVALID_CREDENTIALS" });
    if (!subtle()) return Promise.resolve({ ok: false, code: "CRYPTO_UNAVAILABLE" });

    if (globalLockLeft() > 0) {
      return Promise.resolve({ ok: false, code: "LOCKED", waitMs: globalLockLeft() });
    }

    var left = lockLeft(email);
    if (left > 0) return Promise.resolve({ ok: false, code: "LOCKED", waitMs: left });

    var user = readUsers().filter(function (u) {
      return u.email === email;
    })[0];
    /* 账号不存在也走一次派生，避免用响应时间判断邮箱是否注册 */
    var salt = user ? user.salt : randomSalt();
    var iterations = user ? user.iterations : ITERATIONS;

    return derive(password, salt, iterations).then(function (hash) {
      if (!hash) return { ok: false, code: "CRYPTO_UNAVAILABLE" };
      if (!user || !sameHash(hash, user.hash)) {
        noteFail(email);
        return { ok: false, code: "INVALID_CREDENTIALS" };
      }
      clearFails(email);

      function finish(target) {
        if (!startSession(target)) return { ok: false, code: "STORAGE_UNAVAILABLE" };
        return { ok: true, user: publicUser(target) };
      }

      /* 老账号用的是旧轮数：借这次明文在手，换成当前轮数再存一遍 */
      if (user.iterations < ITERATIONS) {
        return rehash(user, password).then(function (upgraded) {
          return finish(upgraded || user);
        });
      }
      return finish(user);
    });
  }

  /* 升级老账号的派生轮数。失败不影响本次登录，下次登录再试。 */
  function rehash(user, password) {
    var salt = randomSalt();
    return derive(password, salt, ITERATIONS).then(function (hash) {
      if (!hash) return null;
      var users = readUsers();
      var hit = null;
      users.forEach(function (u) {
        if (u.id === user.id) {
          u.salt = salt;
          u.hash = hash;
          u.iterations = ITERATIONS;
          hit = u;
        }
      });
      if (!hit) return null;
      writeJSON(USERS_KEY, users);
      return hit;
    });
  }

  function logout() {
    clearSession();
    emit();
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
    checkEmail: checkEmail,
    checkPassword: checkPassword
  };
})();
