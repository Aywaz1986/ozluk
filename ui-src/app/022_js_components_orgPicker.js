  // src/js/components/orgPicker.js
  var OrgPicker = class {
    // opts: { value, onChange, allLabel, unassigned:bool, counts:bool, subtreeHint:bool }
    constructor(ctx, host, opts) {
      this.c = ctx;
      this.host = host;
      this.o = { allLabel: "Tümü", unassigned: false, counts: false, ...opts };
      this.value = opts.value ?? null;
      this.exp = /* @__PURE__ */ new Set();
      this.q = "";
      this.isOpen = false;
      this.seeded = false;
      this.draw();
    }
    setValue(v) {
      this.value = v ?? null;
      this.draw();
    }
    label() {
      const org = this.c.org;
      if (this.value === "none") return "Şemaya bağlı olmayanlar";
      if (this.value != null && org.get(this.value)) return org.pathText(this.value) + (this.o.subtreeHint ? "  (ve altı)" : "");
      return this.o.allLabel;
    }
    draw() {
      this.host.innerHTML = `<div class="orgpick"><button type="button" class="orgpick-btn sel ft-form" aria-haspopup="listbox" aria-expanded="false" title="${esc(this.label())}"><span class="orgpick-val">${esc(this.label())}</span><span class="orgpick-ar">▾</span></button></div>`;
      this.btn = this.host.querySelector(".orgpick-btn");
      this.btn.addEventListener("click", () => this.isOpen ? this.close() : this.openPanel());
    }
    counts() {
      if (!this.o.counts) return null;
      const d = this.c.store.get("filters")?.durum || "hepsi", m = this.c.org.counts(), out = /* @__PURE__ */ new Map();
      for (const [id, c] of m) out.set(id, d === "aktif" ? c.aktifTotal : d === "ayrilan" ? c.total - c.aktifTotal : c.total);
      return out;
    }
    rowsHtml() {
      const org = this.c.org, cnt = this.counts(), q = trFold(this.q.trim()), rows = [];
      const cur = (id) => this.value === id ? " sel" : "";
      const n = (id) => cnt ? `<span class="orgcnt">${cnt.get(id) || ""}</span>` : "";
      rows.push(`<div class="orgpick-row${this.value == null ? " sel" : ""}" role="option" data-v=""><span class="orgname">${esc(this.o.allLabel)}</span></div>`);
      if (this.o.unassigned && !q) {
        const u = org.unassignedTotal();
        rows.push(`<div class="orgpick-row${cur("none")}" role="option" data-v="none"><span class="orgname">Şemaya bağlı olmayanlar</span><span class="orgcnt">${u || ""}</span></div>`);
      }
      if (q) {
        const hits = org.flat().filter((x) => trFold(org.pathText(x.node.id)).includes(q));
        if (!hits.length) rows.push('<div class="orgpick-empty muted">Eşleşen düğüm yok</div>');
        hits.slice(0, 80).forEach(({ node, depth }) => rows.push(`<div class="orgpick-row${cur(node.id)}" role="option" data-v="${node.id}"><span class="lvl lvl${Math.min(depth, 3)}">${esc(org.levelName(depth))}</span><span class="orgname">${esc(org.pathText(node.id))}</span>${n(node.id)}</div>`));
        return rows.join("");
      }
      const walk = (nd, d) => {
        const open = this.exp.has(nd.id);
        rows.push(`<div class="orgpick-row${cur(nd.id)}" role="option" data-v="${nd.id}" style="padding-left:${8 + d * 20}px"><button type="button" class="caret" data-caret="${nd.id}" tabindex="-1" aria-label="Aç/kapat">${nd.kids.length ? open ? "▾" : "▸" : ""}</button><span class="lvl lvl${Math.min(d, 3)}">${esc(org.levelName(d))}</span><span class="orgname lv${Math.min(d, 3)}">${esc(nd.ad)}</span>${n(nd.id)}</div>`);
        if (open) nd.kids.forEach((k) => walk(k, d + 1));
      };
      org.roots.forEach((r) => walk(r, 0));
      return rows.join("");
    }
    openPanel() {
      const org = this.c.org;
      org.load();
      if (!this.seeded) {
        this.seeded = true;
        org.roots.forEach((r2) => this.exp.add(r2.id));
      }
      if (typeof this.value === "number") {
        let n = org.parentOf(this.value);
        while (n) {
          this.exp.add(n.id);
          n = org.parentOf(n.id);
        }
      }
      const r = this.btn.getBoundingClientRect(), below = window.innerHeight - r.bottom - 12, up = below < 220 && r.top > below;
      const p = this.panel = document.createElement("div");
      p.className = "orgpick-panel ft-form";
      p.setAttribute("role", "listbox");
      p.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 380)) + "px";
      p.style.width = Math.max(r.width, 360) + "px";
      p.style.maxHeight = Math.max(200, Math.min(400, up ? r.top - 16 : below)) + "px";
      if (up) p.style.bottom = window.innerHeight - r.top + 4 + "px";
      else p.style.top = r.bottom + 4 + "px";
      p.innerHTML = '<input type="search" class="inp ft-form orgpick-q" placeholder="Ara: birim adı…" autocomplete="off"><div class="orgpick-list"></div>';
      document.body.appendChild(p);
      this.isOpen = true;
      this.btn.setAttribute("aria-expanded", "true");
      const list = p.querySelector(".orgpick-list"), q = p.querySelector(".orgpick-q");
      const paint = () => {
        list.innerHTML = this.rowsHtml();
      };
      paint();
      q.focus();
      q.addEventListener("input", () => {
        this.q = q.value;
        paint();
      });
      q.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const first = list.querySelector('[data-v]:not([data-v=""])') || list.querySelector("[data-v]");
          if (first) this.pick(first.dataset.v);
        }
      });
      p.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          this.close();
          this.btn.focus();
        }
      });
      p.addEventListener("click", (e) => {
        const car = e.target.closest("[data-caret]");
        if (car) {
          const id = +car.dataset.caret;
          this.exp.has(id) ? this.exp.delete(id) : this.exp.add(id);
          paint();
          e.stopPropagation();
          return;
        }
        const row = e.target.closest("[data-v]");
        if (row) this.pick(row.dataset.v);
      });
      this._out = (ev) => {
        if (!p.contains(ev.target) && !this.btn.contains(ev.target)) this.close();
      };
      const w0 = window.innerWidth, h0 = window.innerHeight, t0 = Date.now();
      this._rs = () => {
        if (Date.now() - t0 < 600 || Math.abs(window.innerWidth - w0) + Math.abs(window.innerHeight - h0) < 4) return;
        this.close();
      };
      document.addEventListener("mousedown", this._out, true);
      window.addEventListener("resize", this._rs);
    }
    pick(v) {
      const val = v === "" ? null : v === "none" ? "none" : +v;
      this.close();
      this.value = val;
      this.draw();
      this.o.onChange?.(val);
    }
    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.q = "";
      this.panel?.remove();
      this.panel = null;
      this.btn?.setAttribute("aria-expanded", "false");
      document.removeEventListener("mousedown", this._out, true);
      window.removeEventListener("resize", this._rs);
    }
    destroy() {
      this.close();
    }
  };

