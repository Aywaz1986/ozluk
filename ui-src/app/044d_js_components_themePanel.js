  // src/js/components/themePanel.js
  // Ayarlar › Görünüm › Tema: seçim (herkes, kişisel), kurum varsayılanı + özel tema ekleme/düzenleme/silme (yönetici).
  var ThemePanel = class {
    constructor(ctx) {
      this.c = ctx;
      this.edit = null;
    }
    mount(host) {
      this.host = host;
      this.draw();
      host.addEventListener("click", (e) => this.click(e));
      host.addEventListener("input", (e) => this.input(e));
    }
    admin() {
      try {
        return !!this.c.access.can("admin");
      } catch {
        return false;
      }
    }
    sw(t) {
      return [t.v.side, t.v.steel, t.v.page].map((c) => `<i style="background:${c}"></i>`).join("");
    }
    draw() {
      const db = this.c.database, list = Theme.liste(db), cur = Theme.secili(db), def = Theme.varsayilan(db), adm = this.admin();
      if (this.edit) return this.drawEdit(adm);
      this.host.innerHTML = `<div class="thgrid">${list.map((t) => `<button type="button" class="thcard" data-th="sec:${t.id}" aria-pressed="${t.id === cur.id}"><span class="thsw">${this.sw(t)}</span><b>${esc(t.ad)}</b><small>${t.id === cur.id ? "Seçili" : ""}${t.id === def ? (t.id === cur.id ? " · " : "") + "Kurum varsayılanı" : ""}</small></button>`).join("")}</div>
      <p class="muted sm">Seçiminiz yalnızca sizin hesabınız için geçerlidir. Cam temalarda bulanıklık yavaş bilgisayarlarda zorlayabilir; “Cam efektini kapat” ile düz görünüme geçebilirsiniz.</p>
      <div class="flex gap-2 items-center flex-wrap">${adm ? `<button class="btn btn-sm" data-th="yeni" type="button">Seçili temadan yeni tema</button>${cur.hazir ? "" : `<button class="btn btn-sm" data-th="duzenle" type="button">Seçili temayı düzenle</button><button class="btn btn-sm" data-th="sil" type="button">Sil</button>`}<button class="btn btn-sm" data-th="varsayilan" type="button">Seçiliyi kurum varsayılanı yap</button>` : ""}<button class="btn btn-sm" data-th="camkapat" type="button">${document.documentElement.dataset.cam === "1" ? "Cam efektini kapat" : "Cam efektini aç"}</button></div>`;
    }
    drawEdit(adm) {
      const t = this.edit;
      const renk = (k, l, v, d) => `<label class="threnk"><input type="color" data-k="${k}" ${d ? `data-z="${d}"` : ""} value="${v}"> <span>${l}</span></label>`;
      this.host.innerHTML = `<div class="flex gap-2 items-center"><label>Tema adı <input class="inp" id="thAd" maxlength="40" style="width:220px" value="${esc(t.ad)}"></label></div>
      <div class="thedit">${TEMA_RENK.map(([k, l]) => renk(k, l, t.v[k])).join("")}${TEMA_ZEMIN.map((l, i) => renk("z" + i, l, t.zemin[i], i + 1)).join("")}</div>
      <div class="flex gap-3 items-center flex-wrap mt-2"><label class="opt"><input type="checkbox" id="thCam" ${t.cam ? "checked" : ""}> Cam (buzlu) görünüm</label>
      <label class="opt">Köşe yuvarlaklığı <input type="range" id="thRad" min="0" max="32" value="${t.rad}"> <span id="thRadV">${t.rad}px</span></label>
      <label class="opt">Bulanıklık <input type="range" id="thBlur" min="0" max="30" value="${t.blur}"> <span id="thBlurV">${t.blur}px</span></label>
      <label class="opt">Kart opaklığı <input type="range" id="thOpak" min="20" max="100" value="${t.opak}"> <span id="thOpakV">%${t.opak}</span></label></div>
      <div class="flex gap-2 mt-3"><button class="btn btn-primary" data-th="kaydet" type="button">Kaydet</button><button class="btn" data-th="vazgec" type="button">Vazgeç</button></div>
      <p class="muted sm">Değişiklikler anında ekranda görünür; Kaydet'e basmazsanız Vazgeç ile geri alınır.</p>`;
    }
    oku() {
      const t = this.edit, q = (s) => this.host.querySelector(s);
      t.ad = q("#thAd").value;
      t.cam = q("#thCam").checked;
      t.rad = +q("#thRad").value;
      t.blur = +q("#thBlur").value;
      t.opak = +q("#thOpak").value;
      this.host.querySelectorAll("input[type=color]").forEach((i) => {
        if (i.dataset.z) t.zemin[i.dataset.z - 1] = i.value; else t.v[i.dataset.k] = i.value;
      });
      return t;
    }
    input(e) {
      if (!this.edit) return;
      const t = this.oku(), q = (s) => this.host.querySelector(s);
      q("#thRadV").textContent = t.rad + "px";
      q("#thBlurV").textContent = t.blur + "px";
      q("#thOpakV").textContent = "%" + t.opak;
      Theme.uygula(t);
    }
    click(e) {
      const b = e.target.closest("[data-th]");
      if (!b) return;
      const [a, id] = b.dataset.th.split(":"), db = this.c.database, cur = Theme.secili(db);
      try {
        if (a === "sec") {
          Theme.sec(id);
        } else if (a === "camkapat") {
          const kapali = document.documentElement.dataset.cam === "1";
          try {
            if (kapali) localStorage.setItem("ozluk_cam", "0"); else localStorage.removeItem("ozluk_cam");
          } catch {
          }
          Theme.uygulaSecili();
        } else if (a === "yeni") {
          const t = JSON.parse(JSON.stringify(cur));
          t.id = "t" + Date.now().toString(36);
          t.ad = cur.ad + " (kopya)";
          t.hazir = false;
          this.edit = t;
          this.yeni = true;
        } else if (a === "duzenle") {
          this.edit = JSON.parse(JSON.stringify(cur));
          this.yeni = false;
        } else if (a === "sil") {
          if (!confirm(`“${cur.ad}” teması silinecek. Onaylıyor musunuz?`)) return;
          Theme.kaydet(this.c, Theme.ozel(db).filter((x) => x.id !== cur.id));
          if (Theme.varsayilan(db) === cur.id) Theme.varsayilanYap(this.c, "celik");
          Theme.sec("celik");
        } else if (a === "varsayilan") {
          Theme.varsayilanYap(this.c, cur.id);
          toast("Kurum varsayılan teması: " + cur.ad, "ok");
        } else if (a === "kaydet") {
          const t = this.oku(), o = Theme.ozel(db).filter((x) => x.id !== t.id);
          Theme.kaydet(this.c, [...o, t]);
          Theme.sec(t.id);
          this.edit = null;
        } else if (a === "vazgec") {
          this.edit = null;
          Theme.uygulaSecili();
        }
      } catch (err) {
        toast(err.message || String(err), "err");
        return;
      }
      this.draw();
    }
  };
