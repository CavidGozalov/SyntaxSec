/* SyntaxSec — admin.html "Cases" tab (Task 11, Log Detective).
   Import cases as JSON (same format as data/samples/cases.json),
   publish / unpublish, delete.

   JSON schema, one case:
   {
     "slug": "ssh-password-spray",             lowercase-with-dashes, up to 60
     "title_en": "…", "title_az": "…",         required, up to 120
     "brief_en": "…", "brief_az": "…",         optional, up to 1500 (the story)
     "icon": "🔐", "difficulty": "easy",        optional
     "log_name": "/var/log/auth.log",          optional, up to 80
     "log_text": "line 1\nline 2 …",           required, up to 100,000 characters
     "mitre_ids": ["T1110.003", "T1110"],      optional, up to 6 (shown as links once solved)
     "sort_order": 1, "published": true,       optional
     "questions": [                            1 to 10
       { "id": "ip", "type": "text", "prompt": {en,az}, "hint": {en,az}, "placeholder": "0.0.0.0",
         "answers": ["198.51.100.23"] },                         ← hashed HERE, in the browser
       { "id": "technique", "type": "choice", "prompt": {en,az},
         "options": [ { "id": "t1110-003", "label": {en,az} }, … ],   2 to 6 options
         "answer": { "salt": "…", "hashes": ["…"] } }            ← already hashed (sample file)
     ]
   }
   For a choice question the answer is the id of the right option.

   Answers never reach the database as text: like the Missions tab, this
   page makes a random salt and stores sha256(salt + normalized answer) in
   case_answers, which only admins can read. submit_case() hashes the
   player's answers the same way (public.case_normalize). Plain answers must
   be plain ASCII so both sides lowercase them identically.
   Loaded after the other admin scripts. */
(function () {
  "use strict";
  var SS = window.SS, sb = window._supabase, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "adm.tabCases": "Cases",
      "adm.cs.p": "Log Detective cases. Import them as JSON; a case with the same slug is updated.",
      "adm.cs.importH": "Import cases (JSON)",
      "adm.cs.answersNote": "Answers are never saved as text. Write them as \"answers\": [\"…\"] (for a choice question: the id of the right option) and your browser turns them into salted hashes before anything is sent, or reuse the \"answer\": {salt, hashes} from an earlier file.",
      "adm.cs.choose": "Choose a .json file", "adm.cs.loadSample": "Load the 3 starter cases",
      "adm.cs.ph": "{ \"cases\": [ … ] }",
      "adm.cs.check": "Check", "adm.cs.import": "Import", "adm.cs.saving": "Saving…",
      "adm.cs.colCase": "Case", "adm.cs.colQ": "Questions", "adm.cs.colAnswers": "Answers", "adm.cs.colStatus": "Status",
      "adm.cs.published": "Published", "adm.cs.draft": "Draft",
      "adm.cs.publish": "Publish", "adm.cs.unpublish": "Unpublish", "adm.cs.view": "View", "adm.cs.delete": "Delete",
      "adm.cs.qs": "{n} questions · {lines} log lines",
      "adm.cs.ansOk": "✓ all saved", "adm.cs.ansMissing": "⚠️ {n} missing: import the file again",
      "adm.cs.empty": "No cases yet. Load the starter file above and import it.",
      "adm.cs.loadFail": "Could not load the cases: {msg}. Has sql/T11_log_detective.sql been run?",
      "adm.cs.ready": "Ready to import {n} case(s): {added} new, {updated} updated.",
      "adm.cs.line": "{icon} {slug} · {title} · {diff} · {lines} log lines · {qs} questions · answers: {hashed} already hashed, {plain} typed (hashed when you import)",
      "adm.cs.problems": "Fix these {n} problem(s) first. Nothing has been saved.",
      "adm.cs.done": "Imported {n} case(s) and {a} hidden answer(s).",
      "adm.cs.saveFail": "Saving failed: {msg}. Nothing was changed.",
      "adm.cs.answerFail": "The cases were saved, but their answers were not: {msg}. New cases stay hidden as drafts until this works, so import the same file again.",
      "adm.cs.noCrypto": "This browser can't hash answers here (it needs a secure https:// page).",
      "adm.cs.publishedToast": "Published. Players can see it now.", "adm.cs.unpublishedToast": "Unpublished. Only admins can see it now.",
      "adm.cs.deletedToast": "Case deleted.",
      "adm.cs.confirmDel": "Delete the case “{name}”?",
      "adm.cs.confirmDelSub": "Its hidden answers and every player's results for it are deleted too, and that can't be undone. Tip: Unpublish hides it without deleting anything.",
      "adm.cs.sampleFail": "Could not load the starter file.",
      "adm.cs.err.json": "This is not valid JSON: {msg}",
      "adm.cs.err.shape": "Expected { \"cases\": [ … ] }, a list of cases, or one case.",
      "adm.cs.err.none": "There are no cases in this JSON.",
      "adm.cs.err.tooMany": "Import at most 30 cases at a time.",
      "adm.cs.err.slug": "{w}: the slug must use lowercase letters, numbers and single dashes (up to 60 characters).",
      "adm.cs.err.dupSlug": "{w}: this slug appears more than once in the file.",
      "adm.cs.err.text": "{w}: “{field}” is missing or longer than {max} characters.",
      "adm.cs.err.icon": "{w}: icon must be one short emoji.",
      "adm.cs.err.number": "{w}: sort_order must be a whole number.",
      "adm.cs.err.bool": "{w}: “published” must be true or false.",
      "adm.cs.err.diff": "{w}: difficulty must be \"easy\", \"medium\" or \"hard\".",
      "adm.cs.err.log": "{w}: log_text is missing or longer than 100,000 characters.",
      "adm.cs.err.mitre": "{w}: mitre_ids must be up to 6 IDs like \"T1110\", \"T1110.003\" or \"TA0006\".",
      "adm.cs.err.questions": "{w}: questions must be a list of 1 to 10 questions.",
      "adm.cs.err.qid": "{w}: question {i}: id must be 1–30 lowercase letters, numbers, - or _, and different from the others.",
      "adm.cs.err.qtype": "{w}: question {i}: type must be \"text\" or \"choice\".",
      "adm.cs.err.options": "{w}: question {i}: a choice question needs 2 to 6 options, each with a unique id and a label in both languages.",
      "adm.cs.err.placeholder": "{w}: question {i}: placeholder is up to 40 characters.",
      "adm.cs.err.answerBoth": "{w}: question {i}: give either \"answers\" or \"answer\", not both.",
      "adm.cs.err.answerNone": "{w}: question {i}: needs \"answers\": [\"…\"] (or a hashed \"answer\").",
      "adm.cs.err.answerPlain": "{w}: question {i}: answers must be 1 to 10 texts of plain English letters, digits and symbols (no accents), up to 200 characters each.",
      "adm.cs.err.answerOption": "{w}: question {i}: the answer “{a}” is not the id of one of its options.",
      "adm.cs.err.answerHash": "{w}: question {i}: \"answer\" needs a salt (8–64 characters) and 1 to 10 hashes (64 hex characters each)."
    },
    az: {
      "adm.tabCases": "İşlər",
      "adm.cs.p": "Jurnal detektivi işləri. Onları JSON kimi idxal edin; eyni slug-lı iş yenilənir.",
      "adm.cs.importH": "İşləri idxal et (JSON)",
      "adm.cs.answersNote": "Cavablar heç vaxt mətn kimi saxlanılmır. Onları \"answers\": [\"…\"] kimi yazın (seçim sualı üçün: düzgün variantın id-si): brauzeriniz nəsə göndərilməzdən əvvəl onları duzlu heşlərə çevirir. Və ya əvvəlki fayldakı \"answer\": {salt, hashes} hissəsini təkrar istifadə edin.",
      "adm.cs.choose": ".json faylı seç", "adm.cs.loadSample": "3 başlanğıc işi yüklə",
      "adm.cs.ph": "{ \"cases\": [ … ] }",
      "adm.cs.check": "Yoxla", "adm.cs.import": "İdxal et", "adm.cs.saving": "Saxlanılır…",
      "adm.cs.colCase": "İş", "adm.cs.colQ": "Suallar", "adm.cs.colAnswers": "Cavablar", "adm.cs.colStatus": "Status",
      "adm.cs.published": "Dərc olunub", "adm.cs.draft": "Qaralama",
      "adm.cs.publish": "Dərc et", "adm.cs.unpublish": "Dərcdən çıxar", "adm.cs.view": "Bax", "adm.cs.delete": "Sil",
      "adm.cs.qs": "{n} sual · {lines} jurnal sətri",
      "adm.cs.ansOk": "✓ hamısı saxlanılıb", "adm.cs.ansMissing": "⚠️ {n} çatışmır: faylı yenidən idxal edin",
      "adm.cs.empty": "Hələ iş yoxdur. Yuxarıdan başlanğıc faylı yükləyin və idxal edin.",
      "adm.cs.loadFail": "İşləri yükləmək mümkün olmadı: {msg}. sql/T11_log_detective.sql işə salınıbmı?",
      "adm.cs.ready": "{n} iş idxala hazırdır: {added} yeni, {updated} yenilənəcək.",
      "adm.cs.line": "{icon} {slug} · {title} · {diff} · {lines} jurnal sətri · {qs} sual · cavablar: {hashed} artıq heşlənib, {plain} yazılıb (idxal zamanı heşlənəcək)",
      "adm.cs.problems": "Əvvəlcə bu {n} problemi düzəldin. Heç nə saxlanılmayıb.",
      "adm.cs.done": "{n} iş və {a} gizli cavab idxal edildi.",
      "adm.cs.saveFail": "Saxlamaq alınmadı: {msg}. Heç nə dəyişmədi.",
      "adm.cs.answerFail": "İşlər saxlanıldı, amma cavabları saxlanılmadı: {msg}. Yeni işlər bu alınana qədər qaralama kimi gizli qalır, ona görə eyni faylı yenidən idxal edin.",
      "adm.cs.noCrypto": "Bu brauzer burada cavabları heşləyə bilmir (təhlükəsiz https:// səhifəsi lazımdır).",
      "adm.cs.publishedToast": "Dərc olundu. Oyunçular indi onu görür.", "adm.cs.unpublishedToast": "Dərcdən çıxarıldı. İndi yalnız adminlər görür.",
      "adm.cs.deletedToast": "İş silindi.",
      "adm.cs.confirmDel": "“{name}” işi silinsin?",
      "adm.cs.confirmDelSub": "Onun gizli cavabları və bütün oyunçuların bu iş üzrə nəticələri də silinəcək və bu geri qaytarılmır. İpucu: “Dərcdən çıxar” heç nə silmədən onu gizlədir.",
      "adm.cs.sampleFail": "Başlanğıc faylı yükləmək mümkün olmadı.",
      "adm.cs.err.json": "Bu, düzgün JSON deyil: {msg}",
      "adm.cs.err.shape": "{ \"cases\": [ … ] }, işlər siyahısı və ya bir iş gözlənilirdi.",
      "adm.cs.err.none": "Bu JSON-da iş yoxdur.",
      "adm.cs.err.tooMany": "Bir dəfəyə ən çox 30 iş idxal edin.",
      "adm.cs.err.slug": "{w}: slug kiçik hərflər, rəqəmlər və tək tirelərdən ibarət olmalıdır (60 simvola qədər).",
      "adm.cs.err.dupSlug": "{w}: bu slug faylda bir dəfədən çox var.",
      "adm.cs.err.text": "{w}: “{field}” yoxdur və ya {max} simvoldan uzundur.",
      "adm.cs.err.icon": "{w}: icon bir qısa emoji olmalıdır.",
      "adm.cs.err.number": "{w}: sort_order tam ədəd olmalıdır.",
      "adm.cs.err.bool": "{w}: “published” true və ya false olmalıdır.",
      "adm.cs.err.diff": "{w}: difficulty \"easy\", \"medium\" və ya \"hard\" olmalıdır.",
      "adm.cs.err.log": "{w}: log_text yoxdur və ya 100 000 simvoldan uzundur.",
      "adm.cs.err.mitre": "{w}: mitre_ids \"T1110\", \"T1110.003\" və ya \"TA0006\" kimi ən çox 6 ID olmalıdır.",
      "adm.cs.err.questions": "{w}: questions 1-dən 10-a qədər sualdan ibarət siyahı olmalıdır.",
      "adm.cs.err.qid": "{w}: sual {i}: id 1–30 kiçik hərf, rəqəm, - və ya _ olmalı və digərlərindən fərqlənməlidir.",
      "adm.cs.err.qtype": "{w}: sual {i}: type \"text\" və ya \"choice\" olmalıdır.",
      "adm.cs.err.options": "{w}: sual {i}: seçim sualına 2-dən 6-ya qədər variant lazımdır, hər birinin unikal id-si və hər iki dildə mətni olmalıdır.",
      "adm.cs.err.placeholder": "{w}: sual {i}: placeholder 40 simvola qədərdir.",
      "adm.cs.err.answerBoth": "{w}: sual {i}: ya \"answers\", ya da \"answer\" verin, ikisini birlikdə yox.",
      "adm.cs.err.answerNone": "{w}: sual {i}: \"answers\": [\"…\"] (və ya heşlənmiş \"answer\") lazımdır.",
      "adm.cs.err.answerPlain": "{w}: sual {i}: cavablar sadə ingilis hərfləri, rəqəmlər və simvollardan (diakritik işarəsiz) ibarət 1-dən 10-a qədər mətn olmalıdır, hər biri 200 simvola qədər.",
      "adm.cs.err.answerOption": "{w}: sual {i}: “{a}” cavabı onun variantlarından birinin id-si deyil.",
      "adm.cs.err.answerHash": "{w}: sual {i}: \"answer\" üçün salt (8–64 simvol) və 1-dən 10-a qədər heş (hər biri 64 hex simvol) lazımdır."
    }
  });

  var data = { list: [], loaded: false }, pending = null, busy = false;
  var SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/, QID = /^[a-z0-9_-]{1,30}$/, HASH = /^[0-9a-f]{64}$/, MITRE = /^TA?\d{4}(\.\d{3})?$/, DIFFS = ["easy", "medium", "hard"];

  function str(v) { return typeof v === "string" ? v.trim() : ""; }
  function okText(v, max, allowEmpty) { var s = str(v); return (allowEmpty || s.length > 0) && s.length <= max; }
  function bi2(o) { return { en: str(o && o.en), az: str(o && o.az) }; }
  /* Same as public.case_normalize(): trim, squeeze spaces, lowercase. */
  function normalize(s) { return String(s).replace(/^\s+|\s+$/g, "").replace(/\s+/g, " ").toLowerCase(); }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  async function sha256(text) { return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))); }
  function newSalt() { var a = new Uint8Array(8); crypto.getRandomValues(a); return hex(a.buffer); }
  function lineCount(t) { return String(t || "").replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n").length; }

  /* ------------------------------------------------------------ checking */
  /* Returns { rows, errors, info }. rows = [{ row, isNew, answers: [{ question_id, plain | salt+hashes }] }]. */
  function check(text) {
    var errors = [], raw;
    try { raw = JSON.parse(text); } catch (err) { return { rows: [], errors: [SS.t("adm.cs.err.json", { msg: err.message })] }; }
    var list = Array.isArray(raw) ? raw : raw && Array.isArray(raw.cases) ? raw.cases : raw && typeof raw === "object" && raw.slug ? [raw] : null;
    if (!list) return { rows: [], errors: [SS.t("adm.cs.err.shape")] };
    if (!list.length) return { rows: [], errors: [SS.t("adm.cs.err.none")] };
    if (list.length > 30) return { rows: [], errors: [SS.t("adm.cs.err.tooMany")] };

    var seen = {}, rows = [], info = [];
    list.forEach(function (c, n) {
      if (!c || typeof c !== "object") { errors.push(SS.t("adm.cs.err.shape")); return; }
      var name = str(c.slug) || "#" + (n + 1), before = errors.length;
      function bad(key, vars) { errors.push(SS.t(key, Object.assign({ w: name }, vars || {}))); }
      function text(field, value, max, allowEmpty) { if (!okText(value, max, allowEmpty)) bad("adm.cs.err.text", { field: field, max: max }); }
      function bi(field, value, max) { var o = value && typeof value === "object" ? value : {}; text(field + ".en", o.en, max); text(field + ".az", o.az, max); }

      if (!SLUG.test(str(c.slug)) || str(c.slug).length > 60) bad("adm.cs.err.slug");
      else if (seen[c.slug]) bad("adm.cs.err.dupSlug");
      seen[c.slug] = true;
      text("title_en", c.title_en, 120); text("title_az", c.title_az, 120);
      text("brief_en", c.brief_en, 1500, true); text("brief_az", c.brief_az, 1500, true);
      if (c.icon !== undefined && (!str(c.icon) || str(c.icon).length > 8)) bad("adm.cs.err.icon");
      if (c.difficulty !== undefined && DIFFS.indexOf(c.difficulty) === -1) bad("adm.cs.err.diff");
      if (c.sort_order !== undefined && !Number.isInteger(c.sort_order)) bad("adm.cs.err.number");
      if (c.published !== undefined && typeof c.published !== "boolean") bad("adm.cs.err.bool");
      if (c.log_name !== undefined) text("log_name", c.log_name, 80);
      if (typeof c.log_text !== "string" || !c.log_text.trim() || c.log_text.length > 100000) bad("adm.cs.err.log");
      if (c.mitre_ids !== undefined && (!Array.isArray(c.mitre_ids) || c.mitre_ids.length > 6 || c.mitre_ids.some(function (m) { return !MITRE.test(String(m)); }))) bad("adm.cs.err.mitre");

      var qs = c.questions, answers = [], hashed = 0, plain = 0, ids = {};
      if (!Array.isArray(qs) || !qs.length || qs.length > 10) { bad("adm.cs.err.questions"); return; }
      var clean = qs.map(function (q, idx) {
        var i = idx + 1;
        q = q && typeof q === "object" ? q : {};
        if (!QID.test(String(q.id)) || ids[q.id]) bad("adm.cs.err.qid", { i: i });
        ids[q.id] = true;
        if (q.type !== "text" && q.type !== "choice") { bad("adm.cs.err.qtype", { i: i }); return null; }
        bi("question " + i + " prompt", q.prompt, 300);
        if (q.hint !== undefined) bi("question " + i + " hint", q.hint, 500);
        var o = { id: String(q.id), type: q.type, prompt: bi2(q.prompt) };
        if (q.hint !== undefined) o.hint = bi2(q.hint);
        var optIds = [];
        if (q.type === "choice") {
          var opts = q.options, okOpts = Array.isArray(opts) && opts.length >= 2 && opts.length <= 6;
          if (okOpts) opts.forEach(function (op) {
            if (!op || !QID.test(String(op.id)) || optIds.indexOf(op.id) !== -1 || !okText(op.label && op.label.en, 200) || !okText(op.label && op.label.az, 200)) okOpts = false;
            if (op) optIds.push(op.id);
          });
          if (!okOpts) { bad("adm.cs.err.options", { i: i }); return o; }
          o.options = opts.map(function (op) { return { id: String(op.id), label: bi2(op.label) }; });
        } else {
          if (q.placeholder !== undefined && (typeof q.placeholder !== "string" || q.placeholder.length > 40)) bad("adm.cs.err.placeholder", { i: i });
          if (typeof q.placeholder === "string" && q.placeholder) o.placeholder = q.placeholder;
        }

        /* The answer goes to case_answers, never into questions. */
        if (q.answers !== undefined && q.answer !== undefined) { bad("adm.cs.err.answerBoth", { i: i }); return o; }
        if (q.answers !== undefined) {
          var list2 = Array.isArray(q.answers) ? q.answers.map(function (a) { return typeof a === "string" ? normalize(a) : ""; }) : [];
          if (!list2.length || list2.length > 10 || list2.some(function (a) { return !a || a.length > 200 || !/^[\x20-\x7e]+$/.test(a); })) { bad("adm.cs.err.answerPlain", { i: i }); return o; }
          if (q.type === "choice") {
            var wrong = list2.filter(function (a) { return optIds.map(normalize).indexOf(a) === -1; })[0];
            if (wrong !== undefined) { bad("adm.cs.err.answerOption", { i: i, a: wrong }); return o; }
          }
          answers.push({ question_id: o.id, plain: list2.filter(function (a, k) { return list2.indexOf(a) === k; }) });
          plain++;
        } else if (q.answer !== undefined) {
          var h = q.answer;
          if (!h || typeof h !== "object" || typeof h.salt !== "string" || h.salt.length < 8 || h.salt.length > 64 ||
              !Array.isArray(h.hashes) || !h.hashes.length || h.hashes.length > 10 || h.hashes.some(function (x) { return !HASH.test(String(x)); })) {
            bad("adm.cs.err.answerHash", { i: i }); return o;
          }
          answers.push({ question_id: o.id, salt: h.salt, hashes: h.hashes.slice() });
          hashed++;
        } else bad("adm.cs.err.answerNone", { i: i });
        return o;
      });
      if (errors.length > before) return;

      var existing = data.list.filter(function (x) { return x.slug === c.slug; })[0];
      rows.push({
        row: {
          slug: c.slug, title_en: str(c.title_en), title_az: str(c.title_az),
          brief_en: str(c.brief_en), brief_az: str(c.brief_az),
          icon: str(c.icon) || "🔎", difficulty: c.difficulty || "easy",
          log_name: str(c.log_name) || "log.txt", log_text: c.log_text.replace(/\r\n?/g, "\n"),
          questions: clean, mitre_ids: Array.isArray(c.mitre_ids) ? c.mitre_ids.map(String) : [],
          sort_order: Number.isInteger(c.sort_order) ? c.sort_order : 0,
          /* Not in the file: new ones are published, existing ones keep their status. */
          published: typeof c.published === "boolean" ? c.published : existing ? existing.published : true
        },
        isNew: !existing, answers: answers
      });
      info.push(SS.t("adm.cs.line", { icon: str(c.icon) || "🔎", slug: c.slug, title: str(c.title_en), diff: c.difficulty || "easy",
        lines: lineCount(c.log_text), qs: qs.length, hashed: hashed, plain: plain }));
    });
    return { rows: errors.length ? [] : rows, errors: errors, info: info };
  }

  /* ------------------------------------------------------------ import */
  function report(kind, title, items) {
    $("cs-report").innerHTML = '<div class="notice ' + kind + '"><span aria-hidden="true">' + (kind === "ok" ? "✅" : kind === "bad" ? "⚠️" : "ℹ️") +
      '</span><span class="grow"><b>' + e(title) + "</b>" +
      (items && items.length ? '<ul class="small" style="margin:6px 0 0;padding-left:18px">' + items.slice(0, 40).map(function (x) { return "<li>" + e(x) + "</li>"; }).join("") +
        (items.length > 40 ? "<li>…</li>" : "") + "</ul>" : "") + "</span></div>";
  }
  function runCheck() {
    pending = null; $("cs-import").disabled = true;
    var text = $("cs-text").value.trim();
    if (!text) { $("cs-report").innerHTML = ""; return; }
    var res = check(text);
    if (res.errors.length) { report("bad", SS.t("adm.cs.problems", { n: res.errors.length }), res.errors); return; }
    var updated = res.rows.filter(function (r) { return !r.isNew; }).length;
    report("info", SS.t("adm.cs.ready", { n: res.rows.length, added: res.rows.length - updated, updated: updated }), res.info);
    pending = res.rows;
    $("cs-import").disabled = false;
  }

  /* Same safe order as the Missions tab:
       1. upsert the cases — NEW ones go in as drafts for now;
       2. hash typed answers, upsert all answer rows, remove answers of
          questions that no longer exist;
       3. publish the new cases that should be published. */
  async function runImport() {
    if (!pending || busy) return;
    var rows = pending, stage = 1;
    if (rows.some(function (r) { return r.answers.some(function (a) { return a.plain; }); }) && !(window.crypto && crypto.subtle)) {
      report("bad", SS.t("adm.cs.noCrypto")); return;
    }
    busy = true;
    $("cs-import").disabled = true; $("cs-check").disabled = true; $("cs-import").textContent = SS.t("adm.cs.saving");
    try {
      var res = await sb.from("cases").upsert(rows.map(function (r) {
        return Object.assign({}, r.row, { published: r.isNew ? false : r.row.published });
      }), { onConflict: "slug" }).select("id, slug");
      if (res.error) throw res.error;
      var ids = {};
      (res.data || []).forEach(function (x) { ids[x.slug] = x.id; });
      stage = 2;

      var answerRows = [], count = 0, i, j;
      for (i = 0; i < rows.length; i++) {
        var id = ids[rows[i].row.slug];
        if (!id) throw new Error("no id for " + rows[i].row.slug);
        for (j = 0; j < rows[i].answers.length; j++) {
          var a = rows[i].answers[j], salt = a.salt, hashes = a.hashes;
          if (a.plain) {
            salt = newSalt();
            hashes = await Promise.all(a.plain.map(function (p) { return sha256(salt + p); }));
          }
          answerRows.push({ case_id: id, question_id: a.question_id, salt: salt, hashes: hashes });
          count++;
        }
      }
      if (answerRows.length) {
        var ar = await sb.from("case_answers").upsert(answerRows, { onConflict: "case_id,question_id" }).select("case_id");
        if (ar.error) throw ar.error;
      }
      for (i = 0; i < rows.length; i++) {
        var keep = rows[i].answers.map(function (x) { return x.question_id; });
        var dr = await sb.from("case_answers").delete().eq("case_id", ids[rows[i].row.slug]).not("question_id", "in", "(" + keep.join(",") + ")");
        if (dr.error) throw dr.error;
      }

      var publish = rows.filter(function (r) { return r.isNew && r.row.published; }).map(function (r) { return ids[r.row.slug]; });
      if (publish.length) {
        var pr = await sb.from("cases").update({ published: true }).in("id", publish).select("id");
        if (pr.error) throw pr.error;
      }
      pending = null;
      report("ok", SS.t("adm.cs.done", { n: rows.length, a: count }));
      SS.toast(SS.t("adm.cs.done", { n: rows.length, a: count }), "ok");
    } catch (err) {
      console.error(err);
      report("bad", SS.t(stage === 1 ? "adm.cs.saveFail" : "adm.cs.answerFail", { msg: err.message || String(err) }));
      if (pending) $("cs-import").disabled = false;
    } finally {
      busy = false;
      $("cs-check").disabled = false; $("cs-import").textContent = SS.t("adm.cs.import");
      await load();
    }
  }

  /* ------------------------------------------------------------ list */
  function alertBox(msg) {
    $("cs-adm-alert").innerHTML = '<div class="notice bad" style="margin-bottom:14px"><span aria-hidden="true">⚠️</span><span class="grow">' + e(msg) + "</span></div>";
  }
  async function load() {
    var res = await sb.from("cases").select("id, slug, title_en, title_az, icon, log_text, questions, sort_order, published")
      .order("sort_order", { ascending: true }).order("id", { ascending: true });
    if (res.error) { alertBox(SS.t("adm.cs.loadFail", { msg: res.error.message })); return; }
    $("cs-adm-alert").innerHTML = "";
    /* Which questions have a saved answer (admins can read case_answers; it only holds hashes). */
    var a = await sb.from("case_answers").select("case_id, question_id"), have = {};
    if (!a.error) (a.data || []).forEach(function (x) { (have[x.case_id] = have[x.case_id] || {})[x.question_id] = true; });
    data.list = (res.data || []).map(function (c) {
      var qs = Array.isArray(c.questions) ? c.questions : [], h = have[c.id] || {};
      return { id: c.id, slug: c.slug, title_en: c.title_en, title_az: c.title_az, icon: c.icon, published: c.published,
        qs: qs.length, lines: lineCount(c.log_text), missing: a.error ? null : qs.filter(function (q) { return !h[q.id]; }).length };
    });
    data.loaded = true;
    renderList();
  }
  function renderList() {
    $("rows-cases").innerHTML = data.list.length ? data.list.map(function (c) {
      var ans = c.missing === null ? "?" : c.missing ? SS.t("adm.cs.ansMissing", { n: c.missing }) : SS.t("adm.cs.ansOk");
      return "<tr><td><strong>" + e((c.icon || "🔎") + " " + c.title_en) + '</strong><div class="small dim">' + e(c.title_az) + ' · <span class="mono">' + e(c.slug) + "</span></div></td>" +
        '<td class="small">' + e(SS.t("adm.cs.qs", { n: c.qs, lines: c.lines })) + "</td>" +
        '<td class="small">' + e(ans) + "</td>" +
        '<td><span class="badge ' + (c.published ? "mint" : "plain") + '">' + e(SS.t(c.published ? "adm.cs.published" : "adm.cs.draft")) + "</span></td>" +
        '<td class="actions"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap">' +
          '<a class="btn ghost sm" href="cases.html#' + encodeURIComponent(c.slug) + '">' + e(SS.t("adm.cs.view")) + "</a>" +
          '<button class="btn ghost sm" type="button" data-cs-pub="' + c.id + '">' + e(SS.t(c.published ? "adm.cs.unpublish" : "adm.cs.publish")) + "</button>" +
          '<button class="btn sm danger" type="button" data-cs-del="' + c.id + '">' + e(SS.t("adm.cs.delete")) + "</button>" +
        "</div></td></tr>";
    }).join("") : '<tr><td colspan="5" class="dim small">' + e(SS.t("adm.cs.empty")) + "</td></tr>";
  }
  function byId(id) { return data.list.filter(function (c) { return String(c.id) === String(id); })[0]; }

  async function togglePublish(id, btn) {
    var c = byId(id); if (!c) return;
    btn.disabled = true;
    var res = await sb.from("cases").update({ published: !c.published }).eq("id", c.id).select("id");
    if (res.error || !res.data || !res.data.length) { console.error(res.error); SS.toast(SS.t("adm.cs.saveFail", { msg: res.error ? res.error.message : "0 rows" }), "bad"); btn.disabled = false; return; }
    SS.toast(SS.t(c.published ? "adm.cs.unpublishedToast" : "adm.cs.publishedToast"), "ok");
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
    var c = byId(id); if (!c) return;
    var sure = await ask(SS.t("adm.cs.confirmDel", { name: c.title_en }), SS.t("adm.cs.confirmDelSub"));
    if (!sure) { btn.focus(); return; }
    var res = await sb.from("cases").delete().eq("id", c.id).select("id");
    if (res.error || !res.data || !res.data.length) { console.error(res.error); SS.toast(SS.t("adm.cs.saveFail", { msg: res.error ? res.error.message : "0 rows" }), "bad"); return; }
    SS.toast(SS.t("adm.cs.deletedToast"), "ok");
    await load();
  }

  /* ------------------------------------------------------------ events */
  $("cs-check").addEventListener("click", runCheck);
  $("cs-import").addEventListener("click", runImport);
  $("cs-text").addEventListener("input", function () { pending = null; $("cs-import").disabled = true; });
  $("cs-file-btn").addEventListener("click", function () { $("cs-file").click(); });
  $("cs-file").addEventListener("change", function () {
    var f = $("cs-file").files[0]; if (!f) return;
    var reader = new FileReader();
    reader.onload = function () { $("cs-text").value = String(reader.result); $("cs-file-name").textContent = f.name; runCheck(); };
    reader.readAsText(f, "utf-8");
    $("cs-file").value = "";
  });
  $("cs-sample").addEventListener("click", async function () {
    try {
      var r = await fetch("data/samples/cases.json", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      $("cs-text").value = await r.text();
      $("cs-file-name").textContent = "cases.json";
      runCheck();
    } catch (err) { console.error(err); SS.toast(SS.t("adm.cs.sampleFail"), "bad"); }
  });
  $("tab-cases").addEventListener("click", function (ev) {
    var p = ev.target.closest("[data-cs-pub]"), d = ev.target.closest("[data-cs-del]");
    if (p) togglePublish(p.getAttribute("data-cs-pub"), p);
    if (d) remove(d.getAttribute("data-cs-del"), d);
  });

  /* The other admin scripts switch their own tabs; this one shows or hides
     the Cases tab and loads it the first time it is opened. */
  $("adm-tabs").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-tab]"); if (!b) return;
    var on = b.getAttribute("data-tab") === "cases";
    $("tab-cases").hidden = !on;
    if (on && !data.loaded && SS.auth.isAdmin()) load();
  });
  document.addEventListener("langchange", function () {
    if (data.loaded) renderList();
    if (!busy) $("cs-import").textContent = SS.t("adm.cs.import");
    if ((pending || $("cs-report").querySelector(".notice.bad")) && !busy) runCheck();
  });
})();
