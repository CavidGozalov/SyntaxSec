/* SyntaxSec — authentication (Supabase Auth + public.profiles).
   Each page declares its access level on <body data-access="public|user|admin">.
   SS.auth.ready resolves once the session and profile are known. */
(function () {
  "use strict";
  var SS = (window.SS = window.SS || {});
  var sb = window._supabase;

  /* Set to false to let logged-out visitors browse the tools and Learn hub
     (dashboard progress and admin still need an account). */
  SS.REQUIRE_LOGIN = true;

  /* Preset avatar keys: the single source of truth in the JS.
     Each key maps to assets/avatars/<key>.svg and must match the check
     constraint in sql/phase1_account_basics.sql (profiles.avatar_key). */
  SS.AVATAR_KEYS = ["shield", "lock", "key", "terminal", "fingerprint", "robot", "bug", "eye", "firewall", "chip", "radar", "wifi"];

  /* Phase 2 database names: the one place the JS spells them.
     They must match sql/phase2_daily_progression.sql exactly. */
  SS.DAILY_DB = {
    fn: {
      question: "get_daily_question", submit: "submit_daily_answer",
      past: "get_past_question", submitPast: "submit_past_answer",
      archive: "get_daily_archive", progress: "get_daily_progress",
      restore: "restore_streak", setTitle: "set_selected_title"
    },
    arg: { choice: "p_choice", questionId: "p_question_id", date: "p_date", titleId: "p_title_id" },
    table: { inventory: "user_inventory", items: "reward_items", titles: "titles" },
    col: {
      selectedTitle: "selected_title_id",
      inventory: "item_id, obtained_at", inventoryItem: "item_id", inventoryUser: "user_id",
      items: "id, name_en, name_az, type, rarity, icon",
      titles: "id, name_en, name_az"
    }
  };

  var HOME = "dashboard.html";
  var GATE = "index.html";
  var access = (document.body && document.body.getAttribute("data-access")) || "public";
  var page = (document.body && document.body.getAttribute("data-page")) || "";

  function reveal() { document.documentElement.classList.remove("auth-pending"); }
  /* Never leave the page hidden if the network stalls. */
  var failsafe = setTimeout(reveal, 6000);

  function flash(key) { try { sessionStorage.setItem("ss-flash", key); } catch (e) {} }

  function safeNext() {
    var next = new URLSearchParams(location.search).get("next");
    if (next && /^[a-z0-9-]+\.html([?#][^\s]*)?$/i.test(next)) return next;
    return HOME;
  }

  var auth = (SS.auth = {
    user: null,
    profile: null,
    titles: [],   /* id + names of every title, for the label next to the username */
    isAdmin: function () { return !!(auth.profile && auth.profile.role === "admin"); },
    displayName: function () {
      if (auth.profile && auth.profile.username) return auth.profile.username;
      if (auth.user && auth.user.user_metadata && auth.user.user_metadata.username) return auth.user.user_metadata.username;
      return auth.user && auth.user.email ? auth.user.email.split("@")[0] : "";
    },

    /* The chosen preset avatar, or null to fall back to the user's initial. */
    avatarKey: function () {
      var key = auth.profile && auth.profile.avatar_key;
      return key && SS.AVATAR_KEYS.indexOf(key) !== -1 ? key : null;
    },

    /* Rarity of the equipped avatar frame ("rare", …), or null for no ring.
       The frame is an inventory copy (sql/T3_items_and_effects.sql); it only
       counts while the avatar_frame effect is switched on by an admin. */
    frameRarity: function () {
      var f = auth.profile && auth.profile.frame;
      if (!f || f.effect_key !== "avatar_frame" || !f.fx || !f.fx.enabled || !f.item) return null;
      return /^[a-z]+$/.test(f.item.rarity || "") ? f.item.rarity : null;
    },
    /* Local copy only: the database value is changed by the equip_frame function. */
    setFrame: function (inventoryId, rarity) {
      if (!auth.profile) return;
      auth.profile = Object.assign({}, auth.profile, {
        equipped_frame_id: inventoryId || null,
        frame: inventoryId && rarity ? { effect_key: "avatar_frame", item: { rarity: rarity }, fx: { enabled: true } } : null
      });
    },

    /* The title the user chose to show (a row from the titles table), or null. */
    title: function () {
      var id = auth.profile && auth.profile[SS.DAILY_DB.col.selectedTitle];
      if (id === null || id === undefined) return null;
      return auth.titles.filter(function (t) { return t.id === id; })[0] || null;
    },
    /* Local copy only: the database value is changed by the set_selected_title function. */
    setSelectedTitle: function (id) {
      var patch = {}; patch[SS.DAILY_DB.col.selectedTitle] = id === undefined ? null : id;
      if (auth.profile) auth.profile = Object.assign({}, auth.profile, patch);
    },

    loadProfile: async function () {
      if (!sb || !auth.user) { auth.profile = null; return null; }
      var D = SS.DAILY_DB, base = "id, username, email, role, created_at";
      try {
        /* The title names load in parallel so they do not delay the page. */
        /* The equipped frame comes in the same request: the frame copy, its
           item's rarity and whether the frame effect is switched on. */
        var frame = ", equipped_frame_id, frame:user_inventory!profiles_equipped_frame_fkey(effect_key, item:reward_items(rarity), fx:item_effect_types(enabled))";
        var both = await Promise.all([
          sb.from("profiles").select(base + ", avatar_key, " + D.col.selectedTitle + frame).eq("id", auth.user.id).maybeSingle(),
          sb.from(D.table.titles).select(D.col.titles)
        ]);
        var res = both[0];
        auth.titles = both[1].error ? [] : (both[1].data || []);
        /* Until sql/T3_items_and_effects.sql has been run equipped_frame_id does not
           exist; until sql/phase2_daily_progression.sql has been run neither does
           selected_title_id; until sql/phase1_account_basics.sql has been run
           avatar_key does not exist either. Fall back one step at a time. */
        if (res.error) res = await sb.from("profiles").select(base + ", avatar_key, " + D.col.selectedTitle).eq("id", auth.user.id).maybeSingle();
        if (res.error) res = await sb.from("profiles").select(base + ", avatar_key").eq("id", auth.user.id).maybeSingle();
        if (res.error) res = await sb.from("profiles").select(base).eq("id", auth.user.id).maybeSingle();
        auth.profile = res.error ? null : res.data;
      } catch (e) { auth.profile = null; }
      return auth.profile;
    },

    /* Save a preset avatar key (or null for the initial) to profiles.avatar_key. */
    saveAvatar: async function (key) {
      if (!sb || !auth.user) throw new Error("offline");
      if (key !== null && SS.AVATAR_KEYS.indexOf(key) === -1) throw new Error("invalid avatar");
      var res = await sb.from("profiles").update({ avatar_key: key }).eq("id", auth.user.id).select("avatar_key").maybeSingle();
      if (res.error) throw res.error;
      if (!res.data) throw new Error("profile not found");
      auth.profile = Object.assign({}, auth.profile, { avatar_key: res.data.avatar_key });
      return auth.profile;
    },

    signIn: async function (email, password) {
      if (!sb) throw new Error("offline");
      var res = await sb.auth.signInWithPassword({ email: email, password: password });
      if (res.error) throw res.error;
      auth.user = res.data.user;
      return res.data;
    },

    signUp: async function (username, email, password) {
      if (!sb) throw new Error("offline");
      /* Friendly pre-check; the database enforces uniqueness as well. */
      try {
        var free = await sb.rpc("username_available", { p_username: username });
        if (!free.error && free.data === false) { var taken = new Error("username_taken"); taken.code = "username_taken"; throw taken; }
      } catch (e) { if (e.code === "username_taken") throw e; }
      var redirect = location.origin + location.pathname.replace(/[^/]*$/, "") + GATE;
      var res = await sb.auth.signUp({
        email: email,
        password: password,
        options: { data: { username: username }, emailRedirectTo: redirect }
      });
      if (res.error) throw res.error;
      /* Supabase returns an empty identities array when the email is already registered. */
      if (res.data.user && Array.isArray(res.data.user.identities) && res.data.user.identities.length === 0) {
        var exists = new Error("User already registered"); throw exists;
      }
      return res.data; /* data.session is null when email confirmation is required */
    },

    signOut: async function () {
      try { if (sb) await sb.auth.signOut(); } catch (e) {}
      auth.user = null; auth.profile = null;
      flash("auth.loggedOut");
      location.href = GATE;
    },

    errorKey: function (err) {
      var msg = (err && (err.message || err.error_description)) || "";
      var code = (err && err.code) || "";
      if (msg === "offline" || /failed to fetch|networkerror|load failed/i.test(msg)) return ["auth.errOffline"];
      if (code === "username_taken" || /profiles_username|duplicate key/i.test(msg)) return ["auth.errUsernameTaken"];
      if (/invalid login credentials/i.test(msg)) return ["auth.errInvalid"];
      if (/email not confirmed/i.test(msg)) return ["auth.errNotConfirmed"];
      if (/already registered|already been registered|user_already_exists/i.test(msg + code)) return ["auth.errExists"];
      if (/password should be|weak_password/i.test(msg + code)) return ["auth.errWeak"];
      if (/rate limit|too many|security purposes/i.test(msg)) return ["auth.errRate"];
      if (/invalid.*email|email.*invalid|validate email/i.test(msg)) return ["auth.errEmail"];
      if (/database error saving new user/i.test(msg)) return ["auth.errUsernameTaken"];
      return ["auth.errGeneric", { msg: msg || "unknown" }];
    }
  });

  auth.ready = (async function () {
    try {
      if (sb) {
        var res = await sb.auth.getSession();
        auth.user = res.data && res.data.session ? res.data.session.user : null;
        if (auth.user) await auth.loadProfile();
      }
    } catch (e) { console.warn("[SyntaxSec] session check failed", e); }

    var here = location.pathname.split("/").pop() || GATE;
    if (page === "home" && auth.user) { location.replace(safeNext()); return auth; }
    if (access === "admin" && !auth.isAdmin()) {
      flash(auth.user ? "auth.adminOnly" : "auth.needLogin");
      location.replace(auth.user ? HOME : GATE + "?next=" + encodeURIComponent(here));
      return auth;
    }
    if (access === "user" && !auth.user && SS.REQUIRE_LOGIN) {
      flash("auth.needLogin");
      location.replace(GATE + "?next=" + encodeURIComponent(here + location.search + location.hash));
      return auth;
    }
    clearTimeout(failsafe);
    reveal();
    return auth;
  })();

  if (sb) {
    sb.auth.onAuthStateChange(function (event) {
      if (event === "SIGNED_OUT" && access !== "public") location.href = GATE;
    });
  }

  /* ---------- Login / Register modal (index.html) ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    var modal = document.getElementById("auth-modal");
    if (!modal) return;
    var mode = "register";
    var form = document.getElementById("auth-form");
    var msg = document.getElementById("auth-msg");
    var userField = document.getElementById("auth-username-field");
    var submit = document.getElementById("auth-submit");
    var pwInput = document.getElementById("auth-password");
    var confirmInput = document.getElementById("auth-confirm");
    var confirmField = document.getElementById("auth-confirm-field");

    /* Inline error under a field; an empty key clears it. The key is kept on the
       element so the message follows a language switch. */
    function fieldError(input, key) {
      var box = document.getElementById(input.id + "-err");
      if (key) { box.setAttribute("data-i18n", key); box.textContent = SS.t(key); input.setAttribute("aria-invalid", "true"); }
      else { box.removeAttribute("data-i18n"); box.textContent = ""; input.removeAttribute("aria-invalid"); }
    }
    function clearFieldErrors() { fieldError(pwInput, ""); fieldError(confirmInput, ""); }

    /* Show / hide password: flips the input type and keeps aria-label and aria-pressed in sync. */
    function setPwVisible(btn, visible) {
      var input = document.getElementById(btn.getAttribute("data-pw-toggle"));
      var key = visible ? "auth.hidePw" : "auth.showPw";
      input.type = visible ? "text" : "password";
      btn.setAttribute("aria-pressed", String(visible));
      btn.setAttribute("data-i18n-aria", key);
      btn.setAttribute("aria-label", SS.t(key));
    }
    function hidePasswords() { modal.querySelectorAll("[data-pw-toggle]").forEach(function (b) { setPwVisible(b, false); }); }

    /* Live check while typing: only complain once the confirm field has content. */
    function checkMatch() {
      if (mode !== "register" || !confirmInput.value) return fieldError(confirmInput, "");
      fieldError(confirmInput, confirmInput.value === pwInput.value ? "" : "auth.errMismatch");
    }
    pwInput.addEventListener("input", function () { fieldError(pwInput, ""); checkMatch(); });
    confirmInput.addEventListener("input", checkMatch);

    function setMode(next) {
      mode = next === "login" ? "login" : "register";
      modal.querySelectorAll("[data-auth-tab]").forEach(function (t) {
        t.setAttribute("aria-selected", String(t.getAttribute("data-auth-tab") === mode));
      });
      userField.hidden = mode === "login";
      document.getElementById("auth-username").required = mode === "register";
      document.getElementById("auth-title").setAttribute("data-i18n", mode === "login" ? "auth.loginTitle" : "auth.registerTitle");
      document.getElementById("auth-sub").setAttribute("data-i18n", mode === "login" ? "auth.loginSub" : "auth.registerSub");
      submit.setAttribute("data-i18n", mode === "login" ? "auth.submitLogin" : "auth.submitRegister");
      document.getElementById("auth-password").setAttribute("autocomplete", mode === "login" ? "current-password" : "new-password");
      document.getElementById("auth-pw-hint").hidden = mode === "login";
      confirmField.hidden = mode === "login";
      confirmInput.required = mode === "register";
      if (mode === "login") confirmInput.value = "";
      clearFieldErrors();
      hidePasswords();
      say("");
      SS.applyI18n(modal);
    }
    function say(text, kind) { msg.textContent = text; msg.className = "form-msg" + (kind ? " " + kind : ""); }

    SS.openAuth = function (next) {
      setMode(next || "register");
      modal.classList.add("open");
      setTimeout(function () { document.getElementById(mode === "login" ? "auth-email" : "auth-username").focus(); }, 60);
    };
    function close() { modal.classList.remove("open"); hidePasswords(); }

    modal.addEventListener("click", function (e) {
      var eye = e.target.closest("[data-pw-toggle]");
      if (eye) { setPwVisible(eye, eye.getAttribute("aria-pressed") !== "true"); return; }
      if (e.target === modal || e.target.closest("[data-close]")) close();
      var tab = e.target.closest("[data-auth-tab]");
      if (tab) setMode(tab.getAttribute("data-auth-tab"));
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    document.addEventListener("click", function (e) {
      var opener = e.target.closest("[data-open-auth]");
      if (opener) { e.preventDefault(); SS.openAuth(opener.getAttribute("data-open-auth")); }
    });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var username = document.getElementById("auth-username").value.trim();
      var email = document.getElementById("auth-email").value.trim();
      var password = document.getElementById("auth-password").value;
      if (mode === "register" && !/^[A-Za-z0-9._\-ƏəÖöĞğŞşÇçÜüİı]{3,24}$/.test(username)) return say(SS.t("auth.errUsernameFormat"), "bad");
      clearFieldErrors();
      if (mode === "register" && password.length < 8) { say(""); fieldError(pwInput, "auth.errWeak"); pwInput.focus(); return; }
      if (mode === "register" && confirmInput.value !== password) { say(""); fieldError(confirmInput, "auth.errMismatch"); confirmInput.focus(); return; }
      submit.disabled = true; say(SS.t("auth.working"));
      try {
        if (mode === "login") {
          await auth.signIn(email, password);
          location.href = safeNext();
        } else {
          var data = await auth.signUp(username, email, password);
          if (data.session) location.href = safeNext();
          else { say(SS.t("auth.confirmSent", { email: email }), "ok"); form.reset(); clearFieldErrors(); hidePasswords(); }
        }
      } catch (err) {
        var k = auth.errorKey(err);
        say(SS.t(k[0], k[1]), "bad");
        modal.querySelector(".modal-box").classList.remove("shake");
        void modal.offsetWidth;
        modal.querySelector(".modal-box").classList.add("shake");
      } finally { submit.disabled = false; }
    });

    var params = new URLSearchParams(location.search);
    if (params.get("next") || params.get("auth")) SS.openAuth(params.get("auth") === "register" ? "register" : "login");
  });
})();
