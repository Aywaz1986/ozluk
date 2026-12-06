  // src/js/components/columnFilter.js — Sütun başlığı menüsü (Dilim 29): sıralama + değer listesiyle Excel tarzı filtre
  var ColumnFilter = class {
    constructor(ctx) {
      this.c = ctx;
      this.el = null;
      this.col = null;
      this.anchor = null;
      document.addEventListener("pointerdown", (e) => {
        if (this.el && !e.target.closest(".hfmenu") && !e.target.closest("[data-hf]")) this.close();
      });
      document.addEventListener("keydown", (e) => {
        if (this.el && e.key === "Escape") {
          const a = this.anchor;
          this.close();
          a?.focus?.();
        }
      });
      window.addEventListener("resize", () => this.close());
      ctx.bus.on("state", ({ keys }) => {
        if (keys.includes("view")) this.close();
      });
    }
    // Menüsü olan sütunlar: gerçek alanlar (fotoğraf ve ikili veri hariç), durum ve birim sütunları (yalnız sıralama)
    menuVar(col) {
      if (col === "durum" || /^org_/.test(col)) return true;
      return Object.hasOwn(FIELD_MAP, col) && FIELD_MAP[col].k !== "foto" && FIELD_MAP[col].t !== "blob";
    }
    aktif(col) {
      const f = this.c.store.get("filters");
      return col === "durum" ? f.durum === "aktif" || f.durum === "ayrilan" : !!f.hf?.[col];
    }
    kind(col) {
      const t = FIELD_MAP[col]?.t;
      return t === "int" || t === "num" ? "num" : t === "date" ? "date" : "text";
    }
    sortLabels(col) {
      const k = this.kind(col);
      return k === "num" ? ["Küçükten büyüğe sırala", "Büyükten küçüğe sırala"] : k === "date" ? ["Eskiden yeniye sırala", "Yeniden eskiye sırala"] : ["A → Z sırala", "Z → A sırala"];
    }
    // Menüdeki değer listesi: [{v, n, label}]; hassas alan maskeliyken değerler gösterilmez
    items(col) {
      if (col === "durum") return [{ v: "aktif", label: "Aktif" }, { v: "ayrilan", label: "Ayrılan" }];
      if (/^org_/.test(col) || !Object.hasOwn(FIELD_MAP, col)) return null;
      if (FIELD_MAP[col].s && this.c.mask.enabled) return null;
      const { store, repo } = this.c, kind = this.kind(col);
      const rows = repo.distinctN(col, { ...store.get("filters"), q: store.get("query") });
      const cmp = kind === "num" ? (a, b) => parseFloat(String(a.v).replace(",", ".")) - parseFloat(String(b.v).replace(",", ".")) || (a.v < b.v ? -1 : 1) : kind === "date" ? (a, b) => (a.v < b.v ? -1 : a.v > b.v ? 1 : 0) : (a, b) => { const x = trFold(a.v), y = trFold(b.v); return x < y ? -1 : x > y ? 1 : 0; };
      const val = rows.filter((r) => r.v !== "").sort(cmp), bos = rows.find((r) => r.v === "");
      const out = val.slice(0, 2000).map((r) => ({ v: r.v, n: r.n, label: kind === "date" ? fmtDate(r.v) : col === "gsm_no" ? fmtPhone(r.v) : r.v }));
      this.kesik = val.length > 2000;
      if (bos) out.push({ v: "", n: bos.n, label: "(Boş)" });
      return out;
    }
    open(col, anchor, label) {
      if (this.el && this.col === col) return this.close();
      this.close();
      const { store } = this.c;
      this.col = col;
      this.label = label;
      this.anchor = anchor;
      this.kesik = false;
      this.all = this.items(col);
      const f = store.get("filters");
      if (this.all) {
        if (col === "durum") this.chk = new Set(f.durum === "aktif" ? ["aktif"] : f.durum === "ayrilan" ? ["ayrilan"] : ["aktif", "ayrilan"]);
        else if (f.hf?.[col]) this.chk = new Set([...(f.hf[col].list || []).map(String), ...(f.hf[col].bos ? [""] : [])]);
        else this.chk = new Set(this.all.map((i) => i.v));
      }
      this.q = "";
      const el = this.el = document.createElement("div");
      el.className = "hfmenu";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-label", "Sütun menüsü");
      el.addEventListener("click", (e) => this.onClick(e));
      el.addEventListener("change", (e) => this.onChange(e));
      el.addEventListener("input", (e) => {
        if (e.target.matches(".hfq")) this.onSearch(e.target.value);
      });
      this.draw();
      document.body.appendChild(el);
      this.genislik();
      const r = anchor.getBoundingClientRect();
      el.style.left = Math.max(8, Math.min(r.left, innerWidth - el.offsetWidth - 8)) + "px";
      el.style.top = Math.min(r.bottom + 4, Math.max(8, innerHeight - el.offsetHeight - 8)) + "px";
      (el.querySelector(".hfq") || el.querySelector("button"))?.focus();
    }
    // Genişlik: kullanıcının daha önce sürükleyip ayarladığı değer, yoksa en uzun değere göre otomatik (270–560 px)
    genislik() {
      const el = this.el, max = Math.min(innerWidth - 16, 560);
      let w = 0;
      try { w = Number(localStorage.getItem("ozluk_hf_w")) || 0; } catch { w = 0; }
      if (!w) {
        el.classList.add("hfolc");
        el.style.width = "max-content";
        w = Math.max(270, Math.ceil(el.offsetWidth) + 18);
        el.classList.remove("hfolc");
      }
      w = Math.max(240, Math.min(w, max));
      el.style.width = w + "px";
      this.w0 = w;
      // Kenardan sürüklenerek genişletilirse değer hatırlanır
      el.addEventListener("pointerup", () => {
        const n = Math.round(el.getBoundingClientRect().width);
        if (Math.abs(n - this.w0) > 3) {
          this.w0 = n;
          try { localStorage.setItem("ozluk_hf_w", String(n)); } catch {}
        }
      });
    }
    close() {
      this.el?.remove();
      this.el = this.col = this.anchor = null;
    }
    visible() {
      const q = trFold(this.q.trim());
      return (this.all || []).filter((i) => !q || trFold(i.label).includes(q));
    }
    draw() {
      const col = this.col, s = this.c.store.get("sort"), [la, ld] = this.sortLabels(col);
      const on = (d) => (s.col === col && s.dir === d ? " ✓" : "");
      const ad = this.label || FIELD_MAP[col]?.l || "Sütun";
      this.el.dataset.col = col;
      const sortBtns = `<button class="hfi" type="button" data-hs="asc">↑ ${la}${on("asc")}</button><button class="hfi" type="button" data-hs="desc">↓ ${ld}${on("desc")}</button>`;
      let body = "";
      if (this.all) {
        const vis = this.visible(), allOn = vis.length && vis.every((i) => this.chk.has(i.v));
        body = `<hr><button class="hfi" type="button" data-hclear ${this.aktif(col) ? "" : "disabled"}>Bu sütunun filtresini temizle</button>
        ${col === "durum" ? "" : `<input class="inp hfq" type="search" placeholder="Değerlerde ara…" aria-label="Değerlerde ara" value="${esc(this.q)}">`}
        <div class="hflist" role="group" aria-label="Değerler">
          <label class="hfv"><input type="checkbox" data-hall ${allOn ? "checked" : ""}> <b>(Tümünü seç)</b></label>
          ${vis.map((i) => `<label class="hfv"><input type="checkbox" data-hv="${esc(i.v)}" ${this.chk.has(i.v) ? "checked" : ""}> <span class="hfl">${esc(i.label)}</span>${i.n != null ? ` <span class="muted xs">${i.n}</span>` : ""}</label>`).join("") || '<p class="muted sm">Eşleşen değer yok</p>'}
          ${this.kesik ? '<p class="muted xs">İlk 2000 değer gösteriliyor; aramayla daraltın.</p>' : ""}
        </div>
        <div class="hfact"><button class="btn btn-sm" type="button" data-hcancel>Vazgeç</button><button class="btn btn-sm btn-primary" type="button" data-hok ${this.chk.size ? "" : "disabled"}>Uygula</button></div>`;
      } else if (/^org_/.test(col)) body = '<p class="muted xs hfnote">Birim sütunları için sol taraftaki birim seçicisini kullanın.</p>';
      else body = '<p class="muted xs hfnote">Hassas alan gizli iken değer listesi gösterilmez; yalnız sıralama yapılabilir.</p>';
      const keep = this.el.querySelector(".hflist")?.scrollTop || 0;
      this.el.innerHTML = `<div class="hftitle">${esc(ad)}</div>${sortBtns}${body}`;
      const l = this.el.querySelector(".hflist");
      if (l) l.scrollTop = keep;
    }
    onSearch(v) {
      this.q = v;
      // Excel gibi: aramada eşleşenler işaretlenir, Uygula yalnız onları süzer
      this.chk = new Set((v.trim() ? this.visible() : this.all).map((i) => i.v));
      this.drawList();
    }
    drawList() {
      const q = this.el.querySelector(".hfq"), pos = q?.selectionStart, had = document.activeElement === q;
      this.draw();
      if (had) {
        const n = this.el.querySelector(".hfq");
        n.focus();
        n.setSelectionRange(pos, pos);
      }
    }
    onChange(e) {
      const t = e.target;
      if (t.matches("[data-hall]")) {
        for (const i of this.visible()) t.checked ? this.chk.add(i.v) : this.chk.delete(i.v);
        this.drawList();
      } else if (t.matches("[data-hv]")) {
        t.checked ? this.chk.add(t.dataset.hv) : this.chk.delete(t.dataset.hv);
        this.drawList();
      }
    }
    onClick(e) {
      const { store } = this.c, b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.hs) {
        store.set({ sort: { col: this.col, dir: b.dataset.hs }, page: 1 });
        this.close();
      } else if (b.hasAttribute("data-hclear")) this.apply(true);
      else if (b.hasAttribute("data-hcancel")) this.close();
      else if (b.hasAttribute("data-hok")) this.apply(false);
    }
    apply(temizle) {
      const { store } = this.c, col = this.col, f = { ...store.get("filters") };
      const sel = (this.all || []).filter((i) => this.chk.has(i.v));
      const hepsi = temizle || sel.length === (this.all || []).length;
      if (col === "durum") f.durum = hepsi || sel.length !== 1 ? "hepsi" : sel[0].v;
      else {
        const hf = { ...(f.hf || {}) };
        if (hepsi) delete hf[col];
        else hf[col] = { list: sel.filter((i) => i.v !== "").map((i) => i.v), bos: sel.some((i) => i.v === "") };
        if (Object.keys(hf).length) f.hf = hf;
        else delete f.hf;
      }
      this.close();
      store.set({ filters: f, page: 1 });
    }
  };
