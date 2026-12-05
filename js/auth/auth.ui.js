/* 登录界面：头部入口按钮 + 登录/注册弹层 + 已登录账户面板。
   只做表现与状态机，凭据校验全部委托给 auth.service.js。 */
(function () {
  var ERROR_KEYS = {
    INVALID_EMAIL: "auth.errEmail",
    NAME_REQUIRED: "auth.errName",
    WEAK_PASSWORD: "auth.errPassword",
    EMAIL_TAKEN: "auth.errTaken",
    INVALID_CREDENTIALS: "auth.errCred",
    LOCKED: "auth.errLocked",
    STORAGE_UNAVAILABLE: "auth.errStorage",
    CRYPTO_UNAVAILABLE: "auth.errCrypto"
  };

  var el = {};
  var mode = "login";
  var busy = false;
  var lastFocus = null;
  var clearArmed = false;
  var clearTimer = null;

  function t(key) {
    return window.I18n && window.I18n.t ? window.I18n.t(key) : "";
  }

  function buildShell() {
    var host = document.createElement("div");
    host.className = "auth-overlay";
    host.id = "authOverlay";
    host.hidden = true;
    host.innerHTML =
      '<div class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="authTitle">' +
      '  <button type="button" class="auth-modal__close" data-auth-close aria-label="Close" data-i18n-aria="a11y.close">' +
      '    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
      "  </button>" +
      '  <div class="auth-panel" data-auth-view="form">' +
      '    <p class="auth-modal__eyebrow" data-i18n="auth.eyebrow">Secure access</p>' +
      '    <h2 class="auth-modal__title" id="authTitle" data-i18n="auth.title">Sign in to Trust Cote</h2>' +
      '    <p class="auth-modal__sub" data-i18n="auth.sub"></p>' +
      '    <div class="auth-tabs" role="tablist">' +
      '      <button type="button" role="tab" class="auth-tabs__btn" data-auth-tab="login" aria-selected="true" data-i18n="auth.tabLogin"></button>' +
      '      <button type="button" role="tab" class="auth-tabs__btn" data-auth-tab="register" aria-selected="false" data-i18n="auth.tabRegister"></button>' +
      "    </div>" +
      '    <form class="auth-form" id="authForm" novalidate>' +
      '      <label class="auth-field" data-auth-only="register" hidden>' +
      '        <span class="auth-field__label" data-i18n="auth.name"></span>' +
      '        <input type="text" id="authName" autocomplete="name" maxlength="40" spellcheck="false" />' +
      "      </label>" +
      '      <label class="auth-field">' +
      '        <span class="auth-field__label" data-i18n="auth.email"></span>' +
      '        <input type="email" id="authEmail" autocomplete="username" maxlength="254" inputmode="email" autocapitalize="none" spellcheck="false" required />' +
      "      </label>" +
      '      <label class="auth-field">' +
      '        <span class="auth-field__label" data-i18n="auth.password"></span>' +
      '        <span class="auth-field__row">' +
      '          <input type="password" id="authPassword" autocomplete="current-password" maxlength="128" required />' +
      '          <button type="button" class="auth-eye" data-auth-eye aria-label="">' +
      '            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>' +
      "          </button>" +
      "        </span>" +
      '        <span class="auth-hint" data-auth-only="register" data-i18n="auth.pwHint" hidden></span>' +
      "      </label>" +
      '      <p class="auth-error" id="authError" role="alert" hidden></p>' +
      '      <button type="submit" class="btn btn--primary auth-submit" id="authSubmit"></button>' +
      '      <p class="auth-note" data-i18n="auth.localNote"></p>' +
      "    </form>" +
      "  </div>" +
      '  <div class="auth-panel auth-account" data-auth-view="account" hidden>' +
      '    <p class="auth-modal__eyebrow" data-i18n="auth.accountEyebrow">Signed in</p>' +
      '    <div class="auth-account__head">' +
      '      <span class="auth-avatar" id="authAvatar" aria-hidden="true"></span>' +
      "      <div>" +
      '        <p class="auth-account__name" id="authUserName"></p>' +
      '        <p class="auth-account__mail" id="authUserMail"></p>' +
      "      </div>" +
      "    </div>" +
      '    <dl class="auth-account__meta">' +
      "      <div><dt data-i18n=\"auth.metaId\"></dt><dd id=\"authUserId\"></dd></div>" +
      "      <div><dt data-i18n=\"auth.metaSince\"></dt><dd id=\"authUserSince\"></dd></div>" +
      "    </dl>" +
      '    <button type="button" class="btn btn--ghost auth-submit" data-auth-logout data-i18n="auth.signOut"></button>' +
      "  </div>" +
      '  <div class="auth-foot">' +
      '    <button type="button" class="auth-clear" data-auth-clear data-i18n="auth.clearData"></button>' +
      '    <p class="auth-foot__hint" data-auth-clear-hint data-i18n="auth.clearHint" aria-live="polite"></p>' +
      "  </div>" +
      "</div>";
    document.body.appendChild(host);
    return host;
  }

  function collectRefs(host) {
    el.overlay = host;
    el.modal = host.querySelector(".auth-modal");
    el.formPanel = host.querySelector('[data-auth-view="form"]');
    el.accountPanel = host.querySelector('[data-auth-view="account"]');
    el.form = host.querySelector("#authForm");
    el.title = host.querySelector("#authTitle");
    el.name = host.querySelector("#authName");
    el.email = host.querySelector("#authEmail");
    el.pw = host.querySelector("#authPassword");
    el.error = host.querySelector("#authError");
    el.submit = host.querySelector("#authSubmit");
    el.eye = host.querySelector("[data-auth-eye]");
    el.tabs = host.querySelectorAll("[data-auth-tab]");
    el.onlyRegister = host.querySelectorAll('[data-auth-only="register"]');
    el.avatar = host.querySelector("#authAvatar");
    el.userName = host.querySelector("#authUserName");
    el.userMail = host.querySelector("#authUserMail");
    el.userId = host.querySelector("#authUserId");
    el.userSince = host.querySelector("#authUserSince");
    el.clear = host.querySelector("[data-auth-clear]");
    el.clearHint = host.querySelector("[data-auth-clear-hint]");
    el.trigger = document.getElementById("authTrigger");
  }

  function setError(msg) {
    if (!msg) {
      el.error.hidden = true;
      el.error.textContent = "";
      return;
    }
    el.error.textContent = msg;
    el.error.hidden = false;
  }

  function resetClear() {
    clearArmed = false;
    if (clearTimer) {
      window.clearTimeout(clearTimer);
      clearTimer = null;
    }
    if (el.clear) {
      el.clear.disabled = false;
      el.clear.classList.remove("is-armed");
      el.clear.textContent = t("auth.clearData");
    }
    if (el.clearHint) el.clearHint.textContent = t("auth.clearHint");
  }

  function onClear() {
    if (!el.clear || el.clear.disabled) return;

    if (!window.SecurityCleanup) {
      setError(t("auth.errUnknown"));
      return;
    }

    if (!clearArmed) {
      clearArmed = true;
      el.clear.classList.add("is-armed");
      el.clear.textContent = t("auth.clearConfirmBtn");
      if (el.clearHint) el.clearHint.textContent = t("auth.clearConfirm");
      clearTimer = window.setTimeout(resetClear, 5000);
      return;
    }

    if (clearTimer) {
      window.clearTimeout(clearTimer);
      clearTimer = null;
    }
    el.clear.disabled = true;
    el.clear.textContent = t("auth.clearing");
    if (el.clearHint) el.clearHint.textContent = t("auth.cleared");

    window.SecurityCleanup.clearAll().catch(function () {
      setError(t("auth.errUnknown"));
      el.clear.disabled = false;
      resetClear();
    });
  }

  function setBusy(on) {
    busy = on;
    el.submit.disabled = on;
    el.submit.classList.toggle("is-loading", on);
    el.submit.textContent = on ? t("auth.working") : t(mode === "register" ? "auth.submitRegister" : "auth.submitLogin");
  }

  function setMode(next) {
    mode = next;
    setError("");
    Array.prototype.forEach.call(el.tabs, function (btn) {
      var active = btn.getAttribute("data-auth-tab") === next;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    Array.prototype.forEach.call(el.onlyRegister, function (node) {
      node.hidden = next !== "register";
    });
    el.pw.setAttribute("autocomplete", next === "register" ? "new-password" : "current-password");
    el.submit.textContent = t(next === "register" ? "auth.submitRegister" : "auth.submitLogin");
    if (el.title) {
      el.title.textContent = t(next === "register" ? "auth.titleRegister" : "auth.title");
    }
    el.overlay.setAttribute("data-mode", next);
  }

  function renderTrigger(user) {
    if (!el.trigger) return;
    var label = el.trigger.querySelector(".auth-trigger__label");
    if (user) {
      el.trigger.classList.add("is-signed-in");
      el.trigger.setAttribute("aria-label", t("auth.accountAria") + " " + user.name);
      if (label) label.textContent = user.name;
    } else {
      el.trigger.classList.remove("is-signed-in");
      el.trigger.setAttribute("aria-label", t("auth.signIn"));
      if (label) label.textContent = t("auth.signIn");
    }
  }

  function renderAccount(user) {
    var signedIn = !!user;
    el.formPanel.hidden = signedIn;
    el.accountPanel.hidden = !signedIn;
    if (!signedIn) return;
    el.avatar.textContent = (user.name || user.email || "?").trim().charAt(0).toUpperCase();
    el.userName.textContent = user.name;
    el.userMail.textContent = user.email;
    el.userId.textContent = user.id;
    el.userSince.textContent = new Date(user.createdAt).toLocaleDateString(
      window.I18n && window.I18n.getLang() === "zh" ? "zh-CN" : "en-US",
      { year: "numeric", month: "short", day: "numeric" }
    );
  }

  function open() {
    lastFocus = document.activeElement;
    if (window.Nav && window.Nav.closeDrawer) window.Nav.closeDrawer();
    setMode("login");
    el.form.reset();
    resetClear();

    var signedIn = !!window.Auth.current();
    renderAccount(window.Auth.current());
    el.overlay.hidden = false;
    document.documentElement.classList.add("is-auth-open");
    requestAnimationFrame(function () {
      el.overlay.classList.add("is-open");
      /* Focus after the panel is visible; focusing a hidden input silently
         fails and leaves keyboard users stranded on the header. */
      if (!signedIn) {
        el.email.focus();
      } else {
        var close = el.modal.querySelector("[data-auth-close]");
        if (close) close.focus();
      }
    });
  }

  function close() {
    el.overlay.classList.remove("is-open");
    document.documentElement.classList.remove("is-auth-open");
    setError("");
    resetClear();
    setTimeout(function () {
      el.overlay.hidden = true;
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }, 300);
  }

  function isOpen() {
    return el.overlay && !el.overlay.hidden;
  }

  function focusables() {
    return Array.prototype.filter.call(
      el.modal.querySelectorAll("button, input, [href]"),
      function (node) {
        return !node.disabled && !node.hidden && node.offsetParent !== null;
      }
    );
  }

  function onSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");

    var payload = {
      name: el.name.value,
      email: el.email.value,
      password: el.pw.value
    };

    var task = mode === "register" ? window.Auth.register(payload) : window.Auth.login(payload);
    setBusy(true);

    task
      .then(function (res) {
        setBusy(false);
        if (!res || !res.ok) {
          var key = ERROR_KEYS[res && res.code] || "auth.errCred";
          var msg = t(key);
          if (res && res.code === "LOCKED" && res.waitMs) {
            msg = msg.replace("{s}", String(Math.ceil(res.waitMs / 1000)));
          }
          setError(msg);
          if (res && res.code === "INVALID_CREDENTIALS") el.pw.select();
          return;
        }
        el.pw.value = "";
        renderAccount(res.user);
        renderTrigger(res.user);
      })
      .catch(function () {
        setBusy(false);
        setError(t("auth.errUnknown"));
      });
  }

  function bind() {
    el.trigger.addEventListener("click", open);
    el.overlay.addEventListener("click", function (e) {
      if (e.target === el.overlay || e.target.closest("[data-auth-close]")) close();
    });
    document.addEventListener("keydown", function (e) {
      if (!isOpen()) return;
      if (e.key === "Escape") {
        close();
        return;
      }
      if (e.key !== "Tab") return;
      /* 焦点锁在弹层内，避免 Tab 跑到背后页面 */
      var list = focusables();
      if (!list.length) return;
      var first = list[0];
      var last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    el.form.addEventListener("submit", onSubmit);
    Array.prototype.forEach.call(el.tabs, function (btn) {
      btn.addEventListener("click", function () {
        setMode(btn.getAttribute("data-auth-tab"));
        (mode === "register" ? el.name : el.email).focus();
      });
    });
    el.eye.addEventListener("click", function () {
      var show = el.pw.type === "password";
      el.pw.type = show ? "text" : "password";
      el.eye.setAttribute("aria-label", t(show ? "auth.hidePw" : "auth.showPw"));
      el.eye.classList.toggle("is-on", show);
    });
    el.overlay.querySelector("[data-auth-logout]").addEventListener("click", function () {
      window.Auth.logout();
    });

    if (el.clear) el.clear.addEventListener("click", onClear);

    window.Auth.onChange(function (user) {
      renderTrigger(user);
      if (isOpen()) renderAccount(user);
      if (user) close();
    });

    document.addEventListener("langchange", function () {
      resetClear();
      setMode(mode);
      renderTrigger(window.Auth.current());
      renderAccount(window.Auth.current());
      el.eye.setAttribute("aria-label", t(el.pw.type === "password" ? "auth.showPw" : "auth.hidePw"));
    });
  }

  /* 弹层由脚本注入，比 I18n.init 早/晚执行都可能，这里先自己翻一遍静态文案。
     文案走 I18n.richText 白名单转义，不直接把字典串塞进 innerHTML。 */
  function syncStaticText() {
    Array.prototype.forEach.call(el.overlay.querySelectorAll("[data-i18n]"), function (node) {
      var value = t(node.getAttribute("data-i18n"));
      if (value == null) return;
      node.innerHTML = window.I18n && window.I18n.richText ? window.I18n.richText(value) : "";
      if (!window.I18n || !window.I18n.richText) node.textContent = value;
    });
  }

  function init() {
    if (!window.Auth) return;
    var host = buildShell();
    collectRefs(host);
    if (!el.trigger) return;
    syncStaticText();
    bind();
    setMode("login");
    renderTrigger(window.Auth.current());
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
