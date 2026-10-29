  // src/js/services/rules.js
  // Ayarlar › "Kurallar ve eşikler": kod içine gömülü sayısal eşikler ve kontrol kuralları burada tutulur, kullanıcı tarafından değiştirilir
  var RULE_DEFAULTS = { msbGun: 90, kilitDk: 15, yasMin: 16, yasMax: 80, iseYasMin: 16, yeniYasMin: 18, fotoMB: 5, pdfMB: 5, belgeMB: 5, belgeAdet: 25, belgeKenar: 2000, belgeKalite: 82, ozelMax: 60, analizSatir: 14, dogumMaxYas: 100, farkSatir: 300, icsAlarmYil: 1, icsAlarmSure: 14, adBuyuk: true, adKucuk: true, kapali: [] };
  var RULES = { ...RULE_DEFAULTS, kapali: [] };
  var applyRuleLimits = () => {
    const MBn = 1048576;
    LIMITS.pdf = RULES.pdfMB * MBn;
    LIMITS.out = RULES.belgeMB * MBn;
    LIMITS.perRec = RULES.belgeAdet;
    LIMITS.maxEdge = RULES.belgeKenar;
    LIMITS.quality = RULES.belgeKalite / 100;
    PHOTO_MAX = RULES.fotoMB * MBn;
    MAX_CUSTOM = RULES.ozelMax;
  };
  var RULE_LS = ["ozluk_font_settings_v1", "ozluk_logo_v1", "ozluk_logo_wm_v1", "ozluk_album_fonts_v1", "ozluk_cols_v1", "ozluk_pagesize", "ozluk_kisi", "ozluk_mask"];
  var RULE_DB_SKIP = /* @__PURE__ */ new Set(["roller", "guvenlik_soru"]);
  var RulesService = class {
    constructor(ctx) {
      this.c = ctx;
    }
    clean(o) {
      const n = (v, d, lo, hi) => {
        const x = parseInt(v, 10);
        return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d;
      };
      const D = RULE_DEFAULTS;
      let yasMin = n(o.yasMin, D.yasMin, 0, 60), yasMax = n(o.yasMax, D.yasMax, 20, 120);
      if (yasMax <= yasMin) yasMax = yasMin + 1;
      return {
        msbGun: n(o.msbGun, D.msbGun, 1, 3650),
        kilitDk: n(o.kilitDk, D.kilitDk, 1, 600),
        yasMin,
        yasMax,
        iseYasMin: n(o.iseYasMin, D.iseYasMin, 0, 60),
        yeniYasMin: n(o.yeniYasMin, D.yeniYasMin, 0, 60),
        fotoMB: n(o.fotoMB, D.fotoMB, 1, 50),
        pdfMB: n(o.pdfMB, D.pdfMB, 1, 100),
        belgeMB: n(o.belgeMB, D.belgeMB, 1, 100),
        belgeAdet: n(o.belgeAdet, D.belgeAdet, 1, 500),
        belgeKenar: n(o.belgeKenar, D.belgeKenar, 600, 8000),
        belgeKalite: n(o.belgeKalite, D.belgeKalite, 30, 100),
        ozelMax: n(o.ozelMax, D.ozelMax, 1, 500),
        analizSatir: n(o.analizSatir, D.analizSatir, 3, 100),
        dogumMaxYas: n(o.dogumMaxYas, D.dogumMaxYas, 30, 150),
        farkSatir: n(o.farkSatir, D.farkSatir, 50, 5000),
        icsAlarmYil: n(o.icsAlarmYil, D.icsAlarmYil, 0, 60),
        icsAlarmSure: n(o.icsAlarmSure, D.icsAlarmSure, 0, 365),
        adBuyuk: o.adBuyuk !== false,
        adKucuk: o.adKucuk !== false,
        kapali: Array.isArray(o.kapali) ? o.kapali.filter((x) => typeof x === "string") : []
      };
    }
    load() {
      let v = {};
      try {
        v = JSON.parse(this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar='kurallar'")?.deger) || {};
      } catch {
      }
      Object.assign(RULES, this.clean(v));
      applyRuleLimits();
      return RULES;
    }
    save(o) {
      this.c.access.require("admin");
      const v = this.clean({ ...RULES, ...o });
      this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('kurallar',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(v)]);
      Object.assign(RULES, v);
      applyRuleLimits();
      this.c.audit.log("Ayarlar", `Kurallar ve eşikler güncellendi: MSB ${v.msbGun} gün, kilit ${v.kilitDk} dk, yaş ${v.yasMin}–${v.yasMax}, kapalı kontrol: ${v.kapali.length}`);
      this.c.bus.emit("rules:changed");
      return v;
    }
    reset() {
      return this.save({ ...RULE_DEFAULTS, kapali: [] });
    }
    // Başka bir bilgisayara/çevrim dışı ortama taşımak için: veritabanı ayarları (PIN ve güvenlik sorusu hariç) + tarayıcıya özel ayarlar
    exportBundle() {
      this.c.access.require("admin");
      const db = {};
      for (const r of this.c.database.all("SELECT anahtar, deger FROM ayarlar")) if (!RULE_DB_SKIP.has(r.anahtar)) db[r.anahtar] = r.deger;
      const ls = {};
      for (const k of RULE_LS) {
        try {
          const v = localStorage.getItem(k);
          if (v != null) ls[k] = v;
        } catch {
        }
      }
      return { tur: "ozluk-ayarlar", surum: 1, tarih: nowStamp(), db, ls };
    }
    importBundle(b) {
      this.c.access.require("admin");
      if (!b || b.tur !== "ozluk-ayarlar" || typeof b.db !== "object") throw new Error("Geçerli bir ayar dosyası değil");
      let nDb = 0, nLs = 0;
      for (const [k, v] of Object.entries(b.db || {})) {
        if (RULE_DB_SKIP.has(k) || !/^[a-z_]{2,40}$/.test(k) || typeof v !== "string") continue;
        this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES (?,?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [k, v]);
        nDb++;
      }
      for (const [k, v] of Object.entries(b.ls || {})) {
        if (!RULE_LS.includes(k) || typeof v !== "string") continue;
        try {
          localStorage.setItem(k, v);
          nLs++;
        } catch {
        }
      }
      if (nDb) this.c.database.reloadFields();
      this.load();
      this.c.prefs?.load();
      this.c.audit.log("Ayarlar", `Ayar dosyası yüklendi (${b.tarih || "?"}): ${nDb} veritabanı ayarı, ${nLs} tarayıcı ayarı`);
      this.c.bus.emit("rules:changed");
      this.c.bus.emit("db:changed");
      return { nDb, nLs };
    }
  };

