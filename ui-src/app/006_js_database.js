  // src/js/database.js
  var enginePromise = null;
  function loadEngine() {
    if (!enginePromise) {
      const g = globalThis;
      if (typeof g.initSqlJs !== "function") return Promise.reject(new Error("sql.js yüklenemedi"));
      enginePromise = g.initSqlJs({ wasmBinary: b64ToBytes(g.__SQL_WASM_B64) });
    }
    return enginePromise;
  }
  var Database = class {
    constructor(bus) {
      this.bus = bus;
      this.SQL = null;
      this.db = null;
      this._tx = 0;
      this.migrated = [];
    }
    // Başarısız açılışta (bozuk dosya vb.) önceki veritabanı bozulmadan kalır
    async init(bytes = null) {
      this.SQL = await loadEngine();
      const prev = this.db, prevTx = this._tx;
      const next = bytes ? new this.SQL.Database(bytes) : new this.SQL.Database();
      this.db = next;
      this._tx = 0;
      try {
        this._fn();
        this.migrated = this.ensureSchema();
      } catch (e) {
        try {
          next.close();
        } catch {
        }
        this.db = prev;
        this._tx = prevTx;
        throw e;
      }
      if (prev) {
        try {
          prev.close();
        } catch {
        }
      }
      this.bus.emit("fields:changed");
      return this.migrated;
    }
    _fn() {
      this.db.create_function("TRFOLD", (v) => v == null ? "" : trFold(v));
    }
    openTemp(bytes) {
      return new this.SQL.Database(bytes);
    }
    // Kapsamlı kullanıcı kopyası: okumalar 'personeller' yerine yalnızca kapsamdaki kişileri gösteren geçici görünümden yapılır (görünüm dosyaya yazılmaz)
    setScope(clause) {
      this._scope = clause == null ? null : String(clause);
      this._viewOk = null;
    }
    get scoped() {
      return this._scope != null;
    }
    _scopeSync() {
      if (this._viewOk === this.db) return;
      this.db.run("DROP VIEW IF EXISTS temp.personeller_k");
      this.db.run(`CREATE TEMP VIEW personeller_k AS SELECT * FROM main.personeller WHERE ${this._scope}`);
      this._viewOk = this.db;
    }
    all(sql, p = [], db = this.db) {
      if (this._scope != null && db === this.db) {
        this._scopeSync();
        sql = sql.replace(/\b(FROM|JOIN)(\s+)personeller\b/gi, "$1$2personeller_k");
      }
      const st = db.prepare(sql);
      try {
        st.bind(p.map((x) => x === void 0 ? null : x));
        const out = [];
        while (st.step()) out.push(st.getAsObject());
        return out;
      } finally {
        st.free();
      }
    }
    get(sql, p = []) {
      return this.all(sql, p)[0] || null;
    }
    run(sql, p = [], opt = {}) {
      this.db.run(sql, p.map((x) => x === void 0 ? null : x));
      if (!this._tx) this.bus.emit("db:changed", { lazy: !!opt.lazy });
    }
    begin() {
      this.db.run("BEGIN");
      this._tx = 1;
    }
    commit() {
      this.db.run("COMMIT");
      this._tx = 0;
      this.bus.emit("db:changed", {});
    }
    rollback() {
      this._tx = 0;
      try {
        this.db.run("ROLLBACK");
      } catch {
      }
      this.bus.emit("db:changed", {});
    }
    tx(fn) {
      if (this._tx) return fn();
      this.begin();
      try {
        const r = fn();
        this.commit();
        return r;
      } catch (e) {
        this.rollback();
        throw e;
      }
    }
    count() {
      return this.get("SELECT COUNT(*) c FROM personeller").c;
    }
    customDefs() {
      return this.all("SELECT * FROM alan_tanimlari ORDER BY sira, id");
    }
    passiveStd() {
      try {
        const r = this.get("SELECT deger FROM ayarlar WHERE anahtar='pasif_alanlar'");
        return r ? JSON.parse(r.deger) : [];
      } catch {
        return [];
      }
    }
    stdView() {
      try {
        const r = this.get("SELECT deger FROM ayarlar WHERE anahtar='alan_gorunum'");
        const v = r ? JSON.parse(r.deger) : {};
        return { ad: v.ad && typeof v.ad === "object" ? v.ad : {}, sira: Array.isArray(v.sira) ? v.sira : [] };
      } catch {
        return { ad: {}, sira: [] };
      }
    }
    fieldScope() {
      try {
        const r = this.get("SELECT deger FROM ayarlar WHERE anahtar='alan_durum'");
        const v = r ? JSON.parse(r.deger) : {};
        return v && typeof v === "object" && !Array.isArray(v) ? v : {};
      } catch {
        return {};
      }
    }
    takipMap() {
      try {
        const r = this.get("SELECT deger FROM ayarlar WHERE anahtar='takip_alanlar'");
        const v = r ? JSON.parse(r.deger) : {};
        return v && typeof v === "object" ? v : {};
      } catch {
        return {};
      }
    }
    reloadFields() {
      applyCustomFields(this.customDefs(), this.passiveStd(), this.takipMap(), this.stdView(), this.fieldScope());
      this.bus.emit("fields:changed");
      this.bus.emit("db:changed", {});
    }
    // export() sql.js'te veritabanını yeniden açar ve kullanıcı fonksiyonlarını siler: yeniden kaydet
    export() {
      const b = this.db.export();
      this._fn();
      this._viewOk = null;
      return b;
    }
    // Genel migrasyon: beklenen her tablo/sütun PRAGMA table_info ile taranır, eksik sütun ALTER TABLE ile eklenir
    ensureSchema() {
      const migrated = [];
      for (const [t, def] of Object.entries(TABLES)) {
        this.db.run(`CREATE TABLE IF NOT EXISTS ${t} (${def.cols.map((c) => `${c[0]} ${c[1]} ${c[2] || ""}`.trim()).join(", ")})`);
        const have2 = new Set(this.all(`PRAGMA table_info(${t})`).map((r) => r.name));
        for (const c of def.cols) {
          if (have2.has(c[0]) || /PRIMARY KEY/.test(c[2] || "")) continue;
          const dflt = /DEFAULT\s+\S+/.exec(c[2] || "");
          this.db.run(`ALTER TABLE ${t} ADD COLUMN ${c[0]} ${c[1]}${dflt ? " " + dflt[0] : ""}`);
          migrated.push(`${t}.${c[0]}`);
        }
      }
      INDEXES.forEach((s) => this.db.run(s));
      const defs = this.customDefs();
      const have = new Set(this.all("PRAGMA table_info(personeller)").map((r) => r.name));
      for (const d of defs) {
        const col = "ek_" + d.id;
        if (have.has(col)) continue;
        this.db.run(`ALTER TABLE personeller ADD COLUMN ${col} ${d.tur === "date" ? "DATE" : "TEXT"}`);
        migrated.push("personeller." + col);
      }
      applyCustomFields(defs, this.passiveStd(), this.takipMap(), this.stdView(), this.fieldScope());
      this.db.run(`PRAGMA user_version=${SCHEMA_VERSION}`);
      if (migrated.length) this.db.run("INSERT INTO islem_log (tarih_saat,islem_turu,aciklama) VALUES (datetime('now','localtime'),?,?)", ["Şema", "Eksik sütunlar eklendi: " + migrated.join(", ")]);
      return migrated;
    }
  };
  var NONE_BOLUM = "(Boş)";
  var AYRILDI = "(ayrilis_tarihi IS NOT NULL AND TRIM(ayrilis_tarihi)<>'')";
  var SEARCH_COLS = ["sicil_no", "adi_soyadi", "tc_kimlik_no", "bolum", "kullanici_adi", "sap_ka", "internet_pc", "intranet_pc", "unvan", "e_mail", "gsm_no", "masraf_yeri"];
  var NEG = ["yok", "hayir", "-", "none", "pasif", "degil"];
  var selCols = () => ["id", "org_id", ...BASE_LIST.map((f) => f.k), ...DATA_KEYS.filter((k) => FIELD_MAP[k]?.custom), `(CASE WHEN ${AYRILDI} THEN 'ayrilan' ELSE 'aktif' END) AS durum`].join(",");
  var tcChecksumOk = (tc) => {
    if (!/^\d{11}$/.test(tc) || tc[0] === "0") return false;
    const d = tc.split("").map(Number);
    const d10 = ((d[0] + d[2] + d[4] + d[6] + d[8]) * 7 - (d[1] + d[3] + d[5] + d[7])) % 10;
    return (d10 + 10) % 10 === d[9] && d.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === d[10];
  };
  function normalizeRecord(d) {
    const o = {};
    for (const f of FIELDS) {
      if (f.k === "foto" || !(f.k in d)) continue;
      let v = d[f.k];
      if (f.t === "date") v = toIso(v) || null;
      else if (f.t === "int") {
        v = parseInt(v, 10);
        if (isNaN(v) || v < 0) v = 0;
      } else {
        v = v == null ? null : String(v).trim();
        if (v === "") v = null;
        if (f.k === "tc_kimlik_no" && v) v = v.replace(/\s+/g, "");
        if (f.k === "gsm_no" && v) v = fmtPhone(v);
      }
      o[f.k] = v;
    }
    return o;
  }
  var PersonelRepository = class {
    constructor(database, audit) {
      this.d = database;
      this.audit = audit;
      this.org = null;
    }
    setOrg(org) {
      this.org = org;
    }
    // organizasyon şeması (filtre ve atama için)
    _frag(name) {
      const today = todayIso();
      const notEmpty = (c) => `${c} IS NOT NULL AND TRIM(${c})<>''`;
      const negs = NEG.map(() => "?").join(",");
      switch (name) {
        case "msbDolan":
          return [`${notEmpty("msb_st")} AND msb_st < ?`, [today]];
        case "msbYakin":
          return [`${notEmpty("msb_st")} AND msb_st >= ? AND msb_st <= ?`, [today, addDays(today, RULES.msbGun)]];
        case "msbEksik": {
          const [sc, sp] = this.scopeSql("msb_st");
          return [`(msb_st IS NULL OR TRIM(msb_st)='')${sc}`, sp];
        }
        // MSB tarihi girilmemiş
        case "msbNoYok": {
          const [sc, sp] = this.scopeSql("msb_no");
          return [`(msb_no IS NULL OR TRIM(msb_no)='')${sc}`, sp];
        }
        // MSB numarası girilmemiş
        case "klerans":
          return [`${notEmpty("nato_klerans")} AND TRFOLD(TRIM(nato_klerans)) NOT IN (${negs})`, NEG];
        case "vize":
          return [`${notEmpty("aktif_vize_drm")} AND TRFOLD(TRIM(aktif_vize_drm)) NOT IN (${negs})`, NEG];
        default:
          throw new Error("Bilinmeyen filtre: " + name);
      }
    }
    // Alanın durum kapsamı SQL koşulu: kapsamdaki kişiler VEYA alanı dolu olanlar (kapsam yoksa koşul yok)
    scopeSql(k) {
      const s = this.sgroups?.sqlFor(k);
      return s ? [` AND (${s[0]} OR (${k} IS NOT NULL AND TRIM(${k})<>''))`, s[1]] : ["", []];
    }
    _where(f = {}) {
      const w = [], p = [];
      for (const t of trFold(f.q || "").split(/\s+/).filter(Boolean)) {
        w.push("(" + SEARCH_COLS.map((c) => `TRFOLD(${c}) LIKE ? ESCAPE '\\'`).join(" OR ") + ")");
        const pat = "%" + t.replace(/[\\%_]/g, (m) => "\\" + m) + "%";
        SEARCH_COLS.forEach(() => p.push(pat));
        if (/^\d{3,}$/.test(t)) {
          w[w.length - 1] = w[w.length - 1].slice(0, -1) + " OR REPLACE(REPLACE(REPLACE(REPLACE(gsm_no,' ',''),'(',''),')',''),'+','') LIKE ? ESCAPE '\\')";
          p.push(pat);
        }
      }
      // Dikkat edilecekler kartlarından gelen listeler: rozet sayısıyla aynı kapsam (Ayarlar > sayaç/analiz dışı bırakmalar uygulanır)
      if (f.analiz) {
        const W3 = this._sayacWhere({ analiz: true });
        w.push("(" + W3.s + ")");
        p.push(...W3.p);
      }
      if (f.durum === "aktif") w.push("NOT " + AYRILDI);
      else if (f.durum === "ayrilan") w.push(AYRILDI);
      else if (typeof f.durum === "string" && f.durum.startsWith("grp:")) {
        const [gs, gp] = this.sgroups ? this.sgroups.clause(f.durum.slice(4)) : ["0", []];
        w.push(gs);
        p.push(...gp);
      }
      if (f.kayit === "bekliyor") w.push("id IN (SELECT personel_id FROM bilgi_talepleri WHERE tur='yeni' AND durum IN ('gonderildi','yanit'))");
      else if (f.kayit === "tamam") w.push("id NOT IN (SELECT personel_id FROM bilgi_talepleri WHERE tur='yeni' AND durum IN ('gonderildi','yanit'))");
      if (f.org != null && f.org !== "") {
        if (f.org === "none") w.push("(org_id IS NULL OR org_id NOT IN (SELECT id FROM organizasyon))");
        else {
          const ids = this.org ? this.org.subtreeIds(+f.org) : [];
          if (ids.length) {
            w.push(`org_id IN (${ids.map(() => "?").join(",")})`);
            p.push(...ids);
          } else w.push("0");
        }
      }
      for (const [key, col] of [["bolum", "bolum"], ["unvan", "unvan"], ["masrafYeri", "masraf_yeri"]]) {
        if (!f[key]) continue;
        if (f[key] === NONE_BOLUM) w.push(`(${col} IS NULL OR TRIM(${col})='')`);
        else {
          w.push(`${col}=?`);
          p.push(f[key]);
        }
      }
      // Sütun başlığı filtresi (Dilim 29): {sütun: {list:[değerler], bos:true|false}}; değerler kırpılmış metin olarak eşleşir
      for (const [col, h] of Object.entries(f.hf || {})) {
        if (!Object.hasOwn(FIELD_MAP, col) || FIELD_MAP[col].k === "foto" || FIELD_MAP[col].t === "blob" || !h) continue;
        const list = (h.list || []).map(String), parts = [];
        if (list.length) {
          parts.push(`TRIM(${col}) IN (${list.map(() => "?").join(",")})`);
          p.push(...list);
        }
        if (h.bos) parts.push(`(${col} IS NULL OR TRIM(${col})='')`);
        w.push(parts.length ? "(" + parts.join(" OR ") + ")" : "0");
      }
      for (const c of f.adv || []) {
        const fd = FIELD_MAP[c.k];
        if (!fd || fd.k === "foto") continue;
        const col = c.k, like = (x) => "%" + trFold(x).replace(/[\\%_]/g, (m) => "\\" + m) + "%";
        if (c.op === "bos") w.push(`(${col} IS NULL OR TRIM(${col})='')`);
        else if (c.op === "dolu") w.push(`(${col} IS NOT NULL AND TRIM(${col})<>'')`);
        else if (c.op === "icerir" && String(c.v || "").trim()) {
          w.push(`TRFOLD(${col}) LIKE ? ESCAPE '\\'`);
          p.push(like(String(c.v).trim()));
        } else if (c.op === "esit" && String(c.v || "").trim()) {
          w.push(`TRFOLD(TRIM(${col}))=?`);
          p.push(trFold(String(c.v).trim()));
        } else if (c.op === "biri" && (c.list || []).length) {
          w.push(`${col} IN (${c.list.map(() => "?").join(",")})`);
          p.push(...c.list);
        } else if (c.op === "aralik") {
          const num = fd.t === "int" || fd.t === "num", ex = num ? `CAST(REPLACE(${col},',','.') AS REAL)` : col;
          for (const [v, cmp] of [[c.v, ">="], [c.v2, "<="]]) {
            if (v === "" || v == null) continue;
            const val = fd.t === "date" ? toIso(v) : num ? Number(String(v).replace(",", ".")) : v;
            if (val == null || num && isNaN(val) || val === "") continue;
            w.push(`${col} IS NOT NULL AND TRIM(${col})<>'' AND ${ex} ${cmp} ?`);
            p.push(val);
          }
        }
      }
      if (f.tk && FIELD_MAP[f.tk]?.t === "date" && TAKIP[f.tk]) {
        const c = f.tk, today = todayIso();
        if (f.tkm === "dolan") {
          w.push(`${c} IS NOT NULL AND TRIM(${c})<>'' AND ${c} < ?`);
          p.push(today);
        } else {
          w.push(`${c} IS NOT NULL AND TRIM(${c})<>'' AND ${c} >= ? AND ${c} <= ?`);
          p.push(today, addDays(today, TAKIP[c]));
        }
      }
      if (f.ek && FIELD_MAP[f.ek]?.custom) {
        if (f.ekv === NONE_BOLUM) {
          const [sc, sp] = this.scopeSql(f.ek);
          w.push(`(${f.ek} IS NULL OR TRIM(${f.ek})='')${sc}`);
          p.push(...sp);
        }
        else {
          w.push(`${f.ek}=?`);
          p.push(f.ekv);
        }
      }
      if (f.kalite) {
        const ee = (c) => `(${c} IS NULL OR TRIM(${c})='')`;
        if (f.kalite === "tcyok") w.push(ee("tc_kimlik_no"));
        else if (f.kalite === "fotoyok") w.push("foto IS NULL");
        else if (f.kalite === "nedenyok") w.push(`${AYRILDI} AND ${ee("ayrilis_nedeni")}`);
        else if (f.kalite === "tcgecersiz") {
          const ids = this._tcBadIds();
          if (ids.length) {
            w.push(`id IN (${ids.map(() => "?").join(",")})`);
            p.push(...ids);
          } else w.push("0");
        }
      }
      for (const [key, frag] of [["msb", { dolan: "msbDolan", yakin: "msbYakin", eksik: "msbEksik", noyok: "msbNoYok" }[f.msb]], ["klerans", "klerans"], ["vize", "vize"]]) {
        if (!f[key]) continue;
        const [s, pp] = this._frag(frag);
        w.push("(" + s + ")");
        p.push(...pp);
      }
      return { sql: w.length ? "WHERE " + w.join(" AND ") : "", p };
    }
    _order(sort) {
      const col = sort?.col, dir = sort?.dir === "desc" ? "DESC" : "ASC";
      if (col === "durum") return `ORDER BY ${AYRILDI} ${dir}, id ASC`;
      if (/^org_/.test(col || "")) return `ORDER BY CASE WHEN bolum IS NULL OR TRIM(bolum)='' THEN 1 ELSE 0 END, TRFOLD(bolum) ${dir}, id ASC`;
      const f = FIELD_MAP[col];
      if (!f || f.k === "foto") return "ORDER BY id ASC";
      if (f.t === "num") return `ORDER BY CASE WHEN ${col} IS NULL OR TRIM(${col})='' THEN 1 ELSE 0 END, CASE WHEN TRIM(${col}) GLOB '*[^0-9.,]*' THEN 1 ELSE 0 END, CAST(REPLACE(${col},',','.') AS REAL) ${dir}, TRFOLD(${col}) ${dir}, id ASC`;
      const expr = f.t === "date" || f.t === "int" ? col : `TRFOLD(${col})`;
      return `ORDER BY CASE WHEN ${col} IS NULL OR TRIM(${col})='' THEN 1 ELSE 0 END, ${expr} ${dir}, id ASC`;
    }
    list({ filters = {}, sort, page = 1, pageSize = 50 } = {}) {
      const { sql, p } = this._where(filters);
      const total = this.d.get(`SELECT COUNT(*) c FROM personeller ${sql}`, p).c;
      const rows = this.d.all(`SELECT ${selCols()} FROM personeller ${sql} ${this._order(sort)} LIMIT ? OFFSET ?`, [...p, pageSize, (page - 1) * pageSize]);
      return { rows, total };
    }
    listAll(filters = {}, sort) {
      const { sql, p } = this._where(filters);
      return this.d.all(`SELECT ${selCols()} FROM personeller ${sql} ${this._order(sort)}`, p);
    }
    byTc(tc) {
      return this.d.get("SELECT id,sicil_no,adi_soyadi FROM personeller WHERE tc_kimlik_no=?", [tc]);
    }
    bySicil(no) {
      return this.d.get("SELECT id,sicil_no,adi_soyadi FROM personeller WHERE sicil_no=?", [no]);
    }
    get(id) {
      return this.d.get(`SELECT ${selCols()} FROM personeller WHERE id=?`, [id]);
    }
    getPhoto(id) {
      return this.d.get("SELECT foto FROM personeller WHERE id=?", [id])?.foto || null;
    }
    distinct(col) {
      if (!FIELD_MAP[col]) return [];
      return this.d.all(`SELECT DISTINCT ${col} v FROM personeller WHERE ${col} IS NOT NULL AND TRIM(${col})<>'' ORDER BY TRFOLD(${col})`).map((r) => r.v);
    }
    // Sütun filtresi menüsü için değerler ve adetler; diğer filtreler/arama geçerli, sütunun kendi filtresi hariç
    distinctN(col, f = {}) {
      if (!Object.hasOwn(FIELD_MAP, col) || FIELD_MAP[col].k === "foto" || FIELD_MAP[col].t === "blob") return [];
      const g = { ...f };
      if (g.hf) {
        g.hf = { ...g.hf };
        delete g.hf[col];
      }
      const W = this._where(g);
      return this.d.all(`SELECT TRIM(${col}) v, COUNT(*) n FROM personeller ${W.sql} GROUP BY TRIM(${col})`, W.p).map((r) => ({ v: r.v == null ? "" : String(r.v), n: r.n }));
    }
    validate(d, id = null) {
      const errors = [], warnings = [];
      const s = (k) => d[k] == null ? "" : String(d[k]).trim();
      if (!s("sicil_no")) errors.push({ k: "sicil_no", msg: "Sicil no zorunlu" });
      else if (this.d.get("SELECT id FROM main.personeller WHERE sicil_no=? AND id IS NOT ?", [s("sicil_no"), id])) errors.push({ k: "sicil_no", msg: "Bu sicil no başka bir kayıtta var" });
      if (!s("adi_soyadi")) errors.push({ k: "adi_soyadi", msg: "Adı soyadı zorunlu" });
      const tc = s("tc_kimlik_no").replace(/\s+/g, "");
      if (tc) {
        if (!/^\d{11}$/.test(tc)) errors.push({ k: "tc_kimlik_no", msg: "TC kimlik no 11 haneli sayı olmalı" });
        else {
          if (this.d.get("SELECT id FROM main.personeller WHERE tc_kimlik_no=? AND id IS NOT ?", [tc, id])) errors.push({ k: "tc_kimlik_no", msg: "Bu TC kimlik no başka bir kayıtta var" });
          if (!tcChecksumOk(tc)) warnings.push("TC kimlik no doğrulama algoritmasına uymuyor (kayıt yine de yapıldı)");
        }
      }
      for (const f of FIELDS) if (f.t === "date" && s(f.k) && !toIso(d[f.k])) errors.push({ k: f.k, msg: `${f.l}: geçersiz tarih` });
      for (const f of FIELDS) if ((f.custom || f.tNum) && f.t === "num" && s(f.k) && isNaN(Number(s(f.k).replace(",", ".")))) errors.push({ k: f.k, msg: `${f.l}: sayı olmalı` });
      for (const k of ["e_mail", "e_mail_int"]) if (s(k) && !/^[^\s@]+@[^\s@]+$/.test(s(k))) warnings.push(`${FIELD_MAP[k]?.l || k} biçimi geçersiz görünüyor`);
      return { errors, warnings };
    }
    // Organizasyon düğümünden gelen ana hesap / masraf yeri: bu değerler elle değiştirilemez
    // Kapsamlı kopya: kayıt kapsam dışına çıkarılamaz / kapsam dışı oluşturulamaz (işlem geri alınır)
    _inScope(id) {
      if (this.d.scoped && !this.d.get("SELECT 1 x FROM personeller WHERE id=?", [id])) throw new Error("Bu işlem kaydı kopyanızın kapsamı dışına çıkarırdı (birim/durum kapsamı: " + (this.scopeText || "tanımlı sınır") + "). İşlem yapılmadı");
    }
    _codeLock(orgId) {
      const out = {};
      if (orgId == null || !this.org?.get(orgId)) return out;
      const ef = this.org.effective(orgId);
      for (const k of ["ana_hesap", "masraf_yeri"]) if (ef[k]) out[k] = ef[k];
      return out;
    }
    _insert(norm2, foto, islem = "ekleme", org = null, forceId = null) {
      if (org != null) Object.assign(norm2, this._codeLock(org));
      const keys = Object.keys(norm2), cols = [...keys, "foto"], vals = [...keys.map((k) => norm2[k]), foto || null];
      if (forceId != null) {
        cols.unshift("id");
        vals.unshift(forceId);
      }
      if (org != null) {
        cols.push("org_id");
        vals.push(org);
      }
      this.d.run(`INSERT INTO personeller (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`, vals);
      const id = this.d.get("SELECT last_insert_rowid() id").id;
      this._inScope(id);
      this.audit.change({ personel_id: id, sicil_no: norm2.sicil_no, adi_soyadi: norm2.adi_soyadi, islem, alan: "(kayıt oluşturuldu)" });
      if (org != null) this.org?.applyCodesTo(id);
      return id;
    }
    // photo: undefined=değişmez, null=kaldır, Uint8Array=yeni
    // org: undefined = organizasyon bağlantısına dokunma | null = bağlantıyı kaldır | düğüm kimliği = bağla (bölüm metni yola çevrilir)
    _updateFields(id, norm2, photo, { sebep = null, islem = "güncelleme", org } = {}) {
      const old = this.get(id);
      if (!old) throw new Error("Kayıt bulunamadı");
      {
        const oid = org !== void 0 ? org : old.org_id;
        const lock = typeof oid === "number" ? this._codeLock(oid) : {};
        if (Object.keys(lock).length) norm2 = { ...norm2, ...lock };
      }
      const changed = Object.keys(norm2).filter((k) => String(old[k] ?? "") !== String(norm2[k] ?? ""));
      const sets = changed.map((k) => `${k}=?`), vals = changed.map((k) => norm2[k]);
      if (photo !== void 0) {
        sets.push("foto=?");
        vals.push(photo);
      }
      const orgChange = org !== void 0 && (old.org_id ?? null) !== (org ?? null);
      const detach = org === void 0 && changed.includes("bolum") && old.org_id != null;
      if (orgChange) {
        sets.push("org_id=?");
        vals.push(org ?? null);
      } else if (detach) {
        sets.push("org_id=?");
        vals.push(null);
      }
      if (!sets.length) return 0;
      this.d.run(`UPDATE personeller SET ${sets.join(",")} WHERE id=?`, [...vals, id]);
      this._inScope(id);
      if (orgChange && org != null) this.org?.applyCodesTo(id);
      const who = { personel_id: id, sicil_no: norm2.sicil_no ?? old.sicil_no, adi_soyadi: norm2.adi_soyadi ?? old.adi_soyadi, islem, sebep };
      for (const k of changed) {
        const hidden = SENSITIVE_KEYS.includes(k);
        this.audit.change({ ...who, alan: FIELD_MAP[k]?.l || k, eski: hidden ? "(hassas alan)" : old[k], yeni: hidden ? "(hassas alan değişti)" : norm2[k] });
      }
      if (photo !== void 0) this.audit.change({ ...who, alan: "Fotoğraf", eski: null, yeni: photo ? "(yeni fotoğraf)" : "(kaldırıldı)" });
      if (detach) this.audit.change({ ...who, alan: "Organizasyon bağlantısı", eski: "(bağlı)", yeni: "(kaldırıldı: bölüm elle değişti)" });
      if (orgChange) this.audit.change({ ...who, alan: "Organizasyon bağlantısı", eski: old.org_id != null ? this.org?.pathText(old.org_id) || "(bağlı)" : "(bağlı değil)", yeni: org != null ? this.org.pathText(org) : "(bağlı değil)" });
      this.onUpdated?.(id, old, islem, sebep, photo);
      return changed.length + (photo !== void 0 ? 1 : 0) + (orgChange ? 1 : 0);
    }
    create(d, { photo = null, org = null } = {}) {
      this.access?.require("edit");
      const norm2 = normalizeRecord({ cocuk_sayisi: 0, ...d });
      if (org != null) norm2.bolum = this.org.pathText(org);
      if (this.srv) return this.srv.create(this, norm2, photo, org);
      return this.d.tx(() => {
        const id = this._insert(norm2, photo, "ekleme", org);
        this.audit.log("Personel ekleme", `${norm2.sicil_no} ${norm2.adi_soyadi}`, id);
        return id;
      });
    }
    update(id, d, { photo, sebep = null, org } = {}) {
      this.access?.require("edit");
      const norm2 = normalizeRecord(d);
      if (typeof org === "number") norm2.bolum = this.org.pathText(org);
      return this.d.tx(() => {
        const n = this._updateFields(id, norm2, photo, { sebep, org });
        if (n) this.audit.log("Personel güncelleme", `${norm2.sicil_no ?? ""} ${norm2.adi_soyadi ?? ""} — ${n} değişiklik`, id);
        return n;
      });
    }
    // Toplu güncelleme: tek işlemde; her kayıt için alan bazlı değişiklik geçmişi yazılır. org: undefined | null | düğüm kimliği
    bulkUpdate(ids, d, { org, sebep = null } = {}) {
      this.access?.require("bulk");
      this.access?.require("edit");
      const norm2 = normalizeRecord(d);
      if (typeof org === "number") norm2.bolum = this.org.pathText(org);
      let touched = 0;
      this.d.tx(() => {
        for (const id of ids) if (this._updateFields(id, norm2, void 0, { sebep, islem: "toplu güncelleme", org })) touched++;
        const lab = Object.keys(d).map((k) => FIELD_MAP[k]?.l || k);
        if (org !== void 0) lab.push("Organizasyon");
        this.audit.log("Toplu düzenleme", `${touched} / ${ids.length} kayıt güncellendi (${lab.join(", ")})${sebep ? " — " + sebep : ""}`);
      });
      return { touched, total: ids.length };
    }
    // Kayıt bazında farklı değerlerle toplu düzeltme (Veri sağlığı > kalıp düzeltme): items = [{ id, d: { alan: yeniDeğer } }]
    patchMany(items, label = "") {
      this.access?.require("bulk");
      this.access?.require("edit");
      let touched = 0, fields = 0;
      this.d.tx(() => {
        for (const it of items) {
          const n = this._updateFields(it.id, normalizeRecord(it.d), void 0, { sebep: label || null, islem: "kalıp düzeltme" });
          if (n) {
            touched++;
            fields += n;
          }
        }
        this.audit.log("Toplu düzenleme", `Kalıp düzeltme: ${touched} / ${items.length} kayıt, ${fields} alan güncellendi${label ? " — " + label : ""}`);
      });
      return { touched, total: items.length };
    }
    remove(id) {
      this.access?.require("delete");
      const old = this.get(id);
      if (!old) throw new Error("Kayıt bulunamadı");
      this.d.tx(() => {
        const nb = this.d.get("SELECT COUNT(*) c FROM belgeler WHERE personel_id=?", [id]).c;
        if (nb) {
          this.d.run("DELETE FROM belge_surumleri WHERE belge_id IN (SELECT id FROM belgeler WHERE personel_id=?)", [id]);
          this.d.run("DELETE FROM belgeler WHERE personel_id=?", [id]);
        }
        this.audit.change({ personel_id: id, sicil_no: old.sicil_no, adi_soyadi: old.adi_soyadi, islem: "silme", alan: "(kayıt silindi)", eski: JSON.stringify(old) });
        this.d.run("DELETE FROM personeller WHERE id=?", [id]);
        this.audit.log("Personel silme", `${old.sicil_no} ${old.adi_soyadi}${nb ? ` (${nb} belge de silindi)` : ""}`, id);
      });
      this.onRemoved?.(id, old);
    }
    history(id, limit = 300) {
      return this.audit.changes({ personId: id, limit });
    }
    // Var olan sicil/TC eşlemesi (içe aktarma önizlemesi için)
    existingMaps() {
      const bySicil = /* @__PURE__ */ new Map(), byTc = /* @__PURE__ */ new Map();
      for (const r of this.d.all("SELECT id,sicil_no,tc_kimlik_no FROM personeller")) {
        bySicil.set(r.sicil_no, r.id);
        if (r.tc_kimlik_no) byTc.set(r.tc_kimlik_no, r.id);
      }
      return { bySicil, byTc };
    }
    // records: [{status:'yeni'|'guncelle'|'atla'|'hata', id, data(normalize), foto}]
    async importRecords(recs, { onProgress, before } = {}) {
      this.access?.require("import");
      const sum = { yeni: 0, guncelle: 0, atla: 0, hata: 0 };
      this.d.begin();
      try {
        before?.();
        let i = 0, last = performance.now();
        for (const r of recs) {
          i++;
          if (r.status === "yeni") {
            this._insert(r.data, r.foto, "ekleme (içe aktarma)", r.org ?? null);
            sum.yeni++;
          } else if (r.status === "guncelle") {
            this._updateFields(r.id, r.data, r.foto || void 0, { islem: "güncelleme (içe aktarma)", org: r.org ?? void 0 });
            sum.guncelle++;
          } else sum[r.status === "hata" ? "hata" : "atla"]++;
          if (performance.now() - last > 40) {
            onProgress?.(i, recs.length);
            await tick();
            last = performance.now();
          }
        }
        this.audit.log("İçe aktarma", `${sum.yeni} yeni, ${sum.guncelle} güncellenen, ${sum.atla} atlanan, ${sum.hata} hatalı satır`);
        this.d.commit();
      } catch (e) {
        this.d.rollback();
        throw e;
      }
      return sum;
    }
    // ---- Mükerrer kayıt tespiti ve birleştirme
    _dupIgnored() {
      try {
        return new Set(JSON.parse(this.d.get("SELECT deger FROM ayarlar WHERE anahtar='mukerrer_yoksay'")?.deger) || []);
      } catch {
        return /* @__PURE__ */ new Set();
      }
    }
    dupIgnore(key) {
      this.access?.require("edit");
      const s = this._dupIgnored();
      s.add(key);
      this.d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('mukerrer_yoksay',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify([...s])]);
      this.audit.log("Mükerrer", "Kayıt grubu “mükerrer değil” olarak işaretlendi: " + key);
    }
    // Veri sağlığı: "yoksay" işaretleri ("kontrolKimliği:kişiKimliği"), ortak ayar
    healthIgnored() {
      try {
        return new Set(JSON.parse(this.d.get("SELECT deger FROM ayarlar WHERE anahtar='saglik_yoksay'")?.deger) || []);
      } catch {
        return /* @__PURE__ */ new Set();
      }
    }
    healthIgnore(keys, on = true) {
      this.access?.require("edit");
      const s = this.healthIgnored();
      for (const k of keys) on ? s.add(k) : s.delete(k);
      this.d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('saglik_yoksay',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify([...s])]);
      this.audit.log("Veri sağlığı", `${keys.length} kayıt için uyarı ${on ? "yoksayıldı" : "yeniden açıldı"}: ${keys.slice(0, 5).join(", ")}${keys.length > 5 ? "…" : ""}`);
    }
    // Aynı ad soyad, e-posta veya GSM taşıyan kayıt grupları (en az 2 kayıt)
    duplicateGroups() {
      const ign = this._dupIgnored(), by = { "Aynı ad soyad": /* @__PURE__ */ new Map(), "Aynı e-posta": /* @__PURE__ */ new Map(), "Aynı GSM": /* @__PURE__ */ new Map() };
      const add = (m, k, id) => {
        if (k) (m.get(k) || m.set(k, []).get(k)).push(id);
      };
      for (const r of this.d.all(`SELECT id,adi_soyadi,e_mail,gsm_no FROM personeller${this.sayacAyar().ayrilan ? " WHERE NOT " + AYRILDI : ""}`)) {
        add(by["Aynı ad soyad"], trFold(r.adi_soyadi || "").replace(/\s+/g, " ").trim(), r.id);
        add(by["Aynı e-posta"], String(r.e_mail || "").trim().toLowerCase(), r.id);
        const g = String(r.gsm_no || "").replace(/\D/g, "").slice(-10);
        add(by["Aynı GSM"], g.length >= 10 ? g : "", r.id);
      }
      const groups = /* @__PURE__ */ new Map();
      for (const [reason, m] of Object.entries(by)) for (const ids of m.values()) {
        if (ids.length < 2) continue;
        const key = [...ids].sort((a, b) => a - b).join(",");
        const g = groups.get(key) || { key, ids: [...ids].sort((a, b) => a - b), reasons: [] };
        g.reasons.push(reason);
        groups.set(key, g);
      }
      return [...groups.values()].filter((g) => !ign.has(g.key));
    }
    // values: ana kayda yazılacak alan değerleri (hassas alanlar dahil). Diğer kayıtlar silinir (eski hâlleri değişiklik geçmişine JSON olarak yazılır)
    mergeRecords(mainId, otherIds, values, photo) {
      this.access?.require("delete");
      this.access?.require("edit");
      const main = this.get(mainId);
      if (!main) throw new Error("Ana kayıt bulunamadı");
      const others = otherIds.map((i) => this.get(i));
      if (others.some((o) => !o)) throw new Error("Birleştirilecek kayıt bulunamadı");
      const norm2 = normalizeRecord(values);
      this.d.tx(() => {
        const orgFrom = main.org_id == null ? others.find((o) => o.org_id != null)?.org_id : void 0;
        for (const o of others) this.d.run("UPDATE belgeler SET personel_id=? WHERE personel_id=?", [mainId, o.id]);
        for (const o of others) this.remove(o.id);
        this._updateFields(mainId, norm2, photo, { sebep: "Mükerrer kayıt birleştirildi: " + others.map((o) => o.sicil_no).join(", "), islem: "birleştirme", org: orgFrom });
        this.audit.log("Birleştirme", `${main.sicil_no} ${main.adi_soyadi} kaydına ${others.length} kayıt birleştirildi (${others.map((o) => o.sicil_no).join(", ")})`, mainId);
      });
    }
    // TC kimlik numarası dolu ama doğrulama algoritmasına uymayan kayıtların kimlikleri
    _tcBadIds(W3 = null) {
      return this.d.all(`SELECT id, tc_kimlik_no t FROM personeller WHERE tc_kimlik_no IS NOT NULL AND TRIM(tc_kimlik_no)<>''${W3 ? " AND (" + W3.s + ")" : ""}`, W3 ? W3.p : []).filter((r) => !tcChecksumOk(String(r.t).trim())).map((r) => r.id);
    }
    // Personel sayacı ayarı (Ayarlar): ayrılanlar ve seçili organizasyon düğümleri sayıya dahil edilmez
    sayacAyar() {
      try {
        const v = JSON.parse(this.d.get("SELECT deger FROM ayarlar WHERE anahtar='sayac_haric'")?.deger);
        return { ayrilan: true, bagsiz: !!v.bagsiz, org: Array.isArray(v.org) ? v.org.map(Number) : [], analizDahil: !!v.analizDahil };
      } catch {
        return { ayrilan: true, bagsiz: false, org: [], analizDahil: false };
      }
    }
    setSayacAyar(a) {
      this.access?.require("admin");
      this.d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('sayac_haric',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify({ ayrilan: true, bagsiz: !!a.bagsiz, org: (a.org || []).map(Number), analizDahil: !!a.analizDahil })]);
    }
    // Sayaç/analiz dışı bırakma koşulu (Ayarlar > Organizasyon ve sayaç): SQL parçası + parametreler
    // saglik: Veri sağlığı taraması (ayrılanlar taranmaz; şemaya bağlı olmayanlar taranır; sayılmayan birimler "dahil et" tikine bağlıdır)
    _sayacWhere({ analiz = false, saglik = false } = {}) {
      const a = this.sayacAyar(), w = [], p = [];
      const birimDahil = (analiz || saglik) && a.analizDahil;   // "Sayılmayan birimleri Genel analiz ve Veri sağlığına dahil et"
      if (a.ayrilan) w.push("NOT " + AYRILDI);
      // Bilgi bekleyen yeni personel kadrodadır: sayaç ve analizden çıkarılmaz
      if (a.bagsiz && !saglik) w.push("(org_id IS NOT NULL AND org_id IN (SELECT id FROM organizasyon))");
      const ids = this.org && !birimDahil ? [...new Set(a.org.flatMap((id) => this.org.get(id) ? this.org.subtreeIds(id) : []))] : [];
      if (ids.length) {
        if (analiz) w.push(`(org_id IS NULL OR org_id NOT IN (${ids.map((x) => Math.trunc(+x) || 0).join(",")}))`);
        else {
          w.push(`(org_id IS NULL OR org_id NOT IN (${ids.map(() => "?").join(",")}))`);
          p.push(...ids);
        }
      }
      return { s: w.length ? w.join(" AND ") : "1", p, ayrilan: a.ayrilan, bagsiz: a.bagsiz, ids };
    }
    // Analiz kapsamı özeti (Ayarlar > Organizasyon ve sayaç tanısı): aktif kişi sayısı ve kapsamda kalanlar
    analizKapsamOzet() {
      const W3 = this._sayacWhere({ analiz: true }), n = (w) => this.d.get(`SELECT COUNT(*) n FROM personeller WHERE NOT ${AYRILDI}${w}`)?.n ?? 0;
      const a = this.sayacAyar();
      return {
        aktif: n(""),
        kapsamda: n(` AND (${W3.s})`),
        bagsizDisarda: n(" AND (org_id IS NULL OR org_id NOT IN (SELECT id FROM organizasyon))"),
        dislananBirimKisi: W3.ids.length ? n(` AND org_id IN (${W3.ids.map((x) => Math.trunc(+x) || 0).join(",")})`) : 0,
        bagsizAyar: a.bagsiz, dislananBirim: a.org.length
      };
    }
    sayacCount() {
      const W3 = this._sayacWhere();
      return this.d.get(`SELECT COUNT(*) c FROM personeller WHERE ${W3.s}`, W3.p).c;
    }
    // Seçilen ayın doğum günleri ve işe giriş yıldönümleri (aktif personel, analiz kapsamı)
    monthEvents(year, month) {
      const W3 = this._sayacWhere({ analiz: true }), mm = String(month).padStart(2, "0");
      const rows = (k) => this.d.all(`SELECT id,sicil_no,adi_soyadi,bolum,${k} d FROM personeller WHERE NOT ${AYRILDI} AND (${W3.s}) AND ${k} IS NOT NULL AND substr(${k},6,2)=? ORDER BY substr(${k},9,2), adi_soyadi`, [...W3.p, mm]);
      const day = (r) => +String(r.d).slice(8, 10);
      return {
        dogum: rows("dogum_tarihi").map((r) => ({ ...r, gun: day(r), yas: year - +String(r.d).slice(0, 4) })),
        yildonumu: rows("ise_baslama_tarihi").map((r) => ({ ...r, gun: day(r), yil: year - +String(r.d).slice(0, 4) })).filter((r) => r.yil > 0)
      };
    }
    // Vesikalık kontrolü boş çıktığında nedenini göstermek için sayımlar
    vesikalikTani() {
      const n = (q) => this.d.get(q)?.n ?? 0;
      return {
        belge: n("SELECT COUNT(*) n FROM belgeler WHERE TRFOLD(tur) LIKE '%vesikal%' OR TRFOLD(baslik) LIKE '%vesikal%' OR TRFOLD(dosya_adi) LIKE '%vesikal%'"),
        mimeler: this.d.all("SELECT IFNULL(mime,'(boş)') m, COUNT(*) c FROM belgeler WHERE TRFOLD(tur) LIKE '%vesikal%' GROUP BY mime").map((x) => `${x.m}: ${x.c}`).join(", "),
        fotosuz: n(`SELECT COUNT(*) n FROM personeller WHERE (foto IS NULL OR LENGTH(foto)=0) AND id IN (SELECT personel_id FROM belgeler WHERE TRFOLD(tur) LIKE '%vesikal%' OR TRFOLD(baslik) LIKE '%vesikal%' OR TRFOLD(dosya_adi) LIKE '%vesikal%')`),
        belgeToplam: n("SELECT COUNT(*) n FROM belgeler"),
        ...(() => {
          const W3 = this._sayacWhere({ analiz: true });
          const V = "(TRFOLD(tur) LIKE '%vesikal%' OR TRFOLD(baslik) LIKE '%vesikal%' OR TRFOLD(dosya_adi) LIKE '%vesikal%')";
          const aktifFotosuz = `NOT ${AYRILDI} AND (foto IS NULL OR LENGTH(foto)=0)`;
          const c = (extra) => this.d.get(`SELECT COUNT(*) n FROM personeller WHERE ${aktifFotosuz}${extra}`, W3.p)?.n ?? 0;
          const ornek = this.d.all(`SELECT p.id, p.org_id, b.mime, b.dosya_adi FROM personeller p JOIN belgeler b ON b.personel_id=p.id WHERE NOT ${AYRILDI.replaceAll("ayrilis_tarihi", "p.ayrilis_tarihi")} AND (p.foto IS NULL OR LENGTH(p.foto)=0) AND ${V.replaceAll("tur)", "b.tur)").replaceAll("baslik)", "b.baslik)").replaceAll("dosya_adi)", "b.dosya_adi)")} LIMIT 2`);
          return {
            aktifFotosuz: c(""),
            aktifFotosuzKapsam: c(` AND (${W3.s})`),
            aktifFotosuzVesik: c(` AND id IN (SELECT personel_id FROM belgeler WHERE ${V})`),
            aktifFotosuzVesikKapsam: c(` AND (${W3.s}) AND id IN (SELECT personel_id FROM belgeler WHERE ${V})`),
            w3: W3.s.slice(0, 300),
            organizasyonSatir: this.d.get("SELECT COUNT(*) n FROM organizasyon")?.n ?? -1,
            ornekOrgVar: ornek.map((o) => this.d.get("SELECT COUNT(*) n FROM organizasyon WHERE id=?", [o.org_id])?.n ?? -1).join(","),
            ornek: ornek.map((o) => `#${o.id} org=${o.org_id} ${o.mime} ${o.dosya_adi}`).join(" ; ")
          };
        })()
      };
    }
    // Profil fotoğrafı olmayan aktif kişiler için görsel "Vesikalık" belgesi (tür, başlık veya dosya adında "vesikalık"; jpg/png/webp): [{pid, bid}] (en yeni belge)
    vesikalikAdaylari() {
      // Sayaç/analiz kapsamı uygulanmaz (Veri sağlığı "fotoğrafı yok" ile aynı: tüm aktif kişiler)
      return this.d.all(`SELECT pid, bid FROM (SELECT id pid, (SELECT MAX(b.id) FROM belgeler b WHERE b.personel_id=personeller.id AND (TRFOLD(b.tur) LIKE '%vesikal%' OR TRFOLD(b.baslik) LIKE '%vesikal%' OR TRFOLD(b.dosya_adi) LIKE '%vesikal%') AND (LOWER(IFNULL(b.mime,'')) LIKE 'image/%' OR TRFOLD(b.dosya_adi) GLOB '*.jpg' OR TRFOLD(b.dosya_adi) GLOB '*.jpeg' OR TRFOLD(b.dosya_adi) GLOB '*.png' OR TRFOLD(b.dosya_adi) GLOB '*.webp')) bid FROM personeller WHERE NOT ${AYRILDI} AND (foto IS NULL OR LENGTH(foto)=0)) WHERE bid IS NOT NULL`);
    }
    analytics() {
      const g = (sql, p = []) => this.d.get(sql, p).c;
      const aktif = "NOT " + AYRILDI;
      const W3 = this._sayacWhere({ analiz: true }), inc = `(${W3.s})`;
      const cnt = (name) => {
        const [s, p] = this._frag(name);
        return g(`SELECT COUNT(*) c FROM personeller WHERE ${aktif} AND (${s}) AND ${inc}`, [...p, ...W3.p]);
      };
      const grp = (col) => {
        const [sc, sp] = this.scopeSql(col);
        return this.d.all(`SELECT COALESCE(NULLIF(TRIM(${col}),''),'${NONE_BOLUM}') k, COUNT(*) n FROM personeller WHERE ${aktif} AND ${inc}${sc} GROUP BY k ORDER BY n DESC, k`, [...W3.p, ...sp]);
      };
      const [, yp] = this._frag("msbYakin");
      const today = todayIso(), sNo = this.scopeSql("msb_no"), sSt = this.scopeSql("msb_st");
      return {
        toplam: g(`SELECT COUNT(*) c FROM personeller WHERE ${aktif}`),
        aktif: g(`SELECT COUNT(*) c FROM personeller WHERE ${aktif} AND ${inc}`, W3.p),
        ayrilan: g(`SELECT COUNT(*) c FROM personeller WHERE ${AYRILDI} AND ${inc}`, W3.p),
        haric: { ayrilan: W3.ayrilan, bagsiz: W3.bagsiz, org: W3.ids.length > 0 },
        mukerrer: this.duplicateGroups().length,
        kalite: {
          tcyok: g(`SELECT COUNT(*) c FROM personeller WHERE ${aktif} AND (tc_kimlik_no IS NULL OR TRIM(tc_kimlik_no)='') AND ${inc}`, W3.p),
          tcgecersiz: this._tcBadIds(W3).length,
          vesikalik: this.vesikalikAdaylari().length,
          fotoyok: g(`SELECT COUNT(*) c FROM personeller WHERE ${aktif} AND foto IS NULL AND ${inc}`, W3.p),
          nedenyok: g(`SELECT COUNT(*) c FROM personeller WHERE ${AYRILDI} AND (ayrilis_nedeni IS NULL OR TRIM(ayrilis_nedeni)='') AND ${inc}`, W3.p),
          bagsiz: this.org && this.org.size > 0 && !W3.bagsiz ? this.org.unassignedAktif() : 0
        },
        msbDolan: cnt("msbDolan"),
        msbYakin: cnt("msbYakin"),
        msbEksik: cnt("msbEksik"),
        msbNoYok: cnt("msbNoYok"),
        klerans: cnt("klerans"),
        vize: cnt("vize"),
        byBolum: grp("bolum"),
        byMasraf: grp("masraf_yeri"),
        takip: Object.entries(TAKIP).filter(([k]) => FIELD_MAP[k]?.t === "date").map(([k, gun]) => ({
          k,
          l: FIELD_MAP[k].l,
          gun,
          dolan: g(`SELECT COUNT(*) c FROM personeller WHERE ${aktif} AND ${inc} AND ${k} IS NOT NULL AND TRIM(${k})<>'' AND ${k} < ?`, [...W3.p, today]),
          yakin: g(`SELECT COUNT(*) c FROM personeller WHERE ${aktif} AND ${inc} AND ${k} IS NOT NULL AND TRIM(${k})<>'' AND ${k} >= ? AND ${k} <= ?`, [...W3.p, today, addDays(today, gun)])
        })),
        byEk: FIELDS.filter((f) => f.custom && f.t === "select" && !f.s).map((f) => ({ k: f.k, l: f.l, rows: grp(f.k) })),
        // liste türündeki etkin özel alanlar için dağılım
        // MSB takip listesi: numarası yok, tarihi yok, süresi dolmuş veya 90 gün içinde dolacak (aktif personel)
        yaklasan: this.d.all(`SELECT id,sicil_no,adi_soyadi,bolum,msb_no,msb_st FROM personeller WHERE ${aktif} AND ${inc} AND ((msb_no IS NULL OR TRIM(msb_no)=''${sNo[0]}) OR (msb_st IS NULL OR TRIM(msb_st)=''${sSt[0]}) OR msb_st<=?) ORDER BY CASE WHEN msb_st IS NULL OR TRIM(msb_st)='' THEN 1 ELSE 0 END, msb_st ASC, sicil_no LIMIT 200`, [...W3.p, ...sNo[1], ...sSt[1], yp[1]]),
        today
      };
    }
  };

