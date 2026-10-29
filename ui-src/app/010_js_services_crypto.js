  // src/js/services/crypto.js
  var MAGIC = new TextEncoder().encode("OZLUKENC1");
  var ITER = 25e4;
  var eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  var concat = (...p) => {
    const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0));
    let i = 0;
    for (const x of p) {
      o.set(x, i);
      i += x.length;
    }
    return o;
  };
  var CryptoService = class _CryptoService {
    constructor() {
      this.key = null;
      this.salt = null;
      this.bits = null;
    }
    get active() {
      return !!this.key;
    }
    static supported() {
      return !!globalThis.crypto?.subtle;
    }
    static isEncrypted(bytes) {
      return !!bytes && bytes.length > MAGIC.length + 28 && eq(bytes.subarray(0, MAGIC.length), MAGIC);
    }
    async _derive(pwd, salt) {
      const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pwd), "PBKDF2", false, ["deriveBits"]);
      const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER }, base, 256));
      const key = await crypto.subtle.importKey("raw", bits, "AES-GCM", false, ["encrypt", "decrypt"]);
      return { key, bits };
    }
    async setPassword(pwd) {
      if (!_CryptoService.supported()) throw new Error("Bu tarayıcı şifrelemeyi desteklemiyor (güvenli bağlam gerekir)");
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const { key, bits } = await this._derive(pwd, salt);
      this.key = key;
      this.salt = salt;
      this.bits = bits;
    }
    async verify(pwd) {
      if (!this.active) return false;
      const { bits } = await this._derive(pwd, this.salt);
      return eq(bits, this.bits);
    }
    // ---- "Bu bilgisayarda hatırla": parola değil, dışa çıkarılamayan AES anahtarı tarayıcının IndexedDB deposunda tutulur (dosyanın tuzuna bağlı)
    async _kv(mode, fn) {
      const db = await new Promise((res, rej) => {
        const r = indexedDB.open("ozluk_keys", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("k");
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      return new Promise((res, rej) => {
        const tx = db.transaction("k", mode), rq = fn(tx.objectStore("k"));
        tx.oncomplete = () => {
          db.close();
          res(rq?.result);
        };
        tx.onerror = tx.onabort = () => {
          db.close();
          rej(tx.error);
        };
      });
    }
    async isRemembered() {
      if (!this.active) return false;
      try {
        return !!await this._kv("readonly", (s) => s.get(hex(this.salt)));
      } catch {
        return false;
      }
    }
    async remember(on) {
      if (!this.active) throw new Error("Önce veritabanı şifrelemesi açık olmalı");
      const h = hex(this.salt);
      if (on) await this._kv("readwrite", (s) => s.put({ key: this.key }, h));
      else await this._kv("readwrite", (s) => s.delete(h));
    }
    // Varsayılan: parola bir kez girilince bu bilgisayarda hatırlanır; kullanıcı Ayarlar'dan hatırlamayı kapattıysa dokunulmaz
    optedOut() {
      try {
        return localStorage.getItem("ozluk_enc_noremember") === "1";
      } catch {
        return false;
      }
    }
    setOptOut(v) {
      try {
        v ? localStorage.setItem("ozluk_enc_noremember", "1") : localStorage.removeItem("ozluk_enc_noremember");
      } catch {
      }
    }
    async autoRemember() {
      if (!this.active || this.optedOut()) return;
      try {
        await this.remember(true);
      } catch {
      }
    }
    async tryRemembered(bytes) {
      if (!_CryptoService.isEncrypted(bytes)) return null;
      try {
        const o = MAGIC.length, salt = bytes.slice(o, o + 16), iv = bytes.slice(o + 16, o + 28), ct = bytes.subarray(o + 28);
        const rec = await this._kv("readonly", (s) => s.get(hex(salt)));
        if (!rec?.key) return null;
        const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, rec.key, ct));
        this.key = rec.key;
        this.salt = salt;
        this.bits = null;
        return plain;
      } catch {
        return null;
      }
    }
    // Parola sormadan çözmeyi dener: önce oturum anahtarı, sonra bu bilgisayarda hatırlanan anahtar; olmazsa null
    async autoDecrypt(bytes) {
      try {
        return await this.decrypt(bytes);
      } catch {
      }
      return this.tryRemembered(bytes);
    }
    clear() {
      this.key = null;
      this.salt = null;
      this.bits = null;
    }
    async encrypt(plain) {
      if (!this.active) return plain;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, this.key, plain));
      return concat(MAGIC, this.salt, iv, ct);
    }
    // Parola verilirse o parolayla çözer ve anahtarı oturuma yerleştirir; verilmezse mevcut anahtarla çözer. Yanlış parola → Error('PAROLA')
    async decrypt(bytes, pwd = null, adopt = true) {
      if (!_CryptoService.isEncrypted(bytes)) return bytes;
      const o = MAGIC.length, salt = bytes.slice(o, o + 16), iv = bytes.slice(o + 16, o + 28), ct = bytes.subarray(o + 28);
      let key = this.key, bits = this.bits;
      if (pwd != null || !(this.active && eq(this.salt, salt))) {
        if (pwd == null) throw new Error("PAROLA");
        ({ key, bits } = await this._derive(pwd, salt));
      }
      let plain;
      try {
        plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct));
      } catch {
        throw new Error("PAROLA");
      }
      if (pwd != null && adopt) {
        this.key = key;
        this.salt = salt;
        this.bits = bits;
      }
      return plain;
    }
  };

