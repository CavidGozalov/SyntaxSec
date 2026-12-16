/* SyntaxSec — admin.html "Walkthroughs" tab (Task 8).
   Import protocol walkthroughs as JSON (same format as
   data/samples/protocol-walkthroughs.json), publish / unpublish, delete.
   Every walkthrough is checked here BEFORE saving, with a clear message per
   problem. The database checks again: Row Level Security lets writes through
   only when is_admin() is true, and the table's CHECK rules reject bad shapes.
   Loaded after js/admin.js and js/admin-items.js. */
(function () {
  "use strict";
  var SS = window.SS, sb = window._supabase, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "adm.tabWalk": "Walkthroughs",
      "adm.wt.p": "Protocol walkthroughs shown on the Protocols page. Import them as JSON; a walkthrough with the same slug is updated.",
      "adm.wt.importH": "Import walkthroughs (JSON)",
      "adm.wt.choose": "Choose a .json file", "adm.wt.loadSample": "Load the 4 starter walkthroughs",
      "adm.wt.ph": "{ \"walkthroughs\": [ … ] }",
      "adm.wt.check": "Check", "adm.wt.import": "Import",
      "adm.wt.colWalk": "Walkthrough", "adm.wt.colTrack": "Roadmap track", "adm.wt.colSteps": "Steps", "adm.wt.colStatus": "Status",
      "adm.wt.published": "Published", "adm.wt.draft": "Draft",
      "adm.wt.publish": "Publish", "adm.wt.unpublish": "Unpublish", "adm.wt.view": "View", "adm.wt.delete": "Delete",
      "adm.wt.noTrack": "—", "adm.wt.empty": "No walkthroughs yet. Load the starter file above and import it.",
      "adm.wt.loadFail": "Could not load the walkthroughs: {msg}. Has sql/T8_protocol_walkthroughs.sql been run?",
      "adm.wt.ready": "Ready to import {n} walkthrough(s): {added} new, {updated} updated.",
      "adm.wt.problems": "Fix these {n} problem(s) first. Nothing has been saved.",
      "adm.wt.done": "Imported {n} walkthrough(s).",
      "adm.wt.saveFail": "Saving failed: {msg}. Nothing was changed.",
      "adm.wt.publishedToast": "Published. Players can see it now.", "adm.wt.unpublishedToast": "Unpublished. Only admins can see it now.",
      "adm.wt.deletedToast": "Walkthrough deleted.",
      "adm.wt.confirmDel": "Delete the walkthrough “{name}”?",
      "adm.wt.confirmDelSub": "Everyone's “completed” mark for it is deleted too. You can import it again later, but the marks don't come back. Tip: Unpublish hides it without deleting anything.",
      "adm.wt.sampleFail": "Could not load the starter file.",
      "adm.wt.err.json": "This is not valid JSON: {msg}",
      "adm.wt.err.shape": "Expected { \"walkthroughs\": [ … ] }, a list of walkthroughs, or one walkthrough.",
      "adm.wt.err.none": "There are no walkthroughs in this JSON.",
      "adm.wt.err.tooMany": "Import at most 50 walkthroughs at a time.",
      "adm.wt.err.slug": "{w}: the slug must use lowercase letters, numbers and single dashes (up to 60 characters).",
      "adm.wt.err.dupSlug": "{w}: this slug appears more than once in the file.",
      "adm.wt.err.text": "{w}: “{field}” is missing or longer than {max} characters.",
      "adm.wt.err.track": "{w}: track must be one of {list}, or left out.",
      "adm.wt.err.icon": "{w}: icon must be one short emoji.",
      "adm.wt.err.number": "{w}: sort_order must be a whole number.",
      "adm.wt.err.bool": "{w}: “{field}” must be true or false.",
      "adm.wt.err.lanes": "{w}: lanes must be a list of 2 to 4 lanes.",
      "adm.wt.err.laneId": "{w}: lane {i} needs a unique id of lowercase letters, numbers, - or _ (up to 20).",
      "adm.wt.err.steps": "{w}: steps must be a list of 1 to 40 steps.",
      "adm.wt.err.route": "{w}: step {i} needs \"at\" (a lane id or \"*\") or \"from\" and \"to\" (two different lane ids). Unknown or missing lane: “{lane}”.",
      "adm.wt.err.fields": "{w}: step {i}: fields must be a list of at most 12.",
      "adm.wt.err.terms": "{w}: step {i}: “{term}” is not a valid glossary slug.",
      "adm.wt.err.size": "{w}: this walkthrough is too big (keep it under about 180 KB)."
    },
    az: {
      "adm.tabWalk": "İzahlar",
      "adm.wt.p": "Protokollar səhifəsində göstərilən protokol izahları. Onları JSON kimi idxal et; eyni slug-lı izah yenilənir.",
      "adm.wt.importH": "İzahları idxal et (JSON)",
      "adm.wt.choose": ".json faylı seç", "adm.wt.loadSample": "4 başlanğıc izahı yüklə",
      "adm.wt.ph": "{ \"walkthroughs\": [ … ] }",
      "adm.wt.check": "Yoxla", "adm.wt.import": "İdxal et",
      "adm.wt.colWalk": "İzah", "adm.wt.colTrack": "Yol xəritəsi treki", "adm.wt.colSteps": "Addımlar", "adm.wt.colStatus": "Status",
      "adm.wt.published": "Dərc olunub", "adm.wt.draft": "Qaralama",
      "adm.wt.publish": "Dərc et", "adm.wt.unpublish": "Dərcdən çıxar", "adm.wt.view": "Bax", "adm.wt.delete": "Sil",
      "adm.wt.noTrack": "—", "adm.wt.empty": "Hələ izah yoxdur. Yuxarıdan başlanğıc faylı yüklə və idxal et.",
      "adm.wt.loadFail": "İzahları yükləmək mümkün olmadı: {msg}. sql/T8_protocol_walkthroughs.sql işə salınıbmı?",
      "adm.wt.ready": "{n} izah idxala hazırdır: {added} yeni, {updated} yenilənəcək.",
      "adm.wt.problems": "Əvvəlcə bu {n} problemi düzəlt. Heç nə saxlanılmayıb.",
      "adm.wt.done": "{n} izah idxal edildi.",
      "adm.wt.saveFail": "Saxlamaq alınmadı: {msg}. Heç nə dəyişmədi.",
      "adm.wt.publishedToast": "Dərc olundu. Oyunçular indi onu görür.", "adm.wt.unpublishedToast": "Dərcdən çıxarıldı. İndi yalnız adminlər görür.",
      "adm.wt.deletedToast": "İzah silindi.",
      "adm.wt.confirmDel": "“{name}” izahı silinsin?",
      "adm.wt.confirmDelSub": "Hamının bu izah üçün “tamamlandı” işarəsi də silinəcək. Sonra yenidən idxal edə bilərsən, amma işarələr geri qayıtmır. İpucu: “Dərcdən çıxar” heç nə silmədən onu gizlədir.",
      "adm.wt.sampleFail": "Başlanğıc faylı yükləmək mümkün olmadı.",
      "adm.wt.err.json": "Bu, düzgün JSON deyil: {msg}",
      "adm.wt.err.shape": "{ \"walkthroughs\": [ … ] }, izahlar siyahısı və ya bir izah gözlənilirdi.",
      "adm.wt.err.none": "Bu JSON-da izah yoxdur.",
      "adm.wt.err.tooMany": "Bir dəfəyə ən çox 50 izah idxal et.",
      "adm.wt.err.slug": "{w}: slug kiçik hərflər, rəqəmlər və tək tirelərdən ibarət olmalıdır (60 simvola qədər).",
      "adm.wt.err.dupSlug": "{w}: bu slug faylda bir dəfədən çox var.",
      "adm.wt.err.text": "{w}: “{field}” yoxdur və ya {max} simvoldan uzundur.",
      "adm.wt.err.track": "{w}: track bunlardan biri olmalıdır: {list}, və ya ümumiyyətlə yazılmamalıdır.",
      "adm.wt.err.icon": "{w}: icon bir qısa emoji olmalıdır.",
      "adm.wt.err.number": "{w}: sort_order tam ədəd olmalıdır.",
      "adm.wt.err.bool": "{w}: “{field}” true və ya false olmalıdır.",
      "adm.wt.err.lanes": "{w}: lanes 2-dən 4-ə qədər sütunun siyahısı olmalıdır.",
      "adm.wt.err.laneId": "{w}: {i}-ci sütuna kiçik hərflər, rəqəmlər, - və ya _ işarəsindən ibarət unikal id lazımdır (20-yə qədər).",
      "adm.wt.err.steps": "{w}: steps 1-dən 40-a qədər addımın siyahısı olmalıdır.",
      "adm.wt.err.route": "{w}: {i}-ci addıma \"at\" (sütun id-si və ya \"*\") və ya \"from\" və \"to\" (iki fərqli sütun id-si) lazımdır. Naməlum və ya çatışmayan sütun: “{lane}”.",
      "adm.wt.err.fields": "{w}: {i}-ci addım: fields ən çox 12 elementli siyahı olmalıdır.",
      "adm.wt.err.terms": "{w}: {i}-ci addım: “{term}” düzgün lüğət slug-ı deyil.",
      "adm.wt.err.size": "{w}: bu izah çox böyükdür (təxminən 180 KB-dan az saxla)."
    }
  });

  var data = { list: [], loaded: false }, pending = null;
  var SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/, LANE = /^[a-z0-9_-]{1,20}$/;

  /* ------------------------------------------------------------ checking */
  function str(v) { return typeof v === "string" ? v.trim() : ""; }
  function okText(v, max, allowEmpty) { var s = str(v); return (allowEmpty || s.length > 0) && s.length <= max; }
  function biText(v) { return v && typeof v === "object" ? v : null; }

  /* Returns { rows, errors }. rows are ready for the database. */
  function check(text) {
    var errors = [], raw;
    try { raw = JSON.parse(text); } catch (err) { return { rows: [], errors: [SS.t("adm.wt.err.json", { msg: err.message })] }; }
    var list = Array.isArray(raw) ? raw : raw && Array.isArray(raw.walkthroughs) ? raw.walkthroughs : raw && typeof raw === "object" && raw.slug ? [raw] : null;
    if (!list) return { rows: [], errors: [SS.t("adm.wt.err.shape")] };
    if (!list.length) return { rows: [], errors: [SS.t("adm.wt.err.none")] };
    if (list.length > 50) return { rows: [], errors: [SS.t("adm.wt.err.tooMany")] };

    var seen = {}, rows = [], tracks = SS.TRACKS.map(function (t) { return t.id; });
    list.forEach(function (w, n) {
      if (!w || typeof w !== "object") { errors.push(SS.t("adm.wt.err.shape")); return; }
      var name = str(w.slug) || "#" + (n + 1), before = errors.length;
      function bad(key, vars) { errors.push(SS.t(key, Object.assign({ w: name }, vars || {}))); }
      function text(field, value, max, allowEmpty) { if (!okText(value, max, allowEmpty)) bad("adm.wt.err.text", { field: field, max: max }); }
      function bi(field, value, max) { var o = biText(value) || {}; text(field + ".en", o.en, max); text(field + ".az", o.az, max); }

      if (!SLUG.test(str(w.slug)) || str(w.slug).length > 60) bad("adm.wt.err.slug");
      else if (seen[w.slug]) bad("adm.wt.err.dupSlug");
      seen[w.slug] = true;
      text("title_en", w.title_en, 120); text("title_az", w.title_az, 120);
      text("summary_en", w.summary_en, 500, true); text("summary_az", w.summary_az, 500, true);
      if (w.icon !== undefined && (!str(w.icon) || str(w.icon).length > 8)) bad("adm.wt.err.icon");
      if (w.track !== undefined && w.track !== null && w.track !== "" && tracks.indexOf(w.track) === -1) bad("adm.wt.err.track", { list: tracks.join(", ") });
      if (w.sort_order !== undefined && !Number.isInteger(w.sort_order)) bad("adm.wt.err.number");
      if (w.published !== undefined && typeof w.published !== "boolean") bad("adm.wt.err.bool", { field: "published" });

      var laneIds = [], lanesOk = Array.isArray(w.lanes) && w.lanes.length >= 2 && w.lanes.length <= 4;
      if (!lanesOk) bad("adm.wt.err.lanes");
      else w.lanes.forEach(function (l, i) {
        var id = l && str(l.id);
        if (!LANE.test(id || "") || laneIds.indexOf(id) !== -1) bad("adm.wt.err.laneId", { i: i + 1 });
        laneIds.push(id);
        text("lanes[" + (i + 1) + "].en", l && l.en, 40); text("lanes[" + (i + 1) + "].az", l && l.az, 40);
      });

      if (!Array.isArray(w.steps) || w.steps.length < 1 || w.steps.length > 40) bad("adm.wt.err.steps");
      else w.steps.forEach(function (s, k) {
        var i = k + 1, at = "steps[" + i + "]";
        if (!s || typeof s !== "object") { bad("adm.wt.err.route", { i: i, lane: "?" }); return; }
        if (!lanesOk) { /* the lanes problem is already reported; don't repeat it per step */ }
        else if (s.at !== undefined) {
          if (s.at !== "*" && laneIds.indexOf(s.at) === -1) bad("adm.wt.err.route", { i: i, lane: String(s.at) });
        } else if (laneIds.indexOf(s.from) === -1 || laneIds.indexOf(s.to) === -1 || s.from === s.to) {
          bad("adm.wt.err.route", { i: i, lane: laneIds.indexOf(s.from) === -1 ? String(s.from) : String(s.to) });
        }
        if (typeof s.label === "string") text(at + ".label", s.label, 60); else bi(at + ".label", s.label, 60);
        if (s.title !== undefined) bi(at + ".title", s.title, 120);
        bi(at + ".text", s.text, 1200);
        if (s.secure !== undefined && typeof s.secure !== "boolean") bad("adm.wt.err.bool", { field: at + ".secure" });
        if (s.fields !== undefined) {
          if (!Array.isArray(s.fields) || s.fields.length > 12) bad("adm.wt.err.fields", { i: i });
          else s.fields.forEach(function (f, j) {
            var fa = at + ".fields[" + (j + 1) + "]";
            text(fa + ".name", f && f.name, 40); text(fa + ".value", f && f.value, 200);
            bi(fa + ".info", f && f.info, 800);
            if (f && f.term !== undefined && !(SLUG.test(String(f.term)) && String(f.term).length <= 80)) bad("adm.wt.err.terms", { i: i, term: String(f.term) });
          });
        }
        if (s.terms !== undefined) {
          if (!Array.isArray(s.terms) || s.terms.length > 8) bad("adm.wt.err.terms", { i: i, term: String(s.terms) });
          else s.terms.forEach(function (t) { if (!(SLUG.test(String(t)) && String(t).length <= 80)) bad("adm.wt.err.terms", { i: i, term: String(t) }); });
        }
      });

      if (errors.length > before) return;
      if (JSON.stringify(w.steps).length + JSON.stringify(w.lanes).length > 180000) { bad("adm.wt.err.size"); return; }

      /* Only the known keys go to the database, trimmed. */
      var existing = data.list.filter(function (x) { return x.slug === w.slug; })[0];
      rows.push({
        slug: w.slug, title_en: str(w.title_en), title_az: str(w.title_az),
        summary_en: str(w.summary_en), summary_az: str(w.summary_az),
        icon: str(w.icon) || "📡", track: w.track || null,
        lanes: w.lanes.map(function (l) { return { id: str(l.id), en: str(l.en), az: str(l.az) }; }),
        steps: w.steps.map(cleanStep),
        sort_order: Number.isInteger(w.sort_order) ? w.sort_order : 0,
        /* Not in the file: new ones are published, existing ones keep their status. */
        published: typeof w.published === "boolean" ? w.published : existing ? existing.published : true
      });
    });
    return { rows: errors.length ? [] : rows, errors: errors };
  }
  function bi2(o) { return { en: str(o.en), az: str(o.az) }; }
  function cleanStep(s) {
    var out = {};
    if (s.at !== undefined) out.at = s.at; else { out.from = s.from; out.to = s.to; }
    out.label = typeof s.label === "string" ? str(s.label) : bi2(s.label);
    if (s.title !== undefined) out.title = bi2(s.title);
    out.text = bi2(s.text);
    if (s.secure === true) out.secure = true;
    if (Array.isArray(s.terms) && s.terms.length) out.terms = s.terms.map(String);
    if (Array.isArray(s.fields) && s.fields.length) out.fields = s.fields.map(function (f) {
      var o = { name: str(f.name), value: str(f.value), info: bi2(f.info) };
      if (f.term) o.term = String(f.term);
      return o;
    });
    return out;
  }

  /* ------------------------------------------------------------ import */
  function report(kind, title, items) {
    $("wt-report").innerHTML = '<div class="notice ' + kind + '"><span aria-hidden="true">' + (kind === "ok" ? "✅" : kind === "bad" ? "⚠️" : "ℹ️") +
      '</span><span class="grow"><b>' + e(title) + "</b>" +
      (items && items.length ? '<ul class="small" style="margin:6px 0 0;padding-left:18px">' + items.slice(0, 40).map(function (x) { return "<li>" + e(x) + "</li>"; }).join("") +
        (items.length > 40 ? "<li>…</li>" : "") + "</ul>" : "") + "</span></div>";
  }
  function runCheck() {
    pending = null; $("wt-import").disabled = true;
    var text = $("wt-text").value.trim();
    if (!text) { $("wt-report").innerHTML = ""; return; }
    var res = check(text);
    if (res.errors.length) { report("bad", SS.t("adm.wt.problems", { n: res.errors.length }), res.errors); return; }
    var have = data.list.map(function (x) { return x.slug; });
    var updated = res.rows.filter(function (r) { return have.indexOf(r.slug) !== -1; }).length;
    report("info", SS.t("adm.wt.ready", { n: res.rows.length, added: res.rows.length - updated, updated: updated }),
      res.rows.map(function (r) { return r.icon + " " + r.slug + " · " + r.title_en + " · " + r.steps.length + " " + SS.t("adm.wt.colSteps").toLowerCase(); }));
    pending = res.rows;
    $("wt-import").disabled = false;
  }
  async function runImport() {
    if (!pending) return;
    var rows = pending;
    $("wt-import").disabled = true; $("wt-check").disabled = true;
    try {
      /* One request: all rows are saved together, or none are. */
      var res = await sb.from("walkthroughs").upsert(rows, { onConflict: "slug" }).select("slug");
      if (res.error) throw res.error;
      pending = null;
      report("ok", SS.t("adm.wt.done", { n: rows.length }));
      SS.toast(SS.t("adm.wt.done", { n: rows.length }), "ok");
      await load();
    } catch (err) {
      console.error(err);
      report("bad", SS.t("adm.wt.saveFail", { msg: err.message || String(err) }));
      $("wt-import").disabled = false;
    } finally { $("wt-check").disabled = false; }
  }

  /* ------------------------------------------------------------ list */
  async function load() {
    var res = await sb.from("walkthroughs").select("id, slug, title_en, title_az, icon, track, steps, sort_order, published")
      .order("sort_order", { ascending: true }).order("id", { ascending: true });
    if (res.error) {
      $("wt-adm-alert").innerHTML = '<div class="notice bad" style="margin-bottom:14px"><span aria-hidden="true">⚠️</span><span class="grow">' +
        e(SS.t("adm.wt.loadFail", { msg: res.error.message })) + "</span></div>";
      return;
    }
    $("wt-adm-alert").innerHTML = "";
    data.list = (res.data || []).map(function (w) { return Object.assign({}, w, { stepCount: Array.isArray(w.steps) ? w.steps.length : 0, steps: undefined }); });
    data.loaded = true;
    renderList();
  }
  function renderList() {
    $("rows-walk").innerHTML = data.list.length ? data.list.map(function (w) {
      return "<tr><td><strong>" + e((w.icon || "📡") + " " + w.title_en) + '</strong><div class="small dim">' + e(w.title_az) + ' · <span class="mono">' + e(w.slug) + "</span></div></td>" +
        "<td>" + e(w.track ? SS.t("track." + w.track) : SS.t("adm.wt.noTrack")) + "</td><td>" + e(String(w.stepCount)) + "</td>" +
        '<td><span class="badge ' + (w.published ? "mint" : "plain") + '">' + e(SS.t(w.published ? "adm.wt.published" : "adm.wt.draft")) + "</span></td>" +
        '<td class="actions"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap">' +
          '<a class="btn ghost sm" href="protocols.html#' + encodeURIComponent(w.slug) + '">' + e(SS.t("adm.wt.view")) + "</a>" +
          '<button class="btn ghost sm" type="button" data-wt-pub="' + w.id + '">' + e(SS.t(w.published ? "adm.wt.unpublish" : "adm.wt.publish")) + "</button>" +
          '<button class="btn sm danger" type="button" data-wt-del="' + w.id + '">' + e(SS.t("adm.wt.delete")) + "</button>" +
        "</div></td></tr>";
    }).join("") : '<tr><td colspan="5" class="dim small">' + e(SS.t("adm.wt.empty")) + "</td></tr>";
  }
  function byId(id) { return data.list.filter(function (w) { return String(w.id) === String(id); })[0]; }

  async function togglePublish(id, btn) {
    var w = byId(id); if (!w) return;
    btn.disabled = true;
    var res = await sb.from("walkthroughs").update({ published: !w.published }).eq("id", w.id).select("id");
    if (res.error || !res.data || !res.data.length) { console.error(res.error); SS.toast(SS.t("adm.wt.saveFail", { msg: res.error ? res.error.message : "0 rows" }), "bad"); btn.disabled = false; return; }
    SS.toast(SS.t(w.published ? "adm.wt.unpublishedToast" : "adm.wt.publishedToast"), "ok");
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
    var w = byId(id); if (!w) return;
    var sure = await ask(SS.t("adm.wt.confirmDel", { name: w.title_en }), SS.t("adm.wt.confirmDelSub"));
    if (!sure) { btn.focus(); return; }
    var res = await sb.from("walkthroughs").delete().eq("id", w.id).select("id");
    if (res.error || !res.data || !res.data.length) { console.error(res.error); SS.toast(SS.t("adm.wt.saveFail", { msg: res.error ? res.error.message : "0 rows" }), "bad"); return; }
    SS.toast(SS.t("adm.wt.deletedToast"), "ok");
    await load();
  }

  /* ------------------------------------------------------------ events */
  $("wt-check").addEventListener("click", runCheck);
  $("wt-import").addEventListener("click", runImport);
  $("wt-text").addEventListener("input", function () { pending = null; $("wt-import").disabled = true; });
  $("wt-file-btn").addEventListener("click", function () { $("wt-file").click(); });
  $("wt-file").addEventListener("change", function () {
    var f = $("wt-file").files[0]; if (!f) return;
    var reader = new FileReader();
    reader.onload = function () { $("wt-text").value = String(reader.result); $("wt-file-name").textContent = f.name; runCheck(); };
    reader.readAsText(f, "utf-8");
    $("wt-file").value = "";
  });
  $("wt-sample").addEventListener("click", async function () {
    try {
      var r = await fetch("data/samples/protocol-walkthroughs.json", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      $("wt-text").value = await r.text();
      $("wt-file-name").textContent = "protocol-walkthroughs.json";
      runCheck();
    } catch (err) { console.error(err); SS.toast(SS.t("adm.wt.sampleFail"), "bad"); }
  });
  $("tab-walkthroughs").addEventListener("click", function (ev) {
    var p = ev.target.closest("[data-wt-pub]"), d = ev.target.closest("[data-wt-del]");
    if (p) togglePublish(p.getAttribute("data-wt-pub"), p);
    if (d) remove(d.getAttribute("data-wt-del"), d);
  });

  /* admin.js and admin-items.js switch their own tabs; this one shows or hides
     the Walkthroughs tab and loads it the first time it is opened. */
  $("adm-tabs").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-tab]"); if (!b) return;
    var on = b.getAttribute("data-tab") === "walkthroughs";
    $("tab-walkthroughs").hidden = !on;
    if (on && !data.loaded && SS.auth.isAdmin()) load();
  });
  document.addEventListener("langchange", function () {
    if (data.loaded) renderList();
    /* Re-word a check result that is still on screen (not a finished import). */
    if ((pending || $("wt-report").querySelector(".notice.bad")) && !$("wt-check").disabled) runCheck();
  });
})();
