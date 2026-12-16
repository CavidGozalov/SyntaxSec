/* SyntaxSec — scenarios.html: "What Would You Do?" branching scenarios (Task 9).
   One player for every scenario. The story (nodes) comes from the scenarios
   table; each step shows text and choices, then the consequence and why it
   matters, and the last step is an ending (good / ok / bad) with a lesson.
   At the end the page sends ONLY the list of choices to finish_scenario();
   the database walks the story itself, decides the ending, saves the run
   and unlocks titles. Loaded after js/app.js. */
(function () {
  "use strict";
  var SS = window.SS, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "sc.title": "What Would You Do?", "sc.h1": "What would you do?",
      "sc.lead": "Short security stories where you make the decisions. Every choice has a consequence, and every ending has a lesson.",
      "sc.loading": "Loading…", "sc.all": "All scenarios", "sc.empty": "No scenarios yet. An admin can import them in the admin panel.",
      "sc.notFound": "That scenario was not found. Pick one from the list.",
      "sc.keys": "Tip: press 1–4 to pick a choice and Enter to continue.",
      "sc.step": "Step {n}", "sc.choose": "What do you do?",
      "sc.happened": "What happened", "sc.why": "Why it matters", "sc.continue": "Continue",
      "sc.end.good": "Good ending", "sc.end.ok": "OK ending", "sc.end.bad": "Bad ending",
      "sc.best": "Your best: {e}", "sc.notPlayed": "Not played yet", "sc.runs": "Played {n}×",
      "sc.lesson": "Lesson", "sc.path": "Your path", "sc.terms": "Related glossary terms",
      "sc.spot": "Practise with Spot the Fake", "sc.again": "Play again",
      "sc.saving": "Saving your result…", "sc.saved": "Result saved.", "sc.draftNote": "This is a draft, so the result is not saved.",
      "sc.retry": "Try saving again", "sc.newTitle": "New title unlocked: {t} 🎉", "sc.draft": "Draft",
      "sc.e.network": "Cannot reach the server. Check your connection and try again.",
      "sc.e.needSql": "Scenarios are not enabled in the database yet. The site administrator needs to run sql/T9_scenarios.sql in Supabase.",
      "sc.e.signIn": "Your session has ended. Log in again.",
      "sc.e.rate": "You are finishing scenarios very quickly. Wait a minute, then try saving again.",
      "sc.e.generic": "Something went wrong. Please try again.",
      "sc.e.save": "Your result could not be saved: {msg}"
    },
    az: {
      "sc.title": "Siz nə edərdiniz?", "sc.h1": "Siz nə edərdiniz?",
      "sc.lead": "Qərarları sizin verdiyiniz qısa təhlükəsizlik hekayələri. Hər seçimin nəticəsi, hər sonluğun isə dərsi var.",
      "sc.loading": "Yüklənir…", "sc.all": "Bütün ssenarilər", "sc.empty": "Hələ ssenari yoxdur. Admin onları admin panelində idxal edə bilər.",
      "sc.notFound": "Bu ssenari tapılmadı. Siyahıdan birini seçin.",
      "sc.keys": "İpucu: seçim üçün 1–4, davam etmək üçün Enter düyməsini basın.",
      "sc.step": "Addım {n}", "sc.choose": "Nə edirsiniz?",
      "sc.happened": "Nə baş verdi", "sc.why": "Niyə vacibdir", "sc.continue": "Davam et",
      "sc.end.good": "Yaxşı sonluq", "sc.end.ok": "Orta sonluq", "sc.end.bad": "Pis sonluq",
      "sc.best": "Ən yaxşı nəticəniz: {e}", "sc.notPlayed": "Hələ oynanılmayıb", "sc.runs": "{n} dəfə oynanılıb",
      "sc.lesson": "Dərs", "sc.path": "Seçdiyiniz yol", "sc.terms": "Əlaqəli lüğət terminləri",
      "sc.spot": "\"Saxtanı tap\" ilə məşq edin", "sc.again": "Yenidən oyna",
      "sc.saving": "Nəticəniz saxlanılır…", "sc.saved": "Nəticə saxlanıldı.", "sc.draftNote": "Bu, qaralamadır, ona görə nəticə saxlanılmır.",
      "sc.retry": "Yenidən saxlamağa cəhd et", "sc.newTitle": "Yeni titul açıldı: {t} 🎉", "sc.draft": "Qaralama",
      "sc.e.network": "Serverə qoşulmaq mümkün deyil. Bağlantınızı yoxlayın və yenidən cəhd edin.",
      "sc.e.needSql": "Ssenarilər verilənlər bazasında hələ aktiv deyil. Sayt administratoru Supabase-də sql/T9_scenarios.sql faylını işə salmalıdır.",
      "sc.e.signIn": "Sessiyanız bitib. Yenidən daxil olun.",
      "sc.e.rate": "Ssenariləri çox tez bitirirsiniz. Bir dəqiqə gözləyin, sonra yenidən saxlamağa cəhd edin.",
      "sc.e.generic": "Xəta baş verdi. Yenidən cəhd edin.",
      "sc.e.save": "Nəticəniz saxlanıla bilmədi: {msg}"
    }
  });

  var RANK = { bad: 1, ok: 2, good: 3 }, DOT = { good: "🟢", ok: "🟡", bad: "🔴" }, BADGE = { good: "mint", ok: "sun", bad: "coral" };
  var state = { list: null, results: new Map(), terms: new Map(), cur: null, key: "start", path: [], picked: null, errKey: "", save: null };

  /* ------------------------------------------------------------ helpers */
  function tr(o) {
    if (!o) return "";
    if (typeof o === "string") return o;
    return o[SS.lang] || o.en || "";
  }
  function errKey(err) {
    var msg = String((err && (err.message || err.details)) || err || ""), code = String((err && err.code) || "");
    if (msg === "offline" || /failed to fetch|networkerror|load failed|network request failed/i.test(msg)) return "sc.e.network";
    if (/PGRST20[0-9]|42P01|42883/.test(code) || /could not find the (table|function)|schema cache|does not exist/i.test(msg)) return "sc.e.needSql";
    if (/rate_limited/.test(msg)) return "sc.e.rate";
    if (code === "42501" || /not_logged_in|permission denied|jwt/i.test(msg)) return "sc.e.signIn";
    return "sc.e.generic";
  }
  function showErr(key) { state.errKey = key || ""; $("sc-err").textContent = key ? SS.t(key) : ""; }
  function endLabel(x) { return DOT[x] + " " + SS.t("sc.end." + x); }

  /* ------------------------------------------------------------ loading */
  async function load() {
    var sb = window._supabase;
    if (!sb) throw new Error("offline");
    var res = await sb.from("scenarios")
      .select("id, slug, title_en, title_az, summary_en, summary_az, icon, nodes, terms, spot_the_fake, sort_order, published, topic:topics(slug, name_en, name_az)")
      .order("sort_order", { ascending: true }).order("id", { ascending: true });
    if (res.error) throw res.error;
    state.list = (res.data || []).filter(function (s) { return s.nodes && s.nodes.start; });

    var r = await sb.rpc("my_scenario_results");
    if (!r.error && Array.isArray(r.data)) state.results = new Map(r.data.map(function (x) { return [x.scenario_id, x]; }));

    /* Glossary links are shown only for terms that really exist. */
    var set = new Set();
    state.list.forEach(function (s) {
      (s.terms || []).forEach(function (t) { set.add(String(t)); });
      Object.keys(s.nodes).forEach(function (k) { (s.nodes[k].terms || []).forEach(function (t) { set.add(String(t)); }); });
    });
    if (set.size) {
      var t = await sb.from("terms").select("slug, term_en, term_az").in("slug", Array.from(set));
      if (!t.error) state.terms = new Map((t.data || []).map(function (x) { return [x.slug, x]; }));
    }
  }

  /* ------------------------------------------------------------ list */
  function renderList() {
    var host = $("sc-list");
    if (!state.list) return;
    if (!state.list.length) { host.innerHTML = '<p class="dim">' + e(SS.t("sc.empty")) + "</p>"; return; }
    host.innerHTML = state.list.map(function (s) {
      var r = state.results.get(s.id);
      return '<a class="card sc-card" href="#' + encodeURIComponent(s.slug) + '">' +
        '<div class="emoji" aria-hidden="true">' + e(s.icon || "🧭") + "</div>" +
        "<h3>" + e(SS.L(s, "title")) + "</h3>" +
        '<p class="dim small">' + e(SS.L(s, "summary")) + "</p>" +
        '<div class="row small">' +
          (s.topic ? '<span class="badge plain">' + e(SS.L(s.topic, "name")) + "</span>" : "") +
          (r ? '<span class="badge ' + BADGE[r.best] + '">' + e(SS.t("sc.best", { e: endLabel(r.best) })) + "</span>" +
               '<span class="badge plain">' + e(SS.t("sc.runs", { n: r.runs })) + "</span>"
             : '<span class="badge plain">' + e(SS.t("sc.notPlayed")) + "</span>") +
          (s.published === false ? '<span class="badge sun">' + e(SS.t("sc.draft")) + "</span>" : "") +
        "</div></a>";
    }).join("");
  }

  /* ------------------------------------------------------------ player */
  function renderBest() {
    var r = state.cur && state.results.get(state.cur.id);
    $("sc-best").innerHTML = r ? '<span class="badge ' + BADGE[r.best] + '">' + e(SS.t("sc.best", { e: endLabel(r.best) })) + "</span>" : "";
  }
  function termChip(slug) {
    return '<a class="chip" href="term-detail.html?id=' + encodeURIComponent(slug) + '">📖 ' + e(SS.L(state.terms.get(slug), "term") || slug) + "</a>";
  }

  function render() {
    var s = state.cur, node = s.nodes[state.key];
    if (!node) { showErr("sc.e.generic"); return; }
    if (node.ending) { renderEnding(node); return; }
    var picked = state.picked, choices = node.choices || [];
    var html = '<p class="small dim sc-stepno">' + e(SS.t("sc.step", { n: state.path.length + 1 })) + "</p>" +
      '<h3 class="sc-text" id="sc-node" tabindex="-1">' + e(tr(node.text)) + "</h3>" +
      '<p class="small dim" id="sc-choose">' + e(SS.t("sc.choose")) + "</p>" +
      '<ol class="sc-choices" aria-labelledby="sc-choose">' + choices.map(function (c, i) {
        var cls = picked === null ? "" : picked === i ? " picked" : " faded";
        return '<li><button type="button" class="sc-choice' + cls + '" data-choice="' + i + '"' + (picked === null ? "" : " disabled") +
          (picked === i ? ' aria-current="true"' : "") + '><span class="k" aria-hidden="true">' + (i + 1) + "</span><span>" + e(tr(c.label)) + "</span></button></li>";
      }).join("") + "</ol>";
    if (picked !== null) {
      var c = choices[picked];
      html += '<div class="sc-feedback" aria-live="polite">' +
        '<p class="sc-f-h">' + e(SS.t("sc.happened")) + "</p><p>" + e(tr(c.consequence)) + "</p>" +
        '<p class="sc-f-h">' + e(SS.t("sc.why")) + "</p><p>" + e(tr(c.explain)) + "</p>" +
        '<button type="button" class="btn" id="sc-continue">' + e(SS.t("sc.continue")) + " →</button></div>";
    }
    $("sc-stage").innerHTML = html;
  }

  /* Walk the chosen path again to list the choices, for the ending card. */
  function pathItems() {
    var s = state.cur, key = "start", out = [];
    state.path.forEach(function (i) {
      var c = ((s.nodes[key] || {}).choices || [])[i];
      if (!c) return;
      out.push(tr(c.label)); key = c.next;
    });
    return out;
  }
  function visitedTerms() {
    var s = state.cur, key = "start", list = (s.terms || []).slice();
    function add(n) { (n && n.terms || []).forEach(function (t) { if (list.indexOf(t) === -1) list.push(t); }); }
    add(s.nodes.start);
    state.path.forEach(function (i) { var c = ((s.nodes[key] || {}).choices || [])[i]; if (c) { key = c.next; add(s.nodes[key]); } });
    return list.filter(function (t) { return state.terms.has(t); });
  }

  function renderEnding(node) {
    var x = node.ending, terms = visitedTerms(), sv = state.save || {};
    var status = state.cur.published === false ? SS.t("sc.draftNote")
      : sv.status === "saving" ? SS.t("sc.saving") : sv.status === "saved" ? SS.t("sc.saved")
      : sv.status === "error" ? SS.t("sc.e.save", { msg: SS.t(sv.errKey) }) : "";
    $("sc-stage").innerHTML =
      '<div class="sc-ending ' + e(x) + '">' +
        '<span class="badge ' + BADGE[x] + '">' + e(endLabel(x)) + "</span>" +
        '<h3 id="sc-node" tabindex="-1">' + e(tr(node.title) || SS.t("sc.end." + x)) + "</h3>" +
        "<p>" + e(tr(node.text)) + "</p>" +
        '<div class="sc-lesson"><p class="sc-f-h">💡 ' + e(SS.t("sc.lesson")) + "</p><p>" + e(tr(node.lesson)) + "</p></div>" +
      "</div>" +
      '<p class="sc-f-h" style="margin-top:16px">' + e(SS.t("sc.path")) + '</p><ol class="sc-path small">' +
        pathItems().map(function (l) { return "<li>" + e(l) + "</li>"; }).join("") + "</ol>" +
      (terms.length ? '<p class="small dim" style="margin:14px 0 6px">' + e(SS.t("sc.terms")) + '</p><div class="chips">' + terms.map(termChip).join("") + "</div>" : "") +
      '<p class="small form-msg ' + (sv.status === "error" ? "bad" : sv.status === "saved" ? "ok" : "") + '" id="sc-save" aria-live="polite" style="margin-top:14px">' + e(status) + "</p>" +
      '<div class="row" style="margin-top:12px;flex-wrap:wrap">' +
        (sv.status === "error" ? '<button type="button" class="btn ghost" id="sc-retry">' + e(SS.t("sc.retry")) + "</button>" : "") +
        '<button type="button" class="btn" id="sc-again">↻ ' + e(SS.t("sc.again")) + "</button>" +
        (state.cur.spot_the_fake ? '<a class="btn soft" href="quiz.html">🎣 ' + e(SS.t("sc.spot")) + "</a>" : "") +
        '<a class="btn ghost" href="#" id="sc-all">' + e(SS.t("sc.all")) + "</a>" +
      "</div>";
  }

  /* ------------------------------------------------------------ actions */
  function pick(i) {
    var node = state.cur && state.cur.nodes[state.key];
    if (!node || node.ending || state.picked !== null || !node.choices[i]) return;
    state.picked = i;
    render();
    var b = $("sc-continue"); if (b) b.focus();
  }
  function next() {
    var node = state.cur.nodes[state.key], c = node && node.choices && node.choices[state.picked];
    if (!c) return;
    state.path.push(state.picked);
    state.key = c.next; state.picked = null;
    var reached = state.cur.nodes[state.key];
    if (reached && reached.ending) { state.save = null; render(); finish(); }
    else render();
    focusNode();
  }
  function focusNode() { var h = $("sc-node"); if (h) h.focus({ preventScroll: true }); var p = $("sc-player"); if (p && p.scrollIntoView) p.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
  function restart() { state.key = "start"; state.path = []; state.picked = null; state.save = null; render(); focusNode(); }

  async function finish() {
    var s = state.cur, path = state.path.slice();
    if (!s || s.published === false) { render(); return; }
    state.save = { status: "saving" }; render();
    try {
      var res = await window._supabase.rpc("finish_scenario", { p_slug: s.slug, p_path: path });
      if (res.error) throw res.error;
      if (state.cur !== s) return;
      var d = res.data || {}, prev = state.results.get(s.id);
      state.results.set(s.id, {
        scenario_id: s.id, runs: (prev ? prev.runs : 0) + 1,
        best: prev && RANK[prev.best] >= RANK[d.ending] ? prev.best : d.ending
      });
      (d.new_titles || []).forEach(function (t) { SS.toast(SS.t("sc.newTitle", { t: SS.L(t, "name") }), "ok"); });
      state.save = { status: "saved" };
    } catch (err) {
      console.error(err);
      state.save = { status: "error", errKey: errKey(err) };
    }
    if (state.cur === s && JSON.stringify(state.path) === JSON.stringify(path)) { render(); renderBest(); }
  }

  /* ------------------------------------------------------------ routing */
  function route() {
    var slug = decodeURIComponent(location.hash.slice(1));
    var s = slug && state.list ? state.list.filter(function (x) { return x.slug === slug; })[0] : null;
    if (slug && state.list && !s) showErr("sc.notFound");
    else if (state.errKey === "sc.notFound") showErr("");
    state.cur = s || null;
    $("sc-list-view").hidden = !!s;
    $("sc-player").hidden = !s;
    if (!s) { renderList(); return; }
    state.key = "start"; state.path = []; state.picked = null; state.save = null;
    $("sc-title").textContent = (s.icon ? s.icon + " " : "") + SS.L(s, "title");
    renderBest(); render();
    $("sc-title").setAttribute("tabindex", "-1");
    $("sc-title").focus({ preventScroll: false });
  }
  function toList(ev) { ev.preventDefault(); history.pushState(null, "", location.pathname + location.search); route(); }

  /* ------------------------------------------------------------ events */
  $("sc-back").addEventListener("click", toList);
  $("sc-stage").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-choice]");
    if (b) { pick(Number(b.getAttribute("data-choice"))); return; }
    if (ev.target.closest("#sc-continue")) next();
    else if (ev.target.closest("#sc-again")) restart();
    else if (ev.target.closest("#sc-retry")) finish();
    else if (ev.target.closest("#sc-all")) toList(ev);
  });
  document.addEventListener("keydown", function (ev) {
    if ($("sc-player").hidden || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName) || ev.target.isContentEditable) return;
    if (/^[1-4]$/.test(ev.key) && state.picked === null) { ev.preventDefault(); pick(Number(ev.key) - 1); }
  });
  window.addEventListener("hashchange", route);
  document.addEventListener("langchange", function () {
    showErr(state.errKey);
    if (state.cur) { $("sc-title").textContent = (state.cur.icon ? state.cur.icon + " " : "") + SS.L(state.cur, "title"); renderBest(); render(); }
    else renderList();
  });

  /* ------------------------------------------------------------ start */
  (async function () {
    try { await load(); }
    catch (err) { console.error(err); showErr(errKey(err)); state.list = []; $("sc-list").innerHTML = ""; return; }
    route();
  })();

  /* For the admin preview (part 3) and tests. */
  SS.scenarios = { tr: tr };
})();
