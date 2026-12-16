/* SyntaxSec — cases.html: Log Detective (Task 11).
   Lists the cases, opens one in a log viewer (line numbers, filter, select
   lines, "mark as evidence") with the investigator's questions next to it.
   The answers are NOT in this page: submit_case() in the database checks
   them against salted hashes that players can't read, and keeps the best
   score. Everything from the database is shown with textContent / SS.esc.
   Evidence marks are only a note-taking help and stay in this browser
   (localStorage); they are not sent anywhere. */
(function () {
  "use strict";
  var SS = window.SS, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "cs.title": "Log Detective", "cs.h1": "Log Detective",
      "cs.lead": "Read a fake log file, collect evidence and answer the investigator's questions. Every log here is made up, and every IP address comes from ranges reserved for examples.",
      "cs.loading": "Loading…", "cs.all": "All cases", "cs.evidence": "Evidence", "cs.questions": "Questions",
      "cs.empty": "No cases yet. An admin can import them in the admin panel.",
      "cs.notFound": "That case was not found. Pick one from the list.",
      "cs.filter": "Filter the log", "cs.filterPh": "Filter lines, e.g. Failed password",
      "cs.mark": "Mark as evidence", "cs.markN": "Mark {n} line(s) as evidence",
      "cs.logHelp": "Click a line (or use ↑/↓ and Space) to select it, then press 📌 to keep it as evidence.",
      "cs.count": "Showing {shown} of {total} lines", "cs.countAll": "{total} lines",
      "cs.noEvidence": "Nothing yet. Select suspicious lines in the log and press 📌.",
      "cs.remove": "Remove line {n} from evidence", "cs.jump": "Show line {n} in the log",
      "cs.lineLabel": "Line {n}",
      "cs.diff.easy": "Easy", "cs.diff.medium": "Medium", "cs.diff.hard": "Hard",
      "cs.nQ": "{n} questions", "cs.solved": "Solved", "cs.best": "Best: {s}/{t}", "cs.draft": "Draft",
      "cs.hint": "Hint", "cs.check": "Check my answers", "cs.checking": "Checking…",
      "cs.fillAll": "Answer every question first.",
      "cs.right": "✓ Right", "cs.wrong": "✗ Not right yet",
      "cs.score": "You got {s} of {t} right. Look again at the ones marked ✗.",
      "cs.solvedH": "Case solved! 🎉", "cs.solvedP": "Great detective work. Learn more about the techniques in this case:",
      "cs.solvedToast": "Case solved: {t} 🎉",
      "cs.draftNote": "This is a draft. Answers can only be checked once it is published.",
      "cs.e.network": "Cannot reach the server. Check your connection and try again.",
      "cs.e.needSql": "Log Detective is not enabled in the database yet. The site administrator needs to run sql/T11_log_detective.sql in Supabase.",
      "cs.e.signIn": "Your session has ended. Log in again.",
      "cs.e.rate": "That's a lot of checks. Wait a minute, then try again.",
      "cs.e.missing": "This case isn't ready yet: some answers are missing. Please tell an admin.",
      "cs.e.generic": "Something went wrong. Please try again."
    },
    az: {
      "cs.title": "Jurnal detektivi", "cs.h1": "Jurnal detektivi",
      "cs.lead": "Saxta jurnal faylını oxuyun, sübut toplayın və müstəntiqin suallarını cavablandırın. Buradakı bütün jurnallar uydurmadır və bütün IP ünvanları nümunələr üçün ayrılmış diapazonlardandır.",
      "cs.loading": "Yüklənir…", "cs.all": "Bütün işlər", "cs.evidence": "Sübutlar", "cs.questions": "Suallar",
      "cs.empty": "Hələ iş yoxdur. Admin onları admin panelində idxal edə bilər.",
      "cs.notFound": "Bu iş tapılmadı. Siyahıdan birini seçin.",
      "cs.filter": "Jurnalı filtrlə", "cs.filterPh": "Sətirləri filtrləyin, məs. Failed password",
      "cs.mark": "Sübut kimi qeyd et", "cs.markN": "{n} sətri sübut kimi qeyd et",
      "cs.logHelp": "Sətri seçmək üçün üzərinə klikləyin (və ya ↑/↓ və Space), sonra onu sübut kimi saxlamaq üçün 📌 basın.",
      "cs.count": "{total} sətirdən {shown} göstərilir", "cs.countAll": "{total} sətir",
      "cs.noEvidence": "Hələ heç nə yoxdur. Jurnalda şübhəli sətirləri seçin və 📌 basın.",
      "cs.remove": "{n}-ci sətri sübutlardan sil", "cs.jump": "{n}-ci sətri jurnalda göstər",
      "cs.lineLabel": "Sətir {n}",
      "cs.diff.easy": "Asan", "cs.diff.medium": "Orta", "cs.diff.hard": "Çətin",
      "cs.nQ": "{n} sual", "cs.solved": "Həll olunub", "cs.best": "Ən yaxşı: {s}/{t}", "cs.draft": "Qaralama",
      "cs.hint": "İpucu", "cs.check": "Cavablarımı yoxla", "cs.checking": "Yoxlanılır…",
      "cs.fillAll": "Əvvəlcə bütün suallara cavab verin.",
      "cs.right": "✓ Düzdür", "cs.wrong": "✗ Hələ düz deyil",
      "cs.score": "{t} sualdan {s}-nə düz cavab verdiniz. ✗ ilə işarələnənlərə yenidən baxın.",
      "cs.solvedH": "İş həll olundu! 🎉", "cs.solvedP": "Əla detektiv işi. Bu işdəki texnikalar haqqında daha çox öyrənin:",
      "cs.solvedToast": "İş həll olundu: {t} 🎉",
      "cs.draftNote": "Bu, qaralamadır. Cavablar yalnız dərc olunduqdan sonra yoxlanıla bilər.",
      "cs.e.network": "Serverə qoşulmaq mümkün deyil. Bağlantınızı yoxlayın və yenidən cəhd edin.",
      "cs.e.needSql": "Jurnal detektivi verilənlər bazasında hələ aktiv deyil. Sayt administratoru Supabase-də sql/T11_log_detective.sql faylını işə salmalıdır.",
      "cs.e.signIn": "Sessiyanız bitib. Yenidən daxil olun.",
      "cs.e.rate": "Çox yoxlama etdiniz. Bir dəqiqə gözləyin, sonra yenidən cəhd edin.",
      "cs.e.missing": "Bu iş hələ hazır deyil: bəzi cavablar çatışmır. Zəhmət olmasa, adminə bildirin.",
      "cs.e.generic": "Xəta baş verdi. Yenidən cəhd edin."
    }
  });

  var DIFF = { easy: "mint", medium: "sun", hard: "coral" };
  var state = { list: null, attempts: new Map(), terms: new Map(), cur: null, lines: [], shown: [], sel: new Set(), ev: [], pos: -1,
                results: null, msg: null, busy: false, errKey: "" };

  function tr(o) { if (!o) return ""; if (typeof o === "string") return o; return o[SS.lang] || o.en || ""; }
  function mitreSlug(id) { return "attack-" + String(id).toLowerCase().replace(/\./g, "-"); }
  function errKey(err) {
    var msg = String((err && (err.message || err.details)) || err || ""), code = String((err && err.code) || "");
    if (msg === "offline" || /failed to fetch|networkerror|load failed|network request failed/i.test(msg)) return "cs.e.network";
    if (/PGRST20[0-9]|42P01|42883/.test(code) || /could not find the (table|function)|schema cache|does not exist/i.test(msg)) return "cs.e.needSql";
    if (/rate_limited/.test(msg)) return "cs.e.rate";
    if (/answer_missing/.test(msg)) return "cs.e.missing";
    if (code === "42501" || /not_logged_in|permission denied|jwt/i.test(msg)) return "cs.e.signIn";
    return "cs.e.generic";
  }
  function showErr(key) { state.errKey = key || ""; $("cs-err").textContent = key ? SS.t(key) : ""; }

  /* ------------------------------------------------------------ loading */
  async function load() {
    var sb = window._supabase;
    if (!sb) throw new Error("offline");
    var res = await sb.from("cases")
      .select("id, slug, title_en, title_az, brief_en, brief_az, icon, difficulty, log_name, log_text, questions, mitre_ids, sort_order, published")
      .order("sort_order", { ascending: true }).order("id", { ascending: true });
    if (res.error) throw res.error;
    state.list = (res.data || []).filter(function (c) { return Array.isArray(c.questions) && c.questions.length; });

    var a = await sb.from("case_attempts").select("case_id, answers, best_score, total, completed_at");
    if (!a.error) state.attempts = new Map((a.data || []).map(function (x) { return [x.case_id, x]; }));

    var slugs = [];
    state.list.forEach(function (c) { (c.mitre_ids || []).forEach(function (id) { slugs.push(mitreSlug(id)); }); });
    if (slugs.length) {
      var t = await sb.from("terms").select("slug, term_en, term_az").in("slug", slugs);
      if (!t.error) state.terms = new Map((t.data || []).map(function (x) { return [x.slug, x]; }));
    }
  }

  /* ------------------------------------------------------------ list */
  function renderList() {
    var host = $("cs-list");
    if (!state.list) return;
    if (!state.list.length) { host.innerHTML = '<p class="dim">' + e(SS.t("cs.empty")) + "</p>"; return; }
    host.innerHTML = state.list.map(function (c) {
      var a = state.attempts.get(c.id);
      return '<a class="card" href="#' + encodeURIComponent(c.slug) + '">' +
        '<div class="emoji" aria-hidden="true">' + e(c.icon || "🔎") + "</div>" +
        "<h3>" + e(SS.L(c, "title")) + "</h3>" +
        '<p class="dim small">' + e(SS.L(c, "brief")) + "</p>" +
        '<div class="row small" style="margin-top:10px;flex-wrap:wrap">' +
          '<span class="badge ' + (DIFF[c.difficulty] || "plain") + '">' + e(SS.t("cs.diff." + c.difficulty)) + "</span>" +
          '<span class="badge plain">' + e(SS.t("cs.nQ", { n: c.questions.length })) + "</span>" +
          (a && a.completed_at ? '<span class="badge mint">✓ ' + e(SS.t("cs.solved")) + "</span>"
            : a ? '<span class="badge plain">' + e(SS.t("cs.best", { s: a.best_score, t: a.total })) + "</span>" : "") +
          (c.published === false ? '<span class="badge sun">' + e(SS.t("cs.draft")) + "</span>" : "") +
        "</div></a>";
    }).join("");
  }

  /* ------------------------------------------------------------ log viewer */
  function evKey() { return "ss-case-ev:" + state.cur.slug; }
  function loadEvidence() {
    try { var v = JSON.parse(localStorage.getItem(evKey()) || "[]"); return Array.isArray(v) ? v.filter(function (n) { return Number.isInteger(n) && n >= 0 && n < state.lines.length; }) : []; }
    catch (x) { return []; }
  }
  function saveEvidence() { try { localStorage.setItem(evKey(), JSON.stringify(state.ev)); } catch (x) {} }

  /* Escapes the line and wraps the filter matches in <mark>. */
  function lineHtml(text, q) {
    if (!q) return e(text);
    var low = text.toLowerCase(), out = "", i = 0, j;
    while ((j = low.indexOf(q, i)) !== -1) { out += e(text.slice(i, j)) + "<mark>" + e(text.slice(j, j + q.length)) + "</mark>"; i = j + q.length; }
    return out + e(text.slice(i));
  }
  function renderLog() {
    var q = $("cs-filter").value.trim().toLowerCase(), total = state.lines.length;
    state.shown = [];
    state.lines.forEach(function (l, i) { if (!q || l.toLowerCase().indexOf(q) !== -1) state.shown.push(i); });
    if (state.shown.indexOf(state.pos) === -1) state.pos = state.shown.length ? state.shown[0] : -1;
    var ev = new Set(state.ev);
    $("cs-log").innerHTML = state.shown.map(function (i) {
      var sel = state.sel.has(i);
      return '<div class="cs-line' + (sel ? " sel" : "") + (ev.has(i) ? " ev" : "") + (i === state.pos ? " cur" : "") + '" role="option" id="cs-l-' + i + '" data-line="' + i + '" aria-selected="' + sel + '">' +
        '<span class="n">' + (i + 1) + '</span><span class="t">' + lineHtml(state.lines[i], q) + "</span></div>";
    }).join("");
    $("cs-log").setAttribute("aria-activedescendant", state.pos >= 0 ? "cs-l-" + state.pos : "");
    $("cs-count").textContent = q ? SS.t("cs.count", { shown: state.shown.length, total: total }) : SS.t("cs.countAll", { total: total });
    renderMarkBtn();
  }
  function renderMarkBtn() {
    var b = $("cs-mark"), n = state.sel.size;
    b.disabled = !n;
    b.querySelector("span").textContent = n ? SS.t("cs.markN", { n: n }) : SS.t("cs.mark");
  }
  function toggleLine(i) {
    if (state.sel.has(i)) state.sel.delete(i); else state.sel.add(i);
    var el = $("cs-l-" + i);
    if (el) { el.classList.toggle("sel", state.sel.has(i)); el.setAttribute("aria-selected", String(state.sel.has(i))); }
    renderMarkBtn();
  }
  function setPos(i) {
    var old = $("cs-l-" + state.pos); if (old) old.classList.remove("cur");
    state.pos = i;
    var el = $("cs-l-" + i);
    if (el) { el.classList.add("cur"); el.scrollIntoView({ block: "nearest" }); }
    $("cs-log").setAttribute("aria-activedescendant", el ? el.id : "");
  }
  function renderEvidence() {
    var host = $("cs-evidence");
    if (!state.ev.length) { host.innerHTML = '<li class="dim" style="background:none;border:0;padding:0">' + e(SS.t("cs.noEvidence")) + "</li>"; return; }
    host.innerHTML = state.ev.map(function (i) {
      return '<li><code role="button" tabindex="0" data-jump="' + i + '" aria-label="' + e(SS.t("cs.jump", { n: i + 1 })) + '">' + (i + 1) + ": " + e(state.lines[i]) + "</code>" +
        '<button type="button" data-unmark="' + i + '" aria-label="' + e(SS.t("cs.remove", { n: i + 1 })) + '">✕</button></li>';
    }).join("");
  }
  function markSelected() {
    if (!state.sel.size) return;
    var set = new Set(state.ev);
    state.sel.forEach(function (i) { set.add(i); });
    state.ev = Array.from(set).sort(function (a, b) { return a - b; });
    state.sel.clear();
    saveEvidence(); renderLog(); renderEvidence();
  }
  function jumpTo(i) {
    if (state.shown.indexOf(i) === -1) { $("cs-filter").value = ""; renderLog(); }
    setPos(i);
    $("cs-log").focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------ questions */
  function renderQuestions(prefill) {
    var c = state.cur, r = state.results;
    $("cs-questions").innerHTML = c.questions.map(function (q) {
      var id = "cs-q-" + q.id, val = prefill && prefill[q.id] !== undefined ? String(prefill[q.id]) : "", mark = "";
      if (r && r[q.id] !== undefined) mark = '<div class="mark ' + (r[q.id] ? "ok" : "bad") + '">' + e(SS.t(r[q.id] ? "cs.right" : "cs.wrong")) + "</div>";
      var hint = q.hint ? "<details><summary>" + e(SS.t("cs.hint")) + "</summary><p style=\"margin:4px 0 0\">" + e(tr(q.hint)) + "</p></details>" : "";
      if (q.type === "choice") {
        return '<div class="cs-q"><fieldset><legend>' + e(tr(q.prompt)) + '</legend><div class="opts">' +
          (q.options || []).map(function (o) {
            return '<label><input type="radio" name="' + id + '" value="' + e(o.id) + '"' + (val === o.id ? " checked" : "") + "><span>" + e(tr(o.label)) + "</span></label>";
          }).join("") + "</div></fieldset>" + mark + hint + "</div>";
      }
      return '<div class="cs-q"><label for="' + id + '">' + e(tr(q.prompt)) + "</label>" +
        '<input type="text" id="' + id + '" maxlength="200" autocomplete="off" spellcheck="false" placeholder="' + e(q.placeholder || "") + '" value="' + e(val) + '">' + mark + hint + "</div>";
    }).join("");
  }
  function collect() {
    var out = {};
    state.cur.questions.forEach(function (q) {
      var id = "cs-q-" + q.id;
      if (q.type === "choice") { var c = document.querySelector('input[name="' + id + '"]:checked'); out[q.id] = c ? c.value : ""; }
      else out[q.id] = ($(id).value || "").trim().slice(0, 200);
    });
    return out;
  }
  function renderResult() {
    var c = state.cur, a = state.attempts.get(c.id), html = "";
    if (state.msg) html += '<p class="small form-msg ' + (state.msg.ok ? "ok" : "bad") + '" style="margin:0">' + e(SS.t(state.msg.key, state.msg.vars)) + "</p>";
    if (c.published === false) html += '<p class="small dim" style="margin:8px 0 0">' + e(SS.t("cs.draftNote")) + "</p>";
    $("cs-result").innerHTML = html;
    var b = $("cs-submit");
    b.disabled = state.busy;
    b.textContent = SS.t(state.busy ? "cs.checking" : "cs.check");

    /* The MITRE links appear once the case is solved. */
    if (a && a.completed_at) {
      $("cs-mitre").innerHTML = '<div class="cs-solved"><h4>' + e(SS.t("cs.solvedH")) + '</h4><p class="small" style="margin:0 0 8px">' + e(SS.t("cs.solvedP")) + '</p><div class="chips">' +
        (c.mitre_ids || []).map(function (id) {
          var t = state.terms.get(mitreSlug(id)), label = id + (t ? " · " + SS.L(t, "term") : "");
          return t ? '<a class="chip" href="term-detail.html?id=' + encodeURIComponent(mitreSlug(id)) + '">🛡️ ' + e(label) + "</a>" : '<span class="chip">🛡️ ' + e(label) + "</span>";
        }).join("") + "</div></div>";
    } else $("cs-mitre").innerHTML = "";
  }
  function renderBadges() {
    var c = state.cur, a = state.attempts.get(c.id);
    $("cs-badges").innerHTML = '<span class="badge ' + (DIFF[c.difficulty] || "plain") + '">' + e(SS.t("cs.diff." + c.difficulty)) + "</span> " +
      (a && a.completed_at ? '<span class="badge mint">✓ ' + e(SS.t("cs.solved")) + "</span>" : "");
  }

  async function submit(ev) {
    ev.preventDefault();
    var c = state.cur;
    if (state.busy || !c) return;
    var answers = collect();
    if (c.questions.some(function (q) { return !answers[q.id]; })) { state.msg = { ok: false, key: "cs.fillAll" }; renderResult(); return; }
    if (c.published === false) { state.msg = { ok: false, key: "cs.draftNote" }; renderResult(); return; }
    state.busy = true; state.msg = null; renderResult();
    try {
      var res = await window._supabase.rpc("submit_case", { p_slug: c.slug, p_answers: answers });
      if (res.error) throw res.error;
      if (state.cur !== c) return;
      var d = res.data || {}, prev = state.attempts.get(c.id) || {};
      state.attempts.set(c.id, { case_id: c.id, answers: answers, best_score: d.best_score, total: d.total,
        completed_at: d.solved ? (prev.completed_at || new Date().toISOString()) : null });
      state.results = d.results || {};
      state.msg = d.score === d.total ? null : { ok: false, key: "cs.score", vars: { s: d.score, t: d.total } };
      if (d.first_solve) SS.toast(SS.t("cs.solvedToast", { t: SS.L(c, "title") }), "ok");
      state.busy = false;
      renderQuestions(answers); renderBadges(); renderResult();
      if (d.solved && d.score === d.total) $("cs-mitre").scrollIntoView({ block: "nearest", behavior: "smooth" });
    } catch (err) {
      console.error(err);
      state.busy = false; state.msg = { ok: false, key: errKey(err) }; renderResult();
    }
  }

  /* ------------------------------------------------------------ routing */
  function open(c) {
    var a = state.attempts.get(c.id);
    state.cur = c; state.sel = new Set(); state.results = null; state.msg = null; state.busy = false; state.pos = -1;
    state.lines = String(c.log_text || "").replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");
    state.ev = loadEvidence();
    $("cs-title").textContent = (c.icon ? c.icon + " " : "") + SS.L(c, "title");
    $("cs-brief").textContent = SS.L(c, "brief");
    $("cs-log").setAttribute("aria-label", c.log_name || "log");
    $("cs-filter").value = "";
    renderBadges(); renderLog(); renderEvidence();
    renderQuestions(a && a.answers); renderResult();
  }
  function route() {
    var slug = decodeURIComponent(location.hash.slice(1));
    var c = slug && state.list ? state.list.filter(function (x) { return x.slug === slug; })[0] : null;
    if (slug && state.list && !c) showErr("cs.notFound");
    else if (state.errKey === "cs.notFound") showErr("");
    $("cs-list-view").hidden = !!c;
    $("cs-case").hidden = !c;
    if (!c) { state.cur = null; renderList(); return; }
    open(c);
    $("cs-title").focus();
  }

  /* ------------------------------------------------------------ events */
  $("cs-back").addEventListener("click", function (ev) { ev.preventDefault(); history.pushState(null, "", location.pathname + location.search); route(); });
  $("cs-filter").addEventListener("input", renderLog);
  $("cs-mark").addEventListener("click", markSelected);
  $("cs-log").addEventListener("click", function (ev) {
    var l = ev.target.closest("[data-line]"); if (!l) return;
    var i = parseInt(l.getAttribute("data-line"), 10);
    setPos(i); toggleLine(i);
  });
  $("cs-log").addEventListener("keydown", function (ev) {
    if (!state.shown.length) return;
    var k = state.shown.indexOf(state.pos);
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      k = k === -1 ? 0 : Math.max(0, Math.min(state.shown.length - 1, k + (ev.key === "ArrowDown" ? 1 : -1)));
      setPos(state.shown[k]);
    } else if (ev.key === "Home" || ev.key === "End") { ev.preventDefault(); setPos(state.shown[ev.key === "Home" ? 0 : state.shown.length - 1]); }
    else if ((ev.key === " " || ev.key === "Enter") && state.pos >= 0) { ev.preventDefault(); if (ev.key === "Enter" && state.sel.size) markSelected(); else toggleLine(state.pos); }
  });
  $("cs-evidence").addEventListener("click", function (ev) {
    var u = ev.target.closest("[data-unmark]"), j = ev.target.closest("[data-jump]");
    if (u) {
      var n = parseInt(u.getAttribute("data-unmark"), 10);
      state.ev = state.ev.filter(function (x) { return x !== n; });
      saveEvidence(); renderLog(); renderEvidence();
    } else if (j) jumpTo(parseInt(j.getAttribute("data-jump"), 10));
  });
  $("cs-evidence").addEventListener("keydown", function (ev) {
    var j = ev.target.closest("[data-jump]");
    if (j && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); jumpTo(parseInt(j.getAttribute("data-jump"), 10)); }
  });
  $("cs-form").addEventListener("submit", submit);
  window.addEventListener("hashchange", route);
  document.addEventListener("langchange", function () {
    showErr(state.errKey);
    if (state.cur && !$("cs-case").hidden) {
      var keep = collect();
      $("cs-title").textContent = (state.cur.icon ? state.cur.icon + " " : "") + SS.L(state.cur, "title");
      $("cs-brief").textContent = SS.L(state.cur, "brief");
      renderBadges(); renderLog(); renderEvidence(); renderQuestions(keep); renderResult();
    } else renderList();
  });

  /* ------------------------------------------------------------ start */
  (async function () {
    try { await load(); }
    catch (err) { console.error(err); showErr(errKey(err)); state.list = []; $("cs-list").innerHTML = ""; return; }
    route();
  })();
})();
