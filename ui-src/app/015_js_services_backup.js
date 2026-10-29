  // src/js/services/backup.js
  var BK_DEFAULT = { oto: true, sakla: 30, uyari: 7 };
  var BackupService = class {
    constructor({ fileStore, database, audit }) {
      Object.assign(this, { fs: fileStore, database, audit });
    }
    cfg() {
      try {
        return { ...BK_DEFAULT, ...JSON.parse(this.database.get("SELECT deger FROM ayarlar WHERE anahtar='yedek_ayar'")?.deger) };
      } catch {
        return { ...BK_DEFAULT };
      }
    }
    setCfg(c) {
      this.fs.access?.require("admin");
      const v = { oto: !!c.oto, sakla: Math.max(0, Math.min(365, parseInt(c.sakla, 10) || 0)), uyari: Math.max(1, Math.min(365, parseInt(c.uyari, 10) || 7)) };
      this.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('yedek_ayar',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(v)]);
      this.audit.log("Ayarlar", `Otomatik yedek: ${v.oto ? "açık" : "kapalı"}, ${v.sakla ? v.sakla + " adet sakla" : "sınırsız sakla"}, ${v.uyari} gün uyarısı`);
      this.refreshAge();
      return v;
    }
    // Yedekler klasöründeki en yeni .db dosyasının zamanı (hangi bilgisayardan alınmış olursa olsun)
    async lastTime() {
      let last = 0;
      if (!this.fs.backupDir) return 0;
      for await (const [name, h] of this.fs.backupDir.entries()) {
        if (h.kind !== "file" || !/\.db$/i.test(name) || /^ozluk_oncesi_/.test(name)) continue;
        try {
          last = Math.max(last, (await h.getFile()).lastModified);
        } catch {
        }
      }
      return last;
    }
    // Son yedeğin yaşı (gün) ve uyarı gerekip gerekmediği arayüze (analiz sayfası) bildirilir
    async refreshAge() {
      if (!this.fs.backupDir || this.database.count() === 0) return this.fs.store.set({ backupWarn: "" });
      const last = await this.lastTime(), days = last ? Math.floor((Date.now() - last) / 864e5) : -1, u = this.cfg().uyari;
      this.fs.store.set({ backupWarn: days < 0 ? "Hiç yedek alınmamış" : days >= u ? `Son yedek ${days} gün önce alındı` : "" });
    }
    async rotate() {
      const keep = this.cfg().sakla;
      if (!keep) return 0;
      const names = [];
      for await (const [n, h] of this.fs.backupDir.entries()) if (h.kind === "file" && /^ozluk_oto_.*\.db$/.test(n)) names.push(n);
      names.sort().reverse();
      const del = names.slice(keep);
      for (const n of del) {
        try {
          await this.fs.backupDir.removeEntry(n);
        } catch {
        }
      }
      if (del.length) this.audit.log("Yedekleme", `Eski otomatik yedekler silindi: ${del.length} adet (son ${keep} saklanıyor)`);
      return del.length;
    }
    async backup(kind2 = "Elle") {
      const fs = this.fs;
      if (!fs.backupDir) throw new Error("Yedek almak için önce klasöre bağlanın");
      await fs.persistNow();
      const expected = this.database.count();
      const name = `${kind2 === "Otomatik" ? "ozluk_oto_" : "ozluk_"}${fileStamp()}.db`;
      const fh = await fs.backupDir.getFileHandle(name, { create: true });
      await fs._writeFile(fh, await fs.seal(this.database.export()));
      let ok = false, n = -1, t = null;
      try {
        const back = await fs.crypto.decrypt(new Uint8Array(await (await fh.getFile()).arrayBuffer()));
        t = this.database.openTemp(back);
        n = this.database.all("SELECT COUNT(*) c FROM personeller", [], t)[0].c;
        ok = n === expected;
      } catch {
        ok = false;
      } finally {
        try {
          t?.close();
        } catch {
        }
      }
      if (!ok) {
        try {
          await fs.backupDir.removeEntry(name);
        } catch {
        }
        this.audit.log("Yedekleme", `${kind2} yedek doğrulanamadı, dosya silindi`);
        throw new Error("Yedek doğrulanamadı; bozuk dosya silindi");
      }
      this.audit.log("Yedekleme", `${kind2} yedek alındı: ${name} (${n} kayıt)`);
      return name;
    }
    // Toplu düzenleme / içe aktarma / veritabanı değiştirme öncesi güvenlik yedeği. Yedek klasörü olmayan kopyalarda alınamaz (null döner); alınamazsa işlem iptal edilir
    async guard(label) {
      if (!this.fs.backupDir || !this.fs.connected || this.fs.store.get("readOnly") || this.database.count() === 0) return null;
      try {
        return await this.backup(label);
      } catch (e) {
        throw new Error("İşlem öncesi yedek alınamadı, işlem yapılmadı: " + e.message);
      }
    }
    // Günde bir kez: klasöre bağlanıldığında bugün hiç yedek alınmamışsa (kimin aldığına bakılmaksızın) otomatik yedek alınır
    async maybeDaily() {
      try {
        if (this.fs.store.get("readOnly") || !this.cfg().oto || this.database.count() === 0) return null;
        const last = await this.lastTime(), d0 = /* @__PURE__ */ new Date();
        d0.setHours(0, 0, 0, 0);
        if (last >= d0.getTime()) return null;
        const name = await this.backup("Otomatik");
        await this.rotate();
        return name;
      } finally {
        await this.refreshAge();
      }
    }
  };

