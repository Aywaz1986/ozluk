  // src/js/components/selfCard.js — Dilim 14a: personel rolünün tek ekranı (yalnızca kendi kartı, salt okunur)
  var SelfCard = class {
    constructor(ctx) {
      this.c = ctx;
      this.root = null;
      this.auto = false;
      const again = () => this.root?.isConnected && this.draw();
      ctx.bus.on("db:changed", again);
      ctx.bus.on("db:replaced", again);
    }
    mount(el) {
      this.root = document.createElement("div");
      this.root.className = "host selfcard";
      el.replaceChildren(this.root);
      this.root.addEventListener("click", (e) => {
        if (e.target.closest("[data-self-open]")) this.open();
      });
      this.draw();
    }
    unmount() {
      this.root = null;
    }
    row() {
      return this.c.database.get("SELECT id, sicil_no, adi_soyadi FROM personeller ORDER BY id LIMIT 1");
    }
    open() {
      const r = this.row();
      if (r) this.c.bus.emit("personel:open", { id: r.id });
    }
    draw() {
      const r = this.row();
      if (!r) {
        this.root.innerHTML = '<div class="sc-box"><h2>Kartınız bulunamadı</h2><p class="muted">Hesabınız bir personel kaydıyla eşleşmedi. Lütfen İK ile iletişime geçin.</p></div>';
        return;
      }
      this.root.innerHTML = `<div class="sc-box"><p class="muted sm">Merhaba</p><h2>${esc(r.adi_soyadi)}</h2><p class="muted">Sicil ${esc(r.sicil_no)}</p>
        <p>Özlük kartınızdaki bilgileri görüntüleyebilirsiniz. Bilgilerinizde bir değişiklik varsa İK ile iletişime geçin.</p>
        <button class="btn btn-primary" type="button" data-self-open>Kartımı aç</button></div>`;
      if (!this.auto) {
        this.auto = true;
        setTimeout(() => this.root?.isConnected && this.open(), 150);
      }
    }
  };
