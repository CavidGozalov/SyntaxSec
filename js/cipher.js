/* SyntaxSec — cipher-lab.html (Task 5).
   Caesar (with brute force), Vigenère (with an automatic crack), XOR (text/hex,
   key-reuse demo) and AES-GCM through the browser's Web Crypto API, with a key
   made from a password by PBKDF2. A live letter-frequency chart compares the
   ciphertext with typical English. Everything runs in this page; nothing is
   sent anywhere. Hex and base64 helpers come from js/hash.js. */
(function () {
  "use strict";
  var SS = window.SS, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "cipher.title": "Cipher Lab", "cipher.h1": "Cipher Lab",
      "cipher.lead": "See why old ciphers break and why modern encryption is different. Everything runs in your browser; nothing you type is sent anywhere.",
      "cipher.tCaesar": "Caesar", "cipher.tVig": "Vigenère", "cipher.tXor": "XOR", "cipher.tAes": "AES-GCM",
      "cipher.input": "Input", "cipher.output": "Result", "cipher.mode": "Encrypt or decrypt",
      "cipher.encrypt": "Encrypt", "cipher.decrypt": "Decrypt",
      "cipher.moreH": "Learn more", "cipher.topic": "Cryptography topic",
      "cipher.termEnc": "Encryption", "cipher.termSalt": "Salt", "cipher.termHash": "Hashing", "cipher.termSig": "Digital signature",
      "cipher.lessonH": "Lesson", "cipher.how": "How it works", "cipher.breaks": "How it breaks", "cipher.instead": "What to use instead",

      "cz.h": "Caesar cipher", "cz.p": "Every letter moves the same number of places along the alphabet.",
      "cz.shift": "Shift", "cz.bruteH": "Brute force: all 25 shifts",
      "cz.bruteP": "An attacker doesn't need the key: they just try every shift. The most English-looking result is marked.",
      "cz.best": "best guess", "cz.shiftN": "Shift {n}",
      "cz.how": "Pick a number from 1 to 25. Each letter moves that many places forward: with a shift of 3, A becomes D and Z wraps round to C. Decrypting moves the letters back.",
      "cz.break": "There are only 25 keys, so trying all of them takes a moment, as the list above shows. The letter pattern also stays the same: the most common letter is probably E shifted.",
      "cz.use": "Nothing: a Caesar cipher only hides text from someone who isn't trying. For real secrets use modern encryption such as AES-GCM.",

      "vg.h": "Vigenère cipher", "vg.p": "A keyword gives a different Caesar shift to each letter, repeating the keyword over and over.",
      "vg.key": "Keyword (letters A–Z)", "vg.noKey": "Type a keyword with at least one letter A–Z.",
      "vg.crackH": "Break it without the key",
      "vg.crackP": "This guesses the keyword length from repeating patterns, then cracks each position like a Caesar cipher. It works best with 200 or more letters.",
      "vg.crackBtn": "Try to break the ciphertext",
      "vg.short": "The ciphertext has only {n} letters. The attack needs at least 40, and works best with 200 or more.",
      "vg.found": "Guessed keyword length: {len}. Guessed keyword: {key}",
      "vg.warnShort": "Only {n} letters: with so little text the guess may be wrong.",
      "vg.icH": "How alike the letters are for each keyword length (index of coincidence)",
      "vg.icP": "English text scores about 0.067; random letters about 0.038. The right length makes every column look like English.",
      "vg.preview": "Decrypted with the guessed keyword:",
      "vg.how": "Each letter of the keyword is a shift: A = 0, B = 1 … Z = 25. The keyword repeats along the message, so the same letter can turn into different letters. For centuries it was called “the unbreakable cipher”.",
      "vg.break": "The keyword repeats. Taking every 5th letter (for a 5-letter keyword) gives a plain Caesar cipher, which frequency analysis cracks. The keyword length shows up because those columns look like English again.",
      "vg.use": "Modern encryption such as AES-GCM. A cipher whose key repeats will always leak patterns.",

      "xr.h": "XOR cipher", "xr.p": "Each byte of the message is combined with a byte of the key using XOR. Doing it twice with the same key gives the message back.",
      "xr.format": "Input format", "xr.asText": "Input is text", "xr.asHex": "Input is hex",
      "xr.key": "Key (text)", "xr.outHex": "Result as hex", "xr.outText": "Result as text", "xr.swap": "Use result as input",
      "xr.noKey": "Type a key.", "xr.badHex": "This is not valid hex: use pairs of 0–9 and a–f.",
      "xr.unreadable": "(not readable text: these bytes include control characters)",
      "xr.reuseH": "Why a key must never be reused",
      "xr.reuseP": "If an attacker knows (or guesses) part of a message, XOR-ing it with the ciphertext reveals the key, and then every other message sent with that key.",
      "xr.reuseBtn": "XOR the message with its ciphertext",
      "xr.reuseOut": "message ⊕ ciphertext = {key}", "xr.reuseNote": "That is the key, repeated. One known message gives away the key for all of them.",
      "xr.reuseText": "Switch to “Input is text” and type a message for this demo.",
      "xr.how": "XOR compares two bits: the same gives 0, different gives 1. XOR-ing a message with a key scrambles it; XOR-ing again with the same key unscrambles it.",
      "xr.break": "A short key repeats, so the same patterns appear again and again. Worse, if a key is ever reused, message ⊕ ciphertext gives the key straight back.",
      "xr.use": "XOR is a building block, not a cipher by itself. A one-time pad (a truly random key as long as the message, used once) is unbreakable but impractical; real systems use AES-GCM or ChaCha20-Poly1305.",

      "ae.h": "AES-GCM with a password",
      "ae.p": "Real, modern encryption done by your browser's built-in Web Crypto. A key is made from your password with PBKDF2, then AES-GCM encrypts and seals the message.",
      "ae.noCrypto": "Your browser can't use Web Crypto on this page. It needs a secure connection (https).",
      "ae.pass": "Password", "ae.plain": "Message", "ae.salt": "Salt", "ae.iv": "IV (nonce)", "ae.ct": "Ciphertext + tag",
      "ae.decH": "Decrypt", "ae.decP": "The package below is salt + IV + ciphertext together. Decrypting needs the same password.",
      "ae.pkg": "Encrypted package (base64)", "ae.tamper": "Change one character and decrypt",
      "ae.partsH": "What the parts mean",
      "ae.exPbkdf2": "<b>PBKDF2</b> turns the password into a 256-bit key by hashing it 600,000 times. That makes each guess slow for an attacker who tries many passwords.",
      "ae.exSalt": "<b>Salt</b>: 16 random bytes mixed into the key. The same password gives a different key every time, so attackers can't use precomputed tables. It isn't secret.",
      "ae.exIv": "<b>IV (nonce)</b>: 12 random bytes that make every encryption different, even of the same message. It must never repeat with the same key. It isn't secret either.",
      "ae.exTag": "<b>Tag</b>: the last 16 bytes of the ciphertext. GCM checks it when decrypting, so any change to the package is detected and decryption fails.",
      "ae.note": "A learning tool: for real secrets, use established tools such as a password manager or full-disk encryption.",
      "ae.needPass": "Type a password first.", "ae.working": "Making the key from the password…",
      "ae.encDone": "Encrypted. Making the key took {ms} ms: that slowness is on purpose.",
      "ae.needPkg": "Encrypt a message first, or paste a package.",
      "ae.badPkg": "This is not a valid package: it should be the base64 text made by Encrypt.",
      "ae.decOk": "Decrypted. The tag matched, so the package wasn't changed.",
      "ae.decFail": "Decryption failed: the password is wrong, or the package was changed. GCM's tag detects any change, even one character.",
      "ae.tampered": "Changed character {i} from “{from}” to “{to}”.",
      "ae.how": "AES is a block cipher used everywhere (HTTPS, Wi-Fi, disk encryption). GCM mode adds a tag that proves the data wasn't changed. PBKDF2 turns a human password into a strong key.",
      "ae.break": "Not by frequency analysis: the output looks random, as the chart shows. The weak points are around it: a weak password, a reused IV, or a key left where an attacker can read it.",
      "ae.use": "This is the modern choice. Use it through well-tested libraries or tools, with a strong password or a random key, and never reuse an IV with the same key.",

      "fq.h": "Letter frequency", "fq.english": "Typical English", "fq.text": "This ciphertext",
      "fq.count": "({n} letters counted)",
      "fq.pCaesar": "Caesar keeps the shape of English: the bars are the same, just moved along. That is how the cipher is broken.",
      "fq.pVig": "Vigenère flattens the shape, but each keyword position is still a Caesar cipher underneath.",
      "fq.pXor": "XOR works on bytes, not letters, so there is no letter chart. Its weak point is key reuse, shown above.",
      "fq.pAes": "The letters of the AES ciphertext (in base64) are spread evenly: no pattern is left to analyse.",
      "fq.pAesEmpty": "Encrypt a message to see the letters of the AES ciphertext.",
      "fq.colLetter": "Letter",
      "fq.az": "Note on Azerbaijani: these classical ciphers only shift the 26 letters A–Z. Letters such as ə, ğ, ı, ö, ş, ü and ç pass through unchanged, which leaks part of the message. A real Azerbaijani version would need the 32-letter alphabet and its own frequency table."
    },
    az: {
      "cipher.title": "Şifr Laboratoriyası", "cipher.h1": "Şifr Laboratoriyası",
      "cipher.lead": "Köhnə şifrlərin niyə sındırıldığını və müasir şifrələmənin nə ilə fərqləndiyini görün. Hər şey brauzerinizdə işləyir; yazdığınız heç nə heç yerə göndərilmir.",
      "cipher.tCaesar": "Sezar", "cipher.tVig": "Vijener", "cipher.tXor": "XOR", "cipher.tAes": "AES-GCM",
      "cipher.input": "Giriş", "cipher.output": "Nəticə", "cipher.mode": "Şifrələ və ya deşifrə et",
      "cipher.encrypt": "Şifrələ", "cipher.decrypt": "Deşifrə et",
      "cipher.moreH": "Ətraflı öyrənin", "cipher.topic": "Kriptoqrafiya mövzusu",
      "cipher.termEnc": "Şifrələmə", "cipher.termSalt": "Duz (salt)", "cipher.termHash": "Heşləmə", "cipher.termSig": "Rəqəmsal imza",
      "cipher.lessonH": "Dərs", "cipher.how": "Necə işləyir", "cipher.breaks": "Necə sındırılır", "cipher.instead": "Əvəzinə nədən istifadə etməli",

      "cz.h": "Sezar şifri", "cz.p": "Hər hərf əlifba boyunca eyni sayda yer sürüşür.",
      "cz.shift": "Sürüşmə", "cz.bruteH": "Kobud güc: bütün 25 sürüşmə",
      "cz.bruteP": "Hücumçuya açar lazım deyil: o, sadəcə hər sürüşməni yoxlayır. İngilis dilinə ən çox bənzəyən nəticə işarələnib.",
      "cz.best": "ən yaxşı təxmin", "cz.shiftN": "Sürüşmə {n}",
      "cz.how": "1-dən 25-ə qədər bir rəqəm seçin. Hər hərf o qədər irəli sürüşür: 3 sürüşmə ilə A D olur, Z isə dövr edib C olur. Deşifrə hərfləri geri qaytarır.",
      "cz.break": "Cəmi 25 açar var, ona görə hamısını yoxlamaq bir an çəkir, yuxarıdakı siyahının göstərdiyi kimi. Hərf nümunəsi də dəyişmir: ən çox rast gələn hərf çox güman ki, sürüşmüş E-dir.",
      "cz.use": "Heç nə: Sezar şifri mətni yalnız onu açmağa çalışmayan adamdan gizlədir. Real sirlər üçün AES-GCM kimi müasir şifrələmədən istifadə edin.",

      "vg.h": "Vijener şifri", "vg.p": "Açar söz hər hərfə fərqli Sezar sürüşməsi verir və açar söz təkrar-təkrar işlənir.",
      "vg.key": "Açar söz (A–Z hərfləri)", "vg.noKey": "Ən azı bir A–Z hərfi olan açar söz yazın.",
      "vg.crackH": "Açarsız sındırın",
      "vg.crackP": "Bu, açar sözün uzunluğunu təkrarlanan nümunələrdən təxmin edir, sonra hər mövqeyi Sezar şifri kimi sındırır. 200 və daha çox hərflə ən yaxşı işləyir.",
      "vg.crackBtn": "Şifrlənmiş mətni sındırmağa çalış",
      "vg.short": "Şifrlənmiş mətndə cəmi {n} hərf var. Hücum üçün ən azı 40 hərf lazımdır, 200 və daha çoxu ilə ən yaxşı işləyir.",
      "vg.found": "Təxmin edilən açar söz uzunluğu: {len}. Təxmin edilən açar söz: {key}",
      "vg.warnShort": "Cəmi {n} hərf: bu qədər az mətnlə təxmin səhv ola bilər.",
      "vg.icH": "Hər açar söz uzunluğu üçün hərflərin oxşarlığı (təsadüf indeksi)",
      "vg.icP": "İngilis mətni təxminən 0.067, təsadüfi hərflər isə təxminən 0.038 bal alır. Düzgün uzunluqda hər sütun ingilis mətninə bənzəyir.",
      "vg.preview": "Təxmin edilən açar sözlə deşifrə:",
      "vg.how": "Açar sözün hər hərfi bir sürüşmədir: A = 0, B = 1 … Z = 25. Açar söz mesaj boyunca təkrarlanır, ona görə eyni hərf fərqli hərflərə çevrilə bilər. Əsrlər boyu ona “sındırılmaz şifr” deyiblər.",
      "vg.break": "Açar söz təkrarlanır. Hər 5-ci hərfi götürmək (5 hərfli açar söz üçün) adi Sezar şifri verir və tezlik təhlili onu sındırır. Açar sözün uzunluğu üzə çıxır, çünki həmin sütunlar yenidən ingilis mətninə bənzəyir.",
      "vg.use": "AES-GCM kimi müasir şifrələmə. Açarı təkrarlanan şifr həmişə nümunələri sızdıracaq.",

      "xr.h": "XOR şifri", "xr.p": "Mesajın hər baytı XOR vasitəsilə açarın bir baytı ilə birləşdirilir. Eyni açarla iki dəfə etmək mesajı geri qaytarır.",
      "xr.format": "Giriş formatı", "xr.asText": "Giriş mətndir", "xr.asHex": "Giriş hex-dir",
      "xr.key": "Açar (mətn)", "xr.outHex": "Nəticə hex kimi", "xr.outText": "Nəticə mətn kimi", "xr.swap": "Nəticəni giriş kimi istifadə et",
      "xr.noKey": "Açar yazın.", "xr.badHex": "Bu düzgün hex deyil: 0–9 və a–f cütlərindən istifadə edin.",
      "xr.unreadable": "(oxuna bilən mətn deyil: bu baytlarda idarəetmə simvolları var)",
      "xr.reuseH": "Açar niyə heç vaxt təkrar istifadə olunmamalıdır",
      "xr.reuseP": "Hücumçu mesajın bir hissəsini bilsə (və ya təxmin etsə), onu şifrlənmiş mətnlə XOR etmək açarı, sonra isə həmin açarla göndərilən bütün digər mesajları üzə çıxarır.",
      "xr.reuseBtn": "Mesajı öz şifrlənmiş mətni ilə XOR et",
      "xr.reuseOut": "mesaj ⊕ şifrlənmiş mətn = {key}", "xr.reuseNote": "Bu, təkrarlanan açardır. Bir məlum mesaj hamısının açarını ələ verir.",
      "xr.reuseText": "Bu nümayiş üçün “Giriş mətndir” seçin və mesaj yazın.",
      "xr.how": "XOR iki biti müqayisə edir: eyni olsa 0, fərqli olsa 1. Mesajı açarla XOR etmək onu qarışdırır; eyni açarla yenidən XOR etmək onu açır.",
      "xr.break": "Qısa açar təkrarlanır, ona görə eyni nümunələr dəfələrlə görünür. Daha pisi, açar təkrar istifadə olunsa, mesaj ⊕ şifrlənmiş mətn açarı birbaşa qaytarır.",
      "xr.use": "XOR özü şifr deyil, tikinti blokudur. Birdəfəlik bloknot (mesaj qədər uzun, həqiqətən təsadüfi və bir dəfə işlənən açar) sındırılmazdır, amma praktik deyil; real sistemlər AES-GCM və ya ChaCha20-Poly1305 istifadə edir.",

      "ae.h": "Parol ilə AES-GCM",
      "ae.p": "Brauzerinizin daxili Web Crypto vasitəsi ilə real, müasir şifrələmə. Parolunuzdan PBKDF2 ilə açar yaradılır, sonra AES-GCM mesajı şifrələyib möhürləyir.",
      "ae.noCrypto": "Brauzeriniz bu səhifədə Web Crypto-dan istifadə edə bilmir. Bunun üçün təhlükəsiz bağlantı (https) lazımdır.",
      "ae.pass": "Parol", "ae.plain": "Mesaj", "ae.salt": "Duz (salt)", "ae.iv": "IV (nonce)", "ae.ct": "Şifrlənmiş mətn + teq",
      "ae.decH": "Deşifrə", "ae.decP": "Aşağıdakı paket duz + IV + şifrlənmiş mətnin birləşməsidir. Deşifrə üçün eyni parol lazımdır.",
      "ae.pkg": "Şifrlənmiş paket (base64)", "ae.tamper": "Bir simvolu dəyiş və deşifrə et",
      "ae.partsH": "Hissələr nə deməkdir",
      "ae.exPbkdf2": "<b>PBKDF2</b> parolu 600 000 dəfə heşləyərək 256 bitlik açara çevirir. Bu, çoxlu parol sınayan hücumçu üçün hər təxmini yavaşladır.",
      "ae.exSalt": "<b>Duz (salt)</b>: açara qatılan 16 təsadüfi bayt. Eyni parol hər dəfə fərqli açar verir, ona görə hücumçular əvvəlcədən hazırlanmış cədvəllərdən istifadə edə bilmir. O, sirr deyil.",
      "ae.exIv": "<b>IV (nonce)</b>: eyni mesaj belə olsa, hər şifrələməni fərqli edən 12 təsadüfi bayt. Eyni açarla heç vaxt təkrarlanmamalıdır. O da sirr deyil.",
      "ae.exTag": "<b>Teq</b>: şifrlənmiş mətnin son 16 baytı. GCM deşifrə zamanı onu yoxlayır, ona görə paketdəki istənilən dəyişiklik aşkarlanır və deşifrə alınmır.",
      "ae.note": "Bu, öyrənmə alətidir: real sirlər üçün parol meneceri və ya tam disk şifrələməsi kimi sınanmış alətlərdən istifadə edin.",
      "ae.needPass": "Əvvəlcə parol yazın.", "ae.working": "Paroldan açar yaradılır…",
      "ae.encDone": "Şifrələndi. Açarın yaradılması {ms} ms çəkdi: bu yavaşlıq qəsdəndir.",
      "ae.needPkg": "Əvvəlcə mesaj şifrələyin və ya paket yapışdırın.",
      "ae.badPkg": "Bu düzgün paket deyil: o, Şifrələ düyməsinin yaratdığı base64 mətni olmalıdır.",
      "ae.decOk": "Deşifrə edildi. Teq uyğun gəldi, deməli paket dəyişdirilməyib.",
      "ae.decFail": "Deşifrə alınmadı: parol səhvdir və ya paket dəyişdirilib. GCM-in teqi istənilən dəyişikliyi, hətta bir simvolu belə aşkar edir.",
      "ae.tampered": "{i}. simvol dəyişdirildi: “{from}” → “{to}”.",
      "ae.how": "AES hər yerdə (HTTPS, Wi-Fi, disk şifrələməsi) istifadə olunan blok şifridir. GCM rejimi məlumatın dəyişdirilmədiyini sübut edən teq əlavə edir. PBKDF2 insan parolunu güclü açara çevirir.",
      "ae.break": "Tezlik təhlili ilə yox: diaqramın göstərdiyi kimi, nəticə təsadüfi görünür. Zəif nöqtələr ətrafdadır: zəif parol, təkrar istifadə olunan IV və ya hücumçunun oxuya biləcəyi yerdə qalmış açar.",
      "ae.use": "Bu, müasir seçimdir. Ondan sınanmış kitabxanalar və ya alətlər vasitəsilə, güclü parol və ya təsadüfi açarla istifadə edin və eyni açarla IV-ni heç vaxt təkrarlamayın.",

      "fq.h": "Hərf tezliyi", "fq.english": "Tipik ingilis dili", "fq.text": "Bu şifrlənmiş mətn",
      "fq.count": "({n} hərf sayılıb)",
      "fq.pCaesar": "Sezar ingilis dilinin formasını saxlayır: sütunlar eynidir, sadəcə sürüşüb. Şifr məhz belə sındırılır.",
      "fq.pVig": "Vijener formanı hamarlayır, amma açar sözün hər mövqeyi altında yenə Sezar şifridir.",
      "fq.pXor": "XOR hərflərlə yox, baytlarla işləyir, ona görə hərf diaqramı yoxdur. Onun zəif nöqtəsi yuxarıda göstərilən açarın təkrar istifadəsidir.",
      "fq.pAes": "AES şifrlənmiş mətninin (base64-də) hərfləri bərabər paylanıb: təhlil üçün heç bir nümunə qalmayıb.",
      "fq.pAesEmpty": "AES şifrlənmiş mətninin hərflərini görmək üçün mesaj şifrələyin.",
      "fq.colLetter": "Hərf",
      "fq.az": "Azərbaycan dili haqqında qeyd: bu klassik şifrlər yalnız 26 A–Z hərfini sürüşdürür. ə, ğ, ı, ö, ş, ü və ç kimi hərflər dəyişmədən keçir və bu, mesajın bir hissəsini sızdırır. Əsl Azərbaycan versiyası üçün 32 hərfli əlifba və ayrıca tezlik cədvəli lazım olardı."
    }
  });

  /* Typical letter frequencies of English text, in % (A … Z). */
  var EN_FREQ = [8.167, 1.492, 2.782, 4.253, 12.702, 2.228, 2.015, 6.094, 6.966, 0.153, 0.772, 4.025, 2.406,
    6.749, 7.507, 1.929, 0.095, 5.987, 6.327, 9.056, 2.758, 0.978, 2.360, 0.150, 1.974, 0.074];
  var AES_ITERATIONS = 600000, SALT_BYTES = 16, IV_BYTES = 12, TAG_BYTES = 16;
  var subtle = window.crypto && window.crypto.subtle ? window.crypto.subtle : null;

  var DEFAULTS = {
    caesar: "Attack at dawn. Meet me by the old bridge.",
    vigenere: "Security is a process, not a product. Every system has weak points, and attackers look for the easiest way in. " +
      "Classical ciphers were once trusted to protect secret letters between kings and generals, but patient people with pencils " +
      "and paper learned to count letters and break them. Today we count letters with computers in a fraction of a second, so the " +
      "lesson is simple: never invent your own cipher, and always use well tested modern encryption.",
    xor: "Meet at noon",
    aes: "The meeting moved to Friday."
  };

  /* ------------------------------------------------------------ shared helpers */
  /* Shift one A–Z / a–z letter by k places; any other character is returned unchanged. */
  function shiftChar(ch, k) {
    var c = ch.charCodeAt(0), base = c >= 65 && c <= 90 ? 65 : c >= 97 && c <= 122 ? 97 : 0;
    if (!base) return ch;
    return String.fromCharCode(((c - base + k) % 26 + 26) % 26 + base);
  }
  function letterCounts(text) {
    var counts = [], n = 0;
    for (var i = 0; i < 26; i++) counts.push(0);
    for (var j = 0; j < text.length; j++) {
      var c = text.charCodeAt(j);
      if (c >= 97 && c <= 122) c -= 32;
      if (c >= 65 && c <= 90) { counts[c - 65]++; n++; }
    }
    return { counts: counts, n: n };
  }
  /* Chi-squared distance from English: lower = more English-looking. */
  function chiSquared(text) {
    var r = letterCounts(text);
    if (!r.n) return Infinity;
    var sum = 0;
    for (var i = 0; i < 26; i++) {
      var expected = EN_FREQ[i] / 100 * r.n;
      sum += Math.pow(r.counts[i] - expected, 2) / expected;
    }
    return sum;
  }
  function pressed(groupId) { var b = document.querySelector("#" + groupId + ' [aria-pressed="true"]'); return b ? b.getAttribute("data-mode") || b.getAttribute("data-format") : null; }
  function bindToggle(groupId, onChange) {
    $(groupId).addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      SS.$$("#" + groupId + " button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      onChange();
    });
  }
  /* Messages are stored as keys so they follow a language switch. */
  function say(el, key, vars, kind, text) {
    el._msg = key ? { key: key, vars: vars, kind: kind || "info", text: text } : null;
    paint(el);
  }
  function paint(el) {
    var m = el._msg;
    if (!m) { el.innerHTML = ""; el.className = el.className.replace(/\s*\b(ok|bad|info)\b/g, ""); return; }
    if (el.tagName === "P") { el.textContent = SS.t(m.key, m.vars); el.className = "form-msg " + (m.kind === "info" ? "" : m.kind); return; }
    el.innerHTML = '<div class="notice ' + m.kind + '"><span class="grow">' + e(SS.t(m.key, m.vars)) + "</span></div>" +
      (m.text !== undefined ? '<div class="out" style="margin-top:10px">' + e(m.text) + "</div>" : "");
  }

  /* ------------------------------------------------------------ tabs */
  var TABS = ["caesar", "vigenere", "xor", "aes"], current = "caesar";
  function showTab(name, scroll) {
    if (TABS.indexOf(name) === -1) name = "caesar";
    current = name;
    TABS.forEach(function (t) { $("panel-" + t).hidden = t !== name; });
    SS.$$("#cipher-tabs .tab").forEach(function (b) { b.setAttribute("aria-selected", String(b.getAttribute("data-tab") === name)); });
    if (scroll) $("cipher-tabs").scrollIntoView({ block: "start" });
    renderChart();
  }
  $("cipher-tabs").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-tab]"); if (!b) return;
    history.replaceState(null, "", "#" + b.getAttribute("data-tab"));
    showTab(b.getAttribute("data-tab"));
  });
  window.addEventListener("hashchange", function () { showTab(location.hash.slice(1), true); });

  /* ------------------------------------------------------------ lessons */
  var LESSONS = { cz: "cz", vg: "vg", xr: "xr", ae: "ae" };
  function renderLessons() {
    SS.$$("[data-lesson]").forEach(function (box) {
      var k = LESSONS[box.getAttribute("data-lesson")];
      box.innerHTML = "<h3>📘 " + e(SS.t("cipher.lessonH")) + '</h3><div class="lesson-grid">' +
        [["cipher.how", k + ".how"], ["cipher.breaks", k + ".break"], ["cipher.instead", k + ".use"]].map(function (p) {
          return "<div><h4>" + e(SS.t(p[0])) + '</h4><p class="small">' + e(SS.t(p[1])) + "</p></div>";
        }).join("") + "</div>";
    });
  }

  /* ------------------------------------------------------------ Caesar */
  function caesar(text, k) { return text.replace(/[A-Za-z]/g, function (ch) { return shiftChar(ch, k); }); }
  function renderCaesar() {
    var text = $("cz-in").value, k = Number($("cz-shift").value), enc = pressed("cz-mode") === "enc";
    $("cz-shift-val").textContent = String(k);
    $("cz-out").textContent = caesar(text, enc ? k : -k);
    /* Brute force always attacks the ciphertext. */
    var cipherText = enc ? $("cz-out").textContent : text, tries = [], best = 1;
    for (var s = 1; s <= 25; s++) {
      var plain = caesar(cipherText, -s);
      tries.push(plain);
      if (chiSquared(plain) < chiSquared(tries[best - 1])) best = s;
    }
    var any = letterCounts(cipherText).n > 0;
    $("cz-brute").innerHTML = tries.map(function (p, i) {
      var isBest = any && i + 1 === best, shown = p.length > 90 ? p.slice(0, 90) + "…" : p;
      return "<li" + (isBest ? ' class="best"' : "") + '><span class="brute-n">' + e(SS.t("cz.shiftN", { n: i + 1 })) + '</span><span class="mono">' + e(shown) + "</span>" +
        (isBest ? ' <span class="badge mint">' + e(SS.t("cz.best")) + "</span>" : "") + "</li>";
    }).join("");
    if (current === "caesar") renderChart();
  }
  $("cz-in").addEventListener("input", renderCaesar);
  $("cz-shift").addEventListener("input", renderCaesar);
  bindToggle("cz-mode", renderCaesar);

  /* ------------------------------------------------------------ Vigenère */
  function vigKey() { return $("vg-key").value.toUpperCase().replace(/[^A-Z]/g, ""); }
  function vigenere(text, key, dir) {
    var j = 0;
    return text.replace(/[A-Za-z]/g, function (ch) { return shiftChar(ch, dir * (key.charCodeAt(j++ % key.length) - 65)); });
  }
  function vigCipherText() { return pressed("vg-mode") === "enc" ? (vigKey() ? $("vg-out").textContent : "") : $("vg-in").value; }
  function renderVig() {
    var key = vigKey();
    $("vg-key").setAttribute("aria-invalid", String(!key));
    if (!key) $("vg-out").textContent = SS.t("vg.noKey");
    else $("vg-out").textContent = vigenere($("vg-in").value, key, pressed("vg-mode") === "enc" ? 1 : -1);
    $("vg-out").style.color = key ? "" : "var(--bad)";
    if (current === "vigenere") renderChart();
  }

  function indexOfCoincidence(letters) {
    var r = letterCounts(letters), sum = 0;
    if (r.n < 2) return 0;
    for (var i = 0; i < 26; i++) sum += r.counts[i] * (r.counts[i] - 1);
    return sum / (r.n * (r.n - 1));
  }
  function column(letters, len, start) { var out = ""; for (var i = start; i < letters.length; i += len) out += letters.charAt(i); return out; }
  /* 1) For each possible keyword length, split the letters into columns and
        measure how English-like they are (index of coincidence).
     2) Take the first length that looks like English (or the best one).
     3) Crack every column like a Caesar cipher with the chi-squared score. */
  function crackVig(text) {
    var letters = text.toUpperCase().replace(/[^A-Z]/g, "");
    if (letters.length < 40) return { short: letters.length };
    var maxLen = Math.min(20, Math.floor(letters.length / 8)), scores = [];
    for (var len = 1; len <= maxLen; len++) {
      var ic = 0;
      for (var c = 0; c < len; c++) ic += indexOfCoincidence(column(letters, len, c));
      scores.push({ len: len, ic: ic / len });
    }
    var pick = scores.filter(function (s) { return s.ic >= 0.06; })[0] ||
      scores.slice().sort(function (a, b) { return b.ic - a.ic; })[0];
    var key = "";
    for (var p = 0; p < pick.len; p++) {
      var col = column(letters, pick.len, p), bestShift = 0, bestScore = Infinity;
      for (var s = 0; s < 26; s++) {
        var score = chiSquared(caesar(col, -s));
        if (score < bestScore) { bestScore = score; bestShift = s; }
      }
      key += String.fromCharCode(65 + bestShift);
    }
    return { n: letters.length, len: pick.len, key: key, scores: scores, plain: vigenere(text, key, -1) };
  }
  var lastCrack = null;
  function renderCrack() {
    var r = lastCrack, out = $("vg-crack-out");
    if (!r) { out.innerHTML = ""; return; }
    if (r.short !== undefined) { out.innerHTML = '<div class="notice bad"><span class="grow">' + e(SS.t("vg.short", { n: r.short })) + "</span></div>"; return; }
    var top = Math.max.apply(null, r.scores.map(function (s) { return s.ic; })) || 1;
    out.innerHTML =
      '<div class="notice ok"><span aria-hidden="true">🔓</span><span class="grow"><b>' + e(SS.t("vg.found", { len: r.len, key: r.key })) + "</b></span></div>" +
      (r.n < 200 ? '<p class="small dim">' + e(SS.t("vg.warnShort", { n: r.n })) + "</p>" : "") +
      "<div><h4>" + e(SS.t("vg.icH")) + '</h4><p class="small dim">' + e(SS.t("vg.icP")) + '</p><div class="ic-list">' +
      r.scores.map(function (s) {
        return '<div class="ic-row' + (s.len === r.len ? " pick" : "") + '"><span class="mono">' + s.len + '</span><span class="ic-bar"><span style="width:' +
          Math.round(s.ic / top * 100) + '%"></span></span><span class="mono small">' + s.ic.toFixed(3) + "</span></div>";
      }).join("") + "</div></div>" +
      "<div><h4>" + e(SS.t("vg.preview")) + '</h4><div class="out">' + e(r.plain.length > 600 ? r.plain.slice(0, 600) + "…" : r.plain) + "</div></div>";
  }
  $("vg-in").addEventListener("input", function () { lastCrack = null; renderCrack(); renderVig(); });
  $("vg-key").addEventListener("input", function () { lastCrack = null; renderCrack(); renderVig(); });
  bindToggle("vg-mode", function () { lastCrack = null; renderCrack(); renderVig(); });
  $("vg-crack").addEventListener("click", function () { lastCrack = crackVig(vigCipherText()); renderCrack(); });

  /* ------------------------------------------------------------ XOR */
  function parseHex(text) {
    var h = text.replace(/0x/gi, "").replace(/[\s,:]/g, "");
    if (!/^([0-9a-fA-F]{2})*$/.test(h)) return null;
    var out = new Uint8Array(h.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
    return out;
  }
  function xorBytes(data, key) {
    var out = new Uint8Array(data.length);
    for (var i = 0; i < data.length; i++) out[i] = data[i] ^ key[i % key.length];
    return out;
  }
  function readable(bytes) {
    try {
      var s = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      return /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s) ? null : s;
    } catch (err) { return null; }
  }
  function spacedHex(bytes) { return SS.hash.hex(bytes).replace(/(..)(?!$)/g, "$1 "); }
  var xorResult = null;
  function renderXor() {
    var key = SS.hash.utf8($("xr-key").value), fmt = pressed("xr-format"), out = $("xr-out"), outText = $("xr-out-text");
    xorResult = null;
    out.style.color = "var(--bad)"; outText.textContent = "";
    if (!key.length) { out.textContent = SS.t("xr.noKey"); return; }
    var data = fmt === "hex" ? parseHex($("xr-in").value) : SS.hash.utf8($("xr-in").value);
    if (!data) { out.textContent = SS.t("xr.badHex"); return; }
    xorResult = xorBytes(data, key);
    out.style.color = "";
    out.textContent = spacedHex(xorResult);
    var text = readable(xorResult);
    outText.textContent = text === null ? SS.t("xr.unreadable") : text;
    outText.classList.toggle("dim", text === null);
  }
  $("xr-in").addEventListener("input", function () { say($("xr-reuse-out")); renderXor(); });
  $("xr-key").addEventListener("input", function () { say($("xr-reuse-out")); renderXor(); });
  bindToggle("xr-format", function () { say($("xr-reuse-out")); renderXor(); });
  $("xr-swap").addEventListener("click", function () {
    if (!xorResult) return;
    $("xr-in").value = spacedHex(xorResult);
    SS.$$("#xr-format button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-format") === "hex")); });
    say($("xr-reuse-out"));
    renderXor();
  });
  $("xr-reuse").addEventListener("click", function () {
    var box = $("xr-reuse-out");
    if (pressed("xr-format") !== "text" || !xorResult || !$("xr-in").value) return say(box, "xr.reuseText", null, "info");
    var revealed = readable(xorBytes(SS.hash.utf8($("xr-in").value), xorResult));
    say(box, "xr.reuseNote", null, "bad", SS.t("xr.reuseOut", { key: revealed === null ? "?" : revealed }));
  });

  /* ------------------------------------------------------------ AES-GCM */
  var aesCipherText = "";
  async function deriveKey(password, salt) {
    var base = await subtle.importKey("raw", SS.hash.utf8(password), "PBKDF2", false, ["deriveKey"]);
    return subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: AES_ITERATIONS, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  function busy(on) { ["ae-enc", "ae-dec", "ae-tamper"].forEach(function (id) { $(id).disabled = on; }); $("panel-aes").setAttribute("aria-busy", String(on)); }

  async function aesEncrypt() {
    var pass = $("ae-pass").value, msg = $("ae-enc-msg");
    if (!pass) { say(msg, "ae.needPass", null, "bad"); $("ae-pass").focus(); return; }
    busy(true); say(msg, "ae.working", null, "info");
    try {
      var salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES)), iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
      var t0 = performance.now(), key = await deriveKey(pass, salt), ms = Math.round(performance.now() - t0);
      var ct = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv: iv }, key, SS.hash.utf8($("ae-in").value)));
      var pkg = new Uint8Array(salt.length + iv.length + ct.length);
      pkg.set(salt); pkg.set(iv, salt.length); pkg.set(ct, salt.length + iv.length);
      $("ae-salt").textContent = SS.hash.hex(salt);
      $("ae-iv").textContent = SS.hash.hex(iv);
      aesCipherText = SS.hash.toBase64(ct);
      $("ae-ct").textContent = aesCipherText;
      $("ae-pkg").value = SS.hash.toBase64(pkg);
      say($("ae-dec-out"));
      say(msg, "ae.encDone", { ms: ms }, "ok");
    } catch (err) { console.error(err); say(msg, "ae.badPkg", null, "bad"); }
    busy(false);
    if (current === "aes") renderChart();
  }

  async function aesDecrypt(note) {
    var out = $("ae-dec-out"), pass = $("ae-pass").value, text = $("ae-pkg").value.trim(), bytes;
    if (!pass) { say(out, "ae.needPass", null, "bad"); $("ae-pass").focus(); return; }
    if (!text) { say(out, "ae.needPkg", null, "bad"); return; }
    try { bytes = SS.hash.fromBase64(text); } catch (err) { bytes = null; }
    if (!bytes || bytes.length < SALT_BYTES + IV_BYTES + TAG_BYTES) { say(out, "ae.badPkg", null, "bad"); return; }
    busy(true); say(out, "ae.working", null, "info");
    try {
      var key = await deriveKey(pass, bytes.slice(0, SALT_BYTES));
      var plain = await subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(SALT_BYTES, SALT_BYTES + IV_BYTES) }, key, bytes.slice(SALT_BYTES + IV_BYTES));
      say(out, "ae.decOk", null, "ok", new TextDecoder().decode(plain));
    } catch (err) {
      /* Wrong password and changed data fail the same way: the tag doesn't match. */
      say(out, "ae.decFail", null, "bad", note);
    }
    busy(false);
  }

  /* Change one base64 character well inside the ciphertext (away from the
     padding at the end), then try to decrypt: the tag check must fail. */
  function aesTamper() {
    var pkg = $("ae-pkg").value.trim();
    if (!pkg) { say($("ae-dec-out"), "ae.needPkg", null, "bad"); return; }
    var i = Math.floor(pkg.replace(/=+$/, "").length * 0.7), from = pkg.charAt(i), to = from === "A" ? "B" : "A";
    $("ae-pkg").value = pkg.slice(0, i) + to + pkg.slice(i + 1);
    aesDecrypt(SS.t("ae.tampered", { i: i + 1, from: from, to: to }));
  }

  if (!subtle) {
    $("ae-nocrypto").hidden = false;
    $("ae-nocrypto").innerHTML = '<div class="notice bad" style="margin-bottom:14px"><span class="grow">' + e(SS.t("ae.noCrypto")) + "</span></div>";
    busy(true);
  } else {
    $("ae-enc").addEventListener("click", aesEncrypt);
    $("ae-dec").addEventListener("click", function () { aesDecrypt(); });
    $("ae-tamper").addEventListener("click", aesTamper);
  }

  /* ------------------------------------------------------------ frequency chart */
  function chartText() {
    if (current === "caesar") return pressed("cz-mode") === "enc" ? $("cz-out").textContent : $("cz-in").value;
    if (current === "vigenere") return vigCipherText();
    if (current === "aes") return aesCipherText;
    return null;
  }
  function renderChart() {
    var text = chartText(), chart = $("fq-chart"), table = $("fq-table");
    var pKey = { caesar: "fq.pCaesar", vigenere: "fq.pVig", xor: "fq.pXor", aes: aesCipherText ? "fq.pAes" : "fq.pAesEmpty" }[current];
    $("fq-p").textContent = SS.t(pKey);
    var show = text !== null && !(current === "aes" && !aesCipherText);
    chart.hidden = !show; SS.$(".freq-legend").hidden = !show;
    if (!show) { table.innerHTML = ""; $("fq-count").textContent = ""; return; }
    var r = letterCounts(text), pct = r.counts.map(function (c) { return r.n ? c / r.n * 100 : 0; });
    var top = Math.max.apply(null, EN_FREQ.concat(pct));
    $("fq-count").textContent = SS.t("fq.count", { n: r.n });
    chart.innerHTML = EN_FREQ.map(function (en, i) {
      return '<div class="fq-col"><div class="fq-bars"><span class="en" style="height:' + (en / top * 100).toFixed(1) + '%"></span>' +
        '<span class="tx" style="height:' + (pct[i] / top * 100).toFixed(1) + '%"></span></div><span class="fq-l">' + String.fromCharCode(65 + i) + "</span></div>";
    }).join("");
    table.innerHTML = "<caption>" + e(SS.t("fq.h")) + "</caption><tr><th>" + e(SS.t("fq.colLetter")) + "</th><th>" + e(SS.t("fq.english")) + "</th><th>" + e(SS.t("fq.text")) + "</th></tr>" +
      EN_FREQ.map(function (en, i) { return "<tr><td>" + String.fromCharCode(65 + i) + "</td><td>" + en.toFixed(1) + "%</td><td>" + pct[i].toFixed(1) + "%</td></tr>"; }).join("");
  }

  /* ------------------------------------------------------------ start */
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-copy]"); if (!b) return;
    var src = $(b.getAttribute("data-copy"));
    SS.copy(src.value !== undefined ? src.value : src.textContent);
  });
  document.addEventListener("langchange", function () {
    renderLessons(); renderCaesar(); renderVig(); renderCrack(); renderXor(); renderChart();
    SS.$$("#ae-enc-msg, #ae-dec-out, #xr-reuse-out").forEach(paint);
    if (!subtle) $("ae-nocrypto").querySelector(".grow").textContent = SS.t("ae.noCrypto");
  });

  $("cz-in").value = DEFAULTS.caesar;
  $("vg-in").value = DEFAULTS.vigenere;
  $("xr-in").value = DEFAULTS.xor;
  $("ae-in").value = DEFAULTS.aes;
  renderLessons(); renderCaesar(); renderVig(); renderXor();
  showTab(location.hash.slice(1), !!location.hash);
})();
