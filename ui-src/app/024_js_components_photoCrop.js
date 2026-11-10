  // src/js/components/photoCrop.js
  var PHOTO_MAX = 5 * 1048576;
  var PHOTO_ACCEPT = ".jpg,.jpeg,.png,image/jpeg,image/png";
  function checkPhotoFile(file) {
    if (!file) return "Fotoğraf seçilmedi";
    const okType = /^image\/(jpeg|png)$/.test(file.type) || /\.(jpe?g|png)$/i.test(file.name || "");
    if (!okType || file.type && !/^image\/(jpeg|png)$/.test(file.type)) return "Yalnızca .jpg, .jpeg veya .png dosyaları kabul edilir";
    if (file.size > PHOTO_MAX) return `Fotoğraf en fazla ${RULES.fotoMB} MB olabilir (seçilen: ${fmtBytes(file.size)})`;
    return "";
  }
  var W = 270;
  var H = 360;
  var OUT_W = 900;
  var OUT_H = 1200;
  async function cropPhoto(file) {
    const url = URL.createObjectURL(file);
    let img;
    try {
      img = await new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = () => rej(new Error("Görsel okunamadı veya bozuk"));
        i.src = url;
      });
    } catch (e) {
      URL.revokeObjectURL(url);
      throw e;
    }
    return new Promise((res) => {
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-ok type="button">Fotoğrafı kullan</button>';
      let m;
      const done = (v) => {
        URL.revokeObjectURL(url);
        m.close();
        res(v);
      };
      m = openModal({
        title: "Fotoğrafı kırp",
        width: 360,
        footer: foot,
        onRequestClose: () => done(null),
        content: `<div class="cropbox"><canvas id="cpC" width="${W}" height="${H}" aria-label="Kırpma önizlemesi"></canvas></div>
        <label class="fl" for="cpZ">Yakınlaştır</label><input id="cpZ" type="range" min="1" max="4" step="0.01" value="1" style="width:100%">
        <p class="muted sm">Fotoğrafı sürükleyerek konumlandırın. Görünen alan kayda eklenir (3:4 dikey).</p>`
      });
      const cv = m.el.querySelector("#cpC"), ctx = cv.getContext("2d"), zr = m.el.querySelector("#cpZ");
      const base = Math.max(W / img.width, H / img.height);
      let z = 1, ox = (W - img.width * base) / 2, oy = (H - img.height * base) / 2;
      const clamp = () => {
        const iw = img.width * base * z, ih = img.height * base * z;
        ox = Math.min(0, Math.max(W - iw, ox));
        oy = Math.min(0, Math.max(H - ih, oy));
      };
      const draw = () => {
        clamp();
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, W, H);
        ctx.drawImage(img, ox, oy, img.width * base * z, img.height * base * z);
      };
      zr.addEventListener("input", () => {
        const nz = +zr.value, cx = (W / 2 - ox) / z, cy = (H / 2 - oy) / z;
        z = nz;
        ox = W / 2 - cx * z;
        oy = H / 2 - cy * z;
        draw();
      });
      let drag = null;
      cv.addEventListener("pointerdown", (e) => {
        drag = { x: e.clientX, y: e.clientY, ox, oy };
        cv.setPointerCapture(e.pointerId);
        cv.classList.add("grab");
      });
      cv.addEventListener("pointermove", (e) => {
        if (!drag) return;
        ox = drag.ox + (e.clientX - drag.x);
        oy = drag.oy + (e.clientY - drag.y);
        draw();
      });
      for (const ev of ["pointerup", "pointercancel"]) cv.addEventListener(ev, () => {
        drag = null;
        cv.classList.remove("grab");
      });
      cv.addEventListener("wheel", (e) => {
        e.preventDefault();
        zr.value = Math.min(4, Math.max(1, z + (e.deltaY < 0 ? 0.1 : -0.1)));
        zr.dispatchEvent(new Event("input"));
      }, { passive: false });
      foot.querySelector("[data-x]").onclick = () => done(null);
      foot.querySelector("[data-ok]").onclick = async () => {
        const out = document.createElement("canvas");
        out.width = OUT_W;
        out.height = OUT_H;
        const k = OUT_W / W, o = out.getContext("2d");
        o.fillStyle = "#fff";
        o.fillRect(0, 0, OUT_W, OUT_H);
        o.drawImage(img, ox * k, oy * k, img.width * base * z * k, img.height * base * z * k);
        const blob = await new Promise((r) => out.toBlob(r, "image/jpeg", 0.92));
        done(new Uint8Array(await blob.arrayBuffer()));
      };
      draw();
      foot.querySelector("[data-ok]").focus();
    });
  }

