  // src/js/services/visibility.js
  // Ayarlar › "Görünürlük": kart sekmeleri ve özel alanlar hangi DURUM + hangi BİRİM (organizasyon dalı, alt birimler dahil) için görünür.
  // İki koşul birlikte (VE) aranır; boş koşul = herkes. Veri silinmez; yalnızca görünüm kuralıdır, güvenlik özelliği DEĞİLDİR.
  // Depolama (ortak ayarlar, sunucuda da aynı): gorunum_alan_org = { alanAnahtari: [birimId...] }, gorunum_sekme = { sekmeId: { durum:[...], org:[...] } }
  var VIS_TABS = [[1, "Temel ve iletişim"], [2, "Kişisel ve sağlık"], [3, "Savunma sanayii, güvenlik, seyahat"], [4, "Eğitim ve şirket deneyimi"], [5, "Bilişim ve finans varlıkları"], [7, "Ek bilgiler"], [8, "Ayrılış bilgileri"], [9, "Belgeler"]];
  var Visibility = class {
    constructor(ctx) {
      this.c = ctx;
      this.cache = null;
      ctx.bus.on("fields:changed", () => {
        this.cache = null;
      });
    }
    _read(key) {
      try {
        const v = JSON.parse(this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar=?", [key])?.deger);
        return v && typeof v === "object" && !Array.isArray(v) ? v : {};
      } catch {
        return {};
      }
    }
    _maps() {
      if (this.cache) return this.cache;
      const ids = (a) => [...new Set((Array.isArray(a) ? a : []).map(Number).filter((n) => Number.isInteger(n)))];
      const alan = {}, sekme = {};
      for (const [k, v] of Object.entries(this._read("gorunum_alan_org"))) if (ids(v).length) alan[k] = ids(v);
      for (const [k, v] of Object.entries(this._read("gorunum_sekme"))) {
        const d = Array.isArray(v?.durum) ? v.durum.map(String) : [], o = ids(v?.org);
        if (d.length || o.length) sekme[k] = { durum: d, org: o };
      }
      return this.cache = { alan, sekme, set: /* @__PURE__ */ new Map() };
    }
    // Seçili birimler + tüm alt birimleri
    _expand(list) {
      const key = list.join(",");
      const m = this._maps();
      if (!m.set.has(key)) {
        const s = /* @__PURE__ */ new Set();
        for (const id of list) for (const x of this.c.org.subtreeIds(id)) s.add(x);
        m.set.set(key, s);
      }
      return m.set.get(key);
    }
    orgOk(list, rec) {
      if (!list || !list.length) return true;
      return rec?.org_id != null && this._expand(list).has(+rec.org_id);
    }
    fieldOrg(k) {
      return [...this._maps().alan[k] || []];
    }
    fieldOrgOk(k, rec) {
      return this.orgOk(this._maps().alan[k], rec);
    }
    // SQL karşılığı (org_id kolonu üzerinden); kural yoksa null
    fieldOrgSql(k) {
      const l = this._maps().alan[k];
      if (!l || !l.length) return null;
      const ids = [...this._expand(l)];
      return [`org_id IN (${ids.map(() => "?").join(",") || "NULL"})`, ids];
    }
    rule(tab) {
      const r = this._maps().sekme[String(tab)];
      return r ? { durum: [...r.durum], org: [...r.org] } : { durum: [], org: [] };
    }
    // Sekme kişi için uygun mu (durum VE birim)?
    tabApplies(tab, rec) {
      const r = this._maps().sekme[String(tab)];
      if (!r) return true;
      return this.orgOk(r.org, rec) && this.c.sgroups.matchTokens(r.durum, rec);
    }
    // Sekme gösterilsin mi: kapsamdaysa veya (veri kaybolmasın diye) içinde dolu veri varsa
    tabShown(tab, rec, hasData) {
      return this.tabApplies(tab, rec) || !!hasData;
    }
    _save(key, obj) {
      this.c.access.require("admin");
      this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES (?,?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [key, JSON.stringify(obj)]);
      this.cache = null;
      this.c.database.reloadFields();
    }
    setFieldOrg(k, list) {
      const m = { ...this._read("gorunum_alan_org") };
      const ids = [...new Set((list || []).map(Number).filter(Number.isInteger))];
      if (ids.length) m[k] = ids;
      else delete m[k];
      this._save("gorunum_alan_org", m);
      this.c.audit.log("Ayarlar", ids.length ? `Alan birim görünürlüğü: ${FIELD_MAP[k]?.l || k} → ${ids.length} birim (+alt birimleri)` : `Alan birim görünürlüğü: ${FIELD_MAP[k]?.l || k} → tüm birimler`);
    }
    setTab(tab, rule) {
      const m = { ...this._read("gorunum_sekme") };
      const d = [...new Set((rule.durum || []).map(String))], o = [...new Set((rule.org || []).map(Number).filter(Number.isInteger))];
      if (d.length || o.length) m[String(tab)] = { durum: d, org: o };
      else delete m[String(tab)];
      this._save("gorunum_sekme", m);
      const ad = (VIS_TABS.find((t) => t[0] === +tab) || [0, "Sekme " + tab])[1];
      this.c.audit.log("Ayarlar", d.length || o.length ? `Sekme görünürlüğü: ${ad} → ${d.length ? "durum: " + this.c.sgroups.tokensLabel(d) : "tüm durumlar"}; ${o.length ? o.length + " birim (+alt birimleri)" : "tüm birimler"}` : `Sekme görünürlüğü: ${ad} → herkes`);
    }
    // Silinen birimleri kurallardan temizle (organizasyon değişince çağrılabilir)
    orgLabel(list) {
      return list.length ? list.map((id) => this.c.org.get(id)?.ad || "(silinmiş birim)").join(", ") : "Tüm birimler";
    }
  };
