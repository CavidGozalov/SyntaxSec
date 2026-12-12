/* SyntaxSec — tools.html "JWT Inspector" tab (Task 4).
   Decodes a JSON Web Token (header.payload.signature) and explains it.
   Everything happens in this page: the token is never sent anywhere, and there
   is no secret guessing. The signature is shown but cannot be checked here,
   because that needs the server's key. Base64url decoding uses the shared
   helper in js/hash.js. Loaded after js/hash.js and js/tools.js. */
(function () {
  "use strict";
  var SS = window.SS, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "jwt.h": "JWT Inspector",
      "jwt.p": "Paste a JSON Web Token to see what is inside it and what could be wrong with it.",
      "jwt.privacy": "This tool runs only in your browser and sends nothing anywhere. In general, treat real tokens like passwords: don't paste live tokens into websites you don't trust.",
      "jwt.input": "Token", "jwt.ph": "Paste a token: eyJhbGciOi…",
      "jwt.exGood": "Example token", "jwt.exBad": "Risky example", "jwt.clear": "Clear",
      "jwt.empty": "Paste a token above, or try one of the examples. A JWT is three parts joined by dots: header.payload.signature.",
      "jwt.errParts": "This is not a JWT: a JWT has exactly three parts separated by dots, but this has {n}.",
      "jwt.errJwe": "This looks like an encrypted token (JWE, five parts). Its content can only be read with the key, so it can't be inspected here.",
      "jwt.errB64": "The {part} is not valid base64url text.",
      "jwt.errJson": "The {part} decodes, but it is not a JSON object.",
      "jwt.errLong": "This text is too long to be a normal token.",
      "jwt.partHeader": "header", "jwt.partPayload": "payload", "jwt.partSignature": "signature",
      "jwt.bearer": "The “Bearer ” prefix was removed: it is part of the HTTP header, not of the token.",
      "jwt.anatomy": "The three parts", "jwt.findings": "What we found",
      "jwt.header": "Header", "jwt.payload": "Payload", "jwt.signature": "Signature",
      "jwt.headerP": "Says how the token is signed.", "jwt.payloadP": "The claims: who the token is about and when it is valid.",
      "jwt.fields": "Known fields explained",
      "jwt.sigNone": "No signature.", "jwt.sigBytes": "{n} bytes. Only the server that holds the key can check it.",
      "jwt.inPast": "{when} ago", "jwt.inFuture": "in {when}",
      "jwt.u.year": "{n} years", "jwt.u.year1": "1 year", "jwt.u.day": "{n} days", "jwt.u.day1": "1 day",
      "jwt.u.hour": "{n} hours", "jwt.u.hour1": "1 hour", "jwt.u.minute": "{n} minutes", "jwt.u.minute1": "1 minute",
      "jwt.u.second": "{n} seconds", "jwt.u.second1": "1 second",
      "jwt.f.alg": "Signing algorithm. HS… uses one shared secret; RS…, PS… and ES… use a private key to sign and a public key to check.",
      "jwt.f.typ": "Type of token, usually “JWT”.",
      "jwt.f.kid": "Key ID: which key the server should use to check the signature.",
      "jwt.f.iss": "Issuer: who created the token.",
      "jwt.f.sub": "Subject: who the token is about, usually a user ID.",
      "jwt.f.aud": "Audience: which service the token is meant for.",
      "jwt.f.exp": "Expires: after this time the token must be refused.",
      "jwt.f.nbf": "Not before: the token must be refused before this time.",
      "jwt.f.iat": "Issued at: when the token was created.",
      "jwt.f.jti": "Token ID: a unique ID, so a server can block one token.",
      "jwt.w.none": "No signature (alg “none”)",
      "jwt.w.noneD": "Anyone can change this token and nothing will notice. A server must never accept alg “none”.",
      "jwt.w.noAlg": "No algorithm in the header",
      "jwt.w.noAlgD": "The header has no “alg”, so nobody can know how the token should be checked.",
      "jwt.w.expired": "Expired",
      "jwt.w.expiredD": "The “exp” time was {when}. A server must refuse this token.",
      "jwt.w.notYet": "Not valid yet",
      "jwt.w.notYetD": "The “nbf” time is {when}. Until then a server must refuse this token.",
      "jwt.w.noExp": "No expiry (no “exp” claim)",
      "jwt.w.noExpD": "This token never expires. If it is stolen, it works forever.",
      "jwt.w.badTime": "“{claim}” is not a number",
      "jwt.w.badTimeD": "Time claims must be seconds since 1 January 1970. Servers may read this one wrongly.",
      "jwt.w.long": "Very long lifetime",
      "jwt.w.longD": "This token is valid for {when}. Access tokens usually live minutes to hours, so a stolen one is useful only briefly.",
      "jwt.w.secret": "Secret-looking data in the payload",
      "jwt.w.secretD": "Fields: {list}. Anyone who has the token can read the payload, so secrets must never be put in it.",
      "jwt.w.personal": "Personal or permission data",
      "jwt.w.personalD": "Fields: {list}. Anyone who has the token can read these. A server must check the signature before it trusts a role or permission.",
      "jwt.w.sig": "The signature can't be checked here",
      "jwt.w.sigD": "Checking it needs the server's key. Decoding shows what a token says, not whether it is genuine.",
      "jwt.w.ok": "No common mistakes found",
      "jwt.w.okD": "That doesn't prove the token is genuine or still accepted: only the server can tell.",
      "jwt.lessonH": "Encoded is not encrypted",
      "jwt.lesson1": "The header and payload are only base64url-encoded: a reversible way to write data as safe text. Anyone who has the token can read them, as this tool shows. So a JWT must never contain passwords or other secrets.",
      "jwt.lesson2": "The signature protects the token from being changed, not from being read. If someone edits the payload (for example, changes the role to “admin”), the signature no longer matches and a correct server refuses the token."
    },
    az: {
      "jwt.h": "JWT Müfəttişi",
      "jwt.p": "JSON Web Token-i yapışdırın və içində nə olduğunu, onda nəyin səhv ola biləcəyini görün.",
      "jwt.privacy": "Bu alət yalnız brauzerinizdə işləyir və heç yerə heç nə göndərmir. Ümumiyyətlə, real tokenlərə parol kimi yanaşın: işlək tokenləri etibar etmədiyiniz saytlara yapışdırmayın.",
      "jwt.input": "Token", "jwt.ph": "Token yapışdırın: eyJhbGciOi…",
      "jwt.exGood": "Nümunə token", "jwt.exBad": "Riskli nümunə", "jwt.clear": "Təmizlə",
      "jwt.empty": "Yuxarıya token yapışdırın və ya nümunələrdən birini sınayın. JWT nöqtələrlə birləşdirilmiş üç hissədir: header.payload.signature.",
      "jwt.errParts": "Bu JWT deyil: JWT nöqtələrlə ayrılmış düz üç hissədən ibarətdir, bunda isə {n} hissə var.",
      "jwt.errJwe": "Bu şifrələnmiş tokenə (JWE, beş hissə) bənzəyir. Onun məzmunu yalnız açarla oxuna bilər, ona görə burada yoxlanıla bilməz.",
      "jwt.errB64": "{part} düzgün base64url mətni deyil.",
      "jwt.errJson": "{part} açılır, amma JSON obyekti deyil.",
      "jwt.errLong": "Bu mətn adi token üçün çox uzundur.",
      "jwt.partHeader": "Başlıq (header)", "jwt.partPayload": "Məzmun (payload)", "jwt.partSignature": "İmza (signature)",
      "jwt.bearer": "“Bearer ” prefiksi silindi: o, tokenin deyil, HTTP başlığının hissəsidir.",
      "jwt.anatomy": "Üç hissə", "jwt.findings": "Nə tapdıq",
      "jwt.header": "Başlıq (header)", "jwt.payload": "Məzmun (payload)", "jwt.signature": "İmza (signature)",
      "jwt.headerP": "Tokenin necə imzalandığını göstərir.", "jwt.payloadP": "İddialar (claims): token kim haqqındadır və nə vaxt etibarlıdır.",
      "jwt.fields": "Tanınan sahələrin izahı",
      "jwt.sigNone": "İmza yoxdur.", "jwt.sigBytes": "{n} bayt. Onu yalnız açarı olan server yoxlaya bilər.",
      "jwt.inPast": "{when} əvvəl", "jwt.inFuture": "{when} sonra",
      "jwt.u.year": "{n} il", "jwt.u.year1": "1 il", "jwt.u.day": "{n} gün", "jwt.u.day1": "1 gün",
      "jwt.u.hour": "{n} saat", "jwt.u.hour1": "1 saat", "jwt.u.minute": "{n} dəqiqə", "jwt.u.minute1": "1 dəqiqə",
      "jwt.u.second": "{n} saniyə", "jwt.u.second1": "1 saniyə",
      "jwt.f.alg": "İmza alqoritmi. HS… bir ortaq sirrdən istifadə edir; RS…, PS… və ES… imzalamaq üçün gizli açar, yoxlamaq üçün açıq açar işlədir.",
      "jwt.f.typ": "Tokenin növü, adətən “JWT”.",
      "jwt.f.kid": "Açar ID-si: serverin imzanı hansı açarla yoxlamalı olduğunu göstərir.",
      "jwt.f.iss": "Verən (issuer): tokeni kim yaradıb.",
      "jwt.f.sub": "Subyekt (subject): token kim haqqındadır, adətən istifadəçi ID-si.",
      "jwt.f.aud": "Auditoriya (audience): token hansı xidmət üçün nəzərdə tutulub.",
      "jwt.f.exp": "Bitmə vaxtı: bu vaxtdan sonra token rədd edilməlidir.",
      "jwt.f.nbf": "Başlama vaxtı (not before): bu vaxtdan əvvəl token rədd edilməlidir.",
      "jwt.f.iat": "Verilmə vaxtı: token nə vaxt yaradılıb.",
      "jwt.f.jti": "Token ID-si: unikal ID, server bir tokeni ayrıca bloklaya bilsin deyə.",
      "jwt.w.none": "İmza yoxdur (alg “none”)",
      "jwt.w.noneD": "Bu tokeni hər kəs dəyişə bilər və heç nə bunu hiss etməz. Server alg “none”-u heç vaxt qəbul etməməlidir.",
      "jwt.w.noAlg": "Başlıqda alqoritm yoxdur",
      "jwt.w.noAlgD": "Başlıqda “alg” yoxdur, ona görə tokenin necə yoxlanmalı olduğu bilinmir.",
      "jwt.w.expired": "Vaxtı bitib",
      "jwt.w.expiredD": "“exp” vaxtı {when} idi. Server bu tokeni rədd etməlidir.",
      "jwt.w.notYet": "Hələ etibarlı deyil",
      "jwt.w.notYetD": "“nbf” vaxtı {when}. O vaxta qədər server bu tokeni rədd etməlidir.",
      "jwt.w.noExp": "Bitmə vaxtı yoxdur (“exp” yoxdur)",
      "jwt.w.noExpD": "Bu tokenin vaxtı heç vaxt bitmir. Oğurlansa, əbədi işləyəcək.",
      "jwt.w.badTime": "“{claim}” rəqəm deyil",
      "jwt.w.badTimeD": "Vaxt iddiaları 1 yanvar 1970-dən keçən saniyələr olmalıdır. Serverlər bunu səhv oxuya bilər.",
      "jwt.w.long": "Çox uzun ömür",
      "jwt.w.longD": "Bu token {when} etibarlıdır. Giriş tokenləri adətən dəqiqələr və ya saatlar yaşayır ki, oğurlanmış token yalnız qısa müddət işə yarasın.",
      "jwt.w.secret": "Məzmunda sirrə bənzəyən məlumat",
      "jwt.w.secretD": "Sahələr: {list}. Tokeni olan hər kəs məzmunu oxuya bilər, ona görə sirlər heç vaxt ora qoyulmamalıdır.",
      "jwt.w.personal": "Şəxsi və ya icazə məlumatı",
      "jwt.w.personalD": "Sahələr: {list}. Tokeni olan hər kəs bunları oxuya bilər. Server rola və ya icazəyə etibar etməzdən əvvəl imzanı yoxlamalıdır.",
      "jwt.w.sig": "İmza burada yoxlanıla bilməz",
      "jwt.w.sigD": "Bunun üçün serverin açarı lazımdır. Açmaq tokenin nə dediyini göstərir, onun həqiqi olub-olmadığını yox.",
      "jwt.w.ok": "Tipik səhvlər tapılmadı",
      "jwt.w.okD": "Bu, tokenin həqiqi olduğunu və hələ qəbul edildiyini sübut etmir: bunu yalnız server deyə bilər.",
      "jwt.lessonH": "Kodlaşdırılmış şifrələnmiş demək deyil",
      "jwt.lesson1": "Başlıq və məzmun sadəcə base64url ilə kodlaşdırılıb: məlumatı təhlükəsiz mətn kimi yazmağın geri qaytarıla bilən üsulu. Bu alətin göstərdiyi kimi, tokeni olan hər kəs onları oxuya bilər. Ona görə JWT-də heç vaxt parol və ya başqa sirlər olmamalıdır.",
      "jwt.lesson2": "İmza tokeni dəyişdirilməkdən qoruyur, oxunmaqdan yox. Kimsə məzmunu dəyişsə (məsələn, rolu “admin” etsə), imza artıq uyğun gəlmir və düzgün işləyən server tokeni rədd edir."
    }
  });

  var MAX_LEN = 16000;
  var LONG_LIFETIME = 24 * 3600;   /* seconds: more than a day counts as "very long" */
  /* Field names are compared in lowercase with "_" and "-" removed. */
  var SECRET_EXACT = ["password", "passwd", "pwd", "pass", "secret", "clientsecret", "apikey", "privatekey", "token",
    "accesstoken", "refreshtoken", "card", "cardnumber", "creditcard", "cvv", "cvc", "ssn", "pin"];
  var SECRET_PART = ["password", "secret", "apikey", "privatekey", "creditcard", "cvv"];
  var PERSONAL = ["email", "phone", "phonenumber", "mobile", "address", "birthdate", "dob",
    "role", "roles", "admin", "isadmin", "scope", "scopes", "permissions", "groups"];
  var HEADER_FIELDS = ["alg", "typ", "kid"], PAYLOAD_FIELDS = ["iss", "sub", "aud", "exp", "nbf", "iat", "jti"];
  var TIME_FIELDS = ["exp", "nbf", "iat"];

  function lang() { return document.documentElement.lang === "az" ? "az" : "en"; }

  /* ------------------------------------------------------------ decoding */
  function b64urlJson(obj) {
    return SS.hash.toBase64(SS.hash.utf8(JSON.stringify(obj))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decodePart(text, partKey) {
    var bytes, json;
    try { bytes = SS.hash.fromBase64(text); }
    catch (err) { throw { key: "jwt.errB64", vars: { part: SS.t(partKey) } }; }
    try { json = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
    catch (err) { throw { key: "jwt.errJson", vars: { part: SS.t(partKey) } }; }
    if (!json || typeof json !== "object" || Array.isArray(json)) throw { key: "jwt.errJson", vars: { part: SS.t(partKey) } };
    return json;
  }
  function parse(raw) {
    var text = raw.replace(/\s+/g, " ").trim(), bearer = false;
    if (/^bearer /i.test(text)) { text = text.slice(7).trim(); bearer = true; }
    text = text.replace(/\s+/g, "");
    if (text.length > MAX_LEN) throw { key: "jwt.errLong" };
    var parts = text.split(".");
    if (parts.length === 5) throw { key: "jwt.errJwe" };
    if (parts.length !== 3) throw { key: "jwt.errParts", vars: { n: parts.length } };
    var header = decodePart(parts[0], "jwt.partHeader"), payload = decodePart(parts[1], "jwt.partPayload"), sigBytes = 0;
    if (parts[2]) { try { sigBytes = SS.hash.fromBase64(parts[2]).length; } catch (err) { throw { key: "jwt.errB64", vars: { part: SS.t("jwt.partSignature") } }; } }
    return { parts: parts, bearer: bearer, sigBytes: sigBytes, header: header, payload: payload };
  }

  /* ------------------------------------------------------------ dates */
  function duration(sec) {
    sec = Math.abs(sec);
    var units = [["year", 31536000], ["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];
    for (var i = 0; i < units.length; i++) {
      if (sec >= units[i][1] || i === units.length - 1) {
        var n = Math.floor(sec / units[i][1]);
        return SS.t("jwt.u." + units[i][0] + (n === 1 ? "1" : ""), { n: n });
      }
    }
  }
  function relative(sec, now) {
    var diff = sec - now;
    return SS.t(diff < 0 ? "jwt.inPast" : "jwt.inFuture", { when: duration(diff) });
  }
  /* Browsers often lack Azerbaijani month names, so AZ uses the numeric dd.mm.yyyy form. */
  function dateText(sec) {
    var d = new Date(sec * 1000);
    if (isNaN(d.getTime())) return String(sec);
    if (lang() === "az") {
      var two = function (n) { return (n < 10 ? "0" : "") + n; };
      return two(d.getDate()) + "." + two(d.getMonth() + 1) + "." + d.getFullYear() + ", " + two(d.getHours()) + ":" + two(d.getMinutes()) + ":" + two(d.getSeconds());
    }
    try { return d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "medium" }); }
    catch (err) { return d.toISOString(); }
  }
  function isTime(v) { return typeof v === "number" && isFinite(v); }

  /* ------------------------------------------------------------ checks */
  function norm(key) { return String(key).toLowerCase().replace(/[_\-]/g, ""); }
  /* Collect field names from the payload, including nested objects (e.g. user.email). */
  function fieldNames(obj, prefix, out) {
    Object.keys(obj).forEach(function (k) {
      var path = prefix ? prefix + "." + k : k;
      out.push({ key: k, path: path });
      if (obj[k] && typeof obj[k] === "object" && !Array.isArray(obj[k])) fieldNames(obj[k], path, out);
    });
    return out;
  }

  function findings(tok) {
    var list = [], h = tok.header, p = tok.payload, now = Math.floor(Date.now() / 1000);
    var alg = typeof h.alg === "string" ? h.alg : "";
    if (alg.toLowerCase() === "none") list.push({ level: "bad", key: "none" });
    else if (!alg) list.push({ level: "bad", key: "noAlg" });

    var names = fieldNames(p, "", []);
    var secrets = names.filter(function (f) {
      var n = norm(f.key);
      return SECRET_EXACT.indexOf(n) !== -1 || SECRET_PART.some(function (s) { return n.indexOf(s) !== -1; });
    }).map(function (f) { return f.path; });
    if (secrets.length) list.push({ level: "bad", key: "secret", vars: { list: secrets.join(", ") } });

    TIME_FIELDS.forEach(function (c) { if (c in p && !isTime(p[c])) list.push({ level: "warn", key: "badTime", vars: { claim: c } }); });
    if (!("exp" in p)) list.push({ level: "warn", key: "noExp" });
    if (isTime(p.exp) && p.exp < now) list.push({ level: "warn", key: "expired", vars: { when: relative(p.exp, now) } });
    if (isTime(p.nbf) && p.nbf > now) list.push({ level: "warn", key: "notYet", vars: { when: relative(p.nbf, now) } });
    var start = isTime(p.iat) ? p.iat : isTime(p.nbf) ? p.nbf : null;
    if (isTime(p.exp) && start !== null && p.exp - start > LONG_LIFETIME) list.push({ level: "warn", key: "long", vars: { when: duration(p.exp - start) } });

    var personal = names.filter(function (f) { return PERSONAL.indexOf(norm(f.key)) !== -1; }).map(function (f) { return f.path; });
    if (personal.length) list.push({ level: "info", key: "personal", vars: { list: personal.join(", ") } });

    if (!list.some(function (f) { return f.level === "bad" || f.level === "warn"; })) list.push({ level: "ok", key: "ok" });
    list.push({ level: "info", key: "sig" });
    return list;
  }

  /* ------------------------------------------------------------ rendering */
  function valueText(v) { return typeof v === "string" ? v : JSON.stringify(v); }
  function fieldRows(obj, keys, now) {
    return keys.filter(function (k) { return k in obj; }).map(function (k) {
      var v = obj[k], shown = e(valueText(v));
      if (TIME_FIELDS.indexOf(k) !== -1 && isTime(v)) shown = "<b>" + e(dateText(v)) + '</b> <span class="dim">(' + e(relative(v, now)) + ")</span>" + '<div class="small dim mono">' + e(String(v)) + "</div>";
      return '<tr><th class="mono">' + e(k) + "</th><td>" + shown + '<div class="small dim">' + e(SS.t("jwt.f." + k)) + "</div></td></tr>";
    }).join("");
  }

  function render() {
    var out = $("jwt-out"), raw = $("jwt-input").value;
    if (!raw.trim()) { out.innerHTML = '<p class="small dim">' + e(SS.t("jwt.empty")) + "</p>"; return; }
    var tok;
    try { tok = parse(raw); }
    catch (err) {
      if (!err || !err.key) { console.error(err); err = { key: "jwt.errParts", vars: { n: "?" } }; }
      out.innerHTML = '<div class="notice bad"><span aria-hidden="true">⚠️</span><span class="grow">' + e(SS.t(err.key, err.vars)) + "</span></div>";
      return;
    }
    var now = Math.floor(Date.now() / 1000);
    var icons = { bad: "⛔", warn: "⚠️", info: "ℹ️", ok: "✅" };
    var rows = fieldRows(tok.header, HEADER_FIELDS, now) + fieldRows(tok.payload, PAYLOAD_FIELDS, now);
    out.innerHTML =
      (tok.bearer ? '<p class="small dim">' + e(SS.t("jwt.bearer")) + "</p>" : "") +
      "<div><h3>" + e(SS.t("jwt.anatomy")) + '</h3><div class="out jwt-token">' +
        '<span class="jwt-h">' + e(tok.parts[0]) + '</span><span class="jwt-dot">.</span><span class="jwt-p">' + e(tok.parts[1]) +
        '</span><span class="jwt-dot">.</span><span class="jwt-s">' + e(tok.parts[2]) + "</span></div></div>" +
      "<div><h3>" + e(SS.t("jwt.findings")) + '</h3><ul class="flags">' + findings(tok).map(function (f) {
        return '<li class="' + f.level + '"><b><span aria-hidden="true">' + icons[f.level] + "</span> " + e(SS.t("jwt.w." + f.key, f.vars)) + "</b><span>" + e(SS.t("jwt.w." + f.key + "D", f.vars)) + "</span></li>";
      }).join("") + "</ul></div>" +
      '<div class="split">' +
        '<div><h3 class="jwt-label jwt-h">' + e(SS.t("jwt.header")) + '</h3><p class="small dim">' + e(SS.t("jwt.headerP")) + '</p><pre class="out">' + e(JSON.stringify(tok.header, null, 2)) + "</pre></div>" +
        '<div><h3 class="jwt-label jwt-p">' + e(SS.t("jwt.payload")) + '</h3><p class="small dim">' + e(SS.t("jwt.payloadP")) + '</p><pre class="out">' + e(JSON.stringify(tok.payload, null, 2)) + "</pre></div>" +
      "</div>" +
      '<div><h3 class="jwt-label jwt-s">' + e(SS.t("jwt.signature")) + '</h3><p class="small dim">' + e(tok.sigBytes ? SS.t("jwt.sigBytes", { n: tok.sigBytes }) : SS.t("jwt.sigNone")) + "</p></div>" +
      (rows ? "<div><h3>" + e(SS.t("jwt.fields")) + '</h3><table class="kv">' + rows + "</table></div>" : "");
  }

  /* ------------------------------------------------------------ examples
     Both are FAKE tokens made here, with dates based on the current time.
     Their "signature" is just the text "fake-signature-for-learning-only"
     encoded, so they would not be accepted anywhere. */
  var FAKE_SIG = "ZmFrZS1zaWduYXR1cmUtZm9yLWxlYXJuaW5nLW9ubHk";
  function example(risky) {
    var now = Math.floor(Date.now() / 1000);
    if (risky) {
      return b64urlJson({ alg: "none", typ: "JWT" }) + "." +
        b64urlJson({ sub: "demo-user-7", email: "student@example.com", role: "admin", password: "hunter2", iat: now - 400 * 86400 }) + ".";
    }
    return b64urlJson({ alg: "HS256", typ: "JWT" }) + "." +
      b64urlJson({ iss: "https://auth.example.com", sub: "user-1042", aud: "syntaxsec-demo", name: "Demo Student", iat: now - 600, nbf: now - 600, exp: now + 3000, jti: "demo-3f9a1c" }) +
      "." + FAKE_SIG;
  }

  $("jwt-input").addEventListener("input", render);
  $("jwt-ex-good").addEventListener("click", function () { $("jwt-input").value = example(false); render(); });
  $("jwt-ex-bad").addEventListener("click", function () { $("jwt-input").value = example(true); render(); });
  $("jwt-clear").addEventListener("click", function () { $("jwt-input").value = ""; render(); $("jwt-input").focus(); });
  document.addEventListener("langchange", render);
  render();
})();
