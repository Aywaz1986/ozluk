  // src/js/components/albumView.js
  var ALB_HARIC = "__albume_dahil_etme__";
  var KSCALE = { 4: 1.25, 6: 1.1, 8: 1, 10: 0.88, 12: 0.8, 14: 0.72 };
  var PHOTO_MM = { 4: 44, 6: 38, 8: 34, 10: 28, 12: 24, 14: 20 };
  var PALETTE = ["#5c6f52", "#b3654a", "#c98a27", "#4d6a80", "#7d5675", "#3f7d75", "#8a6d3b", "#5a5fae"];
  var hash = (s) => {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) >>> 0;
    return h;
  };
  var color = (n) => PALETTE[hash(n || "") % PALETTE.length];
  var rgba = (hex2, a) => {
    const h = hex2.replace("#", "");
    return `rgba(${parseInt(h.substr(0, 2), 16)},${parseInt(h.substr(2, 2), 16)},${parseInt(h.substr(4, 2), 16)},${a})`;
  };
  var initials2 = (n) => {
    const p = String(n || "").trim().split(/\s+/).filter(Boolean);
    return !p.length ? "?" : p.length === 1 ? p[0].slice(0, 2).toLocaleUpperCase("tr") : (p[0][0] + p[p.length - 1][0]).toLocaleUpperCase("tr");
  };
  var toDataUrl = (bytes) => new Promise((res) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.readAsDataURL(new Blob([bytes], { type: "image/jpeg" }));
  });
  var DEFAULT_ON = ["sicil_no", "unvan"];
  var ALB_FONT_KEY = "ozluk_album_fonts_v1";
  var ALB_MERGE_DEPO = "ozluk_album_merge_v1";
  var ALB_MERGE_MODE = "ozluk_album_merge_mode";
  var ALB_MERGE_SHARED = "album_birlestirme";
  var normKey = (s) => String(s || "").trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").replace(/\s*[-\/]\s*(hat|birim|grup|ekip)\s*[a-z0-9]?\s*$/i, "");
  var ALB_FONTS = ["Georgia", "Times New Roman", "Cambria", "Garamond", "Palatino Linotype", "Book Antiqua", "Segoe UI", "Calibri", "Arial", "Tahoma", "Verdana", "Trebuchet MS", "Candara", "Century Gothic", "Franklin Gothic Medium", "Consolas"];
  var AlbumView = class {
    constructor(ctx) {
      this.c = ctx;
      this.active = false;
      this.recs = [];
      this.photos = /* @__PURE__ */ new Map();
      this.over = /* @__PURE__ */ new Map();
      this.defaultPhoto = null;
      this.merge = {};
      this.order = [];
      this.undo = [];
      this.tab = "gruplar";
      this.mm = { mode: "kume", filter: "hepsi", q: "", sel: /* @__PURE__ */ new Set(), sug: null, flash: null };
      this.zoomManual = false;
      this._ml = null;
      this.remember = (() => {
        try {
          return localStorage.getItem(ALB_MERGE_MODE) === "herkes" ? "herkes" : "cihaz";
        } catch {
          return "cihaz";
        }
      })();
      this.af = (() => {
        try {
          return { head: "", name: "", body: "", sh: 100, sn: 100, sb: 100, ...JSON.parse(localStorage.getItem(ALB_FONT_KEY)) };
        } catch {
          return { head: "", name: "", body: "", sh: 100, sn: 100, sb: 100 };
        }
      })();
      this.o = { scope: "aktif", group: "bolum", per: 8, duplex: false, pdf: "single", badge: true, compact: false, blank: false, subs: false, fields: new Set(DEFAULT_ON) };
      ctx.bus.on("db:changed", () => {
        this.photos.clear();
        if (this.active) this.load();
      });
      ctx.bus.on("db:replaced", () => {
        this.photos.clear();
        this.over.clear();
        this.merge = {};
        this.order = [];
        this.undo = [];
        this._ml = null;
      });
      ctx.bus.on("fields:changed", () => {
        if (this.active) this.shell();
      });
    }
    mount(el) {
      this.active = true;
      this.root = document.createElement("div");
      this.root.className = "host albroot fs-album scroll";
      el.replaceChildren(this.root);
      const ids = this.c.store.get("albumIds");
      this.ids = ids && ids.length ? ids : null;
      if (ids) this.c.store.set({ albumIds: null });
      if (this.ids) this.o.scope = "secili";
      else if (this.o.scope === "secili") this.o.scope = "aktif";
      this.root.addEventListener("change", (e) => this.onChange(e));
      this.root.addEventListener("click", (e) => this.onClick(e));
      this.root.addEventListener("input", (e) => {
        if (e.target.id === "alMq") this.onChange(e);
      });
      this.root.addEventListener("dblclick", (e) => this.mergeDbl(e));
      this.shell();
      this.load();
    }
    unmount() {
      this.active = false;
    }
    fieldList() {
      return FIELDS.filter((f) => !f.s && !["foto", "adi_soyadi", "bolum"].includes(f.k) && f.t !== "blob");
    }
    groupOptions() {
      const { org } = this.c, o = [["bolum", "Bölüm (tam yol)"]];
      if (org.size > 0) {
        const depth = Math.max(0, ...org.flat().map((x) => x.depth));
        for (let i = 0; i <= depth; i++) o.push(["org" + i, `Birim düzeyi: ${org.levelName(i)}${i >= 3 ? " (" + (i + 1) + ". seviye)" : ""}`]);
      }
      if (FIELD_MAP.masraf_yeri) o.push(["masraf", "Masraf yeri"]);
      o.push(["none", "Gruplama yok (tek liste)"]);
      return o;
    }
    shell() {
      const o = this.o, sel = (id, list, cur) => `<select class="sel ft-form" id="${id}">${list.map(([v, l]) => `<option value="${v}" ${String(cur) === String(v) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
      const scopes = [["aktif", "Aktif personel"], ["liste", "Personel listesindeki mevcut filtre"], ["tum", "Tümü (ayrılanlar dahil)"]];
      for (const g of this.c.sgroups?.list() || []) scopes.push(["grp:" + g.id, "Durum grubu: " + g.ad]);
      if (this.ids) scopes.unshift(["secili", `Listede seçtiğim ${this.ids.length} kişi`]);
      const fieldsPanel = `<div class="albpanel"><span class="fields-title">Kartta gösterilecek alanlar (hassas alanlar albümde kullanılamaz)</span><div class="fields-list">
        <label class="field-chk"><input type="checkbox" id="alBadge" ${o.badge ? "checked" : ""}> Bölüm etiketi</label>
        ${this.fieldList().map((f) => `<label class="field-chk"><input type="checkbox" data-fld="${f.k}" ${o.fields.has(f.k) ? "checked" : ""}> ${esc(f.l)}</label>`).join("")}</div></div>
      <div class="albpanel"><span class="fields-title">Kart ve sayfa düzeni</span><div class="fields-list">
        <label class="field-chk"><input type="checkbox" id="alCompact" ${o.compact ? "checked" : ""}> Kompakt satır düzeni</label>
        <label class="field-chk"><input type="checkbox" id="alBlank" ${o.blank ? "checked" : ""}> Boş kart çerçeveleri</label>
        <label class="field-chk"><input type="checkbox" id="alSubs" ${o.subs ? "checked" : ""}> Başlıkta birleşen alt birimleri göster</label></div></div>`;
      const fontsPanel = `<div class="albpanel"><span class="fields-title">Albüm çıktı yazı tipleri ve boyutları <span class="muted sm">(yalnızca albüm önizlemesini, PDF ve yazdırmayı etkiler; Ayarlar’daki yazı ayarlarından bağımsızdır)</span></span>
        <div class="albfonts">${[["alFH", "Bölüm başlığı", "head", "sh", "Georgia"], ["alFN", "Ad soyad", "name", "sn", "Georgia"], ["alFB", "Bilgi satırları ve etiket", "body", "sb", "Arayüz yazı tipi"]].map(([id, l, k, sk, d]) => `<div class="affont"><b>${l}</b><input class="inp ft-form" id="${id}" list="alFontList" placeholder="${d} (varsayılan)" value="${esc(this.af[k])}" autocomplete="off"><div class="afsize"><input type="range" min="50" max="250" step="5" data-afs="${sk}" value="${this.af[sk]}"><input type="number" class="inp ft-form" min="50" max="250" step="5" data-afn="${sk}" value="${this.af[sk]}"><span>%</span></div></div>`).join("")}
        <datalist id="alFontList">${[...new Set([...ALB_FONTS, ...(this.localFonts || [])])].map((f) => `<option value="${esc(f)}">`).join("")}</datalist>
        <div class="flex gap-2 flex-wrap"><button class="btn btn-sm" data-a="localfonts" type="button">Bilgisayardaki fontları yükle${this.localFonts ? ` (${this.localFonts.length})` : ""}</button><button class="btn btn-sm" data-a="fontreset" type="button">Varsayılana dön</button></div></div></div>`;
      const tabBtn = (k, l) => `<button type="button" class="albtabbtn" data-tab="${k}" role="tab" aria-selected="${this.tab === k}">${l}${k === "gruplar" ? ' <span class="albbadge" id="alBadgeN" hidden></span>' : ""}</button>`;
      this.root.innerHTML = `<div class="albtabs" role="tablist">${tabBtn("gruplar", "Gruplar")}${tabBtn("gorunum", "Görünüm")}${tabBtn("yazi", "Yazı &amp; PDF")}</div>
      <div class="albstat" id="alStat"></div><div class="albprog" id="alProg" hidden><i></i></div>
      <div class="albtab" data-tab="gruplar" ${this.tab === "gruplar" ? "" : "hidden"}><div class="albpanel" id="alMerge"></div>
        <div class="albfoot"><button type="button" class="btn btn-sm" id="alUndo" data-a="undo" title="Son birleştirme işlemini geri al">↶ Geri al</button><button type="button" class="btn btn-sm btn-danger-o" data-a="mreset">Birleştirmeleri sıfırla</button></div></div>
      <div class="albtab" data-tab="gorunum" ${this.tab === "gorunum" ? "" : "hidden"}><div class="albtool ft-form">
        <label>Kapsam ${sel("alScope", scopes, o.scope)}</label><label>Gruplama ${sel("alGroup", this.groupOptions(), o.group)}</label>
        <label>Sayfa başına kart ${sel("alPer", [[4, "4 (çok büyük)"], [6, "6 (büyük)"], [8, "8"], [10, "10"], [12, "12"], [14, "14 (küçük)"]], o.per)}</label>
        <label>Varsayılan fotoğraf (isteğe bağlı)<input type="file" id="alDef" accept="image/*"></label></div>${fieldsPanel}</div>
      <div class="albtab" data-tab="yazi" ${this.tab === "yazi" ? "" : "hidden"}>${fontsPanel}<div class="albtool ft-form">
        <label class="chk-label" style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="alDup" ${o.duplex ? "checked" : ""}> Çift taraflı yazdırmaya uygun (gerekirse boş sayfa ekle)</label>
        <label>PDF dışa aktarma ${sel("alPdf", [["single", "Tek PDF (tüm gruplar)"], ["perGroup", "Grup başına ayrı PDF (.zip)"]], o.pdf)}</label>
        <button class="btn btn-primary" id="alPdfBtn" data-a="pdf" type="button">PDF’e aktar</button><button class="btn" data-a="print" type="button">Yazdır (tarayıcı)</button></div></div>
      <div class="stage" id="alStage"></div>`;
      this.applyFonts();
      this.stat = this.root.querySelector("#alStat");
      this.prog = this.root.querySelector("#alProg");
      this.stage = this.root.querySelector("#alStage");
      this.layout();
    }
    applyFonts() {
      const q = (f) => f.trim() ? `"${f.trim().replace(/["\\]/g, "")}", Georgia, serif` : "";
      const st = this.root.style, set = (k, v) => v ? st.setProperty(k, v) : st.removeProperty(k);
      set("--af-head", q(this.af.head));
      set("--af-name", q(this.af.name));
      set("--af-body", this.af.body.trim() ? `"${this.af.body.trim().replace(/["\\]/g, "")}", sans-serif` : "");
      for (const [v, k] of [["--as-head", "sh"], ["--as-name", "sn"], ["--as-body", "sb"]]) st.setProperty(v, String((+this.af[k] || 100) / 100));
    }
    saveFonts() {
      try {
        localStorage.setItem(ALB_FONT_KEY, JSON.stringify(this.af));
      } catch {
      }
    }
    async loadLocalFonts() {
      if (!window.queryLocalFonts) return toast("Bu tarayıcı yerel font listesini desteklemiyor (Edge/Chrome gerekir); font adını elle yazabilirsiniz", "warn");
      try {
        const l = await window.queryLocalFonts();
        this.localFonts = [...new Set(l.map((f) => f.family))].sort((a, b) => a.localeCompare(b, "tr"));
        this.shell();
        this.render();
        toast(`${this.localFonts.length} font yüklendi`);
      } catch (e) {
        toast("Font listesi alınamadı: " + (e.message || e), "warn");
      }
    }
    layout() {
      const root = this.root, stage = this.stage;
      const ctl = document.createElement("div");
      ctl.className = "albctl";
      [...root.children].forEach((c) => { if (c !== stage) ctl.appendChild(c); });
      const bar = document.createElement("div");
      bar.className = "albpager ft-form";
      bar.innerHTML = `<button type="button" class="btn btn-sm" data-pg="tog" title="Ayar panelini göster/gizle">◄ Paneli gizle</button><select class="sel ft-form" id="alJump" title="Gruba git"></select><span class="sp"></span><button type="button" class="btn btn-sm" data-pg="first" title="İlk sayfa">⏮</button><button type="button" class="btn btn-sm" data-pg="prev" title="Önceki sayfa">◀</button><span class="pginfo" id="alPg">Sayfa –</span><button type="button" class="btn btn-sm" data-pg="next" title="Sonraki sayfa">▶</button><button type="button" class="btn btn-sm" data-pg="last" title="Son sayfa">⏭</button><span class="sp"></span><button type="button" class="btn btn-sm" data-pg="zout" title="Uzaklaştır">−</button><span class="pginfo" id="alZ" style="min-width:46px">100%</span><button type="button" class="btn btn-sm" data-pg="zin" title="Yakınlaştır">+</button><button type="button" class="btn btn-sm" data-pg="zfit" title="Genişliğe sığdır">Sığdır</button>`;
      const right = document.createElement("div");
      right.className = "albright";
      right.append(bar, stage);
      root.append(ctl, right);
      const sheets = () => [...stage.querySelectorAll(".sheet")];
      const cur = () => {
        const l = sheets(), top = stage.getBoundingClientRect().top + 40;
        let i = 0;
        l.forEach((e, k) => { if (e.getBoundingClientRect().top <= top) i = k; });
        return { l, i };
      };
      const upd = () => {
        const { l, i } = cur(), el = bar.querySelector("#alPg");
        el.textContent = l.length ? `Sayfa ${i + 1} / ${l.length}` : "Sayfa –";
      };
      const go = (k) => {
        const { l } = cur();
        if (!l.length) return;
        const e = l[Math.max(0, Math.min(l.length - 1, k))];
        e.scrollIntoView({ behavior: "smooth", block: "start" });
      };
      const setZ = (z) => {
        this.root.style.setProperty("--pz", String(Math.round(z * 100) / 100));
        const l = bar.querySelector("#alZ");
        if (l) l.textContent = Math.round(z * 100) + "%";
      };
      const fit = () => {
        if (this.zoomManual) return;
        const w = stage.clientWidth - 52;
        setZ(Math.max(0.45, Math.min(1, w / (210 * 96 / 25.4))));
      };
      const zoomBy = (d) => {
        this.zoomManual = true;
        setZ(Math.max(0.3, Math.min(1.4, (+this.root.style.getPropertyValue("--pz") || 1) + d)));
      };
      new ResizeObserver(fit).observe(stage);
      fit();
      stage.addEventListener("scroll", upd, { passive: true });
      new MutationObserver(upd).observe(stage, { childList: true });
      bar.addEventListener("click", (ev) => {
        const b = ev.target.closest("[data-pg]");
        if (!b) return;
        const a = b.dataset.pg, { l, i } = cur();
        if (a === "tog") {
          const h = ctl.classList.toggle("collapsed");
          b.textContent = h ? "► Paneli göster" : "◄ Paneli gizle";
        } else if (a === "zin") zoomBy(0.1);
        else if (a === "zout") zoomBy(-0.1);
        else if (a === "zfit") {
          this.zoomManual = false;
          fit();
        } else go(a === "first" ? 0 : a === "last" ? l.length - 1 : a === "prev" ? i - 1 : i + 1);
      });
      upd();
    }
    setStatus(m, err = false) {
      if (this.stat) {
        this.stat.textContent = m;
        this.stat.style.color = err ? "#b42318" : "";
      }
    }
    query() {
      const { repo, store } = this.c, s = this.o.scope;
      if (s === "tum") return repo.listAll({ durum: "hepsi" });
      if (typeof s === "string" && s.startsWith("grp:")) return repo.listAll({ durum: s });
      if (s === "liste") return repo.listAll({ ...store.get("filters"), q: store.get("query") });
      if (s === "secili" && this.ids) {
        const set = new Set(this.ids);
        return repo.listAll({ durum: "hepsi" }).filter((r) => set.has(r.id));
      }
      return repo.listAll({ durum: "aktif" });
    }
    groupOf(r) {
      const { org } = this.c, g = this.o.group;
      if (g === "none") return "Tüm personel";
      if (g === "masraf") return String(r.masraf_yeri || "").trim() || "Diğer";
      if (g.startsWith("org") && r.org_id != null && org.get(r.org_id)) {
        const n = org.pathNames(r.org_id);
        return n[Math.min(+g.slice(3), n.length - 1)] || "Diğer";
      }
      return String(r.bolum || "").trim() || "Diğer";
    }
    leaf(r) {
      const { org } = this.c;
      if (r.org_id != null && org.get(r.org_id)) {
        const n = org.pathNames(r.org_id);
        return n[n.length - 1];
      }
      return String(r.bolum || "").trim();
    }
    async load() {
      if (this._ml !== this.o.group) this.mergeLoad();
      this.setStatus("Kayıtlar okunuyor…");
      const rows = this.query();
      const need = rows.filter((r) => !this.photos.has(r.id)).map((r) => r.id);
      for (let i = 0; i < need.length; i += 300) {
        const part = need.slice(i, i + 300);
        const got = this.c.database.all(`SELECT id,foto FROM personeller WHERE id IN (${part.map(() => "?").join(",")})`, part);
        for (const g of got) this.photos.set(g.id, g.foto ? await toDataUrl(g.foto) : null);
        this.setStatus(`Fotoğraflar hazırlanıyor… ${Math.min(i + 300, need.length)}/${need.length}`);
        if (!this.active) return;
      }
      this.rows = rows;
      this.render();
    }
    recsFor() {
      const o = this.o, fl = this.fieldList().filter((f) => o.fields.has(f.k));
      const root = (n) => this.rootOf(n);
      return this.rows.map((r) => ({
        id: r.id,
        ad: r.adi_soyadi,
        bolum: o.badge ? this.leaf(r) : "",
        raw: this.groupOf(r),
        group: "",
        extras: fl.map((f) => {
          const v = r[f.k];
          return { l: f.l, v: v == null || v === "" ? "" : f.t === "date" ? fmtDate(v) : f.k === "gsm_no" ? fmtPhone(v) : String(v) };
        }).filter((e) => e.v),
        photo: this.over.get(r.id) || this.photos.get(r.id) || null
      })).map((x) => ({ ...x, group: root(x.raw) })).filter((x) => x.group !== ALB_HARIC);
    }
    // Birleştirme hedefleri: mevcut gruplar + organizasyon ağacının tüm birimleri (girintili)
    // Grup adı → organizasyon düğümü (seçili düzeydeki ilk eşleşme)
    // Başlıklarda yol yerine yalnızca grup adı (yolun son parçası)
    gShort(n) {
      const p = String(n).split(" › ");
      return p[p.length - 1];
    }
    // Birimin altındaki dalları girintili satırlar olarak yazar (direktörlük / müdürlük / birim alt alta)
    treeLines(node, depth = 0, out = []) {
      for (const k of node.kids || []) {
        out.push(`<div class="mt-line" style="padding-left:${(depth + 1) * 16}px">${depth ? "└ " : ""}${esc(k.ad)}</div>`);
        this.treeLines(k, depth + 1, out);
      }
      return out;
    }
    mergeTargets(names, v, cur) {
      const { org } = this.c, seen = new Set(names);
      const opt = (x, lab) => `<option value="${esc(x)}" ${x === cur ? "selected" : ""}>${lab}</option>`;
      let h = opt(v, "— Kendi başına ayrı albüm —") + opt(ALB_HARIC, "✕ Albüme dahil etme (bu grubu çıkar)");
      h += `<optgroup label="Mevcut gruplar">${names.filter((x) => x !== v && this.cnt?.[x]).map((x) => opt(x, esc(this.gShort(x)) + " albümüne dahil olsun")).join("")}</optgroup>`;
      if (org.size > 0) {
        const key = (x) => this.o.group === "bolum" ? org.pathText(x.node.id) : x.node.ad;
        const flat = org.flat().filter((x) => key(x) !== v);
        h += `<optgroup label="Organizasyon şeması (ana › alt › birim)">${flat.map((x) => opt(key(x), "\u00a0\u00a0\u00a0".repeat(x.depth) + (x.depth ? "└ " : "") + esc(x.node.ad))).join("")}</optgroup>`;
        if (cur && !seen.has(cur) && !flat.some((x) => key(x) === cur) && cur !== v) h += opt(cur, esc(cur));
      }
      return h;
    }
    // ---- Grup birleştirme (Dilim 41): küme görünümü, çoklu seçim, otomatik öneri, geri al, hatırlama ----
    // this.merge: ham grup → hedef grup adı (zincirli); this.order: kullanıcının verdiği grup sırası
    rootOf(n) {
      const inc = this.merge, seen = /* @__PURE__ */ new Set();
      let c = n;
      while (inc[c] && inc[c] !== c && !seen.has(c)) {
        seen.add(c);
        c = inc[c];
      }
      return c;
    }
    ordered(names) {
      const ix = (n) => {
        const i = this.order.indexOf(n);
        return i < 0 ? 1e9 : i;
      };
      return [...names].sort((a, b) => ix(a) - ix(b) || a.localeCompare(b, "tr"));
    }
    clusters() {
      const cl = /* @__PURE__ */ new Map();
      for (const raw of Object.keys(this.cnt || {})) {
        const t = this.rootOf(raw);
        if (!cl.has(t)) cl.set(t, { name: t, raws: [], n: 0 });
        const c = cl.get(t);
        c.raws.push({ raw, n: this.cnt[raw] });
        c.n += this.cnt[raw];
      }
      return this.ordered([...cl.keys()]).map((n) => cl.get(n));
    }
    pickTitle(names) {
      const mixed = names.filter((n) => n !== n.toLocaleUpperCase("tr-TR")).sort((a, b) => a.length - b.length);
      return mixed[0] || names[0];
    }
    suggestions() {
      const by = /* @__PURE__ */ new Map();
      for (const c of this.clusters()) {
        if (c.name === ALB_HARIC) continue;
        const k = normKey(c.name);
        if (!by.has(k)) by.set(k, []);
        by.get(k).push(c);
      }
      const out = [];
      by.forEach((list) => {
        if (list.length < 2) return;
        const names = list.map((c) => c.name), same = new Set(names.map((n) => n.trim().toLocaleLowerCase("tr-TR"))).size === 1;
        out.push({ names, raws: list.flatMap((c) => c.raws.map((r) => r.raw)), title: this.pickTitle(names), reason: same ? "büyük/küçük harf farkı" : "hat/birim/ekip eki farkı" });
      });
      return out;
    }
    mapSnap() {
      this.undo.push(JSON.stringify({ m: this.merge, o: this.order }));
      if (this.undo.length > 40) this.undo.shift();
    }
    mapUndo() {
      const x = this.undo.pop();
      if (!x) return toast("Geri alınacak işlem yok", "warn");
      const s = JSON.parse(x);
      this.merge = s.m;
      this.order = s.o;
      this.mapCommit("Son birleştirme işlemi geri alındı");
    }
    mapCommit(msg) {
      this.mm.sel.clear();
      this.mm.sug = null;
      this.mergeSave();
      this.render();
      if (msg) toast(msg);
    }
    mapSet(raw, value) {
      this.mapSnap();
      if (value === raw) delete this.merge[raw];
      else this.merge[raw] = value;
      this.mapCommit();
    }
    mapMerge(raws, target) {
      target = String(target || "").trim();
      if (!target) return toast("Hedef grup adı yazın", "warn");
      if (raws.length < 1) return;
      this.mapSnap();
      for (const r of raws) {
        if (r === target) delete this.merge[r];
        else this.merge[r] = target;
      }
      this.mm.flash = target;
      if (this.mm.filter === "tekli") this.mm.filter = "hepsi";
      this.mapCommit(`“${this.gShort(target)}” grubuna ${raws.length} grup birleştirildi`);
    }
    async mapReset() {
      if (!Object.keys(this.merge).length && !this.order.length) return toast("Sıfırlanacak birleştirme yok", "warn");
      const r = await confirmDialog({ title: "Birleştirmeleri sıfırla", message: "Bu gruplamadaki tüm birleştirmeler, çıkarmalar ve grup sırası sıfırlanacak. (Geri al ile döndürülebilir.)", buttons: [{ id: "iptal", label: "Vazgeç" }, { id: "ok", label: "Sıfırla", kind: "danger" }] });
      if (r !== "ok") return;
      this.mapSnap();
      this.merge = {};
      this.order = [];
      this.mapCommit("Tüm birleştirmeler sıfırlandı");
    }
    mergeStore(mode = this.remember) {
      try {
        const raw = mode === "herkes" ? this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar=?", [ALB_MERGE_SHARED])?.deger : localStorage.getItem(ALB_MERGE_DEPO);
        const x = JSON.parse(raw || "{}");
        return x && typeof x === "object" && !Array.isArray(x) ? x : {};
      } catch {
        return {};
      }
    }
    mergeLoad() {
      const x = this.mergeStore()[this.o.group], m = {};
      if (x && x.map && typeof x.map === "object") for (const [k, v] of Object.entries(x.map)) if (typeof v === "string" && v) m[k] = v;
      this.merge = m;
      this.order = x && Array.isArray(x.order) ? x.order.map(String) : [];
      this._ml = this.o.group;
    }
    mergeSave() {
      const all = this.mergeStore();
      if (Object.keys(this.merge).length || this.order.length) all[this.o.group] = { map: this.merge, order: this.order };
      else delete all[this.o.group];
      try {
        const js = JSON.stringify(all);
        if (this.remember === "herkes") this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES (?,?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [ALB_MERGE_SHARED, js]);
        else localStorage.setItem(ALB_MERGE_DEPO, js);
      } catch (e) {
        console.error(e);
        toast("Birleştirmeler kaydedilemedi: " + (e.message || e), "err");
      }
    }
    setRemember(v) {
      if (v === this.remember) return;
      try {
        localStorage.setItem(ALB_MERGE_MODE, v);
      } catch {
      }
      this.remember = v;
      const sh = v === "herkes" ? this.mergeStore("herkes")[this.o.group] : null;
      if (sh && (Object.keys(sh.map || {}).length || (sh.order || []).length)) {
        this.mapSnap();
        this.mergeLoad();
        this.render();
        toast("Ortak ayardaki birleştirmeler yüklendi");
      } else {
        this.mergeSave();
        toast(v === "herkes" ? "Birleştirmeler ortak ayara yazıldı; tüm yöneticiler görür" : "Birleştirmeler bu bilgisayara kaydedildi");
      }
      this.mergePanel(this.rawNames);
    }
    setTab(t) {
      this.tab = t;
      this.root.querySelectorAll(".albtabbtn").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === t)));
      this.root.querySelectorAll(".albtab").forEach((p) => {
        p.hidden = p.dataset.tab !== t;
      });
    }
    mergeClick(e) {
      const q = (s) => e.target.closest(s), m = this.mm;
      let b;
      if (b = q("[data-mm]")) {
        m.mode = b.dataset.mm;
        this.mergePanel(this.rawNames);
      } else if (b = q("[data-mf]")) {
        m.filter = b.dataset.mf;
        this.mergePanel(this.rawNames);
      } else if (q("#alAuto")) {
        m.sug = this.suggestions();
        this.mergePanel(this.rawNames);
      } else if (q("#alSugAll")) {
        const l = m.sug || [];
        this.mapSnap();
        for (const s of l) for (const r of s.raws) {
          if (r === s.title) delete this.merge[r];
          else this.merge[r] = s.title;
        }
        this.mapCommit(`${l.length} öneri uygulandı`);
      } else if (b = q("[data-sug]")) {
        const s = (m.sug || [])[+b.dataset.sug];
        if (s) {
          this.mapMerge(s.raws, s.title);
          m.sug = this.suggestions();
          this.mergePanel(this.rawNames);
        }
      } else if (b = q("[data-sugx]")) {
        m.sug.splice(+b.dataset.sugx, 1);
        this.mergePanel(this.rawNames);
      } else if (q("#alSelClear")) {
        m.sel.clear();
        this.mergePanel(this.rawNames);
      } else if (q("#alSelGo")) {
        const cs = this.clusters().filter((c) => m.sel.has(c.name));
        this.mapMerge(cs.flatMap((c) => c.raws.map((r) => r.raw)), this.root.querySelector("#alSelTarget").value);
      } else if (b = q("[data-un]")) {
        this.mapSnap();
        delete this.merge[b.dataset.un];
        this.mapCommit(`“${this.gShort(b.dataset.un)}” gruptan ayrıldı`);
      } else if (b = q("[data-dis]")) {
        const c = this.clusters().find((x) => x.name === b.dataset.dis);
        if (!c) return true;
        this.mapSnap();
        for (const r of c.raws) delete this.merge[r.raw];
        this.mapCommit(c.name === ALB_HARIC ? "Çıkarılan gruplar albüme geri alındı" : `“${this.gShort(c.name)}” kümesi dağıtıldı`);
      } else if (b = q("[data-ex]")) {
        const c = this.clusters().find((x) => x.name === b.dataset.ex);
        if (!c) return true;
        this.mapSnap();
        for (const r of c.raws) this.merge[r.raw] = ALB_HARIC;
        this.mapCommit(`“${this.gShort(c.name)}” albümden çıkarıldı`);
      } else if (b = q("[data-up],[data-dn]")) {
        const names = this.clusters().map((c) => c.name).filter((n) => n !== ALB_HARIC), up = b.dataset.up != null, nm = up ? b.dataset.up : b.dataset.dn, i = names.indexOf(nm), j = i + (up ? -1 : 1);
        if (i < 0 || j < 0 || j >= names.length) return true;
        this.mapSnap();
        names.splice(i, 1);
        names.splice(j, 0, nm);
        this.order = names;
        this.mapCommit();
      } else return false;
      return true;
    }
    mergeDbl(e) {
      const n = e.target.closest("[data-nm]");
      if (!n) return;
      const c = this.clusters().find((x) => x.name === n.dataset.nm);
      if (!c || c.name === ALB_HARIC) return;
      const inp = document.createElement("input");
      inp.className = "am-nm edit";
      inp.value = this.gShort(c.name);
      n.replaceWith(inp);
      inp.focus();
      inp.select();
      let done = false;
      const fin = (ok) => {
        if (done) return;
        done = true;
        const nn = inp.value.trim();
        if (!ok || !nn || nn === this.gShort(c.name)) return this.mergePanel(this.rawNames);
        this.mapSnap();
        for (const r of c.raws) {
          if (r.raw === nn) delete this.merge[r.raw];
          else this.merge[r.raw] = nn;
        }
        this.order = this.order.map((x) => x === c.name ? nn : x);
        this.mapCommit(`Grup adı “${nn}” olarak değiştirildi`);
      };
      inp.onblur = () => fin(true);
      inp.onkeydown = (ev) => {
        if (ev.key === "Enter") fin(true);
        else if (ev.key === "Escape") fin(false);
      };
    }
    mergePanel(names) {
      const el = this.root.querySelector("#alMerge");
      if (!el) return;
      const m = this.mm, q = m.q.trim().toLocaleLowerCase("tr-TR");
      const bd = this.root.querySelector("#alBadgeN"), un = this.root.querySelector("#alUndo");
      if (un) un.disabled = !this.undo.length;
      if (this.o.group === "none" || !names) {
        el.innerHTML = '<span class="fields-title">Gruplama yok: tek liste olarak basılır, birleştirilecek grup bulunmaz. “Görünüm” sekmesinden gruplamayı değiştirebilirsiniz.</span>';
        if (bd) bd.hidden = true;
        return;
      }
      const cs = this.clusters(), main = cs.filter((c) => c.name !== ALB_HARIC), out = cs.find((c) => c.name === ALB_HARIC);
      const nMerged = main.filter((c) => c.raws.length > 1).length, nPers = main.reduce((a, c) => a + c.n, 0);
      if (bd) {
        bd.hidden = !nMerged;
        bd.textContent = nMerged;
      }
      const nHam = Object.keys(this.cnt || {}).length;
      let h = `<div class="am-stats"><div class="am-stat"><b>${nHam}</b><span>Ham grup</span></div><div class="am-stat hi"><b>${main.length}</b><span>Sonuç grubu</span></div><div class="am-stat"><b>${nPers}</b><span>Personel</span></div></div>`;
      h += `<div class="am-row"><input class="inp ft-form" id="alMq" type="search" placeholder="Grup veya alt birim ara…" value="${esc(m.q)}"><div class="am-seg"><button type="button" data-mm="kume" aria-pressed="${m.mode === "kume"}">Küme</button><button type="button" data-mm="liste" aria-pressed="${m.mode === "liste"}">Liste</button></div></div>`;
      h += `<div class="am-pills">${[["hepsi", "Tümü"], ["birlesik", "Birleşikler"], ["tekli", "Tekliler"]].map(([k, l]) => `<button type="button" class="am-pill" data-mf="${k}" aria-pressed="${m.filter === k}">${l}</button>`).join("")}<span class="am-sp"></span><button type="button" class="btn btn-sm" id="alAuto">✨ Otomatik öner${m.sug ? ` (${m.sug.length})` : ""}</button></div>`;
      if (m.sug) {
        h += `<div class="am-sugbox"><h4><span>Önerilen birleştirmeler</span><button type="button" class="btn btn-sm" id="alSugAll" ${m.sug.length ? "" : "disabled"}>Tümünü uygula</button></h4>`;
        if (!m.sug.length) h += "<div>Benzer görünen grup bulunamadı.</div>";
        m.sug.forEach((s, i) => {
          h += `<div class="am-sug"><div class="am-names"><b>${s.names.map((n) => esc(this.gShort(n))).join("</b> + <b>")}</b><div class="am-why">→ “${esc(this.gShort(s.title))}” · ${esc(s.reason)}</div></div><button type="button" class="btn btn-sm btn-primary" data-sug="${i}">Birleştir</button><button type="button" class="am-ibtn" data-sugx="${i}" title="Yoksay">✕</button></div>`;
        });
        h += '<div class="am-hint" style="margin-top:6px">Öneriler yalnızca benzerlik tahminidir; hiçbiri kendiliğinden uygulanmaz.</div></div>';
      }
      if (m.sel.size) {
        const sn = main.filter((c) => m.sel.has(c.name)).map((c) => c.name);
        h += `<div class="am-mbar"><div class="am-top"><span><b>${sn.length}</b> grup seçildi</span><button type="button" class="btn btn-sm" id="alSelClear">Seçimi temizle</button></div><div class="am-in"><input class="inp ft-form" id="alSelTarget" list="alDl" placeholder="Hedef grup adı yazın veya seçin…" value="${esc(sn.length ? this.pickTitle(sn) : "")}"><button type="button" class="btn btn-sm btn-primary" id="alSelGo">Birleştir</button></div></div>`;
      }
      if (m.mode === "kume") {
        const vis = main.filter((c) => (m.filter !== "birlesik" || c.raws.length > 1) && (m.filter !== "tekli" || c.raws.length === 1) && (!q || c.name.toLocaleLowerCase("tr-TR").includes(q) || c.raws.some((r) => r.raw.toLocaleLowerCase("tr-TR").includes(q))));
        vis.forEach((c) => {
          const i = main.indexOf(c), col = color(c.name), single = c.raws.length === 1;
          h += `<div class="am-gc${m.flash === c.name ? " flash" : ""}${m.sel.has(c.name) ? " sel" : ""}"><span class="am-gcbar" style="background:${col}"></span><div class="am-gb"><div class="am-gh"><input type="checkbox" class="am-cb" data-sel="${esc(c.name)}" ${m.sel.has(c.name) ? "checked" : ""} aria-label="Seç">${single ? "" : `<span title="Birleşik küme" style="color:${col}">◆</span>`}<span class="am-nm" data-nm="${esc(c.name)}" title="Adı değiştirmek için çift tıklayın">${esc(this.gShort(c.name))}</span><button type="button" class="am-ibtn" data-up="${esc(c.name)}" ${i === 0 ? "disabled" : ""} title="Yukarı taşı">↑</button><button type="button" class="am-ibtn" data-dn="${esc(c.name)}" ${i === main.length - 1 ? "disabled" : ""} title="Aşağı taşı">↓</button></div>
          <div class="am-meta"><span>${c.n} kişi · ${Math.max(1, Math.ceil(c.n / +this.o.per))} sayfa</span>${single ? "<span>Tekli grup</span>" : `<span>${c.raws.length} alt birim birleşik</span><button type="button" class="am-ibtn sm" data-dis="${esc(c.name)}">Dağıt</button>`}<button type="button" class="am-ibtn sm" data-ex="${esc(c.name)}" title="Bu grubu albümde, PDF’de ve yazdırmada yer almayacak şekilde çıkar">Albümden çıkar</button></div>
          ${single ? "" : `<div class="am-subs">${c.raws.map((r) => `<span class="am-sub" title="${esc(r.raw)}">${esc(this.gShort(r.raw))} <span class="muted sm">(${r.n})</span>${r.raw === c.name ? "" : `<button type="button" class="am-x" data-un="${esc(r.raw)}" title="Bu alt birimi gruptan ayır">×</button>`}</span>`).join("")}</div>`}</div></div>`;
        });
        if (!vis.length) h += '<div class="am-hint" style="padding:16px;text-align:center">Süzgece uyan grup yok.</div>';
        if (out && m.filter === "hepsi" && !q) h += `<div class="am-gc out"><span class="am-gcbar" style="background:#b3382c"></span><div class="am-gb"><div class="am-gh"><span class="am-nm">✕ Albüme dahil edilmeyenler</span></div><div class="am-meta"><span>${out.n} kişi (${out.raws.map((r) => esc(this.gShort(r.raw))).join(", ")})</span><button type="button" class="am-ibtn sm" data-dis="${esc(ALB_HARIC)}">Albüme geri al</button></div></div></div>`;
      } else {
        const list = names.filter((v) => !q || v.toLocaleLowerCase("tr-TR").includes(q));
        h += `<div class="merge-list">${list.map((v) => {
          const cur = this.merge[v] || v;
          return `<label class="merge-row"><span class="merge-raw"><b>${esc(this.gShort(v))}</b> <span class="muted sm">${this.cnt?.[v] ? "(" + this.cnt[v] + " kişi)" : "(personel yok)"}</span></span><select class="merge-input" data-raw="${esc(v)}">${this.mergeTargets(names, v, cur)}</select></label>`;
        }).join("")}</div><div class="am-hint">“Albüme dahil etme” seçilen grup (ve ona bağlanan gruplar) albümde, PDF’de ve yazdırmada yer almaz. Organizasyon şemasındaki bir birimi de hedef seçebilirsiniz.</div>`;
      }
      h += `<datalist id="alDl">${[...new Set([...main.map((c) => c.name), ...names])].map((n) => `<option value="${esc(n)}">`).join("")}</datalist>`;
      h += `<div class="am-rem"><b>Birleştirmeler hatırlansın mı?</b><label><input type="radio" name="alRm" value="cihaz" ${this.remember === "cihaz" ? "checked" : ""}> Yalnız bu bilgisayarda</label><label><input type="radio" name="alRm" value="herkes" ${this.remember === "herkes" ? "checked" : ""}> Tüm yöneticiler için (ortak ayar)</label><div class="am-hint" style="margin-top:4px">Gruplama türü (bölüm, birim düzeyi, masraf yeri) başına ayrı kayıt tutulur. Kapsam ve personel değişse de birleştirmeler korunur.</div></div>`;
      el.innerHTML = h;
      m.flash = null;
    }
    render() {
      const o = this.o;
      this.recs = this.recsFor();
      this.cnt = {};
      for (const r of this.rows) {
        const g = this.groupOf(r);
        this.cnt[g] = (this.cnt[g] || 0) + 1;
      }
      const have = Object.keys(this.cnt).sort((a, b) => a.localeCompare(b, "tr"));
      const org = this.c.org, gsel = o.group, extra = [];
      if (org.size > 0 && gsel !== "none" && gsel !== "masraf") {
        const lv = gsel.startsWith("org") ? +gsel.slice(3) : null;
        for (const x of org.flat()) {
          const nm = lv == null ? org.pathText(x.node.id) : x.depth === lv ? x.node.ad : null;
          if (nm && !this.cnt[nm] && !extra.includes(nm)) extra.push(nm);
        }
        extra.sort((a, b) => a.localeCompare(b, "tr"));
      }
      const raws = [...have, ...extra];
      this.rawNames = raws;
      this.mergePanel(raws);
      const stage = this.stage;
      if (!this.recs.length) {
        stage.innerHTML = '<div class="empty-msg">Bu kapsamda gösterilecek personel yok.</div>';
        this.setStatus("0 personel.");
        return;
      }
      const groups = {};
      this.recs.forEach((r) => {
        var _a;
        return (groups[_a = r.group] || (groups[_a] = [])).push(r);
      });
      const names = this.ordered(Object.keys(groups));
      names.forEach((n) => groups[n].sort((a, b) => a.ad.localeCompare(b.ad, "tr")));
      const per = +o.per, rowsN = Math.ceil(per / 2), mm = PHOTO_MM[per] || 34;
      let pages = 0, blanks = 0, html = "";
      names.forEach((g) => {
        const p = Math.ceil(groups[g].length / per);
        pages += p;
        if (o.duplex && p % 2) blanks++;
      });
      html += `<div class="preview-summary"><span>Önizleme — <b>${this.recs.length}</b> personel, <b>${names.length}</b> grup</span><span><b>${pages}</b> sayfa${blanks ? ` + ${blanks} boş ayırıcı` : ""} (sayfa başına ${per} kart)</span></div>`;
      for (const g of names) {
        const list = groups[g], total = Math.ceil(list.length / per), gc = color(g);
        for (let i = 0; i < list.length; i += per) {
          html += `<div class="sheet" data-group="${esc(g)}" style="--k:${KSCALE[per] || 1}" data-k="${KSCALE[per] || 1}"><div class="sheet-heading"><span class="label"><span class="dot" style="background:${gc}"></span>${esc(this.gShort(g))}</span><span>Sayfa ${Math.floor(i / per) + 1}/${total} · ${list.length} kişi</span></div>
          ${this.subsLine(g)}<div class="grid" style="grid-template-rows:repeat(${rowsN},1fr)">${list.slice(i, i + per).map((r) => this.card(r, mm, o.compact)).join("")}${o.blank ? this.blankCards(per - list.slice(i, i + per).length) : ""}</div></div>`;
        }
        if (o.duplex && total % 2) html += `<div class="sheet blank-sheet" data-group="${esc(g)}"><div class="blank-note">Bu sayfa bilerek boş bırakılmıştır<br>(çift taraflı yazdırma için)</div></div>`;
      }
      stage.innerHTML = html;
      const jump = this.root.querySelector("#alJump");
      if (jump) jump.innerHTML = names.map((g) => `<option value="${esc(g)}">${esc(this.gShort(g))} (${groups[g].length})</option>`).join("");
      this.fit();
      this.setStatus(`${this.recs.length} personel — fotoğraflı: ${this.recs.filter((r) => r.photo).length}. Fotoğrafa tıklayarak yalnızca bu albüm için fotoğraf ekleyebilirsiniz (kayda yazılmaz).`);
    }
    // Kartın içeriği taşıyorsa yazı ölçeğini, sığana kadar adım adım küçült (ad, alanlar ve bölüm etiketi birlikte görünsün)
    fit() {
      const over = (tx) => tx.scrollHeight > tx.clientHeight + 1;
      const shrink = (cards, k0, floor) => {
        let ok = true;
        for (const card of cards) {
          const tx = card.querySelector(".card-text");
          let k = k0;
          card.style.setProperty("--k", k);
          while (over(tx) && k > floor) {
            k = +(k - 0.03).toFixed(2);
            card.style.setProperty("--k", k);
          }
          if (over(tx)) ok = false;
        }
        return ok;
      };
      for (const sh of this.stage.querySelectorAll(".sheet[data-k]")) {
        const cards = [...sh.querySelectorAll(".card:not(.card-empty)")];
        const k0 = +sh.dataset.k;
        const rows = cards.map((c) => c.querySelector(".card-rows"));
        rows.forEach((r) => r.classList.toggle("compact", !!this.o.compact));
        // 1) tercih: alt alta, okunur alt sınıra kadar küçült
        if (shrink(cards, k0, Math.min(k0, 0.62))) continue;
        // 2) sığmıyorsa tüm sayfada yan yana (sarmalı) düzen
        rows.forEach((r) => r.classList.add("compact"));
        shrink(cards, k0, 0.42);
      }
    }
    blankCards(n) {
      return '<div class="card card-empty"><span>boş kart alanı</span></div>'.repeat(Math.max(0, n));
    }
    subsLine(g) {
      if (!this.o.subs) return "";
      const c = this.clusters().find((x) => x.name === g);
      return c && c.raws.length > 1 ? `<div class="sheet-subs">Birleşen birimler: ${c.raws.map((x) => esc(this.gShort(x.raw))).join(" · ")}</div>` : "";
    }
    card(r, mm, compact) {
      const c = color(r.group || r.bolum), src = r.photo || this.defaultPhoto;
      const frame = src ? `<div class="frame" style="background:#fff"><img src="${src}" alt=""></div>` : `<div class="frame" style="background:${rgba(c, 0.1)}"><div class="avatar-wrap"><div class="avatar-circle" style="background:${rgba(c, 0.22)};color:${c}">${esc(initials2(r.ad))}</div><div class="avatar-caption">fotoğraf yok<br>tıklayıp ekleyin</div></div></div>`;
      return `<div class="card"><div class="card-accent" style="background:linear-gradient(180deg,${c},${rgba(c, 0.55)})"></div><div class="card-text"><div class="card-name">${esc(r.ad)}</div>
      <div class="card-rows ${compact ? "compact" : ""}">${r.extras.map((e) => `<div class="card-row"><b>${esc(e.l)}:</b> ${esc(e.v)}</div>`).join("")}</div>${r.bolum ? `<div class="card-badge" style="background:${rgba(c, 0.14)};color:${c}">${esc(r.bolum)}</div>` : ""}</div>
      <div class="card-photo" data-pid="${r.id}" style="width:${mm}mm">${frame}</div></div>`;
    }
    onChange(e) {
      const t = e.target, o = this.o;
      if (t.id === "alScope") {
        o.scope = t.value;
        this.load();
      } else if (t.id === "alGroup") {
        o.group = t.value;
        this.mm.sel.clear();
        this.mm.sug = null;
        this.undo = [];
        this.mergeLoad();
        this.render();
      } else if (t.id === "alJump") {
        const e2 = [...this.stage.querySelectorAll(".sheet")].find((x) => x.dataset.group === t.value);
        if (e2) e2.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (t.id === "alCompact" || t.id === "alBlank" || t.id === "alSubs") {
        o[{ alCompact: "compact", alBlank: "blank", alSubs: "subs" }[t.id]] = t.checked;
        this.render();
      } else if (t.name === "alRm") this.setRemember(t.value);
      else if (t.dataset.ls !== void 0) this.mapSet(t.dataset.ls, t.value);
      else if (t.dataset.sel !== void 0) {
        t.checked ? this.mm.sel.add(t.dataset.sel) : this.mm.sel.delete(t.dataset.sel);
        this.mergePanel(this.rawNames);
      } else if (t.id === "alPer") {
        o.per = +t.value;
        this.render();
      } else if (t.id === "alDup") {
        o.duplex = t.checked;
        this.render();
      } else if (t.id === "alPdf") o.pdf = t.value;
      else if (t.id === "alBadge") {
        o.badge = t.checked;
        this.render();
      } else if (t.dataset.fld) {
        t.checked ? o.fields.add(t.dataset.fld) : o.fields.delete(t.dataset.fld);
        this.render();
      } else if (t.classList.contains("merge-input")) this.mapSet(t.dataset.raw, t.value);
      else if (t.id === "alMq") {
        this.mm.q = t.value;
        this.mergePanel(this.rawNames);
        const q = this.root.querySelector("#alMq");
        if (q) {
          q.focus();
          q.setSelectionRange(q.value.length, q.value.length);
        }
      } else if (t.id === "alFH" || t.id === "alFN" || t.id === "alFB") {
        this.af[{ alFH: "head", alFN: "name", alFB: "body" }[t.id]] = t.value;
        this.saveFonts();
        this.applyFonts();
        this.render();
      } else if (t.dataset.afs || t.dataset.afn) {
        const k = t.dataset.afs || t.dataset.afn, v = Math.max(50, Math.min(250, +t.value || 100));
        this.af[k] = v;
        this.saveFonts();
        this.root.querySelectorAll(`[data-afs=${k}],[data-afn=${k}]`).forEach((x) => { x.value = v; });
        this.applyFonts();
        this.render();
      } else if (t.id === "alDef") {
        const f = t.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          this.defaultPhoto = r.result;
          this.render();
        };
        r.readAsDataURL(f);
      }
    }
    onClick(e) {
      const ph = e.target.closest(".card-photo");
      if (ph) return this.pickPhoto(+ph.dataset.pid);
      const tb = e.target.closest(".albtabbtn");
      if (tb) return this.setTab(tb.dataset.tab);
      if (this.mergeClick(e)) return;
      const b = e.target.closest("[data-a]");
      if (!b) return;
      if (b.dataset.a === "undo") this.mapUndo();
      else if (b.dataset.a === "mreset") this.mapReset();
      else if (b.dataset.a === "pdf") this.exportPdf();
      else if (b.dataset.a === "localfonts") this.loadLocalFonts();
      else if (b.dataset.a === "fontreset") {
        this.af = { head: "", name: "", body: "", sh: 100, sn: 100, sb: 100 };
        try {
          localStorage.removeItem(ALB_FONT_KEY);
        } catch {
        }
        this.shell();
        this.render();
      } else if (b.dataset.a === "print") this.print();
    }
    pickPhoto(id) {
      const inp = document.createElement("input");
      inp.type = "file";
      inp.accept = "image/*";
      inp.onchange = () => {
        const f = inp.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          this.over.set(id, r.result);
          this.render();
        };
        r.readAsDataURL(f);
      };
      inp.click();
    }
    progress(p) {
      if (!this.prog) return;
      this.prog.hidden = p == null;
      if (p != null) this.prog.firstChild.style.width = Math.round(p * 100) + "%";
    }
    async capture(label, sheets) {
      const imgs = [], rs = this.root.style, z0 = rs.getPropertyValue("--pz");
      rs.setProperty("--pz", "1");
      try {
        return await this.captureAll(label, sheets, imgs);
      } finally {
        rs.setProperty("--pz", z0 || "1");
      }
    }
    async captureAll(label, sheets, imgs) {
      for (let i = 0; i < sheets.length; i++) {
        this.setStatus(`${label}… ${i + 1}/${sheets.length} sayfa`);
        this.progress(i / sheets.length);
        const cv = await globalThis.html2canvas(sheets[i], { scale: 2, backgroundColor: "#ffffff", useCORS: true, onclone: (_d, el) => {
          for (let n = el.parentElement; n; n = n.parentElement) {
            n.style.overflow = "visible";
            n.style.maxWidth = "none";
          }
          el.style.zoom = "1";
          // html2canvas, taşan metin için overflow:hidden + text-overflow:ellipsis kullanılan satırlarda yazıyı aşağı kaydırıp yarım çiziyor.
          // Bu yüzden satırlardaki kırpmayı kaldırır, sığmayan metni "…" ile kendimiz kısaltırız.
          // Ad satırı: -webkit-box/line-clamp yerine düz blok (alt çizgi ile yazı arasındaki boşluk korunur), en çok 2 satır
          el.querySelectorAll(".card-name").forEach((n) => {
            const cs = getComputedStyle(n), fs = parseFloat(cs.fontSize) || 14, lh = fs * 1.18;
            n.style.display = "block";
            n.style.webkitLineClamp = "unset";
            n.style.overflow = "visible";
            n.style.lineHeight = lh + "px";
            n.style.paddingBottom = parseFloat(cs.paddingBottom) + fs * 0.5 + "px";
            const walker = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
            let t = null, nd;
            while (nd = walker.nextNode()) if (nd.nodeValue.trim()) t = nd;
            let guard = 200;
            const lim = parseFloat(cs.paddingBottom) + lh * 2 + 2;
            while (t && n.clientHeight > lim && t.nodeValue.length > 1 && guard-- > 0) t.nodeValue = t.nodeValue.slice(0, -2).replace(/\s+$/, "") + "…";
          });
          el.querySelectorAll(".card-row, .sheet-heading .label, .card-badge").forEach((r) => {
            r.style.overflow = "visible";
            r.style.textOverflow = "clip";
            r.style.lineHeight = "1.35";
            if (r.classList.contains("card-badge")) {
              const bf = parseFloat(getComputedStyle(r).fontSize) || 9;
              r.style.paddingBottom = parseFloat(getComputedStyle(r).paddingBottom) + bf * 0.45 + "px";
            }
            const walker = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
            let last = null, nd;
            while (nd = walker.nextNode()) if (nd.nodeValue.trim()) last = nd;
            if (!last) return;
            let guard = 400;
            while (r.scrollWidth > r.clientWidth + 1 && last.nodeValue.length > 1 && guard-- > 0) last.nodeValue = last.nodeValue.slice(0, -2).replace(/\s+$/, "") + "…";
          });
        } });
        imgs.push(cv.toDataURL("image/jpeg", 0.93));
      }
      this.progress(1);
      return imgs;
    }
    pdfOf(imgs) {
      const { jsPDF } = globalThis.jspdf, pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
      imgs.forEach((d, i) => {
        if (i) pdf.addPage();
        pdf.addImage(d, "JPEG", 0, 0, 210, 297);
      });
      return pdf;
    }
    busy(on) {
      if (!on) setTimeout(() => this.progress(null), 600);
      this.root.querySelectorAll("[data-a]").forEach((b) => {
        b.disabled = on;
      });
    }
    async exportPdf() {
      const sheets = [...this.stage.querySelectorAll(".sheet")];
      if (!sheets.length) return toast("Önce albümde kayıt olmalı", "err");
      if (!globalThis.html2canvas || !globalThis.jspdf) return toast("PDF kütüphaneleri yüklenemedi", "err");
      this.busy(true);
      try {
        if (this.o.pdf === "perGroup") {
          const order = [], idx = {};
          sheets.forEach((s) => {
            const g = s.dataset.group;
            if (!(g in idx)) {
              idx[g] = order.length;
              order.push({ g, s: [] });
            }
            order[idx[g]].s.push(s);
          });
          const zip = new globalThis.JSZip();
          for (let i = 0; i < order.length; i++) {
            const imgs = await this.capture(`"${order[i].g}" (${i + 1}/${order.length}) hazırlanıyor`, order[i].s);
            zip.file((order[i].g.replace(/[\\/:*?"<>|]/g, "_").trim() || "grup-" + (i + 1)) + ".pdf", this.pdfOf(imgs).output("blob"));
          }
          this.setStatus("Zip dosyası hazırlanıyor…");
          download(await zip.generateAsync({ type: "blob" }), `personel_albumleri_${fileStamp()}.zip`);
          this.setStatus(`${order.length} grup için ayrı PDF içeren zip indirildi.`);
        } else {
          const imgs = await this.capture("PDF oluşturuluyor", sheets);
          this.pdfOf(imgs).save(`personel_albumu_${fileStamp()}.pdf`);
          this.setStatus(`PDF indirildi — ${imgs.length} sayfa.`);
        }
        this.c.audit.log("Dışa aktarma", `Personel albümü PDF: ${this.recs.length} kişi (kapsam: ${this.o.scope}, gruplama: ${this.o.group})`);
      } catch (err) {
        console.error(err);
        this.setStatus("PDF oluşturulurken hata: " + err.message, true);
      } finally {
        this.busy(false);
      }
    }
    async print() {
      const sheets = [...this.stage.querySelectorAll(".sheet")];
      if (!sheets.length) return toast("Önce albümde kayıt olmalı", "err");
      this.busy(true);
      try {
        const imgs = await this.capture("Yazdırmaya hazırlanıyor", sheets);
        // Uygulama (WebView2) yeni pencere açmayı engeller: gizli iframe ile aynı pencerede yazdır
        document.getElementById("alPrintFrame")?.remove();
        const fr = document.createElement("iframe");
        fr.id = "alPrintFrame";
        fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
        document.body.appendChild(fr);
        const w = fr.contentWindow;
        w.document.open();
        w.document.write(`<!DOCTYPE html><html><head><title>Personel Albümü</title><style>*{margin:0;padding:0;box-sizing:border-box}@page{size:A4;margin:0}img{width:210mm;height:297mm;display:block;object-fit:contain;page-break-after:always}img:last-child{page-break-after:auto}</style></head><body>${imgs.map((x) => `<img src="${x}">`).join("")}</body></html>`);
        w.document.close();
        this.setStatus(`Yazdırma hazır — ${imgs.length} sayfa.`);
        await new Promise((r) => setTimeout(r, 600));
        w.focus();
        w.print();
        setTimeout(() => fr.remove(), 60000);
        this.c.audit.log("Dışa aktarma", `Personel albümü yazdırıldı: ${this.recs.length} kişi`);
      } catch (err) {
        console.error(err);
        this.setStatus("Yazdırma hazırlanırken hata: " + err.message, true);
      } finally {
        this.busy(false);
      }
    }
  };

