  // src/js/services/exportImport.js
  var X = () => {
    if (!globalThis.XLSX) throw new Error("Excel kütüphanesi yüklenemedi");
    return globalThis.XLSX;
  };
  var ExportService = class {
    constructor({ repo, database, audit, store, org }) {
      Object.assign(this, { repo, database, audit, store, org });
    }
    // Sütun listesi: sabit alanlar + (şema varsa) organizasyon yolu/seviyeleri
    cols({ fields = "gorunen", sensitive = false, orgCols = false } = {}) {
      const oc = this.org && this.org.size > 0 ? orgColumns(this.org) : [], all = [...COLUMNS, ...oc];
      if (sensitive && this.access && !this.access.can("exportSensitive")) sensitive = false;
      let list = fields === "hepsi" ? all : all.filter((c) => this.store.get("cols").includes(c.k));
      if (orgCols) {
        for (const c of oc) if (!list.some((x) => x.k === c.k)) list.push(c);
      }
      return sensitive ? list : list.filter((c) => !c.s);
    }
    cellText(c, row) {
      if (c.k === "durum") return row.durum === "ayrilan" ? "Ayrıldı" : "Aktif";
      if (c.t === "orgpath") return row.org_id != null && this.org.get(row.org_id) ? this.org.pathText(row.org_id) : row.bolum || "";
      if (c.t === "orglevel") return row.org_id != null && this.org.get(row.org_id) ? this.org.pathNames(row.org_id)[c.i] || "" : "";
      const v = row[c.k];
      if (v == null) return "";
      return c.t === "date" ? fmtDate(v) : c.k === "gsm_no" ? fmtPhone(v) : String(v);
    }
    // Kapsam seçimine uyan kayıtlar (Dışa aktar penceresi ve telefon rehberi ortak kullanır)
    rowsFor(opts) {
      const { scope = "filtreli" } = opts;
      const filters = scope === "tum" ? {} : scope === "birim" ? { org: opts.org, durum: opts.onlyActive ? "aktif" : "hepsi" } : scope === "grup" ? { durum: "grp:" + opts.grp } : { ...this.store.get("filters"), q: this.store.get("query") };
      return this.repo.listAll(filters, this.store.get("sort"));
    }
    // opts: {format:'xlsx'|'csv'|'json'|'sqlite', scope:'filtreli'|'tum', fields, sensitive}
    run(opts) {
      if (this.access && !this.access.can("export")) throw new Error("Bu kopyada dışa aktarma kapalıdır");
      const { format, scope = "filtreli", sensitive = false } = opts;
      if (format === "sqlite") {
        this.access?.require("exportSensitive");
        const bytes = this.database.export();
        download(new Blob([bytes], { type: "application/x-sqlite3" }), `ozluk_${fileStamp()}.sqlite`);
        this.audit.log("Dışa aktarma", `SQLite dosyası indirildi (${this.database.count()} kayıt, tüm alanlar ve fotoğraflar dahil)`);
        return { n: this.database.count() };
      }
      const rows = this.rowsFor(opts);
      const cols = this.cols(opts);
      let blob, ext;
      if (format === "xlsx") {
        blob = this.xlsxBlob(rows, cols);
        ext = "xlsx";
      } else if (format === "csv") {
        blob = new Blob(["\uFEFF" + this.csvText(rows, cols)], { type: "text/csv;charset=utf-8" });
        ext = "csv";
      } else {
        blob = new Blob([JSON.stringify(rows.map((r) => Object.fromEntries(cols.filter((c) => c.k !== "durum").map((c) => [c.k, c.t === "orgpath" || c.t === "orglevel" ? this.cellText(c, r) : r[c.k] ?? null]))), null, 2)], { type: "application/json" });
        ext = "json";
      }
      download(blob, `personel_ozluk_${fileStamp()}.${ext}`);
      this.audit.log("Dışa aktarma", `${ext.toUpperCase()}: ${rows.length} kayıt, ${cols.length} alan${scope === "birim" ? ", kapsam: " + this.org.pathText(opts.org) + " ve altı" : ""}${sensitive ? ", HASSAS ALANLAR DAHİL" : ""}`);
      return { n: rows.length };
    }
    csvText(rows, cols) {
      const q = (s) => {
        s = String(s ?? "");
        if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+([.,]\d+)?$/.test(s)) s = "'" + s;
        return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      };
      return [cols.map((c) => q(c.l)).join(";"), ...rows.map((r) => cols.map((c) => q(this.cellText(c, r))).join(";"))].join("\r\n");
    }
    xlsxBlob(rows, cols) {
      const XL = X();
      const thin = { style: "thin", color: { rgb: "C3D3E4" } };
      const border = { top: thin, bottom: thin, left: thin, right: thin };
      const aoa = [cols.map((c) => c.l), ...rows.map((r) => cols.map((c) => this.cellText(c, r)))];
      const ws = XL.utils.aoa_to_sheet(aoa);
      aoa.forEach((row, ri) => row.forEach((_, ci) => {
        const a = XL.utils.encode_cell({ r: ri, c: ci });
        if (!ws[a]) ws[a] = { t: "s", v: "" };
        ws[a].t = "s";
        ws[a].s = ri === 0 ? { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "17304D" } }, border, alignment: { vertical: "center", wrapText: true } } : { fill: { fgColor: { rgb: ri % 2 ? "FFFFFF" : "EAF2FB" } }, border, alignment: { vertical: "top", wrapText: true } };
      }));
      ws["!cols"] = cols.map((c, i) => ({ wch: Math.min(42, Math.max(c.l.length + 3, ...aoa.slice(1, 200).map((r) => String(r[i]).length + 2))) }));
      ws["!rows"] = [{ hpt: 24 }];
      ws["!autofilter"] = { ref: XL.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, aoa.length - 1), c: cols.length - 1 } }) };
      const wb = XL.utils.book_new();
      XL.utils.book_append_sheet(wb, ws, "Personel");
      return new Blob([XL.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    }
    // İçe aktarma için örnek şablon (açıklama + örnek veri sayfaları)
    templateBlob() {
      const XL = X();
      const cols = FIELDS.filter((f) => f.k !== "foto");
      const help = [["Sütun", "Açıklama", "Zorunlu"]];
      cols.forEach((f) => help.push([f.l, f.t === "date" ? "Tarih: gg.aa.yyyy (ör. 04.11.2025)" : f.t === "int" || f.t === "num" ? "Sayı" : f.o ? "Şunlardan biri: " + f.o.join(", ") : "Metin", f.req ? "Evet" : ""]));
      help.push([], ["Kurallar"], ["Sicil no benzersiz olmalı; var olan sicil güncellenir veya atlanır (sihirbazda seçilir)."], ["TC kimlik no boşsa kayıt yine eklenir; doluysa tekrar edemez."], ["Başlık satırını değiştirebilirsiniz; sihirbaz sütunları tahmin eder ve elle düzeltmenize izin verir."], ["Fotoğraflar Excel ile değil, kart ekranından veya SQLite kaynağından aktarılır."]);
      const sample = [
        cols.map((f) => f.l),
        cols.map((f) => ({ sicil_no: "1001", adi_soyadi: "Örnek Personel", bolum: "Örnek Bölüm", unvan: "Mühendis", tc_kimlik_no: "10000000078", dogum_tarihi: "15.03.1988", cocuk_sayisi: 1, ise_baslama_tarihi: "01.09.2015", masraf_yeri: "MY-100", e_mail: "ornek@firma.com" })[f.k] ?? ""),
        cols.map((f) => ({ sicil_no: "1002", adi_soyadi: "Diğer Örnek", bolum: "Örnek Bölüm", unvan: "Uzman", ise_baslama_tarihi: "12.01.2019", ayrilis_tarihi: "30.06.2024", ayrilis_nedeni: "İstifa" })[f.k] ?? "")
      ];
      const wb = XL.utils.book_new();
      const w1 = XL.utils.aoa_to_sheet(help);
      w1["!cols"] = [{ wch: 28 }, { wch: 60 }, { wch: 10 }];
      const w2 = XL.utils.aoa_to_sheet(sample);
      w2["!cols"] = cols.map((f) => ({ wch: Math.max(12, f.l.length + 2) }));
      XL.utils.book_append_sheet(wb, w1, "Nasıl doldurulur");
      XL.utils.book_append_sheet(wb, w2, "Personel");
      return new Blob([XL.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/octet-stream" });
    }
  };
  var emptyCell = (v) => v == null || typeof v === "string" && v.trim() === "";
  var norm = (s) => trFold(s).replace(/[^a-z0-9]+/g, " ").trim();
  var MAGIC2 = [[255, 216, 255], [137, 80, 78, 71], [71, 73, 70, 56], [66, 77], [82, 73, 70, 70], [73, 73, 42, 0], [77, 77, 0, 42]];
  var isImageBytes = (v) => v instanceof Uint8Array && v.length > 8 && MAGIC2.some((m) => m.every((b, i) => v[i] === b));
  var B64 = /^(?:data:[a-z]+\/[a-z0-9.+-]+;base64,)?[A-Za-z0-9+/=\r\n\s_-]{120,}$/;
  var HEX = /^(?:0x|x')?[0-9a-fA-F\s]{120,}'?$/;
  var hexToBytes = (h) => {
    h = h.replace(/^(0x|x')|'$|\s/g, "");
    const u = new Uint8Array(h.length >> 1);
    for (let i = 0; i < u.length; i++) u[i] = parseInt(h.substr(i * 2, 2), 16);
    return u;
  };
  function toImageBytes(v, strict = false) {
    if (v instanceof Uint8Array) return v.length && (!strict || isImageBytes(v)) ? v : null;
    if (typeof v !== "string") return null;
    const t = v.trim();
    if (t.length < 120) return null;
    let b = null;
    try {
      if (HEX.test(t) && t.replace(/^(0x|x')|'$|\s/g, "").length % 2 === 0) b = hexToBytes(t);
      else if (B64.test(t)) b = b64ToBytes(t.replace(/^data:[^,]+,/, "").replace(/\s/g, "").replace(/-/g, "+").replace(/_/g, "/"));
    } catch {
      b = null;
    }
    return b && b.length && (!strict || isImageBytes(b)) ? b : null;
  }
  var normKey = (v) => {
    if (v instanceof Uint8Array || v == null) return "";
    let s = String(v).replace(/\u00a0/g, " ").trim();
    if (!s) return "";
    if (/^\d+(\.0+)?$/.test(s)) s = s.replace(/\.0+$/, "").replace(/^0+(?=\d)/, "");
    return trFold(s).replace(/\s+/g, " ");
  };
  function censusColumn(rows, headerIdx, col) {
    const c = { total: 0, ok: 0, blob: 0, text: 0, empty: 0, other: 0, sample: "" };
    for (let r = headerIdx + 1; r < rows.length; r++) {
      const v = rows[r][col];
      c.total++;
      if (emptyCell(v) || v instanceof Uint8Array && !v.length) {
        c.empty++;
        continue;
      }
      const b = toImageBytes(v);
      if (b) {
        c.ok++;
        v instanceof Uint8Array ? c.blob++ : c.text++;
      } else {
        c.other++;
        if (!c.sample) c.sample = typeof v === "string" ? `“${v.slice(0, 40)}” (${v.length} karakter)` : `${typeof v} ${String(v).slice(0, 20)}`;
      }
    }
    return c;
  }
  function detectImageColumn(rows, headerIdx = 0) {
    const w = Math.max(0, ...rows.slice(0, headerIdx + 41).map((r) => r.length));
    let best = null;
    for (let c = 0; c < w; c++) {
      let n = 0;
      for (let r = headerIdx + 1; r < Math.min(rows.length, headerIdx + 41); r++) if (toImageBytes(rows[r][c], true)) n++;
      if (n && (!best || n > best.count)) best = { col: c, count: n };
    }
    return best;
  }
  async function shrinkPhotos(recs, max = 400, onProgress) {
    const cache = /* @__PURE__ */ new Map();
    const todo = recs.filter((r) => r.foto && r.status !== "hata" && r.status !== "atla");
    let i = 0;
    for (const r of todo) {
      i++;
      if (cache.has(r.foto)) {
        r.foto = cache.get(r.foto);
        continue;
      }
      try {
        const bmp = await createImageBitmap(new Blob([r.foto]));
        const sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
        const cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(bmp.width * sc));
        cv.height = Math.max(1, Math.round(bmp.height * sc));
        const cx = cv.getContext("2d");
        cx.fillStyle = "#fff";
        cx.fillRect(0, 0, cv.width, cv.height);
        cx.drawImage(bmp, 0, 0, cv.width, cv.height);
        bmp.close();
        const blob = await new Promise((res) => cv.toBlob(res, "image/jpeg", 0.85));
        const out = new Uint8Array(await blob.arrayBuffer());
        cache.set(r.foto, out);
        r.foto = out;
      } catch {
      }
      if (i % 5 === 0) {
        onProgress?.(i, todo.length);
        await tick();
      }
    }
  }
  async function readImportFile(file, database) {
    const buf = new Uint8Array(await file.arrayBuffer());
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    const isSqlite = ["db", "sqlite", "sqlite3", "db3"].includes(ext) || new TextDecoder().decode(buf.slice(0, 15)) === "SQLite format 3";
    if (isSqlite) {
      const t = database.openTemp(buf);
      try {
        const tables = database.all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name", [], t).map((r) => r.name);
        const sheets2 = tables.map((name) => {
          const r = t.exec(`SELECT * FROM "${name.replace(/"/g, '""')}"`)[0];
          return { name, rows: r ? [r.columns, ...r.values] : [] };
        });
        return { kind: "sqlite", name: file.name, sheets: sheets2 };
      } finally {
        t.close();
      }
    }
    const XL = X();
    let wb;
    if (["csv", "tsv", "txt"].includes(ext)) {
      let text2;
      try {
        text2 = new TextDecoder("utf-8", { fatal: true }).decode(buf);
      } catch {
        text2 = new TextDecoder("windows-1254").decode(buf);
      }
      wb = XL.read(text2, { type: "string", cellDates: true, FS: text2.split("\n")[0].split(";").length > text2.split("\n")[0].split(",").length ? ";" : void 0 });
    } else wb = XL.read(buf, { type: "array", cellDates: true });
    let images = /* @__PURE__ */ new Map();
    if (["xlsx", "xlsm"].includes(ext)) {
      try {
        images = await extractXlsxImages(buf);
      } catch (e) {
        console.warn("[xlsx resimleri]", e);
      }
    }
    const sheets = wb.SheetNames.map((name) => {
      const ws = wb.Sheets[name];
      const r0 = ws["!ref"] ? XL.utils.decode_range(ws["!ref"]).s.r : 0;
      const all = XL.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", blankrows: true });
      const pics = images.get(name);
      const keep = [], idx = [];
      all.forEach((r, i) => {
        if (r.some((v) => !emptyCell(v))) {
          keep.push(r);
          idx.push(r0 + i);
        }
      });
      const sh = { name, rows: keep, imageCol: null, imageCount: 0 };
      if (pics && keep.length) {
        const w = Math.max(...keep.map((r) => r.length));
        let n = 0;
        keep.forEach((r, i) => {
          while (r.length < w) r.push("");
          const b = pics.get(idx[i]);
          r[w] = b || "";
          if (b) n++;
        });
        if (n) {
          sh.imageCol = w;
          sh.imageCount = n;
        } else keep.forEach((r) => r.pop());
      }
      return sh;
    });
    return { kind: "sheet", name: file.name, sheets };
  }
  function guessHeaderRow(rows) {
    for (let i = 0; i < Math.min(rows.length, 10); i++) {
      const r = rows[i];
      const filled = r.filter((v) => !emptyCell(v));
      if (filled.length >= 3 && filled.filter((v) => typeof v === "string").length >= filled.length * 0.7) return i;
    }
    return 0;
  }
  function guessMapping(headers, allowFoto = false) {
    const H2 = headers.map(norm);
    const pairs = [];
    for (const f of FIELDS) {
      if (f.k === "foto" && !allowFoto) continue;
      const syns = [.../* @__PURE__ */ new Set([norm(f.l), norm(f.k.replace(/_/g, " ")), ...SYNONYMS[f.k] || []])];
      H2.forEach((h, ci) => {
        if (!h) return;
        let best = 0;
        const ht = h.split(" ");
        for (const s of syns) {
          const st = s.split(" ");
          if (s === h) best = Math.max(best, 100);
          else if (s.replace(/ /g, "") === h.replace(/ /g, "")) best = Math.max(best, 95);
          else if (st.every((t) => ht.includes(t))) best = Math.max(best, 60 + st.length);
          else if (ht.every((t) => st.includes(t))) best = Math.max(best, 50 + ht.length);
        }
        if (best >= 50) pairs.push({ k: f.k, ci, best });
      });
    }
    pairs.sort((a, b) => b.best - a.best);
    const map = {}, used = /* @__PURE__ */ new Set();
    for (const p of pairs) if (!(p.k in map) && !used.has(p.ci)) {
      map[p.k] = p.ci;
      used.add(p.ci);
    }
    return map;
  }
  function buildRecords(rows, headerIdx, mapping, existing, mode = "guncelle", photoLookup = null, dupMode = "hata", orgResolver = null) {
    const out = [], seenSicil = /* @__PURE__ */ new Map(), seenTc = /* @__PURE__ */ new Map(), keep = /* @__PURE__ */ new Map();
    if (dupMode !== "hata" && "sicil_no" in mapping) {
      for (let r = headerIdx + 1; r < rows.length; r++) {
        const k = normKey(rows[r][mapping.sicil_no]);
        if (!k) continue;
        if (dupMode === "son" || !keep.has(k)) keep.set(k, r);
      }
    }
    for (let r = headerIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      if (row.every(emptyCell)) continue;
      const raw = {}, warnings = [];
      let foto = null, fotoNote = "Yok: fotoğraf sütunu seçilmedi";
      for (const f of FIELDS) {
        if (!(f.k in mapping)) continue;
        const v = row[mapping[f.k]];
        if (f.k === "foto") {
          foto = toImageBytes(v);
          fotoNote = foto ? "Var" : emptyCell(v) || v instanceof Uint8Array && !v.length ? "Yok: hücre boş" : "Yok: resim olarak okunamadı";
          continue;
        }
        if (f.t === "date" && !emptyCell(v) && !toIso(v)) warnings.push(`${f.l}: geçersiz tarih "${v}" (boş bırakıldı)`);
        if (f.t === "date") raw[f.k] = toIso(v);
        else raw[f.k] = v instanceof Date ? toIso(v) : emptyCell(v) ? "" : String(v);
      }
      if (!foto && photoLookup) {
        foto = photoLookup(row);
        fotoNote = foto ? "Var (ayrı tablodan)" : fotoNote === "Yok: fotoğraf sütunu seçilmedi" ? "Yok: fotoğraf tablosunda eşleşme yok" : fotoNote + ", ayrı tabloda da eşleşme yok";
      }
      let data = normalizeRecord(raw);
      const rec = { rowNo: r + 1, sicil: data.sicil_no || "", ad: data.adi_soyadi || "", status: "yeni", msg: "", warnings, data, foto, fotoNote, id: null };
      if (orgResolver) {
        const res = orgResolver(row);
        if (res?.status === "eslesti") {
          rec.org = res.id;
          rec.orgNote = "Şemaya bağlanacak: " + res.path;
        } else if (res?.status === "belirsiz") rec.orgNote = `Şemada ${res.count} düğümde aynı ad var, bağlanmayacak`;
        if (res?.names && !("bolum" in mapping)) data.bolum = res.names.join(" › ");
        if (res?.status === "belirsiz" || res?.status === "eslesti") {
        } else if (res && res.status !== "bos") {
          rec.orgNote = res.add ? "Şemaya eklenecek: " + res.names.join(" › ") : "Şemada yok, bağlanmayacak";
          if (res.add) rec.orgPath = res.names;
        }
      }
      const sk = normKey(row[mapping.sicil_no]);
      if (dupMode !== "hata" && sk && keep.get(sk) !== r) {
        rec.status = "atla";
        rec.msg = dupMode === "son" ? "Dosyada aynı sicilin daha alttaki satırı geçerli" : "Dosyada tekrar, ilk satır geçerli";
        out.push(rec);
        continue;
      }
      const exId = data.sicil_no ? existing.bySicil.get(data.sicil_no) : void 0;
      if (!data.sicil_no) {
        rec.status = "hata";
        rec.msg = "Sicil no boş";
      } else if (exId == null && !data.adi_soyadi) {
        rec.status = "hata";
        rec.msg = "Yeni kayıt için adı soyadı boş";
      } else if (seenSicil.has(data.sicil_no)) {
        rec.status = "hata";
        rec.msg = `Dosyada tekrar (satır ${seenSicil.get(data.sicil_no)})`;
      } else {
        const tc = data.tc_kimlik_no;
        const owner = tc ? existing.byTc.get(tc) : void 0;
        if (tc && (owner != null && owner !== exId || seenTc.has(tc) && seenTc.get(tc) !== data.sicil_no)) {
          rec.status = "hata";
          rec.msg = "TC kimlik no başka bir kayıtta var";
        } else {
          if (tc && !tcChecksumOk(tc)) warnings.push("TC kimlik no doğrulama algoritmasına uymuyor");
          rec.id = exId ?? null;
          if (exId != null) {
            rec.status = mode === "atla" ? "atla" : "guncelle";
            if (rec.status === "atla") rec.msg = "Sicil zaten kayıtlı (“Atla” seçili)";
            if (rec.status === "guncelle") {
              data = Object.fromEntries(Object.entries(data).filter(([k, v]) => v != null && v !== "" && !(FIELD_MAP[k].t === "int" && !(k in raw && !emptyCell(raw[k])))));
              rec.data = data;
            }
          }
          seenSicil.set(data.sicil_no ?? rec.sicil, r + 1);
          if (tc) seenTc.set(tc, rec.sicil);
        }
      }
      if (rec.status !== "hata" && !seenSicil.has(rec.sicil)) seenSicil.set(rec.sicil, r + 1);
      if (rec.org != null && rec.status !== "hata" && rec.status !== "atla") rec.data.bolum = orgResolver(row).path;
      out.push(rec);
    }
    return out;
  }
  function countDuplicateSicil(rows, headerIdx, col) {
    const seen = /* @__PURE__ */ new Set();
    let dup = 0;
    for (let r = headerIdx + 1; r < rows.length; r++) {
      const k = normKey(rows[r][col]);
      if (!k) continue;
      seen.has(k) ? dup++ : seen.add(k);
    }
    return dup;
  }
  function bestSheet(src) {
    let best = 0, score = -1;
    src.sheets.forEach((sh, i) => {
      if (!sh.rows.length) return;
      const m = guessMapping(sh.rows[guessHeaderRow(sh.rows)] || [], false);
      const sc = Object.keys(m).length + ("sicil_no" in m && "adi_soyadi" in m ? 100 : 0) + Math.min(sh.rows.length, 1e6) / 1e7;
      if (sc > score) {
        score = sc;
        best = i;
      }
    });
    return best;
  }
  function findPhotoTable(src, mainIdx) {
    const main = src.sheets[mainIdx];
    const mrows = main.rows.slice(1);
    if (!mrows.length) return null;
    const mw = main.rows[0].length, sets = [];
    for (let c = 0; c < mw; c++) {
      const st = /* @__PURE__ */ new Set();
      for (const r of mrows) {
        const k = normKey(r[c]);
        if (k) st.add(k);
      }
      sets.push(st);
    }
    const hdr2 = main.rows[0].map((h) => norm(h));
    let best = null;
    src.sheets.forEach((sh, i) => {
      if (i === mainIdx || sh.rows.length < 2) return;
      const img = detectImageColumn(sh.rows, 0);
      if (!img) return;
      for (let kc = 0; kc < sh.rows[0].length; kc++) {
        if (kc === img.col) continue;
        for (let mc = 0; mc < mw; mc++) {
          let n = 0;
          for (let r = 1; r < sh.rows.length; r++) {
            const k = normKey(sh.rows[r][kc]);
            if (k && sets[mc].has(k)) n++;
          }
          if (n < Math.max(1, mrows.length * 0.2)) continue;
          const score = n + (/sicil/.test(hdr2[mc]) ? 0.5 : 0);
          if (!best || score > best.score) best = { sheetIdx: i, mainCol: mc, keyCol: kc, imgCol: img.col, score };
        }
      }
    });
    return best ? { ...best, ...photoStats(src, mainIdx, best) } : null;
  }
  function buildPhotoMap(src, pt) {
    const sh = src.sheets[pt.sheetIdx];
    const m = /* @__PURE__ */ new Map();
    for (let r = 1; r < sh.rows.length; r++) {
      const b = toImageBytes(sh.rows[r][pt.imgCol]);
      const k = normKey(sh.rows[r][pt.keyCol]);
      if (b && k && !m.has(k)) m.set(k, b);
    }
    return m;
  }
  function photoStats(src, mainIdx, pt) {
    const map = buildPhotoMap(src, pt), main = src.sheets[mainIdx];
    let matched = 0, total = 0;
    for (let r = 1; r < main.rows.length; r++) {
      if (main.rows[r].every(emptyCell)) continue;
      total++;
      if (map.has(normKey(main.rows[r][pt.mainCol]))) matched++;
    }
    return { matched, total, photoRows: map.size };
  }

