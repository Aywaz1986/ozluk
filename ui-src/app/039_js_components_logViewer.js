  // src/js/components/logViewer.js
  var LogViewer = class {
    constructor(ctx) {
      this.c = ctx;
    }
    open() {
      this.tab = "log";
      this.limit = 200;
      this.f = { tur: "", from: "", to: "", q: "" };
      this.m = openModal({ title: "İşlem günlüğü", width: 1050, content: '<div class="logroot"></div>', footer: `${this.c.access.can("admin") ? '<span class="auditbox ft-form"><b>Denetim raporu:</b> <input type="date" class="inp ft-form" id="arFrom"> – <input type="date" class="inp ft-form" id="arTo"> <button class="btn" data-a="rep" type="button">Excel’e aktar</button></span>' : ""}<button class="btn" data-a="x" type="button">Kapat</button>` });
      const t = todayIso(), af = this.m.el.querySelector("#arFrom"), at = this.m.el.querySelector("#arTo");
      if (af) {
        af.value = addDays(t, -30);
        at.value = t;
      }
      this.root = this.m.body.querySelector(".logroot");
      this.m.el.addEventListener("click", (e) => {
        const a = e.target.closest("[data-a]")?.dataset.a;
        if (a === "x") this.m.close();
        else if (a === "rep") this.report();
        else if (a === "more") {
          this.limit += 200;
          this.render();
        } else if (e.target.dataset.tab) {
          this.tab = e.target.dataset.tab;
          this.limit = 200;
          this.render();
        }
      });
      this.m.el.addEventListener("change", (e) => {
        const k = e.target.dataset.f;
        if (k) {
          this.f[k] = e.target.value;
          this.limit = 200;
          this.render();
        }
      });
      this.render();
    }
    report() {
      const from = this.m.el.querySelector("#arFrom").value, to = this.m.el.querySelector("#arTo").value;
      if (!from || !to || from > to) return toast("Geçerli bir tarih aralığı seçin", "error");
      try {
        const r = saveAuditReport(this.c.audit, { from, to });
        toast(`Rapor hazırlandı: ${r.deg} değişiklik, ${r.log} günlük kaydı`);
      } catch (e) {
        toast(e.message, "error");
      }
    }
    render() {
      const { audit } = this.c;
      const f = this.f;
      let rows, head, line;
      if (this.tab === "log") {
        rows = audit.list({ tur: f.tur, from: f.from, to: f.to, limit: this.limit + 1 });
        head = "<th>Tarih</th><th>Kullanıcı</th><th>Tür</th><th>Açıklama</th>";
        line = (r) => `<td>${esc(r.tarih_saat)}</td><td>${esc(r.kullanici || "")}</td><td>${esc(r.islem_turu)}</td><td>${esc(r.aciklama)}</td>`;
      } else {
        rows = audit.changes({ q: f.q, limit: this.limit + 1 });
        head = "<th>Tarih</th><th>Kullanıcı</th><th>Sicil</th><th>Personel</th><th>İşlem</th><th>Alan</th><th>Eski değer</th><th>Yeni değer</th><th>Sebep</th>";
        line = (r) => `<td>${esc(r.tarih_saat)}</td><td>${esc(r.kullanici || "")}</td><td>${esc(r.sicil_no)}</td><td>${esc(r.adi_soyadi)}</td><td>${esc(r.islem)}</td><td>${esc(r.alan)}</td><td>${esc((r.eski_deger || "").slice(0, 80))}</td><td>${esc((r.yeni_deger || "").slice(0, 80))}</td><td>${esc(r.sebep || "")}</td>`;
      }
      const more = rows.length > this.limit;
      rows = rows.slice(0, this.limit);
      this.root.innerHTML = `<div class="tabs"><button class="tab" role="tab" aria-selected="${this.tab === "log"}" data-tab="log" type="button">İşlemler ve erişim</button><button class="tab" role="tab" aria-selected="${this.tab === "deg"}" data-tab="deg" type="button">Alan değişiklikleri</button></div>
      <div class="flex gap-3 flex-wrap items-end my-2 ft-form">${this.tab === "log" ? `<label class="fl2">Tür <select class="sel ft-form" data-f="tur"><option value="">Tümü</option>${audit.logTypes().map((t) => `<option ${t === f.tur ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
           <label class="fl2">Başlangıç <input type="date" class="inp ft-form" data-f="from" value="${f.from}"></label><label class="fl2">Bitiş <input type="date" class="inp ft-form" data-f="to" value="${f.to}"></label>` : `<label class="fl2">Ara <input type="search" class="inp ft-form" data-f="q" value="${esc(f.q)}" placeholder="sicil, ad veya alan"></label>`}</div>
      <div class="prevbox tall"><table class="grid-t mini"><thead><tr>${head}</tr></thead><tbody>${rows.map((r) => `<tr>${line(r)}</tr>`).join("") || '<tr><td colspan="8" class="muted">Kayıt yok</td></tr>'}</tbody></table></div>
      ${more ? '<div class="mt-2"><button class="btn btn-sm" data-a="more" type="button">Daha fazla yükle</button></div>' : ""}`;
    }
  };

