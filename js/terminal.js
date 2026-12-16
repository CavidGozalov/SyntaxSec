/* SyntaxSec — a practice Linux terminal that runs only in the browser (Task 10).
   Nothing here touches the real computer: the "server" is a JSON file system
   kept in memory, and every command is a small JavaScript function.

   Usage:  var t = SS.Terminal.create(hostElement, {
             fs: { user, hostname, home, cwd, groups, sudo, files: { "/path": { … } } },
             terms: Map(slug → term row),      // glossary links in "man"
             onCommand: function (info) {},    // after every line (for mission checks)
             onSubmit: function (answer) {}    // the "submit <answer>" command
           });
   File entry: { "type": "dir" } or { "content": "…" }, plus optional
   "owner", "group", "mode" ("644"), "date" ("Dec 16 09:12").
   Everything printed goes through textContent, so file contents from the
   database are shown as text, never as HTML. */
(function () {
  "use strict";
  var SS = window.SS;

  SS.addStrings({
    en: {
      "term.label": "Terminal command", "term.out": "Terminal output",
      "term.welcome": "Practice terminal. Nothing here touches your real computer. Type help to see the commands.",
      "term.notFound": "{cmd}: command not found. Type help to see the commands you can use.",
      "term.notHere": "{cmd}: not available in this practice terminal.",
      "term.noRedirect": "Redirection and command chains (>, <, ;, &&) aren't available here. Pipes (|) work.",
      "term.noFile": "{cmd}: {path}: No such file or directory",
      "term.isDir": "{cmd}: {path}: Is a directory",
      "term.notDir": "cd: {path}: Not a directory",
      "term.denied": "{cmd}: {path}: Permission denied",
      "term.notOwner": "chmod: changing permissions of '{path}': Operation not permitted",
      "term.badMode": "chmod: invalid mode: '{mode}'",
      "term.missing": "{cmd}: missing operand. Try: man {cmd}",
      "term.sudoNo": "{user} is not in the sudoers file. This incident will be reported.",
      "term.sudoOk": "[sudo] password for {user}: (practice terminal: no password needed)",
      "term.sudoShell": "Interactive root shells are turned off in this practice terminal. Use sudo with one command.",
      "term.exit": "There is nowhere to exit to: this terminal lives in your browser.",
      "term.submitHow": "Usage: submit <your answer>",
      "term.manNone": "No manual entry for {cmd}. Type help to see the commands.",
      "term.manTerm": "📖 Glossary: {term}",
      "term.help.h": "Commands you can use (type man <command> for details):",
      "man.ls": "ls [-l] [-a] [path] — list a folder. -l shows permissions, owner, size and date; -a also shows hidden files (names that start with a dot).",
      "man.cd": "cd [path] — change folder. cd .. goes up one level, cd ~ (or just cd) goes home, cd - goes back.",
      "man.pwd": "pwd — print the folder you are in now (the working directory).",
      "man.cat": "cat file… — print the contents of one or more files.",
      "man.grep": "grep [-i] [-v] [-n] [-c] pattern [file…] — show lines that match a pattern. -i ignores case, -v shows lines that DON'T match, -n adds line numbers, -c only counts. Example: grep \"Failed password\" auth.log",
      "man.find": "find [path] [-name pattern] [-type f|d] [-perm mode] — search for files. -name \"*.sh\" matches names, -perm 777 means exactly 777, -perm -002 means \"at least writable by everyone\".",
      "man.head": "head [-n N] [file] — show the first lines (10 by default).",
      "man.tail": "tail [-n N] [file] — show the last lines (10 by default). Logs grow at the bottom, so tail shows the newest entries.",
      "man.wc": "wc [-l] [-w] [-c] [file] — count lines, words and characters. grep … | wc -l counts matching lines.",
      "man.sort": "sort [-r] [-n] [-u] — sort lines. -r reverses, -n sorts numbers, -u removes repeats.",
      "man.uniq": "uniq [-c] — remove repeated lines that are next to each other. -c counts them. Usually used after sort: … | sort | uniq -c",
      "man.echo": "echo text — print text.",
      "man.whoami": "whoami — print the user you are logged in as.",
      "man.id": "id — print your user and the groups you belong to. Groups decide which files you may read.",
      "man.hostname": "hostname — print the name of this server.",
      "man.chmod": "chmod mode file — change who may read (r), write (w) and run (x) a file. 750 = owner rwx, group r-x, others nothing. Symbolic works too: chmod o-w file removes write for others. Only the owner (or root) may do this.",
      "man.sudo": "sudo command — run one command as root (the administrator). Only users listed in the sudoers file may use it, and every use is logged.",
      "man.history": "history — list the commands you typed. The ↑ and ↓ keys bring them back.",
      "man.clear": "clear — clear the screen (or press Ctrl+L).",
      "man.help": "help — list the commands.",
      "man.man": "man command — show a short explanation of a command.",
      "man.submit": "submit answer — send your answer for the current mission question.",
      "man.pipe": "Pipes: command1 | command2 sends the output of the first command into the second, e.g. cat auth.log | grep Failed | wc -l"
    },
    az: {
      "term.label": "Terminal əmri", "term.out": "Terminal çıxışı",
      "term.welcome": "Məşq terminalı. Buradakı heç nə real kompüterinizə toxunmur. Əmrləri görmək üçün help yazın.",
      "term.notFound": "{cmd}: əmr tapılmadı. İstifadə edə biləcəyiniz əmrləri görmək üçün help yazın.",
      "term.notHere": "{cmd}: bu məşq terminalında mövcud deyil.",
      "term.noRedirect": "Yönləndirmə və əmr zəncirləri (>, <, ;, &&) burada işləmir. Pipe (|) işləyir.",
      "term.noFile": "{cmd}: {path}: Belə fayl və ya qovluq yoxdur",
      "term.isDir": "{cmd}: {path}: Bu, qovluqdur",
      "term.notDir": "cd: {path}: Qovluq deyil",
      "term.denied": "{cmd}: {path}: İcazə yoxdur",
      "term.notOwner": "chmod: '{path}' icazələrini dəyişmək: əməliyyata icazə verilmir",
      "term.badMode": "chmod: yanlış rejim: '{mode}'",
      "term.missing": "{cmd}: operand çatışmır. Sınayın: man {cmd}",
      "term.sudoNo": "{user} sudoers faylında yoxdur. Bu hadisə barədə məlumat veriləcək.",
      "term.sudoOk": "[sudo] {user} üçün parol: (məşq terminalı: parol lazım deyil)",
      "term.sudoShell": "Bu məşq terminalında interaktiv root shell söndürülüb. sudo-nu bir əmrlə istifadə edin.",
      "term.exit": "Çıxmağa yer yoxdur: bu terminal brauzerinizdə yaşayır.",
      "term.submitHow": "İstifadə: submit <cavabınız>",
      "term.manNone": "{cmd} üçün təlimat yoxdur. Əmrləri görmək üçün help yazın.",
      "term.manTerm": "📖 Lüğət: {term}",
      "term.help.h": "İstifadə edə biləcəyiniz əmrlər (ətraflı üçün man <əmr> yazın):",
      "man.ls": "ls [-l] [-a] [yol] — qovluğun siyahısı. -l icazələri, sahibi, ölçünü və tarixi göstərir; -a gizli faylları da göstərir (adı nöqtə ilə başlayanlar).",
      "man.cd": "cd [yol] — qovluğu dəyiş. cd .. bir səviyyə yuxarı, cd ~ (və ya sadəcə cd) ev qovluğuna, cd - geri qaytarır.",
      "man.pwd": "pwd — hazırda olduğunuz qovluğu (iş qovluğunu) göstərir.",
      "man.cat": "cat fayl… — bir və ya bir neçə faylın məzmununu göstərir.",
      "man.grep": "grep [-i] [-v] [-n] [-c] nümunə [fayl…] — nümunəyə uyğun sətirləri göstərir. -i böyük-kiçik hərfə baxmır, -v uyğun GƏLMƏYƏN sətirləri göstərir, -n sətir nömrələrini əlavə edir, -c yalnız sayır. Nümunə: grep \"Failed password\" auth.log",
      "man.find": "find [yol] [-name nümunə] [-type f|d] [-perm rejim] — fayl axtarır. -name \"*.sh\" adlara uyğunlaşır, -perm 777 dəqiq 777 deməkdir, -perm -002 isə \"ən azı hamı tərəfindən yazıla bilən\" deməkdir.",
      "man.head": "head [-n N] [fayl] — ilk sətirləri göstərir (standart olaraq 10).",
      "man.tail": "tail [-n N] [fayl] — son sətirləri göstərir (standart olaraq 10). Jurnallar aşağıya doğru böyüyür, ona görə tail ən yeni qeydləri göstərir.",
      "man.wc": "wc [-l] [-w] [-c] [fayl] — sətirləri, sözləri və simvolları sayır. grep … | wc -l uyğun sətirləri sayır.",
      "man.sort": "sort [-r] [-n] [-u] — sətirləri sıralayır. -r tərsinə, -n ədəd kimi sıralayır, -u təkrarları silir.",
      "man.uniq": "uniq [-c] — yan-yana təkrarlanan sətirləri silir. -c onları sayır. Adətən sort-dan sonra: … | sort | uniq -c",
      "man.echo": "echo mətn — mətni çap edir.",
      "man.whoami": "whoami — hansı istifadəçi ilə daxil olduğunuzu göstərir.",
      "man.id": "id — istifadəçinizi və aid olduğunuz qrupları göstərir. Hansı faylları oxuya biləcəyinizi qruplar müəyyən edir.",
      "man.hostname": "hostname — bu serverin adını göstərir.",
      "man.chmod": "chmod rejim fayl — faylı kimin oxuya (r), yaza (w) və işə sala (x) biləcəyini dəyişir. 750 = sahib rwx, qrup r-x, digərləri heç nə. Simvolik yazılış da işləyir: chmod o-w fayl digərlərinin yazma icazəsini götürür. Bunu yalnız sahib (və ya root) edə bilər.",
      "man.sudo": "sudo əmr — bir əmri root (administrator) kimi icra edir. Yalnız sudoers faylında olan istifadəçilər istifadə edə bilər və hər istifadə jurnala yazılır.",
      "man.history": "history — yazdığınız əmrlərin siyahısı. ↑ və ↓ düymələri onları geri gətirir.",
      "man.clear": "clear — ekranı təmizləyir (və ya Ctrl+L basın).",
      "man.help": "help — əmrlərin siyahısı.",
      "man.man": "man əmr — əmrin qısa izahını göstərir.",
      "man.submit": "submit cavab — cari missiya sualına cavabınızı göndərir.",
      "man.pipe": "Pipe: əmr1 | əmr2 birinci əmrin çıxışını ikinciyə ötürür, məsələn: cat auth.log | grep Failed | wc -l"
    }
  });

  var COMMANDS = ["ls", "cd", "pwd", "cat", "grep", "find", "head", "tail", "wc", "sort", "uniq", "echo", "whoami", "id", "hostname", "chmod", "sudo", "history", "clear", "help", "man", "submit"];
  /* Glossary slug for each command's manual page (shown only if the term exists). */
  var MAN_TERM = { ls: "file-permissions", chmod: "file-permissions", sudo: "least-privilege", grep: "log-file", tail: "log-file", find: "file-permissions", id: "least-privilege" };
  var NOT_HERE = ["rm", "mv", "cp", "touch", "mkdir", "rmdir", "nano", "vi", "vim", "ssh", "scp", "curl", "wget", "ping", "apt", "apt-get", "yum", "kill", "ps", "top", "chown", "su", "passwd", "useradd", "nc", "python", "python3", "bash", "sh"];
  var MAX_LINES = 600;

  /* ------------------------------------------------------------ paths */
  function parent(p) { if (p === "/") return null; var i = p.lastIndexOf("/"); return i <= 0 ? "/" : p.slice(0, i); }
  function base(p) { return p === "/" ? "/" : p.slice(p.lastIndexOf("/") + 1); }

  /* ------------------------------------------------------------ the terminal */
  function create(host, opts) {
    var fs = opts.fs || {}, user = fs.user || "analyst", home = fs.home || "/home/" + user;
    var groups = (fs.groups && fs.groups.length ? fs.groups : [user]).slice();
    var files = new Map(), cwd = "/", prev = null, hist = [], hpos = 0, draft = "";

    /* Build the file system; folders that are only implied get created. */
    function add(path, e) {
      var p = path, dir = parent(p);
      while (dir && !files.has(dir)) { files.set(dir, { type: "dir", owner: "root", group: "root", mode: "755" }); dir = parent(dir); }
      files.set(p, e);
    }
    files.set("/", { type: "dir", owner: "root", group: "root", mode: "755" });
    Object.keys(fs.files || {}).forEach(function (k) {
      var src = fs.files[k] || {}, p = resolve(k, "/");
      if (p === "/") return;
      var isDir = src.type === "dir";
      add(p, { type: isDir ? "dir" : "file", content: isDir ? "" : String(src.content || ""), owner: src.owner || "root",
        group: src.group || src.owner || "root", mode: /^[0-7]{3}$/.test(String(src.mode || "")) ? String(src.mode) : isDir ? "755" : "644",
        date: src.date || "Dec 16 09:12" });
    });
    if (!files.has(home)) add(home, { type: "dir", owner: user, group: user, mode: "750" });
    cwd = resolve(fs.cwd || home, "/");
    if (!files.has(cwd) || files.get(cwd).type !== "dir") cwd = home;

    function resolve(p, from) {
      p = String(p || "");
      if (p === "~" || p.indexOf("~/") === 0) p = home + p.slice(1);
      var parts = (p.charAt(0) === "/" ? p : (from || cwd) + "/" + p).split("/"), out = [];
      parts.forEach(function (s) { if (!s || s === ".") return; if (s === "..") out.pop(); else out.push(s); });
      return "/" + out.join("/");
    }
    function show(p) { return p === home ? "~" : p.indexOf(home + "/") === 0 ? "~" + p.slice(home.length) : p; }
    function can(e, bit, asRoot) {
      if (asRoot || user === "root") return true;
      var m = e.mode, d = e.owner === user ? m[0] : groups.indexOf(e.group) !== -1 ? m[1] : m[2];
      return (parseInt(d, 8) & bit) !== 0;
    }
    function rwx(e) {
      var s = e.type === "dir" ? "d" : "-";
      e.mode.split("").forEach(function (d) { var n = parseInt(d, 8); s += (n & 4 ? "r" : "-") + (n & 2 ? "w" : "-") + (n & 1 ? "x" : "-"); });
      return s;
    }
    function kids(dir) {
      var out = [];
      files.forEach(function (e, p) { if (p !== "/" && parent(p) === dir) out.push(p); });
      return out.sort(function (a, b) { return base(a).replace(/^\./, "").localeCompare(base(b).replace(/^\./, "")); });
    }

    /* ---------------------------------------------------------- screen */
    host.innerHTML = "";
    host.classList.add("term");
    var out = document.createElement("div");
    out.className = "term-out"; out.setAttribute("role", "log"); out.setAttribute("aria-live", "polite");
    out.setAttribute("aria-label", SS.t("term.out")); out.tabIndex = 0;
    var row = document.createElement("form");
    row.className = "term-row"; row.setAttribute("autocomplete", "off");
    var ps = document.createElement("span"); ps.className = "term-ps"; ps.setAttribute("aria-hidden", "true");
    var input = document.createElement("input");
    input.type = "text"; input.className = "term-in"; input.spellcheck = false;
    input.setAttribute("autocapitalize", "off"); input.setAttribute("autocorrect", "off"); input.setAttribute("enterkeyhint", "send");
    input.setAttribute("aria-label", SS.t("term.label"));
    row.appendChild(ps); row.appendChild(input);
    host.appendChild(out); host.appendChild(row);

    function prompt() { return user + "@" + (fs.hostname || "server") + ":" + show(cwd) + "$"; }
    function paintPrompt() { ps.textContent = prompt(); }
    function print(text, cls) {
      String(text).split("\n").forEach(function (line) {
        var d = document.createElement("div");
        d.className = "term-line" + (cls ? " " + cls : "");
        d.textContent = line === "" ? " " : line;
        out.appendChild(d);
      });
      trim();
    }
    function printLink(text, href) {
      var d = document.createElement("div"), a = document.createElement("a");
      d.className = "term-line"; a.href = href; a.textContent = text; d.appendChild(a); out.appendChild(d); trim();
    }
    function trim() { while (out.childNodes.length > MAX_LINES) out.removeChild(out.firstChild); out.scrollTop = out.scrollHeight; }

    /* ---------------------------------------------------------- parsing */
    /* Splits a line into commands (by |) and words, keeping quoted text together. */
    function parse(line) {
      var cmds = [[]], word = "", inWord = false, q = null, i, c;
      for (i = 0; i < line.length; i++) {
        c = line[i];
        if (q) { if (c === q) q = null; else if (c === "\\" && q === '"' && i + 1 < line.length) word += line[++i]; else word += c; continue; }
        if (c === "'" || c === '"') { q = c; inWord = true; continue; }
        if (c === "\\" && i + 1 < line.length) { word += line[++i]; inWord = true; continue; }
        if (c === "|") { if (line[i + 1] === "|") return { error: "term.noRedirect" }; if (inWord) cmds[cmds.length - 1].push(word); word = ""; inWord = false; cmds.push([]); continue; }
        if (c === ">" || c === "<" || c === ";" || (c === "&" && line[i + 1] === "&")) return { error: "term.noRedirect" };
        if (/\s/.test(c)) { if (inWord) cmds[cmds.length - 1].push(word); word = ""; inWord = false; continue; }
        word += c; inWord = true;
      }
      if (inWord) cmds[cmds.length - 1].push(word);
      return { cmds: cmds.filter(function (x) { return x.length; }) };
    }
    /* "-la" "-n" "5" "file" → { flags: "la", n: 5, rest: ["file"] } */
    function opts2(args, withValue) {
      var flags = "", vals = {}, rest = [], i;
      for (i = 0; i < args.length; i++) {
        var a = args[i];
        if (a.length > 1 && a[0] === "-" && !/^-\d/.test(a) || (/^-\d+$/.test(a) && withValue && withValue.num)) {
          if (/^-\d+$/.test(a)) { vals.n = parseInt(a.slice(1), 10); continue; }
          for (var j = 1; j < a.length; j++) {
            var f = a[j];
            if (withValue && withValue[f]) { vals[f] = a.slice(j + 1) || args[++i]; break; }
            flags += f;
          }
        } else rest.push(a);
      }
      return { flags: flags, vals: vals, rest: rest };
    }

    /* ---------------------------------------------------------- commands */
    var read = new Set(), used = [];
    function getFile(cmd, p, asRoot) {
      var path = resolve(p), e = files.get(path);
      if (!e) return { err: SS.t("term.noFile", { cmd: cmd, path: p }) };
      if (e.type === "dir") return { err: SS.t("term.isDir", { cmd: cmd, path: p }) };
      if (!can(e, 4, asRoot)) return { err: SS.t("term.denied", { cmd: cmd, path: p }) };
      read.add(path);
      return { lines: e.content.replace(/\n$/, "").split("\n"), path: path };
    }
    /* Reads the files named in args, or the piped input when there are none. */
    function inputs(cmd, names, stdin, asRoot, res) {
      if (!names.length) return [{ name: null, lines: stdin || [] }];
      return names.map(function (n) {
        var f = getFile(cmd, n, asRoot);
        if (f.err) { res.err.push(f.err); return null; }
        return { name: n, lines: f.lines };
      }).filter(Boolean);
    }
    function glob(pattern) {
      return new RegExp("^" + pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$");
    }

    var RUN = {
      pwd: function (a, s, r) { r.out.push(cwd); },
      whoami: function (a, s, r, root) { r.out.push(root ? "root" : user); },
      hostname: function (a, s, r) { r.out.push(fs.hostname || "server"); },
      id: function (a, s, r, root) {
        if (root) { r.out.push("uid=0(root) gid=0(root) groups=0(root)"); return; }
        r.out.push("uid=1001(" + user + ") gid=1001(" + groups[0] + ") groups=" + groups.map(function (g, i) { return (1001 + i) + "(" + g + ")"; }).join(","));
      },
      echo: function (a, s, r) { r.out.push(a.join(" ")); },
      cd: function (a, s, r, root) {
        var t = a[0] === undefined ? home : a[0] === "-" ? (prev || cwd) : a[0], p = resolve(t), e = files.get(p);
        if (!e) { r.err.push(SS.t("term.noFile", { cmd: "cd", path: t })); return; }
        if (e.type !== "dir") { r.err.push(SS.t("term.notDir", { path: t })); return; }
        if (!can(e, 1, root)) { r.err.push(SS.t("term.denied", { cmd: "cd", path: t })); return; }
        if (a[0] === "-") r.out.push(p);
        prev = cwd; cwd = p;
      },
      ls: function (a, s, r, root) {
        var o = opts2(a), long = o.flags.indexOf("l") !== -1, all = o.flags.indexOf("a") !== -1;
        var targets = o.rest.length ? o.rest : ["."];
        targets.forEach(function (t, ti) {
          var p = resolve(t), e = files.get(p);
          if (!e) { r.err.push(SS.t("term.noFile", { cmd: "ls", path: t })); return; }
          var list;
          if (e.type === "dir") {
            if (!can(e, 4, root)) { r.err.push(SS.t("term.denied", { cmd: "ls", path: t })); return; }
            list = kids(p).filter(function (k) { return all || base(k)[0] !== "."; }).map(function (k) { return { name: base(k), e: files.get(k) }; });
            if (all) list = [{ name: ".", e: e }, { name: "..", e: files.get(parent(p) || "/") }].concat(list);
            if (targets.length > 1) r.out.push((ti ? "\n" : "") + t + ":");
          } else list = [{ name: t, e: e }];
          if (long) {
            if (e.type === "dir") r.out.push("total " + list.length * 4);
            list.forEach(function (x) {
              var size = x.e.type === "dir" ? 4096 : x.e.content.length;
              r.out.push(rwx(x.e) + " 1 " + pad(x.e.owner, 8) + " " + pad(x.e.group, 8) + " " + lpad(String(size), 6) + " " + (x.e.date || "Dec 16 09:12") + " " + x.name + (x.e.type === "dir" && x.name !== "." && x.name !== ".." ? "/" : ""));
            });
          } else if (list.length) r.out.push(list.map(function (x) { return x.name + (x.e.type === "dir" && x.name !== "." && x.name !== ".." ? "/" : ""); }).join("  "));
        });
      },
      cat: function (a, s, r, root) {
        if (!a.length) { r.out = r.out.concat(s || []); return; }
        a.forEach(function (n) { var f = getFile("cat", n, root); if (f.err) r.err.push(f.err); else r.out = r.out.concat(f.lines); });
      },
      head: function (a, s, r, root) { headTail("head", a, s, r, root); },
      tail: function (a, s, r, root) { headTail("tail", a, s, r, root); },
      grep: function (a, s, r, root) {
        var o = opts2(a, { e: true });
        var pat = o.vals.e !== undefined ? o.vals.e : o.rest.shift();
        if (pat === undefined) { r.err.push(SS.t("term.missing", { cmd: "grep" })); return; }
        var re, ci = o.flags.indexOf("i") !== -1;
        try { re = new RegExp(pat, ci ? "i" : ""); } catch (x) { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), ci ? "i" : ""); }
        var ins = inputs("grep", o.rest, s, root, r), many = ins.length > 1;
        ins.forEach(function (f) {
          var count = 0;
          f.lines.forEach(function (line, i) {
            var hit = re.test(line) !== (o.flags.indexOf("v") !== -1);
            if (!hit) return;
            count++;
            if (o.flags.indexOf("c") === -1) r.out.push((many ? f.name + ":" : "") + (o.flags.indexOf("n") !== -1 ? (i + 1) + ":" : "") + line);
          });
          if (o.flags.indexOf("c") !== -1) r.out.push((many ? f.name + ":" : "") + count);
        });
      },
      wc: function (a, s, r, root) {
        var o = opts2(a), ins = inputs("wc", o.rest, s, root, r), f = o.flags || "lwc";
        ins.forEach(function (x) {
          var text = x.lines.join("\n"), parts = [];
          if (f.indexOf("l") !== -1) parts.push(lpad(String(x.lines.length && !(x.lines.length === 1 && x.lines[0] === "") ? x.lines.length : 0), 4));
          if (f.indexOf("w") !== -1) parts.push(lpad(String((text.match(/\S+/g) || []).length), 5));
          if (f.indexOf("c") !== -1) parts.push(lpad(String(text.length + (x.lines.length ? 1 : 0)), 6));
          r.out.push(parts.join(" ") + (x.name ? " " + x.name : ""));
        });
      },
      sort: function (a, s, r, root) {
        var o = opts2(a), lines = [];
        inputs("sort", o.rest, s, root, r).forEach(function (x) { lines = lines.concat(x.lines); });
        lines.sort(o.flags.indexOf("n") !== -1 ? function (x, y) { return (parseFloat(x) || 0) - (parseFloat(y) || 0); } : function (x, y) { return x < y ? -1 : x > y ? 1 : 0; });
        if (o.flags.indexOf("r") !== -1) lines.reverse();
        if (o.flags.indexOf("u") !== -1) lines = lines.filter(function (x, i) { return i === 0 || x !== lines[i - 1]; });
        r.out = r.out.concat(lines);
      },
      uniq: function (a, s, r, root) {
        var o = opts2(a), lines = [];
        inputs("uniq", o.rest, s, root, r).forEach(function (x) { lines = lines.concat(x.lines); });
        var groups2 = [];
        lines.forEach(function (x) { var g = groups2[groups2.length - 1]; if (g && g.t === x) g.n++; else groups2.push({ t: x, n: 1 }); });
        groups2.forEach(function (g) { r.out.push(o.flags.indexOf("c") !== -1 ? lpad(String(g.n), 7) + " " + g.t : g.t); });
      },
      find: function (a, s, r, root) {
        var start = a[0] && a[0][0] !== "-" ? a.shift() : ".", p = resolve(start), name = null, type = null, perm = null;
        for (var i = 0; i < a.length; i++) {
          if (a[i] === "-name" || a[i] === "-iname") { name = glob(a[++i] || ""); if (a[i - 1] === "-iname") name = new RegExp(name.source, "i"); }
          else if (a[i] === "-type") type = a[++i];
          else if (a[i] === "-perm") perm = a[++i] || "";
        }
        if (!files.has(p)) { r.err.push(SS.t("term.noFile", { cmd: "find", path: start })); return; }
        var shown = start.replace(/\/$/, "") || "/";
        function label(x) { return x === p ? shown : (shown === "/" ? "" : shown) + x.slice(p === "/" ? 0 : p.length); }
        var all = [p];
        files.forEach(function (e, x) { if (x !== p && (p === "/" || x.indexOf(p + "/") === 0)) all.push(x); });
        all.sort().forEach(function (x) {
          var e = files.get(x);
          if (type && ((type === "f") !== (e.type === "file"))) return;
          if (name && !name.test(base(x))) return;
          if (perm !== null) {
            var want = parseInt(perm.replace(/^[-\/]/, ""), 8), have = parseInt(e.mode, 8);
            if (isNaN(want)) return;
            if (perm[0] === "-" ? (have & want) !== want : perm[0] === "/" ? (have & want) === 0 : have !== want) return;
          }
          r.out.push(label(x));
        });
      },
      chmod: function (a, s, r, root) {
        if (a.length < 2) { r.err.push(SS.t("term.missing", { cmd: "chmod" })); return; }
        var mode = a[0];
        a.slice(1).forEach(function (t) {
          var p = resolve(t), e = files.get(p);
          if (!e) { r.err.push(SS.t("term.noFile", { cmd: "chmod", path: t })); return; }
          if (!root && user !== "root" && e.owner !== user) { r.err.push(SS.t("term.notOwner", { path: t })); return; }
          var next = applyMode(e.mode, mode);
          if (next === null) { r.err.push(SS.t("term.badMode", { mode: mode })); return; }
          e.mode = next;
        });
      },
      history: function (a, s, r) { hist.forEach(function (h, i) { r.out.push(lpad(String(i + 1), 4) + "  " + h); }); },
      help: function (a, s, r) {
        r.out.push(SS.t("term.help.h"));
        r.out.push("  " + COMMANDS.join("  "));
        r.out.push(SS.t("man.pipe"));
      },
      man: function (a, s, r) {
        var c = a[0];
        if (!c) { r.err.push(SS.t("term.missing", { cmd: "man" })); return; }
        var key = "man." + c, txt = SS.t(key);
        if (txt === key) { r.err.push(SS.t("term.manNone", { cmd: c })); return; }
        r.out.push(txt);
        var slug = MAN_TERM[c], term = slug && opts.terms && opts.terms.get(slug);
        if (term) r.links.push({ text: SS.t("term.manTerm", { term: SS.L(term, "term") }), href: "term-detail.html?id=" + encodeURIComponent(slug) });
      },
      submit: function (a, s, r) {
        var ans = a.join(" ").trim();
        if (!ans) { r.err.push(SS.t("term.submitHow")); return; }
        r.submit = ans;
      }
    };
    function headTail(cmd, a, s, r, root) {
      var o = opts2(a, { n: true, num: true }), n = parseInt(o.vals.n, 10);
      if (isNaN(n)) n = 10;
      var ins = inputs(cmd, o.rest, s, root, r);
      ins.forEach(function (f, i) {
        if (ins.length > 1) r.out.push((i ? "\n" : "") + "==> " + f.name + " <==");
        r.out = r.out.concat(cmd === "head" ? f.lines.slice(0, n) : f.lines.slice(Math.max(0, f.lines.length - n)));
      });
    }
    function applyMode(cur, mode) {
      if (/^[0-7]{3}$/.test(mode)) return mode;
      if (/^0[0-7]{3}$/.test(mode)) return mode.slice(1);
      var bits = cur.split("").map(function (d) { return parseInt(d, 8); }), ok = true;
      mode.split(",").forEach(function (part) {
        var m = /^([ugoa]*)([+\-=])([rwx]*)$/.exec(part);
        if (!m) { ok = false; return; }
        var who = m[1] || "a", val = (m[3].indexOf("r") !== -1 ? 4 : 0) | (m[3].indexOf("w") !== -1 ? 2 : 0) | (m[3].indexOf("x") !== -1 ? 1 : 0);
        [["u", 0], ["g", 1], ["o", 2]].forEach(function (w) {
          if (who.indexOf("a") === -1 && who.indexOf(w[0]) === -1) return;
          bits[w[1]] = m[2] === "+" ? bits[w[1]] | val : m[2] === "-" ? bits[w[1]] & ~val : val;
        });
      });
      return ok ? bits.join("") : null;
    }
    function pad(s, n) { s = String(s); return s.length >= n ? s : s + new Array(n - s.length + 1).join(" "); }
    function lpad(s, n) { s = String(s); return s.length >= n ? s : new Array(n - s.length + 1).join(" ") + s; }

    /* ---------------------------------------------------------- running */
    function run(line) {
      print(prompt() + " " + line, "term-cmd");
      line = line.trim();
      if (!line) return;
      if (hist[hist.length - 1] !== line) hist.push(line);
      if (hist.length > 200) hist.shift();
      read = new Set(); used = [];
      var parsed = parse(line);
      if (parsed.error) { print(SS.t(parsed.error), "term-err"); return; }
      var stdin = null, res = null;
      for (var i = 0; i < parsed.cmds.length; i++) {
        var words = parsed.cmds[i], name = words[0], args = words.slice(1), root = false;
        if (name === "sudo") {
          if (!args.length) { print(SS.t("term.missing", { cmd: "sudo" }), "term-err"); return; }
          if (!fs.sudo) { print(SS.t("term.sudoNo", { user: user }), "term-err"); used.push({ name: "sudo", flags: "", args: args }); report(line); return; }
          if (args[0] === "su" || args[0] === "-i" || args[0] === "-s" || args[0] === "bash" || args[0] === "sh") { print(SS.t("term.sudoShell"), "term-err"); return; }
          print(SS.t("term.sudoOk", { user: user }), "term-dim");
          used.push({ name: "sudo", flags: "", args: args.slice() });
          name = args[0]; args = args.slice(1); root = true;
        }
        if (name === "clear") { out.innerHTML = ""; return; }
        if (name === "exit" || name === "logout") { print(SS.t("term.exit"), "term-dim"); return; }
        used.push({ name: name, flags: opts2(args).flags, args: args, root: root });
        if (!RUN[name]) {
          print(SS.t(NOT_HERE.indexOf(name) !== -1 ? "term.notHere" : "term.notFound", { cmd: name }), "term-err");
          report(line); return;
        }
        res = { out: [], err: [], links: [], submit: null };
        RUN[name](args, stdin, res, root);
        res.err.forEach(function (x) { print(x, "term-err"); });
        stdin = res.out;
      }
      if (res) {
        if (res.out.length) print(res.out.join("\n"));
        res.links.forEach(function (l) { printLink(l.text, l.href); });
        if (res.submit !== null && opts.onSubmit) opts.onSubmit(res.submit);
      }
      report(line);
    }
    function report(line) {
      if (opts.onCommand) opts.onCommand({ line: line, cmds: used.slice(), read: new Set(read), cwd: cwd });
    }

    row.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var v = input.value; input.value = ""; hpos = hist.length + 1; draft = "";
      run(v); hpos = hist.length; paintPrompt();
    });
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowUp") {
        if (!hist.length) return; ev.preventDefault();
        if (hpos >= hist.length) draft = input.value;
        hpos = Math.max(0, hpos - 1); input.value = hist[hpos];
      } else if (ev.key === "ArrowDown") {
        ev.preventDefault();
        hpos = Math.min(hist.length, hpos + 1); input.value = hpos >= hist.length ? draft : hist[hpos];
      } else if (ev.key === "l" && ev.ctrlKey) { ev.preventDefault(); out.innerHTML = ""; }
      else if (ev.key === "Tab" && !ev.shiftKey) {
        /* Tab completes the last word to a file or folder name, when there is one match. */
        var m = /(\S*)$/.exec(input.value), w = m ? m[1] : "";
        if (!w && input.value.trim() === "") return;
        ev.preventDefault();
        var dirPart = w.indexOf("/") !== -1 ? w.slice(0, w.lastIndexOf("/") + 1) : "", stem = w.slice(dirPart.length);
        var dir = resolve(dirPart || "."), hits = kids(dir).map(base).filter(function (n) { return n.indexOf(stem) === 0 && (stem[0] === "." || n[0] !== "."); });
        if (hits.length === 1) {
          var full = resolve(dirPart + hits[0]);
          input.value = input.value.slice(0, input.value.length - w.length) + dirPart + hits[0] + (files.get(full).type === "dir" ? "/" : " ");
        } else if (hits.length > 1) print(hits.join("  "), "term-dim");
      }
    });
    host.addEventListener("click", function (ev) {
      if (ev.target.closest("a") || (window.getSelection && String(window.getSelection()))) return;
      input.focus({ preventScroll: true });
    });

    paintPrompt();
    print(SS.t("term.welcome"), "term-dim");

    return {
      run: function (line) { run(line); paintPrompt(); },
      focus: function () { input.focus(); },
      cwd: function () { return cwd; },
      stat: function (p) { var e = files.get(resolve(p, "/")); return e ? { type: e.type, mode: e.mode, owner: e.owner, group: e.group } : null; },
      print: print,
      relabel: function () { input.setAttribute("aria-label", SS.t("term.label")); out.setAttribute("aria-label", SS.t("term.out")); }
    };
  }

  SS.Terminal = { create: create };
})();
