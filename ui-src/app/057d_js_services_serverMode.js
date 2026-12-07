  // src/js/serverMode.js — SQL Server modu (Dilim 4): bağlantı ekranı, veriyi bellek tablosuna yükleme, salt okunur
  // Yalnızca WebView2 içinde (köprü varsa) etkindir; tarayıcıda eski dosya akışı aynen çalışır.
  var ServerBridge = class {
    constructor() {
      this.seq = 0;
      this.pend = new Map();
      globalThis.chrome.webview.addEventListener("message", (e) => {
        const m = e.data, p = this.pend.get(m.id);
        if (!p) return;
        this.pend.delete(m.id);
        if (m.ok) p.res(m.data);
        else {
          const err = new Error(m.error || "Hata");
          err.code = m.code;
          p.rej(err);
        }
      });
    }
    call(cmd, args = {}) {
      return new Promise((res, rej) => {
        const id = ++this.seq;
        this.pend.set(id, { res, rej });
        globalThis.chrome.webview.postMessage({ id, cmd, args });
      });
    }
  };
  // Dilim 5: personel yazma (ekle/düzenle/sil/toplu) açık; içe aktarma, yedek, organizasyon, yönetim, belge, talep henüz kapalı
  var SRV_PERMS = {
    yonetici: /* @__PURE__ */ new Set(["reveal", "exportSensitive", "export", "bulkout", "album", "log", "edit", "delete", "bulk", "admin", "org", "import", "onay"]),
    duzenleyici: /* @__PURE__ */ new Set(["reveal", "export", "bulkout", "album", "log", "edit", "bulk", "import"]),
    goruntuleyici: /* @__PURE__ */ new Set(["export", "bulkout", "album", "log"]),
    personel: /* @__PURE__ */ new Set()   // Dilim 14a: kendi kartını görüntüler; hiçbir yetki yok
  };
  var SRV_ROLE = { yonetici: "yonetici", ik: "duzenleyici", goruntuleyici: "goruntuleyici", personel: "personel" };
  var ServerMode = class {
    static available() {
      return !!globalThis.chrome?.webview && !/[?&]dosya\b/.test(location.search);
    }
    constructor(ctx) {
      this.ctx = ctx;
      this.b = new ServerBridge();
      this.me = null;
      this.fp = null;
      this.timer = 0;
      this.rv = new Map();
      this.ay = new Map();   // sunucudaki ayar anahtarı -> kisisel mi
      this.fotoRv = new Map();   // fotoğrafı yerelde doğru bilinen kişi -> satır sürümü
      this.orgYeni = new Set();   // henüz sunucuda doğrulanmamış yerel düğüm kimlikleri
      this.aq = new Map();   // bekleyen ayar yazımları: anahtar -> {deger}
      this.q = [];
      this.sending = null;
      this.cols = [];
    }
    // ---- yazma: yerel kopya anında güncellenir, değişiklik sunucuya sıralı gönderilir; hata olursa sunucudaki hâl geri yüklenir
    _wire() {
      if (this._wired) return;
      this._wired = true;
      this._ayarYakala();
      const { repo, docs } = this.ctx;
      repo.srv = this;
      if (this.ctx.org) this.ctx.org.srv = this;
      if (this.ctx.cfields) this._alanBagla(this.ctx.cfields);
      repo.onUpdated = (id, old, islem, sebep, photo) => this._touched(id, old, islem, sebep, photo);
      repo.onRemoved = (id) => this._removed(id);
      if (docs) this._belgeBagla(docs);
      this._aktarBagla();
      this._birlestirBagla();
      this._talepBagla();
      this._rozetBagla();
      this._logBagla();
      this._degisiklikBagla();
    }
    static unb64(t) {
      const s = atob(t), u = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      return u;
    }
    static b64(bytes) {
      let s = "";
      for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
      return btoa(s);
    }
    _touched(id, old, islem, sebep, photo) {
      id = Number(id);
      const nw = this.ctx.repo.get(id);
      if (!nw) return;
      const alanlar = {};
      for (const k of this.cols) {
        if (k === "id") continue;
        if (String(old[k] ?? "") !== String(nw[k] ?? "")) alanlar[k] = { v: nw[k] ?? null, l: FIELD_MAP[k]?.l || k };
      }
      const op = { t: "u", id, alanlar, islem, sebep };
      if (photo !== void 0) {
        op.fotoDegis = true;
        op.foto = photo ? ServerMode.b64(photo) : null;
      }
      if (!Object.keys(alanlar).length && !op.fotoDegis) return;
      this._enqueue(op);
    }
    _removed(id) {
      id = Number(id);
      this.q = this.q.filter((o) => o.id !== id);
      this._enqueue({ t: "d", id });
    }
    _enqueue(op) {
      const i = this.q.findIndex((o) => o.id === op.id && o.t === "u");
      if (i >= 0 && op.t === "u") {
        const o = this.q[i];
        Object.assign(o.alanlar, op.alanlar);
        if (op.fotoDegis) { o.fotoDegis = true; o.foto = op.foto; }
      } else this.q.push(op);
      this._status();
      clearTimeout(this._t);
      this._t = setTimeout(() => this.flush(), 300);
    }
    // ---- Bilgi talepleri: yeni talep sunucu-önce (kimlik sunucudan), diğer değişiklikler yerelde anında + sıralı tam satır eşlemesi
    _talepSatir(id) {
      const r = this.ctx.database.get("SELECT * FROM bilgi_talepleri WHERE id=?", [id]);
      if (!r) return null;
      return { t: "u", id: Number(id), durum: r.durum, son_tarih: r.son_tarih, gonderim: r.gonderim, hatirlatma: r.hatirlatma, son_hatirlatma: r.son_hatirlatma,
        yanit_tarih: r.yanit_tarih, yanit: r.yanit, uygulama_tarih: r.uygulama_tarih, notlar: r.notlar };
    }
    _talepSenk(id) {
      this.tn = (this.tn || 0) + 1;
      this._status();
      const once = this.tz || Promise.resolve();
      this.tz = once.then(async () => {
        const op = this._talepSatir(id);
        if (op) await this.b.call("talepYaz", { ops: [op] });
      }).catch(async (e) => {
        this._kayHata(); toast("Talep sunucuya kaydedilemedi, sunucudaki hâl yüklenecek: " + (e.message || e), "err");
        try { this.fotoRv = new Map(); await this._load(); } catch (e2) { toast("Yenileme başarısız: " + (e2.message || e2), "err"); }
      }).finally(() => { this.tn--; this._status(); });
      return this.tz;
    }
    _talepBagla() {
      const srv = this, { requests, infoForm } = this.ctx;
      if (!requests || requests._srv) return;
      requests._srv = true;
      const cr = requests.create.bind(requests);
      requests.create = async (a) => {
        await srv.tz;
        const r = cr(a);   // yerel ekleme + doğrulama (hata varsa sunucuya gitmez)
        const L = r.id;
        try {
          const x = srv.ctx.database.get("SELECT * FROM bilgi_talepleri WHERE id=?", [L]);
          const o = await srv.b.call("talepYaz", { ops: [{ t: "a", talep_id: x.talep_id, personel_id: x.personel_id, tur: x.tur, alanlar: x.alanlar, eposta: x.eposta,
            olusturma: x.olusturma, gonderim: x.gonderim, son_tarih: x.son_tarih, notlar: x.notlar }] });
          const R = o.harita[0][1];
          if (R !== L) srv.ctx.database.run("UPDATE bilgi_talepleri SET id=? WHERE id=?", [R, L]);
          return requests.get(R);
        } catch (e) {
          srv.ctx.database.run("DELETE FROM bilgi_talepleri WHERE id=?", [L]);
          throw e;
        }
      };
      for (const m of ["remind", "resend", "cancel", "saveReply"]) {
        const f = requests[m].bind(requests);
        requests[m] = (id, ...r) => {
          const sonuc = f(id, ...r);
          srv._talepSenk(id);
          return sonuc;
        };
      }
      if (infoForm && typeof infoForm.apply === "function") {
        const ap = infoForm.apply.bind(infoForm);
        infoForm.apply = (req, ...r) => {
          const sonuc = ap(req, ...r);
          srv._talepSenk(req.id);
          return sonuc;
        };
      }
    }
    // ---- Mükerrer birleştirme: belgeler sunucuda taşınır, sonra silme + ana kayıt güncellemesi tek işlemde (mevcut yazma hattı)
    _birlestirBagla() {
      const srv = this, { repo, access } = this.ctx;
      if (repo._srvMerge) return;
      repo._srvMerge = true;
      const mr = repo.mergeRecords.bind(repo), di = repo.dupIgnore.bind(repo);
      repo.mergeRecords = async (mainId, otherIds, values, photo) => {
        access.require("delete");
        access.require("edit");
        await srv.flush();
        for (const o of otherIds) await srv.b.call("belgeTasi", { kaynak: Number(o), hedef: Number(mainId) });
        const r = mr(mainId, otherIds, values, photo);
        await srv.flush();
        return r;
      };
      const hi = repo.healthIgnore.bind(repo);
      repo.healthIgnore = (keys, on) => {
        access.require("admin");   // ortak ayar: yalnızca yönetici yazabilir
        return hi(keys, on);
      };
      repo.dupIgnore = (key) => {
        access.require("admin");   // ortak ayar: yalnızca yönetici yazabilir
        return di(key);
      };
    }
    // ---- Günlük ve aktarma: istemcide olup sunucunun görmediği işlemler sunucu günlüğüne yazılır; içe aktarma sunucu-önce
    _aktarBagla() {
      const srv = this, { audit, repo, exporter, access, database: d } = this.ctx;
      if (!audit._srvLog) {
        audit._srvLog = true;
        const orj = audit.log.bind(audit);
        audit.log = (tur, ac, ilgili = null) => {
          orj(tur, ac, ilgili);
          if (["Dışa aktarma", "İçe aktarma", "Mükerrer", "Birleştirme", "Erişim", "Bilgi talebi"].includes(tur))
            srv.b.call("gunlukYaz", { tur, aciklama: String(ac || ""), ilgili: ilgili ?? null }).catch((e) => toast("Günlük sunucuya yazılamadı: " + (e.message || e), "err"));
        };
      }
      if (exporter && !exporter._srvRun) {
        exporter._srvRun = true;
        const run = exporter.run.bind(exporter);
        exporter.run = (opts) => {
          if (opts?.format === "sqlite") throw new Error("SQLite dosyası dışa aktarma sunucu modunda kapalıdır (veri zaten sunucudadır)");
          return run(opts);
        };
      }
      repo.importRecords = async function (recs, { onProgress, before } = {}) {
        access.require("import");
        const sum = { yeni: 0, guncelle: 0, atla: 0, hata: 0 };
        await srv.flush();
        if (before) {   // yeni birimler önce sunucuda oluşur, sonra gerçek kimliklerle çözülür
          before();
          await srv.flush();
          before();
        }
        const upd = recs.filter((r) => r.status === "guncelle"), yeni = recs.filter((r) => r.status === "yeni");
        for (const r of recs) if (r.status !== "yeni" && r.status !== "guncelle") sum[r.status === "hata" ? "hata" : "atla"]++;
        let i = 0;
        const ilerle = () => onProgress?.(i, recs.length);
        d.begin();
        try {
          for (const r of upd) {
            this._updateFields(r.id, r.data, r.foto || void 0, { islem: "güncelleme (içe aktarma)", org: r.org ?? void 0 });
            sum.guncelle++; i++;
          }
          d.commit();
        } catch (e) { d.rollback(); throw e; }
        await srv.flush();
        ilerle();
        for (let k = 0; k < yeni.length; k += 50) {
          const part = yeni.slice(k, k + 50), kayitlar = [];
          for (const r of part) {
            if (r.org != null) Object.assign(r.data, this._codeLock(r.org));
            const sent = { ...r.data };
            if (r.org != null) sent.org_id = r.org;
            const alanlar = {};
            for (const [key, v] of Object.entries(sent)) if (srv.cols.includes(key) && key !== "id") alanlar[key] = { v: v ?? null, l: FIELD_MAP[key]?.l || key };
            kayitlar.push({ alanlar, foto: r.foto ? ServerMode.b64(r.foto) : "" });
          }
          const res = await srv.b.call("personelEkleToplu", { kayitlar });
          d.begin();
          try {
            part.forEach((r, j) => {
              srv.rv.set(res.sonuc[j].id, res.sonuc[j].rv);
              this._insert(r.data, r.foto, "ekleme (içe aktarma)", r.org ?? null, res.sonuc[j].id);
            });
            d.commit();
          } catch (e) { d.rollback(); throw e; }
          sum.yeni += part.length; i += part.length;
          ilerle();
          await new Promise((r2) => setTimeout(r2));
        }
        audit.log("İçe aktarma", `${sum.yeni} yeni, ${sum.guncelle} güncellenen, ${sum.atla} atlanan, ${sum.hata} hatalı satır`);
        return sum;
      };
    }
    // ---- Belgeler: ekleme/silme sunucu-önce (içerik 6 MB sınırlı, base64); içerik tıklayınca sunucudan okunur
    _belgeBagla(docs) {
      const srv = this, d = this.ctx.database;
      docs.add = async function (pid, file, { tur, baslik, gecerlilik }) {
        this.access?.require("edit");
        if (this.count(pid) >= LIMITS.perRec) throw new Error(`Bir kayda en çok ${LIMITS.perRec} belge eklenebilir`);
        const rec = this.repo.get(pid);
        if (!rec) throw new Error("Kayıt bulunamadı");
        const p = await this.prepare(file);
        const t = DOC_TYPES.includes(tur) ? tur : "Diğer", gec = this.normGecerlilik(gecerlilik);
        p.name = this.stdName(rec, t, p.name, pid);
        const title = (baslik || "").trim() || p.name.replace(/\.[^.]+$/, "");
        const r = await srv.b.call("belgeEkle", { pid, tur: t, gecerlilik: gec, baslik: title, ad: p.name, mime: p.mime, asil: p.orig, veri: ServerMode.b64(p.bytes) });
        d.run("INSERT INTO belgeler (id,personel_id,tur,baslik,dosya_adi,mime,boyut,asil_boyut,tarih,yukleyen,gecerlilik,surum) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", [r.id, pid, t, title, p.name, p.mime, r.boyut, p.orig, r.tarih, r.yukleyen, gec, 1]);
        return { name: p.name, before: p.orig, after: r.boyut };
      };
      docs.newVersion = async function (id, file, { gecerlilik } = {}) {
        this.access?.require("edit");
        const row = d.get("SELECT personel_id,tur FROM belgeler WHERE id=?", [id]);
        if (!row) throw new Error("Belge bulunamadı");
        const p = await this.prepare(file), gec = this.normGecerlilik(gecerlilik);
        p.name = this.stdName(this.repo.get(row.personel_id), row.tur, p.name, row.personel_id, id);
        const r = await srv.b.call("belgeSurumEkle", { id, gecerlilik: gec, ad: p.name, mime: p.mime, asil: p.orig, veri: ServerMode.b64(p.bytes) });
        d.run("UPDATE belgeler SET dosya_adi=?,mime=?,boyut=?,asil_boyut=?,tarih=?,yukleyen=?,gecerlilik=?,surum=? WHERE id=?", [p.name, p.mime, r.boyut, p.orig, r.tarih, r.yukleyen, gec, r.surum, id]);
        return { name: p.name, before: p.orig, after: r.boyut, surum: r.surum };
      };
      docs.versions = async function (id) {
        const r = await srv.b.call("belgeSurumler", { id });
        return r.satirlar.map(([sid, surum, dosya_adi, mime, boyut, tarih, yukleyen, gecerlilik]) => ({ id: sid, surum, dosya_adi, mime, boyut, tarih, yukleyen, gecerlilik }));
      };
      docs.versionBlob = async function (sid) {
        this.access?.require("reveal");
        const r = await srv.b.call("belgeSurumVeri", { sid });
        return { bytes: ServerMode.unb64(r.veri), mime: r.mime, name: r.ad, title: r.baslik };
      };
      docs.remove = async function (id) {
        this.access?.require("delete");
        await srv.b.call("belgeSil", { id });
        d.run("DELETE FROM belgeler WHERE id=?", [id]);
      };
      docs.blob = async function (id) {
        this.access?.require("reveal");
        const r = await srv.b.call("belgeVeri", { id });
        return { bytes: ServerMode.unb64(r.veri), mime: r.mime, name: r.ad, title: r.baslik };
      };
      const tur = docs.renameType;
      if (typeof tur === "function") docs.renameType = function (eski, yeni) {
        const n = tur.call(this, eski, yeni);
        srv.b.call("belgeTurDegistir", { eski, yeni: String(yeni).replace(/\s+/g, " ").trim() }).catch((e) => {
          toast("Belge türü sunucuda değiştirilemedi: " + (e.message || e), "err");
          srv._load().catch(() => { });
        });
        return n;
      };
    }
    // ---- Fotoğraflar: açılıştan sonra arka planda, 50'şer kişi; sürümü değişmeyenler yeniden okunmaz
    _fotoDurum(n, t) {
      const el = document.getElementById("srvFoto");
      if (el) el.textContent = n === null ? "" : ` · fotoğraflar ${n}/${t}`;
    }
    async _fotoArka() {
      const tok = this.fotoTok = (this.fotoTok || 0) + 1, d = this.ctx.database;
      const need = [...this.rv.keys()].filter((id) => !this.fotoRv.has(id));
      if (!need.length) return;
      const surum = new Map(need.map((id) => [id, this.rv.get(id)]));
      let n = 0;
      for (let i = 0; i < need.length; i += 50) {
        const part = need.slice(i, i + 50);
        let r;
        try { r = await this.b.call("fotoYukle", { ids: part }); } catch { break; }
        if (tok !== this.fotoTok) return;   // yeni bir yükleme başladı
        const var_ = new Map(r.fotolar);
        const bekleyen = new Set(this.q.filter((o) => o.t === "u" && o.fotoDegis).map((o) => o.id));
        for (const id of part) {
          if (this.rv.get(id) !== surum.get(id) || bekleyen.has(id)) continue;   // bu arada değişti
          const b = var_.get(id);
          if (b) d.db.run("UPDATE personeller SET foto=? WHERE id=?", [ServerMode.unb64(b), id]);
          this.fotoRv.set(id, surum.get(id));
        }
        n += part.length;
        this._fotoDurum(n, need.length);
      }
      this._fotoDurum(null);
      if (tok === this.fotoTok) this.ctx.bus.emit("db:changed", {});
    }
    // ---- Özel alanlar: ekleme sunucu-önce (kimlik/sütun adı sunucudan gelir), diğer değişiklikler yerel + kuyruk
    _alanBagla(cf) {
      const srv = this, d = this.ctx.database, audit = this.ctx.audit;
      const ALAN = ["etiket", "tur", "secenekler", "sekme", "hassas", "zorunlu", "genis", "aktif", "sira"];
      const snap = () => new Map(d.all("SELECT * FROM alan_tanimlari").map((r) => [r.id, r]));
      const sar = (orj) => function (...a) {
        const b = snap(), logs = [], oLog = audit.log;
        audit.log = (tur, ac, ...r2) => { if (tur === "Ayarlar") logs.push(ac); return oLog.call(audit, tur, ac, ...r2); };
        let r;
        try { r = orj.apply(this, a); } finally { audit.log = oLog; }
        const ops = [];
        for (const [id, row] of snap()) {
          const o = b.get(id);
          if (o && ALAN.some((k) => String(o[k] ?? "") !== String(row[k] ?? ""))) ops.push({ t: "u", id, ...Object.fromEntries(ALAN.map((k) => [k, row[k]])) });
        }
        if (ops.length) { for (const m of logs) ops.push({ t: "l", metin: m }); srv._enqueue({ t: "f", ops }); }
        return r;
      };
      cf.update = sar(cf.update);
      cf.setActive = sar(cf.setActive);
      cf.move = sar(cf.move);
      cf.add = async function (p) {
        this.access.require("admin");
        if (this.list().length >= MAX_CUSTOM) throw new Error(`En fazla ${MAX_CUSTOM} özel alan tanımlanabilir`);
        const c = this._clean(p);
        const sira = Math.max(0, ...this.list().map((x) => x.sira || 0)) + 1;
        await srv.flush();
        const r = await srv.b.call("alanYaz", { ops: [
          { t: "a", etiket: c.etiket, tur: c.tur, secenekler: c.secenekler, sekme: c.sekme, hassas: c.hassas, zorunlu: c.zorunlu, genis: c.genis, aktif: 1, sira },
          { t: "l", metin: `Özel alan eklendi: ${c.etiket} (${this.typeLabel(c.tur)})` }
        ] });
        const id = r.harita[0][1], col = "ek_" + id;
        d.tx(() => {
          d.run("INSERT INTO alan_tanimlari (id,etiket,tur,secenekler,sekme,hassas,zorunlu,genis,aktif,sira) VALUES (?,?,?,?,?,?,?,?,1,?)", [id, c.etiket, c.tur, c.secenekler, c.sekme, c.hassas, c.zorunlu, c.genis, sira]);
          if (!d.all("PRAGMA table_info(personeller)").some((x) => x.name === col)) d.run(`ALTER TABLE personeller ADD COLUMN ${col} TEXT`);
        });
        if (srv.cols && !srv.cols.includes(col)) srv.cols.push(col);
        d.reloadFields();
        return col;
      };
    }
    // ---- Organizasyon: yerel değişiklik farkı -> sunucu işlemleri
    orgSnap() {
      const d = this.ctx.database;
      return {
        o: new Map(d.all("SELECT id,ad,ust_id,sira,ana_hesap,masraf_yeri FROM organizasyon").map((r) => [r.id, r])),
        p: new Map(d.all("SELECT id,org_id,bolum,ana_hesap,masraf_yeri FROM personeller").map((r) => [r.id, r]))
      };
    }
    orgDiff(b, logs, isl) {
      const a = this.orgSnap(), cmp = (x, y) => String(x ?? "") !== String(y ?? "");
      const yeni = (id) => this.orgYeni.has(id);
      const ekle = [...a.o.values()].filter((r) => !b.o.has(r.id));
      const ops = [], isaretli = new Set();
      for (const r of ekle) this.orgYeni.add(r.id);
      let guard = 0;
      while (ekle.some((r) => !isaretli.has(r.id)) && guard++ < 100) {
        for (const r of ekle) {
          if (isaretli.has(r.id)) continue;
          if (r.ust_id != null && ekle.some((x) => x.id === r.ust_id) && !isaretli.has(r.ust_id)) continue;
          ops.push({ t: "a", tmp: r.id, ad: r.ad, ust: r.ust_id, ust_yeni: r.ust_id != null && yeni(r.ust_id), sira: r.sira, ana: r.ana_hesap, masraf: r.masraf_yeri });
          isaretli.add(r.id);
        }
      }
      for (const r of a.o.values()) {
        const o = b.o.get(r.id);
        if (!o) continue;
        if (cmp(o.ad, r.ad) || cmp(o.ust_id, r.ust_id) || cmp(o.sira, r.sira) || cmp(o.ana_hesap, r.ana_hesap) || cmp(o.masraf_yeri, r.masraf_yeri))
          ops.push({ t: "u", id: r.id, id_yeni: yeni(r.id), ad: r.ad, ust: r.ust_id, ust_yeni: r.ust_id != null && yeni(r.ust_id), sira: r.sira, ana: r.ana_hesap, masraf: r.masraf_yeri });
      }
      for (const m of logs) ops.push({ t: "l", metin: m });
      if (ops.length) this._enqueue({ t: "o", ops });
      // personel alanları (bölüm metni, birim, ana hesap, masraf yeri)
      for (const [id, n] of a.p) {
        const o = b.p.get(id);
        if (!o) continue;
        const alanlar = {};
        for (const k of ["org_id", "bolum", "ana_hesap", "masraf_yeri"])
          if (cmp(o[k], n[k])) alanlar[k] = { v: n[k] ?? null, l: FIELD_MAP[k]?.l || k };
        if (Object.keys(alanlar).length) this._enqueue({ t: "u", id, alanlar, islem: isl.get(id) || "organizasyon" });
      }
      // silinen düğümler: çocuklar önce
      const sil = [...b.o.values()].filter((r) => !a.o.has(r.id));
      const derin = (r) => { let n = 0, c = r; while (c && c.ust_id != null && n < 50) { c = b.o.get(c.ust_id); n++; } return n; };
      sil.sort((x, y) => derin(y) - derin(x));
      const dops = sil.map((r) => ({ t: "d", id: r.id, id_yeni: yeni(r.id) }));
      for (const r of sil) this.orgYeni.delete(r.id);
      if (dops.length) this._enqueue({ t: "o", ops: dops });
    }
    // Sunucunun verdiği gerçek kimlikleri yerel tabloya, kuyruktaki işlemlere ve önbelleğe uygular
    _orgHarita(h) {
      const m = new Map((h || []).map(([t, g]) => [t, g]));
      for (const t of m.keys()) this.orgYeni.delete(t);
      const diff = [...m].filter(([t, g]) => t !== g);
      if (!diff.length) return;
      const { database: d, org, bus } = this.ctx;
      d.begin();
      try {
        for (const [t] of diff) {
          d.db.run("UPDATE organizasyon SET id=-id WHERE id=?", [t]);
          d.db.run("UPDATE organizasyon SET ust_id=-ust_id WHERE ust_id=?", [t]);
          d.db.run("UPDATE personeller SET org_id=-org_id WHERE org_id=?", [t]);
        }
        for (const [t, g] of diff) {
          d.db.run("UPDATE organizasyon SET id=? WHERE id=?", [g, -t]);
          d.db.run("UPDATE organizasyon SET ust_id=? WHERE ust_id=?", [g, -t]);
          d.db.run("UPDATE personeller SET org_id=? WHERE org_id=?", [g, -t]);
        }
        d.commit();
      } catch (e) {
        d.rollback();
        throw e;
      }
      const f = (x) => (m.has(x) ? m.get(x) : x);
      for (const o of this.q) {
        if (o.t === "u" && o.alanlar?.org_id && m.has(Number(o.alanlar.org_id.v))) o.alanlar.org_id.v = f(Number(o.alanlar.org_id.v));
        if (o.t === "o") for (const x of o.ops) {
          if (x.id_yeni && m.has(x.id)) { x.id = f(x.id); x.id_yeni = false; }
          if (x.ust_yeni && m.has(x.ust)) { x.ust = f(x.ust); x.ust_yeni = false; }
        }
      }
      org.dirty = true;
      bus.emit("db:changed", {});
    }
    // Ayarlar: yerel tabloya yazılanı yakala, sunucuya anahtar başına son değeri gönder
    _ayarYerel(k) {
      return /^(roller|guvenlik_soru|yedek_ayar|kopyalar|kopya_ayar|min_surum|kopya_son_.*)$/.test(k);
    }
    _ayarKisisel(k) {
      return this.ay.has(k) ? this.ay.get(k) : /^(tercihler|kayitli_filtreler)$/.test(k);
    }
    _ayarYakala() {
      const { database } = this.ctx;
      if (database._srvRun) return;
      const orj = database.run.bind(database);
      database._srvRun = true;
      database.run = (sql, p = [], opt = {}) => {
        const r = orj(sql, p, opt);
        const m = /^\s*(INSERT INTO|DELETE FROM) ayarlar\b/i.exec(sql);
        if (m) {
          let k = null, v = null;
          const lit = /VALUES\s*\(\s*'([a-z0-9_]+)'/i.exec(sql) || /anahtar\s*=\s*'([a-z0-9_]+)'/i.exec(sql);
          if (/^INSERT/i.test(m[1])) {
            if (lit) { k = lit[1]; v = p[0]; } else { k = p[0]; v = p[1]; }
          } else k = lit ? lit[1] : p[0];
          if (k && !this._ayarYerel(k)) this._ayarSira(k, /^INSERT/i.test(m[1]) ? String(v) : null);
        }
        return r;
      };
    }
    _ayarSira(k, deger) {
      this.aq.set(k, deger);
      this._status();
      clearTimeout(this._at);
      this._at = setTimeout(() => this.aflush(), 500);
    }
    aflush() {
      if (this.asending) return this.asending;
      if (!this.aq.size) return Promise.resolve();
      this.asending = (async () => {
        while (this.aq.size) {
          const [k, v] = this.aq.entries().next().value;
          this.aq.delete(k);
          try {
            const kisisel = this._ayarKisisel(k);
            await this.b.call("ayarYaz", { anahtar: k, deger: v, kisisel });
            if (v === null) this.ay.delete(k); else this.ay.set(k, kisisel);
          } catch (e) {
            this.aq.clear();
            this._kayHata(); toast("Ayar sunucuya kaydedilemedi, sunucudaki değer yüklenecek: " + (e.message || e), "err");
            try { this.fotoRv = new Map(); await this._load(); } catch (e2) { toast("Yenileme başarısız: " + (e2.message || e2), "err"); }
            break;
          }
        }
      })().finally(() => { this.asending = null; this._status(); if (!this.aq.size) this._tazeIz(); });
      return this.asending;
    }
    _status() {
      const el = document.getElementById("srvBar");
      if (!el) return;
      const mesgul = !!(this.q.length || this.sending || this.aq.size || this.asending || this.tn);
      el.classList.toggle("bekle", mesgul && !this._hata);
      el.classList.toggle("hata", !!this._hata);
      const t = document.getElementById("srvTitle");
      if (t) t.textContent = this._hata || (mesgul ? "Kaydediliyor…" : "Bağlandı");
      const n = document.getElementById("srvPend");
      if (n) n.textContent = "";
    }
    // Kaydedilemedi / Bağlanamadı durumunu kartta gösterir; kayıt hatası 8 sn sonra silinir, bağlantı hatası bağlantı dönünce
    _kayHata() {
      this._hata = "Kaydedilemedi";
      this._status();
      clearTimeout(this._hataT);
      this._hataT = setTimeout(() => { if (this._hata === "Kaydedilemedi") { this._hata = null; this._status(); } }, 8000);
    }
    flush() {
      if (this.sending) return this.sending;
      if (!this.q.length) return Promise.resolve();
      this.sending = (async () => {
        while (this.q.length) {
          if (this.q[0].t === "o" || this.q[0].t === "f") {
            const tur = this.q[0].t;
            let n = 0;
            while (n < this.q.length && this.q[n].t === tur) n++;
            const ob = this.q.splice(0, n);
            try {
              const r = await this.b.call(tur === "o" ? "orgYaz" : "alanYaz", { ops: ob.flatMap((o) => o.ops) });
              if (tur === "o") this._orgHarita(r.harita);
              continue;
            } catch (e) {
              this.q.length = 0;
              this._kayHata(); toast((tur === "o" ? "Organizasyon" : "Özel alan") + " sunucuya kaydedilemedi, yerel değişiklik geri alındı: " + (e.message || e), "err");
              try { this.fotoRv = new Map(); await this._load(); } catch (e2) { toast("Yenileme başarısız: " + (e2.message || e2), "err"); }
              break;
            }
          }
          let pn = 0;
          while (pn < this.q.length && this.q[pn].t !== "o" && this.q[pn].t !== "f") pn++;
          const batch = this.q.splice(0, pn);
          const ops = batch.map((o) => ({ ...o, id: Number(o.id), rv: this.rv.get(Number(o.id)) || "" }));
          const eksik = ops.filter((o) => !/^[0-9A-Fa-f]{16}$/.test(o.rv)).map((o) => o.id);
          if (eksik.length) {
            const ilk = [...this.rv.entries()][0];
            const ayrinti = `deger='${ops.find((o) => !/^[0-9A-Fa-f]{16}$/.test(o.rv))?.rv}', harita=${this.rv.size}, ilk=${JSON.stringify(ilk)}`;
            console.error("[rv]", ayrinti);
            toast(`Kayıt sürümü bilinmiyor (id ${eksik.slice(0, 5).join(", ")}); ${ayrinti}. Sürüm: ${this.ver || "?"}`, "err");
            try { this.fotoRv = new Map(); await this._load(); } catch (e2) { toast("Yenileme başarısız: " + (e2.message || e2), "err"); }
            break;
          }
          try {
            const r = await this.b.call("personelYaz", { ops, etiket: ops.length > 1 ? "Toplu işlem" : "" });
            for (const x of r.sonuc) this.rv.set(x.id, x.rv);
            for (const o of batch) if (o.t === "d") this.rv.delete(o.id);
          } catch (e) {
            this.q.length = 0;
            this._kayHata(); toast(e.code === "cakisma" ? e.message : "Sunucuya kaydedilemedi, yerel değişiklik geri alındı: " + (e.message || e), e.code === "cakisma" ? "warn" : "err");
            try { this.fotoRv = new Map(); await this._load(); } catch (e2) { toast("Yenileme başarısız: " + (e2.message || e2), "err"); }
            break;
          }
        }
      })().finally(() => { this.sending = null; this._status(); if (!this.q.length) this._tazeIz(); });
      return this.sending;
    }
    // Yeni kayıt: sunucu kimliği alınmadan yerelde oluşturulmaz
    async create(repo, norm2, photo, org) {
      await this.flush();
      if (org != null) Object.assign(norm2, repo._codeLock(org));
      const sent = { ...norm2 };
      if (org != null) sent.org_id = org;
      const alanlar = {};
      for (const [k, v] of Object.entries(sent)) if (this.cols.includes(k) && k !== "id") alanlar[k] = { v: v ?? null, l: FIELD_MAP[k]?.l || k };
      const r = await this.b.call("personelEkle", { alanlar, foto: photo ? ServerMode.b64(photo) : "" });
      this.rv.set(r.id, r.rv);
      const id = repo.d.tx(() => {
        const nid = repo._insert(norm2, photo, "ekleme", org, r.id);
        repo.audit.log("Personel ekleme", `${norm2.sicil_no} ${norm2.adi_soyadi}`, nid);
        return nid;
      });
      this._touched(id, { ...sent, id }, "ekleme", null);
      return id;
    }
    _css() {
      if (document.getElementById("srvCss")) return;
      document.head.insertAdjacentHTML("beforeend", `<style id="srvCss">
#srvOv{position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.72);display:flex;align-items:center;justify-content:center;font-family:inherit}
#srvOv .box{background:#fff;color:#0f172a;border-radius:12px;padding:22px 24px;width:min(460px,92vw);box-shadow:0 20px 60px rgba(0,0,0,.35)}
#srvOv h2{margin:0 0 4px;font-size:18px}#srvOv p{margin:0 0 12px;color:#475569;font-size:13px}
#srvOv label{display:block;font-size:12px;color:#475569;margin:8px 0 2px}
#srvOv input[type=text],#srvOv input[type=password]{width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid #cbd5e1;border-radius:6px;font-size:14px}
#srvOv .chk{display:flex;gap:6px;align-items:center;margin-top:8px;font-size:13px}
#srvOv button{margin-top:14px;padding:8px 16px;border:0;border-radius:6px;background:#0f766e;color:#fff;font-size:14px;cursor:pointer}
#srvOv button:disabled{opacity:.5;cursor:wait}
#srvOv .err{color:#b91c1c;font-size:13px;margin-top:10px;white-space:pre-wrap}#srvOv .inf{color:#0f766e;font-size:13px;margin-top:10px}
#srvBar{position:fixed;left:10px;bottom:14px;z-index:9000;width:196px;max-width:196px;box-sizing:border-box;background:#065f46;color:#ecfdf5;transition:background .3s;border-radius:12px;padding:9px 11px 10px;font-size:11.5px;line-height:1.35;box-shadow:0 4px 14px rgba(0,0,0,.3)}
#srvBar .h{display:flex;gap:6px;align-items:center}#srvBar .h b{color:#fff;flex:1}#srvBar .h .v{color:#a7f3d0;font-size:11px}
#srvBar .h .c{background:transparent;border:0;color:#94a3b8;cursor:pointer;font-size:14px;line-height:1;padding:0 2px}
#srvBar .r{display:flex;gap:6px;margin-top:4px}#srvBar .r span:first-child{color:#a7f3d0;min-width:70px;flex:none}#srvBar .r span:last-child{flex:1;word-break:break-word}
#srvBar .gz{color:#a7f3d0;font-style:italic}
#srvBar button.y{margin-top:8px;width:100%;background:#334155;color:#fff;border:0;border-radius:6px;padding:4px 0;cursor:pointer;font-size:12px}
#srvBar button.y{background:#047857}#srvBar.yeni #srvRf{background:#f59e0b;color:#111}
#srvBar.bekle,#srvBar.bagl{background:#92400e}#srvBar.hata{background:#991b1b}
#srvRf2{display:none}#srvBar.kucuk #srvRf2{display:inline-block}#srvBar.kucuk{width:auto;max-width:230px}#srvBar.kucuk .b{display:none}
#srvBar .h{cursor:grab;user-select:none;touch-action:none}#srvBar.suruk .h{cursor:grabbing}#srvBar.suruk{opacity:.92;transition:none}
#srvBar.buyuk{width:380px;max-width:92vw}#srvBar.buyuk.kucuk{max-width:92vw}
#srvBar.mini{width:auto;max-width:none;padding:6px 10px;border-radius:999px;cursor:pointer}#srvBar.mini .b,#srvBar.mini .h b,#srvBar.mini .h .v,#srvBar.mini #srvCol{display:none}
#srvBar .rz{position:absolute;z-index:2;display:block}#srvBar .rz.n,#srvBar .rz.s{left:8px;right:8px;height:6px;cursor:ns-resize}#srvBar .rz.n{top:-3px}#srvBar .rz.s{bottom:-3px}
#srvBar .rz.e,#srvBar .rz.w{top:8px;bottom:8px;width:6px;cursor:ew-resize}#srvBar .rz.e{right:-3px}#srvBar .rz.w{left:-3px}
#srvBar .rz.ne,#srvBar .rz.nw,#srvBar .rz.se,#srvBar .rz.sw{width:12px;height:12px}#srvBar .rz.ne{top:-4px;right:-4px;cursor:nesw-resize}#srvBar .rz.sw{bottom:-4px;left:-4px;cursor:nesw-resize}#srvBar .rz.nw{top:-4px;left:-4px;cursor:nwse-resize}#srvBar .rz.se{bottom:-4px;right:-4px;cursor:nwse-resize}
#srvBar.iglendi .rz,#srvBar.kucuk .rz,#srvBar.buyuk .rz{display:none}#srvBar.iglendi .h{cursor:default}
#srvBar.olcu{max-width:none;display:flex;flex-direction:column}#srvBar.olcu .b{overflow:auto;flex:1;min-height:0}
#srvBar.tasindi{box-shadow:0 10px 30px rgba(0,0,0,.35)}
body.srv #banner,body.srv #b_connect,body.srv #b_backups,body.srv #pill,body.srv .stabbtn[data-st=veri],body.srv [data-local]{display:none!important}body:not(.srv) .srvonly{display:none!important}
</style>`);
    }
    // Açılış ekranı (logo): bağlantı çözülünce (bağlandı / form / bilgi ekranı) kalkar; en geç 40 sn
    hideSplash() {
      const e = document.getElementById("splash");
      if (!e) return;
      e.classList.add("out");
      setTimeout(() => e.remove(), 400);
    }
    async open(mesaj = "") {
      if (!this._splashT) this._splashT = setTimeout(() => this.hideSplash(), 4e4);
      this._css();
      let saved = null;
      try { saved = await this.b.call("loadConn"); } catch { }
      if (saved?.Server && !mesaj && !this.otoDenendi) {
        this.otoDenendi = true;
        return this._otoBaglan(saved);
      }
      this.otoDenendi = true;
      // Bağlantı penceresi herkese gösterilmez: otomatik bağlanma olmadıysa sade bilgi ekranı; form yalnızca "yönetici" bağlantısıyla açılır
      if (!this._formIste && !this.me) return this._bilgiEkrani(mesaj, saved);
      this.hideSplash();
      document.getElementById("srvOv")?.remove();
      const v = (k, d = "") => esc(saved?.[k] ?? d);
      document.body.insertAdjacentHTML("beforeend", `<div id="srvOv"><div class="box">
<h2>SQL Server'a bağlan</h2><p>Personel verisi sunucudan okunur. Yetkiniz Windows hesabınızdan belirlenir.</p>
<label>Sunucu (örn. toka03,50959)</label><input type="text" id="srvS" value="${v("Server")}">
<label>Veritabanı</label><input type="text" id="srvD" value="${v("Database", "SST_Ozluk")}">
<div class="chk"><input type="checkbox" id="srvW" ${saved && !saved.WindowsAuth ? "" : "checked"}><label for="srvW" style="margin:0">Windows kimliği (önerilir)</label></div>
<div id="srvSql" style="display:none"><label>Kullanıcı</label><input type="text" id="srvU" value="${v("User")}"><label>Parola</label><input type="password" id="srvP"></div>
<div class="chk"><input type="checkbox" id="srvT" ${saved?.Trust ? "checked" : ""}><label for="srvT" style="margin:0">Sertifikaya güven</label>
<input type="checkbox" id="srvR" checked style="margin-left:12px"><label for="srvR" style="margin:0">Hatırla (sonraki açılışta otomatik bağlan)</label></div>
<div class="chk" id="srvVW"><input type="checkbox" id="srvV"><label for="srvV" style="margin:0">Yönetici: bu bilgileri exe'nin klasöründe <b>varsayılan</b> olarak kaydet (herkes bağlantı penceresi görmeden otomatik bağlanır)</label></div>
<button id="srvGo">Bağlan</button> <button id="srvSin" type="button" style="background:#334155;margin-left:8px">Bağlantıyı sına</button>${this.me ? '<button id="srvX" style="background:#64748b;margin-left:8px">Vazgeç</button>' : ""}<div class="err" id="srvE">${esc(mesaj)}</div><div class="inf" id="srvI"></div></div></div>`);
      const q = (id) => document.getElementById(id);
      const sync = () => { q("srvSql").style.display = q("srvW").checked ? "none" : "block"; q("srvVW").style.display = q("srvW").checked ? "" : "none"; };
      q("srvW").onchange = sync;
      sync();
      if (q("srvX")) q("srvX").onclick = () => q("srvOv").remove();
      q("srvSin").onclick = () => this._sinama({ server: q("srvS").value.trim(), database: q("srvD").value.trim(), windowsAuth: q("srvW").checked, user: q("srvU").value.trim(), password: q("srvP").value, encrypt: true, trust: q("srvT").checked });
      q("srvGo").onclick = () => this._connect({
        server: q("srvS").value.trim(), database: q("srvD").value.trim(), windowsAuth: q("srvW").checked,
        user: q("srvU").value.trim(), password: q("srvP").value, encrypt: true, trust: q("srvT").checked, remember: q("srvR").checked,
        varsayilan: q("srvV").checked && q("srvW").checked
      });
    }
    // Kayıtlı bağlantıyla açılışta kendiliğinden bağlanır; olmazsa bağlantı penceresi hata iletisiyle açılır
    async _otoBaglan(saved) {
      this._barBagl("Bağlanılıyor…");
      try {
        await this._baglan({ server: saved.Server, database: saved.Database, windowsAuth: saved.WindowsAuth !== false, user: saved.User || "", password: "", useSaved: true, encrypt: true, trust: !!saved.Trust, remember: true },
          (t) => this._barBagl(t));
      } catch (e) {
        const k = document.getElementById("srvBar");
        if (k) { k.className = "hata"; const tt = document.getElementById("srvTitle"); if (tt) tt.textContent = "Bağlanamadı"; }
        this.open(e.message || String(e));
      }
    }
    // Sade hata/bilgi ekranı (bağlantı formu değil): normal kullanıcı sunucu adını görmez, yalnızca ne yapacağını görür
    _bilgiEkrani(mesaj, saved) {
      this.hideSplash();
      document.getElementById("srvOv")?.remove();
      const yok = !saved?.Server;
      document.body.insertAdjacentHTML("beforeend", `<div id="srvOv"><div class="box">
<h2>${yok ? "Bağlantı ayarı yapılmamış" : this._kapali ? "Uygulama kullanıma kapalı" : this._yetkisiz ? "Erişim yetkiniz yok" : "Sunucuya bağlanılamadı"}</h2>
<p>${yok ? "Bu bilgisayar için sunucu bağlantısı tanımlı değil. Lütfen yöneticinize başvurun." : this._kapali ? "Çalışmanızı kaydedip bu pencereyi kapatın. Uygulama yeniden açıldığında bu ekran kalkar; sorun sürerse yöneticinize başvurun." : "Bağlantı kurulamadı. Ağ bağlantınızı kontrol edip yeniden deneyin; sorun sürerse yöneticinize başvurun."}</p>
${mesaj && !yok ? `<div class="err" id="srvE">${esc(mesaj)}</div>` : ""}
${yok ? "" : '<button id="srvRe">Yeniden dene</button> <button id="srvSin" type="button" style="background:#334155;margin-left:6px" title="Bu bilgisayardan sunucuya ağ yolunu sınar; sonucu BT\'ye iletebilirsiniz">Bağlantıyı sına</button>'}
<p style="margin-top:14px;font-size:11px"><a href="#" id="srvAdm" style="color:#94a3b8">Yönetici: bağlantı ayarları</a></p></div></div>`);
      const q = (id) => document.getElementById(id);
      if (q("srvRe")) q("srvRe").onclick = () => { q("srvOv").remove(); this._otoBaglan(saved); };
      if (q("srvSin")) q("srvSin").onclick = () => this._sinama({});
      q("srvAdm").onclick = (ev) => { ev.preventDefault(); this._formIste = true; this.open(mesaj); };
    }
    _barBagl(t) {
      const i = document.getElementById("srvInfo");
      if (i) { i.textContent = t; return; }
      document.body.insertAdjacentHTML("beforeend", `<div id="srvBar" class="bagl"><div class="h"><span style="color:#fbbf24">●</span><b id="srvTitle">Bağlanıyor…</b></div><div class="b"><div class="r"><span>Sunucu tipi</span><span>SQL Server</span></div></div><div class="b"><div class="r"><span>Durum</span><span id="srvInfo">${esc(t)}</span></div></div></div>`);
      this._kartBosluk();
    }
    // Sıra: sunucuya bağlan → kullanıcıyı doğrula → sürüm denetimi → yetkiler → veri
    async _baglan(args, info) {
      info("Sunucuya bağlanılıyor…");
      await this.b.call("connect", { ...args, surumAyri: true });
      try { this.ver = (await this.b.call("runtime")).uygulamaSurumu; } catch { }
      info("Kullanıcı doğrulanıyor…");
      let me;
      try { me = await this.b.call("ben"); }
      catch (e) {
        // şema/yordam yoksa sürüm denetimi daha açıklayıcı mesaj verir
        const sk = await this.b.call("surumKontrol").catch(() => null);
        throw new Error(sk?.engelle ? sk.mesaj : e.message || String(e));
      }
      if (me.kapali) {
        await this.b.call("baglantiKapat").catch(() => { });
        this._kapali = me.kapali_mesaj || "Uygulama geçici olarak kullanıma kapatıldı.";
        throw new Error(this._kapali);
      }
      this._kapali = null;
      if (!me.kayitli || !me.aktif) {
        await this.b.call("baglantiKapat").catch(() => { });
        this._yetkisiz = true;
        throw new Error(`Hesabınız (${me.hesap}) kullanıcı listesinde ${me.kayitli ? "pasif" : "yok"}; uygulamayı kullanamazsınız. Erişim için yöneticiye başvurun.`);
      }
      info("Sürüm denetleniyor…");
      const sk = await this.b.call("surumKontrol");
      if (sk.engelle) throw new Error(sk.mesaj);
      info("Yetkiler yükleniyor…");
      this.me = me;
      this.args = args;
      await this.reload(info);
      try { this.ctx.fonts?.syncLogo(); } catch { }
      document.getElementById("srvOv")?.remove();
      this._yetkisiz = false;
      this.hideSplash();
      this._bar();
      this._poll();
      if (args.varsayilan && me.rol === "yonetici") {
        try {
          const r = await this.b.call("varsayilanBaglantiYaz", { server: args.server, database: args.database, encrypt: args.encrypt, trust: args.trust });
          toast("Varsayılan bağlantı kaydedildi: " + r.yol, "ok");
        } catch (e) { toast("Varsayılan bağlantı kaydedilemedi: " + (e.message || e), "err"); }
      }
    }
    async _connect(args) {
      const q = (id) => document.getElementById(id);
      q("srvGo").disabled = true;
      q("srvE").textContent = "";
      try {
        await this._baglan(args, (t) => { q("srvI") && (q("srvI").textContent = t); });
      } catch (e) {
        if (q("srvE")) q("srvE").textContent = e.message || String(e);
        if (q("srvI")) q("srvI").textContent = "";
        if (q("srvGo")) q("srvGo").disabled = false;
      }
    }
    // Sunucudaki (yetkiniz dahilindeki) veriyi bellek tablosuna yükler
    async reload(info) {
      await this.flush();
      await this.aflush();
      return this._load(info);
    }
    async _load(info = (t) => { const i = document.getElementById("srvI"); if (i) i.textContent = t; }) {
      const { database, bus, store, access } = this.ctx;
      this.q.length = 0;
      this.orgYeni = new Set();
      this.rv = new Map();
      info("Birimler okunuyor…");
      const orgs = await this.b.call("organizasyonYukle");
      const rows = [];
      let cols = null, son = 0;
      for (;;) {
        const r = await this.b.call("personelYukle", { sonId: son, adet: 1000 });
        cols = r.kolonlar;
        r.satirlar.forEach((row, i) => this.rv.set(row[0], r.rvler[i]));
        rows.push(...r.satirlar);
        son = r.son;
        info(`Personel okunuyor… ${rows.length}`);
        if (r.bitti) break;
      }
      this.cols = cols;
      info("Değişiklik geçmişi okunuyor…");
      const gec = [];
      let gson = 0;
      for (let k = 0; k < 50; k++) {
        const g = await this.b.call("personelGecmis", { sonId: gson, adet: 2000 });
        gec.push(...g.satirlar);
        gson = g.son;
        if (g.bitti) break;
      }
      info("Ayarlar okunuyor…");
      const ay = await this.b.call("ayarYukle");
      try { const b2 = await this.b.call("ben"); if (b2.kayitli && b2.aktif) this.me = b2; } catch { }
      await this._rozetYukle();
      info("Özel alanlar okunuyor…");
      const alanlar = await this.b.call("alanYukle");
      info("Belgeler okunuyor…");
      const bel = [];
      let bson = 0;
      for (let k = 0; k < 200; k++) {
        const g = await this.b.call("belgeMeta", { son: bson, adet: 2000 });
        bel.push(...g.satirlar);
        bson = g.son;
        if (g.bitti) break;
      }
      info("Bilgi talepleri okunuyor…");
      const tal = [];
      let tson = 0;
      for (let k = 0; k < 100; k++) {
        const g = await this.b.call("talepYukle", { son: tson, adet: 2000 });
        tal.push(...g.satirlar);
        tson = g.son;
        if (g.bitti) break;
      }
      info("Arayüze yükleniyor…");
      const eskiFoto = new Map(database.all("SELECT id,foto FROM personeller WHERE foto IS NOT NULL").map((x) => [x.id, x.foto]));
      database.begin();
      try {
        database.db.run("DELETE FROM alan_tanimlari");
        const sf = database.db.prepare("INSERT INTO alan_tanimlari (id,etiket,tur,secenekler,sekme,hassas,zorunlu,genis,aktif,sira) VALUES (?,?,?,?,?,?,?,?,?,?)");
        for (const a of alanlar) sf.run(a);
        sf.free();
        const var_ = new Set(database.all("PRAGMA table_info(personeller)").map((x) => x.name));
        for (const k of new Set([...cols, ...alanlar.map((a) => "ek_" + a[0])])) if (!var_.has(k)) { database.db.run(`ALTER TABLE personeller ADD COLUMN ${k} TEXT`); var_.add(k); }
        database.db.run("DELETE FROM personeller");
        database.db.run("DELETE FROM organizasyon");
        const so = database.db.prepare("INSERT INTO organizasyon (id,ad,ust_id,sira,ana_hesap,masraf_yeri) VALUES (?,?,?,?,?,?)");
        for (const o of orgs) so.run(o);
        so.free();
        const sp = database.db.prepare(`INSERT INTO personeller (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`);
        for (const r of rows) sp.run(r);
        sp.free();
        // Fotoğraf: sürümü değişmemiş kişilerin yerel fotoğrafı korunur, gerisi arka planda yeniden okunur
        const yeniFotoRv = new Map(), sfo = database.db.prepare("UPDATE personeller SET foto=? WHERE id=?");
        for (const [id, rv] of this.rv) {
          if (this.fotoRv.get(id) !== rv) continue;
          yeniFotoRv.set(id, rv);
          const f = eskiFoto.get(id);
          if (f) sfo.run([f, id]);
        }
        sfo.free();
        this.fotoRv = yeniFotoRv;
        database.db.run("DELETE FROM belgeler");
        const sb = database.db.prepare("INSERT INTO belgeler (id,personel_id,tur,baslik,dosya_adi,mime,boyut,asil_boyut,tarih,yukleyen,gecerlilik,surum) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)");
        for (const b of bel) sb.run(b);
        sb.free();
        database.db.run("DELETE FROM bilgi_talepleri");
        const st = database.db.prepare("INSERT INTO bilgi_talepleri (id,talep_id,personel_id,tur,alanlar,durum,eposta,olusturma,gonderim,son_tarih,hatirlatma,son_hatirlatma,yanit_tarih,yanit,uygulama_tarih,uygulayan,notlar) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
        for (const t of tal) st.run(t);
        st.free();
        database.db.run("DELETE FROM ayarlar WHERE anahtar NOT IN ('roller','guvenlik_soru','yedek_ayar','kopyalar','kopya_ayar','min_surum') AND anahtar NOT LIKE 'kopya_son_%'");
        const sa = database.db.prepare("INSERT OR REPLACE INTO ayarlar (anahtar,deger) VALUES (?,?)");
        for (const a of (Array.isArray(ay) ? ay : ay.ayarlar || [])) { this.ay.set(a[0], !!a[2]); sa.run([a[0], a[1]]); }
        sa.free();
        database.db.run("DELETE FROM personel_degisiklik");
        const sg = database.db.prepare("INSERT INTO personel_degisiklik (id,tarih_saat,personel_id,sicil_no,adi_soyadi,islem,alan,eski_deger,yeni_deger,sebep,kullanici) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
        for (const g of gec) sg.run(g);
        sg.free();
        database.commit();
      } catch (e) {
        database.rollback();
        throw e;
      }
      database.reloadFields();
      bus.emit("db:replaced");
      this._fotoArka();
      access.role = SRV_ROLE[this.me.rol] || "goruntuleyici";
      try { this.perms = this.me.yetkiler ? new Set(JSON.parse(this.me.yetkiler).map((x) => x.kod)) : null; } catch { this.perms = null; }
      // Klasör/dosya kavramı yok: dosya kilidi (readOnly) kullanılmaz; yazma yetkileri aşağıda kapatılır (Dilim 5'e kadar)
      if (!access._ozCan) {
        access._ozCan = true;
        access.can = (perm) => !!access.role && (this.perms || SRV_PERMS[access.role] || SRV_PERMS.goruntuleyici).has(perm);
      }
      document.body.classList.add("srv");
      document.body.classList.toggle("personel", this.me.rol === "personel");
      if (this.me.rol === "personel") store.set({ view: "kendi" });
      { const sb = document.querySelector('[data-nav="sat"]'); if (sb) sb.style.display = SatView.gorebilir(this.me) ? "" : "none"; }
      this._wire();
      store.set({ readOnly: false, folderName: this._yonetici() ? this._host() : "SQL Server" });
      access.apply();
      this.fp = await this.b.call("personelSurum");
      this.ayIz = JSON.stringify(ay);
      this.n = rows.length;
      bus.emit("db:changed", {});
    }
    _host() {
      return (this.args?.server || "") + " · " + (this.args?.database || "");
    }
    // Sunucu adı ve veritabanı hassas bilgidir: yalnızca yönetici görür
    _yonetici() {
      return this.me?.rol === "yonetici";
    }
    // Kart soldaki menünün altında yer kaplar: menü düğmeleri kartın arkasında kalmasın diye menüye kart yüksekliği kadar alt boşluk verilir
    // Sunucu denetimi: şema, harmanlama ve ana yordamlar canlı sunucuda yan etkisiz sınanır (yalnızca yönetici düğmesi)
    async _denetim(btn) {
      btn.disabled = true;
      const eski = btn.textContent;
      btn.textContent = "Denetleniyor…";
      try {
        const r = await this.b.call("sunucuDenetimi");
        const ikon = { tamam: "✔", uyari: "⚠", hata: "✖", atlandi: "–" }, renk = { tamam: "#047857", uyari: "#b45309", hata: "#b91c1c", atlandi: "#64748b" };
        document.getElementById("srvDenOv")?.remove();
        const satir = (x) => `<div style="display:flex;gap:8px;padding:6px 0;border-bottom:1px solid #e2e8f0"><b style="color:${renk[x.durum] || "#000"};width:18px">${ikon[x.durum] || "?"}</b><div><b>${esc(x.ad)}</b><div style="font-size:12px;color:#475569">${esc(x.ayrinti || "")}</div></div></div>`;
        document.body.insertAdjacentHTML("beforeend", `<div id="srvDenOv" role="dialog" aria-label="Sunucu denetimi" style="position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center"><div style="background:#fff;color:#0f172a;border-radius:12px;padding:16px 18px;width:min(560px,92vw);max-height:80vh;overflow:auto;box-shadow:0 20px 60px rgba(0,0,0,.4)"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="font-size:16px">Sunucu denetimi</b><span style="font-size:12px;color:#475569">${r.ozet.tamam} tamam · ${r.ozet.uyari} uyarı · ${r.ozet.hata} hata</span></div>${r.sonuc.map(satir).join("")}<div style="text-align:right;margin-top:10px"><button type="button" id="srvDenKapat" style="padding:6px 16px;border-radius:8px;border:1px solid #94a3b8;background:#f1f5f9;cursor:pointer">Kapat</button></div></div></div>`);
        document.getElementById("srvDenKapat").onclick = () => document.getElementById("srvDenOv")?.remove();
      } catch (e) {
        toast("Sunucu denetimi başarısız: " + (e?.message || e), "err");
      } finally {
        btn.disabled = false;
        btn.textContent = eski;
      }
    }
    // Bağlantı sınaması (Dilim 30): SQL'e bağlı olmadan ad çözümleme → ping → TCP port → (yol izleme) → SQL oturumu; raporu BT'ye iletilebilir
    async _sinama(args) {
      document.getElementById("srvSinOv")?.remove();
      document.body.insertAdjacentHTML("beforeend", `<div id="srvSinOv" role="dialog" aria-label="Bağlantı sınaması" style="position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center"><div style="background:#fff;color:#0f172a;border-radius:12px;padding:16px 18px;width:min(720px,94vw);max-height:88vh;display:flex;flex-direction:column"><b style="font-size:16px">Bağlantı sınaması</b><div id="srvSinB" style="overflow:auto;margin:10px 0;flex:1">Sınanıyor… (hata varsa 30 saniyeye kadar sürebilir)</div><div style="display:flex;gap:8px;justify-content:flex-end"><button id="srvSinK" type="button" disabled style="padding:6px 12px">Raporu kopyala</button><button id="srvSinD" type="button" disabled style="padding:6px 12px">Dosyaya kaydet</button><button id="srvSinY" type="button" disabled style="padding:6px 12px">Yeniden sına</button><button id="srvSinX" type="button" style="padding:6px 12px">Kapat</button></div></div></div>`);
      const q = (id) => document.getElementById(id), kapat = () => q("srvSinOv")?.remove();
      q("srvSinX").onclick = kapat;
      try {
        const r = await this.b.call("baglantiSinama", args);
        const ikon = { tamam: "✔", uyari: "⚠", hata: "✖", atlandi: "–" }, renk = { tamam: "#047857", uyari: "#b45309", hata: "#b91c1c", atlandi: "#64748b" };
        const satir = (x) => `<div style="display:flex;gap:8px;padding:6px 0;border-bottom:1px solid #e2e8f0"><b style="color:${renk[x.durum] || "#000"};width:18px">${ikon[x.durum] || "?"}</b><div style="min-width:0"><b>${esc(x.ad)}</b>${x.ms ? ` <span style="color:#64748b;font-size:12px">${x.ms} ms</span>` : ""}<div style="font-size:12px;color:#334155;white-space:pre-wrap;word-break:break-word;font-family:Consolas,monospace">${esc(x.ayrinti || "")}</div></div></div>`;
        q("srvSinB").innerHTML = `<div style="padding:10px 12px;border-radius:8px;background:${r.seviye === "tamam" ? "#ecfdf5" : r.seviye === "uyari" ? "#fffbeb" : "#fef2f2"};border:1px solid ${renk[r.seviye] || "#999"};margin-bottom:8px"><b>${r.seviye === "tamam" ? "Sorun görünmüyor" : r.seviye === "uyari" ? "Dikkat" : "Bağlantı sorunu bulundu"}</b><div style="margin-top:4px">${esc(r.karar)}</div></div>${r.adimlar.map(satir).join("")}<p style="font-size:12px;color:#64748b;margin-top:8px">Bu sonucu "Raporu kopyala" ile BT'ye gönderin. Rapora parola yazılmaz.</p>`;
        q("srvSinK").disabled = q("srvSinD").disabled = q("srvSinY").disabled = false;
        q("srvSinK").onclick = async () => {
          try { await navigator.clipboard.writeText(r.rapor); toast("Rapor panoya kopyalandı", "ok"); }
          catch {
            const t = document.createElement("textarea");
            t.value = r.rapor; document.body.appendChild(t); t.select();
            try { document.execCommand("copy"); toast("Rapor panoya kopyalandı", "ok"); } catch { toast("Kopyalanamadı; 'Dosyaya kaydet' deneyin", "err"); }
            t.remove();
          }
        };
        q("srvSinD").onclick = () => download(new Blob(["\uFEFF" + r.rapor.replace(/\n/g, "\r\n")], { type: "text/plain;charset=utf-8" }), `baglanti_sinamasi_${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "")}.txt`);
        q("srvSinY").onclick = () => { kapat(); this._sinama(args); };
      } catch (e) {
        q("srvSinB").innerHTML = `<div style="color:#b91c1c">Sınama çalıştırılamadı: ${esc(e?.message || String(e))}</div>`;
      }
    }
    _kartBosluk() {
      const k = document.getElementById("srvBar"), side = document.getElementById("side");
      if (!side) return;
      const dock = k && !k.classList.contains("tasindi");
      side.style.paddingBottom = dock ? k.offsetHeight + 26 + "px" : "";
      if (k && globalThis.ResizeObserver) { this._ro?.disconnect(); this._ro = new ResizeObserver(() => side.style.paddingBottom = k.classList.contains("tasindi") ? "" : k.offsetHeight + 26 + "px"); this._ro.observe(k); }
    }
    // Yüzen panel: başlıktan sürüklenir; simge (mini) / büyük (maks) / ayrıntı aç-daralt; konum ve durum hatırlanır (Dilim 22)
    _yuzen() {
      const el = document.getElementById("srvBar");
      if (!el) return;
      const ls = (k, v) => {
        try {
          if (v === undefined) return localStorage.getItem(k);
          localStorage.setItem(k, v);
        } catch {
        }
        return null;
      };
      const klemp = (x, y) => [Math.max(0, Math.min(x, innerWidth - 60)), Math.max(0, Math.min(y, innerHeight - 40))];
      const orgK = () => {
        try { return JSON.parse(this.ctx.database.get("SELECT deger FROM ayarlar WHERE anahtar='srvbar_konum'")?.deger || "null"); } catch { return null; }
      };
      const kisK = () => {
        try { return JSON.parse(ls("ozluk_srvbar_pos") || "null"); } catch { return null; }
      };
      const sayi = (v) => Number.isFinite(v);
      // Etkin konum/boyut: kişisel seçim varsa o, yoksa yöneticinin kurum varsayılanı
      const etkin = () => {
        const k = kisK(), o = orgK();
        const p = k && sayi(k.x) && sayi(k.y) ? k : o && sayi(o.x) && sayi(o.y) ? o : null;
        return p;
      };
      const iglendi = () => {
        const v = ls("ozluk_srvbar_pin");
        return v === "1" || (v === null && !!orgK());
      };
      const konum = () => {
        const p = etkin();
        if (!p) {
          el.style.left = el.style.top = el.style.bottom = el.style.width = el.style.height = "";
          el.classList.remove("tasindi", "olcu");
          return;
        }
        const [x, y] = klemp(p.x, p.y);
        el.style.left = x + "px";
        el.style.top = y + "px";
        el.style.bottom = "auto";
        // Daraltılmış (kucuk) veya büyütülmüş (buyuk) durumda kayıtlı boyut uygulanmaz; yeniden açılınca geri gelir
        if (sayi(p.w) && sayi(p.h) && p.w >= 150 && p.h >= 90 && !el.classList.contains("kucuk") && !el.classList.contains("buyuk")) {
          el.style.width = Math.min(p.w, innerWidth - 8) + "px";
          el.style.height = Math.min(p.h, innerHeight - 8) + "px";
          el.classList.add("olcu");
        } else {
          el.style.width = el.style.height = "";
          el.classList.remove("olcu");
        }
        el.classList.add("tasindi");
      };
      const gecerli = () => {
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
      };
      const durum = () => {
        el.classList.remove("mini");
        el.classList.remove("buyuk");
        const ig = iglendi(), pn = document.getElementById("srvPin");
        el.classList.toggle("iglendi", ig);
        if (pn) {
          pn.style.opacity = ig ? "1" : ".55";
          pn.title = ig ? "İğneyi kaldır (taşıma ve boyutlandırma açılır)" : "İğnele: konumu kilitle" + (this._yonetici() ? " ve tüm kullanıcılar için varsayılan yap" : "");
        }
      };
      const yenidenYerles = () => {
        durum();
        konum();
        this._kartBosluk();
      };
      yenidenYerles();
      document.getElementById("srvPin").onclick = (e) => {
        e.stopPropagation();
        const adm = this._yonetici();
        if (!iglendi()) {
          const g = gecerli();
          // Daraltılmış/büyütülmüş durumdaki ölçü kaydedilmez (açınca pencere küçücük kalıp takılıyordu); önceki açık ölçü korunur
          if (el.classList.contains("kucuk") || el.classList.contains("buyuk")) {
            const eski = kisK() || orgK();
            if (eski && sayi(eski.w) && sayi(eski.h)) { g.w = eski.w; g.h = eski.h; } else { delete g.w; delete g.h; }
          }
          el.style.left = g.x + "px"; el.style.top = g.y + "px"; el.style.bottom = "auto";
          ls("ozluk_srvbar_pos", JSON.stringify(g));
          ls("ozluk_srvbar_pin", "1");
          if (adm) {
            try {
              this.ctx.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('srvbar_konum',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(g)]);
              toast("Bağlantı penceresi iğnelendi; konum tüm kullanıcılar için varsayılan oldu", "ok");
            } catch (er) { toast(er.message || String(er), "err"); }
          } else toast("Bağlantı penceresi iğnelendi", "ok");
        } else {
          ls("ozluk_srvbar_pin", "0");
          if (adm && orgK()) {
            try {
              this.ctx.database.run("DELETE FROM ayarlar WHERE anahtar='srvbar_konum'");
              toast("İğne kaldırıldı; kurum varsayılan konumu da kaldırıldı", "ok");
            } catch (er) { toast(er.message || String(er), "err"); }
          }
        }
        yenidenYerles();
      };
      let s = null;
      const hd = el.querySelector(".h");
      hd.addEventListener("pointerdown", (e) => {
        if (e.target.closest("button") || e.button || iglendi()) return;
        const r = el.getBoundingClientRect();
        s = { dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
        hd.setPointerCapture?.(e.pointerId);
      });
      hd.addEventListener("pointermove", (e) => {
        if (!s) return;
        const [x, y] = klemp(e.clientX - s.dx, e.clientY - s.dy);
        if (!s.moved) {
          s.moved = true;
          el.classList.add("suruk");
        }
        el.style.left = x + "px";
        el.style.top = y + "px";
        el.style.bottom = "auto";
        el.classList.add("tasindi");
      });
      const bitir = () => {
        if (!s) return;
        el.classList.remove("suruk");
        if (s.moved) ls("ozluk_srvbar_pos", JSON.stringify({ ...(kisK() || {}), x: parseInt(el.style.left, 10), y: parseInt(el.style.top, 10) }));
        s = null;
        this._kartBosluk();
      };
      hd.addEventListener("pointerup", bitir);
      hd.addEventListener("pointercancel", bitir);
      // Başlığa çift tıklama: konumu varsayılana (sol alt) döndürür
      el.querySelector(".h").addEventListener("dblclick", (e) => {
        if (e.target.closest("button") || iglendi()) return;
        ls("ozluk_srvbar_pos", "");
        yenidenYerles();
      });
      // Kenar ve köşelerden tutup boyutlandırma (iğneliyken kapalı)
      if (!el.querySelector(".rz")) el.insertAdjacentHTML("beforeend", ["n", "s", "e", "w", "ne", "nw", "se", "sw"].map((d) => `<i class="rz ${d}" data-d="${d}"></i>`).join(""));
      let rs = null;
      el.querySelectorAll(".rz").forEach((h) => {
        h.addEventListener("pointerdown", (e) => {
          if (e.button || iglendi()) return;
          e.stopPropagation(); e.preventDefault();
          const g = gecerli();
          rs = { d: h.dataset.d, x: e.clientX, y: e.clientY, g };
          h.setPointerCapture?.(e.pointerId);
          el.classList.add("suruk");
        });
        h.addEventListener("pointermove", (e) => {
          if (!rs) return;
          const dx = e.clientX - rs.x, dy = e.clientY - rs.y, d = rs.d, g = rs.g;
          let { x, y, w, h: hh } = g;
          if (d.includes("e")) w = g.w + dx;
          if (d.includes("s")) hh = g.h + dy;
          if (d.includes("w")) { w = g.w - dx; x = g.x + dx; }
          if (d.includes("n")) { hh = g.h - dy; y = g.y + dy; }
          if (w < 220) { if (d.includes("w")) x -= 220 - w; w = 220; }
          if (hh < 70) { if (d.includes("n")) y -= 70 - hh; hh = 70; }
          w = Math.min(w, innerWidth - 8); hh = Math.min(hh, innerHeight - 8);
          x = Math.max(0, Math.min(x, innerWidth - w)); y = Math.max(0, Math.min(y, innerHeight - hh));
          Object.assign(el.style, { left: x + "px", top: y + "px", bottom: "auto", width: w + "px", height: hh + "px" });
          el.classList.add("tasindi", "olcu");
        });
        const son = () => {
          if (!rs) return;
          rs = null;
          el.classList.remove("suruk");
          ls("ozluk_srvbar_pos", JSON.stringify(gecerli()));
          this._kartBosluk();
        };
        h.addEventListener("pointerup", son);
        h.addEventListener("pointercancel", son);
      });
      this._yuzenKonum = konum;
      if (!this._yuzenResize) {
        this._yuzenResize = true;
        addEventListener("resize", () => this._yuzenKonum?.());
      }
    }
    _bar() {
      document.getElementById("srvBar")?.remove();
      const rolAd = ROLES[SRV_ROLE[this.me.rol]] || this.me.rol;
      const org = this.me.kapsam_org_id ? this.ctx.database.get("SELECT ad FROM organizasyon WHERE id=?", [this.me.kapsam_org_id])?.ad : null;
      const y = this._yonetici();
      const sat = (a, d) => `<div class="r"><span>${a}</span><span>${d}</span></div>`;
      let kucuk = false;
      kucuk = true;   // varsayılan küçültülmüş; kullanıcı açarsa hatırlanır
      try { kucuk = localStorage.getItem("ozluk_srvbar") !== "1"; } catch { }
      document.body.insertAdjacentHTML("beforeend", `<div id="srvBar" class="${kucuk ? "kucuk" : ""}"><div class="h"><span style="color:#6ee7b7">●</span><b id="srvTitle">Bağlandı</b><span class="v">v${esc(this.ver || "?")}</span><button class="c" id="srvRf2" type="button" title="Sunucudan yenile" aria-label="Sunucudan yenile">↻</button><button class="c" id="srvPin" type="button" title="İğnele: konumu kilitle" aria-label="İğnele">📌</button><button class="c" id="srvCol" type="button" title="Ayrıntıyı aç / daralt" aria-label="Ayrıntıyı aç veya daralt">${kucuk ? "+" : "–"}</button></div><div class="b">
        ${sat("Sunucu tipi", "SQL Server")}${y ? sat("Sunucu", esc(this.args?.server || "")) + sat("Veritabanı", esc(this.args?.database || "")) : ""}
        ${sat("Kullanıcı", esc(this.me.hesap))}${sat("Rol", esc(rolAd))}${sat("Kapsam", esc(org || "Tüm kurum"))}
        ${sat("Kayıt", `<span id="srvN">${this.n}</span><span id="srvPend"></span><span id="srvFoto"></span>`)}
        <button class="y" id="srvRf" type="button">Yenile</button>${y ? '<button class="y" id="srvChg" type="button" style="margin-top:4px;background:#047857">Bağlantıyı değiştir</button>' : ""}${y ? '<button class="y" id="srvDen" type="button" style="margin-top:4px;background:#334155">Sunucu denetimi</button>' : ""}</div></div>`);
      this._yuzen();
      this._kartBosluk();
      const chg = document.getElementById("srvChg");
      if (chg) chg.onclick = () => this.open();
      const den = document.getElementById("srvDen");
      if (den) den.onclick = () => this._denetim(den);
      document.getElementById("srvCol").onclick = () => {
        const el = document.getElementById("srvBar"), k = el.classList.toggle("kucuk");
        document.getElementById("srvCol").textContent = k ? "+" : "–";
        try { localStorage.setItem("ozluk_srvbar", k ? "0" : "1"); } catch { }
        this._yuzenKonum?.();
      };
      const yenile = async () => {
        const bt = document.getElementById("srvRf"), bt2 = document.getElementById("srvRf2");
        bt.disabled = bt2.disabled = true;
        try {
          await this.reload(() => { });
          document.getElementById("srvN").textContent = this.n;
          document.getElementById("srvBar").classList.remove("yeni");
          toast("Sunucudan yenilendi: " + this.n + " kayıt");
        } catch (e) {
          toast("Yenileme başarısız: " + (e.message || e), "err");
        }
        bt.disabled = bt2.disabled = false;
      };
      document.getElementById("srvRf").onclick = yenile;
      document.getElementById("srvRf2").onclick = (e) => { e.stopPropagation(); yenile(); };
    }
    // Başkasının değişikliği: 20 sn'de bir sunucu parmak izine bakılır; kuyruk boş ve pencere açık değilse kendiliğinden yenilenir
    _imza(f, ay) { return JSON.stringify([f.sayi, f.enYuksekRv, f.orgSayi, f.orgHash, f.alanHash, f.belgeSayi, f.belgeHash, ay]); }
    async _tazeIz() {
      try {
        this.fp = await this.b.call("personelSurum");
        this.ayIz = JSON.stringify(await this.b.call("ayarYukle"));
      } catch { }
    }
    _bosta() {
      return !this.q.length && !this.sending && !this.aq.size && !this.asending && !this.tn && !this.oto &&
        !document.querySelector(".modal-wrap") && !document.getElementById("srvOv") &&
        !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
    }
    // Acil kapatma (ayarlar.acil_kapat dolu): yönetici dışındakilerin oturumu kapanır, ekrana uyarı çıkar.
    _acilKontrol(ayL) {
      const k = (ayL || []).find((x) => x[0] === "acil_kapat" && String(x[1] ?? "").trim());
      document.getElementById("srvAcil")?.remove();
      if (!k) return false;
      const msg = String(k[1]);
      if (this.me?.rol === "yonetici") {
        document.body.insertAdjacentHTML("afterbegin", `<div id="srvAcil" style="background:#b91c1c;color:#fff;padding:6px 12px;font-size:13px;text-align:center;position:relative;z-index:9999">Uygulama diğer kullanıcılara KAPALI: ${esc(msg)} (Ayarlar › Acil kapatma’dan kaldırabilirsiniz)</div>`);
        return false;
      }
      clearInterval(this.timer);
      this._kapali = msg;
      this.b.call("baglantiKapat").catch(() => { });
      document.getElementById("srvOv")?.remove();
      document.querySelectorAll(".modal-wrap").forEach((m) => m.remove());
      this._bilgiEkrani(msg, { Server: "x" });
      return true;
    }
    _poll() {
      clearInterval(this.timer);
      this.timer = setInterval(async () => {
        if (this.oto || this.sending || this.asending) return;
        try {
          const f = await this.b.call("personelSurum");
          const ayL = await this.b.call("ayarYukle");
          const ay = JSON.stringify(ayL);
          if (this._acilKontrol(ayL)) return;
          if (this._hata === "Bağlanamadı") { this._hata = null; this._status(); }
          if (!this.fp) return;
          if (this.ayIz === void 0) this.ayIz = ay;
          if (this._imza(f, ay) === this._imza(this.fp, this.ayIz)) return;
          const bar = document.getElementById("srvBar");
          bar?.classList.add("yeni");
          if (!this._bosta()) return;   // açık pencere/yazma varsa bekle, sonraki turda dene
          this.oto = true;
          try {
            await this._load(() => { });
            document.getElementById("srvN") && (document.getElementById("srvN").textContent = this.n);
            this.ayIz = ay;
            bar?.classList.remove("yeni");
            toast("Başkasının değişikliği yüklendi", "ok");
          } finally { this.oto = false; }
        } catch { this.oto = false; if (!this._hata) { this._hata = "Bağlanamadı"; this._status(); } }
      }, 20000);
    }
  };
