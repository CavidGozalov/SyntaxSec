/* SyntaxSec — missions.html: Terminal Missions (Task 10).
   Lists the missions, opens one in the practice terminal (js/terminal.js)
   and walks through its steps:
     * "task" steps are checked here, from what the player typed;
       the step is then saved with mission_step();
     * "answer" steps are checked by the database with mission_answer().
       The answers are not in this page: the database only keeps hashes.
   Loaded after js/terminal.js. */
(function () {
  "use strict";
  var SS = window.SS, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "ms.title": "Terminal Missions", "ms.h1": "Terminal Missions",
      "ms.lead": "Practise real Linux commands on a pretend server that lives in your browser, and solve small security investigations step by step.",
      "ms.loading": "Loading…", "ms.all": "All missions", "ms.steps": "Steps",
      "ms.empty": "No missions yet. An admin can import them in the admin panel.",
      "ms.notFound": "That mission was not found. Pick one from the list.",
      "ms.keys": "Keys: ↑/↓ bring back earlier commands, Tab completes file names, Ctrl+L clears the screen.",
      "ms.diff.easy": "Easy", "ms.diff.medium": "Medium", "ms.diff.hard": "Hard",
      "ms.nSteps": "{n} steps", "ms.progress": "Step {i} of {n}", "ms.completed": "Completed", "ms.draft": "Draft",
      "ms.task": "Do this in the terminal", "ms.question": "Question", "ms.hint": "Show a hint",
      "ms.answerLabel": "Your answer", "ms.check": "Check", "ms.orSubmit": "You can also type: submit <answer>",
      "ms.right": "✓ Correct!", "ms.wrong": "Not quite. Look again and try another answer.",
      "ms.termRight": "✓ Correct! Next step unlocked.", "ms.termWrong": "✗ Not quite. Try again.",
      "ms.noQuestion": "There is no question to answer right now. Finish the current step first.",
      "ms.stepDone": "✓ Step done: {t}",
      "ms.doneH": "Mission complete! 🎉", "ms.doneP": "You finished every step. The terminal stays open, so keep exploring.",
      "ms.again": "Practise again", "ms.firstDone": "Mission complete: {t} 🎉",
      "ms.replay": "Practice mode: your completed mission stays saved.",
      "ms.draftNote": "This is a draft. Practice steps work, but answers can only be checked once it is published.",
      "ms.terms": "Related glossary terms", "ms.checking": "Checking…",
      "ms.retry": "Save this step again",
      "ms.e.network": "Cannot reach the server. Check your connection and try again.",
      "ms.e.needSql": "Missions are not enabled in the database yet. The site administrator needs to run sql/T10_terminal_missions.sql in Supabase.",
      "ms.e.signIn": "Your session has ended. Log in again.",
      "ms.e.rate": "That's a lot of tries. Wait a minute, then try again.",
      "ms.e.locked": "Your saved progress doesn't match this page. Reload the page to continue.",
      "ms.e.generic": "Something went wrong. Please try again."
    },
    az: {
      "ms.title": "Terminal missiyaları", "ms.h1": "Terminal missiyaları",
      "ms.lead": "Brauzerinizdə yaşayan saxta serverdə real Linux əmrləri ilə məşq edin və kiçik təhlükəsizlik araşdırmalarını addım-addım həll edin.",
      "ms.loading": "Yüklənir…", "ms.all": "Bütün missiyalar", "ms.steps": "Addımlar",
      "ms.empty": "Hələ missiya yoxdur. Admin onları admin panelində idxal edə bilər.",
      "ms.notFound": "Bu missiya tapılmadı. Siyahıdan birini seçin.",
      "ms.keys": "Düymələr: ↑/↓ əvvəlki əmrləri qaytarır, Tab fayl adlarını tamamlayır, Ctrl+L ekranı təmizləyir.",
      "ms.diff.easy": "Asan", "ms.diff.medium": "Orta", "ms.diff.hard": "Çətin",
      "ms.nSteps": "{n} addım", "ms.progress": "Addım {i} / {n}", "ms.completed": "Tamamlanıb", "ms.draft": "Qaralama",
      "ms.task": "Bunu terminalda edin", "ms.question": "Sual", "ms.hint": "İpucunu göstər",
      "ms.answerLabel": "Cavabınız", "ms.check": "Yoxla", "ms.orSubmit": "Belə də yaza bilərsiniz: submit <cavab>",
      "ms.right": "✓ Düzdür!", "ms.wrong": "Tam deyil. Yenidən baxın və başqa cavab yoxlayın.",
      "ms.termRight": "✓ Düzdür! Növbəti addım açıldı.", "ms.termWrong": "✗ Tam deyil. Yenidən cəhd edin.",
      "ms.noQuestion": "Hazırda cavablanacaq sual yoxdur. Əvvəlcə cari addımı tamamlayın.",
      "ms.stepDone": "✓ Addım tamamlandı: {t}",
      "ms.doneH": "Missiya tamamlandı! 🎉", "ms.doneP": "Bütün addımları bitirdiniz. Terminal açıq qalır, araşdırmağa davam edin.",
      "ms.again": "Yenidən məşq et", "ms.firstDone": "Missiya tamamlandı: {t} 🎉",
      "ms.replay": "Məşq rejimi: tamamlanmış missiyanız saxlanılmış qalır.",
      "ms.draftNote": "Bu, qaralamadır. Məşq addımları işləyir, amma cavablar yalnız dərc olunduqdan sonra yoxlanıla bilər.",
      "ms.terms": "Əlaqəli lüğət terminləri", "ms.checking": "Yoxlanılır…",
      "ms.retry": "Bu addımı yenidən saxla",
      "ms.e.network": "Serverə qoşulmaq mümkün deyil. Bağlantınızı yoxlayın və yenidən cəhd edin.",
      "ms.e.needSql": "Missiyalar verilənlər bazasında hələ aktiv deyil. Sayt administratoru Supabase-də sql/T10_terminal_missions.sql faylını işə salmalıdır.",
      "ms.e.signIn": "Sessiyanız bitib. Yenidən daxil olun.",
      "ms.e.rate": "Çox cəhd etdiniz. Bir dəqiqə gözləyin, sonra yenidən yoxlayın.",
      "ms.e.locked": "Saxlanılmış irəliləyişiniz bu səhifə ilə uyğun gəlmir. Davam etmək üçün səhifəni yeniləyin.",
      "ms.e.generic": "Xəta baş verdi. Yenidən cəhd edin."
    }
  });

  var DIFF = { easy: "mint", medium: "sun", hard: "coral" };
  var EXTRA_TERMS = ["file-permissions", "least-privilege", "log-file"];   /* used by "man" in the terminal */
  var state = { list: null, progress: new Map(), terms: new Map(), cur: null, term: null, step: 0, server: 0, replay: false,
                busy: false, pending: null, errKey: "", msg: null };

  function tr(o) { if (!o) return ""; if (typeof o === "string") return o; return o[SS.lang] || o.en || ""; }
  function errKey(err) {
    var msg = String((err && (err.message || err.details)) || err || ""), code = String((err && err.code) || "");
    if (msg === "offline" || /failed to fetch|networkerror|load failed|network request failed/i.test(msg)) return "ms.e.network";
    if (/PGRST20[0-9]|42P01|42883/.test(code) || /could not find the (table|function)|schema cache|does not exist/i.test(msg)) return "ms.e.needSql";
    if (/rate_limited/.test(msg)) return "ms.e.rate";
    if (/step_locked/.test(msg)) return "ms.e.locked";
    if (code === "42501" || /not_logged_in|permission denied|jwt/i.test(msg)) return "ms.e.signIn";
    return "ms.e.generic";
  }
  function showErr(key) { state.errKey = key || ""; $("ms-err").textContent = key ? SS.t(key) : ""; }

  /* ------------------------------------------------------------ loading */
  async function load() {
    var sb = window._supabase;
    if (!sb) throw new Error("offline");
    var res = await sb.from("missions")
      .select("id, slug, title_en, title_az, summary_en, summary_az, icon, difficulty, fs, steps, terms, sort_order, published, topic:topics(slug, name_en, name_az)")
      .order("sort_order", { ascending: true }).order("id", { ascending: true });
    if (res.error) throw res.error;
    state.list = (res.data || []).filter(function (m) { return m.fs && Array.isArray(m.steps) && m.steps.length; });

    var p = await sb.from("mission_progress").select("mission_id, current_step, completed_at");
    if (!p.error) state.progress = new Map((p.data || []).map(function (x) { return [x.mission_id, x]; }));

    var set = new Set(EXTRA_TERMS);
    state.list.forEach(function (m) { (m.terms || []).forEach(function (t) { set.add(String(t)); }); });
    var t = await sb.from("terms").select("slug, term_en, term_az").in("slug", Array.from(set));
    if (!t.error) state.terms = new Map((t.data || []).map(function (x) { return [x.slug, x]; }));
  }

  /* ------------------------------------------------------------ list */
  function renderList() {
    var host = $("ms-list");
    if (!state.list) return;
    if (!state.list.length) { host.innerHTML = '<p class="dim">' + e(SS.t("ms.empty")) + "</p>"; return; }
    host.innerHTML = state.list.map(function (m) {
      var p = state.progress.get(m.id), n = m.steps.length;
      return '<a class="card ms-card" href="#' + encodeURIComponent(m.slug) + '">' +
        '<div class="emoji" aria-hidden="true">' + e(m.icon || "🖥️") + "</div>" +
        "<h3>" + e(SS.L(m, "title")) + "</h3>" +
        '<p class="dim small">' + e(SS.L(m, "summary")) + "</p>" +
        '<div class="row small">' +
          '<span class="badge ' + (DIFF[m.difficulty] || "plain") + '">' + e(SS.t("ms.diff." + m.difficulty)) + "</span>" +
          '<span class="badge plain">' + e(SS.t("ms.nSteps", { n: n })) + "</span>" +
          (p && p.completed_at ? '<span class="badge mint">✓ ' + e(SS.t("ms.completed")) + "</span>"
            : p && p.current_step ? '<span class="badge plain">' + e(SS.t("ms.progress", { i: Math.min(p.current_step + 1, n), n: n })) + "</span>" : "") +
          (m.published === false ? '<span class="badge sun">' + e(SS.t("ms.draft")) + "</span>" : "") +
        "</div></a>";
    }).join("");
  }

  /* ------------------------------------------------------------ steps */
  function stripSlash(p) { return String(p || "").replace(/\/+$/, "") || "/"; }
  /* Does what the player just typed meet this task step's check? */
  function passes(c, info) {
    if (!c) return false;
    if (c.cwd && stripSlash(info.cwd) !== stripSlash(c.cwd)) return false;
    if (c.read && !info.read.has(stripSlash(c.read))) return false;
    if (c.command) {
      var hit = info.cmds.some(function (x) {
        if (x.name !== c.command) return false;
        if (c.flags && c.flags.split("").some(function (f) { return x.flags.indexOf(f) === -1; })) return false;
        if (c.arg && !x.args.some(function (a) { return stripSlash(a) === stripSlash(c.arg); })) return false;
        return true;
      });
      if (!hit) return false;
    }
    if (c.perm) {
      var st = state.term.stat(c.perm.path);
      if (!st) return false;
      if (c.perm.no && (parseInt(st.mode, 8) & parseInt(c.perm.no, 8)) !== 0) return false;
      if (c.perm.is && st.mode !== c.perm.is) return false;
    }
    return !!(c.cwd || c.read || c.command || c.perm);
  }

  function renderBadges() {
    var m = state.cur, p = state.progress.get(m.id);
    $("ms-badges").innerHTML = '<span class="badge ' + (DIFF[m.difficulty] || "plain") + '">' + e(SS.t("ms.diff." + m.difficulty)) + "</span> " +
      (p && p.completed_at ? '<span class="badge mint">✓ ' + e(SS.t("ms.completed")) + "</span>" : "");
  }
  function renderSide() {
    var m = state.cur, n = m.steps.length;
    $("ms-steps").innerHTML = m.steps.map(function (s, i) {
      var cls = i < state.step ? "done" : i === state.step ? "now" : "";
      return '<li class="' + cls + '"' + (i === state.step ? ' aria-current="step"' : "") + '><span class="dot" aria-hidden="true">' + (i < state.step ? "✓" : i + 1) + "</span><span>" + e(tr(s.title)) + "</span></li>";
    }).join("");

    var html = "";
    if (state.step >= n) {
      html = '<div class="ms-done"><h4>' + e(SS.t("ms.doneH")) + "</h4><p>" + e(SS.t("ms.doneP")) + '</p><div class="row" style="flex-wrap:wrap">' +
        '<button type="button" class="btn" id="ms-again">↻ ' + e(SS.t("ms.again")) + "</button>" +
        '<a class="btn ghost" href="#" id="ms-all">' + e(SS.t("ms.all")) + "</a></div></div>";
    } else {
      var s = m.steps[state.step], isAns = s.type === "answer";
      html = '<div class="ms-task"><p class="small dim" style="margin:0 0 4px">' + e(SS.t("ms.progress", { i: state.step + 1, n: n })) + " · " + e(SS.t(isAns ? "ms.question" : "ms.task")) + "</p>" +
        '<h4 id="ms-step-h" tabindex="-1">' + e(tr(s.title)) + "</h4><p>" + e(tr(s.text)) + "</p>";
      if (isAns) {
        html += '<form class="ms-answer" id="ms-answer" novalidate><label class="sr-only" for="ms-answer-in">' + e(SS.t("ms.answerLabel")) + "</label>" +
          '<input id="ms-answer-in" type="text" autocomplete="off" spellcheck="false" maxlength="200" placeholder="' + e(s.placeholder || "") + '"' + (state.busy ? " disabled" : "") + ">" +
          '<button class="btn" type="submit"' + (state.busy ? " disabled" : "") + ">" + e(SS.t(state.busy ? "ms.checking" : "ms.check")) + "</button></form>" +
          '<p class="small dim" style="margin:6px 0 0">' + e(SS.t("ms.orSubmit")) + "</p>";
      }
      if (state.msg) html += '<p class="small form-msg ' + (state.msg.ok ? "ok" : "bad") + '" style="margin:8px 0 0">' + e(SS.t(state.msg.key)) + "</p>";
      if (state.pending !== null) html += '<button type="button" class="btn ghost sm" id="ms-retry" style="margin-top:8px">' + e(SS.t("ms.retry")) + "</button>";
      if (s.hint) html += "<details><summary>" + e(SS.t("ms.hint")) + "</summary><p style=\"margin:6px 0 0\">" + e(tr(s.hint)) + "</p></details>";
      html += "</div>";
    }
    if (m.published === false) html += '<p class="small dim" style="margin-top:10px">' + e(SS.t("ms.draftNote")) + "</p>";
    else if (state.replay && state.step < n) html += '<p class="small dim" style="margin-top:10px">' + e(SS.t("ms.replay")) + "</p>";
    $("ms-current").innerHTML = html;

    var terms = (m.terms || []).filter(function (t) { return state.terms.has(t); });
    $("ms-terms").innerHTML = terms.length ? '<p class="small dim" style="margin:16px 0 6px">' + e(SS.t("ms.terms")) + '</p><div class="chips">' +
      terms.map(function (t) { return '<a class="chip" href="term-detail.html?id=' + encodeURIComponent(t) + '">📖 ' + e(SS.L(state.terms.get(t), "term")) + "</a>"; }).join("") + "</div>" : "";
  }

  function advance() {
    var m = state.cur, s = m.steps[state.step];
    state.term.print(SS.t("ms.stepDone", { t: tr(s.title) }), "term-cmd");
    state.step++; state.msg = null; state.pending = null;
    renderSide();   /* focus stays where the player is typing (usually the terminal) */
  }
  function markProgress(d) {
    var m = state.cur, p = state.progress.get(m.id) || { mission_id: m.id, current_step: 0, completed_at: null };
    p.current_step = d.current_step;
    if (d.completed && !p.completed_at) p.completed_at = new Date().toISOString();
    state.progress.set(m.id, p); state.server = d.current_step;
    if (d.first_completion) SS.toast(SS.t("ms.firstDone", { t: SS.L(m, "title") }), "ok");
    renderBadges();
  }

  /* A task step was met: save it (unless replaying or a draft), then move on. */
  async function finishTask() {
    var m = state.cur, i = state.step;
    if (state.replay || m.published === false || i < state.server) { advance(); return; }
    state.busy = true;
    try {
      var res = await window._supabase.rpc("mission_step", { p_slug: m.slug, p_step: i });
      if (res.error) throw res.error;
      if (state.cur !== m || state.step !== i) return;
      markProgress(res.data || {});
      state.busy = false;
      advance();
    } catch (err) {
      console.error(err);
      state.busy = false; state.pending = i; state.msg = { ok: false, key: errKey(err) };
      renderSide();
    }
  }

  async function answer(text) {
    var m = state.cur, i = state.step, s = m.steps[i];
    if (!s || s.type !== "answer") { state.term.print(SS.t("ms.noQuestion"), "term-dim"); return; }
    if (state.busy || !String(text).trim()) return;
    if (m.published === false) { state.msg = { ok: false, key: "ms.draftNote" }; renderSide(); return; }
    state.busy = true; state.msg = null; renderSide();
    try {
      var res = await window._supabase.rpc("mission_answer", { p_slug: m.slug, p_step: i, p_answer: String(text).slice(0, 200) });
      if (res.error) throw res.error;
      if (state.cur !== m || state.step !== i) return;
      var d = res.data || {};
      state.busy = false;
      if (d.correct) {
        if (!state.replay) markProgress(d);
        state.term.print(SS.t("ms.termRight"), "term-cmd");
        advance();
        var h = $("ms-step-h"); if (h && document.activeElement && document.activeElement.id === "ms-answer-in") h.focus();
      } else {
        state.term.print(SS.t("ms.termWrong"), "term-err");
        state.msg = { ok: false, key: "ms.wrong" };
        renderSide();
        var inp = $("ms-answer-in"); if (inp) { inp.value = String(text); inp.select(); }
      }
    } catch (err) {
      console.error(err);
      state.busy = false; state.msg = { ok: false, key: errKey(err) }; renderSide();
    }
  }

  /* ------------------------------------------------------------ routing */
  function open(m, replay) {
    var p = state.progress.get(m.id), n = m.steps.length;
    state.cur = m; state.msg = null; state.pending = null; state.busy = false;
    state.server = p ? p.current_step : 0;
    state.replay = !!replay;
    state.step = replay ? 0 : Math.min(state.server, n);
    $("ms-title").textContent = (m.icon ? m.icon + " " : "") + SS.L(m, "title");
    state.term = SS.Terminal.create($("ms-term"), {
      fs: m.fs, terms: state.terms,
      onCommand: function (info) {
        var s = state.cur.steps[state.step];
        if (!state.busy && s && s.type === "task" && passes(s.check, info)) finishTask();
      },
      onSubmit: answer
    });
    renderBadges(); renderSide();
  }
  function route() {
    var slug = decodeURIComponent(location.hash.slice(1));
    var m = slug && state.list ? state.list.filter(function (x) { return x.slug === slug; })[0] : null;
    if (slug && state.list && !m) showErr("ms.notFound");
    else if (state.errKey === "ms.notFound") showErr("");
    $("ms-list-view").hidden = !!m;
    $("ms-player").hidden = !m;
    if (!m) { state.cur = null; renderList(); return; }
    var p = state.progress.get(m.id);
    open(m, !!(p && p.completed_at));
    if (p && p.completed_at) state.step = m.steps.length, renderSide();
    $("ms-title").setAttribute("tabindex", "-1");
    $("ms-title").focus({ preventScroll: false });
  }
  function toList(ev) { ev.preventDefault(); history.pushState(null, "", location.pathname + location.search); route(); }

  /* ------------------------------------------------------------ events */
  $("ms-back").addEventListener("click", toList);
  $("ms-current").addEventListener("submit", function (ev) {
    if (ev.target.id !== "ms-answer") return;
    ev.preventDefault();
    var v = $("ms-answer-in").value;
    if (v.trim()) { state.term.print("submit " + v, "term-dim"); answer(v); }
  });
  $("ms-current").addEventListener("click", function (ev) {
    if (ev.target.closest("#ms-again")) { open(state.cur, true); state.term.focus(); }
    else if (ev.target.closest("#ms-all")) toList(ev);
    else if (ev.target.closest("#ms-retry")) { state.msg = null; state.pending = null; finishTask(); }
  });
  window.addEventListener("hashchange", route);
  document.addEventListener("langchange", function () {
    showErr(state.errKey);
    if (state.cur && !$("ms-player").hidden) {
      $("ms-title").textContent = (state.cur.icon ? state.cur.icon + " " : "") + SS.L(state.cur, "title");
      if (state.term) state.term.relabel();
      renderBadges(); renderSide();
    } else renderList();
  });

  /* ------------------------------------------------------------ start */
  (async function () {
    try { await load(); }
    catch (err) { console.error(err); showErr(errKey(err)); state.list = []; $("ms-list").innerHTML = ""; return; }
    route();
  })();

  SS.missions = { passes: passes };
})();
