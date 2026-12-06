  // src/js/components/savedFilters.js
  var KEY = "kayitli_filtreler";
  var SavedFilters = class {
    constructor(ctx, { onApply = null, onChange = null } = {}) {
      this.c = ctx;
      this.onApply = onApply;
      this.onChange = onChange;
    }
    list() {
      try {
        const v = JSON.parse(this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar=?", [KEY])?.deger);
        return Array.isArray(v) ? v.filter((x) => x && x.ad && x.f) : [];
      } catch {
        return [];
      }
    }
    write(list) {
      this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES (?,?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [KEY, JSON.stringify(list)]);
      this.onChange?.();
    }
    current() {
      const { store } = this.c;
      const f = JSON.parse(JSON.stringify(store.get("filters")));
      delete f.page;
      return { f, q: store.get("query") || "" };
    }
    isEmpty({ f, q }) {
      return !q && Object.keys(f).every((k) => k === "durum" ? (f.durum || "aktif") === "aktif" : f[k] == null || f[k] === "" || k === "adv" && !f.adv.some(advActive));
    }
    describe({ f, q }) {
      const { org } = this.c, p = [];
      if (f.durum && f.durum !== "aktif") p.push(f.durum === "hepsi" ? "Ayrılanlar dahil" : f.durum === "ayrilan" ? "Ayrılan" : this.c.sgroups.label(f.durum) || f.durum);
      if (f.org != null) p.push("Bölüm: " + (f.org === "none" ? "şemaya bağlı olmayanlar" : org.get(f.org) ? org.pathText(f.org) : "(silinmiş birim)"));
      if (f.bolum) p.push("Bölüm: " + f.bolum);
      if (f.unvan) p.push("Unvan: " + f.unvan);
      for (const [k, h] of Object.entries(f.hf || {})) p.push(`${FIELD_MAP[k]?.l || k}: ${(h.list || []).length + (h.bos ? 1 : 0)} değer`);
      if (f.masrafYeri) p.push("Masraf yeri: " + f.masrafYeri);
      if (f.klerans) p.push("Klerans sahibi");
      if (f.kayit) p.push(f.kayit === "bekliyor" ? "Bilgi bekleniyor" : "Kayıt tamamlanmış");
      if (f.vize) p.push("Aktif vize");
      if (f.msb) p.push("MSB: " + f.msb);
      if (f.kalite) p.push("Veri kalitesi: " + f.kalite);
      if (f.tk && FIELD_MAP[f.tk]) p.push(`${FIELD_MAP[f.tk].l}: ${f.tkm === "dolan" ? "süresi dolmuş" : (TAKIP[f.tk] || "") + " gün içinde dolacak"}`);
      if (f.ek && FIELD_MAP[f.ek]) p.push(`${FIELD_MAP[f.ek].l}: ${f.ekv}`);
      (f.adv || []).filter(advActive).forEach((c) => p.push(opLabel(c)));
      if (q) p.push(`Arama: “${q}”`);
      return p.join(" · ") || "Tüm kayıtlar";
    }
    async saveCurrent() {
      const { access } = this.c;
      if (!access.can("edit")) return toast("Bu işlem için yetkiniz yok", "error");
      const cur = this.current();
      if (this.isEmpty(cur)) return toast("Önce bir filtre uygulayın", "error");
      const ad = await promptDialog({ title: "Filtreyi kaydet", label: "Filtre adı", okLabel: "Kaydet", validate: (v) => v.length > 60 ? "En çok 60 karakter" : "" });
      if (!ad) return;
      const list = this.list(), i = list.findIndex((x) => x.ad.toLocaleLowerCase("tr") === ad.toLocaleLowerCase("tr"));
      if (i >= 0) {
        const ok = await confirmDialog({ title: "Aynı adlı filtre var", message: `“${esc(list[i].ad)}” adlı filtrenin üzerine yazılsın mı?`, buttons: [{ id: "n", label: "Vazgeç" }, { id: "y", label: "Üzerine yaz", kind: "primary" }] });
        if (ok !== "y") return;
        list[i] = { ad, ...cur };
      } else list.push({ ad, ...cur });
      this.write(list);
      this.c.audit.log("Filtre", `Kayıtlı filtre: ${ad}`);
      toast("Filtre kaydedildi");
      this.m?.el.isConnected && this.render();
    }
    apply(item) {
      const { store, org } = this.c, f = { durum: "aktif", ...item.f };
      if (f.org != null && f.org !== "none" && !org.get(f.org)) delete f.org;
      for (const k of ["ek", "tk"]) if (f[k] && !FIELD_MAP[f[k]]) {
        delete f[k];
        delete f[k + "v"];
        delete f[k + "m"];
      }
      f.adv = (f.adv || []).filter((c) => FIELD_MAP[c.k]);
      if (!f.adv.length) delete f.adv;
      store.set({ view: "liste", filters: f, query: item.q || "", page: 1 });
      this.onApply?.();
    }
    open() {
      this.m = openModal({ title: "Kayıtlı filtreler", width: 760, content: '<div class="svroot"></div>', footer: '<button class="btn" data-a="x" type="button">Kapat</button>' });
      this.root = this.m.body.querySelector(".svroot");
      this.m.el.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-a]");
        if (!b) return;
        const a = b.dataset.a, i = +b.dataset.i, item = this.list()[i];
        if (a === "x") this.m.close();
        else if (a === "save") this.saveCurrent();
        else if (a === "use" && item) {
          this.m.close();
          this.apply(item);
        } else if (a === "del" && item) {
          const ok = await confirmDialog({ title: "Filtreyi sil", message: `“${esc(item.ad)}” silinsin mi?`, buttons: [{ id: "n", label: "Vazgeç" }, { id: "y", label: "Sil", kind: "danger" }] });
          if (ok === "y") {
            const l = this.list();
            l.splice(i, 1);
            this.write(l);
            this.render();
          }
        }
      });
      this.render();
    }
    render() {
      const list = this.list(), cur = this.current(), can = this.c.access.can("edit");
      this.root.innerHTML = `${can ? `<div class="svcur"><div><b>Geçerli filtre:</b> <span class="muted">${esc(this.describe(cur))}</span></div><button class="btn btn-primary" data-a="save" type="button" ${this.isEmpty(cur) ? "disabled" : ""}>Bu filtreyi kaydet…</button></div>` : ""}
      ${list.length ? `<ul class="svlist">${list.map((x, i) => `<li class="svitem"><div class="svname"><b>${esc(x.ad)}</b><div class="muted sm">${esc(this.describe(x))}</div></div><button class="btn btn-sm btn-primary" data-a="use" data-i="${i}" type="button">Uygula</button>${can ? `<button class="btn btn-sm" data-a="del" data-i="${i}" type="button" aria-label="Sil">Sil</button>` : ""}</li>`).join("")}</ul>` : '<p class="muted">Henüz kayıtlı filtre yok. Listede bir filtre uygulayıp “Bu filtreyi kaydet” ile ekleyin.</p>'}`;
    }
  };

