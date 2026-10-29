  // src/js/services/audit.js
  var AuditLog = class {
    constructor(database) {
      this.d = database;
      this.whoFn = null;
    }
    who() {
      try {
        return this.whoFn ? this.whoFn() : null;
      } catch {
        return null;
      }
    }
    // Erişim ve bilgi amaçlı kayıtlar 'lazy' olur: diske yazma birkaç saniye ertelenir
    log(tur, aciklama, ilgiliId = null) {
      try {
        this.d.run("INSERT INTO islem_log (tarih_saat,islem_turu,aciklama,ilgili_kayit_id,kullanici) VALUES (?,?,?,?,?)", [nowStamp(), tur, aciklama, ilgiliId, this.who()], { lazy: true });
      } catch (e) {
        console.error("[audit.log]", e);
      }
    }
    change({ personel_id, sicil_no, adi_soyadi, islem, alan, eski = null, yeni = null, sebep = null }) {
      this.d.run(
        "INSERT INTO personel_degisiklik (tarih_saat,personel_id,sicil_no,adi_soyadi,islem,alan,eski_deger,yeni_deger,sebep,kullanici) VALUES (?,?,?,?,?,?,?,?,?,?)",
        [nowStamp(), personel_id, sicil_no, adi_soyadi, islem, alan, eski, yeni, sebep, this.who()]
      );
    }
    logTypes() {
      return this.d.all("SELECT DISTINCT islem_turu t FROM islem_log ORDER BY t").map((r) => r.t);
    }
    list({ tur = "", from = "", to = "", limit = 200, offset = 0 } = {}) {
      const w = [], p = [];
      if (tur) {
        w.push("islem_turu=?");
        p.push(tur);
      }
      if (from) {
        w.push("tarih_saat>=?");
        p.push(from + " 00:00:00");
      }
      if (to) {
        w.push("tarih_saat<=?");
        p.push(to + " 23:59:59");
      }
      return this.d.all(`SELECT * FROM islem_log ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY id DESC LIMIT ? OFFSET ?`, [...p, limit, offset]);
    }
    changes({ q = "", personId = null, limit = 200, offset = 0 } = {}) {
      const w = [], p = [];
      if (personId != null) {
        w.push("personel_id=?");
        p.push(personId);
      }
      for (const t of trFold(q).split(/\s+/).filter(Boolean)) {
        w.push("(TRFOLD(sicil_no||' '||adi_soyadi||' '||alan) LIKE ?)");
        p.push("%" + t + "%");
      }
      return this.d.all(`SELECT * FROM personel_degisiklik ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY id DESC LIMIT ? OFFSET ?`, [...p, limit, offset]);
    }
    // Denetim raporu için tarih aralığı (sınırsız; en eskiden yeniye)
    range({ from, to }) {
      const a = from + " 00:00:00", b = to + " 23:59:59";
      return {
        deg: this.d.all("SELECT * FROM personel_degisiklik WHERE tarih_saat>=? AND tarih_saat<=? ORDER BY tarih_saat, id", [a, b]),
        log: this.d.all("SELECT * FROM islem_log WHERE tarih_saat>=? AND tarih_saat<=? ORDER BY tarih_saat, id", [a, b])
      };
    }
  };

