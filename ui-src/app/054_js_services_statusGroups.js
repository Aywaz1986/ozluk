  // src/js/services/statusGroups.js
  // Ayarlar › "Durum grupları": kullanıcının tanımladığı özel DURUM değerleri (örn. "HASC"). Liste filtresindeki Durum açılır listesinde görünür.
  var SG_RESERVED = /* @__PURE__ */ new Set(["tumu", "tümü", "aktif", "ayrilan", "ayrılan", "hepsi"]);
  var StatusGroups = class {
    constructor(ctx) {
      this.c = ctx;
    }
    list() {
      try {
        const v = JSON.parse(this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar='durum_gruplari'")?.deger);
        return Array.isArray(v) ? v.filter((g) => g && g.id && g.ad).map((g) => ({ id: String(g.id), ad: String(g.ad), aktif: g.aktif !== false, kart: g.kart !== false, units: (g.units || []).map(Number).filter(Number.isFinite), persons: (g.persons || []).map(Number).filter(Number.isFinite) })) : [];
      } catch {
        return [];
      }
    }
    get(id) {
      return this.list().find((g) => g.id === id) || null;
    }
    save(list) {
      this.c.access.require("admin");
      const seen = /* @__PURE__ */ new Set(), out = [];
      for (const g of list) {
        const ad = String(g.ad || "").replace(/\s+/g, " ").trim();
        if (!ad) throw new Error("Grup adı boş olamaz");
        if (ad.length > 40) throw new Error("Grup adı en çok 40 karakter olabilir");
        const k = trFold(ad);
        if (SG_RESERVED.has(k)) throw new Error(`“${ad}” adı hazır durum seçeneklerinden biri; başka bir ad seçin`);
        if (seen.has(k)) throw new Error(`“${ad}” adında birden fazla grup var`);
        seen.add(k);
        out.push({ id: g.id, ad, aktif: g.aktif !== false, kart: g.kart !== false, units: [...new Set((g.units || []).map(Number))], persons: [...new Set((g.persons || []).map(Number))] });
      }
      this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('durum_gruplari',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(out)]);
      this.c.audit.log("Ayarlar", `Durum grupları güncellendi: ${out.map((g) => g.ad).join(", ") || "(yok)"}`);
      this.c.cfields?.pruneScope(out.map((g) => g.id));
      this.c.bus.emit("sgroups:changed");
      return out;
    }
    // Grubun SQL koşulu: yalnızca seçilen birimler (alt dalları DAHİL DEĞİL) veya seçilen personeller
    clause(id) {
      const g = this.get(id);
      if (!g) return ["0", []];
      const org = this.c.org, ids = /* @__PURE__ */ new Set();
      for (const u of g.units) if (org.get(u)) ids.add(u);
      const parts = [], p = [];
      if (ids.size) {
        parts.push(`org_id IN (${[...ids].map(() => "?").join(",")})`);
        p.push(...ids);
      }
      if (g.persons.length) {
        parts.push(`id IN (${g.persons.map(() => "?").join(",")})`);
        p.push(...g.persons);
      }
      if (!parts.length) return ["0", []];
      return [`((${parts.join(" OR ")})${g.aktif ? " AND NOT " + AYRILDI : ""})`, p];
    }
    count(id) {
      const [s, p] = this.clause(id);
      return this.c.database.get(`SELECT COUNT(*) c FROM personeller WHERE ${s}`, p).c;
    }
    // ---- Alan görünürlüğü (Ayarlar › Alan adı ve yeri › Görünürlük): alan hangi durumlarda görünür?
    scopeOf(k) {
      return Array.isArray(FIELD_SCOPE[k]) ? FIELD_SCOPE[k] : [];
    }
    // Kişi (org_id, id, ayrilis_tarihi) alanın kapsamında mı? Kapsam tanımsızsa her zaman evet.
    applies(k, rec) {
      if (this.c.vis && !this.c.vis.fieldOrgOk(k, rec)) return false;
      return this.matchTokens(this.scopeOf(k), rec);
    }
    // Durum belirteçleri (aktif / ayrilan / grp:<id>) kişiye uyuyor mu? Boş liste = herkes.
    matchTokens(sc, rec) {
      if (!sc || !sc.length) return true;
      const left = !!String(rec?.ayrilis_tarihi ?? "").trim();
      for (const s of sc) {
        if (s === "aktif" && !left) return true;
        if (s === "ayrilan" && left) return true;
        if (s.startsWith("grp:")) {
          const g = this.get(s.slice(4));
          if (!g || g.aktif && left) continue;
          if (rec?.org_id != null && g.units.includes(+rec.org_id) || rec?.id != null && g.persons.includes(+rec.id)) return true;
        }
      }
      return false;
    }
    tokensLabel(sc) {
      return sc.map((s) => s === "aktif" ? "Aktif" : s === "ayrilan" ? "Ayrılan" : this.get(s.slice(4))?.ad || "(silinmiş grup)").join(", ");
    }
    // Alan gösterilsin mi: kapsamdaysa veya (veri kaybolmasın diye) dolu ise
    shows(k, rec) {
      if (this.applies(k, rec)) return true;
      const v = rec?.[k];
      return v != null && String(v).trim() !== "";
    }
    // SQL karşılığı: kapsam yoksa null
    sqlFor(k) {
      const dur = this._sqlDurum(k), org = this.c.vis?.fieldOrgSql(k) || null;
      if (!org) return dur;
      if (!dur) return org;
      return [`(${dur[0]} AND ${org[0]})`, [...dur[1], ...org[1]]];
    }
    _sqlDurum(k) {
      const sc = this.scopeOf(k);
      if (!sc.length) return null;
      const parts = [], p = [];
      for (const s of sc) {
        if (s === "aktif") parts.push("NOT " + AYRILDI);
        else if (s === "ayrilan") parts.push(AYRILDI);
        else if (s.startsWith("grp:")) {
          const [c, pp] = this.clause(s.slice(4));
          parts.push(c);
          p.push(...pp);
        }
      }
      return parts.length ? ["(" + parts.join(" OR ") + ")", p] : ["0", []];
    }
    scopeLabel(k) {
      const sc = this.scopeOf(k);
      return sc.map((s) => s === "aktif" ? "Aktif" : s === "ayrilan" ? "Ayrılan" : this.get(s.slice(4))?.ad || "(silinmiş grup)").join(", ");
    }
    label(durum) {
      return durum?.startsWith("grp:") ? this.get(durum.slice(4))?.ad || "(silinmiş grup)" : "";
    }
  };
  var StatusGroupsPanel = class {
    constructor(ctx) {
      this.c = ctx;
    }
    mount(host) {
      this.host = host;
      this.list = JSON.parse(JSON.stringify(this.c.sgroups.list()));
      this.sel = this.list[0]?.id || null;
      this.q = "";
      host.addEventListener("click", (e) => this.onClick(e));
      host.addEventListener("input", (e) => this.onInput(e));
      host.addEventListener("change", (e) => this.onChange(e));
      this.draw();
    }
    cur() {
      return this.list.find((g) => g.id === this.sel) || null;
    }
    draw() {
      const g = this.cur(), org = this.c.org;
      const left = this.list.map((x) => `<button type="button" class="sg-item${x.id === this.sel ? " on" : ""}" data-sel="${esc(x.id)}">${esc(x.ad || "(adsız)")}</button>`).join("");
      let right = '<p class="muted">Soldan bir grup seçin veya “Yeni grup” ekleyin.</p>';
      if (g) {
        const units = org.size > 0 ? org.flat().map((x) => `<label class="opt" style="padding-left:${x.depth * 18}px"><input type="checkbox" data-unit="${x.node.id}" ${g.units.includes(x.node.id) ? "checked" : ""}> ${esc(x.node.ad)}</label>`).join("") : '<p class="muted sm">Organizasyon şeması tanımlı değil (Ayarlar › Organizasyon ve sayaç).</p>';
        const chosen = g.persons.length ? this.c.database.all(`SELECT id,sicil_no,adi_soyadi FROM personeller WHERE id IN (${g.persons.map(() => "?").join(",")}) ORDER BY adi_soyadi`, g.persons) : [];
        right = `<div class="setrow"><b>Grup adı</b><input id="sgAd" class="inp ft-form" style="width:240px" maxlength="40" value="${esc(g.ad)}" placeholder="Örn. HASC"></div>
        <label class="opt"><input type="checkbox" id="sgAktif" ${g.aktif ? "checked" : ""}> Yalnızca aktif (ayrılmamış) personeli göster</label>
        <label class="opt"><input type="checkbox" id="sgKart" ${g.kart ? "checked" : ""}> Genel analiz sayfasında “Aktif” kartının yanında kart olarak göster</label>
        <h5 class="sec mt-3">Organizasyon birimleri <span class="muted sm">(yalnızca işaretlediğiniz birim eklenir; alt dalları için ayrıca işaretleyin)</span></h5><div class="syorg">${units}</div>
        <h5 class="sec mt-3">Tek tek personel</h5>
        <div class="sg-chips">${chosen.map((p) => `<span class="sg-chip">${esc(p.adi_soyadi)} <span class="muted xs">${esc(p.sicil_no)}</span> <button type="button" data-rmp="${p.id}" aria-label="Çıkar">×</button></span>`).join("") || '<span class="muted sm">Seçili personel yok</span>'}</div>
        <input id="sgQ" class="inp ft-form mt-1" style="width:100%" placeholder="Personel ara (ad veya sicil) ve ekle…" value="${esc(this.q)}"><div class="sg-res">${this.results(g)}</div>
        <div class="flex gap-2 mt-3"><button class="btn btn-primary" data-sg="save" type="button">Grubu kaydet</button><button class="btn" data-sg="del" type="button">Grubu sil</button><span class="muted sm" id="sgCnt"></span></div>`;
      }
      this.host.innerHTML = `<section><h4 class="sec ft-baslik">Durum grupları</h4><p class="muted sm">Personel listesindeki <b>Durum</b> filtresine kendi başlıklarınızı ekleyin (örn. “HASC”): içine yalnızca organizasyon şemasından seçtiğiniz birimler ve/veya tek tek seçtiğiniz personel girer. Kaydedilen grup Durum açılır listesinde “Tümü / Aktif / Ayrılan”ın yanında görünür.</p>
        <div class="sg-grid"><div class="sg-list">${left}<button type="button" class="btn btn-sm mt-1" data-sg="new">＋ Yeni grup</button></div><div class="sg-edit">${right}</div></div></section>`;
      this.count();
    }
    results(g) {
      const q = trFold(this.q.trim());
      if (q.length < 2) return "";
      const rows = this.c.database.all("SELECT id,sicil_no,adi_soyadi,bolum FROM personeller WHERE TRFOLD(adi_soyadi) LIKE ? OR sicil_no LIKE ? ORDER BY adi_soyadi LIMIT 30", [`%${q}%`, `%${this.q.trim()}%`]);
      return rows.map((r) => `<label class="opt"><input type="checkbox" data-pp="${r.id}" ${g.persons.includes(r.id) ? "checked" : ""}> ${esc(r.adi_soyadi)} <span class="muted xs">${esc(r.sicil_no)}${r.bolum ? " · " + esc(r.bolum) : ""}</span></label>`).join("") || '<span class="muted sm">Eşleşen personel yok</span>';
    }
    count() {
      const g = this.cur(), el = this.host.querySelector("#sgCnt");
      if (!g || !el) return;
      const saved = this.c.sgroups.get(g.id);
      el.textContent = saved ? `Kayıtlı haliyle şu an ${this.c.sgroups.count(g.id)} kişi içeriyor` : "Henüz kaydedilmedi";
    }
    onClick(e) {
      const s = e.target.closest("[data-sel]"), a = e.target.closest("[data-sg]")?.dataset.sg, rp = e.target.closest("[data-rmp]");
      if (s) {
        this.sel = s.dataset.sel;
        this.q = "";
        this.draw();
      } else if (rp) {
        const g = this.cur();
        g.persons = g.persons.filter((x) => x !== +rp.dataset.rmp);
        this.draw();
      } else if (a === "new") {
        const id = "g" + Date.now().toString(36);
        this.list.push({ id, ad: "", aktif: true, kart: true, units: [], persons: [] });
        this.sel = id;
        this.q = "";
        this.draw();
        this.host.querySelector("#sgAd")?.focus();
      } else if (a === "save") this.save();
      else if (a === "del") this.del();
    }
    onInput(e) {
      const t = e.target, g = this.cur();
      if (!g) return;
      if (t.id === "sgAd") g.ad = t.value;
      else if (t.id === "sgQ") {
        this.q = t.value;
        this.host.querySelector(".sg-res").innerHTML = this.results(g);
      }
    }
    onChange(e) {
      const t = e.target, g = this.cur();
      if (!g) return;
      if (t.id === "sgAktif") g.aktif = t.checked;
      else if (t.id === "sgKart") g.kart = t.checked;
      else if (t.dataset.unit) {
        const id = +t.dataset.unit;
        g.units = t.checked ? [...new Set([...g.units, id])] : g.units.filter((x) => x !== id);
      } else if (t.dataset.pp) {
        const id = +t.dataset.pp;
        g.persons = t.checked ? [...new Set([...g.persons, id])] : g.persons.filter((x) => x !== id);
        const keep = this.host.querySelector("#sgQ")?.selectionStart;
        this.draw();
        const q = this.host.querySelector("#sgQ");
        if (q) {
          q.focus();
          q.setSelectionRange(keep ?? q.value.length, keep ?? q.value.length);
        }
      }
    }
    save() {
      try {
        const out = this.c.sgroups.save(this.list);
        this.list = JSON.parse(JSON.stringify(out));
        toast("Durum grubu kaydedildi");
        this.c.bus.emit("db:changed", { lazy: true });
        this.draw();
      } catch (err) {
        toast(err.message, "err");
      }
    }
    async del() {
      const g = this.cur();
      if (!g) return;
      const r = await confirmDialog({ title: "Grubu sil", message: `<p><b>${esc(g.ad || "(adsız)")}</b> grubu silinsin mi? Personel kayıtları etkilenmez; Durum listesinden kalkar.</p>`, buttons: [{ id: "go", label: "Sil", kind: "danger" }, { id: null, label: "Vazgeç" }] });
      if (r !== "go") return;
      this.list = this.list.filter((x) => x.id !== g.id);
      try {
        this.list = JSON.parse(JSON.stringify(this.c.sgroups.save(this.list)));
        const f = this.c.store.get("filters");
        if (f.durum === "grp:" + g.id) this.c.store.set({ filters: { ...f, durum: "hepsi" }, page: 1 });
        this.c.bus.emit("db:changed", { lazy: true });
      } catch (err) {
        toast(err.message, "err");
      }
      this.sel = this.list[0]?.id || null;
      this.draw();
    }
  };

