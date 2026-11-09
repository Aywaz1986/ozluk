  // src/js/components/visibilityPanel.js
  // Ayarlar › Görünürlük: kart sekmeleri ve özel alanlar için "hangi durum + hangi birim" kuralı (tek tablo)
  var VisibilityPanel = class {
    constructor(ctx) {
      this.c = ctx;
    }
    mount(host) {
      this.host = host;
      host.addEventListener("click", (e) => {
        const b = e.target.closest("[data-vt]");
        if (b) this.edit("t", +b.dataset.vt);
      });
      this.draw();
    }
    durumText(sc) {
      return sc.length ? this.c.sgroups.tokensLabel(sc) : "Tüm durumlar";
    }
    draw() {
      const vis = this.c.vis;
      const trow = (t) => {
        const r = vis.rule(t[0]), d = r.durum.length ? `<span class="tag t-amb">${esc(this.durumText(r.durum))}</span>` : '<span class="muted">Tüm durumlar</span>', o = r.org.length ? `<span class="tag t-amb">${esc(vis.orgLabel(r.org))}</span>` : '<span class="muted">Tüm birimler</span>';
        return `<tr><td><b>${esc(t[1])}</b></td><td>${d}</td><td>${o}</td><td class="cf-act"><button class="btn btn-sm" data-vt="${t[0]}" type="button">Görünürlük</button></td></tr>`;
      };
      this.host.innerHTML = `<p class="muted sm">Kart sekmesi, yalnızca seçilen <b>durum</b> ve <b>birimlerde</b> (alt birimleri dahil) görünür; ikisi birlikte aranır, boş bırakılan koşul kısıtlamaz. Kişide o sekmenin verisi varsa sekme kapsam dışında olsa da görünür. Alanların görünürlüğü yukarıdaki alan tablolarında, satırdaki aynı <b>Görünürlük</b> düğmesindedir.</p>
      <div class="cf-wrap"><table class="grid-t mini cf-t"><thead><tr><th>Kart sekmesi</th><th>Durum</th><th>Birim</th><th></th></tr></thead><tbody>${VIS_TABS.map(trow).join("")}</tbody></table></div>`;
    }
    edit(kind, id, onSaved = null) {
      const vis = this.c.vis, sg = this.c.sgroups, org = this.c.org;
      const tab = kind === "t";
      const ad = tab ? VIS_TABS.find((t) => t[0] === id)[1] : FIELD_MAP[id]?.l || id;
      const curD = new Set(tab ? vis.rule(id).durum : sg.scopeOf(id)), curO = new Set(tab ? vis.rule(id).org : vis.fieldOrg(id));
      const opts = [["aktif", "Aktif personel (ayrılmamış herkes)"], ["ayrilan", "Ayrılan personel"], ...sg.list().map((g) => ["grp:" + g.id, "Durum grubu: " + g.ad])];
      const units = org.size > 0 ? org.flat().map((x) => `<label class="opt" style="padding-left:${x.depth * 18}px"><input type="checkbox" data-u="${x.node.id}" ${curO.has(x.node.id) ? "checked" : ""}> ${esc(x.node.ad)}</label>`).join("") : '<p class="muted sm">Organizasyon şeması tanımlı değil (Ayarlar › Organizasyon).</p>';
      const body = document.createElement("div");
      body.innerHTML = `<h5 class="sec">Durum</h5>
      <label class="opt"><input type="radio" name="dr" value="all" ${curD.size ? "" : "checked"}> Tüm durumlarda</label>
      <label class="opt"><input type="radio" name="dr" value="only" ${curD.size ? "checked" : ""}> Yalnızca seçilenlerde:</label>
      <div class="syorg" style="margin-left:22px">${opts.map(([v, l]) => `<label class="opt"><input type="checkbox" data-d="${esc(v)}" ${curD.has(v) ? "checked" : ""}> ${esc(l)}</label>`).join("")}</div>
      <h5 class="sec mt-3">Birim <span class="muted sm">(işaretlenen birim ve tüm alt birimleri)</span></h5>
      <label class="opt"><input type="radio" name="or" value="all" ${curO.size ? "" : "checked"}> Tüm birimlerde</label>
      <label class="opt"><input type="radio" name="or" value="only" ${curO.size ? "checked" : ""}> Yalnızca seçilen birimlerde:</label>
      <div class="syorg" style="margin-left:22px;max-height:240px;overflow:auto">${units}</div>
      <div id="gvErr" class="sm" style="color:#b3382c;min-height:1.2em;margin-top:6px"></div>`;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-s="x" type="button">Vazgeç</button><button class="btn btn-primary" data-s="ok" type="button">Kaydet</button>';
      const m = openModal({ title: (tab ? "Sekme görünürlüğü: " : "Alan görünürlüğü: ") + ad, content: body, footer: foot, width: 580, cls: "fitf" });
      body.addEventListener("change", (e) => {
        if (e.target.dataset?.d !== void 0 && e.target.checked) body.querySelector("input[name=dr][value=only]").checked = true;
        if (e.target.dataset?.u !== void 0 && e.target.checked) body.querySelector("input[name=or][value=only]").checked = true;
      });
      foot.addEventListener("click", (e) => {
        const a = e.target.closest("[data-s]")?.dataset.s;
        if (!a) return;
        if (a === "x") return m.close();
        try {
          const dAll = body.querySelector("input[name=dr]:checked").value === "all", oAll = body.querySelector("input[name=or]:checked").value === "all";
          const durum = dAll ? [] : [...body.querySelectorAll("[data-d]:checked")].map((x) => x.dataset.d);
          const orgs = oAll ? [] : [...body.querySelectorAll("[data-u]:checked")].map((x) => +x.dataset.u);
          if (!dAll && !durum.length) throw new Error("“Yalnızca seçilenlerde” için en az bir durum işaretleyin");
          if (!oAll && !orgs.length) throw new Error("“Yalnızca seçilen birimlerde” için en az bir birim işaretleyin");
          if (tab) vis.setTab(id, { durum, org: orgs });
          else {
            this.c.cfields.setScope(id, durum);
            vis.setFieldOrg(id, orgs);
          }
          toast("Görünürlük kaydedildi");
          m.close();
          if (this.host?.isConnected) this.draw();
          onSaved?.();
        } catch (err) {
          body.querySelector("#gvErr").textContent = err.message;
        }
      });
    }
  };
