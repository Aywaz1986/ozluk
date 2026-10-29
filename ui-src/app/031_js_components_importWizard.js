  // src/js/components/importWizard.js
  var cellTxt = (v) => v instanceof Uint8Array ? `[görsel ${Math.round(v.length / 1024)} KB]` : v instanceof Date ? fmtDate(v.toISOString()) : String(v ?? "");
  var STEPS = ["Dosya", "Sayfa ve başlık", "Sütun eşleştirme", "Önizleme"];
  var MB2 = 1048576;
  var ImportWizard = class {
    constructor(ctx) {
      this.c = ctx;
    }
    open(file = null) {
      if (this.modal && this.modal.el.isConnected) {
        if (file && !this.busy) {
          this.step = 1;
          this.loadFile(file);
        }
        return;
      }
      Object.assign(this, { step: 1, src: null, sheetIdx: 0, headerRow: 0, mapping: {}, mode: "guncelle", recs: [], busy: false, shrink: false, photoTbl: null, usePhotoTbl: false, errorMsg: "", dupMode: "hata", orgAdd: false, tplCur: "", tplNote: "", nc: {} });
      this.modal = openModal({ title: "Personel verisi içe aktar", width: 1100, cls: "modal-wiz", content: '<div class="wiz"></div>', onRequestClose: () => this.busy ? null : this.modal.close() });
      this.root = this.modal.body.querySelector(".wiz");
      this.modal.el.addEventListener("click", (e) => this.onClick(e));
      this.modal.el.addEventListener("change", (e) => this.onChange(e));
      this.modal.el.addEventListener("dragover", (e) => e.preventDefault());
      this.modal.el.addEventListener("drop", (e) => {
        const f = e.dataTransfer?.files?.[0];
        if (f && !this.busy) {
          e.preventDefault();
          e.stopPropagation();
          this.loadFile(f);
        }
      });
      this.render();
      if (file) this.loadFile(file);
    }
    get sheet() {
      return this.src?.sheets[this.sheetIdx];
    }
    isSqlite() {
      return this.src?.kind === "sqlite";
    }
    // Gömülü resim sütununa okunur bir ad verilir
    headers() {
      const sh = this.sheet, r = sh.rows[this.headerRow] || [], w = Math.max(r.length, sh.imageCol != null ? sh.imageCol + 1 : 0);
      const h = Array.from({ length: w }, (_, i) => r[i]);
      if (sh.imageCol != null) h[sh.imageCol] = "Fotoğraf (gömülü resim)";
      return h;
    }
    pickHeader() {
      this.headerRow = this.isSqlite() ? 0 : guessHeaderRow(this.sheet.rows);
    }
    async loadFile(file) {
      try {
        this.src = await readImportFile(file, this.c.database);
        if (!this.src.sheets.some((s) => s.rows.length)) throw new Error("Dosyada veri bulunamadı");
        this.sheetIdx = bestSheet(this.src);
        this.pickHeader();
        this.step = 2;
        this.errorMsg = "";
        this.render();
      } catch (err) {
        console.error(err);
        toast("Dosya okunamadı: " + err.message, "err");
      }
    }
    render() {
      const stepper = `<ol class="stepper">${STEPS.map((s, i) => `<li class="${i + 1 === this.step ? "on" : i + 1 < this.step ? "done" : ""}">${esc(s)}</li>`).join("")}</ol>`;
      this.root.innerHTML = stepper + (this.errorMsg ? `<div class="errbox" role="alert"><b>İçe aktarma tamamlanamadı, hiçbir kayıt yazılmadı:</b><br>${esc(this.errorMsg)}</div>` : "") + `<div class="wizbody">${this["s" + this.step]()}</div>`;
      const back = this.step > 1 ? '<button class="btn" data-w="back" type="button">Geri</button>' : "";
      const next = this.step === 2 || this.step === 3 ? '<button class="btn btn-primary" data-w="next" type="button">Devam</button>' : "";
      const ok = this.step === 4 ? `<button class="btn btn-primary" data-w="commit" type="button" ${this.recs.some((r) => r.status === "yeni" || r.status === "guncelle") ? "" : "disabled"}>İçe aktar</button>` : "";
      this.modal.foot.innerHTML = `<button class="btn" data-w="cancel" type="button">Vazgeç</button><div class="grow"></div>${back}${next}${ok}`;
    }
    s1() {
      return `<p>Excel (.xlsx, .xls), CSV veya başka bir SQLite dosyası seçin. Excel içine yerleştirilmiş resimler ve SQLite dosyalarındaki fotoğraflar (BLOB, base64 ya da ayrı tablo) otomatik algılanır.</p>
      <label class="dropzone"><input type="file" id="impFile" accept=".xlsx,.xlsm,.xls,.csv,.tsv,.txt,.db,.sqlite,.sqlite3" hidden>
        <span class="ft-baslik">Dosya seçmek için tıklayın</span><span class="muted">${this.src ? esc(this.src.name) + " okundu" : "Henüz dosya seçilmedi"}</span></label>
      <div class="mt-3"><button class="btn" data-w="tpl" type="button">Örnek Excel şablonunu indir</button></div>`;
    }
    s2() {
      const sh = this.sheet, rows = sh.rows;
      const info = (s) => {
        const bits = [`${s.rows.length} satır`];
        if (s.imageCount) bits.push(`${s.imageCount} gömülü resim`);
        else if (this.isSqlite()) {
          const d = detectImageColumn(s.rows, 0);
          if (d) bits.push("fotoğraf sütunu var");
        }
        return bits.join(", ");
      };
      return `<div class="flex gap-4 flex-wrap items-end mb-2">
      <label class="fl2 ft-form">${this.isSqlite() ? "Tablo" : "Sayfa"} <select class="sel ft-form" id="impSheet">${this.src.sheets.map((s, i) => `<option value="${i}" ${i === this.sheetIdx ? "selected" : ""}>${esc(s.name)} (${info(s)})</option>`).join("")}</select></label>
      <label class="fl2 ft-form">Başlık satırı <input type="number" min="1" max="${Math.max(1, rows.length)}" class="inp ft-form w-20" id="impHdr" value="${this.headerRow + 1}"></label>
      <span class="muted">Başlık satırından sonraki ${Math.max(0, rows.length - this.headerRow - 1)} veri satırı aktarılacak</span></div>
      <div class="prevbox">${this.previewTable(rows, this.headerRow, this.headers())}</div>`;
    }
    previewTable(rows, hdr2, headers, maxCols = 40) {
      if (!rows.length) return '<p class="muted p-3">Bu sayfada veri yok.</p>';
      const w = Math.min(maxCols, headers.length);
      return `<table class="grid-t mini"><thead><tr><th>#</th>${Array.from({ length: w }, (_, i) => `<th>${esc(cellTxt(headers[i]))}</th>`).join("")}</tr></thead>
      <tbody>${rows.slice(hdr2 + 1).map((r, i) => `<tr><td class="muted">${hdr2 + i + 2}</td>${Array.from({ length: w }, (_, c) => `<td>${esc(cellTxt(r[c]))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    }
    // --- Eşleştirme şablonları: sütun BAŞLIĞI metnine göre saklanır (sütun sırası değişse de çalışır) ---
    tplList() {
      try {
        const v = JSON.parse(this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar='import_sablonlari'")?.deger);
        return Array.isArray(v) ? v.filter((t) => t && t.name && t.map) : [];
      } catch {
        return [];
      }
    }
    tplWrite(list) {
      this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('import_sablonlari',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(list)]);
    }
    tplKey(h) {
      return trFold(String(cellTxt(h) ?? "").trim()).replace(/\s+/g, " ");
    }
    // Şablonun sütun başlıklarından kaçının bu dosyada bulunduğunu hesaplar
    tplMatch(t) {
      const idx = /* @__PURE__ */ new Map(), hs = this.headers();
      hs.forEach((h, i) => {
        const k = this.tplKey(h);
        if (k && !idx.has(k)) idx.set(k, i);
      });
      const map = {}, miss = [];
      for (const [fk, head] of Object.entries(t.map)) {
        const i = idx.get(this.tplKey(head));
        if (i == null) miss.push(head);
        else map[fk] = i;
      }
      return { map, miss, total: Object.keys(t.map).length };
    }
    tplApply(name, auto = false) {
      const t = this.tplList().find((x) => x.name === name);
      if (!t) return false;
      const m = this.tplMatch(t);
      if (m.map.foto == null && !("foto" in t.map) && this.mapping.foto != null) m.map.foto = this.mapping.foto;
      this.mapping = m.map;
      if (t.mode) this.mode = t.mode;
      if (t.dupMode) this.dupMode = t.dupMode;
      if (typeof t.shrink === "boolean") this.shrink = t.shrink;
      if (typeof t.orgAdd === "boolean") this.orgAdd = t.orgAdd;
      this.tplCur = name;
      const got = Object.keys(m.map).length;
      this.tplNote = `<b>${esc(name)}</b> şablonu ${auto ? "otomatik uygulandı" : "uygulandı"}: ${got}/${m.total} alan eşleşti.` + (m.miss.length ? ` Bu dosyada bulunamayan sütunlar: ${m.miss.slice(0, 6).map(esc).join(", ")}${m.miss.length > 6 ? "…" : ""} (gerekirse aşağıdan elle seçin).` : "");
      return true;
    }
    // Dosya başlıkları bir şablonla büyük ölçüde örtüşüyorsa en uygununu otomatik uygular
    tplAuto() {
      this.tplCur = "";
      this.tplNote = "";
      let best = null;
      for (const t of this.tplList()) {
        const m = this.tplMatch(t), r = m.total ? Object.keys(m.map).length / m.total : 0;
        if (m.total >= 3 && r >= 0.8 && (!best || r > best.r)) best = { name: t.name, r };
      }
      if (best) this.tplApply(best.name, true);
    }
    async tplSave() {
      const cur = this.tplCur;
      const name = await promptDialog({ title: "Eşleştirme şablonu kaydet", label: "Şablon adı (aynı ad varsa güncellenir)", value: cur, okLabel: "Kaydet", validate: (v) => !v.trim() ? "Ad girin" : v.length > 60 ? "En çok 60 karakter" : "" });
      if (name == null) return;
      const hs = this.headers(), map = {};
      for (const [k, i] of Object.entries(this.mapping)) {
        const h = String(cellTxt(hs[i]) ?? "").trim();
        if (h) map[k] = h;
      }
      if (!Object.keys(map).length) return toast("Kaydedilecek eşleşme yok", "warn");
      const list = this.tplList().filter((t) => t.name !== name.trim());
      list.push({ name: name.trim(), map, mode: this.mode, dupMode: this.dupMode, shrink: this.shrink, orgAdd: this.orgAdd, saved: nowStamp() });
      list.sort((a, b) => a.name.localeCompare(b.name, "tr"));
      this.tplWrite(list);
      this.c.audit.log("Ayarlar", `İçe aktarma eşleştirme şablonu kaydedildi: ${name.trim()} (${Object.keys(map).length} alan)`);
      this.tplCur = name.trim();
      this.tplNote = `<b>${esc(name.trim())}</b> şablonu kaydedildi (${Object.keys(map).length} alan). Aynı başlıklara sahip dosyalarda otomatik uygulanır.`;
      this.render();
    }
    async tplDelete() {
      if (!this.tplCur) return;
      const r = await confirmDialog({ title: "Şablonu sil", message: `<p><b>${esc(this.tplCur)}</b> şablonu silinsin mi?</p>`, buttons: [{ id: "go", label: "Sil", kind: "danger" }, { id: null, label: "Vazgeç" }] });
      if (r !== "go") return;
      this.tplWrite(this.tplList().filter((t) => t.name !== this.tplCur));
      this.c.audit.log("Ayarlar", `İçe aktarma eşleştirme şablonu silindi: ${this.tplCur}`);
      this.tplCur = "";
      this.tplNote = "";
      this.render();
    }
    tplBar() {
      const L = this.tplList();
      return `<div class="tplbar"><label class="fl2 ft-form">Eşleştirme şablonu <select class="sel ft-form" id="impTpl"><option value="">${L.length ? "— şablon seç —" : "(kayıtlı şablon yok)"}</option>${L.map((t) => `<option value="${esc(t.name)}" ${t.name === this.tplCur ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>
      <button class="btn btn-sm" data-w="tplsave" type="button">Şablon olarak kaydet</button><button class="btn btn-sm" data-w="tpldel" type="button" ${this.tplCur ? "" : "disabled"}>Şablonu sil</button></div>${this.tplNote ? `<div class="note n-ok">${this.tplNote}</div>` : ""}`;
    }
    // Sütun tahmini + içerik tabanlı fotoğraf algılama (başlık adı ne olursa olsun)
    autoMap() {
      this.dupMode = "hata";
      const sh = this.sheet;
      this.mapping = guessMapping(this.headers(), true);
      let fc = sh.imageCol;
      if (fc == null) fc = detectImageColumn(sh.rows, this.headerRow)?.col ?? null;
      if (fc != null) {
        for (const k of Object.keys(this.mapping)) if (this.mapping[k] === fc) delete this.mapping[k];
        this.mapping.foto = fc;
      }
      this.guessOrgLevels();
      this.tplAuto();
      this.refreshPhotoSource();
      let bytes = 0;
      if (this.mapping.foto != null) for (let r = this.headerRow + 1; r < sh.rows.length; r++) bytes += toImageBytes(sh.rows[r][this.mapping.foto])?.length || 0;
      this.shrink = sh.imageCol != null || bytes > 40 * MB2;
    }
    // Başlıkta Direktörlük / Müdürlük / Birim / Alt dal sütunları varsa (en az 2 tane) seviye eşleştirmesi olarak alınır
    guessOrgLevels() {
      const lv = this.c.org.getLevels(), syn = [["direktorluk", "direktor"], ["mudurluk", "mudur"], ["birim", "alt birim"], ["alt dal", "altdal"]];
      const hdr2 = this.headers().map((h) => trFold(String(h ?? "").trim())), found = {};
      for (let i = 0; i < 4; i++) {
        const names = [trFold(lv[i] || ""), ...syn[i]].filter(Boolean);
        const ci = hdr2.findIndex((h) => names.includes(h));
        if (ci >= 0) found[i] = ci;
      }
      if (Object.keys(found).length < 2) return;
      for (const [i, ci] of Object.entries(found)) {
        for (const k of Object.keys(this.mapping)) if (this.mapping[k] === ci) delete this.mapping[k];
        this.mapping["org_s" + i] = ci;
      }
    }
    orgLevels() {
      return [0, 1, 2, 3].filter((i) => this.mapping["org_s" + i] != null);
    }
    // Satırdaki bölüm bilgisini şemadaki düğüme çözen fonksiyon (gerekmiyorsa null)
    orgResolver() {
      const org = this.c.org, lv = this.orgLevels(), hasB = this.mapping.bolum != null;
      if (!(lv.length || hasB) || !(org.size > 0 || lv.length || this.orgAdd)) return null;
      return (row) => {
        let r;
        if (lv.length) {
          const names = lv.map((i) => String(row[this.mapping["org_s" + i]] ?? "").trim());
          const cut2 = names.findIndex((x) => !x);
          const used = cut2 < 0 ? names : names.slice(0, cut2);
          r = used.length ? org.resolve(used) : { status: "bos" };
        } else r = org.resolve(String(row[this.mapping.bolum] ?? ""));
        if (r.status === "eslesti") r.path = org.pathText(r.id);
        r.add = this.orgAdd;
        return r;
      };
    }
    orgBlock() {
      const org = this.c.org, sh = this.sheet, res = this.orgResolver();
      let stats = "";
      if (res) {
        const st = { eslesti: 0, belirsiz: 0, yok: 0 };
        for (let r = this.headerRow + 1; r < sh.rows.length; r++) {
          if (sh.rows[r].every((x2) => x2 == null || x2 === "")) continue;
          const x = res(sh.rows[r]);
          if (x.status === "bos") continue;
          st[x.status === "kismi" ? "yok" : x.status]++;
        }
        stats = `<p class="note ${st.yok || st.belirsiz ? "n-warn" : "n-ok"}"><b>${st.eslesti}</b> satır şemadaki bir düğümle eşleşti${st.yok ? `, <b>${st.yok}</b> satırın birimi şemada yok` : ""}${st.belirsiz ? `, <b>${st.belirsiz}</b> satırda ad birden fazla düğümde geçiyor (yol yazılmalı)` : ""}.</p>`;
      }
      const sel = (k) => `<select class="sel ft-form" data-map="${k}"><option value="">— aktarma —</option>${this.headers().map((h, i) => `<option value="${i}" ${this.mapping[k] === i ? "selected" : ""}>${esc(cellTxt(h) || "Sütun " + (i + 1))}</option>`).join("")}</select>`;
      return `<div class="orgimp mt-3"><b>Organizasyon şeması</b><p class="muted sm">Bölüm bilgisi şemadaki düğümlerle eşleştirilir: ayrı seviye sütunları (Direktörlük, Müdürlük…) birleştirilir; yoksa “Bölüm” sütunu tam yol (A › B › C) ya da şemada tek olan düğüm adı olarak aranır. Eşleşen personel düğüme bağlanır ve bölüm metni düğüm yolu olur.</p>
      <div class="mapgrid">${[0, 1, 2, 3].map((i) => `<div class="maprow"><label class="fl">Org: ${esc(org.levelName(i))}</label>${sel("org_s" + i)}</div>`).join("")}</div>
      <label class="opt mt-1" data-need="org"><input type="checkbox" id="impOrgAdd" ${this.orgAdd ? "checked" : ""}> Şemada olmayan yolları şemaya ekle</label>${stats}</div>`;
    }
    // (ya da ana tablodaki sütun eksik satırlar içeriyorsa) sicil/id ile eşleştirilir
    refreshPhotoSource() {
      this.photoTbl = null;
      this.usePhotoTbl = false;
      if (!this.isSqlite()) return;
      const pt = findPhotoTable(this.src, this.sheetIdx);
      if (!pt) return;
      this.photoTbl = pt;
      const c = this.mapping.foto != null ? censusColumn(this.sheet.rows, this.headerRow, this.mapping.foto) : null;
      this.usePhotoTbl = !c || c.ok < c.total;
    }
    setPhotoTable(patch) {
      const pt = { ...this.photoTbl, ...patch };
      Object.assign(pt, photoStats(this.src, this.sheetIdx, pt));
      this.photoTbl = pt;
    }
    photoBlock() {
      const sh = this.sheet;
      let html = "";
      if (this.mapping.foto != null) {
        const c = censusColumn(sh.rows, this.headerRow, this.mapping.foto);
        const parts = [`<b>${c.ok}</b> / ${c.total} satırda okunabilir fotoğraf var`];
        if (c.blob && c.text) parts.push(`${c.blob} ikili (BLOB), ${c.text} metin (base64/hex)`);
        if (c.empty) parts.push(`${c.empty} satırda hücre boş`);
        if (c.other) parts.push(`${c.other} satırda resim olarak okunamadı, örnek: ${esc(c.sample)}`);
        html += `<p class="note ${c.ok === c.total ? "n-ok" : "n-warn"}">Fotoğraf sütunu: ${parts.join("; ")}.</p>`;
      }
      if (this.photoTbl) {
        const pt = this.photoTbl, t = this.src.sheets[pt.sheetIdx], mh = this.headers(), th = t.rows[0] || [];
        const opts = (list, cur) => list.map((h, i) => `<option value="${i}" ${i === cur ? "selected" : ""}>${esc(cellTxt(h) || "Sütun " + (i + 1))}</option>`).join("");
        html += `<div class="note ${pt.matched === pt.total ? "n-ok" : "n-warn"}"><label class="opt"><input type="checkbox" id="impPtbl" ${this.usePhotoTbl ? "checked" : ""}> <span>Fotoğrafları “${esc(t.name)}” tablosundan eşleştir: <b>${pt.matched}</b> / ${pt.total} personel fotoğrafla eşleşti</span></label>
        <details class="mt-1"><summary class="lnk">Eşleştirmeyi elle değiştir</summary><div class="mapgrid mt-2">
          <div class="maprow"><label class="fl">Fotoğraf tablosu</label><select class="sel ft-form" data-pt="sheetIdx">${this.src.sheets.map((x, i) => i === this.sheetIdx ? "" : `<option value="${i}" ${i === pt.sheetIdx ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div>
          <div class="maprow"><label class="fl">Ana tabloda anahtar sütunu</label><select class="sel ft-form" data-pt="mainCol">${opts(mh, pt.mainCol)}</select></div>
          <div class="maprow"><label class="fl">Fotoğraf tablosunda anahtar sütunu</label><select class="sel ft-form" data-pt="keyCol">${opts(th, pt.keyCol)}</select></div>
          <div class="maprow"><label class="fl">Fotoğraf sütunu</label><select class="sel ft-form" data-pt="imgCol">${opts(th, pt.imgCol)}</select></div></div></details></div>`;
      }
      if (!html) html = '<p class="note n-warn">Fotoğraf sütunu bulunamadı; fotoğraflar aktarılmayacak. Fotoğraf varsa sütununu aşağıdaki “Fotoğraf” satırından elle seçin.</p>';
      return html;
    }
    canAddFields() {
      try { return this.c.access.can("admin"); } catch { return false; }
    }
    unmappedCols() {
      const used = new Set(Object.values(this.mapping).filter((v) => typeof v === "number"));
      if (this.photoTbl) { used.add(this.photoTbl.mainCol); }
      const out = [], sh = this.sheet, hd = sh.rows[this.headerRow] || [];
      hd.forEach((h, ci) => {
        const name = String(cellTxt(h)).replace(/\s+/g, " ").trim();
        if (!name || used.has(ci) || h instanceof Uint8Array) return;
        const vals = [];
        for (let r = this.headerRow + 1; r < sh.rows.length && vals.length < 500; r++) {
          const v = sh.rows[r][ci];
          if (v == null || v === "") continue;
          vals.push(v);
        }
        if (!vals.length || vals.some((v) => v instanceof Uint8Array)) return;
        out.push({ ci, name, tur: this.guessTur(vals), n: vals.length, ex: String(cellTxt(vals[0])).slice(0, 24) });
      });
      return out;
    }
    guessTur(vals) {
      if (vals.every((v) => v instanceof Date || /^\d{1,2}[./-]\d{1,2}[./-]\d{4}$/.test(String(v).trim()) || /^\d{4}-\d{1,2}-\d{1,2}$/.test(String(v).trim()))) return "date";
      if (vals.every((v) => typeof v === "number" || /^-?[1-9]\d*([.,]\d+)?$|^0([.,]\d+)?$/.test(String(v).trim()))) return "num";
      return "text";
    }
    ncBlock() {
      if (!this.canAddFields()) return "";
      const rows = this.unmappedCols().filter((u) => this.mapping["x" + u.ci] == null);
      if (!rows.length) return "";
      const types = CUSTOM_TYPES.filter((t) => ["text", "num", "date"].includes(t[0]));
      return `<details class="photo-det mt-2" open><summary><b>${rows.length}</b> sütun hiçbir alanla eşleşmedi — özel alan olarak eklensin mi?</summary>
      <p class="note">İşaretlediğiniz sütunlar, “Devam”a bastığınızda <b>onayınızla</b> yeni özel alan olarak oluşturulur ve veri o alana aktarılır. İşaretlemezseniz sütun aktarılmaz. Alan adını ve türünü değiştirebilirsiniz.</p>
      <table class="grid-t mini"><thead><tr><th>Ekle</th><th>Dosyadaki sütun</th><th>Örnek değer</th><th>Dolu satır</th><th>Alan adı</th><th>Tür</th></tr></thead><tbody>${rows.map((u) => { const st = this.nc[u.ci] || {}; const tur = st.tur || u.tur; return `<tr><td><input type="checkbox" data-nc="on" data-ci="${u.ci}" ${st.on ? "checked" : ""}></td><td>${esc(u.name)}</td><td>${esc(u.ex)}</td><td>${u.n}</td><td><input class="inp ft-form" data-nc="name" data-ci="${u.ci}" maxlength="40" value="${esc(st.name ?? u.name)}"></td><td><select class="sel ft-form" data-nc="tur" data-ci="${u.ci}">${types.map((t) => `<option value="${t[0]}" ${t[0] === tur ? "selected" : ""}>${t[1]}</option>`).join("")}</select></td></tr>`; }).join("")}</tbody></table></details>`;
    }
    ncPending() {
      const out = [];
      for (const u of this.unmappedCols()) {
        const st = this.nc[u.ci];
        if (st?.on) out.push({ ci: u.ci, etiket: String(st.name ?? u.name).replace(/\s+/g, " ").trim(), tur: st.tur || u.tur });
      }
      return out;
    }
    async ncCreate() {
      const list = this.ncPending();
      if (!list.length) return true;
      const seen = new Set();
      for (const x of list) {
        const f = trFold(x.etiket);
        if (seen.has(f)) { toast(`“${x.etiket}” adı birden fazla sütun için seçilmiş`, "warn"); return false; }
        seen.add(f);
      }
      const ok = await confirmDialog({ title: "Yeni özel alanlar eklensin mi?", message: `<p>Şu <b>${list.length}</b> sütun yeni özel alan olarak eklenecek ve veri bu alanlara aktarılacak:</p><ul>` + list.map((x) => `<li>${esc(x.etiket)} (${(CUSTOM_TYPES.find((t) => t[0] === x.tur) || [])[1]})</li>`).join("") + "</ul><p>Alanları sonradan Ayarlar › Alanlar bölümünden düzenleyebilir veya kapatabilirsiniz.</p>", buttons: [{ id: "x", label: "Vazgeç" }, { id: "ok", label: "Evet, ekle", kind: "primary" }] }) === "ok";
      if (!ok) return false;
      const made = [];
      try {
        for (const x of list) made.push([x, this.c.cfields.add({ etiket: x.etiket, tur: x.tur, secenekler: "", sekme: 7 })]);
      } catch (err) {
        toast("Alan eklenemedi: " + err.message + (made.length ? " (önceki alanlar eklendi)" : ""), "err");
        for (const [x, k] of made) { this.mapping[k] = x.ci; delete this.nc[x.ci]; }
        this.render();
        return false;
      }
      for (const [x, k] of made) { this.mapping[k] = x.ci; delete this.nc[x.ci]; }
      return true;
    }
    s3() {
      const headers = this.headers(), sh = this.sheet;
      const sel = (k) => `<select class="sel ft-form" data-map="${k}"><option value="">— aktarma —</option>${headers.map((h, i) => `<option value="${i}" ${this.mapping[k] === i ? "selected" : ""}>${esc(cellTxt(h) || "Sütun " + (i + 1))}</option>`).join("")}</select>`;
      const n = Object.keys(this.mapping).length;
      const shrink = this.mapping.foto != null || this.usePhotoTbl ? `<label class="opt"><input type="checkbox" id="impShrink" ${this.shrink ? "checked" : ""}> Fotoğrafları küçült (en fazla 400 piksel, JPEG; veritabanı boyutunu düşürür, aktarım biraz uzar)</label>` : "";
      const dups = this.mapping.sicil_no != null ? countDuplicateSicil(sh.rows, this.headerRow, this.mapping.sicil_no) : 0;
      const dup = dups ? `<div class="note n-warn">Dosyada <b>${dups}</b> satır başka bir satırla aynı sicil numarasını taşıyor (ör. aynı kişi birden fazla kez eklenmiş olabilir).
      <label class="fl2 ft-form mt-1">Aynı sicil birden fazla satırda varsa <select class="sel ft-form" id="impDup"><option value="hata" ${this.dupMode === "hata" ? "selected" : ""}>Hepsini hatalı say, aktarma</option><option value="son" ${this.dupMode === "son" ? "selected" : ""}>En alttaki satır geçerli (en yeni kayıt)</option><option value="ilk" ${this.dupMode === "ilk" ? "selected" : ""}>İlk satır geçerli</option></select></label></div>` : "";
      return `<p>${n} alan otomatik eşleşti. Yanlış olanı düzeltin, gerekmeyeni “aktarma” yapın. Sicil no ve adı soyadı eşleşmeden devam edilemez.</p>
      ${this.tplBar()}${this.photoBlock()}${shrink}${dup}${this.orgBlock()}${this.ncBlock()}
      <div class="mapgrid mt-2">${FIELDS.map((f) => `<div class="maprow"><label class="fl">${esc(f.l)}${f.req ? " *" : ""}</label>${sel(f.k)}</div>`).join("")}</div>
      <label class="fl2 ft-form mt-3">Sicil no zaten kayıtlıysa <select class="sel ft-form" id="impMode"><option value="guncelle" ${this.mode === "guncelle" ? "selected" : ""}>Güncelle (boş hücreler mevcut değeri silmez)</option><option value="atla" ${this.mode === "atla" ? "selected" : ""}>Atla</option></select></label>`;
    }
    // Aktarılmayan satırların nedenleri: "58 satır: Dosyada tekrar"
    reasonSummary() {
      const g = /* @__PURE__ */ new Map();
      for (const r of this.recs) if ((r.status === "hata" || r.status === "atla") && r.msg) {
        const k = r.msg.replace(/\s*\(satır \d+\)/, "");
        g.set(k, (g.get(k) || 0) + 1);
      }
      return [...g.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `<b>${n}</b> satır: ${esc(k)}`).join(" · ");
    }
    s4() {
      const cnt = (s) => this.recs.filter((r) => r.status === s).length;
      const lab = { yeni: "Yeni", guncelle: "Güncellenecek", atla: "Atlanacak", hata: "Hatalı" };
      const importing = this.recs.filter((r) => r.status === "yeni" || r.status === "guncelle");
      const photos = importing.filter((r) => r.foto).length, why = this.reasonSummary();
      const noPhoto = importing.length - photos, resolver = this.orgResolver(), linked = importing.filter((r) => r.org != null || r.orgPath).length;
      const addPaths = this.recs.filter((r) => r.orgPath && (r.status === "yeni" || r.status === "guncelle")).map((r) => r.orgPath), newNodes = addPaths.length ? this.c.org.previewPaths(addPaths).created.length : 0;
      return `<div class="sumbar"><span class="tag t-ok">${cnt("yeni")} yeni</span><span class="tag t-blue">${cnt("guncelle")} güncellenecek</span><span class="tag">${cnt("atla")} atlanacak</span><span class="tag t-red">${cnt("hata")} hatalı</span><span class="tag ${noPhoto ? "t-amb" : "t-ok"}">${photos} / ${importing.length} kayıtta fotoğraf var</span>${resolver ? `<span class="tag ${linked === importing.length ? "t-ok" : "t-amb"}">${linked} / ${importing.length} kayıt şemaya bağlanacak</span>` : ""}${newNodes ? `<span class="tag t-blue">${newNodes} yeni düğüm şemaya eklenecek</span>` : ""}${this.recs.some((r) => r.warnings.length) ? `<span class="tag t-amb">${this.recs.filter((r) => r.warnings.length).length} uyarılı</span>` : ""}</div>
      ${why ? `<p class="note n-warn">Aktarılmayacak satırların nedeni: ${why}</p>` : ""}
      <div class="prevbox"><table class="grid-t mini"><thead><tr><th>Satır</th><th>Durum</th><th>Sicil</th><th>Adı soyadı</th><th>Fotoğraf</th>${resolver ? "<th>Organizasyon</th>" : ""}<th>Not</th></tr></thead><tbody>${this.recs.map((r) => `<tr class="${r.status === "hata" ? "row-err" : ""}"><td>${r.rowNo}</td><td>${lab[r.status]}</td><td>${esc(r.sicil)}</td><td>${esc(r.ad)}</td><td>${esc(r.status === "hata" || r.status === "atla" ? "" : r.fotoNote)}</td>${resolver ? `<td>${esc(r.status === "hata" || r.status === "atla" ? "" : r.orgNote || "")}</td>` : ""}<td>${esc([r.msg, ...r.warnings].filter(Boolean).join("; "))}</td></tr>`).join("")}</tbody></table></div>
      <div id="impProg" class="progress hidden"><i></i><span></span></div>`;
    }
    async onChange(e) {
      const t = e.target;
      try {
        if (t.id === "impFile" && t.files[0]) {
          const f = t.files[0];
          t.value = "";
          await this.loadFile(f);
        } else if (t.id === "impSheet") {
          this.sheetIdx = +t.value;
          this.pickHeader();
          this.render();
        } else if (t.id === "impHdr") {
          this.headerRow = Math.max(0, Math.min(this.sheet.rows.length - 1, (parseInt(t.value, 10) || 1) - 1));
          this.render();
        } else if (t.dataset.nc) {
          const ci = +t.dataset.ci, st = this.nc[ci] || (this.nc[ci] = {});
          if (t.dataset.nc === "on") st.on = t.checked;
          else if (t.dataset.nc === "name") st.name = t.value;
          else st.tur = t.value;
        } else if (t.dataset.map) {
          t.value === "" ? delete this.mapping[t.dataset.map] : this.mapping[t.dataset.map] = +t.value;
          if (t.dataset.map === "foto") this.refreshPhotoSource();
          this.render();
        } else if (t.id === "impTpl") {
          if (t.value) this.tplApply(t.value);
          else {
            this.tplCur = "";
            this.tplNote = "";
          }
          this.render();
        } else if (t.id === "impMode") this.mode = t.value;
        else if (t.id === "impShrink") this.shrink = t.checked;
        else if (t.id === "impPtbl") this.usePhotoTbl = t.checked;
        else if (t.id === "impDup") this.dupMode = t.value;
        else if (t.id === "impOrgAdd") {
          this.orgAdd = t.checked;
          this.render();
        } else if (t.dataset.pt) {
          this.setPhotoTable({ [t.dataset.pt]: +t.value });
          this.usePhotoTbl = true;
          this.render();
        }
      } catch (err) {
        console.error(err);
        toast("Dosya okunamadı: " + err.message, "err");
      }
    }
    async onClick(e) {
      const b = e.target.closest("[data-w]");
      if (!b || this.busy) return;
      const a = b.dataset.w;
      try {
        if (a === "cancel") this.modal.close();
        else if (a === "tplsave") await this.tplSave();
        else if (a === "tpldel") await this.tplDelete();
        else if (a === "tpl") download(this.c.exporter.templateBlob(), "Personel_Ozluk_Ornek_Sablon.xlsx");
        else if (a === "back") {
          this.step--;
          this.errorMsg = "";
          this.render();
        } else if (a === "next") {
          if (this.step === 2) {
            this.autoMap();
            this.step = 3;
            this.render();
          } else if (this.step === 3) {
            if (!("sicil_no" in this.mapping) || !("adi_soyadi" in this.mapping)) return toast("Sicil no ve adı soyadı sütunlarını eşleştirin", "warn");
            if (this.ncPending().length) { if (!(await this.ncCreate())) return; }
            let lookup = null;
            if (this.usePhotoTbl && this.photoTbl) {
              const map = buildPhotoMap(this.src, this.photoTbl), mc = this.photoTbl.mainCol;
              lookup = (row) => map.get(normKey(row[mc])) || null;
            }
            this.recs = buildRecords(this.sheet.rows, this.headerRow, this.mapping, this.c.repo.existingMaps(), this.mode, lookup, this.dupMode, this.orgResolver());
            this.step = 4;
            this.render();
          }
        } else if (a === "commit") await this.commit();
      } catch (err) {
        console.error(err);
        toast("İçe aktarma hatası: " + err.message, "err");
      }
    }
    status(text2, frac = null) {
      const p = this.root.querySelector("#impProg");
      if (!p) return;
      p.classList.remove("hidden");
      p.querySelector("span").textContent = text2;
      if (frac != null) p.querySelector("i").style.width = Math.round(frac * 100) + "%";
    }
    async commit() {
      const bad = this.recs.filter((r) => r.status === "hata").length;
      if (bad) {
        const r = await confirmDialog({ title: "Hatalı satırlar var", message: `<p>${bad} hatalı satır atlanacak, kalanlar aktarılacak.</p>`, buttons: [{ id: "go", label: "Devam et", kind: "primary" }, { id: null, label: "Vazgeç" }] });
        if (r !== "go") return;
      }
      this.busy = true;
      this.errorMsg = "";
      this.modal.foot.querySelectorAll("button").forEach((x) => x.disabled = true);
      let done = false;
      try {
        this.status("Hazırlanıyor…", 0);
        if (this.shrink && this.recs.some((r) => r.foto)) await shrinkPhotos(this.recs, 400, (i, n) => this.status(`Fotoğraflar küçültülüyor ${i} / ${n}`, i / n));
        this.status("İşlem öncesi yedek alınıyor…", 0);
        await this.c.backup?.guard("İçe aktarma öncesi");
        this.status("Kayıtlar yazılıyor…", 0);
        const org = this.c.org, need = this.recs.filter((r) => r.orgPath && (r.status === "yeni" || r.status === "guncelle"));
        const before = need.length ? () => {
          org.applyPaths(need.map((r) => r.orgPath));
          for (const r of need) {
            const x = org.resolve(r.orgPath);
            if (x.status === "eslesti") {
              r.org = x.id;
              r.data.bolum = org.pathText(x.id);
            }
          }
        } : void 0;
        const sum = await this.c.repo.importRecords(this.recs, { before, onProgress: (i, n) => this.status(`Kayıtlar yazılıyor ${i} / ${n}`, i / n) });
        const photos = this.recs.filter((r) => r.foto && (r.status === "yeni" || r.status === "guncelle")).length;
        done = true;
        toast(`İçe aktarma tamamlandı: ${sum.yeni} yeni, ${sum.guncelle} güncellenen, ${sum.atla + sum.hata} atlanan${photos ? `, ${photos} fotoğraf` : ""}`);
      } catch (err) {
        console.error(err);
        this.errorMsg = err?.message || String(err);
        toast("İçe aktarma geri alındı: " + this.errorMsg, "err");
      } finally {
        this.busy = false;
        if (done) this.modal.close();
        else this.render();
      }
    }
  };

