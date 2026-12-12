/* SyntaxSec — security.html: "How SyntaxSec protects itself", a public case study.
   Each protection is one card: the threat, what the site does, and the lesson.
   It names KINDS of protection only, never settings, limits or internal names,
   so the page teaches without helping anyone attack the site.
   Cards are built with textContent (no innerHTML), so the text is always shown as text. */
(function () {
  "use strict";
  var SS = window.SS;

  SS.addStrings({
    en: {
      "sec.title": "How SyntaxSec Protects Itself",
      "sec.kicker": "Case study",
      "sec.h1": "How SyntaxSec protects itself",
      "sec.lead": "A learning site about security should be secure itself. Here is a look behind the scenes: the protections this site uses, in plain words, so you can use the same ideas in your own projects.",
      "sec.depthH": "The big idea: defence in depth.",
      "sec.depthP": "No single lock is perfect, so SyntaxSec uses many layers. If one layer fails, the next one still stands.",
      "sec.threat": "The threat",
      "sec.does": "What SyntaxSec does",
      "sec.lesson": "The lesson",
      "sec.learn": "Learn more:",

      "sec.s1.h": "Your data is yours",
      "sec.s1.t": "If a database trusts the browser, anyone could ask it for another user's bookmarks, answers or profile.",
      "sec.s1.d": "Row Level Security is turned on for every table. For each row, the database itself checks whether it belongs to the person asking. Visitors who are not logged in can only read public content such as topics, terms and blog posts.",
      "sec.s1.l": "Check permissions where the data lives, not in the page. Hiding a button is not access control.",

      "sec.s2.h": "The server decides",
      "sec.s2.t": "Anything that runs in your browser can be changed with the developer tools: scores, answers, streak counters.",
      "sec.s2.d": "Question of the Day answers, streaks, restores, titles and item rewards are checked and saved by functions inside the database. The browser only asks; it never decides. The correct answer never reaches your browser before you have answered.",
      "sec.s2.l": "Never trust the client. Treat every request as if an attacker could have written it.",

      "sec.s3.h": "You can't make yourself an admin",
      "sec.s3.t": "A classic attack is privilege escalation: a normal user tries to give themselves more rights.",
      "sec.s3.d": "Your role is stored in the database, and you may only change your own username and avatar, nothing else on your profile. Admin rights are checked by the database on every admin action, so editing the page code unlocks nothing.",
      "sec.s3.l": "Least privilege: give each account only the rights it needs, and enforce it on the server.",

      "sec.s4.h": "No floods",
      "sec.s4.t": "A script can send thousands of requests a minute to spam comments or overload a service.",
      "sec.s4.d": "The database limits how many comments and reactions each account can send in a short time. Go too fast, and it politely says no.",
      "sec.s4.l": "Rate limiting slows down spam, password guessing and simple denial-of-service attempts.",

      "sec.s5.h": "Only approved scripts run",
      "sec.s5.t": "In cross-site scripting (XSS), an attacker sneaks their own JavaScript into a page, for example to steal someone's login session.",
      "sec.s5.d": "A Content Security Policy tells your browser exactly where scripts may come from. A script that is not on that list, such as one injected into a page, is blocked by the browser before it can run.",
      "sec.s5.l": "Even if one defence fails, a second one can still stop the attack.",

      "sec.s6.h": "Outside code is fingerprint-checked",
      "sec.s6.t": "Sites often load libraries from public CDNs. If such a file were ever tampered with, every site using it would run the attacker's code. This is a supply-chain attack.",
      "sec.s6.d": "Every outside library is pinned to an exact version and carries a Subresource Integrity (SRI) fingerprint. If even one character of the file changes, your browser refuses to run it.",
      "sec.s6.l": "Know exactly which code you depend on, and verify it.",

      "sec.s7.h": "Always encrypted",
      "sec.s7.t": "On public Wi-Fi, an attacker can try to read or change unencrypted traffic, or quietly downgrade a site from HTTPS to plain HTTP.",
      "sec.s7.d": "The site is only served over HTTPS, and an HSTS header tells your browser to refuse plain HTTP for this site from now on.",
      "sec.s7.l": "Encrypt everything in transit, and don't let anyone switch it off.",

      "sec.s8.h": "Text stays text",
      "sec.s8.t": "If a site pastes user input straight into a page or a database query, an attacker can hide code inside a comment or a form field.",
      "sec.s8.d": "Everything you type, such as comments, usernames and searches, is shown as plain text. Typing <script> in a comment simply shows those characters. Database queries keep data and commands apart, so input is never run as SQL.",
      "sec.s8.l": "Escape output, and never build code out of user input.",

      "sec.s9.h": "No hidden frames",
      "sec.s9.t": "In clickjacking, an attacker loads a site inside an invisible frame on their own page and tricks you into clicking buttons you can't see.",
      "sec.s9.d": "SyntaxSec tells browsers never to show it inside another website's frame.",
      "sec.s9.l": "A page should decide for itself who may embed it.",

      "sec.s10.h": "Your inputs stay on your device",
      "sec.s10.t": "A password checker that sent your password to a server would be a perfect way to collect passwords.",
      "sec.s10.d": "The password audit, link inspector, email checker and hash tools run entirely in your browser. The breach check sends only the first 5 characters of your password's hash, never the password, and compares the rest on your device (this is called k-anonymity). Screenshots for the email checker are read on your device too.",
      "sec.s10.l": "Collect as little data as possible. Data you never receive can't leak.",

      "sec.youH": "What you can do yourself",
      "sec.youP": "The site protects its side. Your account is safest when you also use a long, unique password (a password manager helps), turn on multi-factor authentication wherever a service offers it, and stay alert to phishing.",
      "sec.note": "This page describes the kinds of protection in use, not their exact settings.",

      "sec.term.xss": "Cross-site scripting (XSS)",
      "sec.term.sql-injection": "SQL injection",
      "sec.term.https-tls": "HTTPS and TLS",
      "sec.term.hashing": "Hashing",
      "sec.term.brute-force": "Brute force",
      "sec.term.ddos": "DDoS attack",
      "sec.term.mfa": "Multi-factor authentication (MFA)",
      "sec.term.password-manager": "Password manager",
      "sec.term.phishing": "Phishing",
      "sec.term.attack-t1068": "Exploitation for Privilege Escalation",
      "sec.term.attack-t1195-002": "Compromise Software Supply Chain",
      "sec.term.attack-t1539": "Steal Web Session Cookie"
    },
    az: {
      "sec.title": "SyntaxSec özünü necə qoruyur",
      "sec.kicker": "Real nümunə",
      "sec.h1": "SyntaxSec özünü necə qoruyur",
      "sec.lead": "Təhlükəsizlikdən danışan öyrənmə saytı özü də təhlükəsiz olmalıdır. Gəlin pərdə arxasına baxaq: bu saytın istifadə etdiyi qoruma üsulları sadə dillə izah olunub ki, eyni fikirləri öz layihələrinizdə də tətbiq edə biləsiniz.",
      "sec.depthH": "Əsas fikir: çoxqatlı müdafiə.",
      "sec.depthP": "Heç bir kilid mükəmməl deyil, ona görə də SyntaxSec bir neçə qatdan istifadə edir. Bir qat sıradan çıxsa belə, növbəti qat yerində qalır.",
      "sec.threat": "Təhlükə",
      "sec.does": "SyntaxSec nə edir",
      "sec.lesson": "Dərs",
      "sec.learn": "Ətraflı:",

      "sec.s1.h": "Məlumatlarınız yalnız sizindir",
      "sec.s1.t": "Verilənlər bazası brauzerə etibar etsə, istənilən şəxs başqa istifadəçinin əlfəcinlərini, cavablarını və ya profilini istəyə bilər.",
      "sec.s1.d": "Hər cədvəldə Row Level Security (sətir səviyyəsində təhlükəsizlik) aktivdir. Hər sətir üçün verilənlər bazası özü yoxlayır ki, həmin sətir sorğu göndərən şəxsə aiddirmi. Hesaba daxil olmayan ziyarətçilər yalnız mövzular, terminlər və bloq yazıları kimi ümumi məzmunu oxuya bilər.",
      "sec.s1.l": "İcazələri səhifədə deyil, məlumatın saxlandığı yerdə yoxlayın. Düyməni gizlətmək giriş nəzarəti deyil.",

      "sec.s2.h": "Qərarı server verir",
      "sec.s2.t": "Brauzerinizdə işləyən hər şeyi tərtibatçı alətləri ilə dəyişmək olar: xalları, cavabları, seriya sayğaclarını.",
      "sec.s2.d": "Günün sualına verilən cavablar, seriyalar, bərpalar, titullar və əşya mükafatları verilənlər bazasının içindəki funksiyalar tərəfindən yoxlanılır və saxlanılır. Brauzer yalnız soruşur, qərar vermir. Düzgün cavab siz cavab verməzdən əvvəl brauzerinizə heç vaxt gəlmir.",
      "sec.s2.l": "Müştəri tərəfinə heç vaxt etibar etməyin. Hər sorğuya elə yanaşın ki, sanki onu hücumçu yazıb.",

      "sec.s3.h": "Özünüzü admin edə bilməzsiniz",
      "sec.s3.t": "Klassik hücumlardan biri imtiyazların artırılmasıdır: adi istifadəçi özünə daha çox hüquq verməyə çalışır.",
      "sec.s3.d": "Rolunuz verilənlər bazasında saxlanılır və profilinizdə yalnız istifadəçi adınızı və avatarınızı dəyişə bilərsiniz, başqa heç nəyi. Admin hüquqları hər admin əməliyyatında verilənlər bazası tərəfindən yoxlanılır, ona görə də səhifənin kodunu dəyişmək heç nə açmır.",
      "sec.s3.l": "Minimal imtiyaz prinsipi: hər hesaba yalnız ehtiyac duyduğu hüquqları verin və bunu serverdə tətbiq edin.",

      "sec.s4.h": "Axın yoxdur",
      "sec.s4.t": "Skript dəqiqədə minlərlə sorğu göndərərək şərhləri spamla doldura və ya xidməti həddən artıq yükləyə bilər.",
      "sec.s4.d": "Verilənlər bazası hər hesabın qısa müddətdə göndərə biləcəyi şərh və reaksiyaların sayını məhdudlaşdırır. Çox tələssəniz, nəzakətlə rədd edir.",
      "sec.s4.l": "Sürət məhdudiyyəti spamı, parol təxminini və sadə xidmətdən imtina (DoS) cəhdlərini ləngidir.",

      "sec.s5.h": "Yalnız icazəli skriptlər işləyir",
      "sec.s5.t": "Saytlararası skriptinqdə (XSS) hücumçu öz JavaScript kodunu səhifəyə gizlicə yerləşdirir, məsələn, kiminsə giriş sessiyasını oğurlamaq üçün.",
      "sec.s5.d": "Content Security Policy (məzmun təhlükəsizliyi siyasəti) brauzerinizə skriptlərin dəqiq haradan yüklənə biləcəyini bildirir. Bu siyahıda olmayan skript, məsələn, səhifəyə yeridilmiş kod, işə düşməzdən əvvəl brauzer tərəfindən bloklanır.",
      "sec.s5.l": "Bir müdafiə xətti sıradan çıxsa belə, ikincisi hücumu dayandıra bilər.",

      "sec.s6.h": "Kənar kodun barmaq izi yoxlanılır",
      "sec.s6.t": "Saytlar kitabxanaları çox vaxt ictimai CDN-lərdən yükləyir. Belə bir fayl nə vaxtsa dəyişdirilsə, ondan istifadə edən hər sayt hücumçunun kodunu işlədəcək. Buna təchizat zənciri hücumu deyilir.",
      "sec.s6.d": "Hər kənar kitabxana dəqiq bir versiyaya bağlanıb və Subresource Integrity (SRI) barmaq izinə malikdir. Faylda bircə simvol belə dəyişsə, brauzeriniz onu işlətməkdən imtina edir.",
      "sec.s6.l": "Hansı koddan asılı olduğunuzu dəqiq bilin və onu yoxlayın.",

      "sec.s7.h": "Həmişə şifrələnmiş",
      "sec.s7.t": "İctimai Wi-Fi şəbəkəsində hücumçu şifrələnməmiş trafiki oxumağa və ya dəyişməyə, yaxud saytı xəbərsiz HTTPS-dən adi HTTP-yə endirməyə çalışa bilər.",
      "sec.s7.d": "Sayt yalnız HTTPS üzərindən açılır, HSTS başlığı isə brauzerinizə bu sayt üçün bundan sonra adi HTTP-ni qəbul etməməyi bildirir.",
      "sec.s7.l": "Ötürülən hər şeyi şifrələyin və heç kimə bunu söndürməyə imkan verməyin.",

      "sec.s8.h": "Mətn mətn olaraq qalır",
      "sec.s8.t": "Sayt istifadəçinin yazdığını birbaşa səhifəyə və ya verilənlər bazası sorğusuna əlavə etsə, hücumçu şərhin və ya forma sahəsinin içində kod gizlədə bilər.",
      "sec.s8.d": "Yazdığınız hər şey, məsələn, şərhlər, istifadəçi adları və axtarışlar, adi mətn kimi göstərilir. Şərhdə <script> yazsanız, sadəcə həmin simvollar görünəcək. Verilənlər bazası sorğuları məlumatı və əmrləri bir-birindən ayrı saxlayır, ona görə də daxil etdiyiniz mətn heç vaxt SQL kimi icra olunmur.",
      "sec.s8.l": "Çıxışı ekranlaşdırın (escape edin) və heç vaxt istifadəçi girişindən kod qurmayın.",

      "sec.s9.h": "Gizli çərçivələr yoxdur",
      "sec.s9.t": "Klikcekinqdə (clickjacking) hücumçu saytı öz səhifəsindəki görünməz çərçivəyə yükləyir və sizi görmədiyiniz düymələrə basmağa aldadır.",
      "sec.s9.d": "SyntaxSec brauzerlərə onu heç vaxt başqa saytın çərçivəsində göstərməməyi bildirir.",
      "sec.s9.l": "Səhifəni kimin yerləşdirə biləcəyinə səhifə özü qərar verməlidir.",

      "sec.s10.h": "Daxil etdikləriniz cihazınızda qalır",
      "sec.s10.t": "Parolunuzu serverə göndərən parol yoxlayıcısı parolları toplamaq üçün ideal üsul olardı.",
      "sec.s10.d": "Parol auditi, keçid yoxlayıcısı, məktub yoxlayıcısı və heş alətləri tamamilə brauzerinizdə işləyir. Sızma yoxlaması parolun özünü deyil, yalnız parolunuzun heşinin ilk 5 simvolunu göndərir, qalan hissəni isə cihazınızda müqayisə edir (buna k-anonimlik deyilir). Məktub yoxlayıcısı üçün ekran şəkilləri də cihazınızda oxunur.",
      "sec.s10.l": "Mümkün qədər az məlumat toplayın. Heç vaxt almadığınız məlumat sızmaz.",

      "sec.youH": "Özünüz nə edə bilərsiniz",
      "sec.youP": "Sayt öz tərəfini qoruyur. Hesabınız ən təhlükəsiz o zaman olur ki, siz də uzun və təkrarsız parol istifadə edəsiniz (parol meneceri kömək edir), xidmət imkan verən hər yerdə çoxfaktorlu autentifikasiyanı aktiv edəsiniz və fişinqə qarşı ayıq olasınız.",
      "sec.note": "Bu səhifə istifadə olunan qoruma növlərini təsvir edir, onların dəqiq parametrlərini yox.",

      "sec.term.xss": "XSS (saytlararası skriptinq)",
      "sec.term.sql-injection": "SQL inyeksiyası",
      "sec.term.https-tls": "HTTPS və TLS",
      "sec.term.hashing": "Heşləmə",
      "sec.term.brute-force": "Kobud güc hücumu",
      "sec.term.ddos": "DDoS hücumu",
      "sec.term.mfa": "Çoxfaktorlu autentifikasiya (MFA)",
      "sec.term.password-manager": "Parol meneceri",
      "sec.term.phishing": "Fişinq",
      "sec.term.attack-t1068": "İmtiyazların artırılması üçün istismar",
      "sec.term.attack-t1195-002": "Proqram təminatı təchizat zəncirinin ələ keçirilməsi",
      "sec.term.attack-t1539": "Veb sessiya kukisinin oğurlanması"
    }
  });

  /* One entry per card. "terms" are glossary slugs: term-detail.html accepts a slug as ?id=. */
  var SECTIONS = [
    { key: "s1", emoji: "🗄️", tint: "tint-mint", terms: [] },
    { key: "s2", emoji: "⚖️", tint: "", terms: [] },
    { key: "s3", emoji: "🛡️", tint: "tint-sun", terms: ["attack-t1068"] },
    { key: "s4", emoji: "⏱️", tint: "tint-coral", terms: ["brute-force", "ddos"] },
    { key: "s5", emoji: "📜", tint: "", terms: ["xss", "attack-t1539"] },
    { key: "s6", emoji: "🔏", tint: "tint-mint", terms: ["attack-t1195-002"] },
    { key: "s7", emoji: "🔒", tint: "tint-sun", terms: ["https-tls"] },
    { key: "s8", emoji: "🔤", tint: "tint-coral", terms: ["xss", "sql-injection"] },
    { key: "s9", emoji: "🖼️", tint: "", terms: [] },
    { key: "s10", emoji: "💻", tint: "tint-mint", terms: ["hashing", "password-manager"] }
  ];
  var YOU_TERMS = ["password-manager", "mfa", "phishing"];

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function termLinks(slugs, box) {
    box = box || el("div", "chips");
    box.textContent = "";
    slugs.forEach(function (slug) {
      var a = el("a", "chip", SS.t("sec.term." + slug));
      a.href = "term-detail.html?id=" + encodeURIComponent(slug);
      a.style.textDecoration = "none";
      box.appendChild(a);
    });
    return box;
  }

  function line(labelKey, textKey) {
    var p = el("p", "small");
    p.appendChild(el("strong", "", SS.t(labelKey) + ": "));
    p.appendChild(document.createTextNode(SS.t(textKey)));
    return p;
  }

  function render() {
    var list = document.getElementById("sec-list");
    list.textContent = "";
    SECTIONS.forEach(function (s) {
      var card = el("article", "card" + (s.tint ? " " + s.tint : ""));
      var emoji = el("div", "emoji", s.emoji);
      emoji.setAttribute("aria-hidden", "true");
      card.appendChild(emoji);
      card.appendChild(el("h3", "", SS.t("sec." + s.key + ".h")));
      card.appendChild(line("sec.threat", "sec." + s.key + ".t"));
      card.appendChild(line("sec.does", "sec." + s.key + ".d"));
      card.appendChild(line("sec.lesson", "sec." + s.key + ".l"));
      if (s.terms.length) {
        card.appendChild(el("p", "small dim", SS.t("sec.learn")));
        card.appendChild(termLinks(s.terms));
      }
      list.appendChild(card);
    });
    termLinks(YOU_TERMS, document.getElementById("sec-you-links"));
  }

  document.addEventListener("langchange", render);
  render();
})();
