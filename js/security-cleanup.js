/* One-time local data cleanup + reusable "clear everything" action.
   Runs synchronously in <head> before theme boot or auth, so no service can
   re-read old account state.

   Scope: this origin's localStorage, sessionStorage, tc_* cookies,
   IndexedDB databases, CacheStorage entries and service workers. The marker
   key is the only thing left behind; it is not sensitive. Use
   ?cleanup=force to run again, or the "Clear local data" action in the
   account dialog. */
(function () {
  "use strict";

  var MARKER = "tc.cleanup.v4";
  var COOKIE_PREFIX = /^tc[._]/;

  function hasMarker() {
    try {
      return localStorage.getItem(MARKER) === "1";
    } catch (e) {
      return false;
    }
  }

  function setMarker() {
    try {
      localStorage.setItem(MARKER, "1");
    } catch (e) {
      /* Storage blocked: cleanup will simply run again next load. */
    }
  }

  function clearCookies() {
    try {
      var cookies = document.cookie ? document.cookie.split(";") : [];
      cookies.forEach(function (item) {
        var name = item.split("=")[0].trim();
        if (!COOKIE_PREFIX.test(name)) return;
        document.cookie = name + "=; Max-Age=0; path=/; SameSite=Lax";
      });
    } catch (e) {
      /* Cookies may be disabled; nothing else to do. */
    }
  }

  function deleteDatabase(name) {
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        resolve();
      }

      try {
        var request = indexedDB.deleteDatabase(name);
        request.onsuccess = finish;
        request.onerror = finish;
        request.onblocked = finish;
      } catch (e) {
        finish();
        return;
      }

      /* Never let a blocked database hold the reload forever. */
      window.setTimeout(finish, 1500);
    });
  }

  function deleteDatabases() {
    if (!window.indexedDB) return Promise.resolve();
    if (typeof indexedDB.databases !== "function") return Promise.resolve();

    try {
      return indexedDB
        .databases()
        .then(function (list) {
          return Promise.all(
            (list || [])
              .map(function (db) {
                return db && db.name;
              })
              .filter(Boolean)
              .map(deleteDatabase)
          );
        })
        .catch(function () {});
    } catch (e) {
      return Promise.resolve();
    }
  }

  function deleteCaches() {
    if (!("caches" in window)) return Promise.resolve();

    return caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys.map(function (key) {
            return caches.delete(key).catch(function () {});
          })
        );
      })
      .catch(function () {});
  }

  function unregisterWorkers() {
    if (!("serviceWorker" in navigator)) return Promise.resolve();

    return navigator.serviceWorker
      .getRegistrations()
      .then(function (list) {
        return Promise.all(
          list.map(function (registration) {
            return registration.unregister().catch(function () {});
          })
        );
      })
      .catch(function () {});
  }

  function clearStorage() {
    try {
      localStorage.clear();
    } catch (e) {
      /* Blocked storage: nothing to clear. */
    }

    try {
      sessionStorage.clear();
    } catch (e) {
      /* Same. */
    }

    clearCookies();

    /* Reset in-memory auth state when this is invoked from the account UI.
       On the initial head-script run Auth does not exist yet. */
    try {
      if (window.Auth && typeof window.Auth.resetMemory === "function") {
        window.Auth.resetMemory();
      }
    } catch (e) {
      /* Ignore: a refresh will reset the page anyway. */
    }

    try {
      document.dispatchEvent(new CustomEvent("tc:storage-cleared"));
    } catch (e) {
      /* CustomEvent is available in every supported browser. */
    }

    return Promise.all([deleteDatabases(), deleteCaches(), unregisterWorkers()]);
  }

  function run(options) {
    var opts = options || {};

    if (!opts.force && hasMarker()) return Promise.resolve(false);

    var tasks = clearStorage();
    setMarker();

    if (opts.reload) {
      return tasks
        .catch(function () {})
        .then(function () {
          window.location.reload();
          return true;
        });
    }

    return tasks
      .then(function () {
        return true;
      })
      .catch(function () {
        return true;
      });
  }

  function readForceFlag() {
    try {
      var params = new URLSearchParams(window.location.search);
      return params.get("cleanup") === "force";
    } catch (e) {
      return false;
    }
  }

  function stripForceFlag() {
    try {
      var url = new URL(window.location.href);
      if (!url.searchParams.has("cleanup")) return;
      url.searchParams.delete("cleanup");
      window.history.replaceState(
        null,
        "",
        url.pathname + (url.search ? url.search : "") + url.hash
      );
    } catch (e) {
      /* Old browser: leaving the flag is harmless; the marker prevents loops. */
    }
  }

  window.SecurityCleanup = {
    run: run,
    clearAll: function () {
      return run({ force: true, reload: true });
    }
  };

  /* Another tab clearing storage should immediately drop this tab's in-memory
     session too. localStorage.clear() arrives as key === null; the marker
     write arrives as its own key. */
  window.addEventListener("storage", function (event) {
    if (event.key !== MARKER && event.key !== null) return;
    try {
      if (window.Auth && typeof window.Auth.resetMemory === "function") {
        window.Auth.resetMemory();
      }
    } catch (e) {
      /* Ignore: the next interaction will read null state anyway. */
    }
    try {
      document.dispatchEvent(new CustomEvent("tc:storage-cleared"));
    } catch (e) {
      /* Ignore. */
    }
  });

  var force = readForceFlag();
  if (force) stripForceFlag();
  run({ force: force });
})();
