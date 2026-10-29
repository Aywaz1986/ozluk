  // src/js/components/backupDiff.js
  var bdSig = (b) => {
    if (!b || !b.length) return "";
    let h = 2166136261;
    for (let i = 0; i < b.length; i += 7) h = Math.imul(h ^ b[i], 16777619) >>> 0;
    return `${b.length}:${h}`;
  };
  var bdNorm = (v) => v == null ? "" : String(v).trim();
  var BackupDiffDialog = class {
    constructor(ctx) {
      this.c = ctx;
    }
    async listBackups() {
      const out = [];
      const dir = this.c.fileStore.backupDir;
      if (!dir) return out;
      for await (const [name, h] of dir.entries()) {
        if (h.kind !== "file" || !/\.db$/i.test(name)) continue;
        const f = await h.getFile();
        out.push({ name, size: f.size, time: f.lastModified, h });
      }
      return out.sort((a, b) => b.time - a.time || b.name.localeCompare(a.name));
    }
    async open(preset = null) {
      this.c.access.require("backup");
      if (!this.c.fileStore.backupDir) return toast("Karşılaştırma için önce klasöre bağlanın", "warn");
      this.items = await this.listBackups();
      if (!this.items.length) return toast("Karşılaştırılacak yedek yok", "warn");
      this.m = openModal({ title: "Yedek fark raporu", width: 1080, cls: "hc-modal fit", content: '<div class="bdroot"></div>', onRequestClose: () => this.m.close() });
      this.root = this.m.body.querySelector(".bdroot");
      this.m.foot.innerHTML = '<button class="btn" data-a="xlsx" type="button" disabled>Excel\'e aktar</button><div class="grow"></div><button class="btn" data-a="close" type="button">Kapat</button>';
      const opt = (sel) => this.items.map((x) => `<option value="${esc(x.name)}"${sel === x.name ? " selected" : ""}>${esc(x.name)} — ${fmtTime(x.time)}</option>`).join("");
      const oldSel = preset?.name || this.items[0].name;
      this.root.innerHTML = `<p class="muted sm">Seçilen eski yedek ile yeni durum arasındaki farkı sicil numarasına göre gösterir. Hiçbir veri değiştirilmez.</p>
        <div class="bd-sel"><label>Eski<select id="bdOld">${opt(oldSel)}</select></label><label>Yeni<select id="bdNew"><option value="">Güncel veri (şu an açık olan)</option>${opt("")}</select></label><button class="btn primary" data-a="run" type="button">Karşılaştır</button></div>
        <div class="bd-out"></div>`;
      this.m.el.addEventListener("click", (e) => this.onClick(e));
      if (preset) this.run();
    }
    async rowsOf(name) {
      const { database: d, crypto: crypto2 } = this.c;
      if (!name) return this.readDb(d.db, true);
      const it = this.items.find((x) => x.name === name);
      let bytes = new Uint8Array(await (await it.h.getFile()).arrayBuffer());
      if (CryptoService.isEncrypted(bytes)) {
        try {
          bytes = await crypto2.decrypt(bytes);
        } catch {
          let plain = null;
          const pw = await passwordDialog({ title: "Yedek şifreli", message: `<p><b>${esc(name)}</b> başka bir parolayla şifrelenmiş. Yalnızca karşılaştırma için okunur; parola değişmez.</p>`, okLabel: "Aç", verify: async (v) => {
            try {
              plain = await crypto2.decrypt(bytes, v, false);
              return "";
            } catch {
              return "Parola yanlış";
            }
          } });
          if (pw == null) throw new Error("İptal edildi");
          bytes = plain;
        }
      }
      const t = d.openTemp(bytes);
      try {
        return this.readDb(t, false);
      } finally {
        try {
          t.close();
        } catch {
        }
      }
    }
    readDb(db, live) {
      const d = this.c.database, rows = d.all("SELECT * FROM personeller", [], live ? d.db : db);
      const map = /* @__PURE__ */ new Map(), cols = rows.length ? Object.keys(rows[0]) : [];
      for (const r of rows) {
        const k = bdNorm(r.sicil_no) || "id:" + r.id;
        r.__foto = bdSig(r.foto);
        delete r.foto;
        map.set(k, r);
      }
      return { map, cols };
    }
    diff(A, B) {
      const reveal = this.c.access.can("reveal"), sens = new Set(SENSITIVE_KEYS);
      const skip = /* @__PURE__ */ new Set(["id", "org_id", "foto", "__foto"]);
      const cols = A.cols.filter((c) => B.cols.includes(c) && !skip.has(c));
      const added = [], removed = [], changed = [];
      const show = (k, v) => sens.has(k) && !reveal ? "•••" : bdNorm(v);
      for (const [k, b] of B.map) {
        const a = A.map.get(k);
        if (!a) {
          added.push({ sicil: b.sicil_no, ad: b.adi_soyadi, bolum: b.bolum, durum: bdNorm(b.ayrilis_tarihi) ? "ayrılan" : "aktif" });
          continue;
        }
        const f = [];
        for (const c of cols) if (bdNorm(a[c]) !== bdNorm(b[c])) f.push({ l: FIELD_MAP[c]?.l || c, o: show(c, a[c]), n: show(c, b[c]), sens: sens.has(c) });
        if (a.__foto !== b.__foto) f.push({ l: "Fotoğraf", o: a.__foto ? "var" : "yok", n: b.__foto ? "var" : "yok" });
        if (f.length) changed.push({ sicil: b.sicil_no, ad: b.adi_soyadi, bolum: b.bolum, f });
      }
      for (const [k, a] of A.map) if (!B.map.has(k)) removed.push({ sicil: a.sicil_no, ad: a.adi_soyadi, bolum: a.bolum, durum: bdNorm(a.ayrilis_tarihi) ? "ayrılan" : "aktif" });
      const sc = (x, y) => String(x.sicil).localeCompare(String(y.sicil), "tr", { numeric: true });
      added.sort(sc);
      removed.sort(sc);
      changed.sort(sc);
      const ignored = A.cols.filter((c) => !B.cols.includes(c) && !skip.has(c)).length + B.cols.filter((c) => !A.cols.includes(c) && !skip.has(c)).length;
      return { added, removed, changed, ignored, reveal, nA: A.map.size, nB: B.map.size };
    }
    async run() {
      const oldName = this.root.querySelector("#bdOld").value, newName = this.root.querySelector("#bdNew").value, out = this.root.querySelector(".bd-out");
      if (oldName === newName) return toast("Aynı dosyayı kendisiyle karşılaştıramazsınız", "warn");
      out.innerHTML = '<p class="muted">Okunuyor ve karşılaştırılıyor…</p>';
      try {
        const A = await this.rowsOf(oldName), B = await this.rowsOf(newName);
        this.res = { ...this.diff(A, B), oldName, newName: newName || "Güncel veri", at: nowStamp() };
        this.tab = this.res.changed.length ? "changed" : this.res.added.length ? "added" : "removed";
        if (this.res.reveal && this.res.changed.some((x) => x.f.some((y) => y.sens))) this.c.audit.log("Yedekleme", `Yedek fark raporu hassas alanlar dahil görüntülendi: ${oldName} → ${this.res.newName}`);
        this.draw();
        this.m.foot.querySelector('[data-a="xlsx"]').disabled = false;
      } catch (e) {
        console.error(e);
        out.innerHTML = `<p class="errtxt">Karşılaştırılamadı: ${esc(e.message)}</p>`;
      }
    }
    draw() {
      const r = this.res, out = this.root.querySelector(".bd-out");
      const card = (id, n, l, cls) => `<button type="button" class="bd-card ${cls}${this.tab === id ? " on" : ""}" data-t="${id}"><b>${n}</b><span>${l}</span></button>`;
      const T = this.tab;
      let body = "";
      if (T === "changed") body = r.changed.length ? `<table class="grid-t mini"><thead><tr><th>Sicil</th><th>Ad soyad</th><th>Alan</th><th>Eski değer</th><th>Yeni değer</th></tr></thead><tbody>${r.changed.slice(0, RULES.farkSatir).map((x) => x.f.map((y, i) => `<tr>${i ? "<td></td><td></td>" : `<td>${esc(x.sicil)}</td><td>${esc(x.ad)}</td>`}<td>${esc(y.l)}</td><td class="bd-o">${esc(y.o) || '<i class="muted">boş</i>'}</td><td class="bd-n">${esc(y.n) || '<i class="muted">boş</i>'}</td></tr>`).join("")).join("")}</tbody></table>${r.changed.length > RULES.farkSatir ? `<p class="muted sm">İlk ${RULES.farkSatir} kişi gösteriliyor; tamamı Excel'de.</p>` : ""}` : '<p class="muted">Değişen kayıt yok.</p>';
      else {
        const list = T === "added" ? r.added : r.removed;
        body = list.length ? `<table class="grid-t mini"><thead><tr><th>Sicil</th><th>Ad soyad</th><th>Bölüm</th><th>Durum</th></tr></thead><tbody>${list.slice(0, RULES.farkSatir).map((x) => `<tr><td>${esc(x.sicil)}</td><td>${esc(x.ad)}</td><td>${esc(x.bolum || "")}</td><td>${x.durum}</td></tr>`).join("")}</tbody></table>` : `<p class="muted">${T === "added" ? "Eklenen" : "Silinen"} kayıt yok.</p>`;
      }
      out.innerHTML = `<div class="bd-sum">${card("changed", r.changed.length, "Değişen kişi", "chg")}${card("added", r.added.length, "Eklenen kişi", "add")}${card("removed", r.removed.length, "Silinen kişi", "rem")}<div class="muted sm">Eski: <b>${esc(r.oldName)}</b> (${r.nA} kayıt)<br>Yeni: <b>${esc(r.newName)}</b> (${r.nB} kayıt)${r.ignored ? `<br>${r.ignored} sütun yalnızca bir tarafta olduğu için karşılaştırılmadı.` : ""}${r.reveal ? "" : "<br>Hassas alan değerleri maskelidir."}</div></div><div class="bd-tw">${body}</div>`;
    }
    xlsx() {
      const XL = globalThis.XLSX, r = this.res;
      const wb = XL.utils.book_new();
      const ws0 = XL.utils.aoa_to_sheet([["Yedek fark raporu"], ["Eski", r.oldName], ["Yeni", r.newName], ["Oluşturulma", r.at], [], ["Değişen kişi", r.changed.length], ["Eklenen kişi", r.added.length], ["Silinen kişi", r.removed.length]]);
      ws0["!cols"] = [{ wch: 22 }, { wch: 60 }];
      ws0.A1.s = { font: { bold: true, sz: 14 } };
      XL.utils.book_append_sheet(wb, ws0, "Özet");
      XL.utils.book_append_sheet(wb, sheet(XL, ["Sicil", "Personel", "Alan", "Eski değer", "Yeni değer"], r.changed.flatMap((x) => x.f.map((y) => [x.sicil, x.ad, y.l, y.o, y.n])), [12, 28, 26, 40, 40]), "Değişenler");
      XL.utils.book_append_sheet(wb, sheet(XL, ["Sicil", "Personel", "Bölüm", "Durum"], r.added.map((x) => [x.sicil, x.ad, x.bolum || "", x.durum]), [12, 28, 34, 12]), "Eklenenler");
      XL.utils.book_append_sheet(wb, sheet(XL, ["Sicil", "Personel", "Bölüm", "Durum"], r.removed.map((x) => [x.sicil, x.ad, x.bolum || "", x.durum]), [12, 28, 34, 12]), "Silinenler");
      const bytes = XL.write(wb, { type: "array", bookType: "xlsx" });
      const name = `yedek_fark_${fileStamp()}.xlsx`;
      download(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name);
      this.c.audit.log("Dışa aktarma", `Yedek fark raporu: ${r.oldName} → ${r.newName} (${r.changed.length} değişen, ${r.added.length} eklenen, ${r.removed.length} silinen)`);
      toast("Rapor indirildi: " + name);
    }
    onClick(e) {
      const a = e.target.closest("[data-a]")?.dataset.a, t = e.target.closest("[data-t]")?.dataset.t;
      if (t && this.res) {
        this.tab = t;
        this.draw();
      } else if (a === "close") this.m.close();
      else if (a === "run") this.run();
      else if (a === "xlsx" && this.res) this.xlsx();
    }
  };

