  // src/js/components/quickPerson.js
  // Hızlı kayıt: yalnızca temel bilgiler girilir, gerisi personelden Excel formuyla istenir
  var QuickPersonDialog = class {
    constructor(ctx) {
      this.c = ctx;
    }
    // prefill: {ad, soyad, sicil, mail} (liste kontrolünden)
    open(onSaved, prefill) {
      const { requests, access } = this.c;
      if (!access.can("edit")) return toast("Bu işlem için yetkiniz yok", "warn");
      this.onSaved = onSaved;
      this.photo = null;
      const due = btAddDays(btToday(), requests.ayar().gun);
      const body = `<div class="bt-dlg"><p class="muted sm">Yalnızca temel bilgileri girin. Kayıt “bilgi bekleniyor” durumunda açılır; personele tüm alanları içeren Excel formu Outlook taslağı olarak hazırlanır. Form dönünce yanıtı işleyerek kartı tamamlarsınız.</p>
      <div class="bt-row"><label class="grow">Ad *<input class="inp ft-form" id="qAd" autocomplete="off"></label><label class="grow">Soyad *<input class="inp ft-form" id="qSoyad" autocomplete="off"></label></div>
      <div class="bt-row"><label class="grow">Sicil no *<input class="inp ft-form" id="qSicil" autocomplete="off"></label><label class="grow">E-posta *<input class="inp ft-form" id="qMail" type="email" autocomplete="off"></label></div>
      <div class="bt-row"><label class="grow">Son yanıt tarihi<input class="inp ft-form" id="qDue" type="date" value="${due}"></label><div class="grow bt-row"><div class="wiz-ph" id="qPrev" style="width:72px;height:96px;flex:none"><span>Foto yok</span></div><div><label class="btn" id="qFotoL">Fotoğraf seç (isteğe bağlı)<input type="file" id="qFoto" accept="${PHOTO_ACCEPT}" hidden></label><div class="muted sm" id="qFotoS">Forma da eklenir</div></div></div></div>
      <div class="bt-warn soft" id="qErr" hidden></div></div>`;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-ok type="button">Kaydet ve Outlook taslağı hazırla</button>';
      this.m = openModal({ title: "Yeni personel — hızlı kayıt", width: 640, content: body, footer: foot });
      const el = this.m.el;
      if (prefill) for (const [id, k] of [["qAd", "ad"], ["qSoyad", "soyad"], ["qSicil", "sicil"], ["qMail", "mail"]]) if (prefill[k]) el.querySelector("#" + id).value = prefill[k];
      foot.querySelector("[data-x]").onclick = () => this.m.close();
      foot.querySelector("[data-ok]").onclick = () => this.save();
      el.querySelector("#qFoto").onchange = async (e) => {
        const f = e.target.files[0];
        e.target.value = "";
        if (!f) return;
        const bad = checkPhotoFile(f);
        if (bad) return toast(bad, "err");
        try {
          this.photo = await cropPhoto(f);
          el.querySelector("#qFotoS").textContent = this.photo ? "✓ Fotoğraf eklendi (Excel formunda da yer alır)" : "Forma da eklenir";
          if (this.photo) {
            if (this.url) URL.revokeObjectURL(this.url);
            this.url = URL.createObjectURL(new Blob([this.photo], { type: "image/jpeg" }));
            el.querySelector("#qPrev").innerHTML = `<img src="${this.url}" alt="Fotoğraf önizleme" style="width:100%;height:100%;object-fit:cover;border-radius:6px">`;
          }
        } catch (err) {
          toast(err.message, "err");
        }
      };
    }
    async save() {
      const { repo, requests, infoForm } = this.c, el = this.m.el, v = (id) => el.querySelector("#" + id).value.trim();
      const err = el.querySelector("#qErr"), btn = el.querySelector("[data-ok]");
      const ad = titleTr(v("qAd")), soyad = titleTr(v("qSoyad")), mail = v("qMail").toLowerCase();
      const msgs = [];
      if (!ad || !soyad) msgs.push("Ad ve soyad zorunlu");
      if (!v("qSicil")) msgs.push("Sicil no zorunlu");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) msgs.push("Geçerli bir e-posta adresi girin");
      const d = { sicil_no: v("qSicil"), adi_soyadi: `${ad} ${soyad}`, e_mail: mail, cocuk_sayisi: 0 };
      if (!msgs.length) msgs.push(...repo.validate(d).errors.map((x) => x.msg));
      err.hidden = !msgs.length;
      err.innerHTML = msgs.map(esc).join("<br>");
      if (msgs.length) return;
      btn.disabled = true;
      let id = null;
      try {
        id = await repo.create(d, { photo: this.photo });
        const person = repo.get(id);
        const req = await requests.create({ personelId: id, tur: "yeni", keys: requests.keysFor("yeni"), eposta: mail, sonTarih: v("qDue") });
        const bytes = await infoForm.build(person, req);
        const mailT = requests.mailFor(person, req);
        download(buildEml({ ...mailT, filename: infoForm.fileName(person, req), bytes }), `Ozluk-Bilgi-Talebi_${btAscii(person.sicil_no)}.eml`);
        this.m.close();
        toast(`${person.adi_soyadi} kaydedildi; Outlook taslağı indirildi — açıp gönderin`);
        this.onSaved?.(id);
      } catch (e) {
        console.error(e);
        toast("Kayıt hatası: " + humanErr(e), "err");
        btn.disabled = false;
      }
    }
  };
