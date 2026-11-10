  // src/js/components/encryptionDialogs.js
  var afterChange = async (c, msg) => {
    c.store.set({ encrypted: c.crypto.active });
    c.audit.log("Güvenlik", msg);
    c.bus.emit("db:changed", { lazy: false });
    await c.fileStore.persistNow();
  };
  async function enableEncryption(c) {
    if (!CryptoService.supported()) return toast("Bu tarayıcı şifrelemeyi desteklemiyor", "err");
    const pw = await passwordDialog({
      title: "Veritabanını şifrele",
      okLabel: "Şifrele",
      confirm: true,
      message: "<p><b>Parolayı unutursanız verilere erişimin hiçbir yolu yoktur</b>; parola kurtarılamaz ve sıfırlanamaz. Parolayı güvenli bir yerde saklayın.</p><p>Şifreleme <b>ozluk.db</b> ve bundan sonra alınacak yedekler için geçerli olur. Önceden alınmış yedekler düz kalır.</p>",
      ack: "Parolayı unutursam verilerin kurtarılamayacağını anladım"
    });
    if (pw == null) return;
    await c.crypto.setPassword(pw);
    c.crypto.setOptOut(false);
    await c.crypto.autoRemember();
    await afterChange(c, "Veritabanı şifrelemesi AÇILDI");
    toast("Veritabanı şifrelendi");
  }
  async function changePassword(c) {
    const hatirli = !c.crypto.bits && await c.crypto.isRemembered();
    if (!hatirli) {
      const cur = await passwordDialog({ title: "Mevcut parola", okLabel: "Devam", verify: async (v) => await c.crypto.verify(v) ? "" : "Parola yanlış" });
      if (cur == null) return;
    }
    const pw = await passwordDialog({ title: "Yeni parola", okLabel: "Parolayı değiştir", confirm: true, message: "<p>Parolayı unutursanız verilere erişilemez.</p>", ack: "Yeni parolayı güvenli yerde sakladım" });
    if (pw == null) return;
    const eskiTuz = c.crypto.salt && c.crypto.active ? hex(c.crypto.salt) : null;
    await c.crypto.setPassword(pw);
    try {
      if (eskiTuz) await c.crypto._kv("readwrite", (s) => s.delete(eskiTuz));
    } catch {
    }
    if (hatirli) await c.crypto.remember(true).catch(() => {});
    else await c.crypto.autoRemember();
    await afterChange(c, "Şifreleme parolası DEĞİŞTİRİLDİ");
    toast("Parola değiştirildi");
  }
  async function disableEncryption(c) {
    const hatirli = !c.crypto.bits && await c.crypto.isRemembered();
    let cur;
    if (hatirli) {
      cur = await confirmDialog({ title: "Şifrelemeyi kaldır", message: "<p>Veritabanı dosyası ve bundan sonraki yedekler <b>şifresiz</b> yazılacak. Bu bilgisayarda parola hatırlandığı için tekrar sorulmayacak.</p>", buttons: [{ id: null, label: "Vazgeç" }, { id: "ok", label: "Kaldır", kind: "danger" }] });
    } else cur = await passwordDialog({
      title: "Şifrelemeyi kaldır",
      okLabel: "Kaldır",
      message: "<p>Veritabanı dosyası ve bundan sonraki yedekler <b>şifresiz</b> yazılacak. Devam etmek için parolayı girin.</p>",
      verify: async (v) => await c.crypto.verify(v) ? "" : "Parola yanlış"
    });
    if (cur == null) return;
    try {
      await c.crypto.remember(false);
    } catch {
    }
    c.crypto.clear();
    await afterChange(c, "Veritabanı şifrelemesi KALDIRILDI");
    toast("Şifreleme kaldırıldı", "warn");
  }

  // Tüm izleri silme: tarayıcıdaki ayar/anahtar/bağlantı kayıtları ve/veya klasördeki veritabanı, kilit ve yedekler
  async function wipeTraces(c) {
    c.access.require("admin");
    const connected = c.fileStore.connected, folder = c.fileStore.dir?.name || "";
    return new Promise((resolve) => {
      const body = document.createElement("div");
      body.innerHTML = `<p class="sm">Silinenler <b>geri alınamaz</b>. Gerekirse önce Yedekler ekranından bir kopya alıp başka yere saklayın.</p>
      <label class="opt"><input type="checkbox" id="wpBr" checked> <b>Bu tarayıcıdaki izler</b><div class="muted sm" style="margin-left:22px">Adınız, bilgisayar kimliği, yazı/logo/sütun tercihleri, hatırlanan şifreleme anahtarı ve klasör bağlantısı.</div></label>
      <label class="opt"><input type="checkbox" id="wpFd" ${connected ? "checked" : "disabled"}> <b>Klasördeki izler</b>${connected ? ` (${esc(folder)})` : " (şu an klasöre bağlı değil)"}<div class="muted sm" style="margin-left:22px">ozluk.db (tüm personel kayıtları, belgeler, ayarlar), ozluk.kilit ve Yedekler/Ozluk içindeki tüm yedekler. Klasördeki diğer dosyalara dokunulmaz.</div></label>
      <p class="sm mt-2">Onaylamak için kutuya <b>SİL</b> yazın:</p><input id="wpOk" class="inp ft-form" style="width:100%" autocomplete="off"><div id="wpRes" class="sm mt-2"></div>`;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-danger" data-go type="button" disabled>Sil</button>';
      const m = openModal({ title: "İzleri sil", content: body, footer: foot, width: 560, cls: "fitf", onClose: () => resolve(false) });
      const go = foot.querySelector("[data-go]"), q = (id) => body.querySelector(id);
      const sync = () => {
        go.disabled = trFold(q("#wpOk").value.trim()) !== "sil" || !q("#wpBr").checked && !q("#wpFd").checked;
      };
      body.addEventListener("input", sync);
      body.addEventListener("change", sync);
      foot.querySelector("[data-x]").addEventListener("click", () => m.close());
      go.addEventListener("click", async () => {
        go.disabled = true;
        const out = await runWipe(c, q("#wpBr").checked, !q("#wpFd").disabled && q("#wpFd").checked);
        q("#wpRes").innerHTML = out.map((x) => `<div>${esc(x)}</div>`).join("") + "<div class='mt-2'><b>Sayfa yenileniyor…</b></div>";
        setTimeout(() => location.reload(), 1800);
      });
    });
  }
  async function runWipe(c, br, fd) {
    const out = [];
    if (fd) {
      const dir = c.fileStore.dir;
      try {
        c.audit.log("Güvenlik", "Klasördeki izler siliniyor");
        await c.fileStore.disconnect();
      } catch {
      }
      for (const n of [DB_FILE, LOCK_FILE]) {
        try {
          await dir.removeEntry(n);
          out.push(`Silindi: ${n}`);
        } catch (e) {
          out.push(e?.name === "NotFoundError" ? `Zaten yok: ${n}` : `Silinemedi: ${n} (${e?.message || e})`);
        }
      }
      try {
        const yd = await dir.getDirectoryHandle(BACKUP_DIR);
        try {
          await yd.removeEntry(BACKUP_SUB, { recursive: true });
          out.push(`Silindi: ${BACKUP_DIR}/${BACKUP_SUB} (tüm yedekler)`);
        } catch (e) {
          out.push(e?.name === "NotFoundError" ? `Zaten yok: ${BACKUP_DIR}/${BACKUP_SUB}` : `Silinemedi: ${BACKUP_DIR}/${BACKUP_SUB} (${e?.message || e})`);
        }
        let left = 0;
        for await (const _unused of yd.values()) left++; // eslint-disable-line no-unused-vars
        if (!left) {
          await dir.removeEntry(BACKUP_DIR);
          out.push(`Boş ${BACKUP_DIR} klasörü silindi`);
        }
      } catch (e) {
        if (e?.name !== "NotFoundError") out.push(`Yedek klasörü silinemedi: ${e?.message || e}`);
      }
    }
    if (br) {
      // Klasördeki veritabanı korunuyorsa: bekleyen değişiklikleri yazıp bağlantıyı kes; tercihler veritabanından geri gelsin
      if (!fd && c.fileStore.connected) {
        try {
          await c.fileStore.persistNow();
          await c.fileStore.disconnect();
        } catch {
        }
      }
      try {
        c.crypto.clear();
      } catch {
      }
      for (const st of [localStorage, sessionStorage]) {
        try {
          // PrefSync'i atlayan özgün removeItem: silme, veritabanındaki tercih kopyasını boşaltmasın
          Object.keys(st).filter((k) => k.startsWith("ozluk_")).forEach((k) => PREF_REM.call(st, k));
        } catch {
        }
      }
      out.push("Tarayıcı ayarları ve kimlik kayıtları silindi");
      for (const n of ["ozluk_app", "ozluk_keys"]) {
        try {
          await new Promise((res) => {
            const r = indexedDB.deleteDatabase(n);
            r.onsuccess = r.onerror = r.onblocked = () => res();
            setTimeout(res, 1500);
          });
          out.push(`Tarayıcı kaydı silindi: ${n}`);
        } catch {
        }
      }
    }
    return out;
  }
