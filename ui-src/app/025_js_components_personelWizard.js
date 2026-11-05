  // src/js/components/personelWizard.js
  var BASE_STEPS = [
    { id: 1, l: "Kişisel bilgiler", keys: ["foto", "tc", "ad", "soyad", "dogum"], x: ["kan_grubu", "medeni_durum", "cocuk_sayisi", "kronik_rahatsizlik"] },
    { id: 2, l: "İletişim bilgileri", keys: ["tel", "mail"], x: ["e_mail_int", "dahili", "ev_adresi", "acil_durumda"] },
    { id: 3, l: "Şirket / iş bilgileri", keys: ["sicil", "org", "unvan", "ise"], x: ["bolume_baslama_tarihi", "asel_deneyimi"] },
    { id: 4, l: "Eğitim ve deneyim", keys: [], x: ["lise", "lisans", "yuksek_lisans"], note: "Bu adımdaki tüm alanlar isteğe bağlıdır; sonradan özlük kartından da doldurulabilir." },
    { id: 5, l: "Savunma sanayii ve güvenlik", keys: [], x: ["msb_no", "msb_st", "nato_klerans", "pasaport_no", "pasaport_gs", "aktif_vize_drm"], note: "İsteğe bağlı: MSB numarası vb. yeni personelde genellikle henüz yoktur, boş bırakabilirsiniz (daha sonra “MSB takibi” uyarılarında görünür)." },
    { id: 6, l: "Bilişim ve finans", keys: [], x: ["kullanici_adi", "sap_ka", "masraf_yeri", "ana_hesap", "internet_pc", "intranet_pc"], note: "Kullanıcı adı, masraf yeri ve ana hesap zorunludur; SAP KA ile PC varlık kodları isteğe bağlıdır." }
  ];
  var TAB_STEP = { 1: 2, 2: 1, 3: 5, 4: 4, 5: 6 };
  function buildSteps() {
    const steps = BASE_STEPS.map((s) => ({ ...s, x: s.x.filter((k) => FIELD_MAP[k]) })), custom = FIELDS.filter((f) => f.custom), extra = [];
    // Standart alanın yeri Ayarlar'dan değiştirildiyse sihirbazda da o adıma taşınır
    for (const k of Object.keys(STD_VIEW.ad)) {
      const tab = STD_VIEW.ad[k]?.tab, to = TAB_STEP[tab], f = FIELD_MAP[k];
      if (!tab || !to || !f) continue;
      const from = steps.find((s) => s.x.includes(k));
      if (!from || from.id === to) continue;
      from.x = from.x.filter((x) => x !== k);
      steps[to - 1].x.push(k);
    }
    for (const f of custom) {
      const i = TAB_STEP[f.tab];
      if (i) steps[i - 1].x.push(f.k);
      else extra.push(f.k);
    }
    if (extra.length) steps.push({ id: steps.length + 1, l: "Ek bilgiler", keys: [], x: extra, note: "Kurumunuzun eklediği özel alanlar. * ile işaretliler zorunludur." });
    return steps;
  }
  var XREQ_BASE = { kullanici_adi: "Kullanıcı adı", masraf_yeri: "Masraf yeri", ana_hesap: "Ana hesap" };
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PersonelWizard = class {
    constructor(ctx) {
      this.c = ctx;
    }
    open(onSaved) {
      this.onSaved = onSaved;
      this.steps = buildSteps();
      this.xkeys = this.steps.flatMap((s) => s.x);
      this.xreq = { ...XREQ_BASE, ...Object.fromEntries(FIELDS.filter((f) => f.custom && f.req).map((f) => [f.k, f.l])) };
      this.step = 1;
      this.shown = /* @__PURE__ */ new Set();
      this.visited = /* @__PURE__ */ new Set([1]);
      this.f = { tc: "", ad: "", soyad: "", dogum: "", tel: "", mail: "", sicil: "", unvan: "", ise: "", bolum: "", ...Object.fromEntries(this.xkeys.map((k) => [k, ""])) };
      this.org = null;
      this.photo = null;
      this.photoUrl = null;
      this.picker = null;
      this.saving = false;
      this.useSchema = this.c.org.size > 0;
      this.modal = openModal({
        title: "Yeni personel",
        width: 760,
        cls: "modal-wiz",
        content: '<div class="wiz-root"></div>',
        onRequestClose: () => this.requestClose(),
        onClose: () => {
          this.picker?.destroy();
          if (this.photoUrl) URL.revokeObjectURL(this.photoUrl);
        }
      });
      this.root = this.modal.body.querySelector(".wiz-root");
      this.root.addEventListener("input", (e) => this.onInput(e));
      this.root.addEventListener("change", (e) => this.onChange(e));
      this.root.addEventListener("focusout", (e) => this.onBlur(e));
      this.root.addEventListener("click", (e) => this.onClick(e));
      this.modal.foot.onclick = (e) => this.onClick(e);
      this.render();
    }
    dirty() {
      return Object.values(this.f).some((v) => v) || this.photo || this.org != null;
    }
    async requestClose() {
      if (this.saving) return;
      if (this.dirty()) {
        const r = await confirmDialog({ title: "Kayıt tamamlanmadı", message: "<p>Girdiğiniz bilgiler kaydedilmedi. Kapatırsanız kaybolur.</p>", buttons: [{ id: "stay", label: "Forma dön", kind: "primary" }, { id: "close", label: "Bilgileri at ve kapat", kind: "danger" }] });
        if (r !== "close") return;
      }
      this.modal.close();
    }
    // ---- Doğrulama: her alan {err, warn} döndürür
    check(k) {
      const f = this.f, repo = this.c.repo, today = todayIso(), none = { err: "", warn: "" };
      const E = (err) => ({ err, warn: "" }), W3 = (warn) => ({ err: "", warn });
      switch (k) {
        case "foto":
          return this.photo ? none : E(`Profil fotoğrafı zorunludur (.jpg, .jpeg veya .png, en fazla ${RULES.fotoMB} MB)`);
        case "tc": {
          const t = f.tc;
          if (!t) return E("TC kimlik numarası zorunludur");
          if (t.length < 11) return E(`TC kimlik numarası 11 haneli olmalıdır (${t.length}/11)`);
          if (!tcChecksumOk(t)) return E("Geçerli bir TC Kimlik Numarası giriniz");
          const d = repo.byTc(t);
          return d ? E(`Bu TC kimlik no ile kayıtlı personel var: ${d.adi_soyadi} (sicil ${d.sicil_no})`) : none;
        }
        case "ad":
        case "soyad": {
          const v = f[k], l = k === "ad" ? "Ad" : "Soyad";
          if (!v.trim()) return E(`${l} zorunludur`);
          if (!NAME_RE.test(v.trim()) || v.trim().length < 2) return E(`${l} yalnızca harf içermeli (en az 2 karakter)`);
          return none;
        }
        case "dogum": {
          if (!f.dogum) return E("Doğum tarihi zorunludur");
          const iso = toIso(f.dogum);
          if (!iso) return E("Geçerli bir doğum tarihi giriniz (GG/AA/YYYY)");
          if (iso > addYears(today, -RULES.yeniYasMin)) return E(`Personel en az ${RULES.yeniYasMin} yaşında olmalıdır`);
          if (iso < addYears(today, -RULES.dogumMaxYas)) return E("Doğum tarihi geçerli görünmüyor");
          return iso < addYears(today, -RULES.yasMax) ? W3(`Doğum tarihi ${RULES.yasMax} yaşından büyük görünüyor; kontrol edin`) : none;
        }
        case "tel": {
          if (!f.tel) return E("Telefon numarası zorunludur");
          const d = phoneFromInput(f.tel);
          if (d.length && d[0] !== "5") return E("Cep telefonu 5 ile başlamalıdır: +90 (5XX) XXX XX XX");
          return phoneOk(f.tel) ? none : E("Telefon numarası eksik: +90 (5XX) XXX XX XX");
        }
        case "mail":
          return !f.mail ? E("E-posta zorunludur") : EMAIL_RE.test(f.mail) ? none : E("Geçerli bir e-posta adresi giriniz (ornek@sirket.com)");
        case "sicil": {
          const s = f.sicil.trim();
          if (!s) return E("Sicil no zorunludur");
          if (FIELD_MAP.sicil_no?.t === "num" && !/^[0-9.,]+$/.test(s)) return E("Sicil no yalnızca rakamlardan oluşmalıdır");
          const d = repo.bySicil(s);
          return d ? E(`Bu sicil no başka bir kayıtta var: ${d.adi_soyadi}`) : none;
        }
        case "org":
          return this.useSchema ? this.org != null ? none : E("Departman / pozisyon seçiniz (organizasyon şemasından)") : f.bolum.trim() ? none : E("Departman / pozisyon zorunludur");
        case "kullanici_adi":
        case "masraf_yeri":
        case "ana_hesap":
          return String(f[k]).trim() ? none : E(`${this.xreq[k]} zorunludur`);
        case "e_mail_int":
          return !f.e_mail_int || EMAIL_RE.test(f.e_mail_int) ? none : E("Geçerli bir e-posta adresi giriniz (ornek@sirket.com)");
        case "cocuk_sayisi":
          return f.cocuk_sayisi === "" || /^\d+$/.test(String(f.cocuk_sayisi)) && +f.cocuk_sayisi <= 30 ? none : E("Çocuk sayısı 0 ile 30 arasında bir sayı olmalıdır");
        case "bolume_baslama_tarihi": {
          if (!f.bolume_baslama_tarihi) return none;
          const iso = toIso(f.bolume_baslama_tarihi), ise = toIso(f.ise);
          if (!iso) return E("Geçerli bir tarih giriniz (GG/AA/YYYY)");
          return ise && iso < ise ? W3("Bölüme başlama tarihi işe başlamadan önce görünüyor; doğru mu?") : none;
        }
        case "ayrilis_tarihi": {
          if (!f.ayrilis_tarihi) return none;
          const iso = toIso(f.ayrilis_tarihi), ise = toIso(f.ise);
          if (!iso) return E("Geçerli bir tarih giriniz (GG/AA/YYYY)");
          return ise && iso < ise ? E("Ayrılış tarihi işe başlama tarihinden önce olamaz") : W3("Ayrılış tarihi girildiği için kayıt “Ayrıldı” olarak açılır");
        }
        case "msb_st":
        case "pasaport_gs":
          return !f[k] || toIso(f[k]) ? none : E("Geçerli bir tarih giriniz (GG/AA/YYYY)");
        case "unvan":
          return !f.unvan.trim() || NAME_RE.test(f.unvan.trim()) ? none : E("Unvan yalnızca harf içermelidir");
        case "ise": {
          if (!f.ise) return E("İşe başlama tarihi zorunludur");
          const iso = toIso(f.ise);
          if (!iso) return E("Geçerli bir tarih giriniz (GG/AA/YYYY)");
          const dg = toIso(f.dogum);
          if (dg && iso <= dg) return E("İşe başlama tarihi doğum tarihinden sonra olmalıdır");
          if (iso > addYears(today, 1)) return W3("İşe başlama tarihi bir yıldan fazla ileride; doğru mu?");
          if (iso < addYears(today, -45)) return W3("İşe başlama tarihi 45 yıldan eski görünüyor; doğru mu?");
          if (dg && iso < addYears(dg, RULES.yeniYasMin)) return W3(`İşe başlangıçta ${RULES.yeniYasMin} yaşından küçük görünüyor; doğru mu?`);
          return none;
        }
      }
      const cf = FIELD_MAP[k];
      if (cf?.custom) {
        const v = String(f[k] ?? "").trim();
        if (!v) return cf.req ? E(`${cf.l} zorunludur`) : none;
        if (cf.t === "num" && isNaN(Number(v.replace(",", ".")))) return E(`${cf.l} sayı olmalıdır`);
        if (cf.t === "date" && !toIso(v)) return E("Geçerli bir tarih giriniz (GG/AA/YYYY)");
      }
      return none;
    }
    // Alan görünürlüğü: yeni personel aktif sayılır; durum grubu üyeliği seçilen birime göre belirlenir
    xApplies(k) {
      return this.c.sgroups.applies(k, { org_id: this.useSchema ? this.org : null, ayrilis_tarihi: "" });
    }
    vx(st) {
      return st.x.filter((k) => this.xApplies(k));
    }
    stepKeys(i) {
      return [...this.steps[i - 1].keys, ...this.vx(this.steps[i - 1])];
    }
    stepErrors(i) {
      return this.stepKeys(i).filter((k) => this.check(k).err);
    }
    firstBad() {
      for (const s of this.steps) {
        const b = this.stepErrors(s.id);
        if (b.length) return { step: s.id, key: b[0] };
      }
      return null;
    }
    // ---- Görünüm
    field(k, label, input, hint = "") {
      return `<div class="wf" data-wf="${k}"><label class="fl" for="w_${k}">${label}</label>${input}${hint ? `<div class="wf-hint">${hint}</div>` : ""}<div class="wf-msg" id="m_${k}" role="alert"></div></div>`;
    }
    inp(k, { type = "text", ph = "", extra = "" } = {}) {
      return `<input id="w_${k}" data-w="${k}" type="${type}" class="inp ft-form" value="${esc(this.f[k])}" placeholder="${esc(ph)}" autocomplete="off" ${extra}>`;
    }
    xfield(k) {
      const d = FIELD_MAP[k], v = this.f[k] ?? "", base = `id="w_${k}" data-w="${k}" class="inp ft-form"`;
      const lockV = ["ana_hesap", "masraf_yeri"].includes(k) && this.useSchema && this.org != null && this.c.org.get(this.org) ? this.c.org.effective(this.org)[k] : "";
      let inp;
      if (lockV) inp = `<input type="text" ${base} value="${esc(lockV)}" readonly tabindex="-1" style="background:rgba(100,116,139,.12)" title="Organizasyon şemasındaki birimden gelir">`;
      else if (d.t === "textarea") inp = `<textarea ${base} rows="3">${esc(v)}</textarea>`;
      else if (d.t === "select") inp = `<select ${base}><option value=""></option>${d.o.map((x) => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
      else if (d.t === "date") inp = `<input type="date" ${base} value="${esc(v)}">`;
      else if (d.t === "int") inp = `<input type="number" min="0" max="30" ${base} value="${esc(v)}">`;
      else if (d.t === "num") inp = `<input type="text" inputmode="decimal" ${base} value="${esc(v)}" autocomplete="off">`;
      else inp = `<input type="text" ${base} value="${esc(v)}" autocomplete="off">`;
      return `<div class="wf ${(d.w !== void 0 ? d.w : d.t === "textarea") ? "wide" : ""}" data-wf="${k}"><label class="fl" for="w_${k}">${esc(d.l)}${this.xreq[k] ? " *" : ""}</label>${inp}<div class="wf-msg" id="m_${k}" role="alert"></div></div>`;
    }
    xpanel() {
      const st = this.steps[this.step - 1];
      const vx = this.vx(st);
      return `${st.note && vx.length ? `<p class="wiz-note">${esc(st.note)}</p>` : ""}${vx.length ? `<div class="wgrid ${st.keys.length ? "wx" : ""}">${vx.map((k) => this.xfield(k)).join("")}</div>` : !st.keys.length ? '<p class="wiz-note">Bu adımda, seçtiğiniz birim için doldurulacak alan yok.</p>' : ""}`;
    }
    panel() {
      return this.mainPanel() + (this.steps[this.step - 1].keys.length && this.vx(this.steps[this.step - 1]).length ? '<div class="wiz-sub">Diğer bilgiler (isteğe bağlı)</div>' : "") + this.xpanel();
    }
    mainPanel() {
      if (!this.steps[this.step - 1].keys.length) return "";
      const today = todayIso();
      if (this.step === 1) return `<div class="wiz-photo wf" data-wf="foto"><div class="wiz-ph">${this.photoUrl ? `<img src="${this.photoUrl}" alt="Profil fotoğrafı">` : "<span>Fotoğraf yok</span>"}</div>
        <div><label class="btn" id="w_foto" tabindex="0">${this.photoUrl ? "Fotoğrafı değiştir" : "Fotoğraf seç *"}<input type="file" id="photoIn" accept="${PHOTO_ACCEPT}" hidden></label>
        <div class="wf-hint">.jpg, .jpeg, .png · en fazla ${RULES.fotoMB} MB · seçince kırpma penceresi açılır</div><div class="wf-msg" id="m_foto" role="alert"></div></div></div>
      <div class="wgrid">${this.field("tc", "TC kimlik numarası *", this.inp("tc", { ph: "11 haneli", extra: 'inputmode="numeric" maxlength="11"' }))}
      ${this.field("dogum", "Doğum tarihi *", this.inp("dogum", { type: "date", extra: `min="${addYears(today, -RULES.dogumMaxYas)}" max="${addYears(today, -RULES.yeniYasMin)}"` }), `En az ${RULES.yeniYasMin} yaşında olmalı`)}
      ${this.field("ad", "Ad *", this.inp("ad", { ph: "Ahmet" }))}${this.field("soyad", "Soyad *", this.inp("soyad", { ph: "Yılmaz" }))}</div>`;
      if (this.step === 2) return `<div class="wgrid">${this.field("tel", "Telefon (cep) *", this.inp("tel", { type: "tel", ph: "+90 (5XX) XXX XX XX", extra: 'inputmode="tel"' }))}
      ${this.field("mail", "E-posta *", this.inp("mail", { type: "email", ph: "ornek@sirket.com" }))}</div>`;
      return `<div class="wgrid">${this.field("sicil", "Sicil no *", this.inp("sicil"))}
      ${this.field("ise", "İşe başlama tarihi *", this.inp("ise", { type: "date" }))}
      <div class="wf wide" data-wf="org"><label class="fl">Departman / pozisyon *</label>${this.useSchema ? '<div data-orgfield id="w_org"></div>' : this.inp("bolum", { ph: "Organizasyon şeması tanımlı değil; serbest metin" })}
        <div class="wf-msg" id="m_org" role="alert"></div></div>
      ${FIELD_MAP.unvan ? this.field("unvan", "Unvan (isteğe bağlı)", this.inp("unvan")) : ""}</div>`;
    }
    render() {
      this.picker?.destroy();
      this.picker = null;
      const last = this.step === this.steps.length;
      this.root.innerHTML = `<ol class="wiz-steps">${this.steps.map((s) => {
        const ok = this.visited.has(s.id) && s.id !== this.step && !this.stepErrors(s.id).length;
        return `<li><button type="button" class="wiz-step" data-go="${s.id}" aria-current="${s.id === this.step ? "step" : "false"}" data-done="${ok}"><b>${ok ? "✓" : s.id}</b> ${esc(s.l)}</button></li>`;
      }).join("")}</ol>
      <div class="wiz-sum" id="wizSum" role="alert" hidden></div><div class="wiz-body">${this.panel()}</div>
      <p class="muted sm mt-2">* zorunlu alan</p>${this.step === 1 ? '<p class="mt-2"><button class="lnk" data-w-act="quick" type="button">Yalnızca temel bilgileri gir, gerisini personelden iste →</button></p>' : ""}`;
      this.modal.foot.innerHTML = `<button class="btn" data-w-act="cancel" type="button">Vazgeç</button><div class="grow"></div>${this.step > 1 ? '<button class="btn" data-w-act="back" type="button">‹ Geri</button>' : ""}${!last && this.step >= 3 ? '<button class="btn" data-w-act="save" type="button" title="Zorunlu bilgiler tamamsa kalan isteğe bağlı adımları atlayıp kaydeder">Kaydet</button>' : ""}<button class="btn btn-primary" data-w-act="${last ? "save" : "next"}" type="button">${last ? "Kaydet" : "İleri ›"}</button>`;
      if (this.useSchema && this.step === 3) {
        const h = this.root.querySelector("[data-orgfield]");
        this.picker = new OrgPicker(this.c, h, { value: this.org, allLabel: "— Seçiniz —", onChange: (v) => {
          this.org = typeof v === "number" ? v : null;
          this.shown.add("org");
          this.paint("org");
          if (this.org != null) {
            const ef = this.c.org.effective(this.org), au = this.autoCode || (this.autoCode = {});
            for (const k of ["ana_hesap", "masraf_yeri"]) if (ef[k]) this.f[k] = au[k] = ef[k];
          }
          if (this.steps.some((s) => s.x.some((k) => FIELD_SCOPE[k]))) setTimeout(() => this.render(), 0);
        } });
      }
      for (const k of this.stepKeys(this.step)) if (this.shown.has(k)) this.paint(k);
    }
    // Tek alanın hata/uyarı durumunu günceller
    paint(k) {
      const wf = this.root.querySelector(`[data-wf="${k}"]`);
      if (!wf) return;
      const r = this.check(k), shown = this.shown.has(k), msg = wf.querySelector(".wf-msg");
      wf.classList.toggle("wf-err", shown && !!r.err);
      wf.classList.toggle("wf-warn", shown && !r.err && !!r.warn);
      if (msg) msg.textContent = shown ? r.err || r.warn : "";
      const el = wf.querySelector("input[data-w]");
      if (el) el.setAttribute("aria-invalid", String(shown && !!r.err));
    }
    focusKey(k) {
      (this.root.querySelector(`#w_${k}`) || this.root.querySelector(`[data-wf="${k}"] input, [data-wf="${k}"] button`))?.focus();
    }
    // ---- Olaylar
    onInput(e) {
      const el = e.target, k = el.dataset.w;
      if (!k) return;
      let v = el.value;
      if (k === "tc") {
        v = v.replace(/\D/g, "").slice(0, 11);
        if (v !== el.value) el.value = v;
      } else if (k === "ad" || k === "soyad" || k === "unvan") {
        const n = stripNameChars(v);
        if (n !== v) {
          el.value = n;
          v = n;
        }
      } else if (k === "tel") {
        const p = phonePartial(phoneFromInput(v));
        el.value = p;
        v = p;
      } else if (k === "mail") v = v.trim();
      this.f[k] = v;
      if (k === "dogum") {
        if (this.shown.has("ise")) this.paint("ise");
      }
      if (this.shown.has(k) || k === "tc" && v.length === 11 || k === "tel" && phoneFromInput(v).length === 10) {
        this.shown.add(k);
        this.paint(k);
      } else if (this.shown.has(k)) this.paint(k);
    }
    onChange(e) {
      const el = e.target;
      if (el.id === "photoIn") {
        const file = el.files[0];
        el.value = "";
        this.pickPhoto(file);
        return;
      }
      if (el.tagName === "SELECT" && el.dataset.w) {
        this.f[el.dataset.w] = el.value;
        return;
      }
      if (el.type === "date") {
        this.shown.add(el.dataset.w);
        this.paint(el.dataset.w);
        if (el.dataset.w === "dogum" && this.shown.has("ise")) this.paint("ise");
      }
    }
    onBlur(e) {
      const el = e.target, k = el.dataset?.w;
      if (!k) return;
      if (k === "ad" || k === "soyad" || k === "unvan") {
        const t = titleTr(el.value);
        el.value = t;
        this.f[k] = t;
      }
      this.shown.add(k);
      this.paint(k);
    }
    async pickPhoto(file) {
      if (!file) return;
      this.shown.add("foto");
      const bad = checkPhotoFile(file);
      if (bad) {
        this.photoErr = bad;
        this.paint("foto");
        this.root.querySelector("#m_foto").textContent = bad;
        this.root.querySelector("[data-wf=foto]").classList.add("wf-err");
        toast(bad, "err");
        return;
      }
      try {
        const bytes = await cropPhoto(file);
        if (!bytes) return;
        this.photo = bytes;
        if (this.photoUrl) URL.revokeObjectURL(this.photoUrl);
        this.photoUrl = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
        this.photoErr = "";
        this.render();
      } catch (err) {
        toast(err.message, "err");
      }
    }
    onClick(e) {
      const g = e.target.closest("[data-go]");
      if (g) return this.go(+g.dataset.go);
      const a = e.target.closest("[data-w-act]")?.dataset.wAct;
      if (!a) return;
      if (a === "cancel") this.requestClose();
      else if (a === "back") this.go(this.step - 1);
      else if (a === "next") this.go(this.step + 1);
      else if (a === "save") this.save();
      else if (a === "quick") {
        const cb = this.onSaved;
        this.saving = false;
        this.modal.close();
        this.c.bus.emit("info:quick", { onSaved: cb });
      }
    }
    // Geriye serbest; ileriye giderken aradaki adımlar doğrulanır, eksik varsa o adımda kırmızıyla durur ve odaklanır
    go(n) {
      if (n < 1 || n > this.steps.length || n === this.step) return;
      if (n > this.step) for (let s = this.step; s < n; s++) {
        const bad = this.stepErrors(s);
        if (bad.length) return this.reveal(s, bad);
      }
      this.step = n;
      this.visited.add(n);
      this.hideSum();
      this.render();
    }
    reveal(step, bad) {
      this.step = step;
      this.visited.add(step);
      this.stepKeys(step).forEach((k) => this.shown.add(k));
      this.render();
      const s = this.root.querySelector("#wizSum");
      s.hidden = false;
      s.textContent = `Lütfen kırmızı ile işaretli ${bad.length} alanı düzeltin.`;
      this.focusKey(bad[0]);
    }
    hideSum() {
      const s = this.root?.querySelector("#wizSum");
      if (s) s.hidden = true;
    }
    async save() {
      if (this.saving) return;
      const bad = this.firstBad();
      if (bad) return this.reveal(bad.step, this.stepErrors(bad.step));
      const f = this.f, repo = this.c.repo;
      const d = { sicil_no: f.sicil.trim(), adi_soyadi: `${titleTr(f.ad)} ${titleTr(f.soyad)}`, tc_kimlik_no: f.tc, dogum_tarihi: toIso(f.dogum), ise_baslama_tarihi: toIso(f.ise), gsm_no: f.tel, e_mail: f.mail.toLowerCase(), unvan: titleTr(f.unvan) || null, cocuk_sayisi: 0 };
      if (!this.useSchema) d.bolum = f.bolum.trim();
      for (const k of this.xkeys) {
        if (!this.xApplies(k)) continue;
        const v = String(f[k] ?? "").trim();
        if (v !== "") d[k] = v;
      }
      this.saving = true;
      try {
        const id = await repo.create(d, { photo: this.photo, org: this.useSchema ? this.org : null });
        this.modal.close();
        toast(`Personel eklendi: ${d.adi_soyadi}`);
        this.onSaved?.(id);
      } catch (err) {
        this.saving = false;
        console.error(err);
        toast("Kayıt hatası: " + err.message, "err");
      }
    }
  };

