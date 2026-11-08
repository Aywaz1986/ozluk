  // src/js/services/documents.js
  var MB = 1048576;
  var DOC_TYPES = ["Diploma", "Sertifika", "Sözleşme", "Kimlik / nüfus", "Sağlık raporu", "Diğer"];
  var LIMITS = { imgIn: 20 * MB, pdf: 5 * MB, out: 5 * MB, perRec: 25, maxEdge: 2e3, quality: 0.82 };
  var DOC_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";
  var COLS = "id,personel_id,tur,baslik,dosya_adi,mime,boyut,asil_boyut,tarih,yukleyen,gecerlilik,surum";
  var DocumentService = class {
    constructor({ database, audit, access, repo }) {
      Object.assign(this, { d: database, audit, access, repo });
    }
    list(pid) {
      return this.d.all(`SELECT ${COLS} FROM belgeler WHERE personel_id=? ORDER BY id DESC`, [pid]);
    }
    count(pid) {
      try {
        return this.d.get("SELECT COUNT(*) c FROM belgeler WHERE personel_id=?", [pid]).c;
      } catch {
        return 0;
      }
    }
    stats() {
      const r = this.d.get("SELECT COUNT(*) n, COALESCE(SUM(boyut),0) b, COALESCE(SUM(asil_boyut),0) a FROM belgeler");
      const db = this.d.get("SELECT (SELECT page_count FROM pragma_page_count()) * (SELECT page_size FROM pragma_page_size()) s")?.s || 0;
      return { n: r.n, bytes: r.b, orig: r.a, db };
    }
    kind(file, head) {
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      if ((ext === "pdf" || file.type === "application/pdf") && head && String.fromCharCode(...head.slice(0, 4)) === "%PDF") return "pdf";
      if (["jpg", "jpeg", "png", "webp"].includes(ext) && /^image\/(jpeg|png|webp)$/.test(file.type || "image/" + ext.replace("jpg", "jpeg"))) return "img";
      return null;
    }
    // Dosyayı denetler ve (resimse) sıkıştırır → { bytes, mime, name, orig }
    async prepare(file) {
      const buf = new Uint8Array(await file.arrayBuffer()), k = this.kind(file, buf);
      if (!k) throw new Error(`${file.name}: yalnızca PDF, JPG, PNG veya WEBP eklenebilir`);
      if (k === "pdf") {
        if (buf.length > LIMITS.pdf) throw new Error(`${file.name}: PDF en çok ${fmtBytes(LIMITS.pdf)} olabilir (bu dosya ${fmtBytes(buf.length)}). Önce PDF’i küçültün.`);
        return { bytes: buf, mime: "application/pdf", name: file.name, orig: buf.length };
      }
      if (buf.length > LIMITS.imgIn) throw new Error(`${file.name}: resim en çok ${fmtBytes(LIMITS.imgIn)} olabilir`);
      let bmp;
      try {
        bmp = await createImageBitmap(file);
      } catch {
        throw new Error(`${file.name}: resim okunamadı`);
      }
      const sc = Math.min(1, LIMITS.maxEdge / Math.max(bmp.width, bmp.height));
      const cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(bmp.width * sc));
      cv.height = Math.max(1, Math.round(bmp.height * sc));
      const cx = cv.getContext("2d");
      cx.fillStyle = "#fff";
      cx.fillRect(0, 0, cv.width, cv.height);
      cx.drawImage(bmp, 0, 0, cv.width, cv.height);
      bmp.close?.();
      const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", LIMITS.quality));
      const out = new Uint8Array(await blob.arrayBuffer());
      const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
      if (out.length >= buf.length && file.type === "image/jpeg" && sc === 1) return { bytes: buf, mime: "image/jpeg", name: file.name, orig: buf.length };
      if (out.length > LIMITS.out) throw new Error(`${file.name}: sıkıştırmadan sonra bile çok büyük (${fmtBytes(out.length)})`);
      return { bytes: out, mime: "image/jpeg", name, orig: buf.length };
    }
    // Geçerlilik tarihi: yalnızca YYYY-AA-GG biçimi ve gerçek bir gün kabul edilir; boşsa null
    normGecerlilik(v) {
      const s = String(v || "").trim();
      if (!s) return null;
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s), d = m && new Date(+m[1], +m[2] - 1, +m[3]);
      if (!d || d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) throw new Error("Geçerlilik tarihi geçersiz (YYYY-AA-GG)");
      return s;
    }
    async add(pid, file, { tur, baslik, gecerlilik }) {
      this.access?.require("edit");
      if (this.count(pid) >= LIMITS.perRec) throw new Error(`Bir kayda en çok ${LIMITS.perRec} belge eklenebilir`);
      const rec = this.repo.get(pid);
      if (!rec) throw new Error("Kayıt bulunamadı");
      const p = await this.prepare(file);
      const t = DOC_TYPES.includes(tur) ? tur : "Diğer", gec = this.normGecerlilik(gecerlilik);
      p.name = this.stdName(rec, t, p.name, pid);
      const title = (baslik || "").trim() || p.name.replace(/\.[^.]+$/, "");
      this.d.tx(() => {
        this.d.run("INSERT INTO belgeler (personel_id,tur,baslik,dosya_adi,mime,boyut,asil_boyut,tarih,yukleyen,gecerlilik,veri) VALUES (?,?,?,?,?,?,?,?,?,?,?)", [pid, t, title, p.name, p.mime, p.bytes.length, p.orig, nowStamp(), this.audit.who(), gec, p.bytes]);
        this.audit.change({ personel_id: pid, sicil_no: rec.sicil_no, adi_soyadi: rec.adi_soyadi, islem: "belge", alan: "Belge eklendi: " + t, yeni: `${title} (${p.name}, ${fmtBytes(p.bytes.length)})` });
        this.audit.log("Belge ekleme", `${rec.sicil_no} ${rec.adi_soyadi}: ${t} — ${title}`, pid);
      });
      return { name: p.name, before: p.orig, after: p.bytes.length };
    }
    // Yeni sürüm: mevcut içerik arşive alınır; güncel + en çok 2 eski sürüm tutulur
    async newVersion(id, file, { gecerlilik } = {}) {
      this.access?.require("edit");
      const r = this.d.get("SELECT personel_id,tur,baslik,surum FROM belgeler WHERE id=?", [id]);
      if (!r) throw new Error("Belge bulunamadı");
      const rec = this.repo.get(r.personel_id), p = await this.prepare(file), gec = this.normGecerlilik(gecerlilik), yeni = (r.surum || 1) + 1;
      p.name = this.stdName(rec, r.tur, p.name, r.personel_id, id);
      this.d.tx(() => {
        this.d.run("INSERT INTO belge_surumleri (belge_id,surum,dosya_adi,mime,boyut,asil_boyut,tarih,yukleyen,gecerlilik,veri) SELECT id,COALESCE(surum,1),dosya_adi,mime,boyut,asil_boyut,tarih,yukleyen,gecerlilik,veri FROM belgeler WHERE id=?", [id]);
        this.d.run("UPDATE belgeler SET dosya_adi=?,mime=?,boyut=?,asil_boyut=?,tarih=?,yukleyen=?,gecerlilik=?,veri=?,surum=? WHERE id=?", [p.name, p.mime, p.bytes.length, p.orig, nowStamp(), this.audit.who(), gec, p.bytes, yeni, id]);
        this.d.run("DELETE FROM belge_surumleri WHERE belge_id=? AND id NOT IN (SELECT id FROM belge_surumleri WHERE belge_id=? ORDER BY surum DESC LIMIT 2)", [id, id]);
        this.audit.change({ personel_id: r.personel_id, sicil_no: rec?.sicil_no, adi_soyadi: rec?.adi_soyadi, islem: "belge", alan: "Belge yeni sürüm: " + r.tur, yeni: `${r.baslik} (sürüm ${yeni}, ${p.name})` });
        this.audit.log("Belge yeni sürüm", `${rec?.sicil_no} ${rec?.adi_soyadi}: ${r.tur} — ${r.baslik} (sürüm ${yeni})`, r.personel_id);
      });
      return { name: p.name, before: p.orig, after: p.bytes.length, surum: yeni };
    }
    async versions(id) {
      return this.d.all("SELECT id,surum,dosya_adi,mime,boyut,tarih,yukleyen,gecerlilik FROM belge_surumleri WHERE belge_id=? ORDER BY surum DESC", [id]);
    }
    async versionBlob(sid) {
      this.access?.require("reveal");
      const r = this.d.get("SELECT s.surum,s.dosya_adi,s.mime,s.veri,b.personel_id,b.tur,b.baslik FROM belge_surumleri s JOIN belgeler b ON b.id=s.belge_id WHERE s.id=?", [sid]);
      if (!r) throw new Error("Sürüm bulunamadı");
      const rec = this.repo.get(r.personel_id);
      this.audit.log("Belge görüntüleme", `${rec ? rec.sicil_no + " " + rec.adi_soyadi : r.personel_id}: ${r.tur} — ${r.baslik} (eski sürüm ${r.surum})`, r.personel_id);
      return { bytes: r.veri, mime: r.mime, name: r.dosya_adi, title: `${r.baslik} (sürüm ${r.surum})` };
    }
    // Belge içeriği hassas sayılır: görüntüleme/indirme 'reveal' yetkisi ister ve günlüğe yazılır
    blob(id) {
      this.access?.require("reveal");
      const r = this.d.get("SELECT personel_id,tur,baslik,dosya_adi,mime,veri FROM belgeler WHERE id=?", [id]);
      if (!r) throw new Error("Belge bulunamadı");
      const rec = this.repo.get(r.personel_id);
      this.audit.log("Belge görüntüleme", `${rec ? rec.sicil_no + " " + rec.adi_soyadi : r.personel_id}: ${r.tur} — ${r.baslik}`, r.personel_id);
      return { bytes: r.veri, mime: r.mime, name: r.dosya_adi, title: r.baslik };
    }
    remove(id) {
      this.access?.require("delete");
      const r = this.d.get("SELECT personel_id,tur,baslik,dosya_adi FROM belgeler WHERE id=?", [id]);
      if (!r) return;
      const rec = this.repo.get(r.personel_id) || {};
      this.d.tx(() => {
        this.d.run("DELETE FROM belge_surumleri WHERE belge_id=?", [id]);
        this.d.run("DELETE FROM belgeler WHERE id=?", [id]);
        this.audit.change({ personel_id: r.personel_id, sicil_no: rec.sicil_no, adi_soyadi: rec.adi_soyadi, islem: "belge", alan: "Belge silindi: " + r.tur, eski: `${r.baslik} (${r.dosya_adi})` });
        this.audit.log("Belge silme", `${rec.sicil_no || ""} ${rec.adi_soyadi || ""}: ${r.tur} — ${r.baslik}`, r.personel_id);
      });
    }
  };

