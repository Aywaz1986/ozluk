  // src/js/services/tabCfg.js
  // Özlük kartı sekmeleri: sıra, görünen ad, pasife alma (Ayarlar › Özel alanlar › Kart sekmeleri). Ortak ayar: ayarlar.kart_sekmeleri
  // = [{id, ad, aktif}] (sıra dizideki sıradır). BASE_TABS / PLACE_TABS / TABS / VIS_TABS dizileri yerinde güncellenir.
  var TAB_AD0 = { 1: "Temel ve iletişim", 2: "Kişisel ve sağlık", 3: "Savunma sanayii, güvenlik, seyahat", 4: "Eğitim ve şirket deneyimi", 5: "Bilişim ve finans varlıkları", 7: "Ek bilgiler", 8: "Ayrılış bilgileri" };
  var TAB_KILIT = [1, 8];
  var TabCfg = {
    // Kayıtlı yapılandırma; eksik sekmeler özgün sırayla sona eklenir
    read(db) {
      let r = [];
      try {
        r = JSON.parse(db.get("SELECT deger FROM ayarlar WHERE anahtar='kart_sekmeleri'")?.deger || "[]");
      } catch {
        r = [];
      }
      const out = [], seen = /* @__PURE__ */ new Set();
      for (const x of Array.isArray(r) ? r : []) {
        const id = +x.id;
        if (!TAB_AD0[id] || seen.has(id)) continue;
        seen.add(id);
        out.push({ id, ad: String(x.ad || "").trim().slice(0, 50) || TAB_AD0[id], aktif: TAB_KILIT.includes(id) ? true : x.aktif !== false });
      }
      for (const id of Object.keys(TAB_AD0).map(Number)) if (!seen.has(id)) out.push({ id, ad: TAB_AD0[id], aktif: true });
      return out;
    },
    // 1-5 yapılandırılmış sırada, ardından Ek bilgiler; Ayrılış bilgileri hep sonda
    apply(db) {
      const cfg = this.read(db), by = new Map(cfg.map((x) => [x.id, x]));
      const all = [...BASE_TABS, EK_TAB, AYR_TAB];
      for (const t of all) {
        const c = by.get(t.id);
        t.l = c.ad;
        t.off = !c.aktif;
      }
      const sira = cfg.filter((x) => x.id <= 5).map((x) => x.id);
      BASE_TABS.sort((a, b) => sira.indexOf(a.id) - sira.indexOf(b.id));
      PLACE_TABS.splice(0, PLACE_TABS.length, ...BASE_TABS, EK_TAB);
      // Ek bilgiler sekmesi yalnızca ona atanmış alan varsa listelenir (applyCustomFields ile aynı kural; önceden burada her seferinde siliniyordu)
      const ekVar = FIELDS.some((f) => f.tab === EK_TAB.id);
      TABS.splice(0, TABS.length, ...BASE_TABS, ...(ekVar ? [EK_TAB] : []), AYR_TAB);
      for (const v of VIS_TABS) if (by.has(v[0])) v[1] = by.get(v[0]).ad;
    },
    save(ctx, cfg) {
      ctx.access.require("admin");
      ctx.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('kart_sekmeleri',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(cfg.map((x) => ({ id: x.id, ad: x.ad === TAB_AD0[x.id] ? "" : x.ad, aktif: x.aktif })))]);
      this.apply(ctx.database);
      ctx.audit.log("Ayarlar", "Kart sekmeleri güncellendi (sıra / ad / durum)");
      ctx.bus.emit("db:changed", { lazy: true });
    },
    // d: -1 yukarı, +1 aşağı (yalnızca 1-5 kendi aralarında)
    move(ctx, id, d) {
      const cfg = this.read(ctx.database), ids = cfg.filter((x) => x.id <= 5), i = ids.findIndex((x) => x.id === id), j = i + d;
      if (i < 0 || j < 0 || j >= ids.length) return;
      const a = cfg.indexOf(ids[i]), b = cfg.indexOf(ids[j]);
      [cfg[a], cfg[b]] = [cfg[b], cfg[a]];
      this.save(ctx, cfg);
    },
    rename(ctx, id, ad) {
      const v = String(ad || "").trim();
      if (!v) throw new Error("Sekme adı boş olamaz");
      if (v.length > 50) throw new Error("Sekme adı en çok 50 karakter olabilir");
      const cfg = this.read(ctx.database);
      if (cfg.some((x) => x.id !== id && x.ad.toLowerCase() === v.toLowerCase())) throw new Error("Bu adda başka bir sekme var");
      cfg.find((x) => x.id === id).ad = v;
      this.save(ctx, cfg);
    },
    setActive(ctx, id, on) {
      if (TAB_KILIT.includes(id)) throw new Error("Bu sekme pasife alınamaz");
      const cfg = this.read(ctx.database);
      cfg.find((x) => x.id === id).aktif = !!on;
      this.save(ctx, cfg);
    },
    reset(ctx) {
      this.save(ctx, Object.keys(TAB_AD0).map((k) => ({ id: +k, ad: TAB_AD0[k], aktif: true })));
    }
  };
