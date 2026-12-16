/* SyntaxSec — admin.html "Scenarios" tab (Task 9).
   Import "What Would You Do?" scenarios as JSON (same format as
   data/samples/scenarios.json), publish / unpublish, delete.

   JSON schema, one scenario:
   {
     "slug": "usb-in-the-car-park",            lowercase-with-dashes, up to 60
     "title_en": "…", "title_az": "…",         required, up to 120
     "summary_en": "…", "summary_az": "…",     optional, up to 500
     "icon": "💾",                              optional, one emoji
     "topic": "social-engineering",            optional, a topic slug that exists
     "terms": ["ransomware", …],               optional, up to 12 glossary slugs
     "spot_the_fake": true,                    optional, shows the Spot the Fake button
     "sort_order": 1, "published": true,       optional
     "nodes": {                                2 to 30 steps; one must be "start"
       "start": { "text": {en,az}, "terms": [ … ],
                  "choices": [ { "label": {en,az}, "consequence": {en,az},
                                 "explain": {en,az}, "next": "step_name" }, … ] },   2 to 4 choices
       "end_good": { "ending": "good" | "ok" | "bad", "title": {en,az},
                     "text": {en,az}, "lesson": {en,az} }
     }
   }
   Every "next" must name a step, every step must be reachable from "start",
   and there must be no loops, so every path ends on an ending.

   Every scenario is checked here BEFORE saving. The database checks again:
   Row Level Security lets writes through only when is_admin() is true, and
   finish_scenario() re-walks the story itself when a player finishes.
   Loaded after js/admin.js, js/admin-items.js and js/admin-walkthroughs.js. */
(function () {
  "use strict";
  var SS = window.SS, sb = window._supabase, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "adm.tabScen": "Scenarios",
      "adm.sc.p": "Branching \"What would you do?\" stories shown on the Scenarios page. Import them as JSON; a scenario with the same slug is updated.",
      "adm.sc.importH": "Import scenarios (JSON)",
      "adm.sc.choose": "Choose a .json file", "adm.sc.loadSample": "Load the 3 starter scenarios",
      "adm.sc.ph": "{ \"scenarios\": [ … ] }",
      "adm.sc.check": "Check", "adm.sc.import": "Import",
      "adm.sc.colScen": "Scenario", "adm.sc.colTopic": "Topic", "adm.sc.colEnds": "Endings", "adm.sc.colStatus": "Status",
      "adm.sc.published": "Published", "adm.sc.draft": "Draft",
      "adm.sc.publish": "Publish", "adm.sc.unpublish": "Unpublish", "adm.sc.view": "View", "adm.sc.delete": "Delete",
      "adm.sc.empty": "No scenarios yet. Load the starter file above and import it.",
      "adm.sc.loadFail": "Could not load the scenarios: {msg}. Has sql/T9_scenarios.sql been run?",
      "adm.sc.ready": "Ready to import {n} scenario(s): {added} new, {updated} updated.",
      "adm.sc.line": "{steps} steps · {paths} paths · 🟢 {good} 🟡 {ok} 🔴 {bad}",
      "adm.sc.problems": "Fix these {n} problem(s) first. Nothing has been saved.",
      "adm.sc.done": "Imported {n} scenario(s).",
      "adm.sc.saveFail": "Saving failed: {msg}. Nothing was changed.",
      "adm.sc.publishedToast": "Published. Players can see it now.", "adm.sc.unpublishedToast": "Unpublished. Only admins can see it now.",
      "adm.sc.deletedToast": "Scenario deleted.",
      "adm.sc.confirmDel": "Delete the scenario “{name}”?",
      "adm.sc.confirmDelSub": "Every player's runs and endings for it are deleted too, and that can't be undone (titles already earned stay). Tip: Unpublish hides it without deleting anything.",
      "adm.sc.sampleFail": "Could not load the starter file.",
      "adm.sc.err.json": "This is not valid JSON: {msg}",
      "adm.sc.err.shape": "Expected { \"scenarios\": [ … ] }, a list of scenarios, or one scenario.",
      "adm.sc.err.none": "There are no scenarios in this JSON.",
      "adm.sc.err.tooMany": "Import at most 30 scenarios at a time.",
      "adm.sc.err.slug": "{w}: the slug must use lowercase letters, numbers and single dashes (up to 60 characters).",
      "adm.sc.err.dupSlug": "{w}: this slug appears more than once in the file.",
      "adm.sc.err.text": "{w}: “{field}” is missing or longer than {max} characters.",
      "adm.sc.err.topic": "{w}: topic “{topic}” does not exist. Use one of: {list}.",
      "adm.sc.err.icon": "{w}: icon must be one short emoji.",
      "adm.sc.err.number": "{w}: sort_order must be a whole number.",
      "adm.sc.err.bool": "{w}: “{field}” must be true or false.",
      "adm.sc.err.terms": "{w}: {where}: “{term}” is not a valid glossary slug (or there are too many terms).",
      "adm.sc.err.nodes": "{w}: nodes must be an object with 2 to 30 steps, including one called \"start\".",
      "adm.sc.err.nodeName": "{w}: step name “{node}” may use only lowercase letters, numbers, - and _ (up to 40).",
      "adm.sc.err.startEnding": "{w}: the \"start\" step cannot be an ending.",
      "adm.sc.err.ending": "{w}: step “{node}”: ending must be \"good\", \"ok\" or \"bad\", and an ending has no choices.",
      "adm.sc.err.choices": "{w}: step “{node}” needs 2 to 4 choices (or \"ending\" if it is an ending).",
      "adm.sc.err.next": "{w}: step “{node}”, choice {i}: next step “{next}” does not exist.",
      "adm.sc.err.self": "{w}: step “{node}”, choice {i} leads back to the same step.",
      "adm.sc.err.loop": "{w}: the story loops back to step “{node}”. Every path must move forward to an ending.",
      "adm.sc.err.unreachable": "{w}: step “{node}” can't be reached from \"start\".",
      "adm.sc.err.noGood": "{w}: the story needs at least one \"good\" ending.",
      "adm.sc.err.size": "{w}: this scenario is too big (keep it under about 180 KB).",
      "adm.sc.err.topics": "Could not load the topic list, so topics can't be checked: {msg}"
    },
    az: {
      "adm.tabScen": "Ssenarilər",
      "adm.sc.p": "Ssenarilər səhifəsində göstərilən \"Siz nə edərdiniz?\" hekayələri. Onları JSON kimi idxal edin; eyni slug-lı ssenari yenilənir.",
      "adm.sc.importH": "Ssenariləri idxal et (JSON)",
      "adm.sc.choose": ".json faylı seç", "adm.sc.loadSample": "3 başlanğıc ssenarini yüklə",
      "adm.sc.ph": "{ \"scenarios\": [ … ] }",
      "adm.sc.check": "Yoxla", "adm.sc.import": "İdxal et",
      "adm.sc.colScen": "Ssenari", "adm.sc.colTopic": "Mövzu", "adm.sc.colEnds": "Sonluqlar", "adm.sc.colStatus": "Status",
      "adm.sc.published": "Dərc olunub", "adm.sc.draft": "Qaralama",
      "adm.sc.publish": "Dərc et", "adm.sc.unpublish": "Dərcdən çıxar", "adm.sc.view": "Bax", "adm.sc.delete": "Sil",
      "adm.sc.empty": "Hələ ssenari yoxdur. Yuxarıdan başlanğıc faylı yükləyin və idxal edin.",
      "adm.sc.loadFail": "Ssenariləri yükləmək mümkün olmadı: {msg}. sql/T9_scenarios.sql işə salınıbmı?",
      "adm.sc.ready": "{n} ssenari idxala hazırdır: {added} yeni, {updated} yenilənəcək.",
      "adm.sc.line": "{steps} addım · {paths} yol · 🟢 {good} 🟡 {ok} 🔴 {bad}",
      "adm.sc.problems": "Əvvəlcə bu {n} problemi düzəldin. Heç nə saxlanılmayıb.",
      "adm.sc.done": "{n} ssenari idxal edildi.",
      "adm.sc.saveFail": "Saxlamaq alınmadı: {msg}. Heç nə dəyişmədi.",
      "adm.sc.publishedToast": "Dərc olundu. Oyunçular indi onu görür.", "adm.sc.unpublishedToast": "Dərcdən çıxarıldı. İndi yalnız adminlər görür.",
      "adm.sc.deletedToast": "Ssenari silindi.",
      "adm.sc.confirmDel": "“{name}” ssenarisi silinsin?",
      "adm.sc.confirmDelSub": "Bütün oyunçuların bu ssenari üzrə keçidləri və sonluqları da silinəcək və bu geri qaytarılmır (artıq qazanılmış titullar qalır). İpucu: “Dərcdən çıxar” heç nə silmədən onu gizlədir.",
      "adm.sc.sampleFail": "Başlanğıc faylı yükləmək mümkün olmadı.",
      "adm.sc.err.json": "Bu, düzgün JSON deyil: {msg}",
      "adm.sc.err.shape": "{ \"scenarios\": [ … ] }, ssenarilər siyahısı və ya bir ssenari gözlənilirdi.",
      "adm.sc.err.none": "Bu JSON-da ssenari yoxdur.",
      "adm.sc.err.tooMany": "Bir dəfəyə ən çox 30 ssenari idxal edin.",
      "adm.sc.err.slug": "{w}: slug kiçik hərflər, rəqəmlər və tək tirelərdən ibarət olmalıdır (60 simvola qədər).",
      "adm.sc.err.dupSlug": "{w}: bu slug faylda bir dəfədən çox var.",
      "adm.sc.err.text": "{w}: “{field}” yoxdur və ya {max} simvoldan uzundur.",
      "adm.sc.err.topic": "{w}: “{topic}” mövzusu yoxdur. Bunlardan birini istifadə edin: {list}.",
      "adm.sc.err.icon": "{w}: icon bir qısa emoji olmalıdır.",
      "adm.sc.err.number": "{w}: sort_order tam ədəd olmalıdır.",
      "adm.sc.err.bool": "{w}: “{field}” true və ya false olmalıdır.",
      "adm.sc.err.terms": "{w}: {where}: “{term}” düzgün lüğət slug-ı deyil (və ya terminlər çoxdur).",
      "adm.sc.err.nodes": "{w}: nodes 2-dən 30-a qədər addımı olan obyekt olmalı və \"start\" adlı addımı daxil etməlidir.",
      "adm.sc.err.nodeName": "{w}: “{node}” addım adında yalnız kiçik hərflər, rəqəmlər, - və _ ola bilər (40-a qədər).",
      "adm.sc.err.startEnding": "{w}: \"start\" addımı sonluq ola bilməz.",
      "adm.sc.err.ending": "{w}: “{node}” addımı: ending \"good\", \"ok\" və ya \"bad\" olmalıdır və sonluğun seçimləri olmur.",
      "adm.sc.err.choices": "{w}: “{node}” addımına 2-dən 4-ə qədər seçim lazımdır (sonluqdursa, \"ending\").",
      "adm.sc.err.next": "{w}: “{node}” addımı, {i}-ci seçim: növbəti addım “{next}” yoxdur.",
      "adm.sc.err.self": "{w}: “{node}” addımı, {i}-ci seçim yenə həmin addıma aparır.",
      "adm.sc.err.loop": "{w}: hekayə yenidən “{node}” addımına qayıdır. Hər yol irəliləyərək sonluğa çatmalıdır.",
      "adm.sc.err.unreachable": "{w}: “{node}” addımına \"start\"-dan çatmaq mümkün deyil.",
      "adm.sc.err.noGood": "{w}: hekayədə ən azı bir \"good\" sonluq olmalıdır.",
      "adm.sc.err.size": "{w}: bu ssenari çox böyükdür (təxminən 180 KB-dan az saxlayın).",
      "adm.sc.err.topics": "Mövzu siyahısını yükləmək mümkün olmadı, ona görə mövzular yoxlanıla bilmir: {msg}"
    }
  });

  var data = { list: [], topics: null, loaded: false }, pending = null;
  var SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/, NODE = /^[a-z0-9_-]{1,40}$/, ENDS = ["good", "ok", "bad"];

  /* ------------------------------------------------------------ checking */
  function str(v) { return typeof v === "string" ? v.trim() : ""; }
  function okText(v, max, allowEmpty) { var s = str(v); return (allowEmpty || s.length > 0) && s.length <= max; }
  function bi2(o) { return { en: str(o && o.en), az: str(o && o.az) }; }
  function okTerm(t) { return SLUG.test(String(t)) && String(t).length <= 80; }

  /* Walks the story from "start". Returns { loop, reached, paths, ends } —
     paths = how many different ways through, ends = endings reached by type. */
  function walk(nodes) {
    var reached = {}, loop = null, paths = 0, ends = { good: 0, ok: 0, bad: 0 }, seenEnd = {};
    (function go(key, stack) {
      if (loop || paths > 5000) return;
      if (stack.indexOf(key) !== -1) { loop = key; return; }
      reached[key] = true;
      var n = nodes[key];
      if (!n) return;
      if (n.ending) { paths++; if (!seenEnd[key]) { seenEnd[key] = true; ends[n.ending] = (ends[n.ending] || 0) + 1; } return; }
      (n.choices || []).forEach(function (c) { if (c && nodes[c.next]) go(c.next, stack.concat(key)); });
    })("start", []);
    return { loop: loop, reached: reached, paths: paths, ends: ends };
  }

  /* Returns { rows, errors, info }. rows are ready for the database. */
  function check(text) {
    var errors = [], raw;
    try { raw = JSON.parse(text); } catch (err) { return { rows: [], errors: [SS.t("adm.sc.err.json", { msg: err.message })] }; }
    var list = Array.isArray(raw) ? raw : raw && Array.isArray(raw.scenarios) ? raw.scenarios : raw && typeof raw === "object" && raw.slug ? [raw] : null;
    if (!list) return { rows: [], errors: [SS.t("adm.sc.err.shape")] };
    if (!list.length) return { rows: [], errors: [SS.t("adm.sc.err.none")] };
    if (list.length > 30) return { rows: [], errors: [SS.t("adm.sc.err.tooMany")] };

    var seen = {}, rows = [], info = [], topicSlugs = Object.keys(data.topics || {});
    list.forEach(function (w, n) {
      if (!w || typeof w !== "object") { errors.push(SS.t("adm.sc.err.shape")); return; }
      var name = str(w.slug) || "#" + (n + 1), before = errors.length;
      function bad(key, vars) { errors.push(SS.t(key, Object.assign({ w: name }, vars || {}))); }
      function text(field, value, max, allowEmpty) { if (!okText(value, max, allowEmpty)) bad("adm.sc.err.text", { field: field, max: max }); }
      function bi(field, value, max) { var o = value && typeof value === "object" ? value : {}; text(field + ".en", o.en, max); text(field + ".az", o.az, max); }
      function terms(where, list) {
        if (list === undefined) return;
        if (!Array.isArray(list) || list.length > 12) { bad("adm.sc.err.terms", { where: where, term: String(list) }); return; }
        list.forEach(function (t) { if (!okTerm(t)) bad("adm.sc.err.terms", { where: where, term: String(t) }); });
      }

      if (!SLUG.test(str(w.slug)) || str(w.slug).length > 60) bad("adm.sc.err.slug");
      else if (seen[w.slug]) bad("adm.sc.err.dupSlug");
      seen[w.slug] = true;
      text("title_en", w.title_en, 120); text("title_az", w.title_az, 120);
      text("summary_en", w.summary_en, 500, true); text("summary_az", w.summary_az, 500, true);
      if (w.icon !== undefined && (!str(w.icon) || str(w.icon).length > 8)) bad("adm.sc.err.icon");
      if (w.topic !== undefined && w.topic !== null && w.topic !== "" && !(data.topics && data.topics[w.topic]))
        bad("adm.sc.err.topic", { topic: String(w.topic), list: topicSlugs.join(", ") });
      if (w.sort_order !== undefined && !Number.isInteger(w.sort_order)) bad("adm.sc.err.number");
      ["published", "spot_the_fake"].forEach(function (f) { if (w[f] !== undefined && typeof w[f] !== "boolean") bad("adm.sc.err.bool", { field: f }); });
      terms("terms", w.terms);

      var nodes = w.nodes, keys = nodes && typeof nodes === "object" && !Array.isArray(nodes) ? Object.keys(nodes) : [];
      if (!keys.length || keys.length < 2 || keys.length > 30 || !nodes.start) { bad("adm.sc.err.nodes"); return; }
      keys.forEach(function (k) {
        var nd = nodes[k];
        if (!NODE.test(k)) bad("adm.sc.err.nodeName", { node: k });
        if (!nd || typeof nd !== "object") { bad("adm.sc.err.choices", { node: k }); return; }
        terms(k, nd.terms);
        if (nd.ending !== undefined) {
          if (k === "start") { bad("adm.sc.err.startEnding"); return; }
          if (ENDS.indexOf(nd.ending) === -1 || nd.choices !== undefined) bad("adm.sc.err.ending", { node: k });
          if (nd.title !== undefined) bi(k + ".title", nd.title, 120);
          bi(k + ".text", nd.text, 1500); bi(k + ".lesson", nd.lesson, 800);
          return;
        }
        bi(k + ".text", nd.text, 1500);
        if (!Array.isArray(nd.choices) || nd.choices.length < 2 || nd.choices.length > 4) { bad("adm.sc.err.choices", { node: k }); return; }
        nd.choices.forEach(function (c, j) {
          var at = k + ".choices[" + (j + 1) + "]";
          c = c || {};
          bi(at + ".label", c.label, 200); bi(at + ".consequence", c.consequence, 1000); bi(at + ".explain", c.explain, 1000);
          if (!nodes[c.next] || typeof c.next !== "string") bad("adm.sc.err.next", { node: k, i: j + 1, next: String(c.next) });
          else if (c.next === k) bad("adm.sc.err.self", { node: k, i: j + 1 });
        });
      });
      if (errors.length > before) return;

      /* The story as a whole: no loops, nothing unreachable, a good ending exists. */
      var g = walk(nodes);
      if (g.loop) { bad("adm.sc.err.loop", { node: g.loop }); return; }
      keys.forEach(function (k) { if (!g.reached[k]) bad("adm.sc.err.unreachable", { node: k }); });
      if (!g.ends.good) bad("adm.sc.err.noGood");
      if (errors.length > before) return;
      if (JSON.stringify(nodes).length > 180000) { bad("adm.sc.err.size"); return; }

      /* Only the known keys go to the database, trimmed. */
      var clean = {};
      keys.forEach(function (k) {
        var nd = nodes[k], o = {};
        if (nd.ending) {
          o.ending = nd.ending;
          if (nd.title) o.title = bi2(nd.title);
          o.text = bi2(nd.text); o.lesson = bi2(nd.lesson);
        } else {
          o.text = bi2(nd.text);
          o.choices = nd.choices.map(function (c) { return { label: bi2(c.label), consequence: bi2(c.consequence), explain: bi2(c.explain), next: c.next }; });
        }
        if (Array.isArray(nd.terms) && nd.terms.length) o.terms = nd.terms.map(String);
        clean[k] = o;
      });
      var existing = data.list.filter(function (x) { return x.slug === w.slug; })[0];
      rows.push({
        slug: w.slug, title_en: str(w.title_en), title_az: str(w.title_az),
        summary_en: str(w.summary_en), summary_az: str(w.summary_az),
        icon: str(w.icon) || "🧭",
        topic_id: w.topic ? data.topics[w.topic].id : null,
        nodes: clean,
        terms: Array.isArray(w.terms) ? w.terms.map(String) : [],
        spot_the_fake: w.spot_the_fake === true,
        sort_order: Number.isInteger(w.sort_order) ? w.sort_order : 0,
        /* Not in the file: new ones are published, existing ones keep their status. */
        published: typeof w.published === "boolean" ? w.published : existing ? existing.published : true
      });
      info.push((str(w.icon) || "🧭") + " " + w.slug + " · " + str(w.title_en) + " · " +
        SS.t("adm.sc.line", { steps: keys.length, paths: g.paths, good: g.ends.good, ok: g.ends.ok, bad: g.ends.bad }));
    });
    return { rows: errors.length ? [] : rows, errors: errors, info: info };
  }

  /* ------------------------------------------------------------ import */
  function report(kind, title, items) {
    $("sc-report").innerHTML = '<div class="notice ' + kind + '"><span aria-hidden="true">' + (kind === "ok" ? "✅" : kind === "bad" ? "⚠️" : "ℹ️") +
      '</span><span class="grow"><b>' + e(title) + "</b>" +
      (items && items.length ? '<ul class="small" style="margin:6px 0 0;padding-left:18px">' + items.slice(0, 40).map(function (x) { return "<li>" + e(x) + "</li>"; }).join("") +
        (items.length > 40 ? "<li>…</li>" : "") + "</ul>" : "") + "</span></div>";
  }
  function runCheck() {
    pending = null; $("sc-import").disabled = true;
    var text = $("sc-text").value.trim();
    if (!text) { $("sc-report").innerHTML = ""; return; }
    var res = check(text);
    if (res.errors.length) { report("bad", SS.t("adm.sc.problems", { n: res.errors.length }), res.errors); return; }
    var have = data.list.map(function (x) { return x.slug; });
    var updated = res.rows.filter(function (r) { return have.indexOf(r.slug) !== -1; }).length;
    report("info", SS.t("adm.sc.ready", { n: res.rows.length, added: res.rows.length - updated, updated: updated }), res.info);
    pending = res.rows;
    $("sc-import").disabled = false;
  }
  async function runImport() {
    if (!pending) return;
    var rows = pending;
    $("sc-import").disabled = true; $("sc-check").disabled = true;
    try {
      /* One request: all rows are saved together, or none are. */
      var res = await sb.from("scenarios").upsert(rows, { onConflict: "slug" }).select("slug");
      if (res.error) throw res.error;
      pending = null;
      report("ok", SS.t("adm.sc.done", { n: rows.length }));
      SS.toast(SS.t("adm.sc.done", { n: rows.length }), "ok");
      await load();
    } catch (err) {
      console.error(err);
      report("bad", SS.t("adm.sc.saveFail", { msg: err.message || String(err) }));
      $("sc-import").disabled = false;
    } finally { $("sc-check").disabled = false; }
  }

  /* ------------------------------------------------------------ list */
  function alertBox(msg) {
    $("sc-adm-alert").innerHTML = '<div class="notice bad" style="margin-bottom:14px"><span aria-hidden="true">⚠️</span><span class="grow">' + e(msg) + "</span></div>";
  }
  async function load() {
    if (!data.topics) {
      var t = await sb.from("topics").select("id, slug, name_en, name_az").order("sort_order", { ascending: true });
      if (t.error) { alertBox(SS.t("adm.sc.err.topics", { msg: t.error.message })); }
      else { data.topics = {}; (t.data || []).forEach(function (x) { data.topics[x.slug] = x; }); }
    }
    var res = await sb.from("scenarios").select("id, slug, title_en, title_az, icon, topic_id, nodes, sort_order, published")
      .order("sort_order", { ascending: true }).order("id", { ascending: true });
    if (res.error) { alertBox(SS.t("adm.sc.loadFail", { msg: res.error.message })); return; }
    if (data.topics) $("sc-adm-alert").innerHTML = "";
    data.list = (res.data || []).map(function (s) {
      var ends = { good: 0, ok: 0, bad: 0 };
      Object.keys(s.nodes || {}).forEach(function (k) { var x = s.nodes[k] && s.nodes[k].ending; if (ends[x] !== undefined) ends[x]++; });
      return { id: s.id, slug: s.slug, title_en: s.title_en, title_az: s.title_az, icon: s.icon, topic_id: s.topic_id, published: s.published, ends: ends };
    });
    data.loaded = true;
    renderList();
  }
  function topicName(id) {
    var t = data.topics && Object.keys(data.topics).map(function (k) { return data.topics[k]; }).filter(function (x) { return x.id === id; })[0];
    return t ? SS.L(t, "name") : "—";
  }
  function renderList() {
    $("rows-scen").innerHTML = data.list.length ? data.list.map(function (s) {
      return "<tr><td><strong>" + e((s.icon || "🧭") + " " + s.title_en) + '</strong><div class="small dim">' + e(s.title_az) + ' · <span class="mono">' + e(s.slug) + "</span></div></td>" +
        "<td>" + e(topicName(s.topic_id)) + "</td>" +
        '<td class="small">' + e("🟢 " + s.ends.good + "  🟡 " + s.ends.ok + "  🔴 " + s.ends.bad) + "</td>" +
        '<td><span class="badge ' + (s.published ? "mint" : "plain") + '">' + e(SS.t(s.published ? "adm.sc.published" : "adm.sc.draft")) + "</span></td>" +
        '<td class="actions"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap">' +
          '<a class="btn ghost sm" href="scenarios.html#' + encodeURIComponent(s.slug) + '">' + e(SS.t("adm.sc.view")) + "</a>" +
          '<button class="btn ghost sm" type="button" data-sc-pub="' + s.id + '">' + e(SS.t(s.published ? "adm.sc.unpublish" : "adm.sc.publish")) + "</button>" +
          '<button class="btn sm danger" type="button" data-sc-del="' + s.id + '">' + e(SS.t("adm.sc.delete")) + "</button>" +
        "</div></td></tr>";
    }).join("") : '<tr><td colspan="5" class="dim small">' + e(SS.t("adm.sc.empty")) + "</td></tr>";
  }
  function byId(id) { return data.list.filter(function (s) { return String(s.id) === String(id); })[0]; }

  async function togglePublish(id, btn) {
    var s = byId(id); if (!s) return;
    btn.disabled = true;
    var res = await sb.from("scenarios").update({ published: !s.published }).eq("id", s.id).select("id");
    if (res.error || !res.data || !res.data.length) { console.error(res.error); SS.toast(SS.t("adm.sc.saveFail", { msg: res.error ? res.error.message : "0 rows" }), "bad"); btn.disabled = false; return; }
    SS.toast(SS.t(s.published ? "adm.sc.unpublishedToast" : "adm.sc.publishedToast"), "ok");
    await load();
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
  async function remove(id, btn) {
    var s = byId(id); if (!s) return;
    var sure = await ask(SS.t("adm.sc.confirmDel", { name: s.title_en }), SS.t("adm.sc.confirmDelSub"));
    if (!sure) { btn.focus(); return; }
    var res = await sb.from("scenarios").delete().eq("id", s.id).select("id");
    if (res.error || !res.data || !res.data.length) { console.error(res.error); SS.toast(SS.t("adm.sc.saveFail", { msg: res.error ? res.error.message : "0 rows" }), "bad"); return; }
    SS.toast(SS.t("adm.sc.deletedToast"), "ok");
    await load();
  }

  /* ------------------------------------------------------------ events */
  $("sc-check").addEventListener("click", runCheck);
  $("sc-import").addEventListener("click", runImport);
  $("sc-text").addEventListener("input", function () { pending = null; $("sc-import").disabled = true; });
  $("sc-file-btn").addEventListener("click", function () { $("sc-file").click(); });
  $("sc-file").addEventListener("change", function () {
    var f = $("sc-file").files[0]; if (!f) return;
    var reader = new FileReader();
    reader.onload = function () { $("sc-text").value = String(reader.result); $("sc-file-name").textContent = f.name; runCheck(); };
    reader.readAsText(f, "utf-8");
    $("sc-file").value = "";
  });
  $("sc-sample").addEventListener("click", async function () {
    try {
      var r = await fetch("data/samples/scenarios.json", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      $("sc-text").value = await r.text();
      $("sc-file-name").textContent = "scenarios.json";
      runCheck();
    } catch (err) { console.error(err); SS.toast(SS.t("adm.sc.sampleFail"), "bad"); }
  });
  $("tab-scenarios").addEventListener("click", function (ev) {
    var p = ev.target.closest("[data-sc-pub]"), d = ev.target.closest("[data-sc-del]");
    if (p) togglePublish(p.getAttribute("data-sc-pub"), p);
    if (d) remove(d.getAttribute("data-sc-del"), d);
  });

  /* The other admin scripts switch their own tabs; this one shows or hides
     the Scenarios tab and loads it the first time it is opened. */
  $("adm-tabs").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-tab]"); if (!b) return;
    var on = b.getAttribute("data-tab") === "scenarios";
    $("tab-scenarios").hidden = !on;
    if (on && !data.loaded && SS.auth.isAdmin()) load();
  });
  document.addEventListener("langchange", function () {
    if (data.loaded) renderList();
    /* Re-word a check result that is still on screen (not a finished import). */
    if ((pending || $("sc-report").querySelector(".notice.bad")) && !$("sc-check").disabled) runCheck();
  });
})();
