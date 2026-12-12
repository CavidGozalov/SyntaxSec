/* SyntaxSec — profile.html: account details, the preset avatar picker and the title picker.
   The avatar is stored in profiles.avatar_key (see sql/phase1_account_basics.sql);
   the list of valid keys is SS.AVATAR_KEYS in js/auth.js.
   The title is stored in profiles.selected_title_id and can only be changed through the
   set_selected_title database function, which rejects locked titles (js/progress.js). */
(function () {
  "use strict";
  var SS = window.SS;
  SS.addStrings({
    en: {
      "profile.title": "Profile", "profile.h1": "Your profile",
      "profile.lead": "Your account details and the avatar shown next to your name.",
      "profile.avatarH": "Choose an avatar",
      "profile.avatarP": "Pick one of the presets, or keep the first letter of your username.",
      "profile.save": "Save avatar", "profile.saving": "Saving…", "profile.saved": "Avatar saved.",
      "profile.saveFail": "Could not save the avatar. Try again.",
      "profile.needSql": "Avatars are not enabled in the database yet. The site administrator needs to run sql/phase1_account_basics.sql in Supabase.",
      "avatar.none": "My initial", "avatar.shield": "Shield", "avatar.lock": "Padlock", "avatar.key": "Key",
      "avatar.terminal": "Terminal", "avatar.fingerprint": "Fingerprint", "avatar.robot": "Robot", "avatar.bug": "Bug",
      "avatar.eye": "Eye", "avatar.firewall": "Firewall", "avatar.chip": "Chip", "avatar.radar": "Radar", "avatar.wifi": "Wi-Fi",
      "profile.frameH": "Avatar frame",
      "profile.frameP": "Frames come from your inventory. Pick one to show as a ring around your avatar.",
      "profile.frameNone": "No frame",
      "profile.frameEmpty": "You have no frames yet. Earn them through milestones on the Daily page.",
      "profile.frameSaved": "Frame saved."
    },
    az: {
      "profile.title": "Profil", "profile.h1": "Profiliniz",
      "profile.lead": "Hesab məlumatlarınız və adınızın yanında göstərilən avatar.",
      "profile.avatarH": "Avatar seçin",
      "profile.avatarP": "Hazır avatarlardan birini seçin və ya istifadəçi adınızın ilk hərfini saxlayın.",
      "profile.save": "Avatarı yadda saxla", "profile.saving": "Yadda saxlanılır…", "profile.saved": "Avatar yadda saxlanıldı.",
      "profile.saveFail": "Avatarı yadda saxlamaq mümkün olmadı. Yenidən cəhd edin.",
      "profile.needSql": "Avatarlar verilənlər bazasında hələ aktiv deyil. Sayt administratoru Supabase-də sql/phase1_account_basics.sql skriptini işə salmalıdır.",
      "avatar.none": "Baş hərfim", "avatar.shield": "Qalxan", "avatar.lock": "Qıfıl", "avatar.key": "Açar",
      "avatar.terminal": "Terminal", "avatar.fingerprint": "Barmaq izi", "avatar.robot": "Robot", "avatar.bug": "Böcək",
      "avatar.eye": "Göz", "avatar.firewall": "Faervol", "avatar.chip": "Çip", "avatar.radar": "Radar", "avatar.wifi": "Wi-Fi",
      "profile.frameH": "Avatar çərçivəsi",
      "profile.frameP": "Çərçivələr inventarınızdan gəlir. Avatarınızın ətrafında halqa kimi göstərmək üçün birini seçin.",
      "profile.frameNone": "Çərçivəsiz",
      "profile.frameEmpty": "Hələ çərçivəniz yoxdur. Onları Günün sualı səhifəsindəki mərhələlərlə qazanın.",
      "profile.frameSaved": "Çərçivə yadda saxlanıldı."
    }
  });

  var grid = document.getElementById("avatar-grid");
  var save = document.getElementById("avatar-save");
  var msg = document.getElementById("avatar-msg");
  var selected = null;   /* key picked in the grid; null means "use my initial" */
  var msgState = null;   /* { key, kind } so the message follows a language switch */

  function say(key, kind) {
    msgState = key ? { key: key, kind: kind } : null;
    msg.textContent = key ? SS.t(key) : "";
    msg.className = "form-msg" + (kind ? " " + kind : "");
  }

  function render() {
    var name = SS.auth.displayName();
    document.getElementById("profile-avatar").innerHTML = SS.avatarHtml(selected, name, "xl", SS.auth.frameRarity());
    document.getElementById("profile-name").textContent = name;
    document.getElementById("profile-email").textContent = (SS.auth.user && SS.auth.user.email) || "";
    grid.innerHTML = [null].concat(SS.AVATAR_KEYS).map(function (key) {
      var on = key === selected;
      var label = SS.t("avatar." + (key || "none"));
      return '<button class="avatar-opt" type="button" role="radio" aria-checked="' + on + '" tabindex="' + (on ? "0" : "-1") +
        '" data-avatar="' + (key || "") + '" aria-label="' + SS.esc(label) + '" title="' + SS.esc(label) + '">' + SS.avatarHtml(key, name) + "</button>";
    }).join("");
    save.disabled = selected === SS.auth.avatarKey();
    if (msgState) msg.textContent = SS.t(msgState.key);
    renderTitles();
    renderFrames();
  }

  /* ---------- avatar frame picker (Task 3) ----------
     Built here rather than in profile.html, so the panel only appears once the
     frames have loaded and the frame effect is switched on. One option per frame
     item the user owns; equipping goes through the equip_frame database function. */
  var sb = window._supabase;
  var frames = { rows: null, busy: false, msg: null, box: null };

  function frameBox() {
    if (frames.box) return frames.box;
    var section = document.createElement("section");
    section.className = "panel";
    section.style.marginTop = "22px";
    section.setAttribute("aria-labelledby", "frame-label");
    var h = document.createElement("h3"); h.id = "frame-label";
    var p = document.createElement("p"); p.className = "dim small";
    var list = document.createElement("div"); list.className = "title-list frame-list"; list.setAttribute("role", "radiogroup"); list.setAttribute("aria-labelledby", "frame-label");
    var note = document.createElement("p"); note.className = "form-msg"; note.setAttribute("role", "status"); note.setAttribute("aria-live", "polite");
    section.append(h, p, list, note);
    grid.closest(".panel").after(section);
    list.addEventListener("click", function (e) {
      var opt = e.target.closest("[data-frame]");
      if (opt && !opt.disabled && opt.getAttribute("aria-checked") !== "true") equip(opt.getAttribute("data-frame"));
    });
    frames.box = { section: section, h: h, p: p, list: list, note: note };
    return frames.box;
  }

  function renderFrames() {
    if (!frames.rows) return;
    var box = frameBox(), name = SS.auth.displayName(), key = SS.auth.avatarKey();
    var current = SS.auth.profile && SS.auth.profile.equipped_frame_id;
    box.h.textContent = SS.t("profile.frameH");
    box.p.textContent = SS.t(frames.rows.length ? "profile.frameP" : "profile.frameEmpty");
    box.note.textContent = frames.msg ? SS.t(frames.msg.key) : "";
    box.note.className = "form-msg" + (frames.msg && frames.msg.kind ? " " + frames.msg.kind : "");
    var options = [{ id: "", rarity: null, label: SS.t("profile.frameNone"), on: !current }].concat(frames.rows.map(function (f) {
      return { id: f.ids[0], rarity: f.item.rarity, label: SS.L(f.item, "name"), sub: SS.t("rarity." + f.item.rarity), on: f.ids.indexOf(current) !== -1 };
    }));
    box.list.innerHTML = options.map(function (o) {
      return '<button class="title-opt frame-opt" type="button" role="radio" aria-checked="' + o.on + '" data-frame="' + o.id + '"' +
        (frames.busy ? " disabled" : "") + ">" + SS.avatarHtml(key, name, "", o.rarity) +
        '<span class="grow"><b>' + SS.esc(o.label) + "</b>" + (o.sub ? "<span>" + SS.esc(o.sub) + "</span>" : "") + "</span>" +
        '<span class="state" aria-hidden="true">' + (o.on ? "✓" : "") + "</span></button>";
    }).join("");
  }

  async function loadFrames() {
    if (!sb) return;
    try {
      var res = await Promise.all([
        sb.from("user_inventory").select("id, item:reward_items(id, name_en, name_az, rarity)")
          .eq("user_id", SS.auth.user.id).eq("effect_key", "avatar_frame").order("obtained_at"),
        sb.from("item_effect_types").select("enabled").eq("key", "avatar_frame").maybeSingle()
      ]);
      /* Before sql/T3_items_and_effects.sql, or with frames switched off: no panel. */
      if (res[0].error || res[1].error || !res[1].data || !res[1].data.enabled) return;
      var byItem = {};
      (res[0].data || []).forEach(function (row) {
        if (!row.item) return;
        var f = byItem[row.item.id] = byItem[row.item.id] || { item: row.item, ids: [] };
        f.ids.push(row.id);
      });
      var order = SS.daily ? SS.daily.RARITIES : [];
      frames.rows = Object.keys(byItem).map(function (k) { return byItem[k]; })
        .sort(function (a, b) { return order.indexOf(a.item.rarity) - order.indexOf(b.item.rarity); });
      renderFrames();
    } catch (err) { console.error(err); }
  }

  async function equip(rawId) {
    var id = rawId === "" ? null : Number(rawId);
    frames.busy = true; frames.msg = { key: "title.saving" }; renderFrames();
    try {
      var frame = await SS.daily.equipFrame(id);
      SS.auth.setFrame(frame ? frame.inventory_id : null, frame ? frame.rarity : null);
      SS.renderNav();
      frames.msg = { key: "profile.frameSaved", kind: "ok" };
    } catch (err) {
      console.error(err);
      frames.msg = { key: SS.daily.errorKey(err), kind: "bad" };
    }
    frames.busy = false;
    render();
    var checked = frames.box && frames.box.list.querySelector('[aria-checked="true"]'); if (checked) checked.focus();
  }

  /* ---------- title picker ---------- */
  var titleList = document.getElementById("title-list");
  var titleMsg = document.getElementById("title-msg");
  var titles = { rows: null, errorKey: null, busy: false, msg: null };   /* msg: { key, kind } */

  function renderTitles() {
    var current = SS.auth.title(), shown = document.getElementById("profile-title");
    shown.hidden = !current;
    shown.firstElementChild.textContent = current ? SS.L(current, "name") : "";
    titleMsg.textContent = titles.msg ? SS.t(titles.msg.key) : "";
    titleMsg.className = "form-msg" + (titles.msg && titles.msg.kind ? " " + titles.msg.kind : "");
    if (!titles.rows) {
      titleList.innerHTML = titles.errorKey
        ? '<div class="notice bad"><span aria-hidden="true">⚠️</span><span class="grow">' + SS.esc(SS.t(titles.errorKey)) + "</span>" +
          '<button class="btn ghost sm" type="button" data-title-retry>' + SS.esc(SS.t("daily.retry")) + "</button></div>"
        : '<div class="skeleton"></div>';
      return;
    }
    var selectedId = current ? current.id : null;
    var rows = [{ id: null, unlocked: true }].concat(titles.rows);
    titleList.innerHTML = rows.map(function (row) {
      var on = row.id === selectedId;
      var name = row.id === null ? SS.t("title.none") : SS.L(row, "name");
      var sub = row.id === null ? "" : SS.daily.titleRequirement(row) + (row.unlocked ? "" : " · " + SS.t("title.locked"));
      return '<button class="title-opt" type="button" role="radio" aria-checked="' + on + '" data-title="' + (row.id === null ? "" : row.id) + '"' +
        (row.unlocked && !titles.busy ? "" : " disabled") + '><span class="grow"><b>' + SS.esc(name) + "</b>" +
        (sub ? "<span>" + SS.esc(sub) + "</span>" : "") + '</span><span class="state" aria-hidden="true">' + (on ? "✓" : row.unlocked ? "" : "🔒") + "</span></button>";
    }).join("");
  }

  async function loadTitles() {
    titles.errorKey = null;
    try {
      var progress = await SS.daily.progress();
      titles.rows = progress.titles || [];
      SS.daily.applyProgress(progress);
    } catch (err) { console.error(err); titles.rows = null; titles.errorKey = SS.daily.errorKey(err); }
    renderTitles();
  }

  titleList.addEventListener("click", async function (e) {
    if (e.target.closest("[data-title-retry]")) { titles.errorKey = null; renderTitles(); loadTitles(); return; }
    var opt = e.target.closest("[data-title]");
    if (!opt || opt.disabled || titles.busy || opt.getAttribute("aria-checked") === "true") return;
    var raw = opt.getAttribute("data-title"), id = raw === "" ? null : Number(raw);
    titles.busy = true; titles.msg = { key: "title.saving" }; renderTitles();
    try {
      await SS.daily.setTitle(id);
      SS.renderNav();
      titles.msg = { key: "title.saved", kind: "ok" };
    } catch (err) {
      console.error(err);
      titles.msg = { key: SS.daily.errorKey(err), kind: "bad" };
    }
    titles.busy = false; renderTitles();
    var checked = titleList.querySelector('[aria-checked="true"]'); if (checked) checked.focus();
  });

  function pick(key, focus) {
    selected = key || null;
    say("");
    render();
    if (focus) { var el = grid.querySelector('[aria-checked="true"]'); if (el) el.focus(); }
  }

  grid.addEventListener("click", function (e) {
    var opt = e.target.closest("[data-avatar]");
    if (opt) pick(opt.getAttribute("data-avatar"), true);
  });
  /* Arrow keys move the selection, as in a native radio group. */
  grid.addEventListener("keydown", function (e) {
    var step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    var keys = [null].concat(SS.AVATAR_KEYS);
    pick(keys[(keys.indexOf(selected) + step + keys.length) % keys.length], true);
  });

  save.addEventListener("click", async function () {
    save.disabled = true; say("profile.saving");
    try {
      await SS.auth.saveAvatar(selected);
      SS.renderNav();
      say("profile.saved", "ok");
    } catch (err) {
      console.error(err);
      var text = String((err && (err.message || err.code)) || "");
      /* Missing column or missing column grant: the upgrade script has not been run. */
      var needSql = /avatar_key|schema cache|permission denied|42703|42501|PGRST204/i.test(text + " " + ((err && err.code) || ""));
      say(needSql ? "profile.needSql" : "profile.saveFail", "bad");
    }
    render();
  });

  document.addEventListener("langchange", render);

  SS.auth.ready.then(function () {
    if (!SS.auth.user) return;
    selected = SS.auth.avatarKey();
    render();
    loadTitles();
    loadFrames();
  });
})();
