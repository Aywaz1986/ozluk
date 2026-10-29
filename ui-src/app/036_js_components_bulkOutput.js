  // src/js/components/bulkOutput.js
  var MAX_CARDS = 400;
  var CSS2 = `@page{size:A4 portrait;margin:14mm}*{box-sizing:border-box}body{font:10.5pt/1.3 "Segoe UI",Calibri,Arial,sans-serif;color:#1c2733;margin:0}
h1{font-size:16pt;margin:0 0 2px;color:#245a97}.sub{color:#4b5b6e;font-size:9.5pt;margin-bottom:10px}h2{font-size:11.5pt;margin:14px 0 4px;color:#245a97;border-bottom:1px solid #cdd6e3;padding-bottom:2px;break-after:avoid}
table{width:100%;border-collapse:collapse;margin-bottom:6px}th,td{border:1px solid #c7d0dc;padding:4px 6px;vertical-align:middle;text-align:left}th{background:#eef2f7;font-size:9.5pt}tr{break-inside:avoid}
td.sg{height:11mm}td.n{width:9mm;text-align:right;color:#6b7c93}.ft{margin-top:10px;font-size:8.5pt;color:#6b7c93;border-top:1px solid #cdd6e3;padding-top:4px}`;
  var DIR_DEFAULT = ["sicil_no", "unvan", "dahili", "gsm_no", "e_mail_int"];
  var BulkOutput = class {
    constructor(ctx) {
      this.c = ctx;
      this.o = { tpl: "rehber", scope: "aktif", group: "bolum", cols: new Set(DIR_DEFAULT), title: "", land: false, sens: false, dateCol: false };
    }
    open({ ids = null } = {}) {
      this.ids = ids && ids.length ? ids : null;
      if (this.ids) this.o.scope = "secili";
      else if (this.o.scope === "secili") this.o.scope = "aktif";
      this.m = openModal({ title: "Toplu çıktı", width: 820, content: '<div class="boroot ft-form"></div>', footer: '<button class="btn" data-a="x" type="button">Kapat</button><button class="btn btn-primary" data-a="go" type="button">Yazdır / PDF</button>' });
      this.root = this.m.body.querySelector(".boroot");
      this.m.el.addEventListener("click", (e) => {
        const a = e.target.closest("[data-a]")?.dataset.a;
        if (a === "x") this.m.close();
        else if (a === "go") this.go();
      });
      this.m.el.addEventListener("change", (e) => this.change(e));
      this.m.el.addEventListener("input", (e) => {
        if (e.target.id === "boTitle") this.o.title = e.target.value;
      });
      this.render();
    }
    fields() {
      return FIELDS.filter((f) => !f.s && !["foto", "adi_soyadi", "bolum"].includes(f.k) && f.t !== "blob" && f.t !== "textarea");
    }
    rows() {
      const { repo, store } = this.c, s = this.o.scope;
      if (s === "tum") return repo.listAll({ durum: "hepsi" });
      if (s === "liste") return repo.listAll({ ...store.get("filters"), q: store.get("query") });
      if (s === "secili" && this.ids) {
        const set = new Set(this.ids);
        return repo.listAll({ durum: "hepsi" }).filter((r) => set.has(r.id));
      }
      return repo.listAll({ durum: "aktif" });
    }
    render() {
      const o = this.o, scopes = [["aktif", "Aktif personel"], ["liste", "Personel listesindeki mevcut filtre"], ["tum", "Tümü (ayrılanlar dahil)"]];
      if (this.ids) scopes.unshift(["secili", `Listede seçtiğim ${this.ids.length} kişi`]);
      const sel = (id, list, cur) => `<select class="sel ft-form" id="${id}">${list.map(([v, l]) => `<option value="${v}" ${cur === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
      const n = this.rows().length, can = this.c.access.can("exportSensitive");
      this.root.innerHTML = `<div class="flex gap-3 flex-wrap items-end">
      <label class="fl2">Şablon ${sel("boTpl", [["rehber", "İletişim rehberi (gruplu liste)"], ["imza", "İmza föyü (imza sütunlu liste)"], ["kart", "Özlük kartları (her kişi ayrı sayfa)"]], o.tpl)}</label>
      <label class="fl2">Kapsam ${sel("boScope", scopes, o.scope)}</label>
      ${o.tpl !== "kart" ? `<label class="fl2">Gruplama ${sel("boGroup", [["bolum", "Bölüme göre"], ["none", "Gruplama yok"]], o.group)}</label>` : ""}</div>
      <p class="mt-2"><b>${n}</b> kişi çıktıya girecek${o.tpl === "kart" && n > MAX_CARDS ? ` <span class="tag t-red">en çok ${MAX_CARDS} kart basılabilir; kapsamı daraltın</span>` : ""}.</p>
      ${o.tpl !== "kart" ? `<div class="mt-2"><label class="fl2">Başlık <input class="inp ft-form" id="boTitle" style="width:100%" value="${esc(o.title)}" placeholder="${o.tpl === "imza" ? "Örn: Teslim tutanağı" : "Örn: ATÖLYE iletişim rehberi"}"></label></div>
        <div class="mt-2"><span class="fl">${o.tpl === "imza" ? "İmzanın yanında gösterilecek alanlar" : "Sütunlar"} (Ad Soyad her zaman yer alır)</span><div class="fields-list" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">${this.fields().map((f) => `<label class="opt"><input type="checkbox" data-col="${f.k}" ${o.cols.has(f.k) ? "checked" : ""}> ${esc(f.l)}</label>`).join("")}</div></div>
        <div class="mt-2 flex gap-4 flex-wrap"><label class="opt"><input type="checkbox" id="boLand" ${o.land ? "checked" : ""}> Yatay sayfa</label>${o.tpl === "imza" ? `<label class="opt"><input type="checkbox" id="boDate" ${o.dateCol ? "checked" : ""}> Tarih sütunu ekle</label>` : ""}</div>` : `<div class="mt-2"><label class="opt" ${can ? "" : 'title="Bu rol hassas alanları çıktıya alamaz"'}><input type="checkbox" id="boSens" ${o.sens && can ? "checked" : ""} ${can ? "" : "disabled"}> Hassas alanları dahil et (günlüğe kaydedilir)</label><p class="muted sm">Aksi halde hassas alanlar “••••••” olarak basılır. Fotoğraflar ve logo filigranı kartlara eklenir.</p></div>`}
      <p class="muted sm mt-2">Çıktı tarayıcının yazdırma penceresinde açılır; “PDF olarak kaydet”i seçerek PDF alabilirsiniz.</p>`;
    }
    change(e) {
      const t = e.target, o = this.o;
      if (t.id === "boTpl") o.tpl = t.value;
      else if (t.id === "boScope") o.scope = t.value;
      else if (t.id === "boGroup") o.group = t.value;
      else if (t.dataset.col) {
        t.checked ? o.cols.add(t.dataset.col) : o.cols.delete(t.dataset.col);
        return;
      } else if (t.id === "boLand") {
        o.land = t.checked;
        return;
      } else if (t.id === "boDate") {
        o.dateCol = t.checked;
        return;
      } else if (t.id === "boSens") {
        o.sens = t.checked;
        return;
      } else return;
      this.render();
    }
    cell(f, r) {
      const v = r[f.k];
      return v == null || v === "" ? "" : f.t === "date" ? fmtDate(v) : f.k === "gsm_no" ? fmtPhone(v) : String(v);
    }
    listHtml(rows) {
      const o = this.o, fl = this.fields().filter((f) => o.cols.has(f.k)), imza = o.tpl === "imza";
      const head = `<tr>${imza ? "<th>#</th>" : ""}<th>Ad Soyad</th>${fl.map((f) => `<th>${esc(f.l)}</th>`).join("")}${imza ? `<th style="width:42mm">İmza</th>${o.dateCol ? '<th style="width:24mm">Tarih</th>' : ""}` : ""}</tr>`;
      const tr = (r, i) => `<tr>${imza ? `<td class="n">${i + 1}</td>` : ""}<td><b>${esc(r.adi_soyadi)}</b></td>${fl.map((f) => `<td>${esc(this.cell(f, r))}</td>`).join("")}${imza ? `<td class="sg"></td>${o.dateCol ? "<td></td>" : ""}` : ""}</tr>`;
      const groups = /* @__PURE__ */ new Map();
      rows.forEach((r) => {
        const g = o.group === "none" ? "" : String(r.bolum || "").trim() || "Diğer";
        (groups.get(g) || groups.set(g, []).get(g)).push(r);
      });
      const names = [...groups.keys()].sort((a, b) => a.localeCompare(b, "tr"));
      names.forEach((g) => groups.get(g).sort((a, b) => a.adi_soyadi.localeCompare(b.adi_soyadi, "tr")));
      const body = names.map((g) => `${g ? `<h2>${esc(g)} <span style="font-weight:400;color:#6b7c93">(${groups.get(g).length})</span></h2>` : ""}<table><thead>${head}</thead><tbody>${groups.get(g).map(tr).join("")}</tbody></table>`).join("");
      const title = o.title.trim() || (imza ? "İmza föyü" : "İletişim rehberi");
      return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${printCss(CSS2)}${o.land ? "@page{size:A4 landscape;margin:12mm}" : ""}</style></head><body><h1>${esc(title)}</h1><div class="sub">${rows.length} kişi</div>${body}<div class="ft">Basım: ${(/* @__PURE__ */ new Date()).toLocaleString("tr-TR")} — ${esc(ROLES[this.c.access.role] || "")}</div></body></html>`;
    }
    async go() {
      const { repo, org, fonts, access, audit } = this.c, o = this.o, rows = this.rows();
      if (!rows.length) return toast("Kapsamda kişi yok", "err");
      try {
        let html, log, title;
        if (o.tpl === "kart") {
          if (rows.length > MAX_CARDS) return toast(`En çok ${MAX_CARDS} kart basılabilir; kapsamı daraltın`, "err");
          const sens = o.sens && access.can("exportSensitive"), logo = fonts.getLogo();
          const models = rows.map((r) => {
            const rec = repo.get(r.id);
            return cardModel({ rec, photo: repo.getPhoto(r.id), logo, org, sensitive: sens, sg: this.c.sgroups });
          });
          html = cardsBatchHtml(models, { who: ROLES[access.role] || "", wm: fonts.wm() });
          title = `Özlük kartları (${rows.length})`;
          log = `Toplu özlük kartı: ${rows.length} kişi${sens ? " — HASSAS ALANLAR DAHİL" : ""}`;
        } else {
          html = this.listHtml(rows);
          title = o.title.trim() || (o.tpl === "imza" ? "İmza föyü" : "İletişim rehberi");
          log = `Toplu çıktı (${o.tpl === "imza" ? "imza föyü" : "iletişim rehberi"}): ${rows.length} kişi`;
        }
        previewOutput({ title, html, confirmLabel: "Yazdır / PDF", note: "Bu bir ön izlemedir; sayfa sonları yazdırma sırasında yazıcı ayarlarına göre belirlenir. Ayarları değiştirmek için ön izlemeyi kapatın.", onConfirm: async () => {
          audit.log("Dışa aktarma", log);
          await printHtml(html);
        } });
      } catch (e) {
        console.error(e);
        toast("Çıktı hazırlanamadı: " + e.message, "err");
      }
    }
  };

