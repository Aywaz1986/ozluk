  // src/js/services/prefSync.js
  // Tarayıcıya özel tercihleri (yazı tipi, logo, filigran, albüm yazı tipi, sütunlar, sayfa boyutu, maskeleme) veritabanına da yazar.
  // Veritabanı açılınca (veya değiştirilince) veritabanındaki değerler esas alınır; veritabanında hiç tercih yoksa mevcut yerel değerler oraya aktarılır.
  var PREF_KEYS = ["ozluk_font_settings_v1", "ozluk_logo_v1", "ozluk_logo_wm_v1", "ozluk_album_fonts_v1", "ozluk_cols_v1", "ozluk_pagesize", "ozluk_mask", "ozluk_tema", "ozluk_cam"];
  var PREF_SET = Storage.prototype.setItem;
  var PREF_REM = Storage.prototype.removeItem;
  var PrefSync = class {
    constructor(ctx) {
      this.c = ctx;
      this.t = null;
      this.busy = false;
      const me = this;
      Storage.prototype.setItem = function(k, v) {
        PREF_SET.call(this, k, v);
        if (this === globalThis.localStorage && PREF_KEYS.includes(k)) me.queue();
      };
      Storage.prototype.removeItem = function(k) {
        PREF_REM.call(this, k);
        if (this === globalThis.localStorage && PREF_KEYS.includes(k)) me.queue();
      };
    }
    queue() {
      if (this.busy) return;
      clearTimeout(this.t);
      this.t = setTimeout(() => this.save(), 400);
    }
    save() {
      if (USER_COPY) return;
      try {
        const o = {};
        for (const k of PREF_KEYS) {
          const v = localStorage.getItem(k);
          if (v != null) o[k] = v;
        }
        const j = JSON.stringify(o), d = this.c.database;
        if (d.get("SELECT deger FROM ayarlar WHERE anahtar='tercihler'")?.deger === j) return;
        d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('tercihler',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [j]);
      } catch {
      }
    }
    load() {
      let raw = null;
      try {
        raw = this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar='tercihler'")?.deger;
      } catch {
        return;
      }
      if (!raw || raw === "{}") return this.save();
      let o;
      try {
        o = JSON.parse(raw) || {};
      } catch {
        return;
      }
      this.busy = true;
      try {
        for (const k of PREF_KEYS) {
          if (typeof o[k] === "string") PREF_SET.call(localStorage, k, o[k]);
          else PREF_REM.call(localStorage, k);
        }
      } finally {
        this.busy = false;
      }
      this.c.bus.emit("prefs:loaded");
    }
    cols() {
      try {
        const c = JSON.parse(localStorage.getItem("ozluk_cols_v1")), ok = COLUMNS.map((x) => x.k);
        if (Array.isArray(c) && c.length && c.every((k) => ok.includes(k) || /^org_/.test(k) || /^ek_\d+$/.test(k))) return c;
      } catch {
      }
      return DEFAULT_COLS;
    }
    pageSize() {
      return +localStorage.getItem("ozluk_pagesize") || 50;
    }
  };
