/* SyntaxSec — admin.html "Scam Wall" tab (Task 13): moderate what users send.
   The list comes from admin_scam_list() and every decision goes through
   moderate_scam(); both check is_admin() in the database, so this page
   can't do anything a normal user's browser couldn't be refused.
   Loaded after the other admin scripts (and js/redact.js for highlighting). */
(function () {
  "use strict";
  var SS = window.SS, sb = window._supabase, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "adm.tabScams": "Scam Wall",
      "adm.sw.p": "Messages users sent to the Scam Wall. Only approved ones are shown to other users, without the sender's name. Read each one: if anything personal is left, reject it with a note.",
      "adm.sw.pending": "Waiting", "adm.sw.approved": "Approved", "adm.sw.rejected": "Rejected",
      "adm.sw.empty": "Nothing here.", "adm.sw.loadFail": "Could not load the messages: {msg}. Has sql/T13_scam_wall.sql been run?",
      "adm.sw.note": "Note to the sender (optional, they see it under My submissions)",
      "adm.sw.quiz": "Add to Spot the Fake", "adm.sw.whyEn": "Why it's a scam (English)", "adm.sw.whyAz": "Why it's a scam (Azerbaijani)",
      "adm.sw.quizHelp": "Approved messages with both explanations are mixed into the quiz.",
      "adm.sw.approve": "✅ Approve", "adm.sw.save": "💾 Save", "adm.sw.reject": "✗ Reject", "adm.sw.back": "⏳ Back to waiting", "adm.sw.delete": "Delete",
      "adm.sw.sent": "Sent {date}", "adm.sw.reviewed": "reviewed {date}",
      "adm.sw.needWhy": "To add it to the quiz, write why it's a scam in both languages.",
      "adm.sw.done": "Saved.", "adm.sw.fail": "Saving failed: {msg}",
      "adm.sw.confirmDel": "Delete this message for good?", "adm.sw.confirmDelSub": "It disappears from the wall, the quiz and the sender's list. Rejecting keeps it, so the sender can see why."
    },
    az: {
      "adm.tabScams": "Fırıldaq divarı",
      "adm.sw.p": "İstifadəçilərin Fırıldaq divarına göndərdiyi mesajlar. Digər istifadəçilərə yalnız təsdiqlənənlər, göndərənin adı olmadan göstərilir. Hər birini oxuyun: şəxsi nəsə qalıbsa, qeyd yazıb rədd edin.",
      "adm.sw.pending": "Gözləyir", "adm.sw.approved": "Təsdiqlənib", "adm.sw.rejected": "Rədd edilib",
      "adm.sw.empty": "Burada heç nə yoxdur.", "adm.sw.loadFail": "Mesajları yükləmək mümkün olmadı: {msg}. sql/T13_scam_wall.sql işə salınıbmı?",
      "adm.sw.note": "Göndərənə qeyd (istəyə bağlı, o, “Göndərdiklərim”də görür)",
      "adm.sw.quiz": "“Saxtanı tap”a əlavə et", "adm.sw.whyEn": "Niyə fırıldaqdır (ingiliscə)", "adm.sw.whyAz": "Niyə fırıldaqdır (azərbaycanca)",
      "adm.sw.quizHelp": "Hər iki izahı olan təsdiqlənmiş mesajlar viktorinaya qatılır.",
      "adm.sw.approve": "✅ Təsdiqlə", "adm.sw.save": "💾 Saxla", "adm.sw.reject": "✗ Rədd et", "adm.sw.back": "⏳ Gözləməyə qaytar", "adm.sw.delete": "Sil",
      "adm.sw.sent": "Göndərilib: {date}", "adm.sw.reviewed": "yoxlanılıb: {date}",
      "adm.sw.needWhy": "Viktorinaya əlavə etmək üçün niyə fırıldaq olduğunu hər iki dildə yazın.",
      "adm.sw.done": "Saxlanıldı.", "adm.sw.fail": "Saxlamaq alınmadı: {msg}",
      "adm.sw.confirmDel": "Bu mesaj həmişəlik silinsin?", "adm.sw.confirmDelSub": "O, divardan, viktorinadan və göndərənin siyahısından yox olur. Rədd etmək onu saxlayır ki, göndərən səbəbi görsün."
    }
  });

  var data = { status: "pending", list: null, loaded: false };

  function when(d) { try { return d ? new Date(d).toLocaleString(SS.lang === "az" ? "az-AZ" : "en-GB", { dateStyle: "medium", timeStyle: "short" }) : ""; } catch (x) { return ""; } }
  function alertBox(msg) {
    $("sw-adm-alert").innerHTML = msg ? '<div class="notice bad" style="margin-bottom:14px"><span aria-hidden="true">⚠️</span><span class="grow">' + e(msg) + "</span></div>" : "";
  }

  async function load() {
    var res = await sb.rpc("admin_scam_list", { p_status: data.status });
    if (res.error) { console.error(res.error); alertBox(SS.t("adm.sw.loadFail", { msg: res.error.message })); return; }
    alertBox("");
    data.list = res.data || []; data.loaded = true;
    if (data.status === "pending") $("sw-adm-n").textContent = data.list.length ? "(" + data.list.length + ")" : "";
    render();
  }

  function render() {
    if (!data.list) return;
    document.querySelectorAll("#sw-adm-filter [data-sw-status]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-sw-status") === data.status ? "true" : "false"); });
    $("sw-adm-list").innerHTML = data.list.length ? data.list.map(function (r) {
      var id = r.id;
      return '<article class="panel adm-scam" data-id="' + id + '">' +
        '<div class="row between"><div class="sw-meta"><span class="badge plain">' + e(SS.t("sw.cat." + r.category)) + '</span><span class="badge plain">' + e(SS.t("sw.ch." + r.channel)) +
          '</span><span class="badge plain">' + e(SS.t("sw.lang." + r.original_language)) + '</span></div><span class="small dim">#' + id + " · " + e(SS.t("adm.sw.sent", { date: when(r.created_at) })) +
          (r.reviewed_at ? " · " + e(SS.t("adm.sw.reviewed", { date: when(r.reviewed_at) })) : "") + "</span></div>" +
        '<div class="sw-text" style="margin:12px 0">' + SS.redact.highlight(r.redacted_text) + "</div>" +
        '<div class="field"><label for="sw-note-' + id + '">' + e(SS.t("adm.sw.note")) + '</label><textarea id="sw-note-' + id + '" maxlength="500" rows="2">' + e(r.admin_note || "") + "</textarea></div>" +
        '<label class="sw-confirm" style="margin-top:6px"><input type="checkbox" data-quiz' + (r.in_quiz ? " checked" : "") + "> <span>🕵️ " + e(SS.t("adm.sw.quiz")) + "</span></label>" +
        '<div class="quiz-why" ' + (r.in_quiz ? "" : "hidden") + ' style="margin-top:10px">' +
          '<div class="field"><label for="sw-en-' + id + '">' + e(SS.t("adm.sw.whyEn")) + '</label><textarea id="sw-en-' + id + '" maxlength="600" rows="3">' + e(r.quiz_why_en || "") + "</textarea></div>" +
          '<div class="field"><label for="sw-az-' + id + '">' + e(SS.t("adm.sw.whyAz")) + '</label><textarea id="sw-az-' + id + '" maxlength="600" rows="3">' + e(r.quiz_why_az || "") + "</textarea></div>" +
          '<p class="small dim" style="grid-column:1/-1;margin:0">' + e(SS.t("adm.sw.quizHelp")) + "</p></div>" +
        '<div class="row" style="margin-top:12px;justify-content:flex-end">' +
          '<button class="btn sm" type="button" data-act="approved">' + e(SS.t(r.status === "approved" ? "adm.sw.save" : "adm.sw.approve")) + "</button>" +
          (r.status !== "rejected" ? '<button class="btn ghost sm" type="button" data-act="rejected">' + e(SS.t("adm.sw.reject")) + "</button>" : "") +
          (r.status !== "pending" ? '<button class="btn ghost sm" type="button" data-act="pending">' + e(SS.t("adm.sw.back")) + "</button>" : "") +
          '<button class="btn sm danger" type="button" data-act="delete">' + e(SS.t("adm.sw.delete")) + "</button>" +
        "</div></article>";
    }).join("") : '<p class="dim">' + e(SS.t("adm.sw.empty")) + "</p>";
  }

  async function act(card, what, btn) {
    var id = Number(card.getAttribute("data-id"));
    if (what === "delete") {
      if (!(await ask(SS.t("adm.sw.confirmDel"), SS.t("adm.sw.confirmDelSub")))) { btn.focus(); return; }
      var d = await sb.from("scam_submissions").delete().eq("id", id).select("id");
      if (d.error || !d.data || !d.data.length) { console.error(d.error); SS.toast(SS.t("adm.sw.fail", { msg: d.error ? d.error.message : "0 rows" }), "bad"); return; }
      SS.toast(SS.t("adm.sw.done"), "ok"); load(); return;
    }
    var quiz = card.querySelector("[data-quiz]").checked && what === "approved";
    var en = $("sw-en-" + id).value.trim(), az = $("sw-az-" + id).value.trim();
    if (quiz && (!en || !az)) { SS.toast(SS.t("adm.sw.needWhy"), "bad"); (en ? $("sw-az-" + id) : $("sw-en-" + id)).focus(); return; }
    btn.disabled = true;
    var res = await sb.rpc("moderate_scam", { p_id: id, p_status: what, p_note: $("sw-note-" + id).value.trim() || null, p_in_quiz: quiz, p_why_en: en || null, p_why_az: az || null });
    btn.disabled = false;
    if (res.error) { console.error(res.error); SS.toast(SS.t("adm.sw.fail", { msg: res.error.message }), "bad"); return; }
    SS.toast(SS.t("adm.sw.done"), "ok");
    load();
  }

  /* The page's shared confirm dialog (#confirm-modal). */
  function ask(text, sub) {
    var modal = $("confirm-modal");
    $("confirm-text").textContent = text; $("confirm-sub").textContent = sub || "";
    modal.classList.add("open");
    setTimeout(function () { $("confirm-no").focus(); }, 60);
    return new Promise(function (resolve) {
      function done(answer) {
        modal.classList.remove("open");
        $("confirm-yes").removeEventListener("click", yes); $("confirm-no").removeEventListener("click", no);
        modal.removeEventListener("click", outside); document.removeEventListener("keydown", esc);
        resolve(answer);
      }
      function yes() { done(true); } function no() { done(false); }
      function outside(ev) { if (ev.target === modal) done(false); }
      function esc(ev) { if (ev.key === "Escape") done(false); }
      $("confirm-yes").addEventListener("click", yes); $("confirm-no").addEventListener("click", no);
      modal.addEventListener("click", outside); document.addEventListener("keydown", esc);
    });
  }

  $("sw-adm-filter").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-sw-status]"); if (!b) return;
    data.status = b.getAttribute("data-sw-status"); data.list = null;
    $("sw-adm-list").innerHTML = "";
    load();
  });
  $("sw-adm-list").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-act]"); if (!b) return;
    act(b.closest("[data-id]"), b.getAttribute("data-act"), b);
  });
  $("sw-adm-list").addEventListener("change", function (ev) {
    if (!ev.target.matches("[data-quiz]")) return;
    var box = ev.target.closest("[data-id]").querySelector(".quiz-why");
    box.hidden = !ev.target.checked;
  });

  $("adm-tabs").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-tab]"); if (!b) return;
    var on = b.getAttribute("data-tab") === "scams";
    $("tab-scams").hidden = !on;
    if (on && !data.loaded && SS.auth.isAdmin()) load();
  });
  document.addEventListener("langchange", render);
})();
