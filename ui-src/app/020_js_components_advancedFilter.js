  // src/js/components/advancedFilter.js
  var kind = (f) => f.t === "date" ? "date" : f.t === "int" || f.t === "num" ? "num" : "text";
  var opLabel = (c) => {
    const f = FIELD_MAP[c.k];
    if (!f) return "";
    const v = c.op === "aralik" ? `${c.v || "…"} – ${c.v2 || "…"}` : c.op === "biri" ? (c.list || []).join(", ") : c.op === "bos" ? "boş" : c.op === "dolu" ? "dolu" : c.op === "esit" ? `= ${c.v}` : `“${c.v}” geçen`;
    return `${f.l}: ${v}`;
  };
  var advActive = (c) => c && FIELD_MAP[c.k] && (["bos", "dolu"].includes(c.op) || c.op === "aralik" && (c.v || c.v2) || c.op === "biri" && (c.list || []).length || ["icerir", "esit"].includes(c.op) && String(c.v || "").trim());
  var PRESETS = [["gsm_no", "Telefonu boş"], ["e_mail", "E-postası boş"], ["unvan", "Ünvanı boş"], ["dogum_tarihi", "Doğum tarihi boş"]];
  var AdvancedFilter = class {
    constructor(ctx, host, { onSave = null } = {}) {
      this.c = ctx;
      this.host = host;
      this.open = false;
      this.rows = [];
      this.onSave = onSave;
      this.push = debounce(() => this.apply(), 350);
      host.addEventListener("click", (e) => this.click(e));
      host.addEventListener("change", (e) => this.change(e));
      host.addEventListener("input", (e) => this.change(e));
    }
    fields() {
      const { mask } = this.c;
      return FIELDS.filter((f) => f.k !== "foto" && f.t !== "blob" && !(f.s && mask.enabled));
    }
    // maskeli hassas alanlar filtreyle sızdırılamasın
    pills(f) {
      if (kind(f) !== "text") return null;
      const o = f.t === "select" && f.o ? f.o : this.c.repo.distinct(f.k);
      return o.length && o.length <= 12 ? o : null;
    }
    // kayıtlı koşul → satır
    fromAdv(c) {
      const f = FIELD_MAP[c.k];
      if (!f) return null;
      if (c.op === "bos" || c.op === "dolu") return { k: c.k, mode: c.op, v: "", v2: "", list: [] };
      if (c.op === "esit" && this.pills(f)) return { k: c.k, mode: "val", v: "", v2: "", list: [c.v] };
      return { k: c.k, mode: "val", v: c.v || "", v2: c.v2 || "", list: [...c.list || []] };
    }
    // satır → depolanan koşul
    toAdv(r) {
      const f = FIELD_MAP[r.k];
      if (!f) return null;
      if (r.mode !== "val") return { k: r.k, op: r.mode };
      const kd = kind(f);
      if (kd !== "text") return { k: r.k, op: "aralik", v: r.v, v2: r.v2 };
      return this.pills(f) ? { k: r.k, op: "biri", list: r.list } : { k: r.k, op: "icerir", v: r.v };
    }
    sync() {
      if (this.open) {
        this.load();
        this.render();
      }
    }
    load() {
      this.rows = (this.c.store.get("filters").adv || []).map((c) => this.fromAdv(c)).filter(Boolean);
      if (!this.rows.length) this.rows = [this.blank()];
    }
    toggle() {
      this.open = !this.open;
      if (this.open) this.load();
      this.render();
    }
    blank() {
      return { k: "", mode: "val", v: "", v2: "", list: [] };
    }
    apply() {
      const { store } = this.c, adv = this.rows.map((r) => r.k && this.toAdv(r)).filter(advActive).map((c) => ({ ...c }));
      const f = { ...store.get("filters") };
      if (adv.length) f.adv = adv;
      else delete f.adv;
      store.set({ filters: f, page: 1 });
    }
    render() {
      this.host.classList.toggle("hidden", !this.open);
      if (!this.open) {
        this.host.innerHTML = "";
        return;
      }
      const fs = this.fields();
      const groups = [...TABS, { id: 0, l: "Diğer" }].map((t) => ({ t, list: fs.filter((f) => (f.tab || 0) === t.id || t.id === 0 && !TABS.some((x) => x.id === f.tab)) })).filter((g) => g.list.length);
      const used = new Set(this.rows.map((r) => r.k));
      const sel = (r) => `<select class="sel ft-form" data-adv="k"><option value="">Alan seçin…</option>${groups.map((g) => `<optgroup label="${esc(g.t.l)}">${g.list.map((f) => `<option value="${f.k}" ${f.k === r.k ? "selected" : ""} ${used.has(f.k) && f.k !== r.k ? "disabled" : ""}>${esc(f.l)}</option>`).join("")}</optgroup>`).join("")}</select>`;
      const row = (r, i) => {
        const f = FIELD_MAP[r.k];
        let val = '<span class="muted sm">Önce bir alan seçin</span>', seg = "";
        if (f) {
          const pl = this.pills(f), kd = kind(f);
          if (r.mode !== "val") val = `<span class="advtag">${r.mode === "bos" ? "Değeri boş olanlar" : "Değeri dolu olanlar"}</span>`;
          else if (pl) val = `<div class="advpills">${pl.map((o) => `<button type="button" class="pill ${r.list.includes(o) ? "on" : ""}" data-adv-pill="${esc(o)}" aria-pressed="${r.list.includes(o)}">${esc(o)}</button>`).join("")}</div>`;
          else if (kd === "text") val = `<input class="inp ft-form" data-adv="v" value="${esc(r.v)}" placeholder="İçinde şu geçsin…">`;
          else {
            const ty = kd === "date" ? "date" : "number";
            val = `<span class="advrange"><input class="inp ft-form" type="${ty}" data-adv="v" value="${esc(r.v)}" aria-label="En az / başlangıç"><span class="muted">–</span><input class="inp ft-form" type="${ty}" data-adv="v2" value="${esc(r.v2)}" aria-label="En çok / bitiş"></span>`;
          }
          seg = `<span class="advseg" role="group" aria-label="Boş / dolu"><button type="button" class="${r.mode === "bos" ? "on" : ""}" data-adv-mode="bos">Boş</button><button type="button" class="${r.mode === "dolu" ? "on" : ""}" data-adv-mode="dolu">Dolu</button></span>`;
        }
        return `<div class="advrow" data-i="${i}">${sel(r)}<div class="advval">${val}</div>${seg}<button class="btn btn-sm" data-adv-act="rm" type="button" aria-label="Koşulu kaldır">×</button></div>`;
      };
      const presets = PRESETS.filter(([k]) => FIELD_MAP[k] && !used.has(k));
      this.host.innerHTML = `<div class="advbox"><div class="advhead"><b>Detaylı filtre</b><span class="muted sm">Değer girdikçe liste anında güncellenir. Koşulların hepsi birlikte sağlanır.</span></div>
      ${presets.length ? `<div class="advpre"><span class="muted sm">Hızlı:</span>${presets.map(([k, l]) => `<button class="pill" type="button" data-adv-pre="${k}">${l}</button>`).join("")}</div>` : ""}
      ${this.rows.map(row).join("")}
      <div class="flex gap-2 mt-2 flex-wrap"><button class="btn btn-sm" data-adv-act="add" type="button">+ Alan ekle</button><div class="grow"></div>${this.onSave ? '<button class="btn btn-sm" data-adv-act="save" data-need="edit" type="button">Filtreyi kaydet…</button>' : ""}<button class="btn btn-sm" data-adv-act="clear" type="button">Temizle</button><button class="btn btn-sm" data-adv-act="close" type="button">Kapat</button></div></div>`;
    }
    rowOf(e) {
      const el = e.target.closest(".advrow");
      return el ? this.rows[+el.dataset.i] : null;
    }
    change(e) {
      const t = e.target, a = t.dataset.adv;
      if (!a) return;
      e.stopPropagation();
      const r = this.rowOf(e);
      if (!r) return;
      if (a === "k") {
        if (e.type !== "change") return;
        Object.assign(r, { k: t.value, mode: "val", v: "", v2: "", list: [] });
        this.render();
        this.apply();
      } else {
        r[a] = t.value;
        this.push();
      }
    }
    click(e) {
      const { store } = this.c, b = e.target.closest("[data-adv-act],[data-adv-pill],[data-adv-mode],[data-adv-pre]");
      if (!b) return;
      const r = this.rowOf(e);
      if (b.dataset.advPill != null && r) {
        const o = b.dataset.advPill, i = r.list.indexOf(o);
        if (i >= 0) r.list.splice(i, 1);
        else r.list.push(o);
        this.render();
        this.apply();
        return;
      }
      if (b.dataset.advMode && r) {
        r.mode = r.mode === b.dataset.advMode ? "val" : b.dataset.advMode;
        this.render();
        this.apply();
        return;
      }
      if (b.dataset.advPre) {
        const row = { k: b.dataset.advPre, mode: "bos", v: "", v2: "", list: [] };
        const e0 = this.rows.findIndex((x) => !x.k);
        if (e0 >= 0) this.rows[e0] = row;
        else this.rows.push(row);
        this.render();
        this.apply();
        return;
      }
      const a = b.dataset.advAct;
      if (a === "add") {
        if (!this.rows.some((x) => !x.k)) this.rows.push(this.blank());
        this.render();
      } else if (a === "rm") {
        const i = this.rows.indexOf(r);
        if (i >= 0) this.rows.splice(i, 1);
        if (!this.rows.length) this.rows.push(this.blank());
        this.render();
        this.apply();
      } else if (a === "close") {
        this.open = false;
        this.render();
      } else if (a === "clear") {
        this.rows = [this.blank()];
        const f = { ...store.get("filters") };
        delete f.adv;
        store.set({ filters: f, page: 1 });
        this.render();
      } else if (a === "save") this.onSave?.();
    }
  };

