  // src/js/components/personelTable.js
  var PersonelTable = class {
    constructor(ctx) {
      this.c = ctx;
      this.root = null;
      this.active = false;
      this.sel = /* @__PURE__ */ new Set();
      const { bus } = ctx;
      const again = () => this.active && this.refresh();
      bus.on("db:changed", again);
      bus.on("db:replaced", () => {
        this.sel.clear();
        again();
      });
      bus.on("bulk:done", () => {
        this.sel.clear();
        again();
      });
      bus.on("state", ({ keys }) => {
        if (keys.some((k) => ["filters", "query"].includes(k))) this.sel.clear();
        if (this.active && keys.some((k) => ["filters", "query", "sort", "page", "pageSize", "cols"].includes(k))) this.refresh(keys.some((k) => ["filters", "cols"].includes(k)), keys.includes("cols") && !keys.some((k) => ["filters", "query", "sort", "page", "pageSize"].includes(k)));
      });
      document.addEventListener("click", (e) => {
        // İşaretleme sonrası araç çubuğu yeniden çizilir; hedef DOM'dan düşmüş olabilir, bu "dışarı tıklama" sayılmaz
        if (this.root && e.target.isConnected && !e.target.closest(".colpick")) {
          this._colAcik = false;
          this.root.querySelector(".colmenu")?.classList.add("hidden");
        }
      });
    }
    mount(el) {
      this.root = document.createElement("div");
      this.root.className = "host";
      el.replaceChildren(this.root);
      el = this.root;
      this.active = true;
      el.innerHTML = `<div class="pane"><div class="tbar" id="tbar"></div><div class="advp hidden" id="advp"></div><div class="chips" id="chips"></div><div class="selbar hidden" id="selbar"></div>
      <div class="twrap ft-tablo" id="twrap" tabindex="0"></div><div class="pager" id="pager"></div></div>`;
      el.addEventListener("click", (e) => this.onClick(e));
      el.addEventListener("change", (e) => this.onChange(e));
      this.saved = new SavedFilters(this.c, { onApply: () => this.adv.sync(), onChange: () => this.renderBar() });
      this.cf = new ColumnFilter(this.c);
      this.adv = new AdvancedFilter(this.c, el.querySelector("#advp"), { onSave: () => this.saved.saveCurrent() });
      this.refresh(true);
    }
    unmount() {
      this.active = false;
      this.pick?.destroy();
    }
    // Sabit sütunlar + organizasyon sütunları (yol ve seviye bazlı; seviye adları ayarlardan gelir)
    allColumns() {
      return [...COLUMNS, ...orgColumns(this.c.org)];
    }
    refresh(toolbar = true, koru = false) {
      const { store, org } = this.c, fo = store.get("filters").org;
      if (typeof fo === "number" && !org.get(fo)) {
        store.set({ filters: { ...store.get("filters"), org: void 0 } });
        return;
      }
      // Sütunlar menüsünde işaretleme yapınca araç çubuğu yeniden çizilir; menünün ve tablonun kaydırma konumu başa atlamasın
      const cm = this.root.querySelector(".colmenu"), tw = this.root.querySelector("#twrap");
      const kon = { cm: cm?.scrollTop || 0, ty: tw?.scrollTop || 0, tx: tw?.scrollLeft || 0 };
      if (toolbar) this.renderBar();
      this.renderChips();
      this.renderTable();
      const cm2 = this.root.querySelector(".colmenu"), tw2 = this.root.querySelector("#twrap");
      if (cm2 && !cm2.classList.contains("hidden")) cm2.scrollTop = kon.cm;
      if (tw2) {
        tw2.scrollLeft = kon.tx;
        if (koru) tw2.scrollTop = kon.ty;
      }
    }
    renderBar() {
      const { store, repo, org } = this.c;
      const f = store.get("filters");
      const cols = store.get("cols");
      const tree = org.size > 0;
      const opt = (list, cur, all) => `<option value="">${all}</option>${list.map((v) => `<option value="${esc(v)}" ${cur === v ? "selected" : ""}>${esc(v)}</option>`).join("")}`;
      this.root.querySelector("#tbar").innerHTML = `
      ${tree ? '<div class="fl2 ft-form">Bölüm<div id="orgFilter"></div></div>' : `<label class="fl2 ft-form">Bölüm <select class="sel ft-form" data-f="bolum">${opt([...repo.distinct("bolum"), NONE_BOLUM], f.bolum, "Tümü")}</select></label>`}
      ${FIELD_MAP.unvan ? `<label class="fl2 ft-form">Unvan <select class="sel ft-form" data-f="unvan">${opt([...repo.distinct("unvan"), NONE_BOLUM], f.unvan, "Tümü")}</select></label>` : ""}
      <label class="fl2 ft-form">Durum <select class="sel ft-form" data-f="durum">
        ${[["aktif", "Aktif (varsayılan)"], ["ayrilan", "Ayrılan"], ["hepsi", "Tümü (ayrılanlar dahil)"], ...this.c.sgroups.list().map((g) => ["grp:" + g.id, g.ad])].map(([v, l]) => `<option value="${esc(v)}" ${(f.durum || "aktif") === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
      ${FIELD_MAP.masraf_yeri ? `<label class="fl2 ft-form">Masraf yeri <select class="sel ft-form" data-f="masrafYeri">${opt([...repo.distinct("masraf_yeri"), NONE_BOLUM], f.masrafYeri, "Tümü")}</select></label>` : ""}
      <div class="grow"></div>
      <button class="btn" data-act="savedf" type="button">Kayıtlı filtreler${this.saved.list().length ? ` (${this.saved.list().length})` : ""}</button>
      <button class="btn" data-act="advtoggle" type="button">Detaylı filtre${(f.adv || []).length ? ` (${f.adv.length})` : ""}</button>
      <div class="colpick relative">
        <button class="btn" data-act="colmenu" type="button">Sütunlar (${cols.length})</button>
        <div class="colmenu${this._colAcik ? "" : " hidden"}">${this.allColumns().map((c) => `<label class="colopt"><input type="checkbox" data-col="${c.k}" ${cols.includes(c.k) ? "checked" : ""}> ${esc(c.l)}${c.s ? ' <span class="muted xs">(hassas)</span>' : ""}</label>`).join("")}
          <button class="btn btn-sm mt-2" data-act="colreset" type="button">Varsayılan sütunlar</button></div>
      </div>
      <button class="btn btn-primary" data-act="new" data-need="edit" type="button">Yeni personel</button>`;
      this.pick?.destroy();
      this.pick = null;
      if (tree) this.pick = new OrgPicker(this.c, this.root.querySelector("#orgFilter"), { value: f.org ?? null, allLabel: "Tümü", unassigned: true, counts: true, subtreeHint: true, onChange: (v) => {
        const nf = { ...store.get("filters") };
        if (v == null) delete nf.org;
        else nf.org = v;
        delete nf.bolum;
        store.set({ filters: nf, page: 1 });
      } });
    }
    renderChips() {
      const { store } = this.c;
      const f = store.get("filters");
      const chips = [];
      const map = { msb: (v) => ({ dolan: "MSB süresi dolmuş", yakin: `MSB süresi ${RULES.msbGun} gün içinde dolacak`, eksik: "MSB tarihi girilmemiş", noyok: "MSB numarası girilmemiş" })[v], klerans: () => "Klerans sahibi", kayit: (v) => ({ bekliyor: "Bilgi bekleniyor", tamam: "Kayıt tamamlanmış" })[v], vize: () => "Aktif vize kaydı olan", kalite: (v) => ({ tcyok: "TC kimlik no girilmemiş", tcgecersiz: "TC kimlik no geçersiz", fotoyok: "Fotoğrafı yok", nedenyok: "Ayrılış nedeni girilmemiş" })[v] };
      for (const k of Object.keys(map)) if (f[k]) chips.push(`<button class="chip" data-act="rmchip" data-k="${k}" type="button">${map[k](f[k])} ×</button>`);
      const { org } = this.c;
      for (const [k, h] of Object.entries(f.hf || {})) {
        const n = (h.list || []).length, ad = (h.list || []).slice(0, 2).join(", ") + (n > 2 ? ` +${n - 2}` : "") + (h.bos ? (n ? ", " : "") + "(Boş)" : "");
        chips.push(`<button class="chip" data-act="rmhf" data-k="${esc(k)}" type="button">${esc(FIELD_MAP[k]?.l || k)}: ${esc(ad)} ×</button>`);
      }
      (f.adv || []).filter(advActive).forEach((c, i) => chips.push(`<button class="chip" data-act="rmadv" data-i="${i}" type="button">${esc(opLabel(c))} ×</button>`));
      if (f.tk && FIELD_MAP[f.tk]) chips.push(`<button class="chip" data-act="rmchip" data-k="tk" type="button">${esc(FIELD_MAP[f.tk].l)}: ${f.tkm === "dolan" ? "süresi dolmuş" : (TAKIP[f.tk] || "") + " gün içinde dolacak"} ×</button>`);
      if (f.ek && FIELD_MAP[f.ek]) chips.push(`<button class="chip" data-act="rmchip" data-k="ek" type="button">${esc(FIELD_MAP[f.ek].l)}: ${esc(f.ekv)} ×</button>`);
      if (f.org != null) chips.push(`<button class="chip" data-act="rmchip" data-k="org" type="button">Bölüm: ${f.org === "none" ? "şemaya bağlı olmayanlar" : esc(org.pathText(f.org)) + " (ve altı)"} ×</button>`);
      if (f.bolum && org.size > 0) chips.push(`<button class="chip" data-act="rmchip" data-k="bolum" type="button">Bölüm metni: ${esc(f.bolum)} ×</button>`);
      if (store.get("query")) chips.push(`<button class="chip" data-act="rmq" type="button">Arama: “${esc(store.get("query"))}” ×</button>`);
      const el = this.root.querySelector("#chips");
      el.innerHTML = chips.join("");
      el.classList.toggle("hidden", !chips.length);
    }
    cell(k, r) {
      const { mask, org } = this.c;
      if (k === "org_yolu") {
        if (r.org_id != null && org.get(r.org_id)) return org.pathNames(r.org_id).map(esc).join('<span class="sep2"> › </span>');
        return r.bolum ? `<span class="muted">${esc(r.bolum)}</span> <span class="tag t-amb">şemada değil</span>` : "";
      }
      if (/^org_s\d$/.test(k)) {
        if (r.org_id == null || !org.get(r.org_id)) return "";
        return esc(org.pathNames(r.org_id)[+k.slice(5)] || "");
      }
      const v = r[k];
      const f = FIELD_MAP[k];
      if (k === "durum") return r.durum === "ayrilan" ? '<span class="badge b-off">Ayrıldı</span>' : '<span class="badge b-on">Aktif</span>';
      if (f?.s) return mask.enabled ? v ? '<span class="mk">••••••</span>' : "" : esc(v);
      if (f?.t === "date") {
        if (k === "msb_st" && v && !r.ayrilis_tarihi) {
          const d = daysBetween(todayIso(), v);
          if (d < 0) return `<span class="tag t-red">${fmtDate(v)}</span>`;
          if (d <= RULES.msbGun) return `<span class="tag t-amb">${fmtDate(v)}</span>`;
        }
        if (TAKIP[k] && v && !r.ayrilis_tarihi) {
          const d = daysBetween(todayIso(), v);
          if (d < 0) return `<span class="tag t-red">${fmtDate(v)}</span>`;
          if (d <= TAKIP[k]) return `<span class="tag t-amb">${fmtDate(v)}</span>`;
        }
        return fmtDate(v);
      }
      return esc(k === "gsm_no" ? fmtPhone(v) : v);
    }
    renderTable() {
      const { store, repo } = this.c;
      this.cf.close();
      const q = { filters: { ...store.get("filters"), q: store.get("query") }, sort: store.get("sort"), page: store.get("page"), pageSize: store.get("pageSize") };
      let res = repo.list(q);
      const pages = Math.max(1, Math.ceil(res.total / q.pageSize));
      if (q.page > pages) {
        store.set({ page: pages });
        return;
      }
      const cols = this.allColumns().filter((c) => store.get("cols").includes(c.k));
      const sort = q.sort;
      const wrap = this.root.querySelector("#twrap");
      // Sütun türü veriye göre: sayfadaki en uzun metin 42 karakteri aşıyorsa satır kaydırmalı, aksi halde tek satır
      const kind = {};
      for (const c of cols) {
        let mx = 0;
        for (const r of res.rows) mx = Math.max(mx, String(this.cell(c.k, r)).replace(/<[^>]*>/g, "").length);
        kind[c.k] = mx > 42 ? "wr" : "nw";
      }
      if (!res.total) {
        const empty2 = repo.d.count() === 0;
        wrap.innerHTML = `<div class="empty">${empty2 ? '<p class="ft-baslik">Henüz personel kaydı yok</p><p>Excel, CSV veya başka bir SQLite dosyasından içe aktarabilir ya da tek tek ekleyebilirsiniz.</p><div class="flex gap-2 justify-center mt-3"><button class="btn btn-primary" data-act="import" data-need="import" type="button">İçe aktar</button><button class="btn" data-act="new" data-need="edit" type="button">Yeni personel</button></div>' : '<p class="ft-baslik">Eşleşen kayıt yok</p><p>Arama veya filtreleri değiştirin.</p><button class="btn mt-3" data-act="clear" type="button">Filtreleri temizle</button>'}</div>`;
      } else {
        wrap.innerHTML = `<table class="grid-t pt-c"><thead><tr><th class="selc" data-need="bulk"><input type="checkbox" data-selpage aria-label="Bu sayfadaki tümünü seç" ${res.rows.length && res.rows.every((r) => this.sel.has(r.id)) ? "checked" : ""}></th>${cols.map((c) => `<th data-sort="${c.k}" aria-sort="${sort.col === c.k ? sort.dir === "desc" ? "descending" : "ascending" : "none"}" tabindex="0">${esc(c.l)}<span class="sortmark">${sort.col === c.k ? sort.dir === "desc" ? "▼" : "▲" : ""}</span>${this.cf.menuVar(c.k) ? `<button class="hfb${this.cf.aktif(c.k) ? " on" : ""}" type="button" data-hf="${c.k}" aria-haspopup="true" aria-label="${esc(c.l)}: sırala ve filtrele" title="${this.cf.aktif(c.k) ? "Filtre uygulanmış — " : ""}Sırala ve filtrele">▾</button>` : ""}</th>`).join("")}</tr></thead>
        <tbody>${res.rows.map((r) => `<tr data-id="${r.id}" tabindex="0" class="${this.sel.has(r.id) ? "sel" : ""}"><td class="selc" data-need="bulk"><input type="checkbox" data-sel="${r.id}" aria-label="Seç" ${this.sel.has(r.id) ? "checked" : ""}></td>${cols.map((c) => `<td class="${kind[c.k]}">${this.cell(c.k, r)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      }
      const from = res.total ? (q.page - 1) * q.pageSize + 1 : 0, to = Math.min(res.total, q.page * q.pageSize);
      const pg = [];
      for (let p = Math.max(1, q.page - 2); p <= Math.min(pages, q.page + 2); p++) pg.push(p);
      this.root.querySelector("#pager").innerHTML = `<span>${from}–${to} / ${res.total} kayıt</span><div class="grow"></div>
      <label class="fl2 ft-form">Sayfa başına <select class="sel ft-form" data-ps>${[25, 50, 100, 250].map((n) => `<option ${n === q.pageSize ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <button class="btn btn-sm" data-pg="${q.page - 1}" ${q.page <= 1 ? "disabled" : ""} type="button">Önceki</button>
      ${pg.map((p) => `<button class="btn btn-sm ${p === q.page ? "btn-primary" : ""}" data-pg="${p}" type="button">${p}</button>`).join("")}
      <button class="btn btn-sm" data-pg="${q.page + 1}" ${q.page >= pages ? "disabled" : ""} type="button">Sonraki</button>`;
      this.pageIds = res.rows.map((r) => r.id);
      this.renderSel(res.total);
      store.set({ total: res.total });
    }
    // Seçim şeridi: seçili sayısı, filtredeki tümünü seçme, toplu düzenleme
    renderSel(total = this.c.store.get("total")) {
      const el = this.root.querySelector("#selbar");
      if (!el) return;
      const n = this.sel.size;
      el.classList.toggle("hidden", !n);
      if (!n) {
        el.innerHTML = "";
        return;
      }
      el.innerHTML = `<b>${n}</b> kişi seçili <button class="btn btn-sm" data-act="bulk" data-need="bulk" type="button">Toplu düzenle…</button><button class="btn btn-sm" data-act="album" type="button">Albüm oluştur</button><button class="btn btn-sm" data-act="bulkout" type="button">Toplu çıktı…</button><button class="btn btn-sm" data-act="belgezip" data-need="reveal" type="button">Belgeleri indir (.zip)</button>${n < total ? `<button class="btn btn-sm" data-act="selall" type="button">Filtredeki ${total} kaydın tümünü seç</button>` : ""}<button class="btn btn-sm" data-act="selclear" type="button">Seçimi temizle</button>`;
    }
    onClick(e) {
      const { store, bus } = this.c;
      const t = e.target;
      const hb = t.closest("[data-hf]");
      if (hb) {
        this.cf.open(hb.dataset.hf, hb, this.allColumns().find((c) => c.k === hb.dataset.hf)?.l);
        return;
      }
      const th = t.closest("[data-sort]");
      if (th) {
        const s = store.get("sort");
        store.set({ sort: { col: th.dataset.sort, dir: s.col === th.dataset.sort && s.dir === "asc" ? "desc" : "asc" }, page: 1 });
        return;
      }
      const pg = t.closest("[data-pg]");
      if (pg && !pg.disabled) {
        store.set({ page: +pg.dataset.pg });
        this.root.querySelector("#twrap").scrollTop = 0;
        return;
      }
      if (t.closest(".selc")) {
        const one = t.closest("[data-sel]"), pg2 = t.closest("[data-selpage]");
        if (one) {
          const id = +one.dataset.sel;
          one.checked ? this.sel.add(id) : this.sel.delete(id);
          one.closest("tr").classList.toggle("sel", one.checked);
        } else if (pg2) {
          for (const id of this.pageIds || []) pg2.checked ? this.sel.add(id) : this.sel.delete(id);
          this.renderTable();
          return;
        }
        this.renderSel();
        return;
      }
      const tr = t.closest("tr[data-id]");
      if (tr) {
        bus.emit("personel:open", { id: +tr.dataset.id });
        return;
      }
      const a = t.closest("[data-act]");
      if (!a) return;
      const act = a.dataset.act;
      if (act === "colmenu") this._colAcik = !this.root.querySelector(".colmenu").classList.toggle("hidden");
      else if (act === "savedf") this.saved.open();
      else if (act === "advtoggle") this.adv.toggle();
      else if (act === "colreset") this.setCols([...DEFAULT_COLS]);
      else if (act === "new") bus.emit("personel:new");
      else if (act === "selclear") {
        this.sel.clear();
        this.renderTable();
      } else if (act === "selall") {
        const f = { ...store.get("filters"), q: store.get("query") };
        this.c.repo.listAll(f).forEach((r) => this.sel.add(r.id));
        this.renderTable();
      } else if (act === "bulk") bus.emit("ui:bulk", { ids: [...this.sel] });
      else if (act === "bulkout") bus.emit("ui:bulkout", { ids: [...this.sel] });
      else if (act === "belgezip") bus.emit("ui:belgeler", { ids: [...this.sel], tab: "dl" });
      else if (act === "album") store.set({ albumIds: [...this.sel], view: "album" });
      else if (act === "import") bus.emit("import:open");
      else if (act === "clear") {
        store.set({ filters: { durum: "aktif" }, query: "", page: 1 });
        this.adv.sync();
      } else if (act === "rmchip") {
        const f = { ...store.get("filters") };
        delete f[a.dataset.k];
        if (a.dataset.k === "ek") delete f.ekv;
        if (a.dataset.k === "tk") delete f.tkm;
        store.set({ filters: f, page: 1 });
      } else if (act === "rmhf") {
        const f = { ...store.get("filters"), hf: { ...store.get("filters").hf } };
        delete f.hf[a.dataset.k];
        if (!Object.keys(f.hf).length) delete f.hf;
        store.set({ filters: f, page: 1 });
      } else if (act === "rmadv") {
        const f = { ...store.get("filters") };
        const adv = (f.adv || []).filter(advActive);
        adv.splice(+a.dataset.i, 1);
        if (adv.length) f.adv = adv;
        else delete f.adv;
        store.set({ filters: f, page: 1 });
        this.adv.sync();
      } else if (act === "rmq") store.set({ query: "", page: 1 });
    }
    onChange(e) {
      const { store } = this.c;
      const t = e.target;
      if (t.dataset.f) {
        const f = { ...store.get("filters") };
        if (t.value && !(t.dataset.f === "durum" && t.value === "hepsi")) f[t.dataset.f] = t.value;
        else if (t.dataset.f === "durum") f.durum = "hepsi";
        else delete f[t.dataset.f];
        store.set({ filters: f, page: 1 });
      } else if ("ps" in t.dataset) {
        store.set({ pageSize: +t.value, page: 1 });
        localStorage.setItem("ozluk_pagesize", t.value);
      } else if (t.dataset.col) {
        const cur = new Set(store.get("cols"));
        t.checked ? cur.add(t.dataset.col) : cur.delete(t.dataset.col);
        if (!cur.size) {
          t.checked = true;
          return;
        }
        this.setCols(this.allColumns().map((c) => c.k).filter((k) => cur.has(k)), true);
      }
    }
    setCols(cols, keepMenu = false) {
      this.c.store.set({ cols });
      localStorage.setItem("ozluk_cols_v1", JSON.stringify(cols));
      if (keepMenu) {
        this._colAcik = true;
        this.root.querySelector(".colmenu")?.classList.remove("hidden");
      }
    }
  };

