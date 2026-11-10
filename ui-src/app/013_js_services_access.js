  // src/js/services/access.js
  var normAns = (a) => trFold(a).replace(/\s+/g, " ").trim();
  var ROLES = { yonetici: "Yönetici", duzenleyici: "Düzenleyici", goruntuleyici: "Görüntüleyici", personel: "Personel" };
  var ROLE_HELP = {
    yonetici: "Her şey: silme, organizasyon şeması, ayarlar, hassas veri dışa aktarma, yedekten geri yükleme, roller",
    duzenleyici: "Kayıt ekleme/düzenleme, içe aktarma, toplu düzenleme, hassas alanları görme (günlüğe yazılır), yedek alma; silme ve ayarlar yok",
    goruntuleyici: "Yalnızca görüntüleme; hassas alanlar hep maskeli; hassas olmayan dışa aktarma ve yazdırma"
  };
  var PERMS = ["edit", "delete", "import", "org", "admin", "reveal", "exportSensitive", "backup", "bulk", "export", "bulkout", "album", "log"];
  var SCOPE_PERMS = /* @__PURE__ */ new Set(["export", "bulkout", "album", "log"]);
  var SCOPE_DENY = /* @__PURE__ */ new Set(["import", "export", "bulkout", "album", "log", "org", "backup"]);
  // Kullanıcı kopyasına yönetici tarafından tek tek verilebilen yetkiler: [anahtar, ad, açıklama, kısa ad]
  var COPY_GRANT = [
    ["edit", "Kayıt ekleme ve düzenleme", "Yeni personel, alan düzenleme, belge ekleme, bilgi talebi, mükerrer işaretleme", "Ekleme/düzenleme"],
    ["delete", "Kayıt ve belge silme", "Personel kaydını ve belgelerini kalıcı siler; mükerrer kayıt birleştirme. Geri alınamaz (yedekten dönülür)", "Silme"],
    ["reveal", "Hassas alanları görme", "TC, MSB, sağlık gibi maskeli alanlar açılabilir (her açılış günlüğe yazılır)", "Hassas alan"],
    ["import", "İçe aktarma", "Excel/CSV/SQLite içe aktarma; kapsamlı kopyada kapsam dışına kayıt yazılamaz", "İçe aktarma"],
    ["bulk", "Toplu düzenleme", "Seçili kayıtlarda alan değiştirme, toplu ayrılış kaydı", "Toplu düzenleme"],
    ["export", "Dışa aktarma", "Liste dışa aktarma (Excel/CSV/JSON/SQLite); hassas olmayan alanlar", "Dışa aktarma"],
    ["exportSensitive", "Hassas alanlı dışa aktarma / çıktı", "Dışa aktarma, toplu çıktı ve bilgi talebinde hassas alanlar da yer alabilir", "Hassas çıktı"],
    ["bulkout", "Toplu çıktı", "İletişim rehberi, imza föyü, özlük kartları", "Toplu çıktı"],
    ["album", "Personel albümü", "Fotoğraflı kart albümü (PDF/zip/yazdır)", "Albüm"],
    ["log", "İşlem günlüğü ve denetim raporu", "DİKKAT: kapsamlı kopyada bile tüm personelin işlem günlüğünü (kapsam dışı dahil) gösterir", "Günlük"]
  ];
  var COPY_GRANT_KEYS = new Set(COPY_GRANT.map((x) => x[0]));
  // Yetki seçilmemiş (eski) kopyaların davranışı ve yeni kopya formundaki varsayılan işaretler
  var copyDefaultPerms = (scoped) => scoped ? ["edit", "reveal", "bulk"] : ["edit", "reveal", "import", "bulk", "export", "bulkout", "album", "log"];
  var ALLOW = {
    yonetici: new Set(PERMS),
    duzenleyici: /* @__PURE__ */ new Set(["edit", "import", "reveal", "backup", "bulk"]),
    goruntuleyici: /* @__PURE__ */ new Set([])
  };
  var hex = (u) => [...u].map((b) => b.toString(16).padStart(2, "0")).join("");
  var unhex = (h) => Uint8Array.from(h.match(/../g) || [], (x) => parseInt(x, 16));
  var Access = class {
    constructor({ database, audit, bus, store }) {
      Object.assign(this, { database, audit, bus, store });
      this.cfg = {};
      this.q = null;
      this.role = USER_COPY ? "duzenleyici" : "yonetici";
      this.fails = 0;
      this.until = 0;
      this.apply();
    }
    get configured() {
      return Object.keys(this.cfg).length > 0;
    }
    get locked() {
      return this.configured && !this.role;
    }
    can(p) {
      if (USER_COPY && (p === "backup" || this.store.get("tooOld"))) return false;
      if (USER_COPY && (this.store.get("copyBlocked") || this.store.get("copyAuth") || this.store.get("copyIdle"))) return false;
      if (USER_COPY) {
        const cp = this.store.get("copyPerms");
        if (Array.isArray(cp)) {
          if (!COPY_GRANT_KEYS.has(p) || !cp.includes(p)) return false;
          return !!this.role && (SCOPE_PERMS.has(p) || !this.store.get("readOnly"));
        }
      }
      if (SCOPE_PERMS.has(p)) return !!this.role && !(USER_COPY && this.store.get("scoped"));
      if (USER_COPY && this.store.get("scoped") && SCOPE_DENY.has(p)) return false;
      return !!this.role && !this.store.get("readOnly") && ALLOW[this.role].has(p);
    }
    // salt okunur modda hiçbir değiştirici izin yok
    require(p) {
      if (!this.can(p)) throw new Error("Bu işlem için yetkiniz yok (" + (ROLES[this.role] || "oturum kapalı") + ")");
    }
    read() {
      try {
        const v = JSON.parse(this.database.get("SELECT deger FROM ayarlar WHERE anahtar='roller'")?.deger);
        return v && typeof v === "object" ? v : {};
      } catch {
        return {};
      }
    }
    readQ() {
      try {
        const v = JSON.parse(this.database.get("SELECT deger FROM ayarlar WHERE anahtar='guvenlik_soru'")?.deger);
        return v && v.soru && v.hash ? v : null;
      } catch {
        return null;
      }
    }
    get hasQuestion() {
      return !!this.q;
    }
    write() {
      this.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('roller',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(this.cfg)]);
      this.bus.emit("db:changed", {});
    }
    // Veritabanı (yeniden) yüklendiğinde: roller tanımlıysa oturum kapatılır ve giriş istenir
    reload() {
      this.cfg = this.read();
      this.q = this.readQ();
      this.role = USER_COPY ? "duzenleyici" : this.configured ? null : "yonetici";
      this.fails = 0;
      this.apply();
    }
    apply() {
      const b = document.body;
      if (!b) return;
      for (const p of PERMS) b.classList.toggle("no-" + p, !this.can(p));
      b.classList.toggle("role-locked", this.locked);
      this.store?.set({ role: this.role, rolesOn: this.configured, locked: this.locked });
    }
    async _hash(pin, salt) {
      const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
      return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 12e4 }, base, 256));
    }
    async setPin(role, pin) {
      if (!CryptoService.supported()) throw new Error("Bu tarayıcı PIN korumasını desteklemiyor (güvenli bağlam gerekir)");
      if (!ROLES[role]) throw new Error("Bilinmeyen rol");
      if (String(pin).length < 4) throw new Error("PIN en az 4 karakter olmalı");
      if (!this.configured && role !== "yonetici") throw new Error("Önce Yönetici PIN’i belirlenmeli");
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const first = !this.configured;
      this.cfg[role] = { salt: hex(salt), hash: hex(await this._hash(String(pin), salt)) };
      this.write();
      this.audit.log("Güvenlik", `${ROLES[role]} PIN’i belirlendi/değiştirildi`);
      if (first) {
        this.role = "yonetici";
      }
      this.apply();
    }
    removePin(role) {
      if (role === "yonetici" && Object.keys(this.cfg).length > 1) throw new Error("Önce diğer rollerin PIN’lerini kaldırın");
      delete this.cfg[role];
      if (!Object.keys(this.cfg).length && this.q) this._saveQ(null);
      this.write();
      this.audit.log("Güvenlik", `${ROLES[role]} PIN’i kaldırıldı`);
      if (!this.configured) this.role = "yonetici";
      this.apply();
    }
    async verifyPin(role, pin) {
      const c = this.cfg[role];
      if (!c) return false;
      const h = await this._hash(String(pin), unhex(c.salt));
      return hex(h) === c.hash;
    }
    async login(role, pin) {
      if (Date.now() < this.until) throw new Error(`Çok fazla hatalı deneme; ${Math.ceil((this.until - Date.now()) / 1e3)} sn bekleyin`);
      if (!await this.verifyPin(role, pin)) {
        if (++this.fails >= 5) {
          this.until = Date.now() + 3e4;
          this.fails = 0;
          this.audit.log("Güvenlik", `Hatalı PIN denemesi (${ROLES[role]}) — 30 sn bekletme`);
        }
        throw new Error("PIN yanlış");
      }
      this.fails = 0;
      this.role = role;
      this.audit.log("Oturum", `Giriş: ${ROLES[role]}`);
      this.apply();
    }
    lock() {
      if (this.configured) {
        this.audit.log("Oturum", `Kilitlendi: ${ROLES[this.role] || ""}`);
        this.role = null;
        this.apply();
      }
    }
    // --- Güvenlik sorusu ("Şifremi unuttum"): cevap normalize edilip tuzlu PBKDF2 özeti olarak ayarlar tablosunda saklanır
    _saveQ(v) {
      this.q = v;
      if (v) this.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('guvenlik_soru',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(v)]);
      else this.database.run("DELETE FROM ayarlar WHERE anahtar='guvenlik_soru'");
      this.bus.emit("db:changed", {});
    }
    async setQuestion(soru, cevap) {
      this.require("admin");
      if (!CryptoService.supported()) throw new Error("Bu tarayıcı güvenlik sorusunu desteklemiyor (güvenli bağlam gerekir)");
      if (!this.cfg.yonetici) throw new Error("Önce Yönetici PIN’i belirlenmeli");
      soru = String(soru || "").trim();
      const n = normAns(cevap);
      if (soru.length < 5) throw new Error("Soru en az 5 karakter olmalı");
      if (n.length < 3) throw new Error("Cevap en az 3 karakter olmalı");
      const salt = crypto.getRandomValues(new Uint8Array(16));
      this._saveQ({ soru, salt: hex(salt), hash: hex(await this._hash(n, salt)) });
      this.audit.log("Güvenlik", "Güvenlik sorusu belirlendi/değiştirildi");
    }
    removeQuestion() {
      this.require("admin");
      this._saveQ(null);
      this.audit.log("Güvenlik", "Güvenlik sorusu kaldırıldı");
    }
    _throttle() {
      if (Date.now() < this.until) throw new Error(`Çok fazla hatalı deneme; ${Math.ceil((this.until - Date.now()) / 1e3)} sn bekleyin`);
    }
    _fail(what) {
      if (++this.fails >= 5) {
        this.until = Date.now() + 3e4;
        this.fails = 0;
        this.audit.log("Güvenlik", `Hatalı ${what} denemesi — 30 sn bekletme`);
      }
    }
    // Kilit ekranından: cevap doğruysa seçilen rolün PIN’i yenisiyle değişir (oturum açılmaz, yeni PIN ile girilir)
    async recover(role, cevap, yeniPin) {
      this._throttle();
      if (!this.q || !this.cfg[role]) throw new Error("Bu rol için şifre sıfırlama kullanılamıyor");
      if (String(yeniPin).length < 4) throw new Error("PIN en az 4 karakter olmalı");
      const ok = hex(await this._hash(normAns(cevap), unhex(this.q.salt))) === this.q.hash;
      if (!ok) {
        this._fail("güvenlik sorusu");
        throw new Error("Cevap yanlış");
      }
      this.fails = 0;
      await this.setPin(role, yeniPin);
      this.audit.log("Güvenlik", `Güvenlik sorusuyla ${ROLES[role]} PIN’i sıfırlandı`);
    }
  };

