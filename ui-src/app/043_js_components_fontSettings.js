  // src/js/components/fontSettings.js
  var KEY2 = "ozluk_font_settings_v1";
  var LOGO = "ozluk_logo_v1";
  var WM = "ozluk_logo_wm_v1";
  var SCOPES = [
    { id: "genel", l: "Genel arayüz", h: "Üst menü ve düğmeler, durum çubuğu, bildirimler, onay/uyarı pencereleri, kayıtlı filtreler ve özel ayarı olmayan tüm metinler", v: "--fs-genel", ff: "--ff-genel", d: 13 },
    { id: "tablo", l: "Personel listesi", h: "Personel tablosu (satırlar, sütun başlıkları), sayfalama ve dipnot şeridi", v: "--fs-tablo", ff: "--ff-tablo", d: 13 },
    { id: "baslik", l: "Başlıklar", h: "Pencere başlıkları, bölüm başlıkları (Ayarlar, analiz, talepler), kart üstündeki ad", v: "--fs-baslik", ff: "--ff-baslik", d: 17 },
    { id: "form", l: "Form alanları", h: "Arama kutusu, filtreler, açılır listeler, giriş ve metin kutuları (tüm pencerelerde)", v: "--fs-form", ff: "--ff-form", d: 13 },
    { id: "kart", l: "Özlük kartı", h: "Özlük kartı sekmeleri (kimlik, iletişim, görev, belgeler, notlar), alan değerleri", v: "--fs-kart", ff: "--ff-kart", d: 14 },
    { id: "analiz", l: "Genel analiz", h: "Analiz ekranı: özet kartları, durum grupları, çubuk listeleri, doğum günleri", v: "--fs-analiz", ff: "--ff-analiz", d: 14 },
    { id: "talep", l: "Bilgi talepleri ekranı", h: "Talep listesi, durum sekmeleri, hatırlatma ve toplu işlem alanları", v: "--fs-talep", ff: "--ff-talep", d: 14 },
    { id: "org", l: "Organizasyon şeması", h: "Şema ağacı (direktörlük, müdürlük, birim satırları)", v: "--fs-org", ff: "--ff-org", d: 14 },
    { id: "rapor", l: "Rapor ve araç pencereleri", h: "Veri sağlığı, yedek fark raporu, yedekler, işlem günlüğü, mükerrer kayıtlar, içe/dışa aktarma, toplu düzenleme, toplu çıktı, çıktı ön izleme", v: "--fs-rapor", ff: "--ff-rapor", d: null },
    { id: "ayar", l: "Ayarlar penceresi", h: "Ayarlar penceresindeki tüm sekmelerin açıklama ve seçenek metinleri", v: "--fs-ayar", ff: "--ff-ayar", d: null },
    { id: "yeni", l: "Yeni kayıt ve talep pencereleri", h: "Yeni personel sihirbazı, hızlı kayıt, ayrılış kaydı, ek bilgi talebi ve yanıt pencereleri, fotoğraf kırpma", v: "--fs-yeni", ff: "--ff-yeni", d: null },
    { id: "album", l: "Albüm ekranı (kontrol paneli)", h: "Albüm ekranındaki ayar paneli, alan seçimi, birleştirme listesi, sayfa çubuğu ve önizleme özeti. Albüm sayfalarının içindeki yazılar (bölüm başlığı, ad, bilgi satırları) albümün kendi yazı ayarlarını kullanır", v: "--fs-album", ff: "--ff-album", d: null },
    { id: "cikti", l: "Yazdırma ve PDF çıktıları", h: "Özlük kartı yazdır/PDF/Word çıktısı ve toplu çıktı (dizin, imza listesi). Boyut punto (pt) cinsindendir; albüm çıktısı albümün kendi ayarını kullanır", v: "--fs-cikti", ff: "--ff-cikti", d: 11, pt: true }
  ];
  var ZOOM_STEPS = [50, 67, 75, 80, 85, 90, 95, 100, 110, 125, 150, 175, 200];
  var STABS = [["gorunum", "Görünüm", ""], ["org", "Organizasyon ve sayaç", "org"], ["guv", "Kullanıcılar ve güvenlik", "admin"], ["alan", "Özel alanlar", "admin"], ["talep", "Bilgi talebi", "admin"], ["sg", "Durum grupları", "admin"], ["belge", "Belge kontrol listesi", "admin"], ["ics", "Takvim aktarımı", "reveal"], ["kural", "Kurallar ve eşikler", "admin"], ["veri", "Veri koruma", "admin"]];
  var SYS = "Segoe UI, system-ui, -apple-system, Arial, sans-serif";
  var COMMON = ["Segoe UI", "Calibri", "Arial", "Tahoma", "Verdana", "Trebuchet MS", "Cambria", "Georgia", "Consolas"];
  var FontSettings = class {
    constructor(ctx) {
      this.c = ctx;
      this.saved = this.load();
      this.apply(this.saved);
      this.applyLogo();
      ctx.bus.on("db:changed", () => {
        if (!this.m?.el?.isConnected && !this.draft) this.apply(this.saved);
      });
    }
    load() {
      try {
        return JSON.parse(localStorage.getItem(KEY2)) || {};
      } catch {
        return {};
      }
    }
    cur(s0, id) {
      const s = KurumVar.birles(this.c.database, s0);
      const sc = SCOPES.find((x) => x.id === id);
      return { size: s[id]?.size ?? (sc.d ?? (s.genel?.size ?? 13)), font: s[id]?.font || "", follow: sc.d == null && s[id]?.size == null };
    }
    apply(s) {
      const r = document.documentElement.style;
      for (const sc of SCOPES) {
        const c = this.cur(s, sc.id);
        r.setProperty(sc.v, c.follow ? "var(--fs-genel)" : c.size);
        r.setProperty(sc.ff, c.font ? `"${c.font}", ${SYS}` : sc.d == null ? "var(--ff-genel)" : SYS);
      }
    }
    // Veritabanından yeni tercihler geldiğinde yerel değerleri yeniden okuyup uygular
    reload() {
      this.saved = this.load();
      this.draft = null;
      this.apply(this.saved);
      this.applyLogo();
    }
    getLogo() {
      return localStorage.getItem(LOGO) || "";
    }
    wm() {
      try {
        return { on: true, op: 8, sz: 100, ...JSON.parse(localStorage.getItem(WM) || "{}") };
      } catch {
        return { on: true, op: 8, sz: 100 };
      }
    }
    applyLogo() {
      const l = this.getLogo(), w = this.wm();
      document.querySelectorAll(".brand-mark").forEach((el) => {
        el.innerHTML = l ? `<img src="${l}" alt="Logo">` : "<span>ÖB</span>";
      });
      const wmEl = document.getElementById("watermark");
      if (!wmEl) return;
      wmEl.style.backgroundImage = l ? `url(${l})` : "none";
      wmEl.style.opacity = l && w.on ? w.op / 100 : 0;
      wmEl.style.backgroundSize = `min(${Math.min(100, 70 * w.sz / 100).toFixed(1)}vw, ${Math.round(760 * w.sz / 100)}px)`;
    }
    open() {
      this.draft = JSON.parse(JSON.stringify(this.saved));
      this.draftSy = null;
      this.tab = "gorunum";
      this.fonts = COMMON.slice();
      this.m = openModal({ title: USER_COPY ? "Yazı ayarları" : "Ayarlar", width: USER_COPY ? 900 : 1400, cls: USER_COPY ? "fitf" : "fit setmodal", content: '<div class="setroot"></div>', onRequestClose: () => this.cancel() });
      this.root = this.m.body.querySelector(".setroot");
      this.m.foot.innerHTML = '<button class="btn" data-a="reset" type="button">Yazı ayarlarını varsayılana döndür</button><div class="grow"></div><button class="btn" data-a="cancel" type="button">Vazgeç</button><button class="btn btn-primary" data-a="save" type="button">Kaydet</button>';
      this.m.foot.onclick = (e) => this.act(e.target.closest("[data-a]")?.dataset.a);
      this.root.addEventListener("click", (e) => {
        const b = e.target.closest("[data-st]");
        if (b) this.showTab(b.dataset.st);
      });
      this.root.addEventListener("click", (e) => this.act(e.target.closest("[data-a]")?.dataset.a));
      this.root.addEventListener("input", (e) => this.onInput(e));
      this.root.addEventListener("change", (e) => this.onInput(e));
      this.render();
    }
    showTab(id) {
      this.tab = id;
      const rb = this.m.foot.querySelector("[data-a=reset]");
      if (rb) rb.hidden = id !== "gorunum";
      this.root.querySelectorAll(".spanel").forEach((p) => {
        p.hidden = p.dataset.p !== id;
      });
      this.root.querySelectorAll(".stabbtn").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.st === id)));
    }
    render() {
      const fontOpts = (cur) => [.../* @__PURE__ */ new Set([...this.fonts, ...cur ? [cur] : []])].map((f) => `<option ${f === cur ? "selected" : ""}>${esc(f)}</option>`).join("");
      const fontSec = () => `<section><h4 class="sec ft-baslik">Yazı tipi ve boyutu</h4>${SCOPES.map((s) => {
        const c = this.cur(this.draft, s.id);
        return `<div class="setrow"><div><b>${esc(s.l)}</b><div class="muted sm">${esc(s.h)}</div></div>
      <select class="sel ft-form" data-font="${s.id}"><option value="">${s.d == null ? "Genel arayüzle aynı" : "Varsayılan (Segoe UI)"}</option>${fontOpts(c.font)}</select>
      <input type="number" class="inp ft-form w-20" min="9" max="40" step="0.5" data-size="${s.id}" value="${c.size}" aria-label="${esc(s.l)} boyutu (${s.pt ? "pt" : "px"})"></div>`;
      }).join("")}
      <div class="flex gap-2 mt-2 flex-wrap"><button class="btn btn-sm" data-a="local" type="button">Bilgisayardaki fontları yükle</button><input class="inp ft-form" id="customFont" placeholder="Özel font adı yazın, Enter"></div></section>`;
      if (USER_COPY) {
        this.root.innerHTML = `<p class="muted sm">Yalnızca bu bilgisayardaki görünümü etkiler; veriyi ve diğer kullanıcıları etkilemez.</p>${fontSec()}`;
        return;
      }
      const w = this.wm();
      const { mask } = this.c;
      const sy = this.draftSy || (this.draftSy = this.c.repo.sayacAyar());
      const P = (id, need = "") => `<div class="spanel" data-p="${id}" ${need ? `data-need="${need}"` : ""} ${this.tab === id ? "" : "hidden"}>`;
      this.root.innerHTML = `<div class="stabs" role="tablist">${STABS.map(([id, l, need]) => `<button type="button" class="stabbtn" role="tab" data-st="${id}" ${need ? `data-need="${need}"` : ""} aria-selected="${this.tab === id}">${l}</button>`).join("")}</div>${P("gorunum")}<section><h4 class="sec ft-baslik">Ekran yakınlaştırma</h4><p class="muted sm">Tüm arayüzü büyütür veya küçültür (tarayıcıdaki gibi). Klavyeden <b>Ctrl +</b>, <b>Ctrl −</b>, <b>Ctrl 0</b> ve <b>Ctrl + fare tekerleği</b> de çalışır; seçim bu bilgisayarda hatırlanır.</p>
      <div class="flex gap-2 items-center flex-wrap"><button class="btn btn-sm" data-a="zoom-out" type="button" aria-label="Uzaklaştır">−</button><select class="sel ft-form" id="zmSel" aria-label="Yakınlaştırma yüzdesi">${ZOOM_STEPS.map((p) => `<option value="${p}" ${p === 100 ? "selected" : ""}>%${p}</option>`).join("")}</select><button class="btn btn-sm" data-a="zoom-in" type="button" aria-label="Yakınlaştır">+</button><button class="btn btn-sm" data-a="zoom-0" type="button">%100</button><input type="number" class="inp ft-form" id="zmNum" min="50" max="200" step="1" placeholder="elle %" style="width:84px" aria-label="Yakınlaştırmayı elle girin (50–200)"><button class="btn btn-sm" data-a="zoom-num" type="button">Uygula</button><span class="muted sm" id="zmNote"></span></div></section><section class="mt-4"><h4 class="sec ft-baslik">Adınız</h4><div class="setrow"><div><b>Bu bilgisayardaki kullanıcı adı</b><div class="muted sm">Dosya başkasında açıkken karşı tarafa “kim düzenliyor” bilgisi olarak gösterilir.</div></div><input id="myName" class="inp ft-form" maxlength="40" value="${esc(myName())}" placeholder="Örn: Murat"></div></section>${fontSec()}
      <section class="mt-4"><h4 class="sec ft-baslik">Tema</h4><div id="thHost"></div>
      <div class="thbtns mt-2">${this.c.access.can("admin") ? '<button class="btn btn-sm" data-a="kv-set" type="button" title="Tema, yazı tipi, yazı boyutu ve yakınlaştırma için kapsam seçerek">Kurum varsayılanı yap…</button>' : ""}<button class="btn btn-sm" data-a="kv-reset" type="button" title="Kendi tema, yazı ve yakınlaştırma tercihlerinizi siler">Kurum varsayılanına dön</button></div></section>
      <section class="mt-4"><h4 class="sec ft-baslik">Logo</h4><div class="flex gap-2 items-center flex-wrap"><label class="btn btn-sm">Logo seç<input type="file" id="logoIn" accept="image/*" hidden></label><button class="btn btn-sm" data-a="rmlogo" type="button">Kaldır</button>
        <label class="opt"><input type="checkbox" id="wmOn" ${w.on ? "checked" : ""}> Arka plan filigranı</label><label class="opt">Görünürlük <input type="range" id="wmOp" min="2" max="30" value="${w.op}"> <span id="wmVal">%${w.op}</span></label>
        <label class="opt">Boyut <input type="range" id="wmSz" min="20" max="200" step="5" value="${w.sz}" aria-label="Filigran boyutu"> <span id="wmSzVal">%${w.sz}</span></label></div>
        <p class="muted sm mt-1">Filigran ekranda ve özlük kartının PDF/yazdırma çıktısında aynı görünürlük ve boyutla kullanılır.</p></section></div>
      ${P("org")}<section data-need="org"><h4 class="sec ft-baslik">Organizasyon şeması</h4><p class="muted sm">Direktörlük, müdürlük, birim ve alt dalları tanımlayın; bölüm filtreleri bu şemadan beslenir. Şema veritabanında (ozluk.db) saklanır.</p><button class="btn" data-a="org" type="button">Organizasyon şemasını düzenle…</button></section>
      <section class="mt-4" data-need="admin"><h4 class="sec ft-baslik">Personel sayacı ve analiz</h4><p class="muted sm">Seçtikleriniz “Personel listesi” yanındaki sayıya dahil edilmez. <b>“Ayrılan personeli sayma”</b> ayrıca Genel analiz rakamlarından da ayrılanları çıkarır. Her durumda personel tabloda ve dışa aktarmada görünmeye devam eder; kayıtlar değişmez.</p>
        <p class="muted sm">Ayrılan personel her zaman sayaç, analiz, organizasyon şeması ve durum gruplarının dışındadır; yalnızca bilgi amaçlı listede durur.</p>
        ${this.c.org.size > 0 ? `<label class="opt"><input type="checkbox" id="syBagsiz" ${sy.bagsiz ? "checked" : ""}> Şemaya bağlı olmayanları sayma</label>
        <div class="muted sm mt-1">Sayılmayacak birimler (alt dalları da dahil):</div><div class="syorg">${this.c.org.flat().map((x) => `<label class="opt" style="padding-left:${x.depth * 18}px"><input type="checkbox" data-syorg="${x.node.id}" ${sy.org.includes(x.node.id) ? "checked" : ""}> ${esc(x.node.ad)}</label>`).join("")}</div>` : '<p class="muted sm">Organizasyon şeması tanımlandığında birim bazlı hariç tutma burada görünür.</p>'}
        <label class="opt mt-1"><input type="checkbox" id="syDahil" ${sy.analizDahil ? "checked" : ""}> Sayılmayan birimleri Genel analiz ve Veri sağlığına dahil et</label>
        <p class="muted sm">İşaretlenirse yukarıda sayılmayan birimler personel sayacına dahil edilmez ama Genel analiz rakamlarına ve Veri sağlığı taramasına girer.</p>
        <p class="muted sm mt-1">Sayaç şu an: <b id="syNow">${this.c.repo.sayacCount()}</b></p>${(() => { const o = this.c.repo.analizKapsamOzet(); return `<p class="muted sm">Analiz kapsamı: aktif <b>${o.aktif}</b> kişiden <b>${o.kapsamda}</b> kişi kapsamda (şemaya bağlı olmayan aktif: ${o.bagsizDisarda}; sayılmayan ${o.dislananBirim} birimdeki aktif kişi: ${o.dislananBirimKisi}; “şemaya bağlı olmayanları sayma”: ${o.bagsizAyar ? "açık" : "kapalı"}).</p>`; })()}</section></div>
${(() => { const a = this.c.requests.ayar(), ta = (id, v, r) => `<textarea id="${id}" class="inp ft-form" rows="${r}" style="width:100%">${esc(v)}</textarea>`; return `${P("talep", "admin")}<section><h4 class="sec ft-baslik">Bilgi talebi e-posta şablonu</h4><p class="muted sm">Yer tutucular: {Ad Soyad} {Sicil} {Tarih} {Alan Sayısı} {Amaç} {Alanlar} {İmza}. Hatırlatma şablonunda ayrıca {Konu} (asıl e-postanın konusu) ve {Orijinal Mesaj} (asıl e-postanın metni) kullanılabilir.</p>
        <div class="setrow"><b>Varsayılan süre (gün)</b><input id="btGun" type="number" min="1" max="365" class="inp ft-form" style="width:90px" value="${a.gun}"></div>
        <b>Yeni personel — konu</b><input id="btKY" class="inp ft-form" style="width:100%" value="${esc(a.konu_yeni)}"><b>Yeni personel — gövde</b>${ta("btGY", a.govde_yeni, 8)}
        <b>Ek bilgi / güncelleme — konu</b><input id="btKE" class="inp ft-form" style="width:100%" value="${esc(a.konu_ek)}"><b>Ek bilgi / güncelleme — gövde</b>${ta("btGE", a.govde_ek, 8)}
        ${(() => { this.hat = { cur: "", "": { k: a.konu_hat, g: a.govde_hat } }; for (const t of ["yeni", "eksik", "guncelle"]) this.hat[t] = { k: a["konu_hat_" + t], g: a["govde_hat_" + t] }; return ""; })()}<div class="setrow"><div><b>Hatırlatma şablonu</b><div class="muted sm">“Ortak” tüm türlerde kullanılır. Bir türe özel şablon yazarsanız o tür için ortak yerine o kullanılır; boş bırakırsanız ortak geçerli olur.</div></div><select id="btHT" class="sel ft-form"><option value="">Ortak (tüm türler)</option><option value="yeni">Yeni personel formu</option><option value="eksik">Eksik bilgi</option><option value="guncelle">Güncelleme</option></select></div>
        <b>Hatırlatma — konu</b><input id="btKH" class="inp ft-form" style="width:100%" value="${esc(a.konu_hat)}"><b>Hatırlatma — gövde</b>${ta("btGH", a.govde_hat, 6)}
        <div class="mt-1"><button class="btn btn-sm" data-a="bt-hat-reset" type="button">Hatırlatma şablonunu varsayılana döndür</button></div>
        <b>İmza</b>${ta("btIm", a.imza, 2)}</section></div>`; })()}
      ${P("guv", "admin")}<section><h4 class="sec ft-baslik">Hassas veri</h4><label class="opt" data-need="admin"><input type="checkbox" id="maskOn" ${mask.enabled ? "checked" : ""}> Hassas alanları maskele (TC kimlik, sağlık, adres, pasaport, klerans…). Gösterme ve kart açma işlemleri günlüğe yazılır.</label>
        <div class="mt-3 encbox" data-need="admin" data-local="1"><b>Kullanıcı rolleri ve PIN</b>
          <p class="muted sm">PIN tanımlanınca araç her açılışta rol ve PIN ister; ${RULES.kilitDk} dakika işlem yapılmazsa otomatik kilitlenir. İlk olarak Yönetici PIN’i belirlenir. Rol yetkileri arayüz düzeyindedir; dosyanın kendisini korumak için veritabanı şifrelemesini de açın.</p>
          ${Object.keys(ROLES).map((r) => {
        const on = !!this.c.access.cfg[r], can = on || this.c.access.configured || r === "yonetici";
        return `<div class="setrow"><div><b>${ROLES[r]}</b> ${on ? '<span class="tag t-ok">PIN var</span>' : '<span class="tag">tanımsız</span>'}<div class="muted sm">${ROLE_HELP[r]}</div></div><div class="flex gap-2"><button class="btn btn-sm" data-a="role-set:${r}" ${can ? "" : "disabled"} type="button">${on ? "PIN’i değiştir" : "PIN belirle"}</button>${on ? `<button class="btn btn-sm" data-a="role-del:${r}" type="button">Kaldır</button>` : ""}</div></div>`;
      }).join("")}
          <div class="setrow"><div><b>Güvenlik sorusu</b> ${this.c.access.hasQuestion ? '<span class="tag t-ok">tanımlı</span>' : '<span class="tag">tanımsız</span>'}<div class="muted sm">Giriş ekranında “Şifremi unuttum”: soru doğru cevaplanırsa yeni PIN belirlenebilir. Soru ve cevap özeti veritabanında (ozluk.db) saklanır.</div></div><div class="flex gap-2"><button class="btn btn-sm" data-a="sq-set" ${this.c.access.cfg.yonetici ? "" : "disabled"} type="button">${this.c.access.hasQuestion ? "Değiştir" : "Soru belirle"}</button>${this.c.access.hasQuestion ? '<button class="btn btn-sm" data-a="sq-del" type="button">Kaldır</button>' : ""}</div></div>
        </div></section>
      <section class="mt-4 srvonly" data-need="admin"><h4 class="sec ft-baslik">Kullanıcılar ve yetkiler (SQL Server)</h4><p class="muted sm">Uygulamaya girebilen kişiler, rolleri, kapsamları ve kişiye özel yetkiler sunucuda tutulur. Bağlantı izni AD grubundan gelir; kişinin rolü ve kapsamı burada tanımlanır. Yalnızca kapsamı olmayan yönetici düzenleyebilir.</p><button class="btn btn-sm btn-primary" data-a="srv-users" type="button">Kullanıcılar ve yetkiler…</button></section>
      <section class="mt-4 srvonly" data-need="admin"><h4 class="sec ft-baslik">Asgari uygulama sürümü (SQL Server)</h4><p class="muted sm">Bu sürümden eski exe sunucuya bağlanamaz. Yeni sürümü dağıttıktan sonra eskilerin kapanması için yükseltin.</p><button class="btn btn-sm" data-a="srv-asgari" type="button">Asgari sürümü görüntüle / değiştir…</button></section>
      <section class="mt-4 srvonly" data-need="admin"><h4 class="sec ft-baslik">Acil kapatma</h4><p class="muted sm">Uygulamayı yönetici dışındaki herkese anında kapatır: açık oturumlara uyarı gösterilir ve kapanır, yeni giriş engellenir.</p><button class="btn btn-sm" data-a="srv-acil" type="button">Acil kapatma…</button></section>
      <section class="mt-4" data-need="admin" data-local="1"><h4 class="sec ft-baslik">Kullanıcı kopyaları</h4><p class="muted sm">Kullanıcılara verilecek tek dosyalık kopyalar. Her kopyanın <b>kendi kimliği, kapsamı</b> (belirli birimler ve/veya durum grupları) ve <b>sürüm kuralı</b> vardır; hepsi bu veritabanındaki kayıt defterinden yönetilir. Kopya masaüstünde kendi sekmesinde açılır ve yalnızca ortak veritabanı klasörüne bağlanır. <b>Hangi işlevlerin açık olacağını</b> (silme, içe/dışa aktarma, toplu düzenleme, hassas alan, günlük vb.) her kopya için siz seçersiniz; yedek, ayarlar ve rol/PIN hiçbir kopyada yoktur. Kısıtlar arayüz düzeyindedir; gerçek koruma için klasör izinlerini de ayarlayın.</p>
        <div class="mt-1"><button class="btn btn-sm btn-primary" data-a="ucopy" type="button">Kopyaları yönet…</button> <span class="muted sm">${this.c.copies.read().length} kopya tanımlı · Sürüm: ${esc(APP_BUILD)}</span></div></section></div>
      ${P("sg", "admin")}<div id="sgHost"></div></div>
      ${P("belge", "admin")}<div id="bgHost"></div></div>
      ${P("ics", "reveal")}<div id="icsHost"></div></div>
      ${P("kural", "admin")}${(() => {
        const R = RULES, num = (id, v, lo, hi, w = 90) => `<input type="number" id="${id}" class="inp ft-form" style="width:${w}px" min="${lo}" max="${hi}" value="${v}">`;
        return `<section><h4 class="sec ft-baslik">Uyarı eşikleri</h4><p class="muted sm">Aşağıdaki değerler araçta sabit değildir; kurumunuzun kurallarına göre buradan değiştirin. Değişiklik anında geçerli olur.</p>
        <div class="setrow"><div><b>MSB süresi uyarı günü</b><div class="muted sm">MSB geçerlilik tarihi bu kadar gün içinde dolacaksa “yaklaşan” sayılır (analiz kartları, liste filtresi, açılış uyarısı).</div></div>${num("rlMsb", R.msbGun, 1, 3650)}</div>
        <div class="setrow"><div><b>Otomatik kilit süresi (dakika)</b><div class="muted sm">Rol/PIN tanımlıysa bu süre işlem yapılmazsa ekran kilitlenir.</div></div>${num("rlKilit", R.kilitDk, 1, 600)}</div></section>
        <section class="mt-4"><h4 class="sec ft-baslik">Yeni personel ve dosya sınırları</h4>
        <div class="setrow"><div><b>Yeni personel en küçük yaş</b><div class="muted sm">Yeni personel sihirbazındaki doğum tarihi ve işe başlama denetimi.</div></div>${num("rlYeni", R.yeniYasMin, 0, 60, 70)}</div>
        <div class="setrow"><div><b>Profil fotoğrafı en büyük boyut (MB)</b></div>${num("rlFoto", R.fotoMB, 1, 50, 70)}</div>
        <div class="setrow"><div><b>Belge: PDF en büyük boyut (MB)</b></div>${num("rlPdf", R.pdfMB, 1, 6, 70)}</div>
        <div class="setrow"><div><b>Belge: resim dosyası en büyük boyut (MB)</b><div class="muted sm">Resimler küçültülmez, olduğu gibi saklanır; bu sınırı aşan dosya reddedilir (en çok 6 MB).</div></div>${num("rlBMB", R.belgeMB, 1, 6, 70)}</div>
        <div class="setrow"><div><b>Kayıt başına en çok belge</b></div>${num("rlBAd", R.belgeAdet, 1, 500, 70)}</div>
        <div class="setrow"><div><b>En çok özel alan sayısı</b></div>${num("rlOz", R.ozelMax, 1, 500, 70)}</div></section>
        <section class="mt-4"><h4 class="sec ft-baslik">Liste ve rapor sınırları</h4>
        <div class="setrow"><div><b>Analiz dağılım listelerinde gösterilecek satır</b><div class="muted sm">Fazlası “+N diğer” olarak özetlenir.</div></div>${num("rlAnS", R.analizSatir, 3, 100, 70)}</div>
        <div class="setrow"><div><b>Yedek fark raporunda ekranda gösterilecek en çok kişi</b><div class="muted sm">Excel çıktısı her zaman tamamını içerir.</div></div>${num("rlFS", R.farkSatir, 50, 5000, 80)}</div>
        <div class="setrow"><div><b>Yeni personelde kabul edilen en büyük yaş</b><div class="muted sm">Sihirbazda doğum tarihi bu yaştan eskiyse hata verilir.</div></div>${num("rlDMax", R.dogumMaxYas, 30, 150, 70)}</div></section>
        <section class="mt-4"><h4 class="sec ft-baslik">Veri sağlığı kuralları</h4>
        <div class="setrow"><div><b>Geçerli yaş aralığı (doğum tarihi)</b><div class="muted sm">Bu aralığın dışındaki yaşlar “mantıksız” sayılır.</div></div><div class="flex gap-2 items-center" style="white-space:nowrap">en az ${num("rlYMin", R.yasMin, 0, 60, 70)} en çok ${num("rlYMax", R.yasMax, 20, 120, 70)}</div></div>
        <div class="setrow"><div><b>İşe başlarken en küçük yaş</b></div>${num("rlIse", R.iseYasMin, 0, 60, 70)}</div>
        <label class="opt"><input type="checkbox" id="rlAdB" ${R.adBuyuk ? "checked" : ""}> Ad soyad tamamen BÜYÜK harfse uyar</label>
        <label class="opt"><input type="checkbox" id="rlAdK" ${R.adKucuk ? "checked" : ""}> Ad soyad tamamen küçük harfse uyar</label>
        <div class="muted sm mt-2">Çalıştırılacak kontroller (işaretsiz olan kontrol Veri sağlığı ekranında atlanır):</div>
        <div class="syorg">${HC_CHECKS.map((c) => `<label class="opt"><input type="checkbox" data-rlchk="${c.id}" ${R.kapali.includes(c.id) ? "" : "checked"}> ${esc(hcLabel(c))}</label>`).join("")}</div>
        <div class="mt-2"><button class="btn btn-sm" data-a="rl-reset" type="button">Bu sekmedeki değerleri varsayılana döndür</button></div></section>
        <section class="mt-4"><h4 class="sec ft-baslik">Ayarları taşı (çevrim dışı ortam / başka bilgisayar)</h4>
        <p class="muted sm">Kurallar, içe aktarma şablonları, yedek ve sayaç ayarları, bilgi talebi şablonu, organizasyon seviye adları ile bu tarayıcıya özel ayarlar (yazı tipleri, logo, filigran, tablo sütunları, albüm yazıları) tek JSON dosyasına alınır. Kullanıcı PIN’leri ve güvenlik sorusu dosyaya <b>yazılmaz</b>.</p>
        <div class="flex gap-2 flex-wrap"><button class="btn btn-sm" data-a="set-export" type="button">Ayarları dosyaya aktar</button><label class="btn btn-sm">Ayar dosyası yükle<input type="file" id="setImp" accept=".json,application/json" hidden></label></div></section>`;
      })()}</div>
      ${P("alan", "admin")}<div id="cfHost"></div><section style="margin-top:22px" class="srvonly" data-need="admin"><div id="phHost"></div></section></div>
      ${P("veri", "admin")}<section><h4 class="sec ft-baslik">Belgeler ve dosya boyutu</h4>${(() => {
        const d = this.c.docs.stats();
        return `<p class="sm">Veritabanı dosyası: <b>${fmtBytes(d.db)}</b> · Belgeler: <b>${d.n}</b> dosya, <b>${fmtBytes(d.bytes)}</b>${d.orig > d.bytes * 1.15 ? ` <span class="muted">(sıkıştırma ile ${fmtBytes(d.orig - d.bytes)} tasarruf)</span>` : ""}</p><p class="muted sm">Belgeler ozluk.db içinde saklanır; her yedek de aynı oranda büyür. Otomatik yedek sayısını belge hacmine göre ayarlayın.${d.db > 314572800 ? " <b>Dosya 300 MB’ı aştı: yavaşlama olabilir, eski belgeleri azaltmayı düşünün.</b>" : ""}</p>`;
      })()}</section>
      <section><h4 class="sec ft-baslik">Otomatik yedekleme</h4>${(() => {
        const b = this.c.backup.cfg();
        return `<label class="opt"><input type="checkbox" id="bkOto" ${b.oto ? "checked" : ""}> Günün ilk bağlantısında otomatik yedek al (klasörde bugün yedek yoksa)</label>
        <div class="setrow"><div><b>Saklanacak otomatik yedek sayısı</b><div class="muted sm">Fazlası en eskiden başlayarak silinir. 0 = sınırsız. Elle alınan yedekler ve “öncesi” yedekleri asla silinmez.</div></div><input type="number" id="bkKeep" class="inp ft-form w-20" min="0" max="365" value="${b.sakla}"></div>
        <div class="setrow"><div><b>Yedek uyarısı (gün)</b><div class="muted sm">Son yedek bu kadar günden eskiyse analiz sayfasında uyarı çıkar.</div></div><input type="number" id="bkWarn" class="inp ft-form w-20" min="1" max="365" value="${b.uyari}"></div>`;
      })()}</section>
      <section><h4 class="sec ft-baslik">Veritabanı</h4>
        <div class="encbox"><b>Veritabanı şifreleme</b> — ${this.c.crypto.active ? '<span class="tag t-ok">Açık</span>' : '<span class="tag t-amb">Kapalı</span>'}
          <p class="muted sm">Açıldığında ozluk.db ve yeni yedekler parola ile şifrelenir (AES-256); araç her açılışta parola ister. Parola unutulursa veri kurtarılamaz.</p>${this.c.crypto.active ? '<label class="opt"><input type="checkbox" id="encRem"> Bu bilgisayarda parolayı hatırla (varsayılan açık: parola bir kez girilince bir daha sorulmaz; kapatırsanız her açılışta sorulur)</label><p class="muted sm">Parola saklanmaz; dışa çıkarılamayan bir anahtar bu tarayıcı profilinde tutulur. Bu bilgisayarı ve Windows oturumunu kullanan herkes veritabanını açabilir; ortak bilgisayarlarda işaretlemeyin. Parola değiştirilirse hatırlama yeni parolaya geçer.</p>' : ""}
          <div class="flex gap-2 flex-wrap">${this.c.crypto.active ? '<button class="btn btn-sm" data-a="enc-pw" type="button">Parolayı değiştir</button><button class="btn btn-sm" data-a="enc-off" type="button">Şifrelemeyi kaldır</button>' : '<button class="btn btn-sm" data-a="enc-on" type="button">Şifrelemeyi aç</button>'}</div></div></section>
      <section data-need="admin"><h4 class="sec ft-baslik">İzleri sil</h4><p class="muted sm">Bu bilgisayardaki tarayıcı kayıtlarını (ad, tercihler, hatırlanan şifre, klasör bağlantısı) ve/veya bağlı klasördeki veritabanı, kilit ve yedekleri kalıcı olarak siler. Geri alınamaz.</p><button class="btn btn-sm btn-danger" data-a="wipe" type="button">Tüm izleri sil…</button></section></div>`;
      const sgh = this.root.querySelector("#sgHost");
      if (sgh) new StatusGroupsPanel(this.c).mount(sgh);
      const er = this.root.querySelector("#encRem");
      if (er) this.c.crypto.isRemembered().then((v) => {
        er.checked = v;
      });
      const phh = this.root.querySelector("#phHost");
      if (phh) new PhPanel(this.c).mount(phh);
      const bgh = this.root.querySelector("#bgHost");
      if (bgh) new DocTypesPanel(this.c).mount(bgh);
      const ich = this.root.querySelector("#icsHost");
      if (ich) this.c.ics.mount(ich);
      this.zoomOku();
      const thh = this.root.querySelector("#thHost");
      if (thh) new ThemePanel(this.c).mount(thh);
      const cf = this.root.querySelector("#cfHost");
      if (cf) new CustomFieldsPanel(this.c).mount(cf);
    }
    // Ekran yakınlaştırma (yalnızca exe içinde; tarayıcıda köprü yoktur)
    async zoomSet(p) {
      const b = this.c.server?.b, note = this.root.querySelector("#zmNote");
      if (!b) return void (note && (note.textContent = "Yalnızca masaüstü uygulamasında çalışır"));
      try {
        const r = await b.call("yakinlastirYaz", { yuzde: p });
        const sel = this.root.querySelector("#zmSel");
        if (sel) {
          if (![...sel.options].some((o) => +o.value === r.yuzde)) sel.add(new Option("%" + r.yuzde, r.yuzde));
          sel.value = String(r.yuzde);
        }
      } catch (er) {
        toast(er.message || String(er), "err");
      }
    }
    async zoomOku() {
      const b = this.c.server?.b;
      if (!b) return;
      try {
        const r = await b.call("yakinlastirOku"), sel = this.root.querySelector("#zmSel");
        if (sel) {
          if (![...sel.options].some((o) => +o.value === r.yuzde)) sel.add(new Option("%" + r.yuzde, r.yuzde));
          sel.value = String(r.yuzde);
        }
      } catch {
      }
    }
    zoomAdim(d) {
      const cur = +(this.root.querySelector("#zmSel")?.value || 100);
      return d > 0 ? ZOOM_STEPS.find((x) => x > cur) ?? cur : [...ZOOM_STEPS].reverse().find((x) => x < cur) ?? cur;
    }
    async onInput(e) {
      var _a, _b, _c, _d;
      const t = e.target;
      if (t.id === "zmNum") return e.type === "change" && t.value ? this.root.querySelector('[data-a="zoom-num"]')?.click() : void 0;
      if (t.id === "zmSel") return e.type === "change" ? this.zoomSet(+t.value) : void 0;
      if (e.type === "change" && (/^rl(Msb|Kilit|YMin|YMax|Ise|AdB|AdK|Yeni|Foto|Pdf|BMB|BAd|BKe|BKa|Oz|AnS|FS|DMax)$/.test(t.id || "") || t.dataset.rlchk)) {
        const q = (id) => this.root.querySelector(id);
        try {
          const v = this.c.rules.save({ msbGun: q("#rlMsb").value, kilitDk: q("#rlKilit").value, yasMin: q("#rlYMin").value, yasMax: q("#rlYMax").value, iseYasMin: q("#rlIse").value, yeniYasMin: q("#rlYeni").value, fotoMB: q("#rlFoto").value, pdfMB: q("#rlPdf").value, belgeMB: q("#rlBMB").value, belgeAdet: q("#rlBAd").value, belgeKenar: RULE_DEFAULTS.belgeKenar, belgeKalite: RULE_DEFAULTS.belgeKalite, ozelMax: q("#rlOz").value, analizSatir: q("#rlAnS").value, farkSatir: q("#rlFS").value, dogumMaxYas: q("#rlDMax").value, adBuyuk: q("#rlAdB").checked, adKucuk: q("#rlAdK").checked, kapali: [...this.root.querySelectorAll("[data-rlchk]")].filter((x) => !x.checked).map((x) => x.dataset.rlchk) });
          q("#rlMsb").value = v.msbGun;
          q("#rlKilit").value = v.kilitDk;
          q("#rlYMin").value = v.yasMin;
          q("#rlYMax").value = v.yasMax;
          q("#rlIse").value = v.iseYasMin;
          q("#rlYeni").value = v.yeniYasMin;
          q("#rlFoto").value = v.fotoMB;
          q("#rlPdf").value = v.pdfMB;
          q("#rlBMB").value = v.belgeMB;
          q("#rlBAd").value = v.belgeAdet;
          q("#rlOz").value = v.ozelMax;
          q("#rlAnS").value = v.analizSatir;
          q("#rlFS").value = v.farkSatir;
          q("#rlDMax").value = v.dogumMaxYas;
          this.c.bus.emit("db:changed", { lazy: true });
        } catch (e2) {
          toast(e2.message, "err");
        }
      } else if (t.id === "btHT" && e.type === "change") {
        this.hatKeep();
        this.hat.cur = t.value;
        const h = this.hat[t.value] || { k: "", g: "" };
        this.root.querySelector("#btKH").value = h.k || "";
        this.root.querySelector("#btGH").value = h.g || "";
      } else if (t.id === "encRem" && e.type === "change") {
        try {
          await this.c.crypto.remember(t.checked);
          this.c.crypto.setOptOut(!t.checked);
          this.c.audit.log("Güvenlik", t.checked ? "Şifreleme parolası bu bilgisayarda hatırlanıyor" : "Hatırlanan şifreleme anahtarı bu bilgisayardan silindi");
          toast(t.checked ? "Bu bilgisayarda hatırlanacak" : "Hatırlama kapatıldı");
        } catch (e2) {
          t.checked = !t.checked;
          toast(e2.message, "err");
        }
      } else if (t.id === "setImp" && e.type === "change") {
        const f = t.files[0];
        t.value = "";
        if (f) this.importSettings(f);
      } else if ((t.id === "bkOto" || t.id === "bkKeep" || t.id === "bkWarn") && e.type === "change") {
        const q = (id) => this.root.querySelector(id);
        try {
          this.c.backup.setCfg({ oto: q("#bkOto").checked, sakla: q("#bkKeep").value, uyari: q("#bkWarn").value });
        } catch (e2) {
          toast(e2.message, "err");
        }
      } else if (t.id === "myName") {
        try {
          localStorage.setItem("ozluk_kisi", t.value.trim());
        } catch {
        }
      } else if (t.dataset.font !== void 0) {
        ((_a = this.draft)[_b = t.dataset.font] || (_a[_b] = {})).font = t.value;
        this.apply(this.draft);
      } else if (t.dataset.size !== void 0) {
        const v = parseFloat(t.value);
        if (v >= 9 && v <= 40) {
          ((_c = this.draft)[_d = t.dataset.size] || (_c[_d] = {})).size = v;
          this.apply(this.draft);
          if (t.dataset.size === "genel") this.root.querySelectorAll("[data-size]").forEach((i) => { const sc = SCOPES.find((x) => x.id === i.dataset.size); if (sc.d == null && this.draft[sc.id]?.size == null) i.value = v; });
        }
      } else if (t.id === "customFont" && e.type === "change" && t.value.trim()) {
        this.fonts.push(t.value.trim());
        t.value = "";
        this.render();
      } else if (t.id === "logoIn" && e.type === "change" && t.files[0]) this.setLogo(t.files[0]);
      else if (t.id === "wmOn" || t.id === "wmOp" || t.id === "wmSz") {
        const on = this.root.querySelector("#wmOn").checked, op = +this.root.querySelector("#wmOp").value, sz = +this.root.querySelector("#wmSz").value;
        this.root.querySelector("#wmVal").textContent = "%" + op;
        this.root.querySelector("#wmSzVal").textContent = "%" + sz;
        localStorage.setItem(WM, JSON.stringify({ on, op, sz }));
        this.applyLogo();
      } else if (t.id === "syAyr" || t.id === "syBagsiz" || t.id === "syDahil" || t.dataset.syorg !== void 0) {
        const sy = this.draftSy;
        if (t.id === "syBagsiz") sy.bagsiz = t.checked;
        else if (t.id === "syDahil") sy.analizDahil = t.checked;
        else {
          const id = +t.dataset.syorg;
          sy.org = t.checked ? [.../* @__PURE__ */ new Set([...sy.org, id])] : sy.org.filter((x) => x !== id);
        }
      } else if (t.id === "maskOn" && e.type === "change") {
        this.c.mask.setEnabled(t.checked);
        this.c.bus.emit("db:changed", { lazy: true });
      }
    }
    // Logo sunucuda ortak ayar olarak da tutulur ("logo_data"): her bilgisayarda aynı logo, açılış ekranında da görünür
    pushLogo(dataUrl) {
      try {
        if (dataUrl) this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES (?,?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", ["logo_data", dataUrl]);
        else this.c.database.run("DELETE FROM ayarlar WHERE anahtar=?", ["logo_data"]);
      } catch (e) {
        console.warn("[logo]", e);
      }
    }
    // Sunucudaki ortak logoyu bu bilgisayara al (bir sonraki açılışta açılış ekranı da kullanır)
    syncLogo() {
      try {
        const s = this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar=?", ["logo_data"])?.deger || "";
        if (s && s !== localStorage.getItem(LOGO)) {
          localStorage.setItem(LOGO, s);
          this.applyLogo();
        } else if (!s && localStorage.getItem(LOGO) && this.c.server?.me?.rol === "yonetici") this.pushLogo(localStorage.getItem(LOGO));
      } catch (e) {
        console.warn("[logo]", e);
      }
    }
    async setLogo(file) {
      if (file.size > 3 * 1048576) return toast("Logo 3 MB’tan küçük olmalı", "warn");
      const url = URL.createObjectURL(file);
      try {
        const img = await new Promise((res, rej) => {
          const i = new Image();
          i.onload = () => res(i);
          i.onerror = () => rej(new Error("Görsel okunamadı"));
          i.src = url;
        });
        const sc = Math.min(1, 480 / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.width * sc);
        cv.height = Math.round(img.height * sc);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        const dataUrl = cv.toDataURL("image/png");
        localStorage.setItem(LOGO, dataUrl);
        this.applyLogo();
        this.pushLogo(dataUrl);
      } catch (e) {
        toast(e.message, "err");
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    async importSettings(f) {
      try {
        const b = JSON.parse(await f.text());
        if (b?.tur !== "ozluk-ayarlar") throw new Error("Geçerli bir ayar dosyası değil");
        const r = await confirmDialog({ title: "Ayar dosyası yüklensin mi?", message: `<p><b>${esc(f.name)}</b> (${esc(b.tarih || "tarih yok")}) içindeki ayarlar mevcut ayarların üzerine yazılır: ${Object.keys(b.db || {}).length} veritabanı ayarı, ${Object.keys(b.ls || {}).length} tarayıcı ayarı.</p><p class="muted sm">Personel kayıtları, PIN’ler ve güvenlik sorusu değişmez.</p>`, buttons: [{ id: "go", label: "Yükle", kind: "primary" }, { id: null, label: "Vazgeç" }] });
        if (r !== "go") return;
        const n = this.c.rules.importBundle(b);
        this.saved = this.load();
        this.draft = JSON.parse(JSON.stringify(this.saved));
        this.draftSy = null;
        this.apply(this.saved);
        this.applyLogo();
        this.render();
        this.showTab("kural");
        toast(`Ayarlar yüklendi (${n.nDb} + ${n.nLs}). Tablo sütunları ve albüm yazıları için sayfayı yenileyin.`);
      } catch (e) {
        console.error(e);
        toast("Ayar dosyası yüklenemedi: " + e.message, "err");
      }
    }
    // Hatırlatma şablonu düzenleyicisi: seçili türün alanlarını bellekteki taslağa yazar / taslaktan yükler
    hatKeep() {
      const q = (id) => this.root.querySelector("#" + id);
      if (!this.hat || !q("btKH")) return;
      this.hat[this.hat.cur] = { k: q("btKH").value, g: q("btGH").value };
    }
    hatPayload() {
      this.hatKeep();
      const h = this.hat, o = { konu_hat: h[""].k, govde_hat: h[""].g };
      for (const t of ["yeni", "eksik", "guncelle"]) {
        o["konu_hat_" + t] = h[t].k || "";
        o["govde_hat_" + t] = h[t].g || "";
      }
      return o;
    }
    async act(a) {
      if (!a) return;
      if (a === "save") {
        if (this.draftSy && this.c.access.can("admin")) {
          this.c.repo.setSayacAyar(this.draftSy);
          this.c.bus.emit("db:changed", { lazy: true });
        }
        if (this.c.access.can("admin")) {
          const g = (id) => this.root.querySelector("#" + id);
          if (g("btGun")) this.c.requests.setAyar({ gun: Math.max(1, Math.min(365, +g("btGun").value || 7)), konu_yeni: g("btKY").value, konu_ek: g("btKE").value, govde_yeni: g("btGY").value, govde_ek: g("btGE").value, ...this.hatPayload(), imza: g("btIm").value });
          this.c.bus.emit("db:changed", { lazy: true });
        }
        localStorage.setItem(KEY2, JSON.stringify(this.draft));
        this.saved = JSON.parse(JSON.stringify(this.draft));
        this.m.close();
        toast("Ayarlar kaydedildi");
      } else if (a === "cancel") this.cancel();
      else if (a === "bt-hat-reset") {
        const q = (id) => this.root.querySelector("#" + id);
        const ort = !this.hat.cur;
        q("btKH").value = ort ? BT_DEFAULTS.konu_hat : "";
        q("btGH").value = ort ? BT_DEFAULTS.govde_hat : "";
        toast("Hatırlatma şablonu varsayılana döndü (türe özelde boşaltıldı); kaydetmek için Kaydet’e basın");
      } else if (a === "rl-reset") {
        try {
          this.c.rules.reset();
          this.c.bus.emit("db:changed", { lazy: true });
          this.render();
          this.showTab("kural");
          toast("Varsayılan değerlere dönüldü");
        } catch (e) {
          toast(e.message, "err");
        }
      } else if (a === "set-export") {
        const b = this.c.rules.exportBundle();
        download(new Blob([JSON.stringify(b, null, 1)], { type: "application/json" }), `ozluk_ayarlar_${fileStamp()}.json`);
        this.c.audit.log("Dışa aktarma", "Ayarlar dosyaya aktarıldı");
        toast("Ayar dosyası indirildi");
      } else if (a === "kv-set") KurumVar.dialog(this.c);
      else if (a === "kv-reset") {
        await KurumVar.kisiselSifirla(this.c);
        this.draft = {};
        this.render();
        toast("Kişisel görünüm tercihleriniz silindi; kurum varsayılanı geçerli", "ok");
      } else if (a === "reset") {
        this.draft = {};
        this.apply(this.draft);
        this.render();
      } else if (a === "org") this.c.bus.emit("ui:org");
      else if (a === "sq-set" || a === "sq-del") {
        try {
          await (a === "sq-set" ? setSecurityQuestion(this.c) : removeSecurityQuestion(this.c));
        } catch (e) {
          console.error(e);
          toast(e.message, "err");
        }
        if (this.m?.el?.isConnected) this.render();
      } else if (a === "srv-users") {
        if (this.c.server?._kullaniciEkrani && this.c.server.me?.rol === "yonetici" && this.c.server.me.kapsam_org_id == null) this.c.server._kullaniciEkrani();
        else toast("Kullanıcı yönetimi için tüm kurum kapsamlı yönetici olmalısınız", "warn");
      } else if (a === "zoom-num") {
        const v = Math.round(+this.root.querySelector("#zmNum")?.value);
        if (!v || v < 50 || v > 200) return toast("Yakınlaştırma 50 ile 200 arasında bir sayı olmalı", "warn");
        this.zoomSet(v);
      } else if (a === "zoom-in" || a === "zoom-out" || a === "zoom-0") {
        this.zoomSet(a === "zoom-0" ? 100 : this.zoomAdim(a === "zoom-in" ? 1 : -1));
      } else if (a === "srv-acil") {
        if (this.c.server?._acilEkrani && this.c.server.me?.rol === "yonetici") this.c.server._acilEkrani();
        else toast("Yalnızca yönetici kullanabilir", "warn");
      } else if (a === "srv-asgari") {
        if (this.c.server?._asgariEkrani && this.c.server.me?.rol === "yonetici") this.c.server._asgariEkrani();
        else toast("Yalnızca yönetici değiştirebilir", "warn");
      } else if (a.startsWith("role-")) {
        try {
          const [k, r] = a.split(":");
          await (k === "role-set" ? setRolePin(this.c, r) : removeRolePin(this.c, r));
        } catch (e) {
          console.error(e);
          toast(e.message, "err");
        }
        if (this.m?.el?.isConnected) this.render();
      } else if (a === "ucopy") {
        try {
          this.c.copies.manager.open();
        } catch (e) {
          console.error(e);
          toast("Kopya yönetimi açılamadı: " + e.message, "err");
        }
      } else if (a === "wipe") {
        try {
          await wipeTraces(this.c);
        } catch (e) {
          console.error(e);
          toast("İzler silinemedi: " + e.message, "err");
        }
      } else if (a === "enc-on" || a === "enc-pw" || a === "enc-off") {
        try {
          await { "enc-on": enableEncryption, "enc-pw": changePassword, "enc-off": disableEncryption }[a](this.c);
        } catch (e) {
          console.error(e);
          toast("Şifreleme işlemi başarısız: " + e.message, "err");
        }
        if (this.m?.el?.isConnected) this.render();
      } else if (a === "rmlogo") {
        localStorage.removeItem(LOGO);
        this.applyLogo();
        this.pushLogo(null);
      } else if (a === "local") {
        if (!window.queryLocalFonts) return toast("Bu tarayıcı yerel font listesini desteklemiyor; özel font adını elle yazın", "warn");
        try {
          const l = await window.queryLocalFonts();
          this.fonts = [.../* @__PURE__ */ new Set([...COMMON, ...l.map((f) => f.family)])].sort();
          this.render();
          toast(`${this.fonts.length} font yüklendi`);
        } catch (e) {
          toast("Font izni verilmedi", "warn");
        }
      }
    }
    cancel() {
      this.apply(this.saved);
      this.m.close();
    }
  };

