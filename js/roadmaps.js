/* SyntaxSec — roadmaps.html: study tracks with per-user progress (user_progress.mastered). */
(function () {
  "use strict";
  var SS = window.SS;
  SS.addStrings({
    en: {
      "road.title": "Roadmaps", "road.h1": "Cybersecurity learning roadmaps",
      "road.lead": "Three study tracks from beginner to advanced. Open a term, read it, mark it as mastered — your progress bar fills as you go.",
      "road.empty": "No topics are assigned to this roadmap yet. The administrator can assign a topic to a roadmap in Admin → Topics.",
      "road.complete": "Track complete — well done!", "road.toggle": "Tick to mark as mastered", "road.open": "Open",
      "road.walks": "Protocol walkthroughs", "road.walkDone": "Completed", "road.stepsDone": "{done} of {total} steps done (terms mastered + walkthroughs and missions completed)",
      "road.missions": "Terminal missions", "road.missionDone": "Completed"
    },
    az: {
      "road.title": "Yol xəritələri", "road.h1": "Kibertəhlükəsizlik üzrə yol xəritələri",
      "road.lead": "Başlanğıcdan irəli səviyyəyə üç təlim treki. Termini aç, oxu, mənimsənilmiş kimi işarələ — irəliləyiş zolağın getdikcə dolur.",
      "road.empty": "Bu yol xəritəsinə hələ mövzu təyin edilməyib. Administrator mövzunu Admin → Mövzular bölməsində yol xəritəsinə təyin edə bilər.",
      "road.complete": "Trek tamamlandı — əla!", "road.toggle": "Mənimsənilmiş kimi işarələmək üçün seç", "road.open": "Aç",
      "road.walks": "Protokolların addım-addım izahı", "road.walkDone": "Tamamlandı", "road.stepsDone": "Tamamlanıb: {done} / {total} addım (mənimsənilmiş terminlər + tamamlanmış izahlar və missiyalar)",
      "road.missions": "Terminal missiyaları", "road.missionDone": "Tamamlandı"
    }
  });

  /* walks: published protocol walkthroughs (Task 8); walksDone: ids you completed.
     missions: published terminal missions (Task 10) — a mission belongs to the
     track of its topic; missionsDone: ids you completed. */
  var state = { topics: [], terms: [], progress: new Map(), walks: [], walksDone: new Set(), missions: [], missionsDone: new Set() };
  var host = document.getElementById("tracks");

  function render() {
    document.getElementById("offline-note").hidden = !SS.db.offline;
    host.innerHTML = SS.TRACKS.map(function (tr) {
      var topics = state.topics.filter(function (t) { return t.track === tr.id; });
      var ids = topics.map(function (t) { return t.id; });
      var terms = state.terms.filter(function (t) { return ids.indexOf(t.topic_id) !== -1; });
      /* Steps of a track = its terms + its walkthroughs + the missions of its topics. */
      var walks = state.walks.filter(function (w) { return w.track === tr.id; });
      var walksDone = walks.filter(function (w) { return state.walksDone.has(w.id); }).length;
      var miss = state.missions.filter(function (m) { return ids.indexOf(m.topic_id) !== -1; });
      var missDone = miss.filter(function (m) { return state.missionsDone.has(m.id); }).length;
      var done = terms.filter(function (t) { return (state.progress.get(t.id) || {}).mastered; }).length + walksDone + missDone;
      var total = terms.length + walks.length + miss.length;
      var pct = total ? Math.round(done / total * 100) : 0;
      var body = topics.length ? topics.map(function (topic) {
        var tt = state.terms.filter(function (t) { return t.topic_id === topic.id; });
        var td = tt.filter(function (t) { return (state.progress.get(t.id) || {}).mastered; }).length;
        return '<div class="track-topic"><h4><span>' + SS.esc((topic.icon || "📘") + " " + SS.L(topic, "name")) + '</span><span class="badge ' + (tt.length && td === tt.length ? "mint" : "plain") + '">' + td + "/" + tt.length + "</span></h4>" +
          '<div class="chips">' + tt.map(function (t) {
            var m = (state.progress.get(t.id) || {}).mastered;
            return '<span class="chip' + (m ? " mastered" : "") + '" style="cursor:default;padding:4px 6px 4px 10px">' +
              '<label class="check" title="' + SS.esc(SS.t("road.toggle")) + '"><input type="checkbox" data-master="' + SS.esc(t.id) + '"' + (m ? " checked" : "") + ">" +
              "<span>" + SS.esc(SS.L(t, "term")) + "</span></label>" +
              '<a class="btn sm soft" style="padding:3px 9px;margin-left:4px" href="term-detail.html?id=' + encodeURIComponent(t.id) + '">' + SS.esc(SS.t("road.open")) + "</a></span>";
          }).join("") + "</div></div>";
      }).join("") : (walks.length ? "" : '<p class="dim small" style="margin:0">' + SS.esc(SS.t("road.empty")) + "</p>");
      if (walks.length) body += '<div class="track-topic"><h4><span>📡 ' + SS.esc(SS.t("road.walks")) + '</span><span class="badge ' + (walksDone === walks.length ? "mint" : "plain") + '">' + walksDone + "/" + walks.length + "</span></h4>" +
        '<div class="chips">' + walks.map(function (w) {
          var ok = state.walksDone.has(w.id);
          return '<a class="chip' + (ok ? " mastered" : "") + '" href="protocols.html#' + encodeURIComponent(w.slug) + '">' +
            (ok ? '<span class="mark" aria-hidden="true">✓</span>' : '<span aria-hidden="true">' + SS.esc(w.icon || "📡") + "</span> ") + SS.esc(SS.L(w, "title")) +
            (ok ? '<span class="sr-only"> (' + SS.esc(SS.t("road.walkDone")) + ")</span>" : "") + "</a>";
        }).join("") + "</div></div>";
      if (miss.length) body += '<div class="track-topic"><h4><span>🖥️ ' + SS.esc(SS.t("road.missions")) + '</span><span class="badge ' + (missDone === miss.length ? "mint" : "plain") + '">' + missDone + "/" + miss.length + "</span></h4>" +
        '<div class="chips">' + miss.map(function (m) {
          var ok = state.missionsDone.has(m.id);
          return '<a class="chip' + (ok ? " mastered" : "") + '" href="missions.html#' + encodeURIComponent(m.slug) + '">' +
            (ok ? '<span class="mark" aria-hidden="true">✓</span>' : '<span aria-hidden="true">' + SS.esc(m.icon || "🖥️") + "</span> ") + SS.esc(SS.L(m, "title")) +
            (ok ? '<span class="sr-only"> (' + SS.esc(SS.t("road.missionDone")) + ")</span>" : "") + "</a>";
        }).join("") + "</div></div>";
      return '<section class="card track ' + tr.tint + '" id="' + tr.id + '">' +
        '<div class="row between"><span class="badge plain">' + SS.esc(SS.t("level." + tr.level)) + "</span><strong>" + pct + "%</strong></div>" +
        '<h2 style="margin-top:10px">' + tr.emoji + " " + SS.esc(SS.t("track." + tr.id)) + "</h2>" +
        '<p class="dim">' + SS.esc(SS.t("track." + tr.id + ".d")) + "</p>" +
        '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div>' +
        '<p class="small dim" style="margin:8px 0 0">' + SS.esc(pct === 100 && total ? SS.t("road.complete") : walks.length || miss.length ? SS.t("road.stepsDone", { done: done, total: total }) : SS.t("common.masteredOf", { done: done, total: terms.length })) + "</p>" +
        '<div class="track-topics">' + body + "</div></section>";
    }).join("");
  }

  host.addEventListener("change", async function (e) {
    var box = e.target.closest("[data-master]");
    if (!box) return;
    box.disabled = true;
    var ok = await SS.toggleProgress(box.getAttribute("data-master"), "mastered");
    if (ok) state.progress = await SS.db.progress();
    var y = window.scrollY; render(); window.scrollTo(0, y);
  });
  document.addEventListener("langchange", render);

  /* Walkthroughs are optional here: if the table is missing or offline, the
     roadmap simply shows terms as before. */
  async function loadWalks() {
    var sb = window._supabase;
    if (!sb || SS.db.offline) return;
    try {
      var w = await sb.from("walkthroughs").select("id, slug, title_en, title_az, icon, track, sort_order")
        .eq("published", true).not("track", "is", null).order("sort_order", { ascending: true });
      if (w.error) throw w.error;
      state.walks = w.data || [];
      var d = await sb.from("user_walkthroughs").select("walkthrough_id");
      if (!d.error) state.walksDone = new Set((d.data || []).map(function (r) { return r.walkthrough_id; }));
    } catch (err) { console.warn("Walkthroughs not loaded for roadmaps:", err); state.walks = []; }
  }
  /* Missions are optional too (Task 10): only published ones with a topic count. */
  async function loadMissions() {
    var sb = window._supabase;
    if (!sb || SS.db.offline) return;
    try {
      var m = await sb.from("missions").select("id, slug, title_en, title_az, icon, topic_id, sort_order")
        .eq("published", true).not("topic_id", "is", null).order("sort_order", { ascending: true });
      if (m.error) throw m.error;
      state.missions = m.data || [];
      var d = await sb.from("mission_progress").select("mission_id").not("completed_at", "is", null);
      if (!d.error) state.missionsDone = new Set((d.data || []).map(function (r) { return r.mission_id; }));
    } catch (err) { console.warn("Missions not loaded for roadmaps:", err); state.missions = []; }
  }

  SS.auth.ready.then(async function () {
    var content = await SS.db.content();
    state.topics = content.topics; state.terms = content.terms;
    state.progress = await SS.db.progress();
    await Promise.all([loadWalks(), loadMissions()]);
    render();
    if (location.hash) { var el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
  });
})();
