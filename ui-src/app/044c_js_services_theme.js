  // src/js/services/theme.js
  // Temalar (Dilim 21): tanımlar ortak ayar `temalar` (yalnız özel temalar; JSON dizi), kurum varsayılanı `tema_varsayilan`,
  // kişisel seçim localStorage `ozluk_tema` (PREF_KEYS ile sunucuya kişisel olarak eşlenir). Hazır temalar koddadır, silinemez.
  var TEMA_RENK = [["page", "Sayfa zemini"], ["ink", "Ana koyu renk"], ["ink2", "İkincil koyu renk"], ["steel", "Vurgu rengi"], ["steeld", "Vurgu (koyu)"], ["ice", "Açık vurgu zemini"], ["ice2", "Çok açık zemin"], ["line", "Çizgi / kenarlık"], ["txt", "Yazı rengi"], ["muted", "Soluk yazı"], ["side", "Sol menü (üst renk)"], ["side2", "Sol menü (alt renk)"], ["navon", "Seçili menü / tablo başlığı"], ["card", "Kart zemini"]];
  var TEMA_ZEMIN = ["Zemin rengi 1", "Zemin rengi 2", "Zemin rengi 3"];
  var TEMA_HEX = /^#[0-9a-fA-F]{6}$/;
  var TEMA_VARS = { page: "--page", ink: "--ink", ink2: "--ink2", steel: "--steel", steeld: "--steeld", ice: "--ice", ice2: "--ice2", line: "--line", txt: "--txt", muted: "--muted", navon: "--navon" };
  var TEMA_CELIK = { id: "celik", ad: "Çelik", hazir: true, cam: false, rad: 8, blur: 0, opak: 100, zemin: ["#eef3f9", "#eef3f9", "#eef3f9"], v: { page: "#eef3f9", ink: "#0f2238", ink2: "#17304d", steel: "#2e6db4", steeld: "#245a97", ice: "#eaf2fb", ice2: "#f5f9fd", line: "#d3dfec", txt: "#16283c", muted: "#5b6e84", side: "#0f2238", side2: "#0f2238", navon: "#17304d", card: "#ffffff" } };
  var TEMA_GOK = { id: "gokmavi", ad: "Gök Mavi", hazir: true, cam: true, rad: 22, blur: 16, opak: 50, zemin: ["#9dc1f6", "#c9b8f4", "#92d3ee"], v: { page: "#dbe6f6", ink: "#14305a", ink2: "#1c3f78", steel: "#2f6fd0", steeld: "#2459ad", ice: "#e6effc", ice2: "#f2f7fe", line: "#c4d6ee", txt: "#10243f", muted: "#546a88", side: "#3a78dc", side2: "#1d4592", navon: "#2f5fb0", card: "#ffffff" } };
  var TEMA_HAZIR = [TEMA_CELIK, TEMA_GOK];
  var Theme = {
    _db: null,
    ozel(db) {
      let r = [];
      try {
        r = JSON.parse((db || this._db)?.get("SELECT deger FROM ayarlar WHERE anahtar='temalar'")?.deger || "[]");
      } catch {
        r = [];
      }
      return (Array.isArray(r) ? r : []).map((x) => this.temizle(x)).filter(Boolean).slice(0, 20);
    },
    // Geçersiz/eksik alanları güvenli değerle tamamlar; kimliği ve adı yoksa null
    temizle(t) {
      if (!t || typeof t !== "object") return null;
      const id = String(t.id || "").replace(/[^a-z0-9_]/g, "").slice(0, 40), ad = String(t.ad || "").trim().slice(0, 40);
      if (!id || !ad || TEMA_HAZIR.some((h) => h.id === id)) return null;
      const taban = TEMA_CELIK, v = {};
      for (const [k] of TEMA_RENK) v[k] = TEMA_HEX.test(t.v?.[k] || "") ? t.v[k] : taban.v[k];
      const z = TEMA_ZEMIN.map((_, i) => TEMA_HEX.test(t.zemin?.[i] || "") ? t.zemin[i] : v.page);
      const n = (x, a, b, d) => Number.isFinite(+x) ? Math.min(b, Math.max(a, Math.round(+x))) : d;
      return { id, ad, hazir: false, cam: !!t.cam, rad: n(t.rad, 0, 32, 8), blur: n(t.blur, 0, 30, 0), opak: n(t.opak, 20, 100, 100), zemin: z, v };
    },
    liste(db) {
      return [...TEMA_HAZIR, ...this.ozel(db)];
    },
    varsayilan(db) {
      try {
        return (db || this._db)?.get("SELECT deger FROM ayarlar WHERE anahtar='tema_varsayilan'")?.deger || "celik";
      } catch {
        return "celik";
      }
    },
    secili(db) {
      let id = null;
      try {
        id = localStorage.getItem("ozluk_tema");
      } catch {
      }
      const l = this.liste(db);
      return l.find((x) => x.id === id) || l.find((x) => x.id === this.varsayilan(db)) || TEMA_CELIK;
    },
    rgba(hex, opak) {
      const n = parseInt(hex.slice(1), 16);
      return opak >= 100 ? hex : `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${(opak / 100).toFixed(2)})`;
    },
    uygula(t) {
      const el = document.documentElement, s = el.style;
      for (const [k, name] of Object.entries(TEMA_VARS)) s.setProperty(name, t.v[k]);
      s.setProperty("--side", t.v.side === t.v.side2 ? t.v.side : `linear-gradient(165deg,${t.v.side},${t.v.side2})`);
      s.setProperty("--th", t.v.navon);
      s.setProperty("--card", this.rgba(t.v.card, t.cam ? t.opak : 100));
      s.setProperty("--card-duz", t.v.card);
      s.setProperty("--rad", t.rad + "px");
      s.setProperty("--blur", t.blur + "px");
      s.setProperty("--zemin", t.cam ? `radial-gradient(circle at 12% 8%,${t.zemin[0]} 0,transparent 42%),radial-gradient(circle at 88% 18%,${t.zemin[1]} 0,transparent 38%),radial-gradient(circle at 55% 100%,${t.zemin[2]} 0,transparent 42%),${t.v.page}` : t.v.page);
      let kapali = false;
      try {
        kapali = localStorage.getItem("ozluk_cam") === "0";
      } catch {
      }
      el.dataset.cam = t.cam && !kapali ? "1" : "0";
      el.dataset.tema = t.id;
    },
    uygulaSecili(db) {
      if (db) this._db = db;
      this.uygula(this.secili(db));
    },
    sec(id) {
      try {
        localStorage.setItem("ozluk_tema", id);
      } catch {
      }
      this.uygulaSecili();
    },
    // Yönetici: özel temaları kaydet
    kaydet(ctx, liste) {
      ctx.access.require("admin");
      const t = liste.map((x) => this.temizle(x));
      if (t.some((x) => !x)) throw new Error("Tema adı boş olamaz");
      const ad = t.map((x) => x.ad.toLowerCase());
      if (new Set(ad).size !== ad.length || TEMA_HAZIR.some((h) => ad.includes(h.ad.toLowerCase()))) throw new Error("Bu adda başka bir tema var");
      if (t.length > 20) throw new Error("En çok 20 özel tema tanımlanabilir");
      ctx.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('temalar',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(t)]);
      ctx.audit.log("Ayarlar", "Temalar güncellendi");
      this.uygulaSecili(ctx.database);
    },
    varsayilanYap(ctx, id) {
      ctx.access.require("admin");
      if (!this.liste(ctx.database).some((x) => x.id === id)) throw new Error("Tema bulunamadı");
      ctx.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('tema_varsayilan',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [id]);
      ctx.audit.log("Ayarlar", "Kurum varsayılan teması: " + id);
    }
  };
