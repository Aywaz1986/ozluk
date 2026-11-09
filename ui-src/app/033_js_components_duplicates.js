  // src/js/components/duplicates.js
  var empty = (v) => v == null || String(v).trim() === "";
  var DuplicateManager = class {
    constructor(ctx) {
      this.c = ctx;
    }
    open(key) {
      this.m = openModal({ title: "Mükerrer kayıtlar", width: 1100, content: '<div class="dupRoot"></div>', footer: '<button class="btn" data-a="close" type="button">Kapat</button>', onRequestClose: () => this.m.close() });
      this.root = this.m.body.querySelector(".dupRoot");
      this.cur = null;
      this.m.el.addEventListener("click", (e) => this.onClick(e));
      this.m.el.addEventListener("change", (e) => this.onChange(e));
      this.reload();
      if (key) {
        this.cur = this.groups.find((g) => g.key === key) || null;
        this.main = null;
        this.pick = {};
        this.render();
      }
    }
    reload() {
      this.groups = this.c.repo.duplicateGroups();
      if (this.cur && !this.groups.some((g) => g.key === this.cur.key)) this.cur = null;
      this.render();
    }
    render() {
      const { repo } = this.c;
      if (!this.groups.length) {
        this.root.innerHTML = '<p class="muted">Olası mükerrer kayıt bulunamadı.</p>';
        return;
      }
      const list = this.groups.map((g) => {
        const names = g.ids.map((i) => repo.get(i)).map((r) => `${esc(r.sicil_no)} ${esc(r.adi_soyadi)}`).join(" • ");
        return `<button class="dupitem ${this.cur?.key === g.key ? "on" : ""}" data-g="${g.key}" type="button"><span class="tag t-amb">${esc(g.reasons.join(", "))}</span> ${names}</button>`;
      }).join("");
      this.root.innerHTML = `<p class="muted sm">${this.groups.length} olası grup. Aynı ada sahip farklı kişiler olabilir; öyleyse “Mükerrer değil” deyin. Birleştirmede ana kayıt kalır, diğerleri silinir (eski hâlleri değişiklik geçmişine yazılır).</p>
      <div class="duplist">${list}</div>${this.cur ? this.compare() : '<p class="muted mt-3">Karşılaştırmak için bir grup seçin.</p>'}`;
    }
    compare() {
      const { repo } = this.c, recs = this.cur.ids.map((i) => repo.get(i));
      const main = this.main ?? recs[0].id;
      this.main = main;
      const mrec = recs.find((r) => r.id === main);
      const rows = FIELDS.filter((f) => !["foto"].includes(f.k)).map((f) => {
        const vals = recs.map((r) => r[f.k]);
        const distinct = new Set(vals.filter((v) => !empty(v)).map(String));
        const def = !empty(mrec[f.k]) ? mrec.id : recs.find((r) => !empty(r[f.k]))?.id ?? mrec.id;
        return { f, vals, distinct: distinct.size, def };
      });
      const show = rows.filter((r) => r.distinct > 1 || r.distinct === 1 && r.vals.some(empty));
      const same = rows.length - show.length;
      const txt = (f, v) => empty(v) ? '<span class="muted">—</span>' : f.s ? '<span class="muted">(hassas, gösterilmez)</span>' : esc(f.t === "date" ? fmtDate(v) : v);
      return `<div class="mt-3"><table class="grid-t mini dupcmp"><thead><tr><th>Alan</th>${recs.map((r) => `<th><label class="opt"><input type="radio" name="dupMain" value="${r.id}" ${r.id === main ? "checked" : ""}> Ana kayıt</label><div>${esc(r.sicil_no)} — ${esc(r.adi_soyadi)}</div><div class="muted sm">${r.durum === "ayrilan" ? "Ayrıldı" : "Aktif"}</div></th>`).join("")}</tr></thead>
      <tbody>${show.map(({ f, vals, def }) => `<tr><td>${esc(f.l)}</td>${recs.map((r, i) => `<td>${empty(vals[i]) || f.s ? txt(f, vals[i]) : `<label class="opt"><input type="radio" name="dv_${f.k}" value="${r.id}" ${(this.pick?.[f.k] ?? def) === r.id ? "checked" : ""}> ${txt(f, vals[i])}</label>`}</td>`).join("")}</tr>`).join("")}</tbody></table>
      <p class="muted sm">${same} alan her kayıtta aynı/boş olduğu için gösterilmedi. Hassas alanlarda ana kaydın değeri korunur; boşsa diğer kayıttaki dolu değer alınır. Fotoğraf ana kayıtta yoksa diğerinden alınır.</p>
      <div class="flex gap-2"><button class="btn btn-primary" data-a="merge" data-need="delete" type="button">Birleştir</button><button class="btn" data-a="ignore" type="button">Mükerrer değil</button></div></div>`;
    }
    onChange(e) {
      const t = e.target;
      if (t.name === "dupMain") {
        this.main = +t.value;
        this.pick = {};
        this.render();
      } else if (t.name?.startsWith("dv_")) {
        (this.pick || (this.pick = {}))[t.name.slice(3)] = +t.value;
      }
    }
    async onClick(e) {
      const b = e.target.closest("[data-g],[data-a]");
      if (!b) return;
      try {
        if (b.dataset.g) {
          this.cur = this.groups.find((g) => g.key === b.dataset.g);
          this.main = null;
          this.pick = {};
          this.render();
        } else if (b.dataset.a === "close") this.m.close();
        else if (b.dataset.a === "ignore") {
          this.c.repo.dupIgnore(this.cur.key);
          this.cur = null;
          this.reload();
          this.c.bus.emit("db:changed", {});
        } else if (b.dataset.a === "merge") await this.merge();
      } catch (err) {
        console.error(err);
        toast(err.message, "err");
      }
    }
    async merge() {
      const { repo } = this.c, recs = this.cur.ids.map((i) => repo.get(i)), main = recs.find((r2) => r2.id === this.main), others = recs.filter((r2) => r2.id !== main.id);
      const values = {};
      for (const f of FIELDS) {
        if (f.k === "foto") continue;
        const pick = this.pick?.[f.k];
        let v;
        if (pick != null && !f.s) v = recs.find((r2) => r2.id === pick)?.[f.k];
        else v = !empty(main[f.k]) ? main[f.k] : recs.find((r2) => !empty(r2[f.k]))?.[f.k];
        if (v != null) values[f.k] = v;
      }
      const photo = repo.getPhoto(main.id) ? void 0 : others.map((o) => repo.getPhoto(o.id)).find(Boolean) || void 0;
      const r = await confirmDialog({ title: "Birleştirmeyi onayla", message: `<p><b>${esc(main.sicil_no)} ${esc(main.adi_soyadi)}</b> ana kayıt olarak kalacak.</p><p>Silinecek kayıtlar: ${others.map((o) => `<b>${esc(o.sicil_no)} ${esc(o.adi_soyadi)}</b>`).join(", ")}</p>`, buttons: [{ id: "go", label: "Birleştir", kind: "danger" }, { id: null, label: "Vazgeç" }] });
      if (r !== "go") return;
      await repo.mergeRecords(main.id, others.map((o) => o.id), values, photo);
      toast("Kayıtlar birleştirildi");
      this.cur = null;
      this.reload();
    }
  };

