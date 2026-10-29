  // src/js/services/persistence.js
  var DB_FILE = "ozluk.db";
  var fingerprint = (b) => {
    let h = 2166136261;
    for (let i = 0; i < b.length; i++) {
      h ^= b[i];
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16) + ":" + b.length;
  };
  var BACKUP_DIR = "Yedekler";
  var BACKUP_SUB = "Ozluk";
  var HandleStore = class {
    _open() {
      return new Promise((res, rej) => {
        const r = indexedDB.open("ozluk_app", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("handles");
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
    }
    async _tx(mode, fn) {
      const db = await this._open();
      return new Promise((res, rej) => {
        const t = db.transaction("handles", mode);
        const rq = fn(t.objectStore("handles"));
        t.oncomplete = () => {
          db.close();
          res(rq?.result);
        };
        t.onerror = () => rej(t.error);
      });
    }
    get() {
      return this._tx("readonly", (s) => s.get("dir"));
    }
    put(h) {
      return this._tx("readwrite", (s) => s.put(h, "dir"));
    }
    clear() {
      return this._tx("readwrite", (s) => s.delete("dir"));
    }
  };
  var humanErr = (e) => {
    const n = e?.name || "";
    if (n === "NotAllowedError") return "Klasör izni kaybedildi";
    if (n === "NoModificationAllowedError" || n === "InvalidStateError") return "Dosya başka bir program tarafından kilitli olabilir";
    if (n === "QuotaExceededError") return "Diskte yer kalmadı";
    if (n === "NotFoundError") return "Klasör veya dosya bulunamadı";
    return e?.message || String(e);
  };
  var FileStore = class {
    constructor({ bus, store, database, audit, crypto: crypto2, access }) {
      this.access = access;
      Object.assign(this, { bus, store, database, audit });
      this.crypto = crypto2 || new CryptoService();
      this.handles = globalThis.__OZLUK_HANDLE_STORE || new HandleStore();
      this.dir = null;
      this.fh = null;
      this.backupDir = null;
      this.pending = null;
      this.lock = null;
      this.lastMod = 0;
      this.lastSize = -1;
      this.lastFp = null;
      this.conflict = false;
      this.timer = null;
      this.due = 0;
      this.retry = null;
      this.chain = Promise.resolve();
      this.dirty = false;
      this.memDirty = false;
      bus.on("db:changed", (e) => {
        if (!this.fh && !e?.lazy) this.memDirty = true;
        this.schedule(e?.lazy);
      });
      window.addEventListener("beforeunload", (ev) => {
        if (this.dirty || store.get("saveError") || !this.fh && this.memDirty) {
          ev.preventDefault();
          ev.returnValue = "";
        }
      });
    }
    get supported() {
      return typeof window.showDirectoryPicker === "function";
    }
    get inIframe() {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    }
    get connected() {
      return !!this.fh;
    }
    async restore() {
      if (!this.supported) return;
      let h = null;
      try {
        h = await this.handles.get();
      } catch {
        return;
      }
      if (!h) return;
      let perm = "prompt";
      try {
        perm = await h.queryPermission({ mode: "readwrite" });
      } catch {
      }
      if (perm === "granted") {
        try {
          await this.connect(h, { silent: true });
        } catch (e) {
          toast("Önceki klasöre bağlanılamadı: " + humanErr(e), "err");
        }
      } else {
        this.pending = h;
        this.store.set({ pendingHandle: true, pendingName: h.name });
      }
    }
    async pickFolder() {
      if (!this.supported) throw new Error("Bu tarayıcı klasör erişimini desteklemiyor (Edge veya Chrome kullanın)");
      let h;
      try {
        h = await window.showDirectoryPicker({ id: "ozluk-db", mode: "readwrite" });
      } catch (e) {
        if (e?.name === "AbortError") return;
        if (e?.name === "SecurityError") throw new Error("Klasör seçimi bu pencerede engellendi. Araç ATÖLYE içinde gömülü (iframe) açılmış olabilir; yeni sekmede açın.");
        throw e;
      }
      await this.connect(h);
    }
    async reconnectPending() {
      if (!this.pending) return;
      const p = await this.pending.requestPermission({ mode: "readwrite" });
      if (p !== "granted") throw new Error("Klasör izni verilmedi");
      const h = this.pending;
      this.pending = null;
      await this.connect(h);
    }
    // ATÖLYE'nin ortak "Yedekler" klasöründeki özlük yedeklerini (ozluk_*.db) "Yedekler/Ozluk" alt klasörüne taşır: önce kopyalanır, boyut doğrulanırsa eskisi silinir
    async _migrateBackups(rootBk, subDir) {
      let moved = 0;
      try {
        const names = [];
        for await (const [n, fh] of rootBk.entries()) if (fh.kind === "file" && /^ozluk_(oto_|oncesi_)?\d.*\.db$/i.test(n)) names.push(n);
        for (const n of names) {
          try {
            const src = await (await rootBk.getFileHandle(n)).getFile();
            let exists = false;
            try {
              exists = (await (await subDir.getFileHandle(n)).getFile()).size === src.size;
            } catch {
            }
            if (!exists) {
              const dst = await subDir.getFileHandle(n, { create: true });
              await this._writeFile(dst, new Uint8Array(await src.arrayBuffer()));
              if ((await dst.getFile()).size !== src.size) {
                await subDir.removeEntry(n);
                continue;
              }
            }
            await rootBk.removeEntry(n);
            moved++;
          } catch (e) {
            console.warn("[yedek taşıma]", n, e);
          }
        }
      } catch (e) {
        console.warn("[yedek taşıma]", e);
      }
      if (moved) this.audit.log("Yedekleme", `${moved} özlük yedeği ${BACKUP_DIR}/${BACKUP_SUB} klasörüne taşındı`);
      return moved;
    }
    // Bağlantı sürecini izler: ağ paylaşımında bir adım takılırsa hangi adımda beklendiği ekranda gösterilir
    async connect(h, o = {}) {
      this.step = "başlıyor";
      let n = 0;
      const wd = setInterval(() => {
        if (document.querySelector(".modal")) return;
        n++;
        toast(`Bağlantı sürüyor (${n * 6} sn)… beklenen adım: ${this.step}. Ağ paylaşımı yavaş olabilir; sürerse bu adımı bildirin.`, "warn");
      }, 6e3);
      if (!o.silent) toast(`“${h.name}” klasörüne bağlanılıyor…`);
      try {
        return await this._connect(h, o);
      } catch (e) {
        console.error("[bağlantı] adım:", this.step, e);
        throw new Error(`Bağlanılamadı (adım: ${this.step}): ${humanErr(e)}`);
      } finally {
        clearInterval(wd);
      }
    }
    async _connect(h, { silent = false } = {}) {
      const S = (t) => {
        this.step = t;
        console.info("[bağlantı]", t);
      };
      S("yedek klasörü hazırlanıyor");
      let rootBk = null, backupDir = null;
      if (!USER_COPY) {
        rootBk = await h.getDirectoryHandle(BACKUP_DIR, { create: true });
        backupDir = await rootBk.getDirectoryHandle(BACKUP_SUB, { create: true });
      }
      S("kilit dosyası kontrol ediliyor");
      this.lock || (this.lock = new FileLock({ bus: this.bus, store: this.store, audit: this.audit, access: this.access }));
      const mode = await this.lock.acquire(h, { ask: !silent });
      if (mode === "cancel") return;
      if (mode !== "readonly" && rootBk) await this._migrateBackups(rootBk, backupDir);
      S("veritabanı dosyası okunuyor");
      let fh = null, bytes = null;
      try {
        fh = await h.getFileHandle(DB_FILE);
        const f = await fh.getFile();
        let f2 = f;
        if (f2.size === 0) {
          await new Promise((r) => setTimeout(r, 1200));
          f2 = await fh.getFile();
        }
        if (f2.size > 0) bytes = new Uint8Array(await f2.arrayBuffer());
        else {
          let hasBk = false;
          try {
            if (backupDir) for await (const [n] of backupDir.entries()) if (/\.db$/i.test(n)) {
              hasBk = true;
              break;
            }
          } catch {
          }
          if (USER_COPY || hasBk) {
            try {
              await this.lock.release();
              this.lock.forget();
            } catch {
            }
          }
          if (USER_COPY || hasBk) throw new Error(`${DB_FILE} 0 bayt görünüyor (ağ paylaşımı anlık hata verdi veya dosya bozuldu); üzerine yazılmadı. Biraz sonra yeniden bağlanın; sürerse yedekten geri yükleyin`);
        }
      } catch (e) {
        if (e?.name !== "NotFoundError") throw e;
        fh = null;
      }
      const rawBytes = bytes;
      if (bytes && CryptoService.isEncrypted(bytes)) {
        S("şifre çözülüyor / parola bekleniyor");
        let plain = await this.crypto.autoDecrypt(bytes);
        const pw = plain ? "" : await passwordDialog({
          title: "Veritabanı şifreli",
          message: `<p><b>${esc(h.name)}</b> klasöründeki <b>${DB_FILE}</b> parola ile korunuyor.</p><p class="muted sm">Her açılışta sormaması için Ayarlar › Veri koruma’dan “Bu bilgisayarda parolayı hatırla”yı işaretleyebilirsiniz.</p>`,
          okLabel: "Aç",
          label: "Parola",
          verify: async (v) => {
            try {
              plain = await this.crypto.decrypt(bytes, v);
              return "";
            } catch (e) {
              return e.message === "PAROLA" ? "Parola yanlış" : "Dosya okunamadı: " + e.message;
            }
          }
        });
        if (pw == null) {
          if (!silent) toast("Şifreli veritabanı açılmadı", "warn");
          return;
        }
        bytes = plain;
        await this.crypto.autoRemember();
      } else if (bytes) this.crypto.clear();
      const memCount = this.database.count();
      let useFile = !!bytes;
      if (bytes && memCount > 0 && mode !== "readonly") {
        let fileCount = "?";
        try {
          const t = this.database.openTemp(bytes);
          fileCount = this.database.all("SELECT COUNT(*) c FROM personeller", [], t)[0].c;
          t.close();
        } catch {
        }
        const ch = await confirmDialog({
          title: "Klasörde mevcut veritabanı var",
          message: `<p><b>${esc(h.name)}</b> klasöründe <b>${DB_FILE}</b> (${fileCount} kayıt, ${fmtBytes(bytes.length)}) bulundu. Bellekte ise ${memCount} kayıt var.</p><p>Hangisi kullanılsın?</p>`,
          buttons: [{ id: "file", label: "Klasördeki dosyayı yükle", kind: "primary" }, { id: "mem", label: "Bellektekini klasöre yaz (eski dosya yedeklenir)" }, { id: null, label: "Vazgeç" }]
        });
        if (!ch) return;
        useFile = ch === "file";
        if (!useFile) {
          const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[-:T]/g, "").slice(0, 14);
          if (!backupDir) throw new Error("Kullanıcı kopyası bellekteki veriyi klasöre yazamaz; klasördeki dosyayı yükleyin");
          const bh = await backupDir.getFileHandle(`ozluk_oncesi_${stamp}.db`, { create: true });
          await this._writeFile(bh, rawBytes);
        }
      }
      S("veritabanı açılıyor");
      if (useFile) {
        try {
          await this.database.init(bytes);
        } catch {
          throw new Error(`${DB_FILE} okunamadı veya bozuk; dosyaya dokunulmadı`);
        }
        this.bus.emit("db:replaced");
      }
      if (!fh) fh = await h.getFileHandle(DB_FILE, { create: true });
      this.dir = h;
      this.fh = fh;
      this.backupDir = backupDir;
      this.pending = null;
      S("klasör bilgisi kaydediliyor");
      await this.markMod();
      try {
        await this.handles.put(h);
      } catch {
      }
      let tooOld = false;
      if (USER_COPY) {
        try {
          if (this.copies) tooOld = this.copies.refresh().tooOld;
          else {
            const mn = this.database.get("SELECT deger FROM ayarlar WHERE anahtar='min_surum'")?.deger;
            tooOld = !!mn && String(APP_BUILD) < String(mn);
          }
        } catch (e) {
          console.error(e);
        }
      }
      this.store.set({ connected: true, folderName: h.name, pendingHandle: false, encrypted: this.crypto.active, tooOld });
      if (USER_COPY) this.access.apply();
      if (USER_COPY) this.copies?.beat();
      this.audit.log("Bağlantı", `${silent ? "Otomatik" : "Elle"} bağlanıldı: ${h.name}${useFile ? "" : " (yeni veritabanı yazıldı)"}`);
      if (this.database.migrated.length) toast("Eski dosya şeması güncellendi: " + this.database.migrated.length + " sütun eklendi", "warn");
      S("veritabanı klasöre yazılıyor");
      await this.persistNow();
      this.bus.emit("fs:connected", { silent });
      if (!silent) toast(useFile ? `${DB_FILE} yüklendi` : `${DB_FILE} oluşturuldu: ${h.name}`);
    }
    async disconnect() {
      clearTimeout(this.timer);
      this.stopRetry();
      this.fh = null;
      this.dir = null;
      this.backupDir = null;
      this.dirty = false;
      try {
        await this.lock?.release();
      } catch {
      }
      this.lock?.forget();
      try {
        await this.handles.clear();
      } catch {
      }
      this.store.set({ connected: false, folderName: "", saveState: "idle", saveError: "" });
    }
    // 'lazy' değişiklikler (erişim kaydı gibi) daha uzun bekletilir; büyük dosyayı sık yazmamak için
    schedule(lazy) {
      if (!this.fh || this.store.get("readOnly")) return;
      this.dirty = true;
      if (this.store.get("saveState") !== "error") this.store.set({ saveState: "pending" });
      const due = Date.now() + (lazy ? 5e3 : 400);
      if (this.timer && this.due <= due) return;
      clearTimeout(this.timer);
      this.due = due;
      this.timer = setTimeout(() => {
        this.timer = null;
        this.persistNow();
      }, due - Date.now());
    }
    persistNow() {
      this.chain = this.chain.then(() => this._write()).catch(() => {
      });
      return this.chain;
    }
    async _write() {
      if (!this.fh || this.store.get("readOnly") || this.store.get("tooOld") || this.conflict) return;
      if (this.database._tx) {
        this.timer = setTimeout(() => {
          this.timer = null;
          this.persistNow();
        }, 500);
        return;
      }
      clearTimeout(this.timer);
      this.timer = null;
      this.store.set({ saveState: "saving" });
      try {
        if (await this.externalChange()) {
          this.store.set({ saveState: "pending" });
          return this.resolveConflict();
        }
        const sealed = await this.seal(this.database.export());
        await this._writeFile(this.fh, sealed);
        await this.markMod(sealed);
        this.dirty = false;
        this.stopRetry();
        this.store.set({ saveState: "saved", saveError: "" });
      } catch (e) {
        console.error("[persist]", e);
        this.dirty = true;
        this.store.set({ saveState: "error", saveError: humanErr(e) });
        this.startRetry();
      }
    }
    // Kilit sonradan alındığında (salt okunurdan düzenlemeye) güncel dosyayı diskten yeniden oku
    async reloadFromDisk() {
      if (!this.fh) return;
      try {
        let bytes = new Uint8Array(await (await this.fh.getFile()).arrayBuffer());
        if (bytes.length && CryptoService.isEncrypted(bytes)) {
          let plain = await this.crypto.autoDecrypt(bytes);
          const raw = bytes;
          const pw = plain ? "" : await passwordDialog({ title: "Veritabanı şifreli", message: "<p>Güncel dosyayı açmak için parola girin.</p>", okLabel: "Aç", label: "Parola", verify: async (v) => {
            try {
              plain = await this.crypto.decrypt(raw, v);
              return "";
            } catch (e) {
              return e.message === "PAROLA" ? "Parola yanlış" : e.message;
            }
          } });
          if (pw == null) return;
          bytes = plain;
          await this.crypto.autoRemember();
        }
        if (bytes.length) {
          await this.database.init(bytes);
          this.bus.emit("db:replaced");
        }
        await this.markMod();
        this.dirty = false;
        toast("Güncel dosya yüklendi; artık düzenleyebilirsiniz");
      } catch (e) {
        toast("Dosya yüklenemedi: " + humanErr(e), "err");
      }
    }
    // Son okunan/yazılan sürümden sonra dosya dışarıdan değiştiyse (kilit atlanmış/devralınmış) üzerine yazmadan önce sorulur
    // Son okunan/yazılan sürümün zamanı, boyutu ve parmak izi kaydedilir (bytes verilmezse dosyadan okunur)
    async markMod(bytes = null) {
      try {
        const f = await this.fh.getFile();
        this.lastMod = f.lastModified;
        this.lastSize = f.size;
        this.lastFp = fingerprint(bytes || new Uint8Array(await f.arrayBuffer()));
      } catch {
        this.lastMod = 0;
        this.lastSize = -1;
        this.lastFp = null;
      }
    }
    // Dosya dışarıdan değişti mi? Zaman damgası tek başına güvenilmez: boyut/zaman aynıysa değişmemiştir, farklıysa içerik karşılaştırılır
    async externalChange() {
      try {
        if (!this.lastFp) return false;
        const f = await this.fh.getFile();
        if (f.size === this.lastSize && f.lastModified === this.lastMod) return false;
        const fp = fingerprint(new Uint8Array(await f.arrayBuffer()));
        if (fp === this.lastFp) {
          this.lastMod = f.lastModified;
          this.lastSize = f.size;
          return false;
        }
        return true;
      } catch {
        return false;
      }
    }
    async resolveConflict() {
      this.conflict = true;
      const enc = this.crypto.active;
      const r = await confirmDialog({
        title: "Dosya başka biri tarafından değiştirilmiş",
        message: "<p><b>ozluk.db</b> siz açtıktan sonra değişti. Üzerine yazarsanız o değişiklikler kaybolur.</p>",
        buttons: [{ id: "ro", label: "Salt okunur moda geç", kind: "primary" }, ...enc ? [] : [{ id: "disk", label: "Diskteki sürümü yükle (kaydedilmemiş değişikliklerim atılır)" }], ...USER_COPY ? [] : [{ id: "over", label: "Benimkini yaz (diğer değişiklikler kaybolur)", kind: "danger" }]]
      });
      this.conflict = false;
      if (r === "over" && !USER_COPY) {
        await this.markMod();
        this.audit.log("Kilit", "Dosya dışarıdan değişmişti; mevcut sürüm üzerine yazıldı");
        return this.persistNow();
      }
      if (r === "disk") {
        try {
          const f = await this.fh.getFile();
          await this.database.init(new Uint8Array(await f.arrayBuffer()));
          await this.markMod();
          this.dirty = false;
          this.bus.emit("db:replaced");
          this.store.set({ saveState: "saved" });
          toast("Diskteki sürüm yüklendi");
        } catch (e) {
          toast("Yüklenemedi: " + e.message, "err");
        }
        return;
      }
      this.dirty = false;
      this.lock?.setReadOnly(true, { kisi: "başka bir kullanıcı" });
      this.store.set({ saveState: "idle" });
    }
    // Şifreleme açıksa dosyaya yazılacak bayt dizisi şifrelenir
    seal(bytes) {
      return this.crypto.active ? this.crypto.encrypt(bytes) : bytes;
    }
    async _writeFile(fh, bytes) {
      const w = await fh.createWritable();
      try {
        await w.write(bytes);
        await w.close();
      } catch (e) {
        try {
          await w.abort();
        } catch {
        }
        throw e;
      }
    }
    startRetry() {
      if (!this.retry) this.retry = setInterval(() => this.persistNow(), 15e3);
    }
    stopRetry() {
      clearInterval(this.retry);
      this.retry = null;
    }
  };

