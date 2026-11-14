  // src/js/services/theme.js
  // Temalar (Dilim 21): tanımlar ortak ayar `temalar` (yalnız özel temalar; JSON dizi), kurum varsayılanı `tema_varsayilan`,
  // kişisel seçim localStorage `ozluk_tema` (PREF_KEYS ile sunucuya kişisel olarak eşlenir). Hazır temalar koddadır, silinemez.
  var TEMA_RENK = [["page", "Sayfa zemini"], ["ink", "Ana koyu renk"], ["ink2", "İkincil koyu renk"], ["steel", "Vurgu rengi"], ["steeld", "Vurgu (koyu)"], ["ice", "Açık vurgu zemini"], ["ice2", "Çok açık zemin"], ["line", "Çizgi / kenarlık"], ["txt", "Yazı rengi"], ["muted", "Soluk yazı"], ["side", "Sol menü (üst renk)"], ["side2", "Sol menü (alt renk)"], ["navon", "Seçili menü / tablo başlığı"], ["card", "Kart zemini"]];
  var TEMA_ZEMIN = ["Zemin rengi 1", "Zemin rengi 2", "Zemin rengi 3"];
  var TEMA_HEX = /^#[0-9a-fA-F]{6}$/;
  var TEMA_VARS = { page: "--page", ink: "--ink", ink2: "--ink2", steel: "--steel", steeld: "--steeld", ice: "--ice", ice2: "--ice2", line: "--line", txt: "--txt", muted: "--muted", navon: "--navon" };
  var TEMA_CELIK = { id: "celik", ad: "Çelik", hazir: true, cam: false, rad: 8, blur: 0, opak: 100, zemin: ["#eef3f9", "#eef3f9", "#eef3f9"], v: { page: "#eef3f9", ink: "#0f2238", ink2: "#17304d", steel: "#2e6db4", steeld: "#245a97", ice: "#eaf2fb", ice2: "#f5f9fd", line: "#d3dfec", txt: "#16283c", muted: "#5b6e84", side: "#0f2238", side2: "#0f2238", navon: "#17304d", card: "#ffffff" } };
  var TEMA_GOK = { id: "gokmavi", ad: "Gök Mavi", hazir: true, cam: true, rad: 22, blur: 16, opak: 50, zemin: ["#9dc1f6", "#c9b8f4", "#92d3ee"], v: { page: "#dbe6f6", ink: "#14305a", ink2: "#1c3f78", steel: "#2f6fd0", steeld: "#2459ad", ice: "#e6effc", ice2: "#f2f7fe", line: "#c4d6ee", txt: "#10243f", muted: "#546a88", side: "#3a78dc", side2: "#1d4592", navon: "#2f5fb0", card: "#ffffff" } };
  var TEMA_XADLAR = ["ac1", "ac2", "onac", "glow", "navbg", "navfg", "navsh", "bd", "gsh", "zebra", "zh", "thbg", "thfg", "sidebg", "sidetxt", "hovn", "inbg", "inbd", "btnbg", "btnbd", "hov", "brandt"];
  var TEMA_KOYU_VARS = { bd: "rgba(255,255,255,.16)", zebra: "rgba(255,255,255,.04)", zh: "rgba(255,255,255,.1)", thbg: "rgba(255,255,255,.1)", thfg: "#ffffff", sidebg: "rgba(255,255,255,.07)", sidetxt: "#d0d8ee", hovn: "rgba(255,255,255,.1)", inbg: "rgba(255,255,255,.07)", inbd: "rgba(255,255,255,.2)", btnbg: "rgba(255,255,255,.08)", btnbd: "rgba(255,255,255,.18)", hov: "rgba(255,255,255,.16)", navbg: "rgba(255,255,255,.16)", navfg: "#ffffff" };
  var TEMA_BUZUL = { id: "buzul", ad: "Buzul", hazir: true, cam: true, rad: 16, blur: 16, opak: 55, zemin: ["#a9cdff", "#c6b8ff", "#9fdcf5"], v: { page: "#d9e8fb", ink: "#102a43", ink2: "#1c4a80", steel: "#2f86f0", steeld: "#2a6fd0", ice: "#e8f2ff", ice2: "#f3f8ff", line: "#c3d6ee", txt: "#102a43", muted: "#4a6580", side: "#ffffff", side2: "#ffffff", navon: "#2c5fa8", card: "#ffffff" }, x: { ac1: "#2f86f0", ac2: "#5a7bff", onac: "#ffffff", glow: "rgba(47,134,240,.38)", navbg: "rgba(255,255,255,.92)", navfg: "#0c4a9e", navsh: "0 4px 12px rgba(40,90,160,.18)", bd: "rgba(255,255,255,.8)", gsh: "0 8px 26px rgba(40,90,160,.16)", zebra: "rgba(255,255,255,.45)", zh: "rgba(255,255,255,.85)", thbg: "rgba(255,255,255,.7)", thfg: "#0f2d52", sidebg: "rgba(255,255,255,.55)", sidetxt: "#2b4763", brandt: "#12385f", hovn: "rgba(255,255,255,.7)", inbg: "rgba(255,255,255,.7)", inbd: "rgba(120,160,210,.5)", btnbg: "rgba(255,255,255,.6)", btnbd: "rgba(255,255,255,.85)", hov: "rgba(255,255,255,.9)" } };
  var TEMA_GECE = { id: "gececami", ad: "Gece Camı", hazir: true, cam: true, rad: 16, blur: 18, opak: 62, zemin: ["#4a32c8", "#1b6fd1", "#a02d85"], v: { page: "#0b1020", ink: "#eaf0ff", ink2: "#c9d4f5", steel: "#8d7bff", steeld: "#6a5cff", ice: "#1f2350", ice2: "#171a3d", line: "#3a3f6e", txt: "#eaf0ff", muted: "#aab6d8", side: "#141234", side2: "#0c1a3a", navon: "#2e3170", card: "#1b1f48" }, x: { ac1: "#6a5cff", ac2: "#d33fa8", onac: "#ffffff", glow: "rgba(150,90,255,.5)", navsh: "0 0 18px rgba(110,90,255,.4)", gsh: "0 10px 30px rgba(0,0,0,.4)", sidetxt: "#b9c4e4" } };
  var TEMA_GUNBATIMI = { id: "gunbatimi", ad: "Gün Batımı", hazir: true, cam: true, rad: 16, blur: 16, opak: 52, zemin: ["#ffb98a", "#ff9fc0", "#cdb6ff"], v: { page: "#fbe3d6", ink: "#3a1f2e", ink2: "#6a2f4c", steel: "#e0397a", steeld: "#c22a66", ice: "#ffe9de", ice2: "#fff5ef", line: "#efc9c9", txt: "#3a1f2e", muted: "#7a5062", side: "#ffffff", side2: "#ffffff", navon: "#b0245e", card: "#ffffff" }, x: { ac1: "#ff8a3d", ac2: "#e0397a", onac: "#ffffff", glow: "rgba(224,57,122,.38)", navbg: "rgba(255,255,255,.9)", navfg: "#b0245e", navsh: "0 4px 12px rgba(190,80,100,.2)", bd: "rgba(255,255,255,.8)", gsh: "0 8px 26px rgba(190,80,100,.18)", zebra: "rgba(255,255,255,.45)", zh: "rgba(255,255,255,.85)", thbg: "rgba(255,255,255,.7)", thfg: "#4a1f36", sidebg: "rgba(255,255,255,.5)", sidetxt: "#6a3a4e", brandt: "#4a1f36", hovn: "rgba(255,255,255,.7)", inbg: "rgba(255,255,255,.7)", inbd: "rgba(200,120,140,.45)", btnbg: "rgba(255,255,255,.6)", btnbd: "rgba(255,255,255,.85)", hov: "rgba(255,255,255,.9)" } };
  var TEMA_OKYANUS = { id: "okyanus", ad: "Okyanus", hazir: true, cam: true, rad: 16, blur: 18, opak: 62, zemin: ["#0f8a86", "#146a9a", "#1b8a63"], v: { page: "#04222c", ink: "#e4fbff", ink2: "#bfe9ef", steel: "#12c9c0", steeld: "#0fa8a0", ice: "#0d3a45", ice2: "#082f3a", line: "#1f5a66", txt: "#e4fbff", muted: "#9cc9cf", side: "#05404a", side2: "#062f3d", navon: "#0e5560", card: "#0a3844" }, x: { ac1: "#12c9c0", ac2: "#1a9bd8", onac: "#032028", glow: "rgba(18,201,192,.45)", navsh: "0 0 18px rgba(18,201,192,.35)", gsh: "0 10px 30px rgba(0,20,30,.45)", sidetxt: "#a8d8dd" } };
  var TEMA_HAZIR = [TEMA_CELIK, TEMA_GOK, TEMA_BUZUL, TEMA_GECE, TEMA_GUNBATIMI, TEMA_OKYANUS];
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
      const x = {};
      for (const k of TEMA_XADLAR) {
        const d = t.x?.[k];
        if (typeof d === "string" && d.length <= 90 && /^[#a-zA-Z0-9(),.%\s-]+$/.test(d) && !/url|import|expr/i.test(d)) x[k] = d;
      }
      return { id, ad, hazir: false, cam: !!t.cam, rad: n(t.rad, 0, 32, 8), blur: n(t.blur, 0, 30, 0), opak: n(t.opak, 20, 100, 100), zemin: z, v, x };
    },
    liste(db) {
      return [...TEMA_HAZIR, ...this.ozel(db)];
    },
    varsayilan(db) {
      try {
        return KurumVar.oku(db || this._db).tema || "celik";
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
    // Kart zemininin açıklığı: koyu tema (yazı açık, zemin koyu) otomatik anlaşılır
    koyuMu(t) {
      const n = parseInt(t.v.card.slice(1), 16);
      return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255 < 0.45;
    },
    uygula(t) {
      const el = document.documentElement, s = el.style;
      const koyu = this.koyuMu(t), xx = { ...(koyu ? TEMA_KOYU_VARS : {}), ...(t.x || {}) };
      const gl = (hex) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},.38)`; };
      xx.ac1 = xx.ac1 || t.v.steel;
      xx.ac2 = xx.ac2 || t.v.steeld;
      xx.onac = xx.onac || "#ffffff";
      xx.glow = xx.glow || gl(xx.ac1);
      for (const k of TEMA_XADLAR) {
        if (xx[k]) s.setProperty("--" + k, xx[k]);
        else s.removeProperty("--" + k);
      }
      el.dataset.koyu = koyu ? "1" : "0";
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
      if (!this.liste(ctx.database).some((x) => x.id === id)) throw new Error("Tema bulunamadı");
      KurumVar.yaz(ctx, { tema: id });
    }
  };
