/* SyntaxSec — scam-wall.html: Community Scam Wall (Task 13).
   Three tabs: the wall (approved messages), share a scam, my submissions.

   Privacy: the pasted original stays in this page only. js/redact.js removes
   personal details in the browser, the user checks and edits the result,
   and only that cleaned text goes to submit_scam(). The wall never shows
   who sent anything (the table doesn't even let users read user_id).
   Text from the phishing checker arrives through sessionStorage (never the
   URL) and is removed from there as soon as it is read. */
(function () {
  "use strict";
  var SS = window.SS, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "sw.title": "Scam Wall", "sw.h1": "Community Scam Wall",
      "sw.lead": "Real scam messages that learners received, with every personal detail removed. Read them, learn the tricks, and share the ones that reach you.",
      "sw.tabWall": "The wall", "sw.tabSubmit": "Share a scam", "sw.tabMine": "My submissions",
      "sw.category": "Type of scam", "sw.channel": "Where it arrived", "sw.language": "Language", "sw.origLang": "Language of the message",
      "sw.all": "All", "sw.choose": "Choose…", "sw.loading": "Loading…",
      "sw.count": "Showing {n} of {total} messages", "sw.empty": "Nothing on the wall yet. Be the first to share a scam you received.",
      "sw.noMatch": "No messages match these filters.", "sw.inQuiz": "🕵️ In Spot the Fake",
      "sw.privacy": "Your browser removes emails, phone numbers, card and account numbers, links (only the website name stays) and names after greetings. Only the cleaned text is sent, and your name is never shown on the wall.",
      "sw.step1": "1. Paste the message you received", "sw.rawPh": "Paste the whole SMS or email here…", "sw.rawHint": "This box never leaves your browser.",
      "sw.cleanBtn": "Remove personal details", "sw.step2": "2. Check the cleaned text", "sw.preview": "Preview",
      "sw.editLabel": "You can still edit it. Remove anything else that could identify you.",
      "sw.removed": "Removed: {list}.", "sw.removedNone": "Nothing was found to remove. Read the text carefully before you send it.",
      "sw.r.email": "{n} email address(es)", "sw.r.link": "{n} link(s) (website name kept, made unclickable)", "sw.r.iban": "{n} IBAN(s)",
      "sw.r.card": "{n} card number(s)", "sw.r.phone": "{n} phone or account number(s)", "sw.r.name": "{n} name(s)",
      "sw.confirm": "I checked the text above: nothing in it identifies me or anyone else.",
      "sw.send": "Send for review", "sw.sending": "Sending…", "sw.reviewNote": "An admin reads every message before it appears on the wall.",
      "sw.needRaw": "Paste a message first (at least 20 characters).", "sw.needChoice": "Choose the type of scam and where it arrived.",
      "sw.needOk": "Tick the box to confirm you checked the text.", "sw.tooShort": "The cleaned text must be 20 to 4,000 characters long.",
      "sw.stillPersonal": "The text still seems to contain an email address, a full link or a long number. Press 🧹 again or remove it by hand.",
      "sw.sent": "Thank you! Your message is waiting for review. You can follow it under My submissions.",
      "sw.mineNote": "Only you can see this list. You can withdraw a message while it is still waiting for review.",
      "sw.mineEmpty": "You haven't shared anything yet.",
      "sw.st.pending": "⏳ Waiting for review", "sw.st.approved": "✅ On the wall", "sw.st.rejected": "✗ Not accepted",
      "sw.note": "Note from the admin: {note}", "sw.withdraw": "Withdraw", "sw.withdrawn": "Withdrawn.",
      "sw.confirmWithdraw": "Withdraw this message? It will be deleted.",
      "sw.e.network": "Can't reach the server. Check your connection and try again.",
      "sw.e.needSql": "The Scam Wall isn't set up yet: sql/T13_scam_wall.sql has to be run first.",
      "sw.e.rate": "You've shared a lot in a short time. Please wait a little (at most 3 a minute and 10 a day).",
      "sw.e.signIn": "Please sign in again.", "sw.e.generic": "Something went wrong. Please try again."
    },
    az: {
      "sw.title": "Fırıldaq divarı", "sw.h1": "İcma fırıldaq divarı",
      "sw.lead": "Öyrənənlərin aldığı real fırıldaq mesajları, bütün şəxsi məlumatlar silinmiş halda. Onları oxuyun, hiylələri öyrənin və sizə gələnləri paylaşın.",
      "sw.tabWall": "Divar", "sw.tabSubmit": "Fırıldağı paylaş", "sw.tabMine": "Göndərdiklərim",
      "sw.category": "Fırıldağın növü", "sw.channel": "Haradan gəlib", "sw.language": "Dil", "sw.origLang": "Mesajın dili",
      "sw.all": "Hamısı", "sw.choose": "Seçin…", "sw.loading": "Yüklənir…",
      "sw.count": "{total} mesajdan {n} göstərilir", "sw.empty": "Divarda hələ heç nə yoxdur. Aldığınız fırıldağı ilk paylaşan siz olun.",
      "sw.noMatch": "Bu filtrlərə uyğun mesaj yoxdur.", "sw.inQuiz": "🕵️ “Saxtanı tap”da var",
      "sw.privacy": "Brauzeriniz e-poçt ünvanlarını, telefon nömrələrini, kart və hesab nömrələrini, keçidləri (yalnız sayt adı qalır) və salamlaşmadan sonrakı adları silir. Yalnız təmizlənmiş mətn göndərilir və adınız divarda heç vaxt göstərilmir.",
      "sw.step1": "1. Aldığınız mesajı yapışdırın", "sw.rawPh": "SMS-i və ya məktubu bütövlükdə bura yapışdırın…", "sw.rawHint": "Bu qutu heç vaxt brauzerinizdən çıxmır.",
      "sw.cleanBtn": "Şəxsi məlumatları sil", "sw.step2": "2. Təmizlənmiş mətni yoxlayın", "sw.preview": "Önizləmə",
      "sw.editLabel": "Onu hələ də dəyişə bilərsiniz. Sizi tanıda biləcək başqa nə varsa, silin.",
      "sw.removed": "Silindi: {list}.", "sw.removedNone": "Silinəcək heç nə tapılmadı. Göndərməzdən əvvəl mətni diqqətlə oxuyun.",
      "sw.r.email": "{n} e-poçt ünvanı", "sw.r.link": "{n} keçid (sayt adı saxlanıb, klikləməz edilib)", "sw.r.iban": "{n} IBAN",
      "sw.r.card": "{n} kart nömrəsi", "sw.r.phone": "{n} telefon və ya hesab nömrəsi", "sw.r.name": "{n} ad",
      "sw.confirm": "Yuxarıdakı mətni yoxladım: orada məni və ya başqasını tanıdan heç nə yoxdur.",
      "sw.send": "Yoxlamaya göndər", "sw.sending": "Göndərilir…", "sw.reviewNote": "Divarda görünməzdən əvvəl hər mesajı admin oxuyur.",
      "sw.needRaw": "Əvvəlcə mesajı yapışdırın (ən azı 20 simvol).", "sw.needChoice": "Fırıldağın növünü və haradan gəldiyini seçin.",
      "sw.needOk": "Mətni yoxladığınızı təsdiqləmək üçün qutunu işarələyin.", "sw.tooShort": "Təmizlənmiş mətn 20-dən 4000-ə qədər simvol olmalıdır.",
      "sw.stillPersonal": "Mətndə hələ də e-poçt ünvanı, tam keçid və ya uzun nömrə var kimi görünür. 🧹 düyməsini yenidən basın və ya onu əl ilə silin.",
      "sw.sent": "Təşəkkürlər! Mesajınız yoxlanılmağı gözləyir. Onu “Göndərdiklərim” bölməsində izləyə bilərsiniz.",
      "sw.mineNote": "Bu siyahını yalnız siz görürsünüz. Mesaj hələ yoxlanılmağı gözləyərkən onu geri götürə bilərsiniz.",
      "sw.mineEmpty": "Hələ heç nə paylaşmamısınız.",
      "sw.st.pending": "⏳ Yoxlanılmağı gözləyir", "sw.st.approved": "✅ Divardadır", "sw.st.rejected": "✗ Qəbul olunmayıb",
      "sw.note": "Adminin qeydi: {note}", "sw.withdraw": "Geri götür", "sw.withdrawn": "Geri götürüldü.",
      "sw.confirmWithdraw": "Bu mesaj geri götürülsün? O silinəcək.",
      "sw.e.network": "Serverə qoşulmaq mümkün olmadı. Bağlantınızı yoxlayıb yenidən cəhd edin.",
      "sw.e.needSql": "Fırıldaq divarı hələ qurulmayıb: əvvəlcə sql/T13_scam_wall.sql işə salınmalıdır.",
      "sw.e.rate": "Qısa müddətdə çox paylaşdınız. Bir az gözləyin (dəqiqədə ən çox 3, gündə 10).",
      "sw.e.signIn": "Yenidən daxil olun.", "sw.e.generic": "Nəsə alınmadı. Yenidən cəhd edin."
    }
  });

  var CATS = ["bank", "delivery", "prize", "job", "investment", "account", "shopping", "family", "other"];
  var state = { tab: "wall", wall: null, mine: null, counts: null, errKey: "", resultKey: "" };
  var DRAFT_KEY = "ss-scam-draft";

  /* The same checks submit_scam() makes in the database. */
  function stillPersonal(t) {
    return /[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}/i.test(t) || /(https?|hxxps?):\/\/|www\./i.test(t) || /[0-9]{9,}/.test(t.replace(/[\s()-]/g, ""));
  }
  function errKey(err) {
    var msg = String((err && (err.message || err.details)) || err || ""), code = String((err && err.code) || "");
    if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg)) return "sw.e.network";
    if (/PGRST20[0-9]|42P01|42883/.test(code) || /could not find the (table|function)|schema cache|does not exist/i.test(msg)) return "sw.e.needSql";
    if (/rate_limited/.test(msg)) return "sw.e.rate";
    if (/not_redacted/.test(msg)) return "sw.stillPersonal";
    if (/bad_length/.test(msg)) return "sw.tooShort";
    if (code === "42501" || /not_logged_in|jwt/i.test(msg)) return "sw.e.signIn";
    return "sw.e.generic";
  }
  function showErr(key) { state.errKey = key || ""; $("sw-err").textContent = key ? SS.t(key) : ""; }
  function badges(r) {
    return '<span class="badge plain">' + e(SS.t("sw.cat." + r.category)) + '</span> <span class="badge plain">' + e(SS.t("sw.ch." + r.channel)) +
      '</span> <span class="badge plain">' + e(SS.t("sw.lang." + r.original_language)) + "</span>";
  }
  function when(d) { try { return new Date(d).toLocaleDateString(SS.lang === "az" ? "az-AZ" : "en-GB", { year: "numeric", month: "short", day: "numeric" }); } catch (x) { return ""; } }

  /* ------------------------------------------------------------ tabs */
  function setTab(tab, focus) {
    state.tab = tab;
    document.querySelectorAll("#sw-tabs [data-sw-tab]").forEach(function (b) {
      var on = b.getAttribute("data-sw-tab") === tab;
      b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    $("sw-wall").hidden = tab !== "wall"; $("sw-submit").hidden = tab !== "submit"; $("sw-mine").hidden = tab !== "mine";
    if (tab === "wall" && !state.wall) loadWall();
    if (tab === "mine") loadMine();
    if (location.hash !== "#" + tab) history.replaceState(null, "", "#" + tab);
  }
  $("sw-tabs").addEventListener("click", function (ev) { var b = ev.target.closest("[data-sw-tab]"); if (b) setTab(b.getAttribute("data-sw-tab")); });
  $("sw-tabs").addEventListener("keydown", function (ev) {
    var order = ["wall", "submit", "mine"], i = order.indexOf(state.tab);
    if (ev.key === "ArrowRight") i = (i + 1) % 3; else if (ev.key === "ArrowLeft") i = (i + 2) % 3;
    else if (ev.key === "Home") i = 0; else if (ev.key === "End") i = 2; else return;
    ev.preventDefault(); setTab(order[i], true);
  });

  /* ------------------------------------------------------------ the wall */
  async function loadWall() {
    var sb = window._supabase;
    if (!sb) { showErr("sw.e.network"); return; }
    /* Only the columns users may read: user_id and admin_note are not among them. */
    var res = await sb.from("scam_submissions").select("id, original_language, channel, category, redacted_text, in_quiz, created_at")
      .eq("status", "approved").order("created_at", { ascending: false }).limit(300);
    if (res.error) { console.error(res.error); showErr(errKey(res.error)); $("sw-list").innerHTML = ""; return; }
    state.wall = res.data || [];
    renderWall();
  }
  function renderWall() {
    if (!state.wall) return;
    var cat = $("sw-f-cat").value, ch = $("sw-f-ch").value, lang = $("sw-f-lang").value;
    var shown = state.wall.filter(function (r) { return (!cat || r.category === cat) && (!ch || r.channel === ch) && (!lang || r.original_language === lang); });
    $("sw-count").textContent = state.wall.length ? SS.t("sw.count", { n: shown.length, total: state.wall.length }) : "";
    if (!state.wall.length) { $("sw-list").innerHTML = '<p class="dim">' + e(SS.t("sw.empty")) + "</p>"; return; }
    if (!shown.length) { $("sw-list").innerHTML = '<p class="dim">' + e(SS.t("sw.noMatch")) + "</p>"; return; }
    $("sw-list").innerHTML = shown.map(function (r) {
      return '<article class="card sw-card"><div class="sw-meta">' + badges(r) + (r.in_quiz ? ' <span class="badge mint">' + e(SS.t("sw.inQuiz")) + "</span>" : "") + "</div>" +
        '<div class="sw-text" lang="' + (r.original_language === "other" ? "" : e(r.original_language)) + '">' + SS.redact.highlight(r.redacted_text) + "</div>" +
        '<p class="small dim" style="margin:8px 0 0">' + e(when(r.created_at)) + "</p></article>";
    }).join("");
  }
  ["sw-f-cat", "sw-f-ch", "sw-f-lang"].forEach(function (id) { $(id).addEventListener("change", renderWall); });

  /* ------------------------------------------------------------ share a scam */
  function summary() {
    if (!state.counts) { $("sw-summary").textContent = ""; return; }
    var parts = ["email", "link", "iban", "card", "phone", "name"].filter(function (k) { return state.counts[k]; })
      .map(function (k) { return SS.t("sw.r." + k, { n: state.counts[k] }); });
    $("sw-summary").textContent = parts.length ? SS.t("sw.removed", { list: parts.join(", ") }) : SS.t("sw.removedNone");
  }
  function preview() { $("sw-preview").innerHTML = SS.redact.highlight($("sw-clean").value); }
  function clean() {
    var raw = $("sw-raw").value;
    showResult("");
    if (raw.replace(/\s/g, "").length < 20) { showResult("sw.needRaw", "bad"); return; }
    var r = SS.redact(raw);
    state.counts = r.counts;
    $("sw-clean").value = r.text;
    $("sw-lang").value = SS.redact.guessLang(raw);
    $("sw-ok").checked = false;
    $("sw-step2").hidden = false;
    summary(); preview();
    $("sw-summary").scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  function showResult(key, kind) {
    state.resultKey = key; state.resultKind = kind;
    $("sw-result").innerHTML = key ? '<div class="notice ' + (kind || "info") + '" style="margin-top:14px"><span aria-hidden="true">' + (kind === "ok" ? "✅" : "⚠️") +
      "</span><span>" + e(SS.t(key)) + "</span></div>" : "";
  }
  $("sw-clean-btn").addEventListener("click", clean);
  $("sw-clean").addEventListener("input", function () { $("sw-ok").checked = false; preview(); });

  $("sw-form").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    if ($("sw-step2").hidden) { clean(); return; }
    /* Clean once more, in case something was typed or pasted into the edit box. */
    var text = SS.redact($("sw-clean").value).text;
    if (text !== $("sw-clean").value.trim()) { $("sw-clean").value = text; preview(); $("sw-ok").checked = false; }
    if (text.length < 20 || text.length > 4000) { showResult("sw.tooShort", "bad"); return; }
    if (stillPersonal(text)) { showResult("sw.stillPersonal", "bad"); return; }
    if (!$("sw-cat").value || !$("sw-ch").value) { showResult("sw.needChoice", "bad"); return; }
    if (!$("sw-ok").checked) { showResult("sw.needOk", "bad"); $("sw-ok").focus(); return; }
    var btn = $("sw-send");
    btn.disabled = true; btn.lastElementChild.textContent = SS.t("sw.sending");
    try {
      var res = await window._supabase.rpc("submit_scam", { p_text: text, p_language: $("sw-lang").value, p_channel: $("sw-ch").value, p_category: $("sw-cat").value });
      if (res.error) throw res.error;
      $("sw-raw").value = ""; $("sw-clean").value = ""; $("sw-ok").checked = false; $("sw-cat").value = ""; $("sw-ch").value = "";
      $("sw-step2").hidden = true; state.counts = null; state.mine = null;
      showResult("sw.sent", "ok");
      SS.toast(SS.t("sw.sent"), "ok");
    } catch (err) {
      console.error(err);
      showResult(errKey(err), "bad");
    } finally {
      btn.disabled = false; btn.lastElementChild.textContent = SS.t("sw.send");
    }
  });

  /* ------------------------------------------------------------ my submissions */
  async function loadMine() {
    var sb = window._supabase;
    if (!sb) return;
    var res = await sb.rpc("my_scam_submissions");
    if (res.error) { console.error(res.error); showErr(errKey(res.error)); return; }
    state.mine = res.data || [];
    renderMine();
  }
  function renderMine() {
    if (!state.mine) return;
    $("sw-mine-list").innerHTML = state.mine.length ? state.mine.map(function (r) {
      var cls = r.status === "approved" ? "mint" : r.status === "rejected" ? "coral" : "sun";
      return '<article class="card sw-card" style="margin-bottom:14px"><div class="row between"><div class="sw-meta">' + badges(r) + "</div>" +
        '<span class="badge ' + cls + '">' + e(SS.t("sw.st." + r.status)) + "</span></div>" +
        '<div class="sw-text">' + SS.redact.highlight(r.redacted_text) + "</div>" +
        (r.admin_note ? '<p class="small" style="margin:10px 0 0"><b>' + e(SS.t("sw.note", { note: r.admin_note })) + "</b></p>" : "") +
        '<div class="row between" style="margin-top:10px"><span class="small dim">' + e(when(r.created_at)) + "</span>" +
        (r.status === "pending" ? '<button class="btn ghost sm" type="button" data-sw-del="' + r.id + '">' + e(SS.t("sw.withdraw")) + "</button>" : "") + "</div></article>";
    }).join("") : '<p class="dim">' + e(SS.t("sw.mineEmpty")) + "</p>";
  }
  $("sw-mine-list").addEventListener("click", async function (ev) {
    var b = ev.target.closest("[data-sw-del]"); if (!b) return;
    if (!window.confirm(SS.t("sw.confirmWithdraw"))) return;
    b.disabled = true;
    var res = await window._supabase.from("scam_submissions").delete().eq("id", b.getAttribute("data-sw-del")).select("id");
    if (res.error || !res.data || !res.data.length) { console.error(res.error); SS.toast(SS.t("sw.e.generic"), "bad"); b.disabled = false; return; }
    SS.toast(SS.t("sw.withdrawn"), "ok");
    loadMine();
  });

  /* ------------------------------------------------------------ start */
  document.addEventListener("langchange", function () {
    if (state.errKey) showErr(state.errKey);
    if (state.resultKey) showResult(state.resultKey, state.resultKind);
    summary(); renderWall(); renderMine();
  });

  (async function start() {
    var draft = null;
    try { draft = sessionStorage.getItem(DRAFT_KEY); sessionStorage.removeItem(DRAFT_KEY); } catch (x) {}
    var first = (location.hash || "").slice(1);
    if (draft) { $("sw-raw").value = draft; first = "submit"; }
    if (SS.auth && SS.auth.ready) { try { await SS.auth.ready; } catch (x) {} }
    setTab(["wall", "submit", "mine"].indexOf(first) !== -1 ? first : "wall");
    if (draft) clean();
  })();
})();
