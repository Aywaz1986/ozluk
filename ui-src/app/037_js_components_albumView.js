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
      this.af = (() => {
        try {
          return { head: "", name: "", body: "", sh: 100, sn: 100, sb: 100, ...JSON.parse(localStorage.getItem(ALB_FONT_KEY)) };
        } catch {
          return { head: "", name: "", body: "", sh: 100, sn: 100, sb: 100 };
        }
      })();
      this.o = { scope: "aktif", group: "bolum", per: 8, duplex: false, pdf: "single", badge: true, fields: new Set(DEFAULT_ON) };
      ctx.bus.on("db:changed", () => {
        this.photos.clear();
        if (this.active) this.load();
      });
      ctx.bus.on("db:replaced", () => {
        this.photos.clear();
        this.over.clear();
        this.merge = {};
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
      this.root.innerHTML = `<div class="albtool ft-form">
      <label>Kapsam ${sel("alScope", scopes, o.scope)}</label><label>Gruplama ${sel("alGroup", this.groupOptions(), o.group)}</label>
      <label>Sayfa başına kart ${sel("alPer", [[4, "4 (çok büyük)"], [6, "6 (büyük)"], [8, "8"], [10, "10"], [12, "12"], [14, "14 (küçük)"]], o.per)}</label>
      <label>Varsayılan fotoğraf (isteğe bağlı)<input type="file" id="alDef" accept="image/*"></label>
      <label class="chk-label" style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="alDup" ${o.duplex ? "checked" : ""}> Çift taraflı yazdırmaya uygun (gerekirse boş sayfa ekle)</label>
      <label>PDF dışa aktarma ${sel("alPdf", [["single", "Tek PDF (tüm gruplar)"], ["perGroup", "Grup başına ayrı PDF (.zip)"]], o.pdf)}</label>
      <button class="btn btn-primary" id="alPdfBtn" data-a="pdf" type="button">PDF’e aktar</button><button class="btn" data-a="print" type="button">Yazdır (tarayıcı)</button></div>
      <div class="albstat" id="alStat"></div><div class="albprog" id="alProg" hidden><i></i></div>
      <div class="albpanel"><span class="fields-title">Kartta gösterilecek alanlar (hassas alanlar albümde kullanılamaz)</span><div class="fields-list">
        <label class="field-chk"><input type="checkbox" id="alBadge" ${o.badge ? "checked" : ""}> Bölüm etiketi</label>
        ${this.fieldList().map((f) => `<label class="field-chk"><input type="checkbox" data-fld="${f.k}" ${o.fields.has(f.k) ? "checked" : ""}> ${esc(f.l)}</label>`).join("")}</div></div>
      <div class="albpanel"><span class="fields-title">Albüm çıktı yazı tipleri ve boyutları <span class="muted sm">(yalnızca albüm önizlemesini, PDF ve yazdırmayı etkiler; Ayarlar’daki yazı ayarlarından bağımsızdır)</span></span>
        <div class="albfonts">${[["alFH", "Bölüm başlığı", "head", "sh", "Georgia"], ["alFN", "Ad soyad", "name", "sn", "Georgia"], ["alFB", "Bilgi satırları ve etiket", "body", "sb", "Arayüz yazı tipi"]].map(([id, l, k, sk, d]) => `<div class="affont"><b>${l}</b><input class="inp ft-form" id="${id}" list="alFontList" placeholder="${d} (varsayılan)" value="${esc(this.af[k])}" autocomplete="off"><div class="afsize"><input type="range" min="50" max="250" step="5" data-afs="${sk}" value="${this.af[sk]}"><input type="number" class="inp ft-form" min="50" max="250" step="5" data-afn="${sk}" value="${this.af[sk]}"><span>%</span></div></div>`).join("")}
        <datalist id="alFontList">${[...new Set([...ALB_FONTS, ...(this.localFonts || [])])].map((f) => `<option value="${esc(f)}">`).join("")}</datalist>
        <div class="flex gap-2 flex-wrap"><button class="btn btn-sm" data-a="localfonts" type="button">Bilgisayardaki fontları yükle${this.localFonts ? ` (${this.localFonts.length})` : ""}</button><button class="btn btn-sm" data-a="fontreset" type="button">Varsayılana dön</button></div></div></div>
      <div class="albpanel" id="alMerge" hidden></div><div class="stage" id="alStage"></div>`;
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
      bar.innerHTML = `<button type="button" class="btn btn-sm" data-pg="tog" title="Ayar panelini göster/gizle">▾ Ayarlar</button><span class="sp"></span><button type="button" class="btn btn-sm" data-pg="first" title="İlk sayfa">⏮</button><button type="button" class="btn btn-sm" data-pg="prev" title="Önceki sayfa">◀</button><span class="pginfo" id="alPg">Sayfa –</span><button type="button" class="btn btn-sm" data-pg="next" title="Sonraki sayfa">▶</button><button type="button" class="btn btn-sm" data-pg="last" title="Son sayfa">⏭</button>`;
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
      const fit = () => {
        const w = stage.clientWidth - 52, z = Math.max(0.45, Math.min(1, w / (210 * 96 / 25.4)));
        this.root.style.setProperty("--pz", String(Math.round(z * 100) / 100));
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
          b.textContent = h ? "▸ Ayarlar" : "▾ Ayarlar";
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
      const o = this.o, fl = this.fieldList().filter((f) => o.fields.has(f.k)), inc = this.merge;
      const root = (n) => {
        let c = n;
        const seen = /* @__PURE__ */ new Set();
        while (inc[c] && inc[c] !== c && !seen.has(c)) {
          seen.add(c);
          c = inc[c];
        }
        return c;
      };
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
    mergePanel(names) {
      this._pm = null;
      const el = this.root.querySelector("#alMerge");
      if (this.o.group === "none" || names.length < 2) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      el.innerHTML = `<span class="fields-title">Grupları birleştir — her grup için hangi grubun albümüne dahil olacağını seçin (zincirleme çalışır). “Albüme dahil etme” seçilen grup (ve ona bağlanan gruplar) albümde, PDF’de ve yazdırmada yer almaz.</span><div class="merge-list">${names.map((v) => {
        const cur = this.merge[v] || v;
        return `<label class="merge-row"><span class="merge-raw"><b>${esc(this.gShort(v))}</b> <span class="muted sm">${this.cnt?.[v] ? "(" + this.cnt[v] + " kişi)" : "(personel yok)"}</span></span><select class="merge-input" data-raw="${esc(v)}">${this.mergeTargets(names, v, cur)}</select></label>`;
      }).join("")}</div>`;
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
      for (const k of Object.keys(this.merge)) if (!raws.includes(k)) delete this.merge[k];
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
      const names = Object.keys(groups).sort((a, b) => a.localeCompare(b, "tr"));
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
          <div class="grid" style="grid-template-rows:repeat(${rowsN},1fr)">${list.slice(i, i + per).map((r) => this.card(r, mm, false)).join("")}</div></div>`;
        }
        if (o.duplex && total % 2) html += `<div class="sheet blank-sheet" data-group="${esc(g)}"><div class="blank-note">Bu sayfa bilerek boş bırakılmıştır<br>(çift taraflı yazdırma için)</div></div>`;
      }
      stage.innerHTML = html;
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
        const cards = [...sh.querySelectorAll(".card")];
        const k0 = +sh.dataset.k;
        const rows = cards.map((c) => c.querySelector(".card-rows"));
        rows.forEach((r) => r.classList.remove("compact"));
        // 1) tercih: alt alta, okunur alt sınıra kadar küçült
        if (shrink(cards, k0, Math.min(k0, 0.62))) continue;
        // 2) sığmıyorsa tüm sayfada yan yana (sarmalı) düzen
        rows.forEach((r) => r.classList.add("compact"));
        shrink(cards, k0, 0.42);
      }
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
        this.merge = {};
        this.load();
      } else if (t.id === "alGroup") {
        o.group = t.value;
        this.merge = {};
        this.render();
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
      } else if (t.classList.contains("merge-input")) {
        this.merge[t.dataset.raw] = t.value;
        this.render();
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
      const b = e.target.closest("[data-a]");
      if (!b) return;
      if (b.dataset.a === "pdf") this.exportPdf();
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
        const imgs = await this.capture("Yazdırmaya hazırlanıyor", sheets), w = window.open("", "_blank");
        if (!w) return this.setStatus("Yazdırma penceresi açılamadı — açılır pencere engelleyiciyi kontrol edin.", true);
        w.document.open();
        w.document.write(`<!DOCTYPE html><html><head><title>Personel Albümü</title><style>*{margin:0;padding:0;box-sizing:border-box}@page{size:A4;margin:0}img{width:210mm;height:297mm;display:block;object-fit:contain;page-break-after:always}img:last-child{page-break-after:auto}</style></head><body>${imgs.map((s) => `<img src="${s}">`).join("")}</body></html>`);
        w.document.close();
        this.setStatus(`Yazdırma penceresi hazır — ${imgs.length} sayfa.`);
        setTimeout(() => {
          try {
            w.focus();
            w.print();
          } catch {
          }
        }, 450);
        this.c.audit.log("Dışa aktarma", `Personel albümü yazdırıldı: ${this.recs.length} kişi`);
      } catch (err) {
        console.error(err);
        this.setStatus("Yazdırma hazırlanırken hata: " + err.message, true);
      } finally {
        this.busy(false);
      }
    }
  };

