  // src/js/components/personelModal.js
  var initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toLocaleUpperCase("tr")).join("");
  var nl = (s) => esc(s).replace(/\n/g, "<br>");
  var PersonelModal = class {
    constructor(ctx) {
      this.c = ctx;
    }
    open(id = null, { edit = false } = {}) {
      const { repo, mask, audit } = this.c;
      this.id = id;
      this.mode = id && !edit ? "view" : "edit";
      this.tab = 1;
      this.touched = false;
      this.formOrg = void 0;
      this.picker = null;
      this.rec = id ? repo.get(id) : { cocuk_sayisi: 0 };
      if (id && !this.rec) throw new Error("Kayıt bulunamadı");
      this.form = { ...this.rec };
      this.photoChange = void 0;
      this.photoUrl = null;
      this.errBox = "";
      if (id) {
        const b = repo.getPhoto(id);
        this.photoUrl = b ? URL.createObjectURL(new Blob([b], { type: "image/jpeg" })) : null;
        audit.log("Erişim", `Özlük kartı açıldı: ${this.rec.sicil_no} ${this.rec.adi_soyadi}`, id);
        if (edit) mask.revealAll(id, this.rec.sicil_no);
      }
      this.modal = openModal({
        title: id ? "Özlük kartı" : "Yeni personel",
        width: 1e3,
        cls: "modal-card",
        content: '<div class="card-root"></div>',
        onRequestClose: () => this.requestClose(),
        onClose: () => {
          this.picker?.destroy();
          if (this.photoUrl) URL.revokeObjectURL(this.photoUrl);
          if (id) mask.clear(id);
        }
      });
      this.root = this.modal.body.querySelector(".card-root");
      this.belge = new BelgePanel(this.c, () => this.id, () => this.render());
      this.root.addEventListener("click", (e) => this.onClick(e));
      this.root.addEventListener("input", (e) => {
        this.touched = true;
        if (e.target.tagName === "TEXTAREA") this.fitTa(e.target);
        if (e.target.dataset?.mask === "phone") e.target.value = phonePartial(phoneFromInput(e.target.value));
      });
      this.root.addEventListener("change", (e) => {
        if (e.target.id === "photoIn") this.pickPhoto(e.target.files[0]);
        else if (e.target.dataset?.bgFile != null) this.belge.addFiles(e.target);
        else if (e.target.dataset?.bgVer != null) this.belge.addVersion(e.target);
        else if (e.target.id === "bgTur") this.belge.tarSecim();
        else if (e.target.id === "bgFlt") this.belge.setFilter(e.target.value);
      });
      this.root.addEventListener("dragover", (e) => {
        const z = e.target.closest?.("#bgDrop");
        if (!z) return;
        e.preventDefault();
        z.classList.add("over");
      });
      this.root.addEventListener("dragleave", (e) => e.target.closest?.("#bgDrop")?.classList.remove("over"));
      this.root.addEventListener("drop", (e) => {
        const z = e.target.closest?.("#bgDrop");
        if (!z) return;
        e.preventDefault();
        z.classList.remove("over");
        this.belge.drop([...e.dataTransfer.files]);
      });
      this.render();
      return this;
    }
    async requestClose() {
      if (this.mode === "edit" && this.touched) {
        const r = await confirmDialog({ title: "Kaydedilmemiş değişiklikler", message: "<p>Kapatırsanız yaptığınız değişiklikler kaybolur.</p>", buttons: [{ id: "stay", label: "Düzenlemeye dön", kind: "primary" }, { id: "close", label: "Değişiklikleri at ve kapat", kind: "danger" }] });
        if (r !== "close") return;
      }
      this.modal.close();
    }
    collect() {
      this.root.querySelectorAll("[data-k]").forEach((el) => {
        this.form[el.dataset.k] = el.value;
      });
      const so = this.modal.foot.querySelector("#sebep");
      if (so) this.sebep = so.value;
    }
    render() {
      const r = this.mode === "edit" ? this.form : this.rec;
      const edit = this.mode === "edit";
      const ayr = this.rec.durum === "ayrilan";
      const photo = this.photoChange === null ? null : this.photoChange ? this.photoTmp : this.photoUrl;
      const tabs = [...TABS.filter((t) => (t.id !== 8 || this.id && ayr) && !t.off && (!FIELDS.some((f) => f.tab === t.id) || this.visFields(t.id).length) && this.tabOk(t.id)), ...this.id ? [...this.tabOk(9) ? [{ id: 9, l: "Belgeler" + (this.c.docs.count(this.id) ? ` (${this.c.docs.count(this.id)})` : "") }] : [], { id: 6, l: "Değişiklik geçmişi" }] : []];
      if ((![6, 9].includes(this.tab) || this.tab === 9 && !this.tabOk(9)) && !tabs.some((t) => t.id === this.tab) && tabs.length) this.tab = tabs[0].id;
      this.root.innerHTML = `
      <div class="idbar">
        <div class="idphoto" ${edit ? 'title="Fotoğraf değiştir"' : ""}>${photo ? `<img src="${photo}" alt="Fotoğraf">` : `<span>${esc(initials(r.adi_soyadi))}</span>`}</div>
        <div class="idmain">
          <div class="idname ft-baslik">${esc(r.adi_soyadi) || "Yeni personel"}${this.id && this.c.kullaniciRozet ? this.c.kullaniciRozet(r) : ""}</div>
          <div class="idsub">${r.sicil_no ? "Sicil " + esc(r.sicil_no) : ""}${r.unvan ? '<span class="sep">/</span>' + esc(r.unvan) : ""}${r.bolum ? '<span class="sep">/</span>' + esc(r.bolum) : ""}</div>
          ${this.id ? `<div class="mt-1">${ayr ? `<span class="badge b-off">Ayrıldı ${fmtDate(this.rec.ayrilis_tarihi)}</span>` : '<span class="badge b-on">Aktif</span>'}</div>` : ""}
          ${edit ? `<div class="mt-2 flex gap-2"><label class="btn btn-sm">Fotoğraf seç<input type="file" id="photoIn" accept="${PHOTO_ACCEPT}" hidden></label>${photo ? '<button class="btn btn-sm" data-act="rmphoto" type="button">Fotoğrafı kaldır</button>' : ""}</div>` : ""}
        </div>
        <div class="idactions">${edit ? "" : `<button class="btn" data-act="edit" data-need="edit" type="button">Düzenle</button>${ayr ? "" : '<button class="btn" data-act="infoReq" data-need="edit" type="button">Ek bilgi talep et</button><button class="btn" data-act="depart" data-need="edit" type="button">Ayrılış kaydet</button>'}<button class="btn btn-danger-o" data-act="del" data-need="delete" type="button">Sil</button>`}</div>
      </div>
      ${this.id && !edit ? this.reqStrip() : ""}
      <div class="tabs" role="tablist">${tabs.map((t) => `<button class="tab" role="tab" aria-selected="${t.id === this.tab}" data-tab="${t.id}" type="button">${esc(t.l)}</button>`).join("")}</div>
      <div class="tabpanel ft-kart" role="tabpanel">${this.errBox}${this.panel()}</div>`;
      this.modal.foot.innerHTML = edit ? `<input id="sebep" class="inp ft-form grow" placeholder="Düzenleme sebebi (isteğe bağlı)" value="${esc(this.sebep || "")}" ${this.id ? "" : "hidden"}><button class="btn" data-act="cancel" type="button">Vazgeç</button><button class="btn btn-primary" data-act="save" type="button">Kaydet</button>` : `${this.id ? '<label class="opt" data-need="exportSensitive" title="Hassas alanlar çıktıya açık yazılır ve günlüğe kaydedilir"><input type="checkbox" id="prSens"> Hassas alanları dahil et</label><button class="btn" data-act="print" type="button">Yazdır / PDF</button><button class="btn" data-act="word" type="button">Word’e aktar</button>' : ""}<div class="grow"></div><button class="btn" data-act="close" type="button">Kapat</button>`;
      this.modal.foot.onclick = (e) => this.onClick(e);
      this.mountPicker();
      this.root.querySelectorAll(".tabpanel textarea").forEach((t) => this.fitTa(t));
    }
    // Uzun metin alanı: genişlik kartın tamamı, yükseklik metnin satır sayısı kadar
    fitTa(t) {
      t.style.height = "auto";
      t.style.height = t.scrollHeight + 2 + "px";
    }
    curOrg() {
      return this.formOrg !== void 0 ? this.formOrg : this.rec?.org_id ?? null;
    }
    mountPicker() {
      this.picker?.destroy();
      this.picker = null;
      const h = this.root.querySelector("[data-orgfield]");
      if (!h) return;
      this.picker = new OrgPicker(this.c, h, { value: this.curOrg(), allLabel: "— Şemaya bağlama (serbest metin) —", onChange: (v) => {
        this.collect();
        this.formOrg = v;
        if (v != null) {
          this.form.bolum = this.c.org.pathText(v);
          const ef = this.c.org.effective(v);
          for (const k of ["ana_hesap", "masraf_yeri"]) if (ef[k]) this.form[k] = ef[k];
        }
        this.touched = true;
        this.render();
      } });
    }
    viewBolum(f) {
      const org = this.c.org, r = this.rec;
      let val;
      if (r.org_id != null && org.get(r.org_id)) val = org.pathNames(r.org_id).map((n, i) => `<span title="${esc(org.levelName(i))}">${esc(n)}</span>`).join('<span class="sep2"> › </span>');
      else if (r.bolum) val = `${esc(r.bolum)} <span class="tag t-amb">şemada değil</span>`;
      else val = '<span class="muted">—</span>';
      return `<div class="fld wide"><div class="fl">${esc(f.l)}</div><div class="fv">${val}</div></div>`;
    }
    editBolum(f) {
      const free = this.curOrg() == null;
      return `<div class="fld wide"><div class="fl">${esc(f.l)}</div><div data-orgfield></div>${free ? `<input class="inp ft-form mt-2" style="width:100%" data-k="bolum" id="f_bolum" value="${esc(this.form.bolum ?? "")}" placeholder="Serbest metin (şemada karşılığı yok)">` : `<div class="muted sm mt-1">Bölüm metni: ${esc(this.form.bolum || "")}</div>`}</div>`;
    }
    // Alan görünürlüğü: kişinin durumuna (aktif/ayrılan/grup) göre kapsam dışı alanlar gizlenir (dolu olanlar kalır)
    scopeRec() {
      return this.mode === "edit" ? { ...this.rec, ...this.form, id: this.id, org_id: this.curOrg() } : this.rec;
    }
    // Ayarlar › Görünürlük: sekme bu kişi için (durum + birim kuralı) gösterilsin mi? İçinde dolu veri varsa kural dışı olsa da görünür.
    tabOk(tab) {
      const vis = this.c.vis, r = this.scopeRec();
      if (!vis || vis.tabApplies(tab, r)) return true;
      if (tab === 9) return !!(this.id && this.c.docs.count(this.id));
      return FIELDS.some((f) => f.tab === tab && String(this.rec?.[f.k] ?? "").trim() !== "");
    }
    visFields(tab) {
      const sg = this.c.sgroups, r = this.scopeRec();
      return FIELDS.filter((f) => f.tab === tab && sg.shows(f.k, r));
    }
    panel() {
      if (this.tab === 6) return this.historyPanel();
      if (this.tab === 9) return this.belge.html();
      const fields = this.visFields(this.tab);
      let extra = "";
      if (this.tab === 4 && this.mode === "view") extra = this.tenure();
      return `<div class="fgrid">${fields.map((f) => this.mode === "edit" ? this.editField(f) : this.viewField(f)).join("")}</div>${extra}`;
    }
    viewField(f) {
      if (f.k === "bolum" && this.c.org.size > 0) return this.viewBolum(f);
      const { mask } = this.c;
      const v = this.rec[f.k];
      let val;
      if (f.s && mask.isMasked(this.id, f.k)) val = `<span class="mk">••••••••</span> <button class="lnk" data-reveal="${f.k}" data-need="reveal" type="button">Göster</button>`;
      else if (v == null || v === "") val = '<span class="muted">—</span>';
      else if (f.t === "date") {
        val = esc(fmtDate(v));
        if (f.k === "msb_st" || TAKIP[f.k]) {
          const lim = f.k === "msb_st" ? RULES.msbGun : TAKIP[f.k], d = daysBetween(todayIso(), v);
          val += d < 0 ? ` <span class="tag t-red">${-d} gün önce doldu</span>` : d <= lim ? ` <span class="tag t-amb">${d} gün kaldı</span>` : "";
        }
      } else val = nl(f.k === "gsm_no" ? fmtPhone(v) : v);
      return `<div class="fld ${f.w || f.t === "textarea" ? "wide" : ""}"><div class="fl">${esc(f.l)}</div><div class="fv">${val}</div></div>`;
    }
    editField(f) {
      if (f.k === "bolum" && this.c.org.size > 0) return this.editBolum(f);
      const v = this.form[f.k] ?? "";
      const lockV = ["ana_hesap", "masraf_yeri"].includes(f.k) && this.curOrg() != null && this.c.org.get(this.curOrg()) ? this.c.org.effective(this.curOrg())[f.k] : "";
      if (lockV) return `<div class="fld ${f.w ? "wide" : ""}"><label class="fl" for="f_${f.k}">${esc(f.l)} <span class="tag" title="Organizasyon şemasındaki birimden gelir; şemada değiştirilir">şemadan</span></label><input type="text" class="inp ft-form" data-k="${f.k}" id="f_${f.k}" value="${esc(lockV)}" readonly tabindex="-1" style="background:rgba(100,116,139,.12)"></div>`;
      const base = `class="inp ft-form" data-k="${f.k}" id="f_${f.k}"`;
      let inp;
      if (f.t === "textarea") inp = `<textarea ${base} rows="${Math.max(2, String(v).split("\n").length)}" style="width:100%;resize:vertical;overflow:hidden">${esc(v)}</textarea>`;
      else if (f.t === "select") {
        const o = f.o.includes(v) || !v ? f.o : [...f.o, v];
        inp = `<select ${base}><option value=""></option>${o.map((x) => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
      } else if (f.t === "date") inp = `<input type="date" ${base} value="${esc(v)}">`;
      else if (f.t === "int") inp = `<input type="number" min="0" ${base} value="${esc(v)}">`;
      else if (f.t === "num") inp = `<input type="text" inputmode="decimal" ${base} value="${esc(v)}" autocomplete="off">`;
      else if (f.k === "gsm_no") inp = `<input type="tel" ${base} data-mask="phone" value="${esc(fmtPhone(v))}" placeholder="+90 (5XX) XXX XX XX" autocomplete="off">`;
      else inp = `<input type="text" ${base} value="${esc(v)}" autocomplete="off">`;
      return `<div class="fld ${f.w || f.t === "textarea" ? "wide" : ""}"><label class="fl" for="f_${f.k}">${esc(f.l)}${f.req ? " *" : ""}</label>${inp}</div>`;
    }
    tenure() {
      const a = this.rec.ise_baslama_tarihi;
      if (!a) return "";
      const b = this.rec.ayrilis_tarihi || todayIso();
      const months = Math.max(0, Math.round(daysBetween(a, b) / 30.4375));
      const txt = (m) => `${Math.floor(m / 12)} yıl ${m % 12} ay`;
      const c = this.rec.bolume_baslama_tarihi;
      const cm = c ? Math.max(0, Math.round(daysBetween(c, b) / 30.4375)) : null;
      return `<div class="tenure"><span>Şirket kıdemi: <b>${txt(months)}</b></span>${cm != null ? `<span>Bölümde: <b>${txt(cm)}</b></span>` : ""}</div>`;
    }
    historyPanel() {
      const rows = this.c.repo.history(this.id);
      if (!rows.length) return '<p class="muted">Bu kayıt için değişiklik geçmişi yok.</p>';
      return `<div class="hist"><table class="grid-t mini"><thead><tr><th>Tarih</th><th>İşlem</th><th>Alan</th><th>Eski değer</th><th>Yeni değer</th><th>Sebep</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r.tarih_saat)}</td><td>${esc(r.islem)}</td><td>${esc(r.alan)}</td><td>${esc((r.eski_deger || "").slice(0, 80))}</td><td>${esc(r.yeni_deger || "")}</td><td>${esc(r.sebep || "")}</td></tr>`).join("")}</tbody></table></div>`;
    }
    async pickPhoto(file) {
      if (!file) return;
      const bad = checkPhotoFile(file);
      if (bad) return toast(bad, "err");
      try {
        this.collect();
        const bytes = await cropPhoto(file);
        if (!bytes) return;
        this.photoChange = bytes;
        this.photoTmp = URL.createObjectURL(new Blob([this.photoChange], { type: "image/jpeg" }));
        this.touched = true;
        this.render();
      } catch (e) {
        toast(e.message, "err");
      }
    }
    onClick(e) {
      const { mask, bus } = this.c;
      const t = e.target;
      if (t.closest("[data-bg]")) {
        this.belge.click(e);
        return;
      }
      const tab = t.closest("[data-tab]");
      if (tab) {
        if (this.mode === "edit") this.collect();
        this.tab = +tab.dataset.tab;
        this.render();
        return;
      }
      const rv = t.closest("[data-reveal]");
      if (rv) {
        mask.reveal(this.id, rv.dataset.reveal, this.rec.sicil_no);
        this.render();
        return;
      }
      const a = t.closest("[data-act]");
      if (!a) return;
      const act = a.dataset.act;
      if (act === "close") this.requestClose();
      else if (act === "edit") {
        mask.revealAll(this.id, this.rec.sicil_no);
        this.mode = "edit";
        if (this.tab === 6) this.tab = 1;
        this.form = { ...this.rec };
        this.touched = false;
        this.sebep = "";
        this.render();
      } else if (act === "cancel") {
        if (!this.id) return this.requestClose();
        this.formOrg = void 0;
        this.mode = "view";
        this.photoChange = void 0;
        this.errBox = "";
        this.touched = false;
        this.render();
      } else if (act === "rmphoto") {
        this.collect();
        this.photoChange = null;
        this.touched = true;
        this.render();
      } else if (act === "print" || act === "word") this.output(act);
      else if (act === "save") this.save();
      else if (act === "del") this.del();
      else if (act === "depart") this.depart();
      else if (act === "infoReq") bus.emit("info:request", { personId: this.id, onDone: () => this.id && this.render() });
      else if (act === "reqProcess") bus.emit("info:process", { reqId: +t.closest("[data-rid]").dataset.rid, onDone: () => this.id && (this.rec = this.c.repo.get(this.id) || this.rec, this.render()) });
      else if (act === "reqRemind") bus.emit("info:remind", { reqId: +t.closest("[data-rid]").dataset.rid, onDone: () => this.id && this.render() });
    }
    // Açık bilgi talepleri şeridi
    reqStrip() {
      const L = this.c.requests.openFor(this.id);
      if (!L.length) return "";
      return `<div class="bt-strip">${L.map((q) => {
        const tur = { yeni: "Yeni personel bilgi formu", eksik: "Eksik bilgi talebi", guncelle: "Bilgi güncelleme talebi" }[q.tur] || "Bilgi talebi";
        const dur = q.state === "yanit" ? "<b>yanıt geldi</b> — işlenmeyi bekliyor" : q.state === "gecti" ? `<b class="bt-late">süresi ${Math.abs(q.kalan)} gün önce geçti</b>` : `${fmtDate(q.son_tarih)} tarihine kadar (${q.kalan} gün)`;
        return `<div class="bt-sr" data-rid="${q.id}"><span>📨 ${tur} · ${q.keys.length} alan · ${dur}</span><span>${q.state === "yanit" ? '<button class="btn btn-sm btn-primary" data-act="reqProcess" data-need="edit" type="button">Yanıtı işle</button>' : '<button class="btn btn-sm" data-act="reqProcess" data-need="edit" type="button">Yanıtı yükle</button><button class="btn btn-sm" data-act="reqRemind" data-need="edit" type="button">Hatırlat</button>'}</span></div>`;
      }).join("")}</div>`;
    }
    // Yazdır/PDF ve Word çıktısı. Hassas alanlar yalnızca yetkili rol seçtiyse açık yazılır; her çıktı günlüğe girer.
    async output(kind2) {
      const { repo, org, fonts, access, audit } = this.c;
      const sens = !!this.modal.foot.querySelector("#prSens")?.checked && access.can("exportSensitive");
      const m = cardModel({ rec: this.rec, photo: repo.getPhoto(this.id), logo: fonts.getLogo(), org, sensitive: sens, sg: this.c.sgroups });
      const who = ROLES[access.role] || "";
      const html = cardHtml(m, { who, wm: fonts.wm() }), word = kind2 === "word";
      previewOutput({ title: `Özlük kartı — ${this.rec.adi_soyadi}`, html, confirmLabel: word ? "Word’e aktar" : "Yazdır / PDF", note: sens ? "Hassas alanlar bu çıktıya DAHİL edilmiştir." : "Hassas alanlar maskeli basılır.", onConfirm: async () => {
        audit.log("Dışa aktarma", `Özlük kartı ${word ? "Word’e aktarıldı" : "yazdırıldı/PDF"}: ${this.rec.sicil_no} ${this.rec.adi_soyadi}${sens ? " — HASSAS ALANLAR DAHİL" : ""}`, this.id);
        if (word) download(wordBlob(m, { who }), `Ozluk_${String(this.rec.sicil_no).replace(/[^\w-]/g, "_")}.doc`);
        else await printHtml(html);
      } });
    }
    async save() {
      const { repo } = this.c;
      this.collect();
      const v = repo.validate(this.form, this.id);
      const sgx = this.c.sgroups, srec = this.scopeRec();
      for (const f of FIELDS) if (f.custom && f.req && sgx.applies(f.k, srec) && !String(this.form[f.k] ?? "").trim()) v.errors.push({ k: f.k, msg: `${f.l} zorunlu` });
      if (v.errors.length) {
        this.errBox = `<div class="errbox" role="alert"><b>Kaydedilemedi:</b><ul>${v.errors.map((x) => `<li>${esc(x.msg)}</li>`).join("")}</ul></div>`;
        this.tab = FIELD_MAP[v.errors[0].k].tab || 1;
        this.render();
        this.root.querySelector(`#f_${v.errors[0].k}`)?.focus();
        return;
      }
      try {
        if (this.id) {
          const n = repo.update(this.id, this.form, { photo: this.photoChange, sebep: (this.sebep || "").trim() || null, org: this.formOrg });
          this.formOrg = void 0;
          this.rec = repo.get(this.id);
          this.mode = "view";
          this.touched = false;
          this.errBox = "";
          this.photoChange = void 0;
          const b = repo.getPhoto(this.id);
          if (this.photoUrl) URL.revokeObjectURL(this.photoUrl);
          this.photoUrl = b ? URL.createObjectURL(new Blob([b], { type: "image/jpeg" })) : null;
          this.render();
          toast(n ? `Kaydedildi (${n} değişiklik)` : "Değişiklik yok");
        } else {
          const id = await repo.create(this.form, { photo: this.photoChange || null, org: this.formOrg ?? null });
          this.touched = false;
          this.modal.close();
          toast("Personel eklendi");
          this.open(id);
        }
        v.warnings.forEach((w) => toast(w, "warn"));
      } catch (e) {
        console.error(e);
        toast("Kayıt hatası: " + e.message, "err");
      }
    }
    // Ayrılış kaydı: kayıt silinmez, "Ayrıldı" durumuna geçer ve "Ayrılış bilgileri" sekmesi açılır
    depart() {
      const { repo } = this.c;
      const today = todayIso();
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-ok type="button">Ayrılışı kaydet</button>';
      const m = openModal({ title: "Ayrılış kaydı", width: 520, footer: foot, content: `<p><b>${esc(this.rec.adi_soyadi)}</b> ayrıldı olarak işaretlenecek; kayıt silinmez, listede “Ayrılan” olarak kalır.</p>
      <label class="fl" for="dpD">Ayrılış tarihi *</label><input id="dpD" type="date" class="inp ft-form" style="width:100%" value="${today}">
      <label class="fl mt-2" for="dpN">Ayrılış nedeni</label><textarea id="dpN" class="inp ft-form" rows="3" style="width:100%" placeholder="Örn: İstifa, emeklilik, nakil"></textarea><div class="errtxt" id="dpE"></div>` });
      foot.querySelector("[data-x]").onclick = () => m.close();
      foot.querySelector("[data-ok]").onclick = () => {
        const d = m.el.querySelector("#dpD").value, n = m.el.querySelector("#dpN").value.trim();
        if (!d) {
          m.el.querySelector("#dpE").textContent = "Ayrılış tarihini girin";
          return;
        }
        try {
          repo.update(this.id, { ayrilis_tarihi: d, ayrilis_nedeni: n }, { sebep: "Ayrılış kaydı" });
          this.rec = repo.get(this.id);
          this.form = { ...this.rec };
          this.tab = 8;
          m.close();
          this.render();
          toast("Ayrılış kaydedildi");
        } catch (e) {
          m.el.querySelector("#dpE").textContent = e.message;
        }
      };
    }
    async del() {
      const r = await confirmDialog({ title: "Personel kaydı silinsin mi?", message: `<p><b>${esc(this.rec.adi_soyadi)}</b> (sicil ${esc(this.rec.sicil_no)}) kalıcı olarak silinecek. Silinen kaydın özeti işlem geçmişinde saklanır ama fotoğraf geri getirilemez.</p><p>Personel ayrıldıysa silmek yerine ayrılış tarihini girmeniz önerilir.</p>`, buttons: [...this.rec.durum === "ayrilan" ? [] : [{ id: "depart", label: "Ayrılış olarak kaydet (önerilen)", kind: "primary" }], { id: "del", label: "Kalıcı olarak sil", kind: "danger" }, { id: null, label: "Vazgeç", kind: "primary" }] });
      if (r === "depart") return this.depart();
      if (r !== "del") return;
      try {
        this.c.repo.remove(this.id);
        this.touched = false;
        this.modal.close();
        toast("Kayıt silindi");
      } catch (e) {
        toast("Silme hatası: " + e.message, "err");
      }
    }
  };

