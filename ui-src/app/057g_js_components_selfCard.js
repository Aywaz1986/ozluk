  // src/js/components/selfCard.js — Dilim 14a/14b: personel rolünün tek ekranı: kendi kartı, güncelleme isteği
  var SelfCard = class {
    constructor(ctx) {
      this.c = ctx;
      this.root = null;
      this.edit = false;
      const again = () => this.root?.isConnected && !this.edit && this.draw();
      ctx.bus.on("db:changed", again);
      ctx.bus.on("db:replaced", again);
      ctx.bus.on("degisiklik:changed", again);
      ctx.bus.on("personelhak:changed", again);
    }
    mount(el) {
      this.root = document.createElement("div");
      this.root.className = "host selfcard";
      el.replaceChildren(this.root);
      this.root.addEventListener("click", (e) => this.click(e));
      this.root.addEventListener("change", (e) => this.dosya(e));
      this.draw();
    }
    unmount() {
      this.root = null;
    }
    row() {
      return this.c.database.get("SELECT * FROM personeller ORDER BY id LIMIT 1");
    }
    // Hakka göre alanlar: görünür (gizli olmayan) ve düzenlenebilir (onaylı)
    fields() {
      const ph = this.c.phak, m = ph.rules(), rec = this.row() || {}, { sgroups, vis } = this.c;
      const tabOk = (id) => {
        const t = [...TABS, ...PLACE_TABS].find((x) => x.id === id);
        return !(t && t.off) && vis.tabApplies(id, rec);
      };
      // Görünürlüğü kaldırılan alan / sekme personelin kartında ve güncelleme formunda da görünmez (Dilim 19)
      return ph.fields().filter((f) => sgroups.applies(f.k, rec) && tabOk(f.tab)).map((f) => ({ f, h: ph.hak(f, m) })).filter((x) => x.h !== "gizli");
    }
    bekleyen() {
      const m = /* @__PURE__ */ new Map();
      for (const x of this.c.degisiklik?.bekleyen() || []) m.set(x.alan, x);
      return m;
    }
    ret() {
      // her alanın en son sonuçlanmış talebi reddedilmişse kısa not
      const son = /* @__PURE__ */ new Map();
      for (const x of this.c.degisiklik?.list || []) if (x.durum !== "bekliyor" && !son.has(x.alan)) son.set(x.alan, x);
      return [...son.values()].filter((x) => x.durum === "reddedildi");
    }
    // Dilim 14d: yöneticinin izin verdiği fotoğraf / belge türleri için dosya yükleme (onaya düşer)
    dosyalar() {
      const h = this.c.phak.belgeHak(), son = /* @__PURE__ */ new Map();
      for (const x of this.c.degisiklik?.list || []) if (dosyaAlan(x.alan) && !son.has(x.alan)) son.set(x.alan, x);
      const al = [...h.foto ? ["foto"] : [], ...h.turler.map((t) => "belge:" + t)];
      return al.map((a) => ({ alan: a, l: dosyaEtiket(a), son: son.get(a) }));
    }
    dosyaHtml() {
      const L = this.dosyalar();
      if (!L.length || !this.c.degisiklik) return "";
      return `<div class="sc-files"><h3>Fotoğraf ve belgeler</h3><p class="muted sm">Dosyanız yöneticiye iletilir; onaylanınca kartınıza işlenir.</p>${L.map((x) => {
        const s = x.son, d = !s ? "" : s.durum === "bekliyor" ? `<span class="tag t-amb">⏳ onay bekliyor</span> ${esc(s.yeni || "")}` : s.durum === "onaylandi" ? '<span class="tag t-ok">onaylandı</span>' : `<span class="tag t-red">kabul edilmedi</span>${s.gerekce ? " " + esc(s.gerekce) : ""}`;
        return `<div class="sc-r"><span class="sc-l">${esc(x.l)}</span><span class="sc-v">${d}</span><label class="btn btn-sm">Dosya seç<input type="file" hidden data-dosya="${esc(x.alan)}" accept="${x.alan === "foto" ? "image/jpeg,image/png,image/webp" : "application/pdf,image/jpeg,image/png,image/webp"}"></label></div>`;
      }).join("")}</div>`;
    }
    async dosya(e) {
      const i = e.target.closest?.("[data-dosya]");
      if (!i || !i.files?.[0]) return;
      const file = i.files[0], alan = i.dataset.dosya;
      i.value = "";
      if (file.size > (alan === "foto" ? 2 : 6) * 1024 * 1024) return toast(alan === "foto" ? "Fotoğraf en çok 2 MB olabilir" : "Dosya en çok 6 MB olabilir", "warn");
      try {
        await this.c.degisiklik.dosyaGonder(alan, file);
        toast("Dosyanız yöneticiye iletildi. Onaylanınca kartınızda görünecek.");
      } catch (er) {
        toast(er.message || String(er), "err");
      }
    }
    draw() {
      const r = this.row();
      if (!r) {
        this.root.innerHTML = '<div class="sc-box"><h2>Kartınız bulunamadı</h2><p class="muted">Hesabınız bir personel kaydıyla eşleşmedi. Lütfen İK ile iletişime geçin.</p></div>';
        return;
      }
      const L = this.fields(), bek = this.bekleyen(), duz = L.some((x) => x.h === "onayli" || x.h === "onaysiz") && this.c.degisiklik;
      const retler = this.ret().map((x) => `<div class="sc-ret">${esc(dosyaAlan(x.alan) ? dosyaEtiket(x.alan) : (FIELD_MAP[x.alan] || { l: x.alan }).l)} güncellemeniz kabul edilmedi${x.gerekce ? ": " + esc(x.gerekce) : ""}</div>`).join("");
      const satir = L.map(({ f }) => {
        const b = bek.get(f.k);
        return `<div class="sc-r"><span class="sc-l">${esc(f.l)}</span><span class="sc-v">${b ? `<span class="old">${esc(phShow(f, r[f.k]))}</span> <b>${esc(phShow(f, b.yeni))}</b> <span class="tag t-amb">⏳ onay bekliyor</span>` : esc(phShow(f, r[f.k])) || '<span class="muted">—</span>'}</span></div>`;
      }).join("");
      this.root.innerHTML = `<div class="sc-box sc-wide"><p class="muted sm" style="margin:0">Merhaba</p><div class="flex items-center justify-between gap-2 flex-wrap"><h2 style="margin:0">${esc(r.adi_soyadi)}</h2>${duz ? '<button class="btn btn-primary" type="button" data-self-edit>Bilgilerimi güncelle</button>' : ""}</div><p class="muted" style="margin-top:4px">Sicil ${esc(r.sicil_no)}</p>${duz ? "" : '<p class="muted sm">Bu kartta sizin değiştirebileceğiniz bir bilgi tanımlı değil. Değişiklik için İK ile iletişime geçin.</p>'}
        ${bek.size ? `<div class="sc-pend">⏳ Güncellemeniz onay bekliyor. Onaylanana kadar eski bilgiler geçerlidir.</div>` : ""}${retler}
        <div class="sc-list">${satir}</div>${this.dosyaHtml()}
        ${duz ? '<div class="mt-2"><button class="btn btn-primary" type="button" data-self-edit>Bilgilerimi güncelle</button></div>' : ""}</div>`;
    }
    form() {
      const r = this.row(), L = this.fields().filter((x) => x.h === "onayli" || x.h === "onaysiz");
      this.edit = true;
      const inp = (f) => {
        const v = r[f.k] ?? "";
        if (f.t === "select") return `<select class="inp" data-k="${f.k}"><option value=""></option>${(f.o || []).map((o) => `<option ${String(o) === String(v) ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
        if (f.t === "textarea") return `<textarea class="inp" rows="2" data-k="${f.k}">${esc(v)}</textarea>`;
        return `<input class="inp" data-k="${f.k}" ${f.t === "date" ? 'type="date"' : f.t === "int" || f.t === "num" ? 'type="number"' : ""} value="${esc(v)}">`;
      };
      this.root.innerHTML = `<div class="sc-box sc-wide"><h2>Bilgilerimi güncelle</h2><p class="muted sm">Değiştirmek istediğiniz bilgileri yazın. <b>Onaysız</b> işaretli bilgiler hemen kartınıza işlenir; diğerleri yöneticiye iletilir ve onaylanınca işlenir.</p>
        ${L.map(({ f, h }) => `<label class="fld"><span>${esc(f.l)}${h === "onaysiz" ? ' <small class="muted">(hemen işlenir)</small>' : ""}</span>${inp(f)}</label>`).join("")}<p class="errtxt" data-err></p>
        <div class="flex gap-2 mt-2"><button class="btn" type="button" data-self-cancel>Vazgeç</button><button class="btn btn-primary" type="button" data-self-send>Gönder</button></div></div>`;
    }
    async gonder() {
      const r = this.row(), er = this.root.querySelector("[data-err]"), liste = [], ch = {};
      for (const i of this.root.querySelectorAll("[data-k]")) {
        const k = i.dataset.k, yeni = String(i.value).trim(), eski = String(r[k] ?? "").trim();
        if (yeni !== eski) {
          liste.push({ alan: k, deger: yeni, eski });
          ch[k] = yeni;
        }
      }
      if (!liste.length) return er.textContent = "Değişiklik yapmadınız.";
      const v = this.c.repo.validate({ ...r, ...ch }, r.id).errors;
      if (v.length) return er.textContent = v.map((x) => x.msg).join("; ");
      try {
        const res = await this.c.degisiklik.gonder(liste);
        const dog = res?.dogrudan || 0, onay = liste.length - dog;
        if (dog) await this.c.server._load(() => { });   // doğrudan işlenenler kartta görünsün
        this.edit = false;
        this.draw();
        toast(dog && onay ? `${dog} bilgi işlendi, ${onay} bilgi yöneticiye iletildi.` : dog ? "Bilgileriniz güncellendi." : "Değişiklikleriniz yöneticiye iletildi. Onaylanınca kartınızda görünecek.");
      } catch (e) {
        er.textContent = e.message || String(e);
      }
    }
    click(e) {
      if (e.target.closest("[data-self-edit]")) this.form();
      else if (e.target.closest("[data-self-cancel]")) {
        this.edit = false;
        this.draw();
      } else if (e.target.closest("[data-self-send]")) this.gonder();
    }
  };
