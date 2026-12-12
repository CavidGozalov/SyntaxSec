/* SyntaxSec — browser-reveals.html "What Your Browser Reveals" (Task 6).
   Reads what any website can learn about the browser and device, explains each
   item, and combines them into a fingerprint hash.
   PRIVACY: everything stays in this page. Nothing is sent anywhere, saved to
   Supabase, written to storage or logged to the console. The canvas and WebGL
   checks use off-screen elements that are thrown away right after. */
(function () {
  "use strict";
  var SS = window.SS, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "rv.title": "What Your Browser Reveals", "rv.h1": "What your browser reveals",
      "rv.lead": "Every website you open can read these details without asking, and without cookies. Here is what yours shows.",
      "rv.safeH": "Nothing is sent or stored.",
      "rv.safeP": "Everything below is read and shown only inside this page. It is not sent to SyntaxSec, not saved in your account and not kept after you close the tab.",
      "rv.fpH": "Your browser fingerprint",
      "rv.fpP": "All the values below, combined and hashed with SHA-256. Change one value and the hash changes completely.",
      "rv.short": "Short form: {id}",
      "rv.tryPrivate": "Try this: copy the hash, open this page in a private window and compare. It is usually the same, even though a private window starts with no cookies.",
      "rv.howH": "How a fingerprint follows you",
      "rv.how1": "Each detail on its own is shared by millions of people. Combined, they are often rare enough to pick out one browser. A tracking script on many websites can calculate the same fingerprint on each of them and link your visits together.",
      "rv.how2": "Unlike a cookie, a fingerprint isn't stored on your device, so deleting cookies or using a private window doesn't remove it. It changes only when your browser, device or settings change.",
      "rv.uniqueP": "How unique is your fingerprint? That can only be measured by comparing it with many other browsers, which this page doesn't do. These research projects do:",
      "rv.extNote": "These research sites run their own tests and do collect test data. Opening them is your choice.",
      "rv.listH": "What this page can see", "rv.listP": "Open “Why sites use it and how to reduce it” on any item to learn more.",
      "rv.more": "Why sites use it and how to reduce it", "rv.why": "Why sites use it", "rv.fix": "How to reduce it",
      "rv.yes": "Yes", "rv.no": "No", "rv.na": "Not available in this browser",
      "rv.hidden": "Hidden by your browser ✅", "rv.random": "Randomised by your browser ✅",
      "rv.sent": "Sent: on", "rv.notSent": "Not sent",
      "rv.goodBadge": "protects you",
      "rv.ipH": "What every site also sees: your IP address",
      "rv.ipP": "Your IP address is sent with every request, so every website knows it, and it often shows your city and internet provider. This page doesn't display it, because that would mean asking an outside service. A VPN or Tor hides it from the sites you visit.",
      "rv.defH": "The best defences",
      "rv.def1": "Use a browser with built-in fingerprinting protection, such as Firefox (Enhanced Tracking Protection set to Strict), Brave or Tor Browser.",
      "rv.def2": "Block tracking scripts with a content blocker such as uBlock Origin: a script that never loads can't fingerprint you.",
      "rv.def3": "Blend in rather than stand out: unusual settings and many extensions can make a fingerprint more unique, not less.",
      "rv.def4": "Turn on Global Privacy Control where your browser offers it, and use a VPN or Tor when you need to hide your IP address.",
      "rv.topic": "Data theft topic",

      "rv.ua.name": "User agent", "rv.ua.what": "A text your browser sends with every request, naming the browser, its version and your operating system.",
      "rv.ua.why": "To serve the right version of a page, collect statistics, and as one of the strongest parts of a fingerprint.",
      "rv.ua.fix": "Keep your browser updated so you look like most other users. Browsers are slowly shortening this text to reveal less.",
      "rv.platform.name": "Platform", "rv.platform.what": "Your operating system, such as Windows, macOS, Android or iOS.",
      "rv.platform.why": "To offer the right download or keyboard shortcuts, and to narrow down who you are.",
      "rv.platform.fix": "Hard to hide on its own. Privacy browsers report a common value instead of the real one.",
      "rv.lang.name": "Languages", "rv.lang.what": "The languages your browser asks websites for, in order of preference.",
      "rv.lang.why": "To show the page in your language. An unusual mix of languages makes you easier to recognise.",
      "rv.lang.fix": "Keep the list short in your browser settings. Tor Browser always reports English.",
      "rv.tz.name": "Time zone", "rv.tz.what": "Your time zone and its difference from UTC, read from your device's clock settings.",
      "rv.tz.why": "To show local times. It also reveals roughly where you are, even behind a VPN.",
      "rv.tz.fix": "Tor Browser and Firefox's resist-fingerprinting mode report UTC for every user.",
      "rv.screen.name": "Screen size", "rv.screen.what": "The size of your screen, the part free for windows, and its colour depth.",
      "rv.screen.why": "To fit the layout, and because uncommon screen sizes help tell devices apart.",
      "rv.screen.fix": "Privacy browsers round or fake these numbers. Tor Browser uses standard window sizes for everyone.",
      "rv.dpr.name": "Pixel ratio", "rv.dpr.what": "How many real screen pixels make up one CSS pixel. High-resolution screens use 2 or more.",
      "rv.dpr.why": "To send sharp images to sharp screens. Zooming the page changes it, which adds detail to a fingerprint.",
      "rv.dpr.fix": "Hard to hide. Keeping the zoom at 100% avoids an unusual value.",
      "rv.cores.name": "CPU cores", "rv.cores.what": "How many processor cores (threads) your device can run at once.",
      "rv.cores.why": "To decide how much work to run in parallel. It also hints at how powerful, and how expensive, the device is.",
      "rv.cores.fix": "Some privacy browsers always report the same number, such as 2 or 4.",
      "rv.memory.name": "Device memory", "rv.memory.what": "Roughly how much memory (RAM) the device has, rounded. Only Chromium browsers share it.",
      "rv.memory.why": "To send a lighter page to low-memory phones. Another hint about your device.",
      "rv.memory.fix": "Firefox and Safari don't share it at all.",
      "rv.touch.name": "Touch support", "rv.touch.what": "Whether the screen accepts touch, and how many fingers at once.",
      "rv.touch.why": "To show touch-friendly controls. It also separates phones, tablets and touch laptops.",
      "rv.touch.fix": "Usually can't be changed, but it is shared by very many devices.",
      "rv.cookies.name": "Cookies enabled", "rv.cookies.what": "Whether this browser lets websites store cookies.",
      "rv.cookies.why": "Logins and shopping baskets need cookies. Tracking cookies follow you from site to site.",
      "rv.cookies.fix": "Block third-party cookies, or delete cookies when you close the browser. Remember: fingerprinting works without them.",
      "rv.dnt.name": "Do Not Track", "rv.dnt.what": "An old signal asking websites not to track you.",
      "rv.dnt.why": "Websites could respect it, but almost none do, and the rare people who turn it on become slightly easier to recognise.",
      "rv.dnt.fix": "It is largely abandoned. Prefer Global Privacy Control (below) and real tracking protection.",
      "rv.gpc.name": "Global Privacy Control", "rv.gpc.what": "A newer signal telling websites not to sell or share your personal data.",
      "rv.gpc.why": "In some places, such as California, the law requires sites to respect it.",
      "rv.gpc.fix": "Brave, DuckDuckGo and Firefox can send it; some need it switched on in settings or with an extension.",
      "rv.dark.name": "Prefers dark mode", "rv.dark.what": "Whether your system is set to a dark colour scheme.",
      "rv.dark.why": "To show a dark theme automatically. A small extra detail for a fingerprint.",
      "rv.dark.fix": "Minor on its own; privacy browsers can report a fixed value.",
      "rv.motion.name": "Prefers reduced motion", "rv.motion.what": "Whether you asked your system to show fewer animations.",
      "rv.motion.why": "To make pages comfortable for people who get dizzy from motion. A rare setting adds detail to a fingerprint.",
      "rv.motion.fix": "Keep it if you need it: accessibility comes first. It is only one small part of a fingerprint.",
      "rv.canvas.name": "Canvas fingerprint", "rv.canvas.what": "This page drew hidden text and shapes and hashed the picture. Graphics cards, drivers and fonts draw tiny differences, so the result differs between devices.",
      "rv.canvas.why": "Tracking scripts use it because it is very stable and works without cookies.",
      "rv.canvas.fix": "Firefox (resist fingerprinting), Brave and Tor Browser block it or add random noise. If this page sees a random result, your browser is protecting you.",
      "rv.webgl.name": "Graphics card (WebGL)", "rv.webgl.what": "The name of your graphics hardware, read through WebGL, the browser's 3D graphics feature.",
      "rv.webgl.why": "Games use it to choose quality settings. Trackers use it because graphics cards vary a lot between devices.",
      "rv.webgl.fix": "Firefox, Safari and Brave often report a generic name. Turning WebGL off is possible but breaks some sites."
    },
    az: {
      "rv.title": "Brauzeriniz nəyi açır", "rv.h1": "Brauzeriniz nəyi açır",
      "rv.lead": "Açdığınız hər sayt bu məlumatları soruşmadan və kukilər olmadan oxuya bilər. Sizinki budur.",
      "rv.safeH": "Heç nə göndərilmir və saxlanılmır.",
      "rv.safeP": "Aşağıdakı hər şey yalnız bu səhifənin içində oxunur və göstərilir. SyntaxSec-ə göndərilmir, hesabınızda saxlanılmır və vərəqi bağladıqdan sonra qalmır.",
      "rv.fpH": "Brauzerinizin barmaq izi",
      "rv.fpP": "Aşağıdakı bütün dəyərlər birləşdirilib SHA-256 ilə heşlənib. Bir dəyəri dəyişin, heş tamamilə dəyişəcək.",
      "rv.short": "Qısa forma: {id}",
      "rv.tryPrivate": "Belə yoxlayın: heşi kopyalayın, bu səhifəni gizli (private) pəncərədə açın və müqayisə edin. Gizli pəncərə kukisiz başlasa da, heş adətən eyni olur.",
      "rv.howH": "Barmaq izi sizi necə izləyir",
      "rv.how1": "Hər məlumat ayrılıqda milyonlarla adamda eynidir. Birlikdə isə çox vaxt bir brauzeri seçib ayırmaq üçün kifayət qədər nadir olur. Çoxlu saytda olan izləmə skripti hər birində eyni barmaq izini hesablaya və ziyarətlərinizi bir-birinə bağlaya bilər.",
      "rv.how2": "Kukidən fərqli olaraq, barmaq izi cihazınızda saxlanılmır, ona görə kukiləri silmək və ya gizli pəncərədən istifadə etmək onu aradan qaldırmır. O, yalnız brauzeriniz, cihazınız və ya parametrləriniz dəyişəndə dəyişir.",
      "rv.uniqueP": "Barmaq iziniz nə qədər unikaldır? Bunu yalnız çoxlu başqa brauzerlərlə müqayisə edərək ölçmək olar, bu səhifə isə bunu etmir. Bu tədqiqat layihələri edir:",
      "rv.extNote": "Bu tədqiqat saytları öz testlərini aparır və test məlumatlarını toplayır. Onları açmaq sizin seçiminizdir.",
      "rv.listH": "Bu səhifə nəyi görə bilir", "rv.listP": "Ətraflı öyrənmək üçün istənilən bənddə “Saytlar bunu niyə istifadə edir və necə azaltmaq olar” hissəsini açın.",
      "rv.more": "Saytlar bunu niyə istifadə edir və necə azaltmaq olar", "rv.why": "Saytlar bunu niyə istifadə edir", "rv.fix": "Necə azaltmaq olar",
      "rv.yes": "Bəli", "rv.no": "Xeyr", "rv.na": "Bu brauzerdə mövcud deyil",
      "rv.hidden": "Brauzeriniz gizlədib ✅", "rv.random": "Brauzeriniz təsadüfiləşdirib ✅",
      "rv.sent": "Göndərilir: aktiv", "rv.notSent": "Göndərilmir",
      "rv.goodBadge": "sizi qoruyur",
      "rv.ipH": "Hər saytın gördüyü daha bir şey: IP ünvanınız",
      "rv.ipP": "IP ünvanınız hər sorğu ilə göndərilir, ona görə hər sayt onu bilir və o, çox vaxt şəhərinizi və internet provayderinizi göstərir. Bu səhifə onu göstərmir, çünki bunun üçün kənar xidmətə müraciət etmək lazım olardı. VPN və ya Tor onu ziyarət etdiyiniz saytlardan gizlədir.",
      "rv.defH": "Ən yaxşı müdafiə üsulları",
      "rv.def1": "Daxili barmaq izi qorunması olan brauzerdən istifadə edin: məsələn, Firefox (Gücləndirilmiş İzləmə Qorunması “Strict” rejimində), Brave və ya Tor Browser.",
      "rv.def2": "İzləmə skriptlərini uBlock Origin kimi məzmun bloklayıcısı ilə bloklayın: heç vaxt yüklənməyən skript barmaq izinizi götürə bilməz.",
      "rv.def3": "Seçilməyə yox, kütləyə qarışmağa çalışın: qeyri-adi parametrlər və çoxlu genişlənmələr barmaq izini daha az yox, daha çox unikal edə bilər.",
      "rv.def4": "Brauzeriniz təklif edirsə, Global Privacy Control-u aktivləşdirin, IP ünvanınızı gizlətmək lazım olanda isə VPN və ya Tor istifadə edin.",
      "rv.topic": "Məlumat oğurluğu mövzusu",

      "rv.ua.name": "User agent", "rv.ua.what": "Brauzerinizin hər sorğu ilə göndərdiyi, brauzeri, onun versiyasını və əməliyyat sisteminizi bildirən mətn.",
      "rv.ua.why": "Səhifənin düzgün versiyasını vermək, statistika toplamaq və barmaq izinin ən güclü hissələrindən biri kimi.",
      "rv.ua.fix": "Brauzerinizi yenilənmiş saxlayın ki, əksər istifadəçilər kimi görünəsiniz. Brauzerlər daha az məlumat vermək üçün bu mətni tədricən qısaldır.",
      "rv.platform.name": "Platforma", "rv.platform.what": "Əməliyyat sisteminiz: Windows, macOS, Android və ya iOS kimi.",
      "rv.platform.why": "Düzgün yükləməni və ya klaviatura qısayollarını təklif etmək, həm də kim olduğunuzu daraltmaq üçün.",
      "rv.platform.fix": "Ayrılıqda gizlətmək çətindir. Məxfilik brauzerləri real dəyər əvəzinə ümumi dəyər bildirir.",
      "rv.lang.name": "Dillər", "rv.lang.what": "Brauzerinizin saytlardan istədiyi dillər, üstünlük sırası ilə.",
      "rv.lang.why": "Səhifəni sizin dilinizdə göstərmək üçün. Qeyri-adi dil qarışığı sizi tanımağı asanlaşdırır.",
      "rv.lang.fix": "Brauzer parametrlərində siyahını qısa saxlayın. Tor Browser həmişə ingilis dilini bildirir.",
      "rv.tz.name": "Saat qurşağı", "rv.tz.what": "Cihazınızın saat parametrlərindən oxunan saat qurşağınız və onun UTC-dən fərqi.",
      "rv.tz.why": "Yerli vaxtı göstərmək üçün. O, hətta VPN arxasında belə təxminən harada olduğunuzu açır.",
      "rv.tz.fix": "Tor Browser və Firefox-un barmaq izinə qarşı rejimi hər istifadəçi üçün UTC bildirir.",
      "rv.screen.name": "Ekran ölçüsü", "rv.screen.what": "Ekranınızın ölçüsü, pəncərələr üçün boş qalan hissə və rəng dərinliyi.",
      "rv.screen.why": "Dizaynı uyğunlaşdırmaq üçün, həm də qeyri-adi ekran ölçüləri cihazları ayırmağa kömək edir.",
      "rv.screen.fix": "Məxfilik brauzerləri bu rəqəmləri yuvarlaqlaşdırır və ya saxtalaşdırır. Tor Browser hamı üçün standart pəncərə ölçülərindən istifadə edir.",
      "rv.dpr.name": "Piksel nisbəti", "rv.dpr.what": "Bir CSS pikselini neçə real ekran pikselinin təşkil etdiyi. Yüksək ayırdetməli ekranlar 2 və daha çox işlədir.",
      "rv.dpr.why": "Kəskin ekranlara kəskin şəkillər göndərmək üçün. Səhifəni böyütmək onu dəyişir və bu, barmaq izinə əlavə detal verir.",
      "rv.dpr.fix": "Gizlətmək çətindir. Böyütməni 100%-də saxlamaq qeyri-adi dəyərin qarşısını alır.",
      "rv.cores.name": "Prosessor nüvələri", "rv.cores.what": "Cihazınızın eyni anda neçə prosessor nüvəsi (axını) işlədə bildiyi.",
      "rv.cores.why": "Nə qədər işi paralel aparmağı müəyyən etmək üçün. O, həm də cihazın nə qədər güclü və bahalı olduğuna işarə edir.",
      "rv.cores.fix": "Bəzi məxfilik brauzerləri həmişə eyni rəqəmi bildirir, məsələn 2 və ya 4.",
      "rv.memory.name": "Cihaz yaddaşı", "rv.memory.what": "Cihazın təxminən nə qədər operativ yaddaşı (RAM) olduğu, yuvarlaqlaşdırılmış şəkildə. Bunu yalnız Chromium brauzerləri paylaşır.",
      "rv.memory.why": "Az yaddaşlı telefonlara daha yüngül səhifə göndərmək üçün. Cihazınız haqqında daha bir işarə.",
      "rv.memory.fix": "Firefox və Safari bunu ümumiyyətlə paylaşmır.",
      "rv.touch.name": "Toxunma dəstəyi", "rv.touch.what": "Ekranın toxunmanı qəbul edib-etmədiyi və eyni anda neçə barmaq.",
      "rv.touch.why": "Toxunmaya uyğun idarəetmə göstərmək üçün. Həm də telefonları, planşetləri və toxunma ekranlı noutbukları ayırır.",
      "rv.touch.fix": "Adətən dəyişdirilə bilməz, amma çox sayda cihazda eynidir.",
      "rv.cookies.name": "Kukilər aktivdir", "rv.cookies.what": "Bu brauzerin saytlara kuki saxlamağa icazə verib-vermədiyi.",
      "rv.cookies.why": "Girişlər və alış-veriş səbətləri kukilərə ehtiyac duyur. İzləmə kukiləri sizi saytdan sayta izləyir.",
      "rv.cookies.fix": "Üçüncü tərəf kukilərini bloklayın və ya brauzeri bağlayanda kukiləri silin. Unutmayın: barmaq izi onlarsız da işləyir.",
      "rv.dnt.name": "Do Not Track", "rv.dnt.what": "Saytlardan sizi izləməməyi xahiş edən köhnə siqnal.",
      "rv.dnt.why": "Saytlar ona əməl edə bilərdi, amma demək olar ki, heç biri etmir; onu aktivləşdirən az sayda adam isə bir az daha asan tanınır.",
      "rv.dnt.fix": "Bu siqnaldan demək olar ki, imtina edilib. Global Privacy Control-a (aşağıda) və real izləmə qorunmasına üstünlük verin.",
      "rv.gpc.name": "Global Privacy Control", "rv.gpc.what": "Saytlara şəxsi məlumatlarınızı satmamağı və paylaşmamağı bildirən daha yeni siqnal.",
      "rv.gpc.why": "Bəzi yerlərdə, məsələn Kaliforniyada, qanun saytlardan ona əməl etməyi tələb edir.",
      "rv.gpc.fix": "Brave, DuckDuckGo və Firefox onu göndərə bilər; bəzilərində onu parametrlərdə və ya genişlənmə ilə aktivləşdirmək lazımdır.",
      "rv.dark.name": "Qaranlıq rejimə üstünlük", "rv.dark.what": "Sisteminizin qaranlıq rəng sxeminə qurulub-qurulmadığı.",
      "rv.dark.why": "Qaranlıq temanı avtomatik göstərmək üçün. Barmaq izi üçün kiçik əlavə detal.",
      "rv.dark.fix": "Ayrılıqda əhəmiyyətsizdir; məxfilik brauzerləri sabit dəyər bildirə bilər.",
      "rv.motion.name": "Azaldılmış hərəkətə üstünlük", "rv.motion.what": "Sistemdən daha az animasiya göstərməyi istəyib-istəmədiyiniz.",
      "rv.motion.why": "Hərəkətdən başı gicəllənən insanlar üçün səhifələri rahat etmək üçün. Nadir parametr barmaq izinə detal əlavə edir.",
      "rv.motion.fix": "Ehtiyacınız varsa saxlayın: əlçatanlıq birinci yerdədir. Bu, barmaq izinin yalnız kiçik bir hissəsidir.",
      "rv.canvas.name": "Canvas barmaq izi", "rv.canvas.what": "Bu səhifə gizli mətn və fiqurlar çəkib şəkli heşlədi. Video kartlar, drayverlər və şriftlər kiçik fərqlərlə çəkir, ona görə nəticə cihazdan cihaza fərqlənir.",
      "rv.canvas.why": "İzləmə skriptləri ondan istifadə edir, çünki çox sabitdir və kukisiz işləyir.",
      "rv.canvas.fix": "Firefox (barmaq izinə qarşı rejim), Brave və Tor Browser onu bloklayır və ya təsadüfi səs-küy əlavə edir. Bu səhifə təsadüfi nəticə görürsə, brauzeriniz sizi qoruyur.",
      "rv.webgl.name": "Video kart (WebGL)", "rv.webgl.what": "Brauzerin 3D qrafika funksiyası olan WebGL vasitəsilə oxunan qrafik avadanlığınızın adı.",
      "rv.webgl.why": "Oyunlar keyfiyyət parametrlərini seçmək üçün ondan istifadə edir. İzləyicilər isə ondan istifadə edir, çünki video kartlar cihazdan cihaza çox fərqlənir.",
      "rv.webgl.fix": "Firefox, Safari və Brave çox vaxt ümumi ad bildirir. WebGL-i söndürmək mümkündür, amma bəzi saytları sıradan çıxarır."
    }
  });

  var ICONS = { ua: "🧭", platform: "💻", lang: "🗣️", tz: "🕒", screen: "🖥️", dpr: "🔍", cores: "⚙️", memory: "🧠",
    touch: "👆", cookies: "🍪", dnt: "🚫", gpc: "🛑", dark: "🌙", motion: "🎞️", canvas: "🎨", webgl: "🎮" };
  var ORDER = ["ua", "platform", "lang", "tz", "screen", "dpr", "cores", "memory", "touch", "cookies", "dnt", "gpc", "dark", "motion", "canvas", "webgl"];

  /* ------------------------------------------------------------ reading values
     Each reader returns { raw, show, good }:
     raw  = the value that goes into the fingerprint (language-independent),
     show = a function giving the text to display in the current language,
     good = true when the browser hid or randomised the value (that protects you). */
  function plain(v) { return { raw: v, show: function () { return v === undefined || v === null || v === "" ? SS.t("rv.na") : String(v); } }; }
  function yesNo(v) { return { raw: v, show: function () { return v === undefined ? SS.t("rv.na") : SS.t(v ? "rv.yes" : "rv.no"); } }; }
  function media(q) { return window.matchMedia ? window.matchMedia(q).matches : undefined; }

  function readTimeZone() {
    var tz; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (err) { tz = ""; }
    var off = -new Date().getTimezoneOffset(), sign = off >= 0 ? "+" : "-", a = Math.abs(off);
    var utc = "UTC" + sign + String(Math.floor(a / 60)).padStart(2, "0") + ":" + String(a % 60).padStart(2, "0");
    return plain((tz ? tz + " · " : "") + utc);
  }
  function readTouch() {
    var points = navigator.maxTouchPoints || 0, touch = points > 0 || "ontouchstart" in window;
    return { raw: points, show: function () { return touch ? SS.t("rv.yes") + " · " + points : SS.t("rv.no"); } };
  }
  function readSignal(v) {
    return { raw: v, show: function () { return v === undefined ? SS.t("rv.na") : SS.t(v ? "rv.sent" : "rv.notSent"); } };
  }

  function drawCanvas() {
    var c = document.createElement("canvas");
    c.width = 240; c.height = 60;
    var x = c.getContext("2d");
    if (!x) return null;
    x.textBaseline = "top";
    x.font = "16px Arial";
    x.fillStyle = "#f60"; x.fillRect(120, 5, 100, 30);
    x.fillStyle = "#069"; x.fillText("SyntaxSec 🔐 ŞəĞüÇ <canvas>", 4, 10);
    x.fillStyle = "rgba(102, 204, 0, 0.7)"; x.fillText("SyntaxSec 🔐 ŞəĞüÇ <canvas>", 6, 14);
    x.beginPath(); x.arc(50, 45, 12, 0, Math.PI * 2); x.strokeStyle = "#a0f"; x.stroke();
    try { return c.toDataURL(); } catch (err) { return null; }
  }
  async function readCanvas() {
    var a = drawCanvas(), b = drawCanvas();
    if (!a) return { raw: null, good: true, show: function () { return SS.t("rv.hidden"); } };
    /* The same drawing twice should give the same picture. If it doesn't, the
       browser is adding random noise to defeat canvas fingerprinting. */
    if (a !== b) return { raw: "random", good: true, show: function () { return SS.t("rv.random"); } };
    var h = (await SS.hash.sha256(a)).slice(0, 16);
    return { raw: h, show: function () { return h; } };
  }
  function readWebGL() {
    var c = document.createElement("canvas"), gl = null;
    try { gl = c.getContext("webgl") || c.getContext("experimental-webgl"); } catch (err) { gl = null; }
    if (!gl) return { raw: null, good: true, show: function () { return SS.t("rv.hidden"); } };
    var ext = gl.getExtension("WEBGL_debug_renderer_info");
    var vendor = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
    var renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    var lose = gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext();
    var text = [vendor, renderer].filter(Boolean).join(" · ");
    /* Generic names mean the browser is hiding the real hardware. */
    var generic = !text || /^(webkit|mozilla)( webgl)?$/i.test(String(renderer || "").trim());
    if (generic) return { raw: text || null, good: true, show: function () { return (text ? text + " — " : "") + SS.t("rv.hidden"); } };
    return plain(text);
  }

  async function readAll() {
    var nav = navigator, s = window.screen || {};
    var uaPlatform = nav.userAgentData && nav.userAgentData.platform;
    return {
      ua: plain(nav.userAgent),
      platform: plain(uaPlatform || nav.platform),
      lang: plain((nav.languages && nav.languages.length ? nav.languages : [nav.language]).join(", ")),
      tz: readTimeZone(),
      screen: plain(s.width ? s.width + " × " + s.height + " (" + s.availWidth + " × " + s.availHeight + "), " + s.colorDepth + "-bit" : ""),
      dpr: plain(window.devicePixelRatio),
      cores: plain(nav.hardwareConcurrency),
      memory: nav.deviceMemory ? { raw: nav.deviceMemory, show: function () { return "≈ " + nav.deviceMemory + " GB"; } } : plain(undefined),
      touch: readTouch(),
      cookies: yesNo(nav.cookieEnabled),
      dnt: readSignal(nav.doNotTrack === undefined && window.doNotTrack === undefined ? undefined : (nav.doNotTrack || window.doNotTrack) === "1"),
      gpc: readSignal(nav.globalPrivacyControl === undefined ? undefined : !!nav.globalPrivacyControl),
      dark: yesNo(media("(prefers-color-scheme: dark)")),
      motion: yesNo(media("(prefers-reduced-motion: reduce)")),
      canvas: await readCanvas(),
      webgl: readWebGL()
    };
  }

  /* ------------------------------------------------------------ rendering */
  var values = null, fingerprint = "";
  function render() {
    if (!values) return;
    $("rv-list").innerHTML = ORDER.map(function (k) {
      var v = values[k];
      return '<article class="rv-item"><div class="rv-head"><span class="rv-ico" aria-hidden="true">' + ICONS[k] + "</span><h3>" + e(SS.t("rv." + k + ".name")) + "</h3>" +
        (v.good ? ' <span class="badge mint">' + e(SS.t("rv.goodBadge")) + "</span>" : "") + "</div>" +
        '<div class="rv-value mono">' + e(v.show()) + "</div>" +
        '<p class="small">' + e(SS.t("rv." + k + ".what")) + "</p>" +
        '<details class="rv-more"><summary class="small">' + e(SS.t("rv.more")) + "</summary>" +
          '<p class="small"><b>' + e(SS.t("rv.why")) + ":</b> " + e(SS.t("rv." + k + ".why")) + "</p>" +
          '<p class="small"><b>' + e(SS.t("rv.fix")) + ":</b> " + e(SS.t("rv." + k + ".fix")) + "</p></details></article>";
    }).join("");
    $("rv-short").textContent = fingerprint ? SS.t("rv.short", { id: fingerprint.slice(0, 16).replace(/(.{4})(?!$)/g, "$1 ") }) : "";
  }

  async function start() {
    values = await readAll();
    /* The raw values only (no translated text), so the hash is the same in English and Azerbaijani. */
    var raw = {};
    ORDER.forEach(function (k) { raw[k] = values[k].raw === undefined ? null : values[k].raw; });
    fingerprint = await SS.hash.sha256(JSON.stringify(raw));
    $("rv-hash").textContent = fingerprint;
    render();
  }

  $("rv-copy").addEventListener("click", function () { if (fingerprint) SS.copy(fingerprint); });
  document.addEventListener("langchange", render);
  start();
})();
