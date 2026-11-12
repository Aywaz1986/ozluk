  // src/js/services/orgDefaults.js
  // Kurum varsayılanı (Dilim 22): ayar `kurum_varsayilan` = { tema?, font?: {kapsam: font}, boyut?: {kapsam: boyut}, zoom? }.
  // Yönetici hangi parametrelerin kaydedileceğini onay kutularıyla seçer; seçilmeyenlere dokunulmaz.
  // Kişisel tercih her zaman kurum varsayılanının önündedir (tema: localStorage ozluk_tema, yazı: ozluk_font_settings_v1, zoom: zoom.txt).
  var KurumVar = {
    _zk: null,
    oku(db) {
      let o = {};
      try {
        o = JSON.parse(db?.get("SELECT deger FROM ayarlar WHERE anahtar='kurum_varsayilan'")?.deger || "{}") || {};
      } catch {
        o = {};
      }
      if (!o || typeof o !== "object") o = {};
      if (!o.tema) {
        try {
          const eski = db?.get("SELECT deger FROM ayarlar WHERE anahtar='tema_varsayilan'")?.deger;
          if (eski) o.tema = eski;
        } catch {
        }
      }
      return o;
    },
    // Kişisel yazı ayarının üzerine kurum varsayılanını (eksik alanlar için) bindirir
    birles(db, kisisel) {
      const k = this.oku(db), out = {};
      const ids = new Set([...Object.keys(k.font || {}), ...Object.keys(k.boyut || {}), ...Object.keys(kisisel || {})]);
      for (const id of ids) {
        const p = kisisel?.[id] || {};
        const size = p.size ?? k.boyut?.[id], font = p.font || k.font?.[id] || "";
        out[id] = {};
        if (size != null) out[id].size = size;
        if (font) out[id].font = font;
      }
      return out;
    },
    // Verilen anahtarları (null = kaldır) kurum varsayılanına işler; verilmeyen anahtarlara dokunmaz
    yaz(ctx, yama) {
      ctx.access.require("admin");
      let mevcut = {};
      try {
        mevcut = JSON.parse(ctx.database.get("SELECT deger FROM ayarlar WHERE anahtar='kurum_varsayilan'")?.deger || "{}") || {};
      } catch {
        mevcut = {};
      }
      const eski = this.oku(ctx.database).tema;
      if (eski && !mevcut.tema) mevcut.tema = eski;
      const yeni = { ...mevcut };
      for (const [k, v] of Object.entries(yama)) {
        if (v == null) delete yeni[k]; else yeni[k] = v;
      }
      ctx.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('kurum_varsayilan',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(yeni)]);
      ctx.database.run("DELETE FROM ayarlar WHERE anahtar='tema_varsayilan'");
      ctx.audit.log("Ayarlar", "Kurum varsayılanı güncellendi: " + Object.keys(yama).join(", "));
    },
    // Kişisel tercihleri siler; kurum varsayılanı geçerli olur (zoom için kurum değeri ya da %100)
    async kisiselSifirla(ctx) {
      try {
        localStorage.removeItem("ozluk_tema");
        localStorage.removeItem("ozluk_cam");
        localStorage.removeItem("ozluk_font_settings_v1");
      } catch {
      }
      const b = ctx.server?.b, k = this.oku(ctx.database);
      if (b) {
        try {
          await b.call("yakinlastirSifirla", { yuzde: k.zoom || 100 });
        } catch {
        }
      }
      Theme.uygulaSecili(ctx.database);
      ctx.fonts?.reload();
    },
    // Kişisel zoom yoksa kurum zoom değerini (kalıcı yazmadan) uygular
    async zoomUygula(ctx) {
      const b = ctx.server?.b, z = this.oku(ctx.database).zoom;
      if (!b || !z || this._zk === z) return;
      try {
        const r = await b.call("yakinlastirOku");
        this._zk = z;
        if (!r.kisisel && r.yuzde !== z) await b.call("yakinlastirUygula", { yuzde: z });
      } catch {
      }
    },
    async zoomSimdi(ctx) {
      try {
        return (await ctx.server?.b?.call("yakinlastirOku"))?.yuzde || null;
      } catch {
        return null;
      }
    },
    // Kapsam seçim penceresi
    async dialog(ctx) {
      const db = ctx.database, k = this.oku(db), th = Theme.secili(db), fs = ctx.fonts;
      const eff = fs ? this.birles(db, fs.saved) : {}, etiket = (id) => SCOPES.find((x) => x.id === id)?.l || id;
      const fontlar = Object.entries(eff).filter(([, v]) => v.font), boyutlar = Object.entries(eff).filter(([, v]) => v.size != null);
      const z = await this.zoomSimdi(ctx);
      const sat = (id, ad, simdi, kurum, dis) => `<label class="flex gap-2 items-start" style="margin:10px 0"><input type="checkbox" data-kv="${id}" ${dis ? "disabled" : ""}><span><b>${ad}</b><br><span class="muted sm">Seçili/şu anki: ${simdi}<br>Kurum varsayılanı: ${kurum}</span></span></label>`;
      const fontKur = Object.keys(k.font || {}).length, boyKur = Object.keys(k.boyut || {}).length;
      const body = document.createElement("div");
      body.innerHTML = `<p class="muted sm">İşaretlediğiniz ayarlar kurum varsayılanı olur; işaretlemedikleriniz değişmez. Kullanıcılar kendi oturumlarında bu ayarları kendi tercihlerine göre değiştirebilir (“Kurum varsayılanına dön” ile varsayılana geri dönerler).</p>
      ${sat("tema", "Tema", esc(th.ad), k.tema ? esc(Theme.liste(db).find((x) => x.id === k.tema)?.ad || k.tema) : "yok")}
      ${sat("font", "Yazı tipleri", fontlar.length ? fontlar.map(([id, v]) => esc(etiket(id)) + ": " + esc(v.font)).join(", ") : "özel yazı tipi yok (sistem yazı tipi)", fontKur ? fontKur + " alan" : "yok")}
      ${sat("boyut", "Yazı boyutları", boyutlar.length ? boyutlar.length + " alan özel" : "varsayılan boyutlar", boyKur ? boyKur + " alan" : "yok")}
      ${sat("zoom", "Ekran yakınlaştırma (%)", z ? "%" + z : "yalnızca masaüstü uygulamasında", k.zoom ? "%" + k.zoom : "yok", !z)}
      <label class="opt"><input type="checkbox" id="kvHepsi"> Tümünü seç</label>`;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-x type="button">Kapat</button><button class="btn" data-del type="button">Seçilenleri varsayılandan kaldır</button><button class="btn btn-primary" data-ok type="button">Seçilenleri varsayılan yap</button>';
      const m = openModal({ title: "Kurum varsayılanı: kapsam seçimi", content: body, footer: foot, width: 620 });
      const secili = () => [...body.querySelectorAll("[data-kv]:checked")].map((x) => x.dataset.kv);
      body.querySelector("#kvHepsi").onchange = (e) => body.querySelectorAll("[data-kv]:not(:disabled)").forEach((x) => x.checked = e.target.checked);
      foot.querySelector("[data-x]").onclick = () => m.close();
      const uygula = (sil) => {
        const s = secili();
        if (!s.length) return toast("En az bir ayar işaretleyin", "warn");
        try {
          const yama = {};
          if (s.includes("tema")) yama.tema = sil ? null : th.id;
          if (s.includes("font")) yama.font = sil || !fontlar.length ? null : Object.fromEntries(fontlar.map(([id, v]) => [id, v.font]));
          if (s.includes("boyut")) yama.boyut = sil || !boyutlar.length ? null : Object.fromEntries(boyutlar.map(([id, v]) => [id, v.size]));
          if (s.includes("zoom")) yama.zoom = sil ? null : z;
          this.yaz(ctx, yama);
          this._zk = null;
          ctx.fonts?.reload();
          m.close();
          toast(sil ? "Seçilenler kurum varsayılanından kaldırıldı" : "Kurum varsayılanı kaydedildi", "ok");
          ctx.bus.emit("kurumvar:changed");
        } catch (e) {
          toast(e.message || String(e), "err");
        }
      };
      foot.querySelector("[data-ok]").onclick = () => uygula(false);
      foot.querySelector("[data-del]").onclick = () => uygula(true);
    }
  };
