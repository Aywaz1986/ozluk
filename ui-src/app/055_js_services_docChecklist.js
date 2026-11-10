  // src/js/services/docChecklist.js
  // Ayarlar › "Belge kontrol listesi": belge türleri kullanıcı tarafından tanımlanır; "zorunlu" işaretli türler her aktif personel için beklenir
  var DOC_TYPES_DEFAULT = ["Diploma", "Sertifika", "Sözleşme", "Kimlik / nüfus", "Sağlık raporu"];
  Object.assign(DocumentService.prototype, {
    typeCfg() {
      try {
        const v = JSON.parse(this.d.get("SELECT deger FROM ayarlar WHERE anahtar='belge_ayar'")?.deger);
        if (Array.isArray(v?.turler)) return v.turler.filter((t) => t && String(t.ad || "").trim() && String(t.ad).trim() !== "Diğer").map((t, i) => ({ no: Number.isInteger(+t.no) && +t.no > 0 ? +t.no : i + 1, ad: String(t.ad).trim(), aciklama: String(t.aciklama || "").slice(0, 120), zorunlu: !!t.zorunlu, sureli: !!t.sureli, aktif: t.aktif !== false }));
      } catch {
      }
      return DOC_TYPES_DEFAULT.map((ad, i) => ({ no: i + 1, ad, aciklama: "", zorunlu: false, sureli: false, aktif: true }));
    },
    loadTypes() {
      DOC_TYPES.length = 0;
      DOC_TYPES.push(...this.typeCfg().filter((t) => t.aktif).map((t) => t.ad), "Diğer");
    },
    saveTypes(list) {
      this.access?.require("admin");
      const seen = /* @__PURE__ */ new Set(), out = [];
      const nos = /* @__PURE__ */ new Set();
      for (const [i, t] of list.entries()) {
        const no = Number.isInteger(+t.no) && +t.no > 0 ? +t.no : i + 1;
        if (no > 99) throw new Error("Belge numarası 1-99 arasında olmalı");
        if (nos.has(no)) throw new Error(`${no} numarası birden fazla türde kullanılıyor`);
        nos.add(no);
        const ad = String(t.ad || "").replace(/\s+/g, " ").trim();
        if (!ad) continue;
        if (ad.length > 40) throw new Error("Belge türü adı en çok 40 karakter olabilir");
        const k = trFold(ad);
        if (k === trFold("Diğer")) throw new Error("“Diğer” türü her zaman vardır; ayrıca eklenmez");
        if (seen.has(k)) throw new Error(`“${ad}” türü birden fazla`);
        seen.add(k);
        out.push({ no, ad, aciklama: String(t.aciklama || "").replace(/\s+/g, " ").trim().slice(0, 120), zorunlu: !!t.zorunlu, sureli: !!t.sureli, aktif: t.aktif !== false });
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
      return this.typeCfg().filter((t) => t.zorunlu && t.aktif).map((t) => t.ad);
    },
    // Standart dosya adı: "NN - Ad Soyad - Tür.uzantı" (NN = belge türü numarası; “Diğer” için 00)
    typeNo(tur) {
      const t = this.typeCfg().find((x) => x.ad === tur);
      return String(t ? t.no : 0).padStart(2, "0");
    },
    stdName(rec, tur, orijinal, pid = null, selfId = null) {
      const safe = (s) => String(s || "").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
      const ext = (String(orijinal || "").match(/\.[A-Za-z0-9]{1,5}$/) || [""])[0].toLowerCase();
      const base = `${this.typeNo(tur)} - ${safe(rec?.adi_soyadi) || "Kisi"} - ${safe(tur)}`;
      let ad = base + ext, k = 2;
      const kul = pid == null ? [] : this.d.all("SELECT id,dosya_adi FROM belgeler WHERE personel_id=?", [pid]).filter((r) => r.id !== selfId).map((r) => String(r.dosya_adi).toLowerCase());
      while (kul.includes(ad.toLowerCase())) ad = `${base} (${k++})${ext}`;
      return ad.slice(0, 200);
    },
    // Toplu yükleme: dosya adı başındaki 1-2 haneli sayı tür numarasıdır
    typeByNo(n) {
      return this.typeCfg().find((t) => t.aktif && t.no === n)?.ad || "";
    },
    // Süreli (geçerlilik tarihi tutulan) aktif türler
    sureliTurler() {
      return new Set(this.typeCfg().filter((t) => t.sureli).map((t) => t.ad));
    },
    // Kapsam: Ayarlar › Görünürlük › Belgeler kuralı (durum grubu / birim). Kapsam dışı kişide zorunlu/eksik gösterilmez
    kapsamda(rec) {
      try {
        return this.vis ? this.vis.tabApplies(9, rec) : true;
      } catch {
        return true;
      }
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
      const n = this.list.length, rows = this.list.map((t, i) => `<div class="setrow" style="${t.aktif ? "" : "opacity:.55"}"><div style="flex:1"><input class="inp ft-form" type="number" min="1" max="99" data-bn="${i}" value="${t.no}" style="width:64px" title="Belge numarası (dosya adı ve toplu yükleme eşleştirmesi)"> <b>${esc(t.ad)}</b>${t.aktif ? "" : ' <span class="tag">pasif</span>'}<div><input class="inp ft-form" data-bx="${i}" maxlength="120" style="width:100%;max-width:420px" placeholder="Açıklama (isteğe bağlı)" value="${esc(t.aciklama || "")}"></div></div><div class="flex gap-2 items-center" style="flex-wrap:wrap"><button class="btn btn-sm" type="button" data-bu="${i}" ${i === 0 ? "disabled" : ""} title="Yukarı">↑</button><button class="btn btn-sm" type="button" data-bw="${i}" ${i === n - 1 ? "disabled" : ""} title="Aşağı">↓</button><label class="opt"><input type="checkbox" data-bz="${i}" ${t.zorunlu ? "checked" : ""}> Zorunlu</label><label class="opt"><input type="checkbox" data-bs="${i}" ${t.sureli ? "checked" : ""}> Süreli</label><label class="opt"><input type="checkbox" data-bk="${i}" ${t.aktif ? "checked" : ""}> Aktif</label><button class="btn btn-sm" type="button" data-br="${i}">Yeniden adlandır</button><button class="btn btn-sm" type="button" data-bd="${i}">Sil</button></div></div>`).join("");
      this.host.innerHTML = `<section><h4 class="sec ft-baslik">Belge kontrol listesi</h4><p class="muted sm">Belge ekleme listesinde görünen türleri buradan yönetin (“Diğer” her zaman vardır). Sıra ↑↓ ile değişir. <b>Zorunlu</b> işaretli türler kapsamdaki (Ayarlar › Görünürlük › Belgeler) personel için beklenir; <b>Süreli</b> türlerde belgeye geçerlilik tarihi girilir; <b>Pasif</b> tür yeni belge eklerken görünmez ama eski belgeler durur. Kontrol: kartın Belgeler sekmesinde onay listesi görünür, eksik olanlar Veri sağlığı ekranında listelenir. Bir türü silmek, o türle yüklenmiş belgeleri silmez.</p><p><button class="btn btn-primary" type="button" data-bb="toplu">Toplu belge yükleme / indirme…</button></p>
      ${rows || '<p class="muted">Henüz tür yok.</p>'}
      <div class="flex gap-2 mt-2"><input id="bzAd" class="inp ft-form" maxlength="40" style="width:240px" placeholder="Yeni belge türü (örn. Adli sicil kaydı)"><button class="btn btn-primary" type="button" data-ba="1">Ekle</button></div>
      <div class="mt-3"><h4 class="sec ft-baslik">Mevcut belge adları</h4><p class="muted sm">Daha önce yüklenen belgelerin dosya adlarını “NN - Ad Soyad - Tür” biçimine çevirir. Yalnızca ad değişir; içerik ve sürümler aynı kalır. Önce değişecekler listelenir, onaylamadan yazılmaz.</p><button class="btn" type="button" data-bstd="1">Mevcut belge adlarını standart ada çevir…</button></div></section>`;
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
      if (e.target.closest("[data-bb]")) return this.c.bus.emit("ui:belgeler", { tab: "up" });
      if (e.target.closest("[data-bstd]")) return void this.standartlastir().catch((er) => toast(er.message || String(er), "err"));
      const b = e.target.closest("[data-bd],[data-ba],[data-br],[data-bu],[data-bw]");
      if (!b) return;
      if (b.dataset.bu != null || b.dataset.bw != null) {
        const i = +(b.dataset.bu ?? b.dataset.bw), j = b.dataset.bu != null ? i - 1 : i + 1, l = [...this.list];
        if (j < 0 || j >= l.length) return;
        [l[i], l[j]] = [l[j], l[i]];
        return this.commit(l);
      }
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
        this.commit([...this.list, { no: Math.max(0, ...this.list.map((x) => x.no)) + 1, ad: v, aciklama: "", zorunlu: false, sureli: false, aktif: true }]);
      }
    }
    // Mevcut belgelerin adı standart ada çevrilir (kişi içinde çakışma olursa " (2)" eklenir)
    async standartlastir() {
      this.c.access.require("edit");
      const d = this.c.database, plan = [], used = /* @__PURE__ */ new Map();
      for (const r of d.all("SELECT id,personel_id,tur,dosya_adi FROM belgeler ORDER BY personel_id,id")) {
        const rec = this.c.repo.get(r.personel_id);
        if (!rec) continue;
        const tam = this.c.docs.stdName(rec, r.tur, r.dosya_adi, null), nokta = tam.search(/\.[A-Za-z0-9]{1,5}$/), stem = nokta < 0 ? tam : tam.slice(0, nokta), ext = nokta < 0 ? "" : tam.slice(nokta);
        const set = used.get(r.personel_id) || used.set(r.personel_id, /* @__PURE__ */ new Set()).get(r.personel_id);
        let ad = tam, k = 2;
        while (set.has(ad.toLowerCase())) ad = `${stem} (${k++})${ext}`;
        set.add(ad.toLowerCase());
        if (ad !== r.dosya_adi) plan.push({ id: r.id, eski: r.dosya_adi, ad });
      }
      if (!plan.length) return toast("Tüm belge adları zaten standart", "ok");
      const ornek = plan.slice(0, 8).map((x) => `<li class="sm"><span class="muted">${esc(x.eski || "")}</span> → <b>${esc(x.ad)}</b></li>`).join("");
      const r = await confirmDialog({
        title: "Belge adları standartlaştırılsın mı?",
        message: `<p><b>${plan.length}</b> belgenin dosya adı değişecek (örnekler):</p><ul>${ornek}</ul>${plan.length > 8 ? `<p class="muted sm">… ve ${plan.length - 8} belge daha.</p>` : ""}<p class="muted sm">İçerik değişmez; her değişiklik kişinin değişiklik geçmişine yazılır.</p>`,
        buttons: [{ id: "x", label: "Vazgeç" }, { id: "ok", label: "Adları değiştir", kind: "primary" }]
      });
      if (r !== "ok") return;
      let n = 0;
      for (let i = 0; i < plan.length; i += 500) {
        const part = plan.slice(i, i + 500);
        if (this.c.server) await this.c.server.b.call("belgeAdlandir", { ops: part.map((x) => ({ id: x.id, ad: x.ad })) });
        d.tx(() => {
          for (const x of part) d.run("UPDATE belgeler SET dosya_adi=? WHERE id=?", [x.ad, x.id]);
        });
        n += part.length;
      }
      this.c.audit.log("Belge", `${n} belgenin dosya adı standartlaştırıldı`);
      this.c.bus.emit("db:changed", { lazy: true });
      toast(`${n} belgenin adı güncellendi`, "ok");
    }
    onChange(e) {
      const t = e.target, k = ["bz", "bs", "bk", "bx", "bn"].find((x) => t.dataset[x] != null);
      if (!k) return;
      const f = { bz: "zorunlu", bs: "sureli", bk: "aktif", bx: "aciklama", bn: "no" }[k], v = k === "bx" ? t.value : k === "bn" ? +t.value : t.checked;
      this.commit(this.list.map((x, i) => i === +t.dataset[k] ? { ...x, [f]: v } : x));
    }
  };
