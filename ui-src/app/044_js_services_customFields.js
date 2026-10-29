  // src/js/services/customFields.js
  var MAX_CUSTOM = 60;
  var CustomFieldService = class {
    constructor(ctx) {
      const { database, audit, access, store } = ctx;
      this.ctx = ctx;
      this.d = database;
      this.audit = audit;
      this.access = access;
      this.store = store;
    }
    list() {
      return CUSTOM_DEFS;
    }
    typeLabel(t) {
      return CUSTOM_TYPES.find((x) => x[0] === t)?.[1] || t;
    }
    placeLabel(id) {
      return PLACE_TABS.find((t) => t.id === id)?.l || "Ek bilgiler";
    }
    recordCount(id) {
      return this.d.get(`SELECT COUNT(*) c FROM personeller WHERE ek_${+id} IS NOT NULL AND TRIM(ek_${+id})<>''`).c;
    }
    _clean(p, cur = null) {
      const etiket = String(p.etiket || "").replace(/\s+/g, " ").trim();
      if (etiket.length < 2) throw new Error("Alan adı en az 2 karakter olmalı");
      if (etiket.length > 40) throw new Error("Alan adı en çok 40 karakter olabilir");
      const fold = trFold(etiket);
      const clash = FIELDS.find((f) => f.k !== "foto" && trFold(f.l) === fold && f.cid !== cur?.id);
      if (clash) throw new Error(`“${clash.l}” adında etkin bir alan zaten var`);
      const tur = cur ? ["text", "num"].includes(cur.tur) && ["text", "num"].includes(p.tur) ? p.tur : cur.tur : CUSTOM_TYPES.some((x) => x[0] === p.tur) ? p.tur : "text";
      let secenekler = null;
      if (tur === "select") {
        const o = [...new Set(String(p.secenekler || "").split("\n").map((x) => x.trim()).filter(Boolean))];
        if (o.length < 2) throw new Error("Liste alanı için en az 2 seçenek girin (her satıra bir seçenek)");
        secenekler = o.join("\n");
      }
      const sekme = PLACE_TABS.some((t) => t.id === +p.sekme) ? +p.sekme : 7;
      return { etiket, tur, secenekler, sekme, hassas: p.hassas ? 1 : 0, zorunlu: p.zorunlu ? 1 : 0, genis: p.genis || tur === "textarea" ? 1 : 0 };
    }
    add(p) {
      this.access.require("admin");
      if (this.list().length >= MAX_CUSTOM) throw new Error(`En fazla ${MAX_CUSTOM} özel alan tanımlanabilir`);
      const c = this._clean(p);
      const sira = Math.max(0, ...this.list().map((d) => d.sira || 0)) + 1;
      const id = this.d.tx(() => {
        this.d.run("INSERT INTO alan_tanimlari (etiket,tur,secenekler,sekme,hassas,zorunlu,genis,aktif,sira) VALUES (?,?,?,?,?,?,?,1,?)", [c.etiket, c.tur, c.secenekler, c.sekme, c.hassas, c.zorunlu, c.genis, sira]);
        const nid = this.d.get("SELECT last_insert_rowid() i").i;
        this.d.run(`ALTER TABLE personeller ADD COLUMN ek_${nid} ${c.tur === "date" ? "DATE" : "TEXT"}`);
        return nid;
      });
      this.d.reloadFields();
      this.audit.log("Ayarlar", `Özel alan eklendi: ${c.etiket} (${this.typeLabel(c.tur)})`);
      return "ek_" + id;
    }
    update(id, p) {
      this.access.require("admin");
      const cur = this.list().find((d) => d.id === id);
      if (!cur) throw new Error("Alan bulunamadı");
      const c = this._clean(p, cur);
      this.d.run("UPDATE alan_tanimlari SET etiket=?,tur=?,secenekler=?,sekme=?,hassas=?,zorunlu=?,genis=? WHERE id=?", [c.etiket, c.tur, c.secenekler, c.sekme, c.hassas, c.zorunlu, c.genis, id]);
      this.d.reloadFields();
      this.audit.log("Ayarlar", `Özel alan güncellendi: ${c.etiket}`);
    }
    setActive(id, on) {
      this.access.require("admin");
      const cur = this.list().find((d) => d.id === id);
      if (!cur) throw new Error("Alan bulunamadı");
      if (on) this._clean({ ...cur }, cur);
      this.d.run("UPDATE alan_tanimlari SET aktif=? WHERE id=?", [on ? 1 : 0, id]);
      this.d.reloadFields();
      this.audit.log("Ayarlar", `Özel alan ${on ? "etkinleştirildi" : "pasife alındı (veriler saklanıyor)"}: ${cur.etiket}`);
    }
    move(id, dir) {
      this.access.require("admin");
      const l = [...this.list()].sort((a, b) => a.sira - b.sira || a.id - b.id), i = l.findIndex((d) => d.id === id), j = i + dir;
      if (i < 0 || j < 0 || j >= l.length) return;
      this.d.tx(() => {
        [l[i], l[j]] = [l[j], l[i]];
        l.forEach((d, n) => this.d.run("UPDATE alan_tanimlari SET sira=? WHERE id=?", [n + 1, d.id]));
      });
      this.d.reloadFields();
    }
    // ---- Standart alanlar: yalnızca ekranlardan gizlenir, sütun ve veri korunur
    stdList() {
      return stdEffective().filter((f) => f.k !== "foto").map((f) => ({ ...f, locked: LOCKED_KEYS.includes(f.k), aktif: !PASSIVE_STD.includes(f.k), degisti: !!(STD_VIEW.ad[f.k]?.l || STD_VIEW.ad[f.k]?.tab || STD_VIEW.ad[f.k]?.t) }));
    }
    _saveView(v) {
      this.d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('alan_gorunum',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(v)]);
      this.d.reloadFields();
    }
    // Standart alanın görünen adı ve yeri (veritabanındaki sütun adı değişmez)
    // Sayı olmayan (metin türündeki) değer sayısı: türü “Sayı” yapmadan önce uyarı için
    nonNumCount(k) {
      return this.d.get(`SELECT COUNT(*) c FROM personeller WHERE ${k} IS NOT NULL AND TRIM(${k})<>'' AND TRIM(${k}) GLOB '*[^0-9.,]*'`).c;
    }
    setStdView(k, { l, tab, t }) {
      this.access.require("admin");
      const f = BASE_LIST.find((x) => x.k === k);
      if (!f) throw new Error("Alan bulunamadı");
      const ad = String(l || "").replace(/\s+/g, " ").trim();
      if (ad.length < 2 || ad.length > 40) throw new Error("Görünen ad 2 ile 40 karakter arasında olmalı");
      const clash = FIELDS.find((x) => x.k !== k && x.k !== "foto" && trFold(x.l) === trFold(ad));
      if (clash) throw new Error(`“${clash.l}” adında etkin bir alan zaten var`);
      const v = { ad: { ...STD_VIEW.ad }, sira: STD_VIEW.sira.length ? [...STD_VIEW.sira] : BASE_FIELDS.map((x) => x.k) };
      const e = {};
      if (ad !== f.l) e.l = ad;
      if (PLACE_TABS.some((x) => x.id === +tab) && +tab !== f.tab && f.tab !== 8) e.tab = +tab;
      if (t === "num" && f.t === "text") e.t = "num";
      if (Object.keys(e).length) v.ad[k] = e;
      else delete v.ad[k];
      this._saveView(v);
      this.audit.log("Ayarlar", `Alan görünümü değişti: ${f.l} → “${ad}”${e.tab ? ", sekme: " + this.placeLabel(e.tab) : ""}`);
    }
    resetStdView(k) {
      this.access.require("admin");
      const v = { ad: { ...STD_VIEW.ad }, sira: [...STD_VIEW.sira] };
      delete v.ad[k];
      this._saveView(v);
      this.audit.log("Ayarlar", `Alan adı/yeri varsayılana döndü: ${k}`);
    }
    moveStd(k, dir) {
      this.access.require("admin");
      const eff = stdEffective(), cur = eff.find((x) => x.k === k);
      if (!cur) return;
      const same = eff.filter((x) => x.tab === cur.tab).map((x) => x.k), i = same.indexOf(k), j = i + dir;
      if (j < 0 || j >= same.length) return;
      const order = eff.map((x) => x.k), a = order.indexOf(k), b = order.indexOf(same[j]);
      [order[a], order[b]] = [order[b], order[a]];
      this._saveView({ ad: { ...STD_VIEW.ad }, sira: order });
    }
    // ---- Alan görünürlüğü: alan yalnızca seçilen durumlarda (Aktif / Ayrılan / durum grupları) görünür
    scopeOf(k) {
      return [...FIELD_SCOPE[k] || []];
    }
    _saveScope(m) {
      this.d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('alan_durum',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(m)]);
      this.d.reloadFields();
    }
    setScope(k, list) {
      this.access.require("admin");
      const f = FIELDS.find((x) => x.k === k);
      if (!f) throw new Error("Alan bulunamadı");
      if (LOCKED_KEYS.includes(k)) throw new Error(`“${f.l}” çekirdek alandır; her durumda görünür`);
      const valid = new Set(["aktif", "ayrilan", ...(this.ctx.sgroups?.list() || []).map((g) => "grp:" + g.id)]);
      const arr = [...new Set((list || []).map(String))].filter((x) => valid.has(x));
      if ((list || []).length && !arr.length) throw new Error("En az bir durum seçin");
      const m = { ...this.d.fieldScope() };
      if (arr.length) m[k] = arr;
      else delete m[k];
      this._saveScope(m);
      this.audit.log("Ayarlar", arr.length ? `Alan görünürlüğü: ${f.l} → yalnızca ${this.ctx.sgroups.scopeLabel(k)}` : `Alan görünürlüğü: ${f.l} → tüm durumlarda`);
    }
    // Silinen durum gruplarını kapsamlardan temizler
    pruneScope(groupIds) {
      const ok = new Set(["aktif", "ayrilan", ...groupIds.map((x) => "grp:" + x)]), m = this.d.fieldScope();
      let ch = false;
      for (const k of Object.keys(m)) {
        const a = (m[k] || []).filter((x) => ok.has(x));
        if (a.length !== (m[k] || []).length) {
          ch = true;
          if (a.length) m[k] = a;
          else delete m[k];
        }
      }
      if (ch) this._saveScope(m);
    }
    stdCount(k) {
      return this.d.get(`SELECT COUNT(*) c FROM personeller WHERE ${k} IS NOT NULL AND TRIM(${k})<>''`).c;
    }
    setStdActive(k, on) {
      this.access.require("admin");
      const f = BASE_LIST.find((x) => x.k === k);
      if (!f) throw new Error("Alan bulunamadı");
      if (LOCKED_KEYS.includes(k)) throw new Error(`“${f.l}” sistemin çalışması için gerekli çekirdek alandır, pasife alınamaz`);
      const set = new Set(PASSIVE_STD);
      on ? set.delete(k) : set.add(k);
      this.d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('pasif_alanlar',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify([...set])]);
      this.d.reloadFields();
      this.audit.log("Ayarlar", `Standart alan ${on ? "etkinleştirildi" : "pasife alındı (veriler saklanıyor)"}: ${f.l}`);
    }
    // ---- Süre takibi: tarih alanı için analiz sayfasında otomatik kart (kapatılınca kart kalkar)
    canTrack(k) {
      const f = FIELDS.find((x) => x.k === k);
      return !!f && f.t === "date" && (f.custom || TAKIP_STD.includes(k));
    }
    takipGun(k) {
      return TAKIP[k] || 0;
    }
    setTakip(k, gun) {
      this.access.require("admin");
      if (!this.canTrack(k) && gun) throw new Error("Bu alan için süre takibi açılamaz (yalnızca tarih alanları)");
      const g = Math.max(1, Math.min(3650, parseInt(gun, 10) || 90)), m = { ...this.d.takipMap() };
      if (gun) m[k] = g;
      else delete m[k];
      this.d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('takip_alanlar',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(m)]);
      this.d.reloadFields();
      const l = (FIELDS.find((x) => x.k === k) || {}).l || k;
      this.audit.log("Ayarlar", gun ? `Süre takibi açıldı: ${l} (${g} gün kala uyarı)` : `Süre takibi kapatıldı: ${l}`);
    }
  };

