  // src/js/services/lock.js
  var LOCK_FILE = "ozluk.kilit";
  var STALE_MS = 9e4;
  var BEAT_MS = 3e4;
  var SID = (() => {
    try {
      let s = sessionStorage.getItem("ozluk_sid");
      if (!s) {
        s = Math.random().toString(36).slice(2, 10);
        sessionStorage.setItem("ozluk_sid", s);
      }
      return s;
    } catch {
      return Math.random().toString(36).slice(2, 10);
    }
  })();
  var UID = (() => {
    try {
      let s = localStorage.getItem("ozluk_uid");
      if (!s) {
        s = Math.random().toString(36).slice(2, 10);
        localStorage.setItem("ozluk_uid", s);
      }
      return s;
    } catch {
      return "x";
    }
  })();
  var myName = () => {
    try {
      return (localStorage.getItem("ozluk_kisi") || "").trim();
    } catch {
      return "";
    }
  };
  var lockWho = (o) => o ? (o.kopya ? o.kopya + (o.kisi ? " — " + o.kisi : "") : o.kisi || "") : "";
  var ago = (ms) => {
    const m = Math.round(ms / 6e4);
    return m < 1 ? "az önce" : m < 60 ? `${m} dk önce` : `${Math.round(m / 60)} saat önce`;
  };
  var FileLock = class {
    constructor({ bus, store, audit, access }) {
      Object.assign(this, { bus, store, audit, access });
      this.dir = null;
      this.timer = null;
      this.owner = null;
      this.since = 0;
      this.initBanner();
      window.addEventListener("pagehide", () => this.release());
    }
    async _read() {
      try {
        const fh = await this.dir.getFileHandle(LOCK_FILE);
        return JSON.parse(await (await fh.getFile()).text());
      } catch {
        return null;
      }
    }
    async _write() {
      const fh = await this.dir.getFileHandle(LOCK_FILE, { create: true }), w = await fh.createWritable();
      await w.write(new TextEncoder().encode(JSON.stringify({ sid: SID, uid: UID, kisi: myName(), kopya: COPY ? COPY.ad : USER_COPY ? "Kimliksiz kopya" : "Yönetici kopyası", since: this.since, beat: Date.now() })));
      await w.close();
    }
    setReadOnly(on, owner = null) {
      this.owner = owner;
      this.store.set({ readOnly: on, lockOwner: owner ? lockWho(owner) || "başka bir kullanıcı" : "" });
      this.access.apply();
      this.paint();
    }
    // 'edit' | 'readonly' döner; kullanıcı vazgeçerse 'cancel'
    async acquire(dir, { ask = true } = {}) {
      this.dir = dir;
      clearInterval(this.timer);
      const cur = await this._read(), live = cur && cur.sid !== SID && Date.now() - cur.beat < (cur.uid === UID ? 45e3 : STALE_MS);
      let mode = "edit";
      if (live) {
        if (!ask) mode = "readonly";
        else {
          const canTake = !USER_COPY && this.access.can("admin");
          const who = lockWho(cur) ? `<b>${esc(lockWho(cur))}</b>` : "Başka bir kullanıcı";
          const r = await confirmDialog({
            title: "Dosya şu anda başka biri tarafından açık",
            message: `<p>${who} bu veritabanını ${ago(Date.now() - cur.since)} açtı (son sinyal: ${ago(Date.now() - cur.beat)}).</p><p>İki kişi aynı anda kaydederse biri diğerinin değişikliğini ezer. Güvenli seçenek <b>salt okunur</b> açmaktır.${canTake ? "" : " Kilidi yalnızca yönetici devralabilir."}</p>`,
            buttons: [{ id: "ro", label: "Salt okunur aç", kind: "primary" }, ...canTake ? [{ id: "take", label: "Yine de düzenle (kilidi devral)", kind: "danger" }] : [], { id: null, label: "Vazgeç" }]
          });
          if (!r) return "cancel";
          mode = r === "take" && canTake ? "edit" : "readonly";
          if (r === "take") this.audit.log("Kilit", `Kilit devralındı (önceki: ${lockWho(cur) || "—"})`);
        }
      }
      if (mode === "readonly") {
        this.setReadOnly(true, cur);
        return "readonly";
      }
      this.since = Date.now();
      this.setReadOnly(false);
      try {
        await this._write();
      } catch {
      }
      this.timer = setInterval(() => this.beat(), BEAT_MS);
      return "edit";
    }
    async beat() {
      const cur = await this._read();
      if (cur && cur.sid !== SID && Date.now() - cur.beat < STALE_MS) {
        clearInterval(this.timer);
        this.setReadOnly(true, cur);
        toast("Kilit başka bir kullanıcıya geçti: salt okunur moda geçildi", "warn");
        return;
      }
      try {
        await this._write();
      } catch {
      }
    }
    async release() {
      clearInterval(this.timer);
      this.timer = null;
      if (this.dir && !this.store.get("readOnly")) {
        try {
          const cur = await this._read();
          if (!cur || cur.sid === SID) await this.dir.removeEntry(LOCK_FILE);
        } catch {
        }
      }
    }
    forget() {
      clearInterval(this.timer);
      this.timer = null;
      this.dir = null;
      this.setReadOnly(false);
    }
    // Salt okunur bandı
    initBanner() {
      this.el = document.createElement("div");
      this.el.id = "roBanner";
      this.el.className = "banner b-ro";
      this.el.hidden = true;
      this.el.setAttribute("role", "status");
      document.body.prepend(this.el);
      this.el.addEventListener("click", (e) => {
        if (e.target.closest("[data-ro=retry]")) this.retry();
      });
    }
    paint() {
      const ro = this.store.get("readOnly");
      this.el.hidden = !ro;
      if (!ro) return;
      this.el.innerHTML = `<b>Salt okunur mod:</b> ${esc(this.store.get("lockOwner") || "başka bir kullanıcı")} dosyayı düzenliyor; değişiklik yapılamaz, kayıt yazılmaz. <button class="btn btn-sm" data-ro="retry" type="button">Yeniden dene</button>`;
    }
    async retry() {
      const r = await this.acquire(this.dir, { ask: false });
      if (r === "readonly") return toast("Dosya hâlâ başkasında açık", "warn");
      this.bus.emit("fs:reload");
    }
  };

