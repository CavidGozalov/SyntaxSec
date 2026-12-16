/* SyntaxSec — removes personal details from a scam message IN THE BROWSER
   (Task 13, Scam Wall). Nothing here sends anything anywhere.

   SS.redact(text) → { text, counts: { email, link, iban, card, phone, name } }
     * email addresses              → [EMAIL]
     * links                        → only the domain, "defanged" so it can't
                                      be clicked: https://bad.example/x?id=7 → bad[.]example
     * IBANs (AZ21NABZ…)            → [IBAN]
     * 13–19 digit numbers          → [CARD]
     * phone numbers (+994 …, 050-…, any number with 9+ digits) → [PHONE]
     * names right after a greeting ("Hello Aysel", "Hörmətli Nigar xanım",
       "Здравствуйте, Анна")       → [NAME]
   Short numbers (codes, amounts like 1 000 000, dates like 15.12.2026) stay,
   because they are part of how the scam works and are not personal.
   The database (submit_scam) re-checks for emails, full links and 9+ digit
   numbers and refuses the text if any are left. */
(function () {
  "use strict";
  var SS = window.SS;

  /* Labels shared by the Scam Wall page and the admin Scam Wall tab. */
  SS.addStrings({
    en: {
      "sw.cat.bank": "🏦 Bank or card", "sw.cat.delivery": "📦 Parcel delivery", "sw.cat.prize": "🎁 Prize or lottery", "sw.cat.job": "💼 Job offer",
      "sw.cat.investment": "📈 Investment or crypto", "sw.cat.account": "🔑 Account or password", "sw.cat.shopping": "🛒 Online shop",
      "sw.cat.family": "👪 Family or friend in trouble", "sw.cat.other": "❓ Other",
      "sw.ch.sms": "💬 SMS", "sw.ch.email": "✉️ Email", "sw.ch.messenger": "📱 WhatsApp / Telegram", "sw.ch.social": "🌐 Social media", "sw.ch.phone": "📞 Phone call", "sw.ch.other": "❓ Other",
      "sw.lang.en": "English", "sw.lang.az": "Azerbaijani", "sw.lang.ru": "Russian", "sw.lang.other": "Other",
    },
    az: {
      "sw.cat.bank": "🏦 Bank və ya kart", "sw.cat.delivery": "📦 Bağlama çatdırılması", "sw.cat.prize": "🎁 Hədiyyə və ya lotereya", "sw.cat.job": "💼 İş təklifi",
      "sw.cat.investment": "📈 İnvestisiya və ya kripto", "sw.cat.account": "🔑 Hesab və ya parol", "sw.cat.shopping": "🛒 Onlayn mağaza",
      "sw.cat.family": "👪 Çətinə düşmüş ailə üzvü və ya dost", "sw.cat.other": "❓ Digər",
      "sw.ch.sms": "💬 SMS", "sw.ch.email": "✉️ E-poçt", "sw.ch.messenger": "📱 WhatsApp / Telegram", "sw.ch.social": "🌐 Sosial şəbəkə", "sw.ch.phone": "📞 Telefon zəngi", "sw.ch.other": "❓ Digər",
      "sw.lang.en": "İngilis", "sw.lang.az": "Azərbaycan", "sw.lang.ru": "Rus", "sw.lang.other": "Digər",
    }
  });

  var EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
  var URL_FULL = /\b(?:(?:https?|hxxps?):\/\/|www\.)[^\s<>"'`)\]]+/gi;
  var URL_BARE = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}\b(?:[/?#][^\s<>"'`)\]]*)?/gi;
  var IBAN = /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]){10,30}\b/g;
  /* A run of digits that may be split by spaces, dashes or brackets (same separators the database ignores). */
  var DIGITS = /(\+[\s]*)?\d(?:[\s()-]*\d){6,}/g;
  /* Greeting, an optional title, then one or two capitalised words. */
  var GREET = "(?:[Dd]ear|DEAR|[Hh]ello|HELLO|[Hh]i|HI|[Hh]ey|[Hh]örmətli|HÖRMƏTLİ|[Əə]ziz|[Ss]alam|SALAM|[Zz]дравствуйте|Здравствуйте|[Уу]важаемый|[Уу]важаемая|[Дд]орогой|[Дд]орогая|[Пп]ривет|[Дд]обрый день)";
  var NAME_RE = new RegExp("(?<![\\p{L}])(" + GREET + "[ \\t]*,?[ \\t]+(?:(?:Mr|Mrs|Ms|Dr|Prof|Sn|Г-н|Г-жа)\\.?[ \\t]+)?)(\\p{Lu}[\\p{L}'’-]*)(?:([ \\t]+)(\\p{Lu}[\\p{L}'’-]*))?", "gu");
  /* Words that are not names: "Dear customer" is a scam sign worth keeping. */
  var NOT_NAMES = ["customer", "customers", "client", "user", "sir", "madam", "friend", "friends", "member", "team", "all", "everyone", "colleague", "colleagues",
    "winner", "beneficiary", "account", "holder", "valued", "there",
    "müştəri", "müştərimiz", "istifadəçi", "dost", "dostum", "abunəçi", "həmkar", "qalib", "xanım", "bəy",
    "клиент", "пользователь", "друг", "коллега", "победитель", "абонент", "покупатель"];

  function defang(host) { return host.replace(/\./g, "[.]"); }
  function hostOf(u) {
    var h = u.replace(/^(?:(?:https?|hxxps?):\/\/)/i, "").split(/[/?#]/)[0];
    h = h.replace(/^[^@]*@/, "").replace(/:\d+$/, "").replace(/^www\./i, "").replace(/\.+$/, "");
    return /\.[a-z]{2,}$/i.test(h) ? h.toLowerCase() : null;
  }

  function redact(input) {
    var counts = { email: 0, link: 0, iban: 0, card: 0, phone: 0, name: 0 };
    var t = String(input || "").replace(/\r\n?/g, "\n");

    t = t.replace(EMAIL, function () { counts.email++; return "[EMAIL]"; });
    t = t.replace(URL_FULL, function (u) { counts.link++; var h = hostOf(u); return h ? defang(h) : "[LINK]"; });
    t = t.replace(URL_BARE, function (u) { counts.link++; var h = hostOf(u); return h ? defang(h) : "[LINK]"; });
    t = t.replace(IBAN, function () { counts.iban++; return "[IBAN]"; });
    t = t.replace(DIGITS, function (m, plus) {
      var n = m.replace(/\D/g, "").length;
      if (plus && n >= 7) { counts.phone++; return "[PHONE]"; }
      if (n >= 13 && n <= 19) { counts.card++; return "[CARD]"; }
      if (n >= 9) { counts.phone++; return "[PHONE]"; }
      return m;
    });
    t = t.replace(NAME_RE, function (m, greet, n1, gap, n2) {
      if (NOT_NAMES.indexOf(n1.toLowerCase()) !== -1) return m;
      counts.name++;
      var out = greet + "[NAME]";
      if (n2) out += NOT_NAMES.indexOf(n2.toLowerCase()) !== -1 ? gap + n2 : "";
      return out;
    });
    return { text: t.replace(/[ \t]+\n/g, "\n").trim(), counts: counts };
  }

  /* Escaped HTML of a cleaned text, with the replacements wrapped in <mark>. */
  var TOKENS = /\[(?:EMAIL|LINK|IBAN|CARD|PHONE|NAME)\]|[A-Za-z0-9-]+(?:\[\.\][A-Za-z0-9-]+)+/g;
  function highlight(text) {
    var out = "", i = 0, m, e = SS.esc;
    TOKENS.lastIndex = 0;
    while ((m = TOKENS.exec(text))) { out += e(text.slice(i, m.index)) + '<mark class="rd">' + e(m[0]) + "</mark>"; i = m.index + m[0].length; }
    return out + e(text.slice(i));
  }

  /* A guess at the message's language, used only to pre-select the menu. */
  function guessLang(text) {
    var t = String(text || "");
    if (/[а-яё]/i.test(t)) return "ru";
    if (/[əğıöüçş]/i.test(t)) return "az";
    if (/[a-z]/i.test(t)) return "en";
    return "other";
  }

  SS.redact = redact;
  SS.redact.highlight = highlight;
  SS.redact.guessLang = guessLang;
})();
