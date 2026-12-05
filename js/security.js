/* Shared input / output hardening helpers.
   Loaded before auth.service so validation rules live in one place.
   This file is deliberately dependency-free and side-effect-free. */
(function () {
  "use strict";

  var MAX_EMAIL = 254;
  var MAX_NAME = 40;
  var MIN_PW = 8;
  var MAX_PW = 128;

  var CONTROL_RE = /[\u0000-\u001f\u007f-\u009f]/g;
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var ESCAPE_MAP = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };

  function asString(value) {
    return typeof value === "string" ? value : "";
  }

  /* Remove non-printable control characters before any further validation.
     Newlines become spaces, then whitespace is collapsed by sanitizeText. */
  function stripControl(value) {
    return asString(value).replace(CONTROL_RE, " ");
  }

  function sanitizeText(value, maxLength) {
    var limit = typeof maxLength === "number" ? maxLength : MAX_NAME;
    return stripControl(value).replace(/\s+/g, " ").trim().slice(0, limit);
  }

  /* Email is stored only as a SHA-256 hash in the account index; it is still
     normalized consistently here so lookups and duplicate checks agree. */
  function normalizeEmail(value) {
    return stripControl(value).trim().toLowerCase().slice(0, MAX_EMAIL);
  }

  function isEmail(value) {
    var email = normalizeEmail(value);
    return email.length > 3 && email.length <= MAX_EMAIL && EMAIL_RE.test(email);
  }

  function hasLetterAndDigit(value) {
    return /[a-zA-Z]/.test(value) && /[0-9]/.test(value);
  }

  /* Output-side helper for any future innerHTML path. Current UI uses
     textContent for user data, so this is defense in depth, not a licence to
     start interpolating HTML. */
  function escapeHTML(value) {
    return asString(value).replace(/[&<>"']/g, function (ch) {
      return ESCAPE_MAP[ch];
    });
  }

  window.Security = {
    MAX_EMAIL: MAX_EMAIL,
    MAX_NAME: MAX_NAME,
    MIN_PW: MIN_PW,
    MAX_PW: MAX_PW,
    stripControl: stripControl,
    sanitizeText: sanitizeText,
    normalizeEmail: normalizeEmail,
    isEmail: isEmail,
    hasLetterAndDigit: hasLetterAndDigit,
    escapeHTML: escapeHTML
  };
})();
