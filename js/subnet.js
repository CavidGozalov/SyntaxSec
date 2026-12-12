/* SyntaxSec — subnet-trainer.html (Task 7).
   Part 1: a CIDR calculator with a colour-coded binary view, and free practice
   that runs only in the browser and saves nothing.
   Questions are plain objects { type, params, options, answer } so the ranked
   rounds (checked by the database, Task 7 part 3) can reuse the same display.
   IPv4 only. Addresses are kept as unsigned 32-bit numbers (">>> 0"). */
(function () {
  "use strict";
  var SS = window.SS, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "sn.title": "Subnet Trainer", "sn.h1": "Subnet Trainer",
      "sn.lead": "Take an IPv4 network apart bit by bit, then practise until subnetting feels easy.",
      "sn.calcH": "CIDR calculator",
      "sn.calcP": "Type an IPv4 address and a prefix length. You can also type both at once, like 192.168.1.77/26.",
      "sn.ip": "IP address", "sn.prefix": "Prefix length", "sn.try": "Try:",
      "sn.errIp": "That is not a valid IPv4 address: use four numbers from 0 to 255, like 192.168.1.10.",
      "sn.errPrefix": "The prefix length must be a whole number from 0 to 32.",
      "sn.r.network": "Network address", "sn.r.broadcast": "Broadcast address",
      "sn.r.first": "First usable host", "sn.r.last": "Last usable host",
      "sn.r.hosts": "Usable hosts", "sn.r.total": "Total addresses",
      "sn.r.mask": "Subnet mask", "sn.r.wildcard": "Wildcard mask", "sn.r.type": "Address type",
      "sn.r.p31": "/31 is used for point-to-point links: both addresses are hosts (RFC 3021).",
      "sn.r.p32": "/32 is a single address, often used for one host or a loopback.",
      "sn.t.private": "Private (RFC 1918): used inside homes and companies, not on the internet",
      "sn.t.public": "Public: reachable on the internet",
      "sn.t.loopback": "Loopback: this same device (127.0.0.1)",
      "sn.t.linklocal": "Link-local: picked automatically when no DHCP server answers",
      "sn.t.cgnat": "Shared address space (carrier-grade NAT)",
      "sn.t.multicast": "Multicast: one sender, many receivers",
      "sn.t.thisnet": "“This network” (0.0.0.0/8): not used as a real address",
      "sn.t.broadcast": "Limited broadcast: every device on the local network",
      "sn.t.reserved": "Reserved for future use",
      "sn.t.doc": "Documentation example range: never used on real networks",
      "sn.binH": "In binary",
      "sn.binP": "The prefix length is the number of network bits. The network bits say which network this is; the host bits number the devices inside it.",
      "sn.netBits": "Network bits", "sn.hostBits": "Host bits",
      "sn.b.ip": "IP", "sn.b.mask": "Mask", "sn.b.network": "Network", "sn.b.broadcast": "Broadcast",
      "sn.prH": "Free practice",
      "sn.prP": "Unlimited questions with instant feedback. Nothing is saved: this is for learning. Tip: press 1–4 to answer and Enter for the next question.",
      "sn.session": "This session:",
      "sn.q.inNet": "Is {ip} in the network {net}?",
      "sn.q.hosts": "How many usable hosts are in a /{p} network?",
      "sn.q.mask": "What is the subnet mask of /{p}?",
      "sn.q.network": "What is the network address of {ip}/{p}?",
      "sn.q.prefix": "Which prefix length matches the mask {mask}?",
      "sn.yes": "Yes", "sn.no": "No",
      "sn.right": "Correct!", "sn.wrong": "Not quite. The answer is {answer}.",
      "sn.x.inNet": "{net} covers {first} to {last}.",
      "sn.x.hosts": "/{p} leaves {h} host bits: 2^{h} = {total} addresses, minus the network and broadcast addresses = {usable}.",
      "sn.x.hostsSmall": "/{p} is a special case: {usable} usable addresses.",
      "sn.x.mask": "/{p} means {p} one-bits followed by {h} zero-bits: {mask}.",
      "sn.x.network": "Keep the first {p} bits of {ip} and set the other {h} bits to 0: {net}.",
      "sn.x.prefix": "{mask} has {p} one-bits in binary, so it is /{p}.",
      "sn.next": "Next question",
      "sn.lessonH": "How subnetting works",
      "sn.l1": "An IPv4 address is <b>32 bits</b>, written as four numbers from 0 to 255.",
      "sn.l2": "The <b>prefix length</b> (/24, /26 …) says how many bits from the left belong to the network. The rest are host bits.",
      "sn.l3": "A network with <b>h host bits</b> has 2<sup>h</sup> addresses. The first is the <b>network address</b> and the last is the <b>broadcast address</b>, so 2<sup>h</sup> − 2 are left for devices.",
      "sn.l4": "Shortcut: the <b>block size</b> is 256 minus the last non-255 number of the mask. For /26 the mask is 255.255.255.192, so networks start every 256 − 192 = 64 addresses: .0, .64, .128, .192.",
      "sn.ipv6": "IPv4 only for now. IPv6 uses 128-bit addresses written in hexadecimal (like 2001:db8::/32), and the same prefix idea applies. A future version of this trainer will cover it.",
      "sn.topic": "Network defence topic"
    },
    az: {
      "sn.title": "Alt şəbəkə məşqçisi", "sn.h1": "Alt şəbəkə məşqçisi",
      "sn.lead": "IPv4 şəbəkəsini bit-bit ayırın, sonra alt şəbəkələrə bölmək asan gələnə qədər məşq edin.",
      "sn.calcH": "CIDR kalkulyatoru",
      "sn.calcP": "IPv4 ünvanı və prefiks uzunluğunu yazın. Hər ikisini birlikdə də yaza bilərsiniz, məsələn 192.168.1.77/26.",
      "sn.ip": "IP ünvanı", "sn.prefix": "Prefiks uzunluğu", "sn.try": "Sınayın:",
      "sn.errIp": "Bu düzgün IPv4 ünvanı deyil: 0-dan 255-ə qədər dörd rəqəm yazın, məsələn 192.168.1.10.",
      "sn.errPrefix": "Prefiks uzunluğu 0-dan 32-yə qədər tam ədəd olmalıdır.",
      "sn.r.network": "Şəbəkə ünvanı", "sn.r.broadcast": "Yayım (broadcast) ünvanı",
      "sn.r.first": "İlk istifadə oluna bilən host", "sn.r.last": "Son istifadə oluna bilən host",
      "sn.r.hosts": "İstifadə oluna bilən hostlar", "sn.r.total": "Ünvanların ümumi sayı",
      "sn.r.mask": "Alt şəbəkə maskası", "sn.r.wildcard": "Wildcard maskası", "sn.r.type": "Ünvan növü",
      "sn.r.p31": "/31 nöqtədən-nöqtəyə bağlantılar üçün istifadə olunur: hər iki ünvan hostdur (RFC 3021).",
      "sn.r.p32": "/32 tək ünvandır, çox vaxt bir host və ya loopback üçün istifadə olunur.",
      "sn.t.private": "Özəl (RFC 1918): evlərdə və şirkətlərdə istifadə olunur, internetdə yox",
      "sn.t.public": "İctimai: internetdən əlçatandır",
      "sn.t.loopback": "Loopback: həmin cihazın özü (127.0.0.1)",
      "sn.t.linklocal": "Link-local: heç bir DHCP serveri cavab vermədikdə avtomatik seçilir",
      "sn.t.cgnat": "Paylaşılan ünvan sahəsi (provayder səviyyəsində NAT)",
      "sn.t.multicast": "Multicast: bir göndərən, çoxlu qəbul edən",
      "sn.t.thisnet": "“Bu şəbəkə” (0.0.0.0/8): real ünvan kimi istifadə olunmur",
      "sn.t.broadcast": "Məhdud yayım: yerli şəbəkədəki bütün cihazlar",
      "sn.t.reserved": "Gələcək istifadə üçün ayrılıb",
      "sn.t.doc": "Sənədlər üçün nümunə aralığı: real şəbəkələrdə heç vaxt istifadə olunmur",
      "sn.binH": "İkilik sistemdə",
      "sn.binP": "Prefiks uzunluğu şəbəkə bitlərinin sayıdır. Şəbəkə bitləri bunun hansı şəbəkə olduğunu, host bitləri isə onun içindəki cihazların nömrəsini göstərir.",
      "sn.netBits": "Şəbəkə bitləri", "sn.hostBits": "Host bitləri",
      "sn.b.ip": "IP", "sn.b.mask": "Maska", "sn.b.network": "Şəbəkə", "sn.b.broadcast": "Yayım",
      "sn.prH": "Sərbəst məşq",
      "sn.prP": "Ani rəy ilə limitsiz suallar. Heç nə saxlanılmır: bu, öyrənmək üçündür. İpucu: cavab vermək üçün 1–4, növbəti sual üçün Enter düyməsini basın.",
      "sn.session": "Bu sessiya:",
      "sn.q.inNet": "{ip} ünvanı {net} şəbəkəsinə daxildirmi?",
      "sn.q.hosts": "/{p} şəbəkəsində neçə istifadə oluna bilən host var?",
      "sn.q.mask": "/{p} üçün alt şəbəkə maskası hansıdır?",
      "sn.q.network": "{ip}/{p} üçün şəbəkə ünvanı hansıdır?",
      "sn.q.prefix": "{mask} maskasına hansı prefiks uzunluğu uyğundur?",
      "sn.yes": "Bəli", "sn.no": "Xeyr",
      "sn.right": "Düzdür!", "sn.wrong": "Tam belə deyil. Cavab: {answer}.",
      "sn.x.inNet": "{net} şəbəkəsi {first} ünvanından {last} ünvanına qədərdir.",
      "sn.x.hosts": "/{p} {h} host biti saxlayır: 2^{h} = {total} ünvan, şəbəkə və yayım ünvanları çıxılmaqla = {usable}.",
      "sn.x.hostsSmall": "/{p} xüsusi haldır: {usable} istifadə oluna bilən ünvan.",
      "sn.x.mask": "/{p} {p} ədəd bir-bitdən sonra {h} ədəd sıfır-bit deməkdir: {mask}.",
      "sn.x.network": "{ip} ünvanının ilk {p} bitini saxlayın, qalan {h} biti 0 edin: {net}.",
      "sn.x.prefix": "{mask} ikilik sistemdə {p} bir-bitdən ibarətdir, deməli /{p}-dir.",
      "sn.next": "Növbəti sual",
      "sn.lessonH": "Alt şəbəkələrə bölmə necə işləyir",
      "sn.l1": "IPv4 ünvanı <b>32 bitdir</b> və 0-dan 255-ə qədər dörd rəqəm kimi yazılır.",
      "sn.l2": "<b>Prefiks uzunluğu</b> (/24, /26 …) soldan neçə bitin şəbəkəyə aid olduğunu göstərir. Qalanları host bitləridir.",
      "sn.l3": "<b>h host biti</b> olan şəbəkədə 2<sup>h</sup> ünvan var. Birincisi <b>şəbəkə ünvanı</b>, sonuncusu <b>yayım ünvanıdır</b>, ona görə cihazlar üçün 2<sup>h</sup> − 2 ünvan qalır.",
      "sn.l4": "Qısa yol: <b>blok ölçüsü</b> 256 çıxılsın maskanın 255 olmayan son rəqəmidir. /26 üçün maska 255.255.255.192-dir, deməli şəbəkələr hər 256 − 192 = 64 ünvandan bir başlayır: .0, .64, .128, .192.",
      "sn.ipv6": "Hələlik yalnız IPv4. IPv6 onaltılıq sistemdə yazılan 128 bitlik ünvanlardan istifadə edir (məsələn 2001:db8::/32) və eyni prefiks ideyası orada da keçərlidir. Bu məşqçinin gələcək versiyası onu da əhatə edəcək.",
      "sn.topic": "Şəbəkə müdafiəsi mövzusu"
    }
  });

  /* ------------------------------------------------------------ IPv4 maths */
  function parseIp(text) {
    var m = /^\s*(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\s*$/.exec(text || "");
    if (!m) return null;
    var n = 0;
    for (var i = 1; i <= 4; i++) {
      var o = Number(m[i]);
      if (o > 255) return null;
      n = n * 256 + o;
    }
    return n >>> 0;
  }
  function ipText(n) { return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join("."); }
  function maskOf(p) { return p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0; }
  function info(ip, p) {
    var mask = maskOf(p), network = (ip & mask) >>> 0, broadcast = (network | (~mask >>> 0)) >>> 0;
    var total = Math.pow(2, 32 - p), usable = p === 32 ? 1 : p === 31 ? 2 : total - 2;
    return {
      ip: ip, p: p, mask: mask, wildcard: (~mask) >>> 0, network: network, broadcast: broadcast, total: total, usable: usable,
      first: p >= 31 ? network : network + 1, last: p >= 31 ? broadcast : broadcast - 1
    };
  }
  function inRange(ip, net, p) { return ((ip & maskOf(p)) >>> 0) === net; }
  function addrType(ip) {
    var R = [["thisnet", "0.0.0.0", 8], ["private", "10.0.0.0", 8], ["cgnat", "100.64.0.0", 10], ["loopback", "127.0.0.0", 8],
      ["linklocal", "169.254.0.0", 16], ["private", "172.16.0.0", 12], ["doc", "192.0.2.0", 24], ["private", "192.168.0.0", 16],
      ["doc", "198.51.100.0", 24], ["doc", "203.0.113.0", 24], ["multicast", "224.0.0.0", 4], ["broadcast", "255.255.255.255", 32], ["reserved", "240.0.0.0", 4]];
    for (var i = 0; i < R.length; i++) if (inRange(ip, parseIp(R[i][1]), R[i][2])) return R[i][0];
    return "public";
  }
  function num(n) { return Number(n).toLocaleString(SS.lang === "az" ? "az" : "en"); }
  function bits(n) { var s = (n >>> 0).toString(2); return "00000000000000000000000000000000".slice(s.length) + s; }

  /* ------------------------------------------------------------ calculator */
  function renderCalc() {
    var raw = $("sn-ip").value.trim(), err = "", slash = raw.indexOf("/");
    if (slash !== -1) {
      var pText = raw.slice(slash + 1).trim();
      if (/^\d{1,2}$/.test(pText) && Number(pText) <= 32) { $("sn-prefix").value = pText; }
      else err = "sn.errPrefix";
      raw = raw.slice(0, slash);
    }
    var p = Number($("sn-prefix").value), ip = parseIp(raw);
    $("sn-prefix-val").textContent = String(p);
    if (ip === null) err = "sn.errIp";
    $("sn-ip").setAttribute("aria-invalid", String(!!err));
    $("sn-err").textContent = err ? SS.t(err) : "";
    if (err) { $("sn-result").innerHTML = ""; $("sn-bin").innerHTML = ""; return; }
    var r = info(ip, p);
    function row(key, value, note) {
      return "<tr><th>" + e(SS.t(key)) + "</th><td>" + e(value) + (note ? '<div class="small dim">' + e(note) + "</div>" : "") + "</td></tr>";
    }
    $("sn-result").innerHTML =
      row("sn.r.network", ipText(r.network) + "/" + p) + row("sn.r.broadcast", ipText(r.broadcast)) +
      row("sn.r.first", ipText(r.first)) + row("sn.r.last", ipText(r.last)) +
      row("sn.r.hosts", num(r.usable), p === 31 ? SS.t("sn.r.p31") : p === 32 ? SS.t("sn.r.p32") : "") +
      row("sn.r.total", num(r.total)) + row("sn.r.mask", ipText(r.mask)) + row("sn.r.wildcard", ipText(r.wildcard)) +
      row("sn.r.type", SS.t("sn.t." + addrType(ip)));
    $("sn-bin").innerHTML = [["sn.b.ip", r.ip], ["sn.b.mask", r.mask], ["sn.b.network", r.network], ["sn.b.broadcast", r.broadcast]].map(function (line) {
      var b = bits(line[1]), html = "";
      for (var i = 0; i < 32; i++) {
        if (i && i % 8 === 0) html += '<span class="dot">.</span>';
        html += '<span class="' + (i < p ? "net" : "host") + '">' + b.charAt(i) + "</span>";
      }
      return '<div class="bin-row"><span class="bin-label">' + e(SS.t(line[0])) + '</span><span class="bin-bits mono" aria-hidden="true">' + html +
        '</span><span class="bin-dec mono">' + ipText(line[1]) + '</span><span class="sr-only">' + b.slice(0, p) + " | " + b.slice(p) + "</span></div>";
    }).join("");
  }
  $("sn-ip").addEventListener("input", renderCalc);
  $("sn-prefix").addEventListener("input", function () {
    var v = $("sn-ip").value, s = v.indexOf("/");
    if (s !== -1) $("sn-ip").value = v.slice(0, s);   /* the slider now decides the prefix */
    renderCalc();
  });
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-sn-example]"); if (!b) return;
    $("sn-ip").value = b.getAttribute("data-sn-example");
    renderCalc();
  });

  /* ------------------------------------------------------------ questions */
  function rand(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rand(0, i), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function randomIp() {
    /* Mostly private ranges, so the numbers look like real networks. */
    var pick = rand(0, 3);
    if (pick === 0) return parseIp("10." + rand(0, 255) + "." + rand(0, 255) + "." + rand(0, 255));
    if (pick === 1) return parseIp("172." + rand(16, 31) + "." + rand(0, 255) + "." + rand(0, 255));
    if (pick === 2) return parseIp("192.168." + rand(0, 255) + "." + rand(0, 255));
    return parseIp(rand(1, 223) + "." + rand(0, 255) + "." + rand(0, 255) + "." + rand(0, 255));
  }
  /* Four different options, the right one included, in random order. */
  function choices(correct, wrongs) {
    var list = [correct];
    wrongs.forEach(function (w) { if (list.length < 4 && w !== null && list.indexOf(w) === -1) list.push(w); });
    var fill = 1;
    while (list.length < 4) { var extra = typeof correct === "number" ? correct + fill * 2 : correct + fill; if (list.indexOf(extra) === -1) list.push(extra); fill++; }
    shuffle(list);
    return { options: list, answer: list.indexOf(correct) };
  }

  var MAKERS = {
    inNet: function () {
      var p = rand(16, 29), r = info(randomIp(), p), inside = Math.random() < 0.5, ip;
      if (inside) ip = r.network + rand(1, Math.max(1, r.total - 2));
      else {
        /* Just outside: a little after the broadcast or before the network address
           (whichever stays inside 0.0.0.0 – 255.255.255.255). */
        var step = rand(1, Math.max(1, r.total / 2)), after = r.broadcast + step, before = r.network - step;
        ip = (Math.random() < 0.5 && after <= 0xFFFFFFFF) || before < 0 ? after : before;
      }
      ip = ip >>> 0;
      inside = inRange(ip, r.network, p);
      return { type: "inNet", params: { ip: ipText(ip), net: ipText(r.network) + "/" + p }, options: ["yes", "no"], answer: inside ? 0 : 1 };
    },
    hosts: function () {
      var p = rand(16, 30), h = 32 - p, c = choices(Math.pow(2, h) - 2, [Math.pow(2, h), Math.pow(2, h - 1) - 2, Math.pow(2, h + 1) - 2, Math.pow(2, h) - 1]);
      return { type: "hosts", params: { p: p }, options: c.options, answer: c.answer };
    },
    mask: function () {
      var p = rand(8, 30), wrong = [p + 1, p - 1, p + 8, p - 8, p + 2].filter(function (x) { return x >= 1 && x <= 32; }).map(function (x) { return ipText(maskOf(x)); });
      var c = choices(ipText(maskOf(p)), wrong);
      return { type: "mask", params: { p: p }, options: c.options, answer: c.answer };
    },
    network: function () {
      var p = rand(8, 30), r = info(randomIp(), p), block = r.total;
      var c = choices(ipText(r.network), [ipText(r.broadcast), ipText((r.network + block) >>> 0), r.network >= block ? ipText(r.network - block) : null, ipText(r.first), ipText(r.ip)]);
      return { type: "network", params: { ip: ipText(r.ip), p: p }, options: c.options, answer: c.answer };
    },
    prefix: function () {
      var p = rand(8, 30), wrong = [p + 1, p - 1, p + 2, p - 2, p + 8].filter(function (x) { return x >= 1 && x <= 32; }).map(function (x) { return "/" + x; });
      var c = choices("/" + p, wrong);
      return { type: "prefix", params: { mask: ipText(maskOf(p)) }, options: c.options, answer: c.answer };
    }
  };
  var TYPES = Object.keys(MAKERS);
  function makeQuestion() { return MAKERS[TYPES[rand(0, TYPES.length - 1)]](); }

  /* The explanation is worked out from the question itself. */
  function explain(q) {
    var x = q.params;
    if (q.type === "inNet") {
      var parts = x.net.split("/"), r = info(parseIp(parts[0]), Number(parts[1]));
      return SS.t("sn.x.inNet", { net: x.net, first: ipText(r.network), last: ipText(r.broadcast) });
    }
    if (q.type === "hosts") {
      var h = 32 - x.p, total = Math.pow(2, h);
      if (x.p >= 31) return SS.t("sn.x.hostsSmall", { p: x.p, usable: x.p === 31 ? 2 : 1 });
      return SS.t("sn.x.hosts", { p: x.p, h: h, total: num(total), usable: num(total - 2) });
    }
    if (q.type === "mask") return SS.t("sn.x.mask", { p: x.p, h: 32 - x.p, mask: ipText(maskOf(x.p)) });
    if (q.type === "network") return SS.t("sn.x.network", { ip: x.ip, p: x.p, h: 32 - x.p, net: ipText(info(parseIp(x.ip), x.p).network) });
    if (q.type === "prefix") {
      var m = parseIp(x.mask), ones = bits(m).replace(/0/g, "").length;
      return SS.t("sn.x.prefix", { mask: x.mask, p: ones });
    }
    return "";
  }
  function optionText(q, o) {
    if (q.type === "inNet") return SS.t(o === "yes" ? "sn.yes" : "sn.no");
    return typeof o === "number" ? num(o) : String(o);
  }

  /* Draw a question into a box. state: { q, picked, correct (index or null) }.
     onPick(index) is called when the learner answers. */
  function renderQuestion(box, state, onPick, onNext) {
    var q = state.q, answered = state.picked !== null && state.picked !== undefined;
    var html = '<p class="sn-qtext">' + e(SS.t("sn.q." + q.type, q.params)) + '</p><div class="sn-opts' + (q.options.length === 2 ? " two" : "") + '">' +
      q.options.map(function (o, i) {
        var cls = "sn-opt";
        if (answered && i === state.correct) cls += " right";
        else if (answered && i === state.picked) cls += " wrong";
        return '<button type="button" class="' + cls + '" data-sn-opt="' + i + '"' + (answered ? " disabled" : "") + '><span class="sn-key" aria-hidden="true">' + (i + 1) + "</span>" + e(optionText(q, o)) + "</button>";
      }).join("") + "</div>";
    if (answered && state.correct !== null && state.correct !== undefined) {
      var ok = state.picked === state.correct;
      html += '<div class="notice ' + (ok ? "ok" : "bad") + '" style="margin-top:14px"><span aria-hidden="true">' + (ok ? "✅" : "❌") + '</span><span class="grow"><b>' +
        e(ok ? SS.t("sn.right") : SS.t("sn.wrong", { answer: optionText(q, q.options[state.correct]) })) + "</b> " + e(state.explanation || explain(q)) + "</span></div>";
      if (onNext) html += '<div class="row" style="margin-top:12px"><button class="btn" type="button" data-sn-next>' + e(SS.t("sn.next")) + " →</button></div>";
    }
    box.innerHTML = html;
    box.onclick = function (ev) {
      var b = ev.target.closest("[data-sn-opt]");
      if (b && !b.disabled) return onPick(Number(b.getAttribute("data-sn-opt")));
      if (ev.target.closest("[data-sn-next]") && onNext) onNext();
    };
    var next = box.querySelector("[data-sn-next]");
    if (next) next.focus();
  }

  /* ------------------------------------------------------------ free practice */
  var practice = { q: null, picked: null, correct: null, right: 0, total: 0 };
  function drawPractice() {
    $("sn-score").textContent = practice.right + " / " + practice.total;
    renderQuestion($("sn-q"), practice, function (i) {
      practice.picked = i; practice.correct = practice.q.answer;
      practice.total++; if (i === practice.q.answer) practice.right++;
      drawPractice();
    }, nextPractice);
  }
  function nextPractice() { practice.q = makeQuestion(); practice.picked = null; practice.correct = null; drawPractice(); }

  /* Keys 1–4 answer and Enter moves on, while the practice box is on screen. */
  document.addEventListener("keydown", function (ev) {
    if (ev.altKey || ev.ctrlKey || ev.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    var box = SS.$(".sn-q:not([hidden])"); if (!box) return;
    var rect = box.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight) return;
    if (/^[1-4]$/.test(ev.key)) { var b = box.querySelector('[data-sn-opt="' + (Number(ev.key) - 1) + '"]:not([disabled])'); if (b) { ev.preventDefault(); b.click(); } }
  });

  document.addEventListener("langchange", function () { renderCalc(); drawPractice(); });

  /* Shared with the ranked rounds (part 3). */
  SS.subnet = { parseIp: parseIp, ipText: ipText, info: info, renderQuestion: renderQuestion, explain: explain };

  renderCalc();
  nextPractice();
})();
