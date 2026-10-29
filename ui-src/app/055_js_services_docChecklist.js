  // src/js/services/docChecklist.js
  // Ayarlar › "Belge kontrol listesi": belge türleri kullanıcı tarafından tanımlanır; "zorunlu" işaretli türler her aktif personel için beklenir
  var DOC_TYPES_DEFAULT = ["Diploma", "Sertifika", "Sözleşme", "Kimlik / nüfus", "Sağlık raporu"];
  Object.assign(DocumentService.prototype, {
    typeCfg() {
      try {
        const v = JSON.parse(this.d.get("SELECT deger FROM ayarlar WHERE anahtar='belge_ayar'")?.deger);
        if (Array.isArray(v?.turler)) return v.turler.filter((t) => t && String(t.ad || "").trim() && String(t.ad).trim() !== "Diğer").map((t) => ({ ad: String(t.ad).trim(), zorunlu: !!t.zorunlu }));
      } catch {
      }
      return DOC_TYPES_DEFAULT.map((ad) => ({ ad, zorunlu: false }));
    },
    loadTypes() {
      DOC_TYPES.length = 0;
      DOC_TYPES.push(...this.typeCfg().map((t) => t.ad), "Diğer");
    },
    saveTypes(list) {
      this.access?.require("admin");
      const seen = /* @__PURE__ */ new Set(), out = [];
      for (const t of list) {
        const ad = String(t.ad || "").replace(/\s+/g, " ").trim();
        if (!ad) continue;
        if (ad.length > 40) throw new Error("Belge türü adı en çok 40 karakter olabilir");
        const k = trFold(ad);
        if (k === trFold("Diğer")) throw new Error("“Diğer” türü her zaman vardır; ayrıca eklenmez");
        if (seen.has(k)) throw new Error(`“${ad}” türü birden fazla`);
        seen.add(k);
        out.push({ ad, zorunlu: !!t.zorunlu });
      }
      this.d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('belge_ayar',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify({ turler: out })]);
      this.audit.log("Ayarlar", `Belge kontrol listesi güncellendi: ${out.map((t) => t.ad + (t.zorunlu ? " (zorunlu)" : "")).join(", ") || "(boş)"}`);
      this.loadTypes();
      return out;
    },
    // Belge türünü yeniden adlandırır; o türle yüklenmiş mevcut belgeler de yeni ada geçer
    renameType(eski, yeni) {
      this.access?.require("admin");
      const ad = String(yeni || "").replace(/\s+/g, " ").trim(), cfg = this.typeCfg();
      if (!ad) throw new Error("Tür adı boş olamaz");
      if (ad.length > 40) throw new Error("Belge türü adı en çok 40 karakter olabilir");
      if (trFold(ad) === trFold("Diğer")) throw new Error("“Diğer” adı ayrılmıştır");
      if (cfg.some((t) => t.ad !== eski && trFold(t.ad) === trFold(ad))) throw new Error(`“${ad}” türü zaten var`);
      if (!cfg.some((t) => t.ad === eski)) throw new Error("Tür bulunamadı");
      const n = this.d.get("SELECT COUNT(*) c FROM belgeler WHERE tur=?", [eski]).c;
      this.d.tx(() => {
        this.d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('belge_ayar',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify({ turler: cfg.map((t) => t.ad === eski ? { ...t, ad } : t) })]);
        this.d.run("UPDATE belgeler SET tur=? WHERE tur=?", [ad, eski]);
      });
      this.audit.log("Ayarlar", `Belge türü yeniden adlandırıldı: ${eski} → ${ad} (${n} belge)`);
      this.loadTypes();
      return n;
    },
    required() {
      return this.typeCfg().filter((t) => t.zorunlu).map((t) => t.ad);
    },
    missing(pid) {
      const req = this.required();
      if (!req.length) return [];
      const have = new Set(this.d.all("SELECT DISTINCT tur FROM belgeler WHERE personel_id=?", [pid]).map((r) => r.tur));
      return req.filter((t) => !have.has(t));
    },
    // Zorunlu belgeleri ve kimde hangi türün bulunduğunu döndürür (Veri sağlığı taraması için)
    requiredState() {
      const req = this.required(), have = /* @__PURE__ */ new Map();
      if (!req.length) return { req, have };
      for (const r of this.d.all("SELECT DISTINCT personel_id, tur FROM belgeler")) (have.get(r.personel_id) || have.set(r.personel_id, /* @__PURE__ */ new Set()).get(r.personel_id)).add(r.tur);
      return { req, have };
    }
  });
  var DocTypesPanel = class {
    constructor(ctx) {
      this.c = ctx;
    }
    mount(host) {
      this.host = host;
      this.list = this.c.docs.typeCfg();
      host.addEventListener("click", (e) => this.onClick(e));
      host.addEventListener("change", (e) => this.onChange(e));
      this.draw();
    }
    draw() {
      const rows = this.list.map((t, i) => `<div class="setrow"><div><b>${esc(t.ad)}</b></div><div class="flex gap-2 items-center"><label class="opt"><input type="checkbox" data-bz="${i}" ${t.zorunlu ? "checked" : ""}> Zorunlu</label><button class="btn btn-sm" type="button" data-br="${i}">Yeniden adlandır</button><button class="btn btn-sm" type="button" data-bd="${i}">Sil</button></div></div>`).join("");
      this.host.innerHTML = `<section><h4 class="sec ft-baslik">Belge kontrol listesi</h4><p class="muted sm">Belge ekleme listesinde görünen türleri buradan yönetin (“Diğer” her zaman vardır). <b>Zorunlu</b> işaretli türler her aktif personel için beklenir: kartın Belgeler sekmesinde onay listesi görünür, eksik olanlar Veri sağlığı ekranında listelenir. Bir türü silmek, o türle yüklenmiş belgeleri silmez.</p>
      ${rows || '<p class="muted">Henüz tür yok.</p>'}
      <div class="flex gap-2 mt-2"><input id="bzAd" class="inp ft-form" maxlength="40" style="width:240px" placeholder="Yeni belge türü (örn. Adli sicil kaydı)"><button class="btn btn-primary" type="button" data-ba="1">Ekle</button></div></section>`;
    }
    commit(next) {
      try {
        this.list = this.c.docs.saveTypes(next);
      } catch (e) {
        toast(e.message, "err");
      }
      this.draw();
      this.c.bus.emit("db:changed", { lazy: true });
    }
    onClick(e) {
      const b = e.target.closest("[data-bd],[data-ba],[data-br]");
      if (!b) return;
      if (b.dataset.br != null) {
        const eski = this.list[+b.dataset.br]?.ad;
        promptDialog({ title: "Belge türünü yeniden adlandır", label: `“${eski}” için yeni ad (mevcut belgeler de yeni adla görünür)`, value: eski }).then((v) => {
          if (v == null || v === eski) return;
          try {
            const n = this.c.docs.renameType(eski, v);
            this.list = this.c.docs.typeCfg();
            toast(`Tür adı güncellendi${n ? ` (${n} belge)` : ""}`);
          } catch (e2) {
            toast(e2.message, "err");
          }
          this.draw();
          this.c.bus.emit("db:changed", { lazy: true });
        });
        return;
      }
      if (b.dataset.bd != null) this.commit(this.list.filter((_, i) => i !== +b.dataset.bd));
      else {
        const v = this.host.querySelector("#bzAd").value.trim();
        if (!v) return toast("Tür adı yazın", "warn");
        this.commit([...this.list, { ad: v, zorunlu: false }]);
      }
    }
    onChange(e) {
      const t = e.target;
      if (t.dataset.bz == null) return;
      this.commit(this.list.map((x, i) => i === +t.dataset.bz ? { ...x, zorunlu: t.checked } : x));
    }
  };
