  // src/js/components/exportDialog.js
  var ExportDialog = class {
    constructor(ctx) {
      this.c = ctx;
    }
    open() {
      const { store, org } = this.c;
      const total = this.c.repo.d.count(), hasOrg = org.size > 0;
      let orgSel = null, picker = null;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 w-full";
      foot.innerHTML = '<div class="grow"></div><button class="btn" data-a="x" type="button">Vazgeç</button><button class="btn btn-primary" data-a="go" type="button">Dışa aktar</button>';
      const body = `<div class="expgrid ft-form">
      <fieldset><legend class="fl">Biçim</legend>
        ${[["xlsx", "Excel (.xlsx), biçimlendirilmiş"], ["csv", "CSV (noktalı virgül, Excel uyumlu)"], ["json", "JSON"], ...(this.c.access.can("admin") ? [["vcard", "Telefon rehberi (.vcf, Outlook / Google CSV) — yönetici"]] : []), ["sqlite", "SQLite dosyası (.sqlite), tüm veri ve fotoğraflar"]].map(([v, l], i) => `<label class="opt" ${v === "sqlite" ? 'data-need="exportSensitive"' : ""}><input type="radio" name="fmt" value="${v}" ${i ? "" : "checked"}> ${l}</label>`).join("")}</fieldset>
      <fieldset id="scopeSet"><legend class="fl">Kapsam</legend>
        <label class="opt"><input type="radio" name="scope" value="filtreli" checked> Ekrandaki filtreli liste (${store.get("total") ?? "?"} kayıt)</label>
        <label class="opt"><input type="radio" name="scope" value="tum"> Tüm kayıtlar (${total})</label>
        ${(this.c.sgroups?.list() || []).length ? `<label class="opt"><input type="radio" name="scope" value="grup"> Durum grubu: <select id="expGrp" class="sel ft-form">${this.c.sgroups.list().map((g) => `<option value="${esc(g.id)}">${esc(g.ad)}</option>`).join("")}</select></label>` : ""}
        ${hasOrg ? `<label class="opt"><input type="radio" name="scope" value="birim"> Seçili birim ve altındakiler</label>
        <div id="expOrgBox" class="hidden" style="padding-left:26px"><div id="expOrgHost"></div><label class="opt"><input type="checkbox" id="expActive"> Yalnızca aktif personel</label></div>` : ""}</fieldset>
      <fieldset id="fieldSet"><legend class="fl">Alanlar</legend>
        <label class="opt"><input type="radio" name="fields" value="gorunen" checked> Listede görünen sütunlar</label>
        <label class="opt"><input type="radio" name="fields" value="hepsi"> Tüm alanlar</label>
        ${hasOrg ? '<label class="opt mt-2"><input type="checkbox" id="expOrg" checked> Organizasyon yolunu ve seviyelerini ekle (Direktörlük, Müdürlük…)</label>' : ""}
        <label class="opt mt-2" data-need="exportSensitive"><input type="checkbox" id="expSens"> Hassas alanları dahil et (TC, sağlık, adres, pasaport, klerans…)</label></fieldset></div>
      <p class="muted sm mt-2" id="expNote">Fotoğraflar Excel, CSV ve JSON çıktısına dahil edilmez. Her dışa aktarma işlem günlüğüne yazılır.</p>`;
      const m = openModal({ title: "Dışa aktar", width: 640, content: body, footer: foot, onClose: () => picker?.destroy() });
      if (hasOrg) picker = new OrgPicker(this.c, m.el.querySelector("#expOrgHost"), { value: null, allLabel: "— Birim seçin —", counts: true, onChange: (v) => {
        orgSel = v;
      } });
      const upd = () => {
        const fm = m.el.querySelector("[name=fmt]:checked").value, sq = fm === "sqlite", vc = fm === "vcard";
        m.el.querySelector("#scopeSet").style.opacity = sq ? 0.4 : 1;
        m.el.querySelector("#fieldSet").style.opacity = sq || vc ? 0.4 : 1;
        m.el.querySelectorAll("#scopeSet input").forEach((i) => {
          i.disabled = sq;
        });
        m.el.querySelectorAll("#fieldSet input").forEach((i) => {
          i.disabled = sq || vc;
        });
        m.el.querySelector("#expOrgBox")?.classList.toggle("hidden", sq || m.el.querySelector("[name=scope]:checked").value !== "birim");
      };
      m.el.addEventListener("change", upd);
      upd();
      foot.addEventListener("click", async (e) => {
        const a = e.target.closest("[data-a]")?.dataset.a;
        if (!a) return;
        if (a === "x") return m.close();
        const val = (n) => m.el.querySelector(`[name=${n}]:checked`).value;
        const opts = { format: val("fmt"), scope: val("scope"), fields: val("fields"), sensitive: !!m.el.querySelector("#expSens")?.checked, orgCols: !!m.el.querySelector("#expOrg")?.checked, onlyActive: !!m.el.querySelector("#expActive")?.checked, org: orgSel, grp: m.el.querySelector("#expGrp")?.value };
        if (opts.format !== "sqlite" && opts.scope === "birim" && orgSel == null) return toast("Önce dışa aktarılacak birimi seçin", "warn");
        try {
          if (opts.format === "vcard") {
            const recs = this.c.exporter.rowsFor(opts);
            if (!recs.length) return toast("Kapsamda kayıt yok", "warn");
            m.close();
            return this.c.vcard.open(recs);
          }
          if (opts.format === "sqlite" || opts.sensitive) {
            const r = await confirmDialog({ title: "Hassas veri uyarısı", message: `<p>Çıktı ${opts.format === "sqlite" ? "TC kimlik, sağlık, adres, pasaport ve klerans bilgilerini" : "seçtiğiniz hassas alanları"} açık halde içerecek. Dosyayı yalnızca yetkili kişilerle ve kurumun onayladığı ortamda paylaşın.</p>`, buttons: [{ id: "ok", label: "Anladım, dışa aktar", kind: "primary" }, { id: null, label: "Vazgeç" }] });
            if (r !== "ok") return;
          }
          const res = this.c.exporter.run(opts);
          m.close();
          toast(`Dışa aktarıldı (${res.n} kayıt)`);
        } catch (err) {
          console.error(err);
          toast("Dışa aktarma hatası: " + err.message, "err");
        }
      });
    }
  };

