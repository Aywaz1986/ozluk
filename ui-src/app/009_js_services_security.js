  // src/js/services/security.js
  var MaskingPolicy = class {
    constructor(audit) {
      this.audit = audit;
      this.enabled = localStorage.getItem("ozluk_mask") !== "0";
      this.rev = /* @__PURE__ */ new Set();
    }
    setEnabled(v) {
      this.access?.require("admin");
      this.enabled = !!v;
      localStorage.setItem("ozluk_mask", v ? "1" : "0");
      this.audit.log("Güvenlik", v ? "Hassas alan maskeleme açıldı" : "Hassas alan maskeleme KAPATILDI");
    }
    isSensitive(k) {
      return !!FIELD_MAP[k]?.s;
    }
    isMasked(id, k) {
      return this.enabled && this.isSensitive(k) && !this.rev.has(id + ":" + k);
    }
    // Tablo hücresi: listede gösterme yok, sadece maske
    cell(k, v) {
      return this.enabled && this.isSensitive(k) ? v ? "••••••" : "" : v;
    }
    reveal(id, k, who) {
      this.access?.require("reveal");
      this.rev.add(id + ":" + k);
      this.audit.log("Erişim", `Hassas alan gösterildi: ${FIELD_MAP[k].l} (${who})`, id);
    }
    revealAll(id, who) {
      this.access?.require("reveal");
      SENSITIVE_KEYS.forEach((k) => this.rev.add(id + ":" + k));
      this.audit.log("Erişim", `Düzenleme için hassas alanlar açıldı (${who})`, id);
    }
    clear(id) {
      for (const x of [...this.rev]) if (x.startsWith(id + ":")) this.rev.delete(x);
    }
  };

