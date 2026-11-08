  // src/js/schema.js
  var SCHEMA_VERSION = 3;
  var TABLES = {
    personeller: { cols: [
      ["id", "INTEGER", "PRIMARY KEY AUTOINCREMENT"],
      ["sicil_no", "TEXT", "UNIQUE NOT NULL"],
      ["adi_soyadi", "TEXT", "NOT NULL"],
      ["bolum", "TEXT"],
      ["unvan", "TEXT"],
      ["dahili", "TEXT"],
      ["gsm_no", "TEXT"],
      ["tc_kimlik_no", "TEXT", "UNIQUE"],
      ["dogum_tarihi", "DATE"],
      ["kan_grubu", "TEXT"],
      ["kronik_rahatsizlik", "TEXT"],
      ["pasaport_no", "TEXT"],
      ["pasaport_gs", "DATE"],
      ["aktif_vize_drm", "TEXT"],
      ["medeni_durum", "TEXT"],
      ["cocuk_sayisi", "INTEGER", "DEFAULT 0"],
      ["ev_adresi", "TEXT"],
      ["acil_durumda", "TEXT"],
      ["e_mail_int", "TEXT"],
      ["e_mail", "TEXT"],
      ["masraf_yeri", "TEXT"],
      ["ana_hesap", "TEXT"],
      ["msb_no", "TEXT"],
      ["msb_st", "DATE"],
      ["nato_klerans", "TEXT"],
      ["lise", "TEXT"],
      ["lisans", "TEXT"],
      ["yuksek_lisans", "TEXT"],
      ["ise_baslama_tarihi", "DATE"],
      ["bolume_baslama_tarihi", "DATE"],
      ["asel_deneyimi", "TEXT"],
      ["kullanici_adi", "TEXT"],
      ["sap_ka", "TEXT"],
      ["internet_pc", "TEXT"],
      ["intranet_pc", "TEXT"],
      ["ayrilis_tarihi", "DATE"],
      ["ayrilis_nedeni", "TEXT"],
      ["foto", "BLOB"],
      ["org_id", "INTEGER"]
      // organizasyon şemasındaki düğüm; 'bolum' metni bu düğümün yolunu taşır
    ] },
    organizasyon: { cols: [
      ["id", "INTEGER", "PRIMARY KEY AUTOINCREMENT"],
      ["ad", "TEXT", "NOT NULL"],
      ["ust_id", "INTEGER"],
      ["sira", "INTEGER", "DEFAULT 0"],
      ["ana_hesap", "TEXT"],
      ["masraf_yeri", "TEXT"]
    ] },
    ayarlar: { cols: [["anahtar", "TEXT", "PRIMARY KEY"], ["deger", "TEXT"]] },
    // Özel alan tanımları: değer sütunu personeller.ek_<id> olarak tutulur; pasife alınan alanın sütunu/verisi silinmez
    alan_tanimlari: { cols: [
      ["id", "INTEGER", "PRIMARY KEY AUTOINCREMENT"],
      ["etiket", "TEXT", "NOT NULL"],
      ["tur", "TEXT", "DEFAULT 'text'"],
      ["secenekler", "TEXT"],
      ["sekme", "INTEGER", "DEFAULT 7"],
      ["hassas", "INTEGER", "DEFAULT 0"],
      ["zorunlu", "INTEGER", "DEFAULT 0"],
      ["genis", "INTEGER", "DEFAULT 0"],
      ["aktif", "INTEGER", "DEFAULT 1"],
      ["sira", "INTEGER", "DEFAULT 0"]
    ] },
    // Kayıt bazında belge ekleri (PDF/resim); veri BLOB'u listelerde seçilmez
    belgeler: { cols: [
      ["id", "INTEGER", "PRIMARY KEY AUTOINCREMENT"],
      ["personel_id", "INTEGER", "NOT NULL"],
      ["tur", "TEXT"],
      ["baslik", "TEXT"],
      ["dosya_adi", "TEXT"],
      ["mime", "TEXT"],
      ["boyut", "INTEGER"],
      ["asil_boyut", "INTEGER"],
      ["tarih", "TEXT"],
      ["yukleyen", "TEXT"],
      ["gecerlilik", "TEXT"],
      ["surum", "INTEGER", "DEFAULT 1"],
      ["veri", "BLOB"]
    ] },
    // Belgenin eski sürümleri (güncel + en çok 2 eski)
    belge_surumleri: { cols: [
      ["id", "INTEGER", "PRIMARY KEY AUTOINCREMENT"],
      ["belge_id", "INTEGER", "NOT NULL"],
      ["surum", "INTEGER", "NOT NULL"],
      ["dosya_adi", "TEXT"],
      ["mime", "TEXT"],
      ["boyut", "INTEGER"],
      ["asil_boyut", "INTEGER"],
      ["tarih", "TEXT"],
      ["yukleyen", "TEXT"],
      ["gecerlilik", "TEXT"],
      ["veri", "BLOB"]
    ] },
    islem_log: { cols: [
      ["id", "INTEGER", "PRIMARY KEY AUTOINCREMENT"],
      ["tarih_saat", "TEXT"],
      ["islem_turu", "TEXT"],
      ["aciklama", "TEXT"],
      ["ilgili_kayit_id", "INTEGER"],
      ["kullanici", "TEXT"]
    ] },
    // Bilgi talepleri: personelden mail ile (Excel formu) bilgi isteme ve yanıt takibi
    bilgi_talepleri: { cols: [
      ["id", "INTEGER", "PRIMARY KEY AUTOINCREMENT"],
      ["talep_id", "TEXT"],
      ["personel_id", "INTEGER"],
      ["tur", "TEXT"],
      ["alanlar", "TEXT"],
      ["durum", "TEXT"],
      ["eposta", "TEXT"],
      ["olusturma", "TEXT"],
      ["gonderim", "TEXT"],
      ["son_tarih", "TEXT"],
      ["hatirlatma", "INTEGER", "DEFAULT 0"],
      ["son_hatirlatma", "TEXT"],
      ["yanit_tarih", "TEXT"],
      ["yanit", "TEXT"],
      ["uygulama_tarih", "TEXT"],
      ["uygulayan", "TEXT"],
      ["notlar", "TEXT"]
    ] },
    personel_degisiklik: { cols: [
      ["id", "INTEGER", "PRIMARY KEY AUTOINCREMENT"],
      ["tarih_saat", "TEXT"],
      ["personel_id", "INTEGER"],
      ["sicil_no", "TEXT"],
      ["adi_soyadi", "TEXT"],
      ["islem", "TEXT"],
      ["alan", "TEXT"],
      ["eski_deger", "TEXT"],
      ["yeni_deger", "TEXT"],
      ["sebep", "TEXT"],
      ["kullanici", "TEXT"]
    ] }
  };
  var INDEXES = [
    "CREATE INDEX IF NOT EXISTS idx_personel_bolum ON personeller(bolum)",
    "CREATE INDEX IF NOT EXISTS idx_personel_masraf ON personeller(masraf_yeri)",
    "CREATE INDEX IF NOT EXISTS idx_personel_ayrilis ON personeller(ayrilis_tarihi)",
    "CREATE INDEX IF NOT EXISTS idx_personel_org ON personeller(org_id)",
    "CREATE INDEX IF NOT EXISTS idx_org_ust ON organizasyon(ust_id)",
    "CREATE INDEX IF NOT EXISTS idx_log_tarih ON islem_log(tarih_saat)",
    "CREATE INDEX IF NOT EXISTS idx_belge_personel ON belgeler(personel_id)",
    "CREATE INDEX IF NOT EXISTS idx_deg_personel ON personel_degisiklik(personel_id)",
    "CREATE INDEX IF NOT EXISTS idx_talep_personel ON bilgi_talepleri(personel_id)",
    "CREATE INDEX IF NOT EXISTS idx_talep_durum ON bilgi_talepleri(durum)"
  ];
  var BASE_TABS = [
    { id: 1, l: "Temel ve iletişim" },
    { id: 2, l: "Kişisel ve sağlık" },
    { id: 3, l: "Savunma sanayii, güvenlik, seyahat" },
    { id: 4, l: "Eğitim ve şirket deneyimi" },
    { id: 5, l: "Bilişim ve finans varlıkları" }
  ];
  var EK_TAB = { id: 7, l: "Ek bilgiler" };
  var AYR_TAB = { id: 8, l: "Ayrılış bilgileri" };
  var PLACE_TABS = [...BASE_TABS, EK_TAB];
  var TABS = [...BASE_TABS, AYR_TAB];
  var KAN = ["0 Rh+", "0 Rh-", "A Rh+", "A Rh-", "B Rh+", "B Rh-", "AB Rh+", "AB Rh-"];
  var MEDENI = ["Bekar", "Evli", "Dul", "Boşanmış"];
  var BASE_FIELDS = [
    { k: "sicil_no", l: "Sicil no", tab: 1, req: 1 },
    { k: "adi_soyadi", l: "Adı soyadı", tab: 1, req: 1 },
    { k: "bolum", l: "Bölüm", tab: 1 },
    { k: "unvan", l: "Unvan", tab: 1 },
    { k: "dahili", l: "Dahili", tab: 1 },
    { k: "gsm_no", l: "GSM", tab: 1 },
    { k: "e_mail", l: "E-posta", tab: 1 },
    { k: "e_mail_int", l: "Intranet e-posta", tab: 1 },
    { k: "ev_adresi", l: "Ev adresi", t: "textarea", tab: 1, s: 1, w: 1 },
    { k: "acil_durumda", l: "Acil durumda aranacak kişi", t: "textarea", tab: 1, s: 1, w: 1 },
    { k: "tc_kimlik_no", l: "TC kimlik no", tab: 2, s: 1 },
    { k: "dogum_tarihi", l: "Doğum tarihi", t: "date", tab: 2 },
    { k: "kan_grubu", l: "Kan grubu", t: "select", o: KAN, tab: 2 },
    { k: "medeni_durum", l: "Medeni durum", t: "select", o: MEDENI, tab: 2 },
    { k: "cocuk_sayisi", l: "Çocuk sayısı", t: "int", tab: 2 },
    { k: "kronik_rahatsizlik", l: "Kronik rahatsızlık", t: "textarea", tab: 2, s: 1, w: 1 },
    { k: "msb_no", l: "MSB no", tab: 3, s: 1 },
    { k: "msb_st", l: "MSB ST", t: "date", tab: 3 },
    { k: "nato_klerans", l: "NATO klerans", tab: 3, s: 1 },
    { k: "pasaport_no", l: "Pasaport no", tab: 3, s: 1 },
    { k: "pasaport_gs", l: "Pasaport GS", t: "date", tab: 3 },
    { k: "aktif_vize_drm", l: "Aktif vize durumu", tab: 3 },
    { k: "lise", l: "Lise", tab: 4 },
    { k: "lisans", l: "Lisans", tab: 4 },
    { k: "yuksek_lisans", l: "Yüksek lisans", tab: 4 },
    { k: "ise_baslama_tarihi", l: "İşe başlama", t: "date", tab: 4 },
    { k: "bolume_baslama_tarihi", l: "Bölüme başlama", t: "date", tab: 4 },
    { k: "asel_deneyimi", l: "Aselsan deneyimi", t: "textarea", tab: 4, w: 1 },
    { k: "ayrilis_tarihi", l: "Ayrılış tarihi", t: "date", tab: 8 },
    { k: "ayrilis_nedeni", l: "Ayrılış nedeni", t: "textarea", tab: 8, w: 1 },
    { k: "kullanici_adi", l: "Kullanıcı adı", tab: 5 },
    { k: "sap_ka", l: "SAP KA", tab: 5 },
    { k: "masraf_yeri", l: "Masraf yeri", tab: 5 },
    { k: "ana_hesap", l: "Ana hesap", tab: 5 },
    { k: "internet_pc", l: "Internet PC", tab: 5 },
    { k: "intranet_pc", l: "Intranet PC", tab: 5 },
    { k: "foto", l: "Fotoğraf", t: "blob", tab: 0 }
  ].map((f) => ({ t: "text", ...f }));
  var FIELDS = [...BASE_FIELDS];
  var FIELD_MAP = {};
  var DATA_KEYS = [];
  var SENSITIVE_KEYS = [];
  var COLUMNS = [];
  var BASE_LIST = BASE_FIELDS.filter((f) => f.k !== "foto");
  var LOCKED_KEYS = ["sicil_no", "adi_soyadi", "bolum", "tc_kimlik_no", "dogum_tarihi", "gsm_no", "e_mail", "ise_baslama_tarihi", "ayrilis_tarihi", "foto"];
  var TAKIP = {};
  var TAKIP_STD = ["pasaport_gs"];
  var PASSIVE_STD = [];
  var STD_VIEW = { ad: {}, sira: [] };
  var FIELD_SCOPE = {};
  var CUSTOM_DEFS = [];
  var CUSTOM_TYPES = [["text", "Metin"], ["textarea", "Uzun metin"], ["num", "Sayı"], ["date", "Tarih"], ["select", "Liste (seçenekli)"]];
  function rebuild() {
    FIELD_MAP && Object.keys(FIELD_MAP).forEach((k) => delete FIELD_MAP[k]);
    FIELDS.forEach((f) => {
      FIELD_MAP[f.k] = f;
    });
    DATA_KEYS.length = 0;
    DATA_KEYS.push(...FIELDS.map((f) => f.k));
    SENSITIVE_KEYS.length = 0;
    SENSITIVE_KEYS.push(...FIELDS.filter((f) => f.s).map((f) => f.k));
    COLUMNS.length = 0;
    COLUMNS.push(...FIELDS.filter((f) => f.k !== "foto").map((f) => ({ k: f.k, l: f.l, t: f.t, s: f.s, custom: f.custom })));
    COLUMNS.splice(2, 0, { k: "durum", l: "Durum", t: "durum" });
  }
  function stdEffective() {
    const idx = (k) => {
      const i = STD_VIEW.sira.indexOf(k);
      return i < 0 ? 1e6 + BASE_FIELDS.findIndex((f) => f.k === k) : i;
    };
    return BASE_FIELDS.map((f) => {
      const v = STD_VIEW.ad[f.k] || {};
      const tab = f.tab === 8 || f.k === "foto" || !PLACE_TABS.some((t) => t.id === v.tab) ? f.tab : v.tab;
      return { ...f, l0: f.l, l: v.l || f.l, tab, ...v.t === "num" && f.t === "text" ? { t: "num", tNum: 1 } : {} };
    }).sort((a, b) => idx(a.k) - idx(b.k));
  }
  function applyCustomFields(defs = [], passive = [], takip = {}, view = null, scope = null) {
    FIELD_SCOPE = {};
    for (const [k, v] of Object.entries(scope || {})) if (Array.isArray(v) && v.length && !LOCKED_KEYS.includes(k)) FIELD_SCOPE[k] = v.map(String);
    STD_VIEW.ad = { ...view?.ad || {} };
    STD_VIEW.sira = [...view?.sira || []];
    Object.keys(TAKIP).forEach((k) => delete TAKIP[k]);
    Object.assign(TAKIP, takip);
    PASSIVE_STD.length = 0;
    PASSIVE_STD.push(...passive.filter((k) => !LOCKED_KEYS.includes(k)));
    CUSTOM_DEFS.length = 0;
    CUSTOM_DEFS.push(...defs.map((d) => ({ ...d })));
    FIELDS.length = 0;
    FIELDS.push(...stdEffective().filter((f) => !PASSIVE_STD.includes(f.k)));
    const used = /* @__PURE__ */ new Set();
    for (const d of CUSTOM_DEFS) {
      if (!d.aktif) continue;
      const sel = d.tur === "select";
      const o = sel ? String(d.secenekler || "").split("\n").map((x) => x.trim()).filter(Boolean) : void 0;
      const tab = PLACE_TABS.some((t) => t.id === d.sekme) ? d.sekme : EK_TAB.id;
      used.add(tab);
      FIELDS.push({ k: "ek_" + d.id, l: d.etiket, t: d.tur || "text", tab, s: d.hassas ? 1 : 0, req: d.zorunlu ? 1 : 0, o, w: d.genis || d.tur === "textarea" ? 1 : 0, custom: 1, cid: d.id });
    }
    TABS.length = 0;
    TABS.push(...BASE_TABS);
    if (used.has(EK_TAB.id)) TABS.push(EK_TAB);
    TABS.push(AYR_TAB);
    const i = FIELDS.findIndex((f) => f.k === "foto");
    if (i >= 0) {
      const [ph] = FIELDS.splice(i, 1);
      FIELDS.push(ph);
    }
    rebuild();
  }
  applyCustomFields([], [], {});
  var DEFAULT_COLS = ["sicil_no", "adi_soyadi", "durum", "bolum", "unvan", "dahili", "gsm_no", "e_mail", "masraf_yeri"];
  var SYNONYMS = {
    sicil_no: ["sicil", "sicil no", "sicilno", "sicil numarasi"],
    adi_soyadi: ["ad soyad", "adi soyadi", "ad soyadi", "isim", "personel", "adi soyad"],
    bolum: ["bolum", "birim", "departman"],
    unvan: ["unvan", "gorev", "pozisyon"],
    dahili: ["dahili", "dahili no", "dahili tel"],
    gsm_no: ["gsm", "gsm no", "cep", "cep tel", "cep telefonu", "telefon"],
    tc_kimlik_no: ["tc", "tckn", "tc kimlik", "tc no", "kimlik no", "tc kimlik no"],
    dogum_tarihi: ["dogum", "dogum tarihi", "dogum tar"],
    kan_grubu: ["kan", "kan grubu"],
    kronik_rahatsizlik: ["kronik", "rahatsizlik", "kronik rahatsizlik"],
    pasaport_no: ["pasaport no", "pasaport numarasi"],
    pasaport_gs: ["pasaport gs", "pasaport gecerlilik", "pasaport bitis", "pasaport son"],
    aktif_vize_drm: ["vize", "aktif vize", "vize durumu", "aktif vize drm", "aktif vize durumu"],
    medeni_durum: ["medeni", "medeni durum", "medeni hal"],
    cocuk_sayisi: ["cocuk", "cocuk sayisi"],
    ev_adresi: ["adres", "ev adresi"],
    acil_durumda: ["acil", "acil durum", "acil durumda"],
    e_mail_int: ["e mail int", "intranet mail", "intranet e posta", "intranet e mail"],
    e_mail: ["e mail", "email", "eposta", "e posta", "mail"],
    masraf_yeri: ["masraf", "masraf yeri"],
    ana_hesap: ["ana hesap"],
    msb_no: ["msb no", "msb"],
    msb_st: ["msb st"],
    nato_klerans: ["nato", "klerans", "nato klerans"],
    lise: ["lise"],
    lisans: ["lisans"],
    yuksek_lisans: ["yuksek lisans", "yl"],
    ise_baslama_tarihi: ["ise baslama", "ise baslama tarihi", "ise giris", "giris tarihi"],
    bolume_baslama_tarihi: ["bolume baslama", "bolume baslama tarihi"],
    asel_deneyimi: ["asel", "asel deneyimi"],
    kullanici_adi: ["kullanici", "kullanici adi", "user", "username"],
    sap_ka: ["sap", "sap ka", "sap kodu"],
    internet_pc: ["internet pc", "internet"],
    intranet_pc: ["intranet pc", "intranet"],
    ayrilis_tarihi: ["ayrilis", "ayrilis tarihi", "cikis tarihi"],
    ayrilis_nedeni: ["ayrilis nedeni", "cikis nedeni"],
    foto: ["foto", "fotograf", "resim", "photo"]
  };

