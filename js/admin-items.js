/* SyntaxSec — admin.html "Items" tab (Task 3).
   Reward items (add, edit, retire, picture upload), the effects catalog, effect
   strength per rarity, drop chances and milestones.
   Tables and rules come from sql/T3_items_and_effects.sql. Every write here is
   checked again by the database: Row Level Security lets it through only if
   is_admin() is true, and the picture bucket only accepts PNG, JPG or WebP up to
   200 KB. Items are never deleted, only retired (active = false), so people who
   own an item keep it. Loaded after js/admin.js and js/progress.js. */
(function () {
  "use strict";
  var SS = window.SS, sb = window._supabase, D = SS.daily, e = SS.esc;
  var $ = function (id) { return document.getElementById(id); };

  SS.addStrings({
    en: {
      "adm.tabItems": "Items",
      "adm.it.new": "New item", "adm.it.edit": "Edit item",
      "adm.it.p": "Items people collect from the Question of the Day. Retired items stop dropping, but people who own them keep them.",
      "adm.it.search": "Search items…",
      "adm.it.colItem": "Item", "adm.it.colRarity": "Rarity", "adm.it.colType": "Type", "adm.it.colEffect": "Effect", "adm.it.colStatus": "Status",
      "adm.it.allRarities": "All rarities", "adm.it.allTypes": "All types", "adm.it.allStatus": "Active and retired",
      "adm.it.collectible": "Collectible", "adm.it.useful": "Useful",
      "adm.it.active": "Active", "adm.it.retired": "Retired",
      "adm.it.retire": "Retire", "adm.it.restore": "Restore",
      "adm.it.retiredToast": "Item retired. It no longer drops.", "adm.it.restoredToast": "Item restored. It can drop again.",
      "adm.it.none": "—", "adm.it.builtIn": "always on",
      "adm.it.fxOn": "On", "adm.it.fxOff": "Off", "adm.it.switchOn": "Switch on", "adm.it.switchOff": "Switch off",
      "adm.it.fxToastOn": "Effect switched on for this item.", "adm.it.fxToastOff": "Effect switched off for this item.",
      "adm.it.fxTypeOff": "switched off site-wide",
      "adm.it.empty": "No items match.",
      "adm.it.loadFail": "Could not load the items: {msg}. Has sql/T3_items_and_effects.sql been run?",
      "adm.it.f.nameEn": "Name (English)", "adm.it.f.nameAz": "Name (Azerbaijani)",
      "adm.it.f.lessonEn": "Lesson (English)", "adm.it.f.lessonAz": "Lesson (Azerbaijani)",
      "adm.it.f.lessonHint": "One short sentence that teaches something. Up to 300 characters.",
      "adm.it.f.slug": "Slug", "adm.it.f.slugHint": "Lowercase letters, numbers and dashes. Cannot be changed later.",
      "adm.it.f.icon": "Emoji", "adm.it.f.iconHint": "Shown when there is no picture.",
      "adm.it.f.rarity": "Rarity", "adm.it.f.type": "Type",
      "adm.it.f.typeHint": "Useful items always have their effect. Collectibles can carry an effect that you switch on.",
      "adm.it.f.effect": "Effect", "adm.it.f.noEffect": "No effect",
      "adm.it.f.effectOn": "Switched on: new copies can drop charged",
      "adm.it.f.locked": "The type and effect of a useful item cannot be changed, because the game logic depends on them.",
      "adm.it.f.picture": "Picture", "adm.it.f.pictureHint": "PNG, JPG or WebP, at most 200 KB. SVG is not allowed, because it can hide scripts.",
      "adm.it.f.removePicture": "Remove the picture",
      "adm.it.f.noPicture": "No picture yet.",
      "adm.it.errName": "Both names are needed (up to 60 characters).",
      "adm.it.errSlug": "The slug may only use lowercase letters, numbers and single dashes (up to 60 characters).",
      "adm.it.errSlugTaken": "Another item already uses this slug.",
      "adm.it.errIcon": "Add an emoji (up to 16 characters).",
      "adm.it.errLesson": "A lesson can be at most 300 characters.",
      "adm.it.errUsefulEffect": "A useful item needs an effect.",
      "adm.it.errFileType": "Only PNG, JPG or WebP pictures are allowed.",
      "adm.it.errFileSize": "The picture is larger than 200 KB.",
      "adm.it.uploading": "Uploading the picture…", "adm.it.saving": "Saving…",
      "adm.it.saveFail": "Could not save: {msg}",
      "adm.it.settingsH": "Rewards settings",
      "adm.it.settingsP": "Changes apply to new rewards only. Items people already own keep their effect and strength.",
      "adm.it.weightsH": "Drop chances",
      "adm.it.weightsP": "Each rarity has a weight. Its chance is its weight divided by the total of all weights.",
      "adm.it.weightsErr": "Weights must be whole numbers from 0 to 100000, and at least one must be above 0.",
      "adm.it.chargeH": "Effects on items",
      "adm.it.charge": "Charge chance (%)",
      "adm.it.chargeHint": "How often a copy of a collectible with a switched-on effect drops charged.",
      "adm.it.factor": "Useful item factor",
      "adm.it.factorHint": "How likely a useful item drops compared with a collectible of the same rarity (0.333 = one third, 0 = only from milestones).",
      "adm.it.chargeErr": "The charge chance must be 0–100 and the factor 0–1.",
      "adm.it.strengthH": "Effect strength by rarity",
      "adm.it.strengthP": "Rarer copies can be stronger. Whole numbers from 1 to 30.",
      "adm.it.unit.amount": "amount per use (for example, days a freeze covers)", "adm.it.unit.uses": "number of uses",
      "adm.it.strengthErr": "Every strength must be a whole number from 1 to 30.",
      "adm.it.typesH": "Effects",
      "adm.it.typesP": "Switch an effect off to pause it everywhere: it is not used, given charged or shown until you switch it back on. New kinds of effect are added in code.",
      "adm.it.typeOn": "Switched on for the whole site",
      "adm.it.kind.consumable": "used up", "adm.it.kind.equippable": "equipped, never used up",
      "adm.it.typeToastOn": "“{name}” is switched on.", "adm.it.typeToastOff": "“{name}” is switched off.",
      "adm.it.msH": "Milestones",
      "adm.it.msP": "Reaching a milestone gives a copy of an item. Switch a milestone off instead of deleting it, so nobody receives the same reward twice.",
      "adm.it.ms.streak_every": "Every N streak days", "adm.it.ms.correct_every": "Every N correct answers",
      "adm.it.ms.completed_at": "Once, after N answered questions", "adm.it.ms.streak_reached": "Once, when the longest streak reaches N",
      "adm.it.msKind": "Rule", "adm.it.msValue": "N", "adm.it.msItem": "Reward item", "adm.it.msActive": "On",
      "adm.it.msAdd": "Add milestone", "adm.it.msErr": "N must be a whole number from 1 to 10000.",
      "adm.it.msDup": "This milestone already exists.",
      "adm.it.saved": "Saved."
    },
    az: {
      "adm.tabItems": "Əşyalar",
      "adm.it.new": "Yeni əşya", "adm.it.edit": "Əşyanı redaktə et",
      "adm.it.p": "İstifadəçilərin Günün sualından topladığı əşyalar. Dövriyyədən çıxarılan əşyalar artıq düşmür, amma onlara sahib olanlarda qalır.",
      "adm.it.search": "Əşya axtar…",
      "adm.it.colItem": "Əşya", "adm.it.colRarity": "Nadirlik", "adm.it.colType": "Növ", "adm.it.colEffect": "Effekt", "adm.it.colStatus": "Status",
      "adm.it.allRarities": "Bütün nadirliklər", "adm.it.allTypes": "Bütün növlər", "adm.it.allStatus": "Aktiv və dövriyyədən çıxmış",
      "adm.it.collectible": "Kolleksiya", "adm.it.useful": "Faydalı",
      "adm.it.active": "Aktiv", "adm.it.retired": "Dövriyyədən çıxıb",
      "adm.it.retire": "Dövriyyədən çıxar", "adm.it.restore": "Bərpa et",
      "adm.it.retiredToast": "Əşya dövriyyədən çıxarıldı. Artıq düşmür.", "adm.it.restoredToast": "Əşya bərpa edildi. Yenidən düşə bilər.",
      "adm.it.none": "—", "adm.it.builtIn": "həmişə aktiv",
      "adm.it.fxOn": "Aktiv", "adm.it.fxOff": "Söndürülüb", "adm.it.switchOn": "Aktivləşdir", "adm.it.switchOff": "Söndür",
      "adm.it.fxToastOn": "Bu əşya üçün effekt aktivləşdirildi.", "adm.it.fxToastOff": "Bu əşya üçün effekt söndürüldü.",
      "adm.it.fxTypeOff": "bütün saytda söndürülüb",
      "adm.it.empty": "Uyğun əşya yoxdur.",
      "adm.it.loadFail": "Əşyaları yükləmək mümkün olmadı: {msg}. sql/T3_items_and_effects.sql işə salınıbmı?",
      "adm.it.f.nameEn": "Ad (ingiliscə)", "adm.it.f.nameAz": "Ad (azərbaycanca)",
      "adm.it.f.lessonEn": "Dərs (ingiliscə)", "adm.it.f.lessonAz": "Dərs (azərbaycanca)",
      "adm.it.f.lessonHint": "Nəsə öyrədən bir qısa cümlə. 300 simvola qədər.",
      "adm.it.f.slug": "Slug", "adm.it.f.slugHint": "Kiçik hərflər, rəqəmlər və tire. Sonradan dəyişdirilə bilməz.",
      "adm.it.f.icon": "Emoji", "adm.it.f.iconHint": "Şəkil olmadıqda göstərilir.",
      "adm.it.f.rarity": "Nadirlik", "adm.it.f.type": "Növ",
      "adm.it.f.typeHint": "Faydalı əşyaların effekti həmişə aktivdir. Kolleksiya əşyaları sənin aktivləşdirdiyin effekti daşıya bilər.",
      "adm.it.f.effect": "Effekt", "adm.it.f.noEffect": "Effekt yoxdur",
      "adm.it.f.effectOn": "Aktivdir: yeni nüsxələr yüklü düşə bilər",
      "adm.it.f.locked": "Faydalı əşyanın növü və effekti dəyişdirilə bilməz, çünki oyun məntiqi onlardan asılıdır.",
      "adm.it.f.picture": "Şəkil", "adm.it.f.pictureHint": "PNG, JPG və ya WebP, ən çox 200 KB. SVG qadağandır, çünki içində skript gizlədə bilər.",
      "adm.it.f.removePicture": "Şəkli sil",
      "adm.it.f.noPicture": "Hələ şəkil yoxdur.",
      "adm.it.errName": "Hər iki ad lazımdır (60 simvola qədər).",
      "adm.it.errSlug": "Slug yalnız kiçik hərflər, rəqəmlər və tək tirelərdən ibarət ola bilər (60 simvola qədər).",
      "adm.it.errSlugTaken": "Bu slug artıq başqa əşyadadır.",
      "adm.it.errIcon": "Emoji əlavə et (16 simvola qədər).",
      "adm.it.errLesson": "Dərs ən çox 300 simvol ola bilər.",
      "adm.it.errUsefulEffect": "Faydalı əşyanın effekti olmalıdır.",
      "adm.it.errFileType": "Yalnız PNG, JPG və ya WebP şəkillərinə icazə verilir.",
      "adm.it.errFileSize": "Şəkil 200 KB-dan böyükdür.",
      "adm.it.uploading": "Şəkil yüklənir…", "adm.it.saving": "Yadda saxlanılır…",
      "adm.it.saveFail": "Yadda saxlamaq mümkün olmadı: {msg}",
      "adm.it.settingsH": "Mükafat parametrləri",
      "adm.it.settingsP": "Dəyişikliklər yalnız yeni mükafatlara təsir edir. İstifadəçilərdə olan əşyalar öz effektini və gücünü saxlayır.",
      "adm.it.weightsH": "Düşmə ehtimalları",
      "adm.it.weightsP": "Hər nadirliyin bir çəkisi var. Onun ehtimalı çəkisinin bütün çəkilərin cəminə bölünməsidir.",
      "adm.it.weightsErr": "Çəkilər 0-dan 100000-ə qədər tam ədəd olmalı, ən azı biri 0-dan böyük olmalıdır.",
      "adm.it.chargeH": "Əşyalardakı effektlər",
      "adm.it.charge": "Yüklənmə ehtimalı (%)",
      "adm.it.chargeHint": "Effekti aktiv olan kolleksiya əşyasının nüsxəsinin nə qədər tez-tez yüklü düşdüyü.",
      "adm.it.factor": "Faydalı əşya əmsalı",
      "adm.it.factorHint": "Faydalı əşyanın eyni nadirlikdəki kolleksiya əşyası ilə müqayisədə düşmə ehtimalı (0.333 = üçdə bir, 0 = yalnız mərhələlərdən).",
      "adm.it.chargeErr": "Yüklənmə ehtimalı 0–100, əmsal isə 0–1 olmalıdır.",
      "adm.it.strengthH": "Nadirliyə görə effekt gücü",
      "adm.it.strengthP": "Daha nadir nüsxələr daha güclü ola bilər. 1-dən 30-a qədər tam ədədlər.",
      "adm.it.unit.amount": "bir istifadədə miqdar (məsələn, dondurucunun örtdüyü gün sayı)", "adm.it.unit.uses": "istifadə sayı",
      "adm.it.strengthErr": "Hər güc 1-dən 30-a qədər tam ədəd olmalıdır.",
      "adm.it.typesH": "Effektlər",
      "adm.it.typesP": "Effekti hər yerdə dayandırmaq üçün onu söndür: yenidən aktivləşdirənə qədər istifadə olunmur, yüklü verilmir və göstərilmir. Yeni effekt növləri kodda əlavə olunur.",
      "adm.it.typeOn": "Bütün saytda aktivdir",
      "adm.it.kind.consumable": "istifadə olunub tükənir", "adm.it.kind.equippable": "taxılır, heç vaxt tükənmir",
      "adm.it.typeToastOn": "“{name}” aktivləşdirildi.", "adm.it.typeToastOff": "“{name}” söndürüldü.",
      "adm.it.msH": "Mərhələlər",
      "adm.it.msP": "Mərhələyə çatmaq bir əşya nüsxəsi verir. Mərhələni silmək əvəzinə söndür ki, heç kim eyni mükafatı iki dəfə almasın.",
      "adm.it.ms.streak_every": "Hər N seriya günündə", "adm.it.ms.correct_every": "Hər N düzgün cavabda",
      "adm.it.ms.completed_at": "Bir dəfə, N suala cavab verdikdən sonra", "adm.it.ms.streak_reached": "Bir dəfə, ən uzun seriya N-ə çatanda",
      "adm.it.msKind": "Qayda", "adm.it.msValue": "N", "adm.it.msItem": "Mükafat əşyası", "adm.it.msActive": "Aktiv",
      "adm.it.msAdd": "Mərhələ əlavə et", "adm.it.msErr": "N 1-dən 10000-ə qədər tam ədəd olmalıdır.",
      "adm.it.msDup": "Bu mərhələ artıq mövcuddur.",
      "adm.it.saved": "Yadda saxlanıldı."
    }
  });

  var BUCKET = "item-images", MAX_BYTES = 204800;
  var FILE_EXT = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
  var RARITIES = D.RARITIES.slice().reverse();   /* common … mythic */
  var MS_KINDS = ["streak_every", "correct_every", "completed_at", "streak_reached"];
  var SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

  var data = { loaded: false, loading: false, items: [], effects: {}, types: [], strength: [], milestones: [], weights: [], settings: null };
  var editing = null;   /* { item, file, previewUrl } while the editor is open */

  function t(key, vars) { return SS.t(key, vars); }
  function rarityRank(r) { return RARITIES.indexOf(r); }
  function typeByKey(key) { return data.types.filter(function (x) { return x.key === key; })[0] || null; }
  function itemById(id) { return data.items.filter(function (x) { return x.id === id; })[0] || null; }
  function toast(key, kind, vars) { SS.toast(t(key, vars), kind); }
  function failToast(err) { console.error(err); SS.toast(t("adm.it.saveFail", { msg: (err && err.message) || "?" }), "bad"); }

  /* ------------------------------------------------------------ loading */
  async function load() {
    if (data.loading || !sb) return;
    data.loading = true;
    var res = await Promise.all([
      sb.from("reward_items").select("*").order("id"),
      sb.from("item_effects").select("*"),
      sb.from("item_effect_types").select("*").order("sort_order"),
      sb.from("effect_strength").select("*"),
      sb.from("milestones").select("*").order("sort_order").order("id"),
      sb.from("reward_rarity_weights").select("*").order("sort_order"),
      sb.from("progression_settings").select("id, charge_chance_pct, useful_drop_factor").limit(1).maybeSingle()
    ]);
    data.loading = false;
    var bad = res.filter(function (r) { return r.error; })[0];
    if (bad) {
      console.error(bad.error);
      $("it-alert").innerHTML = '<div class="notice bad" style="margin-bottom:14px"><span aria-hidden="true">⚠️</span><span class="grow">' +
        e(t("adm.it.loadFail", { msg: bad.error.message })) + "</span></div>";
      return;
    }
    $("it-alert").innerHTML = "";
    data.items = res[0].data || [];
    data.effects = {};
    (res[1].data || []).forEach(function (row) { data.effects[row.item_id] = row; });
    data.types = res[2].data || [];
    D.effectTypes = {};
    data.types.forEach(function (fx) { D.effectTypes[fx.key] = fx; });
    data.strength = res[3].data || [];
    data.milestones = res[4].data || [];
    data.weights = res[5].data || [];
    data.settings = res[6].data;
    data.loaded = true;
    renderFilters();
    renderList();
    renderSettings();
  }

  /* ------------------------------------------------------------ item list */
  function options(list, selected) {
    return list.map(function (o) {
      return '<option value="' + e(o[0]) + '"' + (String(o[0]) === String(selected) ? " selected" : "") + ">" + e(o[1]) + "</option>";
    }).join("");
  }
  function renderFilters() {
    var keep = { r: $("it-f-rarity").value, ty: $("it-f-type").value, s: $("it-f-status").value };
    $("it-f-rarity").innerHTML = options([["", t("adm.it.allRarities")]].concat(RARITIES.map(function (r) { return [r, t("rarity." + r)]; })), keep.r);
    $("it-f-type").innerHTML = options([["", t("adm.it.allTypes")], ["collectible", t("adm.it.collectible")], ["useful", t("adm.it.useful")]], keep.ty);
    $("it-f-status").innerHTML = options([["", t("adm.it.allStatus")], ["active", t("adm.it.active")], ["retired", t("adm.it.retired")]], keep.s);
  }

  function effectCell(item) {
    var fx = data.effects[item.id];
    if (!fx) return '<span class="dim">' + e(t("adm.it.none")) + "</span>";
    var type = typeByKey(fx.effect_key);
    var html = "✨ " + e(D.effectName(fx.effect_key));
    if (type && !type.enabled) html += ' <span class="badge plain">' + e(t("adm.it.fxTypeOff")) + "</span>";
    if (fx.built_in) return html + ' <span class="badge mint">' + e(t("adm.it.builtIn")) + "</span>";
    return html + ' <span class="badge ' + (fx.active ? "mint" : "plain") + '">' + e(t(fx.active ? "adm.it.fxOn" : "adm.it.fxOff")) + "</span>" +
      ' <button type="button" class="btn sm ghost" data-item-fx="' + item.id + '">' + e(t(fx.active ? "adm.it.switchOff" : "adm.it.switchOn")) + "</button>";
  }

  function renderList() {
    if (!data.loaded) return;
    var q = $("it-search").value.trim().toLowerCase();
    var fr = $("it-f-rarity").value, ft = $("it-f-type").value, fs = $("it-f-status").value;
    var rows = data.items.filter(function (i) {
      if (fr && i.rarity !== fr) return false;
      if (ft && i.type !== ft) return false;
      if (fs && (fs === "active") !== !!i.active) return false;
      return !q || [i.name_en, i.name_az, i.slug].join(" ").toLowerCase().indexOf(q) !== -1;
    }).sort(function (a, b) { return rarityRank(a.rarity) - rarityRank(b.rarity) || a.id - b.id; });
    $("rows-items").innerHTML = rows.length ? rows.map(function (i) {
      return '<tr><td><span class="item-icon it-pic r-' + e(i.rarity) + '" aria-hidden="true">' + D.iconHtml(i) + "</span></td>" +
        "<td><b>" + e(i.name_en) + '</b><div class="small dim">' + e(i.name_az) + " · " + e(i.slug) + "</div></td>" +
        '<td><span class="badge rarity r-' + e(i.rarity) + '">' + e(t("rarity." + i.rarity)) + "</span></td>" +
        "<td>" + e(t(i.type === "useful" ? "adm.it.useful" : "adm.it.collectible")) + "</td>" +
        "<td>" + effectCell(i) + "</td>" +
        '<td><span class="badge ' + (i.active ? "mint" : "plain") + '">' + e(t(i.active ? "adm.it.active" : "adm.it.retired")) + "</span></td>" +
        '<td class="actions"><button type="button" class="btn sm ghost" data-item-edit="' + i.id + '">' + e(t("common.edit")) + "</button> " +
        '<button type="button" class="btn sm ' + (i.active ? "danger" : "soft") + '" data-item-retire="' + i.id + '">' + e(t(i.active ? "adm.it.retire" : "adm.it.restore")) + "</button></td></tr>";
    }).join("") : '<tr><td colspan="7" class="dim center" style="padding:26px">' + e(t("adm.it.empty")) + "</td></tr>";
  }

  async function setActive(id) {
    var item = itemById(id); if (!item) return;
    var res = await sb.from("reward_items").update({ active: !item.active }).eq("id", id).select("active").single();
    if (res.error) return failToast(res.error);
    item.active = res.data.active;
    toast(item.active ? "adm.it.restoredToast" : "adm.it.retiredToast", "ok");
    renderList();
  }

  async function toggleItemEffect(id) {
    var fx = data.effects[id]; if (!fx || fx.built_in) return;
    var res = await sb.from("item_effects").update({ active: !fx.active, updated_at: new Date().toISOString() }).eq("item_id", id).select().single();
    if (res.error) return failToast(res.error);
    data.effects[id] = res.data;
    toast(res.data.active ? "adm.it.fxToastOn" : "adm.it.fxToastOff", "ok");
    renderList();
  }

  /* ------------------------------------------------------------ item editor */
  var modal = $("item-modal"), form = $("item-form"), msg = $("item-msg");
  function say(key, kind, vars) { msg.textContent = key ? t(key, vars) : ""; msg.className = "form-msg" + (kind ? " " + kind : ""); }

  function field(id, labelKey, control, hintKey) {
    return '<div class="field"><label for="' + id + '">' + e(t(labelKey)) + "</label>" + control +
      (hintKey ? '<div class="hint">' + e(t(hintKey)) + "</div>" : "") + "</div>";
  }

  function openEditor(id) {
    var item = id ? itemById(id) : null;
    var fx = item ? data.effects[item.id] : null;
    var locked = !!(item && item.type === "useful");
    editing = { item: item, file: null, previewUrl: null, removePicture: false };
    $("item-title").textContent = t(item ? "adm.it.edit" : "adm.it.new");
    var v = function (k, d) { return item && item[k] !== null && item[k] !== undefined ? item[k] : d; };
    var effectOpts = [["", t("adm.it.f.noEffect")]].concat(data.types.map(function (x) { return [x.key, SS.L(x, "name")]; }));
    $("item-fields").innerHTML =
      '<div class="form-grid">' +
        field("it-name-en", "adm.it.f.nameEn", '<input type="text" id="it-name-en" maxlength="60" lang="en" value="' + e(v("name_en", "")) + '">') +
        field("it-name-az", "adm.it.f.nameAz", '<input type="text" id="it-name-az" maxlength="60" lang="az" value="' + e(v("name_az", "")) + '">') +
        field("it-lesson-en", "adm.it.f.lessonEn", '<textarea id="it-lesson-en" rows="3" maxlength="300" lang="en" style="min-height:0">' + e(v("lesson_en", "")) + "</textarea>", "adm.it.f.lessonHint") +
        field("it-lesson-az", "adm.it.f.lessonAz", '<textarea id="it-lesson-az" rows="3" maxlength="300" lang="az" style="min-height:0">' + e(v("lesson_az", "")) + "</textarea>", "adm.it.f.lessonHint") +
        field("it-slug", "adm.it.f.slug", '<input type="text" id="it-slug" maxlength="60" value="' + e(v("slug", "")) + '"' + (item ? " disabled" : "") + ">", "adm.it.f.slugHint") +
        field("it-icon", "adm.it.f.icon", '<input type="text" id="it-icon" maxlength="16" value="' + e(v("icon", "🎁")) + '">', "adm.it.f.iconHint") +
        field("it-rarity", "adm.it.f.rarity", '<select id="it-rarity">' + options(RARITIES.map(function (r) { return [r, t("rarity." + r)]; }), v("rarity", "common")) + "</select>") +
        field("it-type", "adm.it.f.type", '<select id="it-type"' + (locked ? " disabled" : "") + ">" +
          options([["collectible", t("adm.it.collectible")], ["useful", t("adm.it.useful")]], v("type", "collectible")) + "</select>", "adm.it.f.typeHint") +
        field("it-effect", "adm.it.f.effect", '<select id="it-effect"' + (locked ? " disabled" : "") + ">" + options(effectOpts, fx ? fx.effect_key : "") + "</select>") +
        '<div class="field" id="it-effect-on-box"><label class="check"><input type="checkbox" id="it-effect-on"' + (fx && fx.active ? " checked" : "") + "> " +
          e(t("adm.it.f.effectOn")) + "</label>" + (locked ? '<div class="hint">' + e(t("adm.it.f.locked")) + "</div>" : "") + "</div>" +
      "</div>" +
      '<div class="field"><label for="it-file">' + e(t("adm.it.f.picture")) + '</label><div class="it-picture">' +
        '<span class="item-icon it-preview r-' + e(v("rarity", "common")) + '" id="it-preview" aria-hidden="true"></span>' +
        '<div class="grow"><input type="file" id="it-file" accept="image/png,image/jpeg,image/webp">' +
        '<div class="hint">' + e(t("adm.it.f.pictureHint")) + "</div>" +
        (item && item.image_path ? '<label class="check" style="margin-top:8px"><input type="checkbox" id="it-remove-pic"> ' + e(t("adm.it.f.removePicture")) + "</label>" : "") +
      "</div></div></div>";
    say("");
    syncEditor();
    modal.classList.add("open");
    setTimeout(function () { $("it-name-en").focus(); }, 60);
  }

  /* Keep the editor consistent: the "switched on" box only applies to a
     collectible with an effect; the preview follows the chosen picture. */
  function syncEditor() {
    if (!editing) return;
    var type = $("it-type").value, effect = $("it-effect").value;
    $("it-effect-on-box").hidden = type === "useful" || !effect;
    var preview = $("it-preview");
    preview.className = "item-icon it-preview r-" + $("it-rarity").value;
    var removing = $("it-remove-pic") && $("it-remove-pic").checked;
    if (editing.previewUrl) {
      preview.innerHTML = '<img src="' + e(editing.previewUrl) + '" alt="">';
    } else if (editing.item && editing.item.image_path && !removing) {
      preview.innerHTML = D.iconHtml({ image_path: editing.item.image_path, icon: $("it-icon").value });
    } else {
      preview.textContent = $("it-icon").value || "🎁";
    }
  }

  function closeEditor() {
    if (editing && editing.previewUrl) URL.revokeObjectURL(editing.previewUrl);
    modal.classList.remove("open");
    editing = null;
  }

  form.addEventListener("input", function (ev) {
    if (!editing) return;
    if (ev.target.id === "it-name-en" && !editing.item) {
      var slugBox = $("it-slug");
      if (!slugBox.dataset.touched) slugBox.value = SS.slug(ev.target.value).slice(0, 60).replace(/-+$/, "");
    }
    if (ev.target.id === "it-slug") ev.target.dataset.touched = "1";
    if (ev.target.id === "it-icon") syncEditor();
  });
  form.addEventListener("change", function (ev) {
    if (!editing) return;
    if (ev.target.id === "it-file") {
      var file = ev.target.files && ev.target.files[0];
      if (editing.previewUrl) { URL.revokeObjectURL(editing.previewUrl); editing.previewUrl = null; }
      editing.file = null;
      say("");
      if (file) {
        /* Friendly pre-checks; the storage bucket enforces the same limits. */
        if (!FILE_EXT[file.type]) { ev.target.value = ""; say("adm.it.errFileType", "bad"); }
        else if (file.size > MAX_BYTES) { ev.target.value = ""; say("adm.it.errFileSize", "bad"); }
        else { editing.file = file; editing.previewUrl = URL.createObjectURL(file); }
      }
    }
    syncEditor();
  });
  modal.addEventListener("click", function (ev) { if (ev.target === modal || ev.target.closest("[data-item-close]")) closeEditor(); });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && editing) closeEditor(); });

  /* Read and check the editor. Returns the row to save, or null after showing an error. */
  function readEditor() {
    var item = editing.item;
    var row = {
      name_en: $("it-name-en").value.trim(), name_az: $("it-name-az").value.trim(),
      lesson_en: $("it-lesson-en").value.trim(), lesson_az: $("it-lesson-az").value.trim(),
      icon: $("it-icon").value.trim(), rarity: $("it-rarity").value
    };
    var slug = item ? item.slug : $("it-slug").value.trim();
    var type = $("it-type").value, effect = $("it-effect").value;
    if (!row.name_en || !row.name_az || row.name_en.length > 60 || row.name_az.length > 60) { say("adm.it.errName", "bad"); return null; }
    if (!item && (!SLUG_RE.test(slug) || slug.length > 60)) { say("adm.it.errSlug", "bad"); return null; }
    if (!item && data.items.some(function (i) { return i.slug === slug; })) { say("adm.it.errSlugTaken", "bad"); return null; }
    if (!row.icon || row.icon.length > 16) { say("adm.it.errIcon", "bad"); return null; }
    if (row.lesson_en.length > 300 || row.lesson_az.length > 300) { say("adm.it.errLesson", "bad"); return null; }
    if (RARITIES.indexOf(row.rarity) === -1) return null;
    if (type === "useful" && !effect) { say("adm.it.errUsefulEffect", "bad"); return null; }
    if (!item) { row.slug = slug; row.type = type; row.active = true; }
    else if (item.type !== "useful") row.type = type;
    return { row: row, slug: slug, type: item && item.type === "useful" ? "useful" : type, effect: effect, effectOn: $("it-effect-on").checked };
  }

  form.addEventListener("submit", async function (ev) {
    ev.preventDefault();
    if (!editing) return;
    var input = readEditor(); if (!input) return;
    var item = editing.item, save = $("item-save"), uploaded = null;
    var oldPath = item ? item.image_path : null;
    var removePic = !!($("it-remove-pic") && $("it-remove-pic").checked);
    save.disabled = true;
    try {
      /* 1. The picture: a new, unique file name each time, so browsers never
            show an old cached picture. */
      if (editing.file) {
        say("adm.it.uploading");
        uploaded = input.slug + "-" + Date.now().toString(36) + "." + FILE_EXT[editing.file.type];
        var up = await sb.storage.from(BUCKET).upload(uploaded, editing.file, { contentType: editing.file.type, cacheControl: "31536000", upsert: false });
        if (up.error) { uploaded = null; throw up.error; }
        input.row.image_path = uploaded;
      } else if (removePic) {
        input.row.image_path = null;
      }

      /* 2. The item row. */
      say("adm.it.saving");
      var res = item
        ? await sb.from("reward_items").update(input.row).eq("id", item.id).select().single()
        : await sb.from("reward_items").insert(input.row).select().single();
      if (res.error) throw res.error;
      var saved = res.data;

      /* 3. Its effect (useful items keep theirs: the selects are locked). */
      if (!(item && item.type === "useful")) {
        var fxRes;
        if (input.effect) {
          var useful = input.type === "useful";
          fxRes = await sb.from("item_effects").upsert({
            item_id: saved.id, effect_key: input.effect, built_in: useful,
            active: useful ? true : input.effectOn, updated_at: new Date().toISOString()
          }, { onConflict: "item_id" }).select().single();
          if (!fxRes.error) data.effects[saved.id] = fxRes.data;
        } else if (data.effects[saved.id]) {
          fxRes = await sb.from("item_effects").delete().eq("item_id", saved.id);
          if (!fxRes.error) delete data.effects[saved.id];
        }
        if (fxRes && fxRes.error) throw fxRes.error;
      }

      /* 4. The old picture file is no longer used. */
      if (oldPath && (uploaded || removePic)) await sb.storage.from(BUCKET).remove([oldPath]);

      if (item) Object.assign(item, saved); else data.items.push(saved);
      SS.toast(t("adm.it.saved"), "ok");
      closeEditor();
      renderList();
      renderSettings();   /* the milestone item lists show item names */
    } catch (err) {
      console.error(err);
      /* Don't leave a picture behind that no item points to. */
      if (uploaded) { try { await sb.storage.from(BUCKET).remove([uploaded]); } catch (x) {} }
      say("adm.it.saveFail", "bad", { msg: (err && err.message) || "?" });
    }
    save.disabled = false;
  });

  /* ------------------------------------------------------------ settings */
  function num(v) { return v === null || v === undefined ? "" : String(v); }

  function weightsHtml() {
    return '<div class="panel"><h3>' + e(t("adm.it.weightsH")) + '</h3><p class="small dim">' + e(t("adm.it.weightsP")) + "</p>" +
      '<div class="it-weights">' + data.weights.map(function (w) {
        return '<label class="it-weight"><span class="badge rarity r-' + e(w.rarity) + '">' + e(t("rarity." + w.rarity)) + "</span>" +
          '<input type="number" min="0" max="100000" step="1" data-weight="' + e(w.rarity) + '" value="' + num(w.weight) + '" aria-label="' + e(t("rarity." + w.rarity)) + '">' +
          '<span class="small dim" data-pct="' + e(w.rarity) + '"></span></label>';
      }).join("") + "</div>" +
      '<div class="row" style="margin-top:12px"><button class="btn sm" type="button" data-save="weights">' + e(t("common.save")) + '</button><span class="form-msg" id="it-weights-msg" role="status"></span></div></div>';
  }
  function updatePercents() {
    var inputs = SS.$$("[data-weight]"), total = 0;
    inputs.forEach(function (i) { total += Math.max(0, Number(i.value) || 0); });
    inputs.forEach(function (i) {
      var pct = total ? (Math.max(0, Number(i.value) || 0) / total) * 100 : 0;
      var out = document.querySelector('[data-pct="' + i.getAttribute("data-weight") + '"]');
      if (out) out.textContent = (Math.round(pct * 100) / 100) + "%";
    });
  }

  function chargeHtml() {
    var s = data.settings || {};
    return '<div class="panel"><h3>' + e(t("adm.it.chargeH")) + "</h3>" +
      field("it-charge", "adm.it.charge", '<input type="number" id="it-charge" min="0" max="100" step="0.5" value="' + num(s.charge_chance_pct) + '">', "adm.it.chargeHint") +
      field("it-factor", "adm.it.factor", '<input type="number" id="it-factor" min="0" max="1" step="0.001" value="' + num(s.useful_drop_factor) + '">', "adm.it.factorHint") +
      '<div class="row"><button class="btn sm" type="button" data-save="charge">' + e(t("common.save")) + '</button><span class="form-msg" id="it-charge-msg" role="status"></span></div></div>';
  }

  function strengthHtml() {
    var rows = data.types.filter(function (x) { return x.power_unit !== "none"; });
    if (!rows.length) return "";
    var power = function (key, rarity) {
      var hit = data.strength.filter(function (s) { return s.effect_key === key && s.rarity === rarity; })[0];
      return hit ? hit.power : 1;
    };
    return '<div class="panel it-wide"><h3>' + e(t("adm.it.strengthH")) + '</h3><p class="small dim">' + e(t("adm.it.strengthP")) + "</p>" +
      '<div class="table-wrap"><table class="data it-strength"><thead><tr><th></th>' +
      RARITIES.map(function (r) { return '<th><span class="badge rarity r-' + e(r) + '">' + e(t("rarity." + r)) + "</span></th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (x) {
        return "<tr><td><b>" + e(SS.L(x, "name")) + '</b><div class="small dim">' + e(t("adm.it.unit." + x.power_unit)) + "</div></td>" +
          RARITIES.map(function (r) {
            return '<td><input type="number" min="1" max="30" step="1" data-strength="' + e(x.key) + '" data-rarity="' + e(r) + '" value="' + power(x.key, r) +
              '" aria-label="' + e(SS.L(x, "name") + " · " + t("rarity." + r)) + '"></td>';
          }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>" +
      '<div class="row" style="margin-top:12px"><button class="btn sm" type="button" data-save="strength">' + e(t("common.save")) + '</button><span class="form-msg" id="it-strength-msg" role="status"></span></div></div>';
  }

  function typesHtml() {
    return '<div class="panel"><h3>' + e(t("adm.it.typesH")) + '</h3><p class="small dim">' + e(t("adm.it.typesP")) + '</p><div class="stack">' +
      data.types.map(function (x) {
        return '<div class="it-type"><b>' + e(SS.L(x, "name")) + '</b> <span class="small dim">(' + e(t("adm.it.kind." + x.kind)) + ")</span>" +
          '<div class="small dim">' + e(SS.L(x, "description")) + "</div>" +
          '<label class="check" style="margin-top:6px"><input type="checkbox" data-type-on="' + e(x.key) + '"' + (x.enabled ? " checked" : "") + "> " + e(t("adm.it.typeOn")) + "</label></div>";
      }).join("") + "</div></div>";
  }

  function itemOptions(selected) {
    var list = data.items.slice().sort(function (a, b) { return rarityRank(a.rarity) - rarityRank(b.rarity) || a.id - b.id; });
    return options(list.map(function (i) {
      return [i.id, SS.L(i, "name") + " · " + t("rarity." + i.rarity) + (i.active ? "" : " · " + t("adm.it.retired"))];
    }), selected);
  }
  function milestoneRow(m) {
    var id = m ? m.id : "new";
    return '<tr data-ms="' + id + '">' +
      '<td><select data-ms-kind aria-label="' + e(t("adm.it.msKind")) + '">' + options(MS_KINDS.map(function (k) { return [k, t("adm.it.ms." + k)]; }), m ? m.kind : "streak_every") + "</select></td>" +
      '<td><input type="number" min="1" max="10000" step="1" data-ms-value value="' + (m ? m.value : 7) + '" aria-label="' + e(t("adm.it.msValue")) + '" style="width:90px"></td>' +
      '<td><select data-ms-item aria-label="' + e(t("adm.it.msItem")) + '">' + itemOptions(m ? m.item_id : "") + "</select></td>" +
      '<td><input type="checkbox" data-ms-active aria-label="' + e(t("adm.it.msActive")) + '"' + (!m || m.active ? " checked" : "") + "></td>" +
      '<td class="actions"><button class="btn sm' + (m ? " ghost" : "") + '" type="button" data-ms-save>' + e(t(m ? "common.save" : "adm.it.msAdd")) + "</button></td></tr>";
  }
  function milestonesHtml() {
    return '<div class="panel it-wide"><h3>' + e(t("adm.it.msH")) + '</h3><p class="small dim">' + e(t("adm.it.msP")) + "</p>" +
      '<div class="table-wrap"><table class="data"><thead><tr><th>' + e(t("adm.it.msKind")) + "</th><th>" + e(t("adm.it.msValue")) + "</th><th>" +
      e(t("adm.it.msItem")) + "</th><th>" + e(t("adm.it.msActive")) + "</th><th></th></tr></thead><tbody>" +
      data.milestones.map(milestoneRow).join("") + milestoneRow(null) + "</tbody></table></div></div>";
  }

  function renderSettings() {
    if (!data.loaded) return;
    $("it-settings").innerHTML = weightsHtml() + chargeHtml() + typesHtml() + strengthHtml() + milestonesHtml();
    updatePercents();
  }

  function setMsg(id, key, kind) { var el = $(id); if (el) { el.textContent = key ? t(key) : ""; el.className = "form-msg" + (kind ? " " + kind : ""); } }

  async function saveWeights() {
    var rows = SS.$$("[data-weight]").map(function (i) { return { rarity: i.getAttribute("data-weight"), weight: Number(i.value) }; });
    var ok = rows.every(function (r) { return Number.isInteger(r.weight) && r.weight >= 0 && r.weight <= 100000; }) && rows.some(function (r) { return r.weight > 0; });
    if (!ok) return setMsg("it-weights-msg", "adm.it.weightsErr", "bad");
    for (var i = 0; i < rows.length; i++) {
      var res = await sb.from("reward_rarity_weights").update({ weight: rows[i].weight }).eq("rarity", rows[i].rarity);
      if (res.error) return failToast(res.error);
    }
    rows.forEach(function (r) { data.weights.forEach(function (w) { if (w.rarity === r.rarity) w.weight = r.weight; }); });
    setMsg("it-weights-msg", "adm.it.saved", "ok");
  }

  async function saveCharge() {
    var charge = Number($("it-charge").value), factor = Number($("it-factor").value);
    if (!(charge >= 0 && charge <= 100 && factor >= 0 && factor <= 1) || $("it-charge").value === "" || $("it-factor").value === "") {
      return setMsg("it-charge-msg", "adm.it.chargeErr", "bad");
    }
    var res = await sb.from("progression_settings").update({ charge_chance_pct: charge, useful_drop_factor: factor })
      .eq("id", data.settings ? data.settings.id : true).select("id, charge_chance_pct, useful_drop_factor").single();
    if (res.error) return failToast(res.error);
    data.settings = res.data;
    setMsg("it-charge-msg", "adm.it.saved", "ok");
  }

  async function saveStrength() {
    var rows = SS.$$("[data-strength]").map(function (i) {
      return { effect_key: i.getAttribute("data-strength"), rarity: i.getAttribute("data-rarity"), power: Number(i.value) };
    });
    if (!rows.every(function (r) { return Number.isInteger(r.power) && r.power >= 1 && r.power <= 30; })) return setMsg("it-strength-msg", "adm.it.strengthErr", "bad");
    var res = await sb.from("effect_strength").upsert(rows, { onConflict: "effect_key,rarity" }).select();
    if (res.error) return failToast(res.error);
    data.strength = data.strength.filter(function (s) {
      return !rows.some(function (r) { return r.effect_key === s.effect_key && r.rarity === s.rarity; });
    }).concat(res.data || []);
    setMsg("it-strength-msg", "adm.it.saved", "ok");
  }

  async function saveType(box) {
    var key = box.getAttribute("data-type-on"), type = typeByKey(key); if (!type) return;
    box.disabled = true;
    var res = await sb.from("item_effect_types").update({ enabled: box.checked }).eq("key", key).select().single();
    box.disabled = false;
    if (res.error) { box.checked = !box.checked; return failToast(res.error); }
    Object.assign(type, res.data);
    toast(type.enabled ? "adm.it.typeToastOn" : "adm.it.typeToastOff", "ok", { name: SS.L(type, "name") });
    renderList();
  }

  async function saveMilestone(tr) {
    var id = tr.getAttribute("data-ms");
    var row = {
      kind: tr.querySelector("[data-ms-kind]").value,
      value: Number(tr.querySelector("[data-ms-value]").value),
      item_id: Number(tr.querySelector("[data-ms-item]").value),
      active: tr.querySelector("[data-ms-active]").checked
    };
    if (!Number.isInteger(row.value) || row.value < 1 || row.value > 10000) return SS.toast(t("adm.it.msErr"), "bad");
    if (id === "new") row.sort_order = data.milestones.length + 1;
    var res = id === "new"
      ? await sb.from("milestones").insert(row).select().single()
      : await sb.from("milestones").update(row).eq("id", Number(id)).select().single();
    if (res.error) {
      if (res.error.code === "23505") return SS.toast(t("adm.it.msDup"), "bad");
      return failToast(res.error);
    }
    if (id === "new") data.milestones.push(res.data);
    else data.milestones = data.milestones.map(function (m) { return m.id === res.data.id ? res.data : m; });
    SS.toast(t("adm.it.saved"), "ok");
    renderSettings();
  }

  /* ------------------------------------------------------------ events */
  $("tab-items").addEventListener("click", function (ev) {
    var b;
    if ((b = ev.target.closest("[data-item-edit]"))) return openEditor(Number(b.getAttribute("data-item-edit")));
    if ((b = ev.target.closest("[data-item-retire]"))) return setActive(Number(b.getAttribute("data-item-retire")));
    if ((b = ev.target.closest("[data-item-fx]"))) return toggleItemEffect(Number(b.getAttribute("data-item-fx")));
    if ((b = ev.target.closest("[data-ms-save]"))) return saveMilestone(b.closest("[data-ms]"));
    if ((b = ev.target.closest("[data-save]"))) {
      var what = b.getAttribute("data-save");
      if (what === "weights") return saveWeights();
      if (what === "charge") return saveCharge();
      if (what === "strength") return saveStrength();
    }
  });
  $("tab-items").addEventListener("input", function (ev) { if (ev.target.hasAttribute("data-weight")) updatePercents(); });
  $("tab-items").addEventListener("change", function (ev) { if (ev.target.hasAttribute("data-type-on")) saveType(ev.target); });
  $("it-new").addEventListener("click", function () { openEditor(null); });
  $("it-search").addEventListener("input", renderList);
  ["it-f-rarity", "it-f-type", "it-f-status"].forEach(function (id) { $(id).addEventListener("change", renderList); });

  /* admin.js switches its own five tabs (and hides them all when "Items" is
     picked); this shows or hides the Items tab and loads it the first time. */
  $("adm-tabs").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-tab]"); if (!b) return;
    var on = b.getAttribute("data-tab") === "items";
    $("tab-items").hidden = !on;
    if (on && !data.loaded && SS.auth.isAdmin()) load();
  });

  document.addEventListener("langchange", function () {
    if (!data.loaded) return;
    /* An open editor keeps its text (and its language) so nothing typed is lost. */
    renderFilters(); renderList(); renderSettings();
  });
})();
