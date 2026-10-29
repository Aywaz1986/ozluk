  // Kullanıcı kopyası: yönetici ekranından üretilen, ayar/yedek yetkisi olmayan düzenleyici sürümü
  var USER_COPY = !!window.OZLUK_USER;
  var COPY = USER_COPY && window.OZLUK_COPY && window.OZLUK_COPY.id ? window.OZLUK_COPY : null;
  var APP_BUILD = "2026.10.15.01";
  // Kullanıcı kopyası üretebilmek için sayfa kaynağı (bu betik çalışırken belge tam olarak ayrıştırılmıştır, henüz değiştirilmemiştir)
  window.__SRC0 = USER_COPY ? "" : "<!DOCTYPE html>\n" + document.documentElement.outerHTML;
  // src/js/core/eventBus.js
  var EventBus = class {
    constructor() {
      this.m = /* @__PURE__ */ new Map();
    }
    on(e, f) {
      (this.m.get(e) || this.m.set(e, /* @__PURE__ */ new Set()).get(e)).add(f);
      return () => this.off(e, f);
    }
    off(e, f) {
      this.m.get(e)?.delete(f);
    }
    emit(e, p) {
      for (const f of [...this.m.get(e) || []]) {
        try {
          f(p);
        } catch (err) {
          console.error("[bus]", e, err);
        }
      }
    }
  };

