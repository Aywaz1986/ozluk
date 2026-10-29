  // src/js/services/infoRequests.js
  var BT_TUR = { yeni: "Yeni personel formu", eksik: "Eksik bilgi", guncelle: "Güncelleme" };
  var BT_DURUM = { gonderildi: "Gönderildi", yanit: "Yanıt geldi", uygulandi: "Uygulandı", iptal: "İptal", gecti: "Süresi geçti" };
  // Personelden istenmeyen (kurumun doldurduğu / kimlik) alanlar: yeni personel formunda sorulmaz
  // Güncelleme/eksik bilgi talebinde hiçbir zaman istenemeyen alanlar
  var BT_NEVER_KEYS = ["foto"];
  // Kurumun doldurduğu alanlar (talep listesinde “kurum” etiketiyle gösterilir; istenirse personelden de talep edilebilir)
  var BT_KURUM_KEYS = ["sicil_no", "adi_soyadi", "bolum", "ayrilis_tarihi", "ayrilis_nedeni", "msb_no", "msb_st", "nato_klerans", "aktif_vize_drm", "kullanici_adi", "sap_ka", "masraf_yeri", "ana_hesap", "internet_pc", "intranet_pc"];
  var BT_FORM_VERSION = "1";
  var BT_DEFAULTS = {
    gun: 7,
    konu_yeni: "Özlük Bilgi Formu – {Ad Soyad} (Sicil: {Sicil})",
    konu_ek: "Özlük bilgi talebi – {Ad Soyad} (Sicil: {Sicil})",
    govde_yeni: "Sayın {Ad Soyad},\n\nAramıza hoş geldiniz. Özlük kaydınızın oluşturulabilmesi için ekteki Excel formunu doldurmanızı rica ederiz.\n\n1. Ekteki dosyayı açın ve yalnızca sarı hücreleri doldurun (yıldızlı alanlar zorunludur).\n2. Listeli alanlarda seçim yapın, tarihleri gg.aa.yyyy biçiminde yazın.\n3. Dosya adını değiştirmeden, bu maile yanıt olarak ekleyip gönderin.\n4. Son gönderim tarihi: {Tarih}\n\nBilgileriniz yalnızca özlük işlemlerinde ve ilgili mevzuat kapsamında kullanılacaktır. Lütfen formu kurum dışındaki kişilerle paylaşmayın.\n\n{İmza}",
    govde_ek: "Sayın {Ad Soyad},\n\nÖzlük kaydınızda {Amaç} için aşağıdaki bilgilere ihtiyaç duyulmaktadır:\n{Alanlar}\n\n1. Ekteki Excel formunu açın ve yalnızca sarı hücreleri doldurun. Boş bıraktığınız alanlar değişmeyecektir.\n2. Listeli alanlarda seçim yapın, tarihleri gg.aa.yyyy biçiminde yazın.\n3. Dosya adını değiştirmeden, bu maile yanıt olarak ekleyip gönderin.\n4. Son gönderim tarihi: {Tarih}\n\nBilgileriniz yalnızca özlük işlemlerinde ve ilgili mevzuat kapsamında kullanılacaktır. Lütfen formu kurum dışındaki kişilerle paylaşmayın.\n\n{İmza}",
    konu_hat: "Hatırlatma: {Konu}",
    govde_hat: "Daha önce ilettiğimiz bilgi formunun yanıtını henüz alamadık. Formu ekte tekrar paylaşıyorum.\n\n{Orijinal Mesaj}",
    konu_hat_yeni: "",
    govde_hat_yeni: "",
    konu_hat_eksik: "",
    govde_hat_eksik: "",
    konu_hat_guncelle: "",
    govde_hat_guncelle: "",
    imza: "İyi çalışmalar."
  };
  var btP2 = (n) => String(n).padStart(2, "0");
  var btToday = () => {
    const d = new Date();
    return `${d.getFullYear()}-${btP2(d.getMonth() + 1)}-${btP2(d.getDate())}`;
  };
  var btAddDays = (iso, n) => {
    const [y, m, d] = iso.split("-").map(Number), t = new Date(y, m - 1, d + n);
    return `${t.getFullYear()}-${btP2(t.getMonth() + 1)}-${btP2(t.getDate())}`;
  };
  var btDaysTo = (iso) => {
    if (!iso) return null;
    const [y, m, d] = iso.split("-").map(Number), [y0, m0, d0] = btToday().split("-").map(Number);
    return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y0, m0 - 1, d0)) / 864e5);
  };
  var btGuid = () => {
    const b = new Uint8Array(16);
    (globalThis.crypto || window.crypto).getRandomValues(b);
    b[6] = b[6] & 15 | 64;
    b[8] = b[8] & 63 | 128;
    const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`.toUpperCase();
  };
  var InfoRequestService = class {
    constructor(ctx) {
      this.c = ctx;
      this.d = ctx.database;
    }
    // ---- ayarlar ----
    ayar() {
      try {
        const v = JSON.parse(this.d.get("SELECT deger FROM ayarlar WHERE anahtar='bilgi_talebi'")?.deger);
        return { ...BT_DEFAULTS, ...v, gun: Math.max(1, Math.min(365, parseInt(v.gun, 10) || BT_DEFAULTS.gun)) };
      } catch {
        return { ...BT_DEFAULTS };
      }
    }
    setAyar(a) {
      this.c.access?.require("admin");
      const cur = { ...this.ayar(), ...a };
      this.d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('bilgi_talebi',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(cur)]);
      this.c.audit.log("Ayar", "Bilgi talebi ayarları güncellendi");
    }
    // sayaçtan hariç tutma (Ayarlar > Organizasyon ve sayaç)
    haricAyar() {
      try {
        return !!JSON.parse(this.d.get("SELECT deger FROM ayarlar WHERE anahtar='bilgi_bekleyen_haric'")?.deger);
      } catch {
        return false;
      }
    }
    setHaric(v) {
      this.c.access?.require("admin");
      this.d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('bilgi_bekleyen_haric',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(!!v)]);
    }
    // ---- alan kümeleri ----
    // Yeni personel: kurumun doldurduğu alanlar dışındaki TÜM alanlar (özel alanlar dahil). Eksik/güncelleme: seçilebilen alanlar
    keysFor(tur) {
      if (tur === "yeni") return FIELDS.filter((f) => !["ayrilis_tarihi", "ayrilis_nedeni"].includes(f.k) && !(f.k === "bolum" && this.c.org?.size > 0) && f.t !== "blob").map((f) => f.k);
      return FIELDS.filter((f) => !BT_NEVER_KEYS.includes(f.k) && f.t !== "blob").map((f) => f.k);
    }
    // Kartta boş olan, istenebilir alanlar (eksik bilgi talebi için varsayılan seçim)
    emptyKeys(person) {
      const e = (k) => person[k] == null || String(person[k]).trim() === "";
      return this.keysFor("eksik").filter((k) => FIELD_MAP[k]?.t === "int" ? false : e(k));
    }
    // ---- kayıtlar ----
    create({ personelId, tur, keys, eposta, sonTarih, notlar = null, toplu = false }) {
      const { access, repo } = this.c;
      access?.require("edit");
      if (!BT_TUR[tur]) throw new Error("Geçersiz talep türü");
      const p = repo.get(personelId);
      if (!p) throw new Error("Kayıt bulunamadı");
      const allowed = new Set(this.keysFor(tur));
      let ks = [...new Set(keys || [])].filter((k) => allowed.has(k));
      if (tur === "yeni") ks = this.keysFor("yeni");
      if (!ks.length) throw new Error("En az bir alan seçilmeli");
      if (tur !== "yeni" && ks.some((k) => FIELD_MAP[k]?.s) && !access?.can("exportSensitive")) throw new Error("Hassas alanları yalnızca Yönetici talep edebilir");
      const mailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(eposta || "").trim());
      if (!mailOk && !toplu) throw new Error("Geçerli bir e-posta adresi girin");
      if (!mailOk) eposta = "";
      const day = sonTarih || btAddDays(btToday(), this.ayar().gun);
      const tid = btGuid(), now = nowStamp();
      this.d.run(
        "INSERT INTO bilgi_talepleri (talep_id,personel_id,tur,alanlar,durum,eposta,olusturma,gonderim,son_tarih,hatirlatma,notlar) VALUES (?,?,?,?,?,?,?,?,?,0,?)",
        [tid, personelId, tur, JSON.stringify(ks), "gonderildi", String(eposta).trim(), now, now, day, notlar]
      );
      const id = this.d.get("SELECT last_insert_rowid() id").id;
      this.c.audit.log("Bilgi talebi", `${p.sicil_no} ${p.adi_soyadi} — ${BT_TUR[tur]} (${ks.length} alan) gönderildi`, personelId);
      return this.get(id);
    }
    _sel() {
      return `SELECT t.*, p.sicil_no, p.adi_soyadi FROM bilgi_talepleri t ${this.d.scoped ? "JOIN" : "LEFT JOIN"} personeller p ON p.id=t.personel_id`;
    }
    get(id) {
      const r = this.d.get(this._sel() + " WHERE t.id=?", [id]);
      return r ? this._dec(r) : null;
    }
    byTalepId(tid) {
      const r = this.d.get(this._sel() + " WHERE t.talep_id=?", [String(tid || "")]);
      return r ? this._dec(r) : null;
    }
    list() {
      return this.d.all(this._sel() + " ORDER BY t.id DESC").map((r) => this._dec(r));
    }
    forPerson(pid) {
      return this.d.all(this._sel() + " WHERE t.personel_id=? ORDER BY t.id DESC", [pid]).map((r) => this._dec(r));
    }
    // açık (gönderildi/yanıt geldi) talepler
    openFor(pid) {
      return this.forPerson(pid).filter((r) => r.durum === "gonderildi" || r.durum === "yanit");
    }
    _dec(r) {
      let keys = [];
      try {
        keys = JSON.parse(r.alanlar) || [];
      } catch {
      }
      const gun = r.durum === "gonderildi" ? btDaysTo(r.son_tarih) : null;
      return { ...r, keys, state: r.durum === "gonderildi" && gun != null && gun < 0 ? "gecti" : r.durum, kalan: gun };
    }
    counts() {
      const out = { bekleyen: 0, gec: 0, yanit: 0, tamam: 0, gonderildi: 0 };
      for (const r of this.list()) {
        if (r.state === "gecti") {
          out.gec++;
          out.bekleyen++;
        } else if (r.state === "gonderildi") {
          out.gonderildi++;
          out.bekleyen++;
        } else if (r.state === "yanit") {
          out.yanit++;
          out.bekleyen++;
        } else if (r.state === "uygulandi") out.tamam++;
      }
      return out;
    }
    remind(id) {
      this.c.access?.require("edit");
      const r = this.get(id);
      if (!r || !(r.durum === "gonderildi")) throw new Error("Bu talep için hatırlatma gönderilemez");
      this.d.run("UPDATE bilgi_talepleri SET hatirlatma=hatirlatma+1, son_hatirlatma=? WHERE id=?", [nowStamp(), id]);
      this.c.audit.log("Bilgi talebi", `${r.sicil_no} ${r.adi_soyadi} — hatırlatma gönderildi`, r.personel_id);
      return this.get(id);
    }
    // süre uzatma + yeniden gönderim (aynı talep numarası ile)
    resend(id, sonTarih) {
      this.c.access?.require("edit");
      const r = this.get(id);
      if (!r) throw new Error("Talep bulunamadı");
      this.d.run("UPDATE bilgi_talepleri SET durum='gonderildi', son_tarih=?, gonderim=?, hatirlatma=hatirlatma+1, son_hatirlatma=? WHERE id=?", [sonTarih || btAddDays(btToday(), this.ayar().gun), nowStamp(), nowStamp(), id]);
      this.c.audit.log("Bilgi talebi", `${r.sicil_no} ${r.adi_soyadi} — yeniden gönderildi`, r.personel_id);
      return this.get(id);
    }
    cancel(id) {
      this.c.access?.require("edit");
      const r = this.get(id);
      if (!r) return;
      this.d.run("UPDATE bilgi_talepleri SET durum='iptal', yanit=NULL WHERE id=?", [id]);
      this.c.audit.log("Bilgi talebi", `${r.sicil_no} ${r.adi_soyadi} — iptal edildi`, r.personel_id);
    }
    // Yanıt dosyasındaki değerleri beklemeye al (Yanıt geldi)
    saveReply(id, values) {
      this.c.access?.require("edit");
      const r = this.get(id);
      this.d.run("UPDATE bilgi_talepleri SET durum='yanit', yanit_tarih=?, yanit=? WHERE id=?", [nowStamp(), JSON.stringify(values), id]);
      this.c.audit.log("Bilgi talebi", `${r?.sicil_no} ${r?.adi_soyadi} — yanıt alındı (işlenmeyi bekliyor)`, r?.personel_id);
    }
    storedReply(id) {
      try {
        return JSON.parse(this.d.get("SELECT yanit FROM bilgi_talepleri WHERE id=?", [id])?.yanit) || {};
      } catch {
        return {};
      }
    }
    // Yeni personel formu bekleyen kayıtların kimlikleri (liste filtresi / sayaç)
    // ---- mail ----
    // Yer tutucuları doldurur (extra: { Konu, "Orijinal Mesaj" } hatırlatma şablonları için)
    _fill(t, person, req, tur, keys, extra = {}) {
      const a = this.ayar(), labels = keys.map((k) => FIELD_MAP[k]?.l || k);
      return String(t).replace(/\{Ad Soyad\}/g, person.adi_soyadi || "").replace(/\{Sicil\}/g, person.sicil_no || "").replace(/\{Tarih\}/g, fmtDate(req.son_tarih)).replace(/\{Alan Sayısı\}/g, String(keys.length)).replace(/\{Amaç\}/g, tur === "guncelle" ? "bilgilerinizin güncellenmesi" : "eksik bilgilerin tamamlanması").replace(/\{Alanlar\}/g, labels.map((l) => "  • " + l).join("\n")).replace(/\{İmza\}/g, a.imza || "").replace(/\{Konu\}/g, extra.Konu ?? "").replace(/\{Orijinal Mesaj\}/g, extra["Orijinal Mesaj"] ?? "");
    }
    mailFor(person, req, tur = req.tur, keys = req.keys) {
      const a = this.ayar(), yeni = tur === "yeni", rep = (t) => this._fill(t, person, req, tur, keys);
      return { to: req.eposta, subject: rep(yeni ? a.konu_yeni : a.konu_ek), body: rep(yeni ? a.govde_yeni : a.govde_ek) };
    }
    // Hatırlatma e-postası: orig = mailFor sonucu ({subject, body}); şablonda {Konu} ve {Orijinal Mesaj} kullanılabilir
    remindMail(person, req, orig, tur = req.tur, keys = req.keys) {
      const a = this.ayar(), extra = { Konu: orig.subject, "Orijinal Mesaj": orig.body };
      // Türe özel şablon doluysa o, boşsa ortak hatırlatma şablonu kullanılır
      const pick = (k) => String(a[k + "_" + tur] ?? "").trim() ? a[k + "_" + tur] : a[k];
      return { ...orig, subject: this._fill(pick("konu_hat"), person, req, tur, keys, extra), body: this._fill(pick("govde_hat"), person, req, tur, keys, extra) };
    }
  };
