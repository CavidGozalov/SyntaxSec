/* SyntaxSec — protocols.html (Task 8): the reusable protocol walkthrough player.
   Walkthroughs come from the "walkthroughs" table (imported by an admin).
   Each one has 2–4 lanes and a list of steps:
     { from, to }  a packet travelling between two lanes, or
     { at }        something happening on one lane ("*" = every lane),
   plus label (a short text like "SYN", or {en,az}), title {en,az}, text {en,az}, optional secure, terms [slugs]
   and fields [{ name, value, info {en,az}, term }].
   All text from the database is shown with SS.esc (data, never HTML).
   Reaching the last step saves the walkthrough as completed through the
   complete_walkthrough database function. */
(function () {
  "use strict";
  var SS = window.SS, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "wt.title": "Protocol walkthroughs", "wt.h1": "How protocols talk",
      "wt.lead": "Step through real network conversations one message at a time. Click any packet field to see what it means and why it matters for security.",
      "wt.loading": "Loading…",
      "wt.all": "All walkthroughs",
      "wt.steps": "{n} steps", "wt.done": "Completed", "wt.draft": "Draft (only admins see it)",
      "wt.prev": "Back", "wt.next": "Next", "wt.play": "Play", "wt.pause": "Pause", "wt.restart": "Play again",
      "wt.count": "Step {i} of {n}",
      "wt.keys": "Keys: ← and → move between steps, Space plays or pauses.",
      "wt.everyone": "Both sides", "wt.encrypted": "Encrypted",
      "wt.fields": "Packet fields: choose one to see what it means",
      "wt.terms": "Related terms", "wt.glossary": "Open in the glossary",
      "wt.diagram": "Diagram: {title}, step {i} of {n}: {what}",
      "wt.completed": "Walkthrough completed! 🎉",
      "wt.empty": "No walkthroughs yet. An administrator can import data/samples/protocol-walkthroughs.json in Admin → Walkthroughs.",
      "wt.notFound": "That walkthrough was not found. Choose one from the list.",
      "wt.e.network": "Cannot reach the server. Check your connection and try again.",
      "wt.e.needSql": "Walkthroughs are not enabled in the database yet. The site administrator needs to run sql/T8_protocol_walkthroughs.sql in Supabase.",
      "wt.e.signIn": "Your session has ended. Log in again.",
      "wt.e.generic": "Something went wrong. Please try again.",
      "wt.e.save": "Your progress could not be saved. Check your connection; it will be saved next time you finish."
    },
    az: {
      "wt.title": "Protokolların addım-addım izahı", "wt.h1": "Protokollar necə danışır",
      "wt.lead": "Real şəbəkə söhbətlərini mesaj-mesaj izləyin. Paketin istənilən sahəsinə klikləyərək onun nə demək olduğunu və təhlükəsizlik üçün niyə vacib olduğunu görün.",
      "wt.loading": "Yüklənir…",
      "wt.all": "Bütün izahlar",
      "wt.steps": "{n} addım", "wt.done": "Tamamlandı", "wt.draft": "Qaralama (yalnız adminlər görür)",
      "wt.prev": "Geri", "wt.next": "İrəli", "wt.play": "Oynat", "wt.pause": "Dayandır", "wt.restart": "Yenidən oynat",
      "wt.count": "Addım {i} / {n}",
      "wt.keys": "Düymələr: ← və → addımlar arasında keçir, Boşluq (Space) oynadır və ya dayandırır.",
      "wt.everyone": "Hər iki tərəf", "wt.encrypted": "Şifrələnib",
      "wt.fields": "Paket sahələri: mənasını görmək üçün birini seçin",
      "wt.terms": "Əlaqəli terminlər", "wt.glossary": "Lüğətdə aç",
      "wt.diagram": "Diaqram: {title}, addım {i} / {n}: {what}",
      "wt.completed": "İzah tamamlandı! 🎉",
      "wt.empty": "Hələ izah yoxdur. Administrator Admin → İzahlar bölməsində data/samples/protocol-walkthroughs.json faylını idxal edə bilər.",
      "wt.notFound": "Bu izah tapılmadı. Siyahıdan birini seçin.",
      "wt.e.network": "Serverə qoşulmaq mümkün deyil. Bağlantınızı yoxlayın və yenidən cəhd edin.",
      "wt.e.needSql": "İzahlar verilənlər bazasında hələ aktiv deyil. Sayt administratoru Supabase-də sql/T8_protocol_walkthroughs.sql faylını işə salmalıdır.",
      "wt.e.signIn": "Sessiyanız bitib. Yenidən daxil olun.",
      "wt.e.generic": "Xəta baş verdi. Yenidən cəhd edin.",
      "wt.e.save": "İrəliləyişiniz saxlanıla bilmədi. Bağlantınızı yoxlayın; növbəti dəfə bitirdiyinizdə saxlanılacaq."
    }
  });

  var PLAY_MS = 3000;
  var reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var state = {
    list: null, done: new Set(), terms: new Map(), errKey: "",
    cur: null, step: 0, field: null, playing: false, timer: null, saving: false
  };

  /* {en, az} → text in the current language (English if Azerbaijani is missing). */
  function tr(o) {
    if (!o) return "";
    if (typeof o === "string") return o;
    return o[SS.lang] || o.en || "";
  }
  function laneName(w, id) {
    if (id === "*") return SS.t("wt.everyone");
    for (var i = 0; i < w.lanes.length; i++) if (w.lanes[i].id === id) return tr(w.lanes[i]);
    return id || "";
  }
  function laneIndex(w, id) {
    for (var i = 0; i < w.lanes.length; i++) if (w.lanes[i].id === id) return i;
    return -1;
  }
  function title(w) { return SS.L(w, "title"); }

  /* ------------------------------------------------------------ data */
  function errKey(err) {
    var msg = String((err && err.message) || ""), code = String((err && err.code) || "");
    if (msg === "offline" || /failed to fetch|networkerror|load failed|network request failed/i.test(msg)) return "wt.e.network";
    if (/PGRST20[0-9]|42P01|42883/.test(code) || /could not find the (table|function)|schema cache|does not exist/i.test(msg)) return "wt.e.needSql";
    if (code === "42501" || /not_logged_in|permission denied|jwt/i.test(msg)) return "wt.e.signIn";
    return "wt.e.generic";
  }
  function showErr(key) { state.errKey = key || ""; $("wt-err").textContent = key ? SS.t(key) : ""; }

  function termSlugs(list) {
    var set = new Set();
    list.forEach(function (w) {
      (w.steps || []).forEach(function (s) {
        (s.terms || []).forEach(function (t) { set.add(String(t)); });
        (s.fields || []).forEach(function (f) { if (f.term) set.add(String(f.term)); });
      });
    });
    return Array.from(set);
  }

  async function load() {
    var sb = window._supabase;
    if (!sb) throw new Error("offline");
    var res = await sb.from("walkthroughs")
      .select("id, slug, title_en, title_az, summary_en, summary_az, icon, track, lanes, steps, sort_order, published")
      .order("sort_order", { ascending: true }).order("id", { ascending: true });
    if (res.error) throw res.error;
    state.list = (res.data || []).filter(function (w) { return Array.isArray(w.lanes) && Array.isArray(w.steps) && w.steps.length; });

    var done = await sb.from("user_walkthroughs").select("walkthrough_id");
    if (!done.error) state.done = new Set((done.data || []).map(function (r) { return r.walkthrough_id; }));

    /* Glossary links are shown only for terms that really exist. */
    var slugs = termSlugs(state.list);
    if (slugs.length) {
      var t = await sb.from("terms").select("slug, term_en, term_az").in("slug", slugs);
      if (!t.error) state.terms = new Map((t.data || []).map(function (r) { return [r.slug, r]; }));
    }
  }

  /* ------------------------------------------------------------ list */
  function renderList() {
    var host = $("wt-list");
    if (!state.list) return;
    if (!state.list.length) { host.innerHTML = '<p class="dim">' + e(SS.t("wt.empty")) + "</p>"; return; }
    host.innerHTML = state.list.map(function (w) {
      var done = state.done.has(w.id);
      return '<a class="card wt-card" href="#' + encodeURIComponent(w.slug) + '">' +
        '<div class="emoji" aria-hidden="true">' + e(w.icon || "📡") + "</div>" +
        "<h3>" + e(title(w)) + "</h3>" +
        '<p class="dim small">' + e(SS.L(w, "summary")) + "</p>" +
        '<div class="row small">' +
          '<span class="badge plain">' + e(SS.t("wt.steps", { n: w.steps.length })) + "</span>" +
          (w.track ? '<span class="badge plain">' + e(SS.t("track." + w.track)) + "</span>" : "") +
          (done ? '<span class="badge mint">✓ ' + e(SS.t("wt.done")) + "</span>" : "") +
          (w.published === false ? '<span class="badge sun">' + e(SS.t("wt.draft")) + "</span>" : "") +
        "</div></a>";
    }).join("");
  }

  /* ------------------------------------------------------------ diagram */
  /* The diagram is drawn at the real width of its box, so the text stays readable
     on phones. Four lanes need at least 520px; then the box scrolls sideways. */
  var W = 640, TOP = 54, ROW = 46, BOXW = 150, SIDE = 82;
  function sizeFor(w) {
    var n = w.lanes.length, min = n >= 4 ? 520 : n === 3 ? 420 : 260;
    var avail = Math.floor(($("wt-diagram").clientWidth || 640) - 8);
    W = Math.max(min, Math.min(640, avail));
    BOXW = Math.min(150, W / n - 10);
    SIDE = BOXW / 2 + 6;
  }
  function laneX(w, i) {
    var n = w.lanes.length;
    return n === 1 ? W / 2 : SIDE + i * (W - 2 * SIDE) / (n - 1);
  }
  function stepWhat(w, s) {
    if (s.at) return laneName(w, s.at) + ": " + tr(s.label);
    return laneName(w, s.from) + " → " + laneName(w, s.to) + ": " + tr(s.label);
  }

  function renderDiagram() {
    var w = state.cur, cur = state.step, n = w.lanes.length;
    sizeFor(w);
    /* The diagram grows as you go: only the steps reached so far take space. */
    var height = TOP + (cur + 1) * ROW + 14;
    var svg = '<svg viewBox="0 0 ' + W + " " + height + '" width="' + W + '" height="' + height + '" role="img" aria-label="' +
      e(SS.t("wt.diagram", { title: title(w), i: cur + 1, n: w.steps.length, what: stepWhat(w, w.steps[cur]) })) + '">' +
      '<defs>' + ["", "cur", "sec"].map(function (k) {
        return '<marker id="wt-ah' + (k ? "-" + k : "") + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
          '<path class="wt-ah' + (k ? " " + k : "") + '" d="M0,0 L10,5 L0,10 z"/></marker>';
      }).join("") + "</defs>";

    /* Lanes: a name box on top and a dashed line down. */
    w.lanes.forEach(function (lane, i) {
      var x = laneX(w, i), bw = BOXW;
      svg += '<g class="wt-lane"><rect x="' + (x - bw / 2) + '" y="6" width="' + bw + '" height="32" rx="9"/>' +
        '<text x="' + x + '" y="27" text-anchor="middle">' + e(tr(lane)) + "</text>" +
        '<line x1="' + x + '" y1="38" x2="' + x + '" y2="' + (height - 6) + '"/></g>';
    });

    /* Steps up to the current one; later steps stay hidden until you get there. */
    for (var k = 0; k <= cur; k++) {
      var s = w.steps[k], y = TOP + k * ROW + 22, cls = "wt-s" + (k === cur ? " cur" : " past") + (s.secure ? " secure" : "");
      var label = (s.secure ? "🔒 " : "") + tr(s.label);
      if (s.at) {
        var x1, x2, half = Math.min(W / 2 - 4, Math.max(70, label.length * 3.4 + 14));
        if (s.at === "*") { x1 = Math.max(4, laneX(w, 0) - 60); x2 = Math.min(W - 4, laneX(w, n - 1) + 60); }
        else {
          var xi = laneX(w, Math.max(0, laneIndex(w, s.at)));
          xi = Math.max(half + 4, Math.min(W - half - 4, xi));   /* keep the note inside the picture */
          x1 = xi - half; x2 = xi + half;
        }
        svg += '<g class="' + cls + ' note"><rect x="' + x1 + '" y="' + (y - 15) + '" width="' + (x2 - x1) + '" height="26" rx="8"/>' +
          '<text x="' + ((x1 + x2) / 2) + '" y="' + (y + 3) + '" text-anchor="middle">' + e(label) + "</text></g>";
      } else {
        var a = laneX(w, Math.max(0, laneIndex(w, s.from))), b = laneX(w, Math.max(0, laneIndex(w, s.to)));
        var dir = b >= a ? 1 : -1;
        svg += '<g class="' + cls + '"><line x1="' + (a + dir * 4) + '" y1="' + y + '" x2="' + (b - dir * 4) + '" y2="' + y + '" marker-end="url(#wt-ah' + (k === cur ? (s.secure ? "-sec" : "-cur") : "") + ')"/>' +
          '<text x="' + ((a + b) / 2) + '" y="' + (y - 7) + '" text-anchor="middle">' + e(label) + "</text>";
        /* The moving packet (only on the current step). */
        if (k === cur) svg += '<circle class="wt-pkt" cx="' + a + '" cy="' + y + '" r="6" data-dx="' + (b - a) + '"/>';
        svg += "</g>";
      }
    }
    svg += "</svg>";
    var box = $("wt-diagram");
    box.innerHTML = svg;

    /* Slide the packet along the arrow (it simply appears at the end with reduced motion). */
    var pkt = box.querySelector(".wt-pkt");
    if (pkt) {
      var dx = Number(pkt.getAttribute("data-dx"));
      if (reduceMotion) pkt.style.transform = "translateX(" + dx + "px)";
      else requestAnimationFrame(function () { requestAnimationFrame(function () { pkt.classList.add("go"); pkt.style.transform = "translateX(" + dx + "px)"; }); });
    }
    /* Keep the current step visible when the diagram is taller than the screen. */
    var curEl = box.querySelector(".wt-s.cur");
    if (curEl && box.scrollHeight > box.clientHeight) {
      var r = curEl.getBoundingClientRect(), br = box.getBoundingClientRect();
      if (r.bottom > br.bottom || r.top < br.top) box.scrollTop += r.top - br.top - br.height / 2;
    }
  }

  /* ------------------------------------------------------------ step text */
  function termChip(slug) {
    return '<a class="chip" href="term-detail.html?id=' + encodeURIComponent(slug) + '">📖 ' + e(SS.L(state.terms.get(slug), "term") || slug) + "</a>";
  }
  function renderStep() {
    var w = state.cur, s = w.steps[state.step], last = state.step === w.steps.length - 1;
    $("wt-count").textContent = SS.t("wt.count", { i: state.step + 1, n: w.steps.length });
    $("wt-prev").disabled = state.step === 0;
    $("wt-next").disabled = last;
    $("wt-play").textContent = state.playing ? "⏸ " + SS.t("wt.pause") : "▶ " + SS.t(last ? "wt.restart" : "wt.play");
    $("wt-play").setAttribute("aria-pressed", String(state.playing));

    var route = s.at ? "📍 " + laneName(w, s.at) : laneName(w, s.from) + " → " + laneName(w, s.to);
    var html = '<p class="wt-route small">' + e(route) + (s.secure ? ' <span class="badge mint">🔒 ' + e(SS.t("wt.encrypted")) + "</span>" : "") + "</p>" +
      "<h3>" + e(tr(s.title) || tr(s.label)) + "</h3><p>" + e(tr(s.text)) + "</p>";

    var fields = s.fields || [];
    if (fields.length) {
      html += '<p class="small dim" id="wt-fields-h">' + e(SS.t("wt.fields")) + '</p><div class="wt-fields" role="group" aria-labelledby="wt-fields-h">' +
        fields.map(function (f, i) {
          return '<button type="button" class="wt-field" data-field="' + i + '" aria-pressed="' + (state.field === i) + '" aria-controls="wt-field-info">' +
            '<span class="n">' + e(f.name) + '</span><span class="v mono">' + e(f.value) + "</span></button>";
        }).join("") + "</div>";
      var f = fields[state.field];
      html += '<div class="wt-field-info" id="wt-field-info" aria-live="polite"' + (f ? "" : " hidden") + ">";
      if (f) {
        html += "<p><b>" + e(f.name) + '</b> = <span class="mono">' + e(f.value) + "</span></p><p>" + e(tr(f.info)) + "</p>" +
          (f.term && state.terms.has(f.term) ? '<a class="btn sm soft" href="term-detail.html?id=' + encodeURIComponent(f.term) + '">📖 ' + e(SS.t("wt.glossary")) + "</a>" : "");
      }
      html += "</div>";
    }

    var related = (s.terms || []).filter(function (t) { return state.terms.has(t); });
    if (related.length) html += '<p class="small dim" style="margin:14px 0 6px">' + e(SS.t("wt.terms")) + '</p><div class="chips">' + related.map(termChip).join("") + "</div>";
    $("wt-step").innerHTML = html;
  }

  function draw() { renderDiagram(); renderStep(); renderDone(); }
  function renderDone() {
    $("wt-done-badge").innerHTML = state.cur && state.done.has(state.cur.id) ? '<span class="badge mint">✓ ' + e(SS.t("wt.done")) + "</span>" : "";
  }

  /* ------------------------------------------------------------ moving */
  function go(i) {
    var w = state.cur; if (!w) return;
    var next = Math.max(0, Math.min(w.steps.length - 1, i));
    if (next !== state.step) state.field = null;
    state.step = next;
    if (state.step === w.steps.length - 1) stopPlay();
    draw();
    if (state.step === w.steps.length - 1) complete();
  }
  function stopPlay() { state.playing = false; clearInterval(state.timer); state.timer = null; }
  function togglePlay() {
    if (state.playing) { stopPlay(); renderStep(); return; }
    if (state.step === state.cur.steps.length - 1) { state.step = 0; state.field = null; }
    state.playing = true;
    draw();
    state.timer = setInterval(function () { go(state.step + 1); }, PLAY_MS);
  }

  async function complete() {
    var w = state.cur;
    if (!w || state.done.has(w.id) || state.saving || w.published === false) return;
    state.saving = true;
    try {
      var res = await window._supabase.rpc("complete_walkthrough", { p_slug: w.slug });
      if (res.error) throw res.error;
      state.done.add(w.id);
      if (res.data && res.data.first_time) SS.toast(SS.t("wt.completed"), "ok");
      renderDone();
    } catch (err) { console.error(err); SS.toast(SS.t("wt.e.save"), "bad"); }
    finally { state.saving = false; }
  }

  /* ------------------------------------------------------------ routing */
  function route() {
    stopPlay();
    var slug = decodeURIComponent(location.hash.slice(1));
    var w = slug && state.list ? state.list.filter(function (x) { return x.slug === slug; })[0] : null;
    if (slug && state.list && !w) showErr("wt.notFound");
    else if (state.errKey === "wt.notFound") showErr("");
    state.cur = w || null;
    $("wt-list-view").hidden = !!w;
    $("wt-player").hidden = !w;
    if (!w) { renderList(); return; }
    state.step = 0; state.field = null;
    $("wt-title").textContent = (w.icon ? w.icon + " " : "") + title(w);
    $("wt-summary").textContent = SS.L(w, "summary");
    draw();
    if (w.steps.length === 1) complete();
    $("wt-title").setAttribute("tabindex", "-1");
    $("wt-title").focus({ preventScroll: false });
  }

  /* ------------------------------------------------------------ events */
  $("wt-prev").addEventListener("click", function () { stopPlay(); go(state.step - 1); });
  $("wt-next").addEventListener("click", function () { stopPlay(); go(state.step + 1); });
  $("wt-play").addEventListener("click", togglePlay);
  $("wt-back").addEventListener("click", function (ev) { ev.preventDefault(); history.pushState(null, "", location.pathname + location.search); route(); });
  $("wt-step").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-field]"); if (!b) return;
    var i = Number(b.getAttribute("data-field"));
    state.field = state.field === i ? null : i;
    renderStep();
    var again = $("wt-step").querySelector('[data-field="' + i + '"]'); if (again) again.focus();
  });
  document.addEventListener("keydown", function (ev) {
    if ($("wt-player").hidden || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var tag = ev.target.tagName;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || ev.target.isContentEditable) return;
    if (ev.key === "ArrowRight") { ev.preventDefault(); stopPlay(); go(state.step + 1); }
    else if (ev.key === "ArrowLeft") { ev.preventDefault(); stopPlay(); go(state.step - 1); }
    else if (ev.key === " " && !/^(BUTTON|A)$/.test(tag)) { ev.preventDefault(); togglePlay(); }
  });
  window.addEventListener("hashchange", route);
  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (state.cur && !$("wt-player").hidden) renderDiagram(); }, 150);
  });
  document.addEventListener("langchange", function () {
    showErr(state.errKey);
    if (state.cur) { $("wt-title").textContent = (state.cur.icon ? state.cur.icon + " " : "") + title(state.cur); $("wt-summary").textContent = SS.L(state.cur, "summary"); draw(); }
    else renderList();
  });

  /* ------------------------------------------------------------ start */
  (async function () {
    try { await load(); }
    catch (err) { console.error(err); showErr(errKey(err)); state.list = []; $("wt-list").innerHTML = ""; return; }
    route();
  })();

  /* For the admin preview (part 3) and tests. */
  SS.walkthrough = { tr: tr };
})();
