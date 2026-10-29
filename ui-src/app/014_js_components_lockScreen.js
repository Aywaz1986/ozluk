  // src/js/components/lockScreen.js
  var LockScreen = class {
    constructor(ctx) {
      this.c = ctx;
      const { store, access } = ctx;
      this.el = document.createElement("div");
      this.el.id = "lockScreen";
      this.el.hidden = true;
      document.body.appendChild(this.el);
      store.bus.on("state:locked", () => this.render());
      store.bus.on("state:rolesOn", () => this.idle());
      this.el.addEventListener("click", (e) => {
        const r = e.target.closest("[data-role]");
        if (r) {
          this.pick = r.dataset.role;
          this.render();
          return;
        }
        const a = e.target.closest("[data-lk]");
        if (a) {
          this.mode = a.dataset.lk === "rec" ? "rec" : "";
          this.msg = "";
          this.render();
        }
      });
      this.el.addEventListener("submit", (e) => {
        e.preventDefault();
        this.submit();
      });
      for (const ev of ["pointerdown", "keydown"]) window.addEventListener(ev, () => this.idle(), true);
      this.render();
    }
    idle() {
      clearTimeout(this.timer);
      const { access } = this.c;
      if (access.configured && !access.locked) this.timer = setTimeout(() => access.lock(), RULES.kilitDk * 60 * 1e3);
    }
    render() {
      const { access } = this.c;
      if (!access.locked) {
        this.el.hidden = true;
        this.el.innerHTML = "";
        this.idle();
        return;
      }
      const roles = Object.keys(ROLES).filter((r) => access.cfg[r]);
      if (!roles.includes(this.pick)) this.pick = roles[roles.length - 1];
      this.el.hidden = false;
      if (this.mode === "rec" && !access.hasQuestion) this.mode = "";
      if (this.mode === "rec") {
        this.el.innerHTML = `<form class="lockbox" autocomplete="off"><h2 class="ft-baslik">Şifremi unuttum</h2><p class="muted">PIN’i sıfırlanacak rolü seçin, güvenlik sorusunu cevaplayın ve yeni PIN belirleyin.</p>
      <div class="lockroles">${roles.map((r) => `<button type="button" class="btn ${r === this.pick ? "btn-primary" : ""}" data-role="${r}">${esc(ROLES[r])}</button>`).join("")}</div>
      <p><b>${esc(access.q.soru)}</b></p>
      <input id="lkAns" type="password" class="inp ft-form" placeholder="Cevap" autocomplete="off" style="width:100%">
      <input id="lkNew" type="password" class="inp ft-form mt-2" placeholder="Yeni PIN (en az 4 karakter)" autocomplete="off" style="width:100%">
      <input id="lkNew2" type="password" class="inp ft-form mt-2" placeholder="Yeni PIN (tekrar)" autocomplete="off" style="width:100%">
      <div class="errtxt" id="lockErr"></div><button class="btn btn-primary" type="submit" style="width:100%">PIN’i değiştir</button>
      <button class="btn mt-2" type="button" data-lk="back" style="width:100%">Girişe dön</button></form>`;
        this.el.querySelector("#lkAns").focus();
        return;
      }
      this.el.innerHTML = `<form class="lockbox" autocomplete="off"><h2 class="ft-baslik">Personel özlük bilgileri</h2><p class="muted">Devam etmek için rolünüzü seçin ve PIN girin.</p>
      <div class="lockroles">${roles.map((r) => `<button type="button" class="btn ${r === this.pick ? "btn-primary" : ""}" data-role="${r}">${esc(ROLES[r])}</button>`).join("")}</div>
      <input id="lockPin" type="password" class="inp ft-form" placeholder="PIN" autocomplete="off" style="width:100%">
      <div class="${this.msg ? "oktxt" : "errtxt"}" id="lockErr">${esc(this.msg || "")}</div><button class="btn btn-primary" type="submit" style="width:100%">Giriş</button>
      <button class="btn btn-sm mt-2" type="button" data-lk="rec" style="width:100%" ${access.hasQuestion ? "" : 'disabled title="Yönetici ayarlardan güvenlik sorusu tanımlamalıdır"'}>Şifremi unuttum</button></form>`;
      this.el.querySelector("#lockPin").focus();
    }
    async submit() {
      if (this.mode === "rec") {
        const g = (id) => this.el.querySelector(id), err2 = g("#lockErr");
        try {
          if (g("#lkNew").value !== g("#lkNew2").value) throw new Error("Yeni PIN’ler aynı değil");
          await this.c.access.recover(this.pick, g("#lkAns").value, g("#lkNew").value);
          this.mode = "";
          this.msg = "PIN değiştirildi; yeni PIN ile giriş yapın.";
          this.render();
        } catch (e) {
          err2.textContent = e.message;
          g("#lkAns").value = "";
          g("#lkAns").focus();
        }
        return;
      }
      this.msg = "";
      const pin = this.el.querySelector("#lockPin").value, err = this.el.querySelector("#lockErr");
      try {
        await this.c.access.login(this.pick, pin);
      } catch (e) {
        err.textContent = e.message;
        this.el.querySelector("#lockPin").value = "";
        this.el.querySelector("#lockPin").focus();
      }
    }
  };

