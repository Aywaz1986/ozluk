  // src/js/components/bulkEditor.js
  var FIELDS2 = [
    { k: "unvan", l: "Unvan", t: "text" },
    { k: "masraf_yeri", l: "Masraf yeri", t: "text" },
    { k: "ana_hesap", l: "Ana hesap", t: "text" },
    { k: "bolume_baslama_tarihi", l: "Bölüme başlama tarihi", t: "date" },
    { k: "bolum", l: "Bölüm (metin)", t: "text", noOrg: true }
  ];
  var BulkEditor = class {
    constructor(ctx) {
      this.c = ctx;
    }
    open(ids) {
      const { org } = this.c;
      this.ids = ids;
      this.picker = null;
      this.node = void 0;
      const hasOrg = org.size > 0;
      const body = `<p><b>${ids.length}</b> kayıt seçili. Yapılan her değişiklik kayıt başına değişiklik geçmişine ve işlem günlüğüne yazılır.</p>
      <label class="fl" for="bkOp">İşlem</label>
      <select id="bkOp" class="sel ft-form" style="width:100%">
        ${hasOrg ? '<option value="org">Organizasyon birimine taşı</option>' : ""}<option value="alan">Alan değeri ata</option><option value="ayril">Ayrılış tarihi ve nedeni gir</option><option value="geri">Ayrılışı geri al (tekrar aktif yap)</option>
      </select>
      <div id="bkArea" class="mt-3"></div>
      <label class="fl mt-3" for="bkSebep">Sebep (isteğe bağlı)</label><input id="bkSebep" class="inp ft-form" style="width:100%" placeholder="Örn: 2026 yeniden yapılanma">`;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-ok type="button">Uygula</button>';
      this.m = openModal({ title: "Toplu düzenleme", width: 560, content: body, footer: foot, onClose: () => this.picker?.destroy() });
      const sel = this.m.el.querySelector("#bkOp");
      sel.addEventListener("change", () => this.area());
      foot.querySelector("[data-x]").onclick = () => this.m.close();
      foot.querySelector("[data-ok]").onclick = () => this.apply();
      this.area();
    }
    area() {
      const { org } = this.c, el = this.m.el.querySelector("#bkArea"), op = this.m.el.querySelector("#bkOp").value;
      this.picker?.destroy();
      this.picker = null;
      this.node = void 0;
      if (op === "org") {
        el.innerHTML = '<label class="fl">Hedef birim</label><div id="bkOrg"></div><p class="muted sm mt-1">Seçilen personelin bölüm metni de yeni yola göre güncellenir.</p>';
        this.picker = new OrgPicker(this.c, el.querySelector("#bkOrg"), { value: null, allLabel: "— Birim seçin —", counts: true, onChange: (v) => {
          this.node = v;
        } });
      } else if (op === "alan") {
        const fields = [...FIELDS2.filter((f) => FIELDS.some((a) => a.k === f.k)), ...FIELDS.filter((f) => f.custom && !f.s && f.t !== "textarea" && f.t !== "num")].filter((f) => !(f.noOrg && org.size > 0));
        el.innerHTML = `<label class="fl" for="bkField">Alan</label><select id="bkField" class="sel ft-form" style="width:100%">${fields.map((f) => `<option value="${f.k}">${esc(f.l)}</option>`).join("")}</select>
        <div id="bkVal" class="mt-2"></div><label class="opt mt-2"><input type="checkbox" id="bkClear"> Alanı boşalt (değer silinir)</label>`;
        const draw = () => {
          const f = fields.find((x) => x.k === el.querySelector("#bkField").value);
          el.querySelector("#bkVal").innerHTML = `<label class="fl" for="bkIn">Yeni değer</label>${f.t === "select" ? `<select id="bkIn" class="sel ft-form" style="width:100%"><option value=""></option>${f.o.map((x) => `<option>${esc(x)}</option>`).join("")}</select>` : `<input id="bkIn" type="${f.t === "date" ? "date" : "text"}" class="inp ft-form" style="width:100%">`}`;
        };
        el.querySelector("#bkField").addEventListener("change", draw);
        draw();
      } else if (op === "ayril") {
        el.innerHTML = `<label class="fl" for="bkDate">Ayrılış tarihi</label><input id="bkDate" type="date" class="inp ft-form" value="${todayIso()}"><label class="fl mt-2" for="bkWhy">Ayrılış nedeni</label><input id="bkWhy" class="inp ft-form" style="width:100%" placeholder="Örn: Emeklilik, istifa, nakil">`;
      } else el.innerHTML = '<p class="muted">Seçili personelin ayrılış tarihi ve nedeni silinir; personel tekrar “Aktif” sayılır.</p>';
    }
    async apply() {
      const { repo, org } = this.c, q = (id) => this.m.el.querySelector(id), op = q("#bkOp").value, sebep = q("#bkSebep").value.trim() || null;
      let d = {}, o, desc;
      if (op === "org") {
        if (this.node == null) return toast("Önce hedef birimi seçin", "warn");
        o = +this.node;
        desc = `Seçilen ${this.ids.length} kişi “${org.pathText(o)}” birimine taşınacak.`;
      } else if (op === "alan") {
        const k = q("#bkField").value, clear = q("#bkClear").checked, v = (q("#bkIn")?.value || "").trim();
        if (!clear && !v) return toast("Yeni değeri girin ya da “Alanı boşalt”ı işaretleyin", "warn");
        d[k] = clear ? "" : v;
        desc = `Seçilen ${this.ids.length} kişide “${[...FIELDS2, ...FIELDS].find((f) => f.k === k).l}” ${clear ? "boşaltılacak" : `“${v}” olarak ayarlanacak`}.`;
      } else if (op === "ayril") {
        const dt = q("#bkDate").value;
        if (!dt) return toast("Ayrılış tarihini girin", "warn");
        d = { ayrilis_tarihi: dt, ayrilis_nedeni: q("#bkWhy").value.trim() };
        desc = `Seçilen ${this.ids.length} kişi ${dt} tarihiyle ayrılmış olarak işaretlenecek.`;
      } else {
        d = { ayrilis_tarihi: "", ayrilis_nedeni: "" };
        desc = `Seçilen ${this.ids.length} kişinin ayrılış bilgisi silinecek (tekrar aktif olacaklar).`;
      }
      const r = await confirmDialog({ title: "Toplu düzenlemeyi onayla", message: `<p>${esc(desc)}</p><p class="muted sm">İşlemden önce otomatik yedek alınır (yönetici kopyasında). Değişiklik geçmişi hassas alanların ve fotoğrafın eski değerini tutmaz; geri dönüş için yedek kullanılır.</p>`, buttons: [{ id: "go", label: "Uygula", kind: "primary" }, { id: null, label: "Vazgeç" }] });
      if (r !== "go") return;
      try {
        await this.c.backup?.guard("Toplu düzenleme öncesi");
        const res = repo.bulkUpdate(this.ids, d, { org: op === "org" ? o : void 0, sebep });
        this.m.close();
        toast(`${res.touched} / ${res.total} kayıt güncellendi`);
        this.c.bus.emit("bulk:done");
      } catch (e) {
        console.error(e);
        toast("Toplu düzenleme geri alındı: " + e.message, "err");
      }
    }
  };

