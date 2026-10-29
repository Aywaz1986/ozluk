  // src/js/components/backupManager.js
  var fmtTime = (ms) => {
    const d = new Date(ms), p = (n) => String(n).padStart(2, "0");
    return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  var BackupManager = class {
    constructor(ctx) {
      this.c = ctx;
    }
    async open() {
      const { fileStore: fs } = this.c;
      if (!fs.backupDir) return toast("Yedekleri görmek için önce klasöre bağlanın", "warn");
      this.m = openModal({ title: "Yedekler", width: 860, cls: "fitw", content: '<div class="bkroot"><p class="muted">Yedekler okunuyor…</p></div>', onRequestClose: () => this.m.close() });
      this.root = this.m.body.querySelector(".bkroot");
      this.m.foot.innerHTML = '<button class="btn" data-a="now" type="button">Şimdi yedek al</button><button class="btn" data-a="diff2" type="button">Fark raporu…</button><div class="grow"></div><button class="btn" data-a="close" type="button">Kapat</button>';
      this.m.el.addEventListener("click", (e) => this.onClick(e));
      await this.refresh();
    }
    async list() {
      const out = [];
      for await (const [name, h] of this.c.fileStore.backupDir.entries()) {
        if (h.kind !== "file" || !/\.db$/i.test(name)) continue;
        const f = await h.getFile();
        out.push({ name, size: f.size, time: f.lastModified, h });
      }
      return out.sort((a, b) => b.time - a.time || b.name.localeCompare(a.name));
    }
    async refresh() {
      try {
        this.items = await this.list();
      } catch (e) {
        this.root.innerHTML = `<p class="errtxt">Yedekler okunamadı: ${esc(e.message)}</p>`;
        return;
      }
      this.root.innerHTML = this.items.length ? `<p class="muted sm">Yedekler hiçbir zaman otomatik silinmez. Geri yüklemeden önce şu anki veri otomatik olarak yedeklenir. Kayıt sayıları şu an açık olan parolayla okunur.</p>
      <table class="grid-t mini"><thead><tr><th>Dosya</th><th>Tarih</th><th>Boyut</th><th>Kayıt</th><th></th></tr></thead><tbody>${this.items.map((x, i) => `<tr><td>${esc(x.name)}</td><td>${fmtTime(x.time)}</td><td>${fmtBytes(x.size)}</td><td data-n="${i}">…</td><td style="white-space:nowrap"><button class="btn btn-sm" data-a="diff" data-i="${i}" type="button">Güncel ile karşılaştır</button> <button class="btn btn-sm" data-a="restore" data-i="${i}" data-need="admin" type="button">Geri yükle</button></td></tr>`).join("")}</tbody></table>` : '<p class="muted">Henüz yedek yok. “Şimdi yedek al” ile ilk yedeği oluşturun.</p>';
      this.fill();
    }
    // Kayıt sayıları arka planda, sırayla okunur (büyük dosyalar arayüzü kilitlemesin)
    async fill() {
      const { database, crypto: crypto2 } = this.c;
      for (let i = 0; i < (this.items || []).length; i++) {
        const cell = this.root.querySelector(`[data-n="${i}"]`);
        if (!cell || !this.m.el.isConnected) return;
        try {
          let b = new Uint8Array(await (await this.items[i].h.getFile()).arrayBuffer());
          const enc = CryptoService.isEncrypted(b);
          if (enc) b = await crypto2.decrypt(b);
          const t = database.openTemp(b);
          const n = database.all("SELECT COUNT(*) c FROM personeller", [], t)[0].c;
          t.close();
          cell.textContent = n + (enc ? " 🔒" : "");
        } catch (e) {
          cell.innerHTML = `<span class="muted" title="${esc(e.message)}">okunamadı</span>`;
        }
      }
    }
    async onClick(e) {
      const b = e.target.closest("[data-a]");
      if (!b || b.disabled) return;
      const a = b.dataset.a;
      try {
        if (a === "close") this.m.close();
        else if (a === "diff") this.c.bus.emit("ui:bdiff", { name: this.items[+b.dataset.i].name });
        else if (a === "diff2") this.c.bus.emit("ui:bdiff", {});
        else if (a === "now") {
          b.disabled = true;
          const n = await this.c.backup.backup("Elle");
          toast("Yedek alındı ve doğrulandı: " + n);
          await this.refresh();
          b.disabled = false;
        } else if (a === "restore") await this.restore(this.items[+b.dataset.i]);
      } catch (err) {
        console.error(err);
        toast("İşlem başarısız: " + err.message, "err");
        b.disabled = false;
      }
    }
    async restore(item) {
      this.c.access.require("admin");
      const { database, crypto: crypto2, backup, fileStore: fs, bus, audit } = this.c;
      let bytes = new Uint8Array(await (await item.h.getFile()).arrayBuffer());
      if (CryptoService.isEncrypted(bytes)) {
        try {
          bytes = await crypto2.decrypt(bytes);
        } catch {
          let plain = null;
          const pw = await passwordDialog({ title: "Yedek şifreli", message: "<p>Bu yedek başka bir parolayla şifrelenmiş. Geri yüklenirse bu parola geçerli olur.</p>", okLabel: "Aç", verify: async (v) => {
            try {
              plain = await crypto2.decrypt(bytes, v, false);
              return "";
            } catch {
              return "Parola yanlış";
            }
          } });
          if (pw == null) return;
          bytes = plain;
          await crypto2.setPassword(pw);
          this.c.store.set({ encrypted: true });
        }
      }
      let n;
      try {
        const t = database.openTemp(bytes);
        n = database.all("SELECT COUNT(*) c FROM personeller", [], t)[0].c;
        t.close();
      } catch {
        throw new Error("Yedek geçerli bir veritabanı değil");
      }
      const r = await confirmDialog({
        title: "Yedekten geri yükle",
        message: `<p><b>${esc(item.name)}</b> (${fmtTime(item.time)}, ${n} kayıt) geri yüklenecek.</p><p>Şu anki veri (${database.count()} kayıt) önce otomatik yedeklenir; bu yedeğe aynı pencereden dönebilirsiniz.</p>`,
        buttons: [{ id: "go", label: "Geri yükle", kind: "danger" }, { id: null, label: "Vazgeç" }]
      });
      if (r !== "go") return;
      const pre = await backup.backup("Geri yükleme öncesi");
      await database.init(bytes);
      bus.emit("db:replaced");
      audit.log("Yedekleme", `Yedekten geri yüklendi: ${item.name} (${n} kayıt); önceki durum ${pre} dosyasına yedeklendi`);
      await fs.persistNow();
      toast(`Geri yüklendi: ${n} kayıt. Önceki durum: ${pre}`);
      await this.refresh();
    }
  };

