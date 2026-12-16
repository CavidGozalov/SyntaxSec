/* SyntaxSec — admin.html "Missions" tab (Task 10).
   Import Terminal Missions as JSON (same format as data/samples/missions.json),
   publish / unpublish, delete.

   JSON schema, one mission:
   {
     "slug": "who-is-knocking",                 lowercase-with-dashes, up to 60
     "title_en": "…", "title_az": "…",          required, up to 120
     "summary_en": "…", "summary_az": "…",      optional, up to 500
     "icon": "🚪", "topic": "network-defense",  optional (topic = a topic slug that exists)
     "difficulty": "easy" | "medium" | "hard",  optional, default easy
     "terms": ["brute-force", …],               optional, up to 12 glossary slugs
     "sort_order": 2, "published": true,        optional
     "fs": {                                    the pretend server
       "user": "analyst", "hostname": "web01", "home": "/home/analyst", "cwd": "/home/analyst",
       "groups": ["analyst", "adm"], "sudo": false,
       "files": { "/var/log/auth.log": { "content": "…", "owner": "root", "group": "adm", "mode": "640" },
                  "/var/log": { "type": "dir" } }
     },
     "steps": [                                 1 to 30
       { "type": "task", "title": {en,az}, "text": {en,az}, "hint": {en,az},
         "check": { "cwd": "/var/log" } | { "read": "/path" } | { "command": "ls", "flags": "a", "arg": "/home/x" }
                  | { "perm": { "path": "/path", "no": "022" | "is": "750" } } },
       { "type": "answer", "title": {en,az}, "text": {en,az}, "hint": {en,az}, "placeholder": "…",
         "answers": ["plain answer", "another accepted spelling"]     ← hashed HERE, in the browser
         or "answer": { "salt": "…", "hashes": ["…sha256 hex…"] } }   ← already hashed (sample file)
     ]
   }

   Answers never reach the database as text: for each answer step this page
   makes a random salt and stores sha256(salt + normalized answer) in
   mission_answers, a table only admins can read. mission_answer() hashes the
   player's guess the same way. Normalizing = trim, squeeze spaces, lowercase,
   exactly like public.mission_normalize() in sql/T10_terminal_missions.sql.
   Plain answers must be plain ASCII so both sides lowercase them identically.
   Loaded after the other admin scripts. */
(function () {
  "use strict";
  var SS = window.SS, sb = window._supabase, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "adm.tabMiss": "Missions",
      "adm.ms.p": "Practice-terminal missions shown on the Terminal Missions page. Import them as JSON; a mission with the same slug is updated.",
      "adm.ms.importH": "Import missions (JSON)",
      "adm.ms.answersNote": "Answers are never saved as text. Write them as \"answers\": [\"…\"] and your browser turns them into salted hashes before anything is sent, or reuse the \"answer\": {salt, hashes} from an earlier file.",
      "adm.ms.choose": "Choose a .json file", "adm.ms.loadSample": "Load the 3 starter missions",
      "adm.ms.ph": "{ \"missions\": [ … ] }",
      "adm.ms.check": "Check", "adm.ms.import": "Import", "adm.ms.saving": "Saving…",
      "adm.ms.colMiss": "Mission", "adm.ms.colTopic": "Topic", "adm.ms.colSteps": "Steps", "adm.ms.colAnswers": "Answers", "adm.ms.colStatus": "Status",
      "adm.ms.published": "Published", "adm.ms.draft": "Draft",
      "adm.ms.publish": "Publish", "adm.ms.unpublish": "Unpublish", "adm.ms.view": "View", "adm.ms.delete": "Delete",
      "adm.ms.steps": "{n} steps · {q} question(s)",
      "adm.ms.ansOk": "✓ all saved", "adm.ms.ansNone": "—", "adm.ms.ansMissing": "⚠️ {n} missing: import the file again",
      "adm.ms.empty": "No missions yet. Load the starter file above and import it.",
      "adm.ms.loadFail": "Could not load the missions: {msg}. Has sql/T10_terminal_missions.sql been run?",
      "adm.ms.ready": "Ready to import {n} mission(s): {added} new, {updated} updated.",
      "adm.ms.line": "{icon} {slug} · {title} · {diff} · {steps} steps ({tasks} practice, {qs} question) · {files} files · answers: {hashed} already hashed, {plain} typed (hashed when you import)",
      "adm.ms.problems": "Fix these {n} problem(s) first. Nothing has been saved.",
      "adm.ms.done": "Imported {n} mission(s) and {a} hidden answer(s).",
      "adm.ms.saveFail": "Saving failed: {msg}. Nothing was changed.",
      "adm.ms.answerFail": "The missions were saved, but their answers were not: {msg}. New missions stay hidden as drafts until this works, so import the same file again.",
      "adm.ms.noCrypto": "This browser can't hash answers here (it needs a secure https:// page).",
      "adm.ms.publishedToast": "Published. Players can see it now.", "adm.ms.unpublishedToast": "Unpublished. Only admins can see it now.",
      "adm.ms.deletedToast": "Mission deleted.",
      "adm.ms.confirmDel": "Delete the mission “{name}”?",
      "adm.ms.confirmDelSub": "Its hidden answers and every player's progress on it are deleted too, and that can't be undone. Tip: Unpublish hides it without deleting anything.",
      "adm.ms.sampleFail": "Could not load the starter file.",
      "adm.ms.err.json": "This is not valid JSON: {msg}",
      "adm.ms.err.shape": "Expected { \"missions\": [ … ] }, a list of missions, or one mission.",
      "adm.ms.err.none": "There are no missions in this JSON.",
      "adm.ms.err.tooMany": "Import at most 30 missions at a time.",
      "adm.ms.err.slug": "{w}: the slug must use lowercase letters, numbers and single dashes (up to 60 characters).",
      "adm.ms.err.dupSlug": "{w}: this slug appears more than once in the file.",
      "adm.ms.err.text": "{w}: “{field}” is missing or longer than {max} characters.",
      "adm.ms.err.topic": "{w}: topic “{topic}” does not exist. Use one of: {list}.",
      "adm.ms.err.icon": "{w}: icon must be one short emoji.",
      "adm.ms.err.number": "{w}: sort_order must be a whole number.",
      "adm.ms.err.bool": "{w}: “{field}” must be true or false.",
      "adm.ms.err.diff": "{w}: difficulty must be \"easy\", \"medium\" or \"hard\".",
      "adm.ms.err.terms": "{w}: “{term}” is not a valid glossary slug (or there are more than 12 terms).",
      "adm.ms.err.fs": "{w}: fs must be an object with \"files\" (1 to 400 entries).",
      "adm.ms.err.fsName": "{w}: fs.{field} “{value}” is not a valid name (lowercase letters, numbers, - and _).",
      "adm.ms.err.fsPath": "{w}: fs: “{path}” must be a full path starting with / (no spaces, no . or .., up to 200 characters).",
      "adm.ms.err.fsEntry": "{w}: fs file “{path}”: use {\"type\": \"dir\"} or {\"content\": \"…\"} (up to 50,000 characters).",
      "adm.ms.err.fsMode": "{w}: fs file “{path}”: mode must be three digits 0–7, like \"644\".",
      "adm.ms.err.fsOwner": "{w}: fs file “{path}”: owner and group must be valid names.",
      "adm.ms.err.fsClash": "{w}: fs: “{path}” is a file, but other entries are inside it as if it were a folder.",
      "adm.ms.err.fsCwd": "{w}: fs.{field} “{path}” must be a folder that exists in fs.files.",
      "adm.ms.err.steps": "{w}: steps must be a list of 1 to 30 steps.",
      "adm.ms.err.stepType": "{w}: step {i}: type must be \"task\" or \"answer\".",
      "adm.ms.err.check": "{w}: step {i}: a task needs a \"check\" with at least one of cwd, read, command or perm.",
      "adm.ms.err.checkKey": "{w}: step {i}: check “{key}” is not known (use cwd, read, command, flags, arg, perm).",
      "adm.ms.err.checkCmd": "{w}: step {i}: command “{cmd}” doesn't exist in the practice terminal.",
      "adm.ms.err.checkFlags": "{w}: step {i}: flags and arg need a command, flags are letters only, and arg is up to 200 characters.",
      "adm.ms.err.checkPath": "{w}: step {i}: check {key} “{path}” is not a {kind} in fs.files.",
      "adm.ms.err.checkPerm": "{w}: step {i}: perm needs a path that exists plus \"no\" and/or \"is\" as three digits 0–7.",
      "adm.ms.err.answerBoth": "{w}: step {i}: give either \"answers\" or \"answer\", not both.",
      "adm.ms.err.answerNone": "{w}: step {i}: an answer step needs \"answers\": [\"…\"] (or a hashed \"answer\").",
      "adm.ms.err.answerPlain": "{w}: step {i}: answers must be 1 to 10 texts of plain English letters, digits and symbols (no accents), up to 200 characters each.",
      "adm.ms.err.answerHash": "{w}: step {i}: \"answer\" needs a salt (8–64 characters) and 1 to 10 hashes (64 hex characters each).",
      "adm.ms.err.placeholder": "{w}: step {i}: placeholder is up to 40 characters.",
      "adm.ms.err.taskAnswer": "{w}: step {i}: a task step can't have answers. Use \"type\": \"answer\".",
      "adm.ms.err.size": "{w}: this mission is too big (keep fs and steps under about 250 KB).",
      "adm.ms.err.topics": "Could not load the topic list, so topics can't be checked: {msg}"
    },
    az: {
      "adm.tabMiss": "Missiyalar",
      "adm.ms.p": "Terminal missiyaları səhifəsində göstərilən məşq terminalı missiyaları. Onları JSON kimi idxal edin; eyni slug-lı missiya yenilənir.",
      "adm.ms.importH": "Missiyaları idxal et (JSON)",
      "adm.ms.answersNote": "Cavablar heç vaxt mətn kimi saxlanılmır. Onları \"answers\": [\"…\"] kimi yazın: brauzeriniz nəsə göndərilməzdən əvvəl onları duzlu heşlərə çevirir. Və ya əvvəlki fayldakı \"answer\": {salt, hashes} hissəsini təkrar istifadə edin.",
      "adm.ms.choose": ".json faylı seç", "adm.ms.loadSample": "3 başlanğıc missiyanı yüklə",
      "adm.ms.ph": "{ \"missions\": [ … ] }",
      "adm.ms.check": "Yoxla", "adm.ms.import": "İdxal et", "adm.ms.saving": "Saxlanılır…",
      "adm.ms.colMiss": "Missiya", "adm.ms.colTopic": "Mövzu", "adm.ms.colSteps": "Addımlar", "adm.ms.colAnswers": "Cavablar", "adm.ms.colStatus": "Status",
      "adm.ms.published": "Dərc olunub", "adm.ms.draft": "Qaralama",
      "adm.ms.publish": "Dərc et", "adm.ms.unpublish": "Dərcdən çıxar", "adm.ms.view": "Bax", "adm.ms.delete": "Sil",
      "adm.ms.steps": "{n} addım · {q} sual",
      "adm.ms.ansOk": "✓ hamısı saxlanılıb", "adm.ms.ansNone": "—", "adm.ms.ansMissing": "⚠️ {n} çatışmır: faylı yenidən idxal edin",
      "adm.ms.empty": "Hələ missiya yoxdur. Yuxarıdan başlanğıc faylı yükləyin və idxal edin.",
      "adm.ms.loadFail": "Missiyaları yükləmək mümkün olmadı: {msg}. sql/T10_terminal_missions.sql işə salınıbmı?",
      "adm.ms.ready": "{n} missiya idxala hazırdır: {added} yeni, {updated} yenilənəcək.",
      "adm.ms.line": "{icon} {slug} · {title} · {diff} · {steps} addım ({tasks} məşq, {qs} sual) · {files} fayl · cavablar: {hashed} artıq heşlənib, {plain} yazılıb (idxal zamanı heşlənəcək)",
      "adm.ms.problems": "Əvvəlcə bu {n} problemi düzəldin. Heç nə saxlanılmayıb.",
      "adm.ms.done": "{n} missiya və {a} gizli cavab idxal edildi.",
      "adm.ms.saveFail": "Saxlamaq alınmadı: {msg}. Heç nə dəyişmədi.",
      "adm.ms.answerFail": "Missiyalar saxlanıldı, amma cavabları saxlanılmadı: {msg}. Yeni missiyalar bu alınana qədər qaralama kimi gizli qalır, ona görə eyni faylı yenidən idxal edin.",
      "adm.ms.noCrypto": "Bu brauzer burada cavabları heşləyə bilmir (təhlükəsiz https:// səhifəsi lazımdır).",
      "adm.ms.publishedToast": "Dərc olundu. Oyunçular indi onu görür.", "adm.ms.unpublishedToast": "Dərcdən çıxarıldı. İndi yalnız adminlər görür.",
      "adm.ms.deletedToast": "Missiya silindi.",
      "adm.ms.confirmDel": "“{name}” missiyası silinsin?",
      "adm.ms.confirmDelSub": "Onun gizli cavabları və bütün oyunçuların bu missiya üzrə irəliləyişi də silinəcək və bu geri qaytarılmır. İpucu: “Dərcdən çıxar” heç nə silmədən onu gizlədir.",
      "adm.ms.sampleFail": "Başlanğıc faylı yükləmək mümkün olmadı.",
      "adm.ms.err.json": "Bu, düzgün JSON deyil: {msg}",
      "adm.ms.err.shape": "{ \"missions\": [ … ] }, missiyalar siyahısı və ya bir missiya gözlənilirdi.",
      "adm.ms.err.none": "Bu JSON-da missiya yoxdur.",
      "adm.ms.err.tooMany": "Bir dəfəyə ən çox 30 missiya idxal edin.",
      "adm.ms.err.slug": "{w}: slug kiçik hərflər, rəqəmlər və tək tirelərdən ibarət olmalıdır (60 simvola qədər).",
      "adm.ms.err.dupSlug": "{w}: bu slug faylda bir dəfədən çox var.",
      "adm.ms.err.text": "{w}: “{field}” yoxdur və ya {max} simvoldan uzundur.",
      "adm.ms.err.topic": "{w}: “{topic}” mövzusu yoxdur. Bunlardan birini istifadə edin: {list}.",
      "adm.ms.err.icon": "{w}: icon bir qısa emoji olmalıdır.",
      "adm.ms.err.number": "{w}: sort_order tam ədəd olmalıdır.",
      "adm.ms.err.bool": "{w}: “{field}” true və ya false olmalıdır.",
      "adm.ms.err.diff": "{w}: difficulty \"easy\", \"medium\" və ya \"hard\" olmalıdır.",
      "adm.ms.err.terms": "{w}: “{term}” düzgün lüğət slug-ı deyil (və ya 12-dən çox termin var).",
      "adm.ms.err.fs": "{w}: fs \"files\" (1-dən 400-ə qədər qeyd) olan obyekt olmalıdır.",
      "adm.ms.err.fsName": "{w}: fs.{field} “{value}” düzgün ad deyil (kiçik hərflər, rəqəmlər, - və _).",
      "adm.ms.err.fsPath": "{w}: fs: “{path}” / ilə başlayan tam yol olmalıdır (boşluqsuz, . və .. olmadan, 200 simvola qədər).",
      "adm.ms.err.fsEntry": "{w}: fs faylı “{path}”: {\"type\": \"dir\"} və ya {\"content\": \"…\"} istifadə edin (50 000 simvola qədər).",
      "adm.ms.err.fsMode": "{w}: fs faylı “{path}”: mode 0–7 arası üç rəqəm olmalıdır, məsələn \"644\".",
      "adm.ms.err.fsOwner": "{w}: fs faylı “{path}”: owner və group düzgün adlar olmalıdır.",
      "adm.ms.err.fsClash": "{w}: fs: “{path}” fayldır, amma digər qeydlər onun içində, sanki qovluqdur.",
      "adm.ms.err.fsCwd": "{w}: fs.{field} “{path}” fs.files-da mövcud olan qovluq olmalıdır.",
      "adm.ms.err.steps": "{w}: steps 1-dən 30-a qədər addımdan ibarət siyahı olmalıdır.",
      "adm.ms.err.stepType": "{w}: addım {i}: type \"task\" və ya \"answer\" olmalıdır.",
      "adm.ms.err.check": "{w}: addım {i}: tapşırığa cwd, read, command və ya perm-dən ən azı birini daxil edən \"check\" lazımdır.",
      "adm.ms.err.checkKey": "{w}: addım {i}: “{key}” yoxlaması tanınmır (cwd, read, command, flags, arg, perm istifadə edin).",
      "adm.ms.err.checkCmd": "{w}: addım {i}: “{cmd}” əmri məşq terminalında yoxdur.",
      "adm.ms.err.checkFlags": "{w}: addım {i}: flags və arg üçün command lazımdır, flags yalnız hərflərdir, arg isə 200 simvola qədərdir.",
      "adm.ms.err.checkPath": "{w}: addım {i}: {key} yoxlaması “{path}” fs.files-da {kind} deyil.",
      "adm.ms.err.checkPerm": "{w}: addım {i}: perm üçün mövcud yol və 0–7 arası üç rəqəmdən ibarət \"no\" və/və ya \"is\" lazımdır.",
      "adm.ms.err.answerBoth": "{w}: addım {i}: ya \"answers\", ya da \"answer\" verin, ikisini birlikdə yox.",
      "adm.ms.err.answerNone": "{w}: addım {i}: cavab addımına \"answers\": [\"…\"] (və ya heşlənmiş \"answer\") lazımdır.",
      "adm.ms.err.answerPlain": "{w}: addım {i}: cavablar sadə ingilis hərfləri, rəqəmlər və simvollardan (diakritik işarəsiz) ibarət 1-dən 10-a qədər mətn olmalıdır, hər biri 200 simvola qədər.",
      "adm.ms.err.answerHash": "{w}: addım {i}: \"answer\" üçün salt (8–64 simvol) və 1-dən 10-a qədər heş (hər biri 64 hex simvol) lazımdır.",
      "adm.ms.err.placeholder": "{w}: addım {i}: placeholder 40 simvola qədərdir.",
      "adm.ms.err.taskAnswer": "{w}: addım {i}: tapşırıq addımında cavab ola bilməz. \"type\": \"answer\" istifadə edin.",
      "adm.ms.err.size": "{w}: bu missiya çox böyükdür (fs və steps-i təxminən 250 KB-dan az saxlayın).",
      "adm.ms.err.topics": "Mövzu siyahısını yükləmək mümkün olmadı, ona görə mövzular yoxlanıla bilmir: {msg}"
    }
  });

  var data = { list: [], topics: null, answers: {}, loaded: false }, pending = null, busy = false;
  var SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/, NAME = /^[a-z_][a-z0-9_-]{0,31}$/, HOST = /^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/;
  var MODE = /^[0-7]{3}$/, HASH = /^[0-9a-f]{64}$/, DIFFS = ["easy", "medium", "hard"];
  /* The commands js/terminal.js understands (a task check may only name these). */
  var COMMANDS = ["ls", "cd", "pwd", "cat", "grep", "find", "head", "tail", "wc", "sort", "uniq", "echo", "whoami", "id", "hostname", "chmod", "sudo", "history", "help", "man", "submit"];
  var CHECK_KEYS = ["cwd", "read", "command", "flags", "arg", "perm"];

  /* ------------------------------------------------------------ helpers */
  function str(v) { return typeof v === "string" ? v.trim() : ""; }
  function okText(v, max, allowEmpty) { var s = str(v); return (allowEmpty || s.length > 0) && s.length <= max; }
  function bi2(o) { return { en: str(o && o.en), az: str(o && o.az) }; }
  function parentOf(p) { var i = p.lastIndexOf("/"); return i <= 0 ? "/" : p.slice(0, i); }
  function okPath(p) {
    return typeof p === "string" && p.length <= 200 && /^\/[^\s]*$/.test(p) && !/\/\.{1,2}(\/|$)/.test(p) && !/\/\//.test(p) && (p === "/" || !/\/$/.test(p));
  }
  /* Same as public.mission_normalize(): trim, squeeze spaces, lowercase. */
  function normalize(s) { return String(s).replace(/^\s+|\s+$/g, "").replace(/\s+/g, " ").toLowerCase(); }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  async function sha256(text) { return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))); }
  function newSalt() { var a = new Uint8Array(8); crypto.getRandomValues(a); return hex(a.buffer); }

  /* ------------------------------------------------------------ checking */
  /* Returns { rows, errors, info }. rows = [{ mission, answers: [{ step_index, plain | salt+hashes }] }]. */
  function check(text) {
    var errors = [], raw;
    try { raw = JSON.parse(text); } catch (err) { return { rows: [], errors: [SS.t("adm.ms.err.json", { msg: err.message })] }; }
    var list = Array.isArray(raw) ? raw : raw && Array.isArray(raw.missions) ? raw.missions : raw && typeof raw === "object" && raw.slug ? [raw] : null;
    if (!list) return { rows: [], errors: [SS.t("adm.ms.err.shape")] };
    if (!list.length) return { rows: [], errors: [SS.t("adm.ms.err.none")] };
    if (list.length > 30) return { rows: [], errors: [SS.t("adm.ms.err.tooMany")] };

    var seen = {}, rows = [], info = [], topicSlugs = Object.keys(data.topics || {});
    list.forEach(function (m, n) {
      if (!m || typeof m !== "object") { errors.push(SS.t("adm.ms.err.shape")); return; }
      var name = str(m.slug) || "#" + (n + 1), before = errors.length;
      function bad(key, vars) { errors.push(SS.t(key, Object.assign({ w: name }, vars || {}))); }
      function text(field, value, max, allowEmpty) { if (!okText(value, max, allowEmpty)) bad("adm.ms.err.text", { field: field, max: max }); }
      function bi(field, value, max) { var o = value && typeof value === "object" ? value : {}; text(field + ".en", o.en, max); text(field + ".az", o.az, max); }

      /* --- the mission itself */
      if (!SLUG.test(str(m.slug)) || str(m.slug).length > 60) bad("adm.ms.err.slug");
      else if (seen[m.slug]) bad("adm.ms.err.dupSlug");
      seen[m.slug] = true;
      text("title_en", m.title_en, 120); text("title_az", m.title_az, 120);
      text("summary_en", m.summary_en, 500, true); text("summary_az", m.summary_az, 500, true);
      if (m.icon !== undefined && (!str(m.icon) || str(m.icon).length > 8)) bad("adm.ms.err.icon");
      if (m.topic !== undefined && m.topic !== null && m.topic !== "" && !(data.topics && data.topics[m.topic]))
        bad("adm.ms.err.topic", { topic: String(m.topic), list: topicSlugs.join(", ") });
      if (m.difficulty !== undefined && DIFFS.indexOf(m.difficulty) === -1) bad("adm.ms.err.diff");
      if (m.sort_order !== undefined && !Number.isInteger(m.sort_order)) bad("adm.ms.err.number");
      if (m.published !== undefined && typeof m.published !== "boolean") bad("adm.ms.err.bool", { field: "published" });
      if (m.terms !== undefined) {
        if (!Array.isArray(m.terms) || m.terms.length > 12) bad("adm.ms.err.terms", { term: String(m.terms) });
        else m.terms.forEach(function (t) { if (!SLUG.test(String(t)) || String(t).length > 80) bad("adm.ms.err.terms", { term: String(t) }); });
      }

      /* --- the pretend server (steps are checked against it, so stop if it is broken) */
      var fsBefore = errors.length;
      var fs = m.fs, files = fs && typeof fs === "object" && !Array.isArray(fs) && fs.files && typeof fs.files === "object" && !Array.isArray(fs.files) ? fs.files : null;
      var paths = files ? Object.keys(files) : [];
      if (!files || !paths.length || paths.length > 400) { bad("adm.ms.err.fs"); return; }
      var user = fs.user === undefined ? "analyst" : fs.user, home = fs.home === undefined ? "/home/" + user : fs.home;
      if (!NAME.test(String(user))) bad("adm.ms.err.fsName", { field: "user", value: String(user) });
      if (fs.hostname !== undefined && !HOST.test(String(fs.hostname))) bad("adm.ms.err.fsName", { field: "hostname", value: String(fs.hostname) });
      if (fs.groups !== undefined && (!Array.isArray(fs.groups) || fs.groups.length > 10 || fs.groups.some(function (g) { return !NAME.test(String(g)); })))
        bad("adm.ms.err.fsName", { field: "groups", value: String(fs.groups) });
      if (fs.sudo !== undefined && typeof fs.sudo !== "boolean") bad("adm.ms.err.bool", { field: "fs.sudo" });
      if (!okPath(home)) bad("adm.ms.err.fsPath", { path: String(home) });
      if (fs.cwd !== undefined && !okPath(fs.cwd)) bad("adm.ms.err.fsPath", { path: String(fs.cwd) });

      var dirs = { "/": true }, fileSet = {};
      paths.forEach(function (p) {
        var f = files[p];
        if (!okPath(p) || p === "/") { bad("adm.ms.err.fsPath", { path: p }); return; }
        if (!f || typeof f !== "object" || Array.isArray(f)) { bad("adm.ms.err.fsEntry", { path: p }); return; }
        var isDir = f.type === "dir";
        if ((f.type !== undefined && !isDir) || (isDir && f.content !== undefined) || (!isDir && (typeof f.content !== "string" || f.content.length > 50000)))
          bad("adm.ms.err.fsEntry", { path: p });
        if (f.mode !== undefined && !MODE.test(String(f.mode))) bad("adm.ms.err.fsMode", { path: p });
        if ((f.owner !== undefined && !NAME.test(String(f.owner))) || (f.group !== undefined && !NAME.test(String(f.group))) ||
            (f.date !== undefined && (typeof f.date !== "string" || f.date.length > 20))) bad("adm.ms.err.fsOwner", { path: p });
        if (isDir) dirs[p] = true; else fileSet[p] = true;
        for (var d = parentOf(p); d !== "/"; d = parentOf(d)) dirs[d] = true;
      });
      dirs[home] = true;
      Object.keys(fileSet).forEach(function (p) { if (dirs[p]) bad("adm.ms.err.fsClash", { path: p }); });
      if (fs.cwd !== undefined && okPath(fs.cwd) && !dirs[fs.cwd]) bad("adm.ms.err.fsCwd", { field: "cwd", path: fs.cwd });
      if (errors.length > fsBefore) return;

      /* --- the steps */
      var steps = m.steps, answers = [], tasks = 0, qs = 0, hashed = 0, plain = 0;
      if (!Array.isArray(steps) || !steps.length || steps.length > 30) { bad("adm.ms.err.steps"); return; }
      var clean = steps.map(function (s, idx) {
        var i = idx + 1;
        s = s && typeof s === "object" ? s : {};
        if (s.type !== "task" && s.type !== "answer") { bad("adm.ms.err.stepType", { i: i }); return null; }
        bi("step " + i + " title", s.title, 120); bi("step " + i + " text", s.text, 1000);
        if (s.hint !== undefined) bi("step " + i + " hint", s.hint, 600);
        var o = { type: s.type, title: bi2(s.title), text: bi2(s.text) };
        if (s.hint !== undefined) o.hint = bi2(s.hint);

        if (s.type === "task") {
          tasks++;
          if (s.answers !== undefined || s.answer !== undefined) bad("adm.ms.err.taskAnswer", { i: i });
          var c = s.check;
          if (!c || typeof c !== "object" || Array.isArray(c) || !(c.cwd || c.read || c.command || c.perm)) { bad("adm.ms.err.check", { i: i }); return o; }
          Object.keys(c).forEach(function (k) { if (CHECK_KEYS.indexOf(k) === -1) bad("adm.ms.err.checkKey", { i: i, key: k }); });
          if (c.cwd !== undefined && !(okPath(c.cwd) && dirs[c.cwd])) bad("adm.ms.err.checkPath", { i: i, key: "cwd", path: String(c.cwd), kind: "folder" });
          if (c.read !== undefined && !(okPath(c.read) && fileSet[c.read])) bad("adm.ms.err.checkPath", { i: i, key: "read", path: String(c.read), kind: "file" });
          if (c.command !== undefined && COMMANDS.indexOf(c.command) === -1) bad("adm.ms.err.checkCmd", { i: i, cmd: String(c.command) });
          if ((c.flags !== undefined || c.arg !== undefined) && (!c.command ||
              (c.flags !== undefined && !/^[a-zA-Z]{1,10}$/.test(String(c.flags))) || (c.arg !== undefined && (typeof c.arg !== "string" || !c.arg || c.arg.length > 200))))
            bad("adm.ms.err.checkFlags", { i: i });
          if (c.perm !== undefined) {
            var pm = c.perm;
            if (!pm || typeof pm !== "object" || !okPath(pm.path) || !(dirs[pm.path] || fileSet[pm.path]) || !(pm.no !== undefined || pm.is !== undefined) ||
                (pm.no !== undefined && !MODE.test(String(pm.no))) || (pm.is !== undefined && !MODE.test(String(pm.is))))
              bad("adm.ms.err.checkPerm", { i: i });
          }
          /* Only the known keys are kept. */
          o.check = {};
          CHECK_KEYS.forEach(function (k) {
            if (c[k] === undefined) return;
            o.check[k] = k === "perm" ? { path: c.perm && c.perm.path } : String(c[k]);
            if (k === "perm" && c.perm) { if (c.perm.no !== undefined) o.check.perm.no = String(c.perm.no); if (c.perm.is !== undefined) o.check.perm.is = String(c.perm.is); }
          });
          return o;
        }

        /* answer step: the answer goes to mission_answers, never into steps */
        qs++;
        if (s.placeholder !== undefined && (typeof s.placeholder !== "string" || s.placeholder.length > 40)) bad("adm.ms.err.placeholder", { i: i });
        if (typeof s.placeholder === "string" && s.placeholder) o.placeholder = s.placeholder;
        if (s.answers !== undefined && s.answer !== undefined) { bad("adm.ms.err.answerBoth", { i: i }); return o; }
        if (s.answers !== undefined) {
          var list2 = Array.isArray(s.answers) ? s.answers.map(function (a) { return typeof a === "string" ? normalize(a) : ""; }) : [];
          if (!list2.length || list2.length > 10 || list2.some(function (a) { return !a || a.length > 200 || !/^[\x20-\x7e]+$/.test(a); })) { bad("adm.ms.err.answerPlain", { i: i }); return o; }
          answers.push({ step_index: idx, plain: list2.filter(function (a, k) { return list2.indexOf(a) === k; }) });
          plain++;
        } else if (s.answer !== undefined) {
          var h = s.answer;
          if (!h || typeof h !== "object" || typeof h.salt !== "string" || h.salt.length < 8 || h.salt.length > 64 ||
              !Array.isArray(h.hashes) || !h.hashes.length || h.hashes.length > 10 || h.hashes.some(function (x) { return !HASH.test(String(x)); })) {
            bad("adm.ms.err.answerHash", { i: i }); return o;
          }
          answers.push({ step_index: idx, salt: h.salt, hashes: h.hashes.slice() });
          hashed++;
        } else bad("adm.ms.err.answerNone", { i: i });
        return o;
      });
      if (errors.length > before) return;

      /* Only the known keys go to the database, trimmed. */
      var cleanFs = { user: String(user), hostname: str(fs.hostname) || "server", home: home, cwd: fs.cwd || home,
        groups: Array.isArray(fs.groups) && fs.groups.length ? fs.groups.map(String) : [String(user)], sudo: fs.sudo === true, files: {} };
      paths.forEach(function (p) {
        var f = files[p], x = f.type === "dir" ? { type: "dir" } : { content: f.content };
        ["owner", "group", "mode", "date"].forEach(function (k) { if (f[k] !== undefined) x[k] = String(f[k]); });
        cleanFs.files[p] = x;
      });
      if (JSON.stringify(cleanFs).length + JSON.stringify(clean).length > 250000) { bad("adm.ms.err.size"); return; }

      var existing = data.list.filter(function (x) { return x.slug === m.slug; })[0];
      rows.push({
        mission: {
          slug: m.slug, title_en: str(m.title_en), title_az: str(m.title_az),
          summary_en: str(m.summary_en), summary_az: str(m.summary_az),
          icon: str(m.icon) || "🖥️",
          topic_id: m.topic ? data.topics[m.topic].id : null,
          difficulty: m.difficulty || "easy",
          fs: cleanFs, steps: clean,
          terms: Array.isArray(m.terms) ? m.terms.map(String) : [],
          sort_order: Number.isInteger(m.sort_order) ? m.sort_order : 0,
          /* Not in the file: new ones are published, existing ones keep their status. */
          published: typeof m.published === "boolean" ? m.published : existing ? existing.published : true
        },
        isNew: !existing,
        answers: answers
      });
      info.push(SS.t("adm.ms.line", { icon: str(m.icon) || "🖥️", slug: m.slug, title: str(m.title_en), diff: m.difficulty || "easy",
        steps: steps.length, tasks: tasks, qs: qs, files: paths.length, hashed: hashed, plain: plain }));
    });
    return { rows: errors.length ? [] : rows, errors: errors, info: info };
  }

  /* ------------------------------------------------------------ import */
  function report(kind, title, items) {
    $("ms-report").innerHTML = '<div class="notice ' + kind + '"><span aria-hidden="true">' + (kind === "ok" ? "✅" : kind === "bad" ? "⚠️" : "ℹ️") +
      '</span><span class="grow"><b>' + e(title) + "</b>" +
      (items && items.length ? '<ul class="small" style="margin:6px 0 0;padding-left:18px">' + items.slice(0, 40).map(function (x) { return "<li>" + e(x) + "</li>"; }).join("") +
        (items.length > 40 ? "<li>…</li>" : "") + "</ul>" : "") + "</span></div>";
  }
  function runCheck() {
    pending = null; $("ms-import").disabled = true;
    var text = $("ms-text").value.trim();
    if (!text) { $("ms-report").innerHTML = ""; return; }
    var res = check(text);
    if (res.errors.length) { report("bad", SS.t("adm.ms.problems", { n: res.errors.length }), res.errors); return; }
    var updated = res.rows.filter(function (r) { return !r.isNew; }).length;
    report("info", SS.t("adm.ms.ready", { n: res.rows.length, added: res.rows.length - updated, updated: updated }), res.info);
    pending = res.rows;
    $("ms-import").disabled = false;
  }

  /* Saving happens in three steps so a player never sees a mission whose
     answers aren't saved yet:
       1. upsert the missions — NEW ones go in as drafts for now;
       2. hash the typed answers, upsert all answer rows, and remove the
          answers of steps that are no longer questions;
       3. publish the new missions that should be published. */
  async function runImport() {
    if (!pending || busy) return;
    var rows = pending, stage = 1;
    if (rows.some(function (r) { return r.answers.some(function (a) { return a.plain; }); }) && !(window.crypto && crypto.subtle)) {
      report("bad", SS.t("adm.ms.noCrypto")); return;
    }
    busy = true;
    $("ms-import").disabled = true; $("ms-check").disabled = true; $("ms-import").textContent = SS.t("adm.ms.saving");
    try {
      var res = await sb.from("missions").upsert(rows.map(function (r) {
        return Object.assign({}, r.mission, { published: r.isNew ? false : r.mission.published });
      }), { onConflict: "slug" }).select("id, slug");
      if (res.error) throw res.error;
      var ids = {};
      (res.data || []).forEach(function (x) { ids[x.slug] = x.id; });
      stage = 2;

      var answerRows = [], count = 0;
      for (var i = 0; i < rows.length; i++) {
        var id = ids[rows[i].mission.slug];
        if (!id) throw new Error("no id for " + rows[i].mission.slug);
        for (var j = 0; j < rows[i].answers.length; j++) {
          var a = rows[i].answers[j], salt = a.salt, hashes = a.hashes;
          if (a.plain) {
            salt = newSalt();
            hashes = await Promise.all(a.plain.map(function (p) { return sha256(salt + p); }));
          }
          answerRows.push({ mission_id: id, step_index: a.step_index, salt: salt, hashes: hashes });
          count++;
        }
      }
      if (answerRows.length) {
        var ar = await sb.from("mission_answers").upsert(answerRows, { onConflict: "mission_id,step_index" }).select("mission_id");
        if (ar.error) throw ar.error;
      }
      for (i = 0; i < rows.length; i++) {
        var keep = rows[i].answers.map(function (x) { return x.step_index; }), q = sb.from("mission_answers").delete().eq("mission_id", ids[rows[i].mission.slug]);
        if (keep.length) q = q.not("step_index", "in", "(" + keep.join(",") + ")");
        var dr = await q;
        if (dr.error) throw dr.error;
      }

      var publish = rows.filter(function (r) { return r.isNew && r.mission.published; }).map(function (r) { return ids[r.mission.slug]; });
      if (publish.length) {
        var pr = await sb.from("missions").update({ published: true }).in("id", publish).select("id");
        if (pr.error) throw pr.error;
      }
      pending = null;
      report("ok", SS.t("adm.ms.done", { n: rows.length, a: count }));
      SS.toast(SS.t("adm.ms.done", { n: rows.length, a: count }), "ok");
    } catch (err) {
      console.error(err);
      var msg = err.message || String(err);
      report("bad", SS.t(stage === 1 ? "adm.ms.saveFail" : "adm.ms.answerFail", { msg: msg }));
      if (pending) $("ms-import").disabled = false;
    } finally {
      busy = false;
      $("ms-check").disabled = false; $("ms-import").textContent = SS.t("adm.ms.import");
      await load();
    }
  }

  /* ------------------------------------------------------------ list */
  function alertBox(msg) {
    $("ms-adm-alert").innerHTML = '<div class="notice bad" style="margin-bottom:14px"><span aria-hidden="true">⚠️</span><span class="grow">' + e(msg) + "</span></div>";
  }
  async function load() {
    if (!data.topics) {
      var t = await sb.from("topics").select("id, slug, name_en, name_az").order("sort_order", { ascending: true });
      if (t.error) alertBox(SS.t("adm.ms.err.topics", { msg: t.error.message }));
      else { data.topics = {}; (t.data || []).forEach(function (x) { data.topics[x.slug] = x; }); }
    }
    var res = await sb.from("missions").select("id, slug, title_en, title_az, icon, topic_id, difficulty, steps, sort_order, published")
      .order("sort_order", { ascending: true }).order("id", { ascending: true });
    if (res.error) { alertBox(SS.t("adm.ms.loadFail", { msg: res.error.message })); return; }
    /* Which answer steps have a saved answer (admins can read mission_answers; it only holds hashes). */
    var a = await sb.from("mission_answers").select("mission_id, step_index");
    data.answers = {};
    if (!a.error) (a.data || []).forEach(function (x) { (data.answers[x.mission_id] = data.answers[x.mission_id] || {})[x.step_index] = true; });
    if (data.topics) $("ms-adm-alert").innerHTML = "";
    data.list = (res.data || []).map(function (m) {
      var steps = Array.isArray(m.steps) ? m.steps : [], qs = [];
      steps.forEach(function (s, i) { if (s && s.type === "answer") qs.push(i); });
      var have = data.answers[m.id] || {};
      return { id: m.id, slug: m.slug, title_en: m.title_en, title_az: m.title_az, icon: m.icon, topic_id: m.topic_id, difficulty: m.difficulty,
        published: m.published, steps: steps.length, qs: qs.length, missing: a.error ? null : qs.filter(function (i) { return !have[i]; }).length };
    });
    data.loaded = true;
    renderList();
  }
  function topicName(id) {
    var t = data.topics && Object.keys(data.topics).map(function (k) { return data.topics[k]; }).filter(function (x) { return x.id === id; })[0];
    return t ? SS.L(t, "name") : "—";
  }
  function renderList() {
    $("rows-miss").innerHTML = data.list.length ? data.list.map(function (m) {
      var ans = !m.qs ? SS.t("adm.ms.ansNone") : m.missing === null ? "?" : m.missing ? SS.t("adm.ms.ansMissing", { n: m.missing }) : SS.t("adm.ms.ansOk");
      return "<tr><td><strong>" + e((m.icon || "🖥️") + " " + m.title_en) + '</strong><div class="small dim">' + e(m.title_az) + ' · <span class="mono">' + e(m.slug) + "</span></div></td>" +
        "<td>" + e(topicName(m.topic_id)) + "</td>" +
        '<td class="small">' + e(SS.t("adm.ms.steps", { n: m.steps, q: m.qs })) + "</td>" +
        '<td class="small">' + e(ans) + "</td>" +
        '<td><span class="badge ' + (m.published ? "mint" : "plain") + '">' + e(SS.t(m.published ? "adm.ms.published" : "adm.ms.draft")) + "</span></td>" +
        '<td class="actions"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap">' +
          '<a class="btn ghost sm" href="missions.html#' + encodeURIComponent(m.slug) + '">' + e(SS.t("adm.ms.view")) + "</a>" +
          '<button class="btn ghost sm" type="button" data-ms-pub="' + m.id + '">' + e(SS.t(m.published ? "adm.ms.unpublish" : "adm.ms.publish")) + "</button>" +
          '<button class="btn sm danger" type="button" data-ms-del="' + m.id + '">' + e(SS.t("adm.ms.delete")) + "</button>" +
        "</div></td></tr>";
    }).join("") : '<tr><td colspan="6" class="dim small">' + e(SS.t("adm.ms.empty")) + "</td></tr>";
  }
  function byId(id) { return data.list.filter(function (m) { return String(m.id) === String(id); })[0]; }

  async function togglePublish(id, btn) {
    var m = byId(id); if (!m) return;
    btn.disabled = true;
    var res = await sb.from("missions").update({ published: !m.published }).eq("id", m.id).select("id");
    if (res.error || !res.data || !res.data.length) { console.error(res.error); SS.toast(SS.t("adm.ms.saveFail", { msg: res.error ? res.error.message : "0 rows" }), "bad"); btn.disabled = false; return; }
    SS.toast(SS.t(m.published ? "adm.ms.unpublishedToast" : "adm.ms.publishedToast"), "ok");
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
    var m = byId(id); if (!m) return;
    var sure = await ask(SS.t("adm.ms.confirmDel", { name: m.title_en }), SS.t("adm.ms.confirmDelSub"));
    if (!sure) { btn.focus(); return; }
    var res = await sb.from("missions").delete().eq("id", m.id).select("id");
    if (res.error || !res.data || !res.data.length) { console.error(res.error); SS.toast(SS.t("adm.ms.saveFail", { msg: res.error ? res.error.message : "0 rows" }), "bad"); return; }
    SS.toast(SS.t("adm.ms.deletedToast"), "ok");
    await load();
  }

  /* ------------------------------------------------------------ events */
  $("ms-check").addEventListener("click", runCheck);
  $("ms-import").addEventListener("click", runImport);
  $("ms-text").addEventListener("input", function () { pending = null; $("ms-import").disabled = true; });
  $("ms-file-btn").addEventListener("click", function () { $("ms-file").click(); });
  $("ms-file").addEventListener("change", function () {
    var f = $("ms-file").files[0]; if (!f) return;
    var reader = new FileReader();
    reader.onload = function () { $("ms-text").value = String(reader.result); $("ms-file-name").textContent = f.name; runCheck(); };
    reader.readAsText(f, "utf-8");
    $("ms-file").value = "";
  });
  $("ms-sample").addEventListener("click", async function () {
    try {
      var r = await fetch("data/samples/missions.json", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      $("ms-text").value = await r.text();
      $("ms-file-name").textContent = "missions.json";
      runCheck();
    } catch (err) { console.error(err); SS.toast(SS.t("adm.ms.sampleFail"), "bad"); }
  });
  $("tab-missions").addEventListener("click", function (ev) {
    var p = ev.target.closest("[data-ms-pub]"), d = ev.target.closest("[data-ms-del]");
    if (p) togglePublish(p.getAttribute("data-ms-pub"), p);
    if (d) remove(d.getAttribute("data-ms-del"), d);
  });

  /* The other admin scripts switch their own tabs; this one shows or hides
     the Missions tab and loads it the first time it is opened. */
  $("adm-tabs").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-tab]"); if (!b) return;
    var on = b.getAttribute("data-tab") === "missions";
    $("tab-missions").hidden = !on;
    if (on && !data.loaded && SS.auth.isAdmin()) load();
  });
  document.addEventListener("langchange", function () {
    if (data.loaded) renderList();
    if (!busy) $("ms-import").textContent = SS.t("adm.ms.import");
    /* Re-word a check result that is still on screen (not a finished import). */
    if ((pending || $("ms-report").querySelector(".notice.bad")) && !busy) runCheck();
  });
})();
