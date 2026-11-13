  // src/js/components/vesikalik.js
  // Dilim 23: profil fotoğrafı olmayan ama belgeleri arasında görsel "Vesikalık" bulunan aktif personeller için toplu atama önerisi.
  var VesikalikAta = class {
    constructor(ctx) {
      this.c = ctx;
    }
    adaylar() {
      return this.c.repo.vesikalikAdaylari().map((x) => ({ ...x, rec: this.c.repo.get(x.pid) })).filter((x) => x.rec);
    }
    async open() {
      this.c.access.require("edit");
      const list = this.adaylar();
      if (!list.length) return toast("Atanacak vesikalık bulunamadı", "ok");
      const urls = [];
      const rows = [];
      for (const x of list) {
        let url = "";
        try {
          const b = await this.c.docs.blob(x.bid);
          x.bytes = b.bytes; x.mime = b.mime || "image/jpeg";
          if (x.bytes && !/^image\/(jpeg|png)$/.test(x.mime)) {   // webp vb.: profil fotoğrafı için JPEG'e çevrilir
            const bmp = await createImageBitmap(new Blob([x.bytes], { type: x.mime }));
            const k = Math.min(1, 900 / bmp.width, 1200 / bmp.height), cv = document.createElement("canvas");
            cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
            cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
            x.bytes = new Uint8Array(await (await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.9))).arrayBuffer()); x.mime = "image/jpeg";
          }
          if (x.bytes && /^image\/(jpeg|png)$/.test(x.mime)) { url = URL.createObjectURL(new Blob([x.bytes], { type: x.mime })); urls.push(url); }
        } catch { /* görüntüleme yetkisi yok ya da okunamadı */ }
        rows.push(`<label class="vs-row"><input type="checkbox" data-i="${rows.length}" ${url ? "checked" : "disabled"}>${url ? `<img src="${url}" alt="" style="width:44px;height:58px;object-fit:cover;border-radius:6px">` : '<span class="muted xs">önizleme yok</span>'}<span><b>${esc(x.rec.adi_soyadi)}</b> <span class="muted sm">Sicil ${esc(x.rec.sicil_no || "-")}</span>${url ? "" : '<br><span class="muted xs">jpg/png değil veya okunamadı; elle ata</span>'}</span></label>`);
      }
      const m = openModal({
        title: "Vesikalıktan profil fotoğrafı ata", width: 640,
        content: `<p class="muted sm">Profil fotoğrafı olmayan personellerin belgeleri arasında vesikalık görseli bulundu. İşaretlilerin vesikalığı <b>profil fotoğrafı</b> olarak atanır (belge yerinde kalır).</p><div class="vs-list" style="display:flex;flex-direction:column;gap:6px;max-height:56vh;overflow:auto">${rows.join("")}</div>`,
        footer: '<button class="btn" data-x type="button">Kapat</button><button class="btn btn-primary" data-ok type="button">İşaretlilere ata</button>'
      });
      m.foot.querySelector("[data-x]").onclick = () => m.close();
      m.foot.querySelector("[data-ok]").onclick = async () => {
        const sec = [...m.body.querySelectorAll("input[data-i]:checked")].map((i) => list[+i.dataset.i]);
        if (!sec.length) return toast("Kimse işaretlenmedi", "warn");
        let n = 0;
        for (const x of sec) {
          try {
            await this.c.repo.update(x.pid, {}, { photo: x.bytes, sebep: "Vesikalık belgesinden profil fotoğrafı atandı" });
            n++;
          } catch (e) {
            toast(`${x.rec.adi_soyadi}: ${e.message || e}`, "err");
          }
        }
        urls.forEach((u) => URL.revokeObjectURL(u));
        m.close();
        toast(`${n} personele profil fotoğrafı atandı`, "ok");
        this.c.bus.emit("db:changed");
      };
    }
  };
