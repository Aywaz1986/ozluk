  // src/js/components/orgEditor.js
  var nbsp = (n) => "   ".repeat(n);
  async function fileToTsv(file) {
    const ext = (file.name.split(".").pop() || "").toLowerCase(), buf = new Uint8Array(await file.arrayBuffer());
    if (["csv", "tsv", "txt"].includes(ext)) {
      let t;
      try {
        t = new TextDecoder("utf-8", { fatal: true }).decode(buf);
      } catch {
        t = new TextDecoder("windows-1254").decode(buf);
      }
      return t.split(/\r?\n/).map((l) => l.includes("	") ? l : l.replace(/;/g, "	")).join("\n");
    }
    const wb = globalThis.XLSX.read(buf, { type: "array" });
    return globalThis.XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]], { FS: "	", blankrows: false });
  }
  var OrgEditor = class {
    constructor(ctx) {
      this.c = ctx;
    }
    open() {
      this.tab = "sema";
      this.sel = null;
      this.open_ = /* @__PURE__ */ new Set();
      this.seeded = false;
      const org = this.c.org;
      org.flat().forEach(({ node, depth }) => {
        if (depth <= 1) this.open_.add(node.id);
      });
      this.m = openModal({ title: "Organizasyon şeması", width: 1e3, cls: "modal-org fitw", content: '<div class="orgroot"></div>', footer: '<button class="btn" data-oa="close" type="button">Kapat</button>' });
      this.root = this.m.body.querySelector(".orgroot");
      this.m.el.addEventListener("click", (e) => this.onClick(e));
      this.m.el.addEventListener("change", (ev) => {
        const lv = ev.target.dataset?.lv;
        if (lv == null) return;
        const l = this.c.org.getLevels();
        l[+lv] = ev.target.value.trim() || l[+lv];
        try {
          this.c.org.setLevels(l);
          this.render();
        } catch (er) {
          toast(er.message, "err");
        }
      });
      this.m.foot.addEventListener("click", (e) => {
        if (e.target.closest("[data-oa=close]")) this.m.close();
      });
      this.render();
    }
    render() {
      const org = this.c.org, un = org.unassignedTotal();
      this.root.innerHTML = `<div class="tabs"><button class="tab" role="tab" aria-selected="${this.tab === "sema"}" data-otab="sema" type="button">Şema (${org.size} düğüm)</button><button class="tab" role="tab" aria-selected="${this.tab === "tanimsiz"}" data-otab="tanimsiz" type="button">Tanımsız bölümler (${un} personel)</button></div>
      <div class="orgbody">${this.tab === "sema" ? this.sema() : this.tanimsiz()}</div>`;
    }
    // ---------------------------------------------------------------- Şema sekmesi
    sema() {
      const org = this.c.org, n = this.sel != null ? org.get(this.sel) : null, has = !!n;
      if (this.sel != null && !n) this.sel = null;
      const b = (a, l, dis, cls = "") => `<button class="btn btn-sm ${cls}" data-oa="${a}" ${dis ? "disabled" : ""} type="button">${l}</button>`;
      const levels = org.getLevels();
      const cnt = org.counts();
      const info = n ? (() => {
        const c = cnt.get(n.id);
        return `<div class="orginfo"><b>${esc(org.pathText(n.id))}</b><span class="muted"> · ${esc(org.levelName(org.depth(n.id)))} · doğrudan ${c.own}, alt dallarla ${c.total} personel</span>${(() => { const e = org.effective(n.id), t = (k, l) => e[k] ? ` <span class="tag ${e[k + "_src"] === n.id ? "t-ok" : ""}" title="${e[k + "_src"] === n.id ? "Bu düğümde tanımlı" : "Üst düğümden devralındı"}">${l}: ${esc(e[k])}${e[k + "_src"] === n.id ? "" : " (devralınan)"}</span>` : ""; return t("ana_hesap", "Ana hesap") + t("masraf_yeri", "Masraf yeri"); })()}</div>`;
      })() : '<div class="orginfo muted">Bir düğüm seçin ya da kök düğüm ekleyin.</div>';
      return `<div class="orgtools">${b("addRoot", "Kök düğüm ekle", false, "btn-primary")}${b("addChild", "Alt düğüm ekle", !has)}${b("addSib", "Aynı seviyeye ekle", !has)}${b("rename", "Yeniden adlandır", !has)}${b("move", "Taşı", !has)}${b("codes", "Ana hesap / masraf yeri…", !has)}${b("up", "Yukarı", !has)}${b("down", "Aşağı", !has)}${b("del", "Sil", !has, "btn-danger-o")}
        <span class="grow"></span>${b("bulk", "Toplu ekle")}${b("toggle", "Tümünü aç/kapat", !org.size)}</div>
      ${info}
      <div class="orgtree fs-org" id="orgtree">${this.tree()}</div>
      <details class="orglv"><summary class="lnk">Seviye adları: ${levels.map(esc).join(" › ")}</summary>
        <p class="muted sm">Seviye adları yalnızca gösterim içindir; ağaçta derinliğe göre sırayla uygulanır, daha derin düğümler son adı alır.</p>
        <div class="flex gap-2 flex-wrap items-center">${levels.map((l, i) => `<input class="inp ft-form" style="width:150px" data-lv="${i}" value="${esc(l)}" aria-label="Seviye ${i + 1}">`).join("")}
        ${b("lvadd", "+ Seviye")}${b("lvdel", "− Son seviye", levels.length < 2)}</div></details>`;
    }
    tree() {
      const org = this.c.org, cnt = org.counts();
      if (!org.size) return '<div class="empty"><p class="ft-baslik">Şema henüz boş</p><p>“Kök düğüm ekle” ile başlayın ya da “Toplu ekle” ile girintili listeyi / Excel’den kopyaladığınız sütunları yapıştırın.</p></div>';
      const rows = [];
      const walk = (nd, d) => {
        const c = cnt.get(nd.id), open = this.open_.has(nd.id);
        rows.push(`<div class="orgrow ${nd.id === this.sel ? "sel" : ""}" data-id="${nd.id}" style="padding-left:${8 + d * 24}px" tabindex="0"><button class="caret" data-caret="${nd.id}" type="button" aria-label="Aç/kapat">${nd.kids.length ? open ? "▾" : "▸" : ""}</button><span class="lvl lvl${Math.min(d, 3)}">${esc(org.levelName(d))}</span><span class="orgname lv${Math.min(d, 3)}">${esc(nd.ad)}</span><span class="orgcnt">${c.total ? c.total : ""}</span></div>`);
        if (open) nd.kids.forEach((k) => walk(k, d + 1));
      };
      org.roots.forEach((r) => walk(r, 0));
      return rows.join("");
    }
    // ---------------------------------------------------------------- Tanımsız sekmesi
    options() {
      const org = this.c.org;
      return org.flat().map(({ node, depth }) => `<option value="${node.id}">${nbsp(depth)}${esc(node.ad)} — ${esc(org.pathText(node.id))}</option>`).join("");
    }
    tanimsiz() {
      const org = this.c.org, list = org.unassigned();
      if (!list.length) return '<div class="empty"><p class="ft-baslik">Tüm personel şemadaki bir düğüme bağlı</p></div>';
      if (!org.size) return '<div class="empty"><p class="ft-baslik">Önce şemayı oluşturun</p><p>Personeli bağlayabilmek için “Şema” sekmesinde düğümleri tanımlayın.</p></div>';
      const opt = this.options();
      return `<p>Aşağıdaki bölüm değerleri henüz şemadaki bir düğüme bağlı değil. Her satır için hedef düğümü seçip <b>Şemaya Bağla</b>’ya basın; o değere sahip tüm personel bağlanır ve bölüm metni düğümün yoluyla değişir. <b>Otomatik eşleştir</b>, metni bir düğümün adı veya yoluyla birebir uyanları (ve yalnızca tek düğümde geçenleri) kendisi atar.</p>
      <div class="mb-2"><button class="btn btn-primary btn-sm" data-oa="auto" type="button">Otomatik eşleştir</button></div>
      <div class="prevbox tall"><table class="grid-t mini ot-u"><thead><tr><th>Mevcut bölüm değeri</th><th>Personel</th><th>Hedef düğüm</th><th>İşlem</th></tr></thead><tbody>${list.map((r, i) => `<tr><td>${r.v ? esc(r.v) : '<span class="muted">(bölüm boş)</span>'}</td><td>${r.n}</td><td><select class="sel ft-form" style="max-width:420px" data-asg="${i}"><option value="">— seçin —</option>${opt}</select></td><td><button class="btn btn-sm" data-oa="assign" data-i="${i}" type="button">Şemaya Bağla</button></td></tr>`).join("")}</tbody></table></div>`;
    }
    // ---------------------------------------------------------------- Olaylar
    async onClick(e) {
      const t = e.target;
      const org = this.c.org;
      try {
        const tab = t.closest("[data-otab]");
        if (tab) {
          this.tab = tab.dataset.otab;
          return this.render();
        }
        const caret = t.closest("[data-caret]");
        if (caret) {
          const id = +caret.dataset.caret;
          this.open_.has(id) ? this.open_.delete(id) : this.open_.add(id);
          return this.refreshTree();
        }
        const row = t.closest(".orgrow");
        if (row) {
          this.sel = +row.dataset.id;
          return this.render();
        }
        const a = t.closest("[data-oa]")?.dataset.oa;
        if (!a || a === "close") return;
        const n = this.sel != null ? org.get(this.sel) : null;
        if (a === "addRoot") await this.addNode(null);
        else if (a === "addChild") await this.addNode(n.id);
        else if (a === "addSib") await this.addNode(n.ust_id);
        else if (a === "codes") this.codesDlg(n);
        else if (a === "rename") {
          const v = await promptDialog({ title: "Yeniden adlandır", label: org.levelName(org.depth(n.id)) + " adı", value: n.ad, validate: (v2) => {
            try {
              org.clean(v2);
            } catch (er) {
              return er.message;
            }
            return org.nameTaken(v2, n.ust_id, n.id) ? "Bu üst düğümün altında aynı ad var" : "";
          } });
          if (v) {
            const k = org.rename(n.id, v);
            toast(k ? `Yeniden adlandırıldı, ${k} personelin bölümü güncellendi` : "Yeniden adlandırıldı");
            this.render();
          }
        } else if (a === "move") await this.moveNode(n);
        else if (a === "up" || a === "down") {
          org.reorder(n.id, a === "up" ? -1 : 1);
          this.render();
        } else if (a === "del") await this.deleteNode(n);
        else if (a === "bulk") this.bulk();
        else if (a === "toggle") {
          const all = org.flat().filter((x) => x.node.kids.length).map((x) => x.node.id);
          all.every((id) => this.open_.has(id)) ? this.open_.clear() : all.forEach((id) => this.open_.add(id));
          this.refreshTree();
        } else if (a === "lvadd") {
          org.setLevels([...org.getLevels(), "Yeni seviye"]);
          this.render();
        } else if (a === "lvdel") {
          org.setLevels(org.getLevels().slice(0, -1));
          this.render();
        } else if (a === "auto") {
          const r = org.autoMatch();
          toast(`${r.assigned} personel otomatik atandı${r.skipped.length ? `, ${r.skipped.length} değer atanamadı (${r.skipped.slice(0, 3).map((s) => s.value + ": " + s.reason).join("; ")}${r.skipped.length > 3 ? "…" : ""})` : ""}`, r.skipped.length ? "warn" : "ok");
          this.render();
        } else if (a === "assign") {
          const i = +t.closest("[data-oa]").dataset.i, sel = this.root.querySelector(`[data-asg="${i}"]`);
          if (!sel.value) return toast("Önce hedef düğümü seçin", "warn");
          const k = org.assignByBolum(org.unassigned()[i].v, +sel.value);
          toast(`${k} personel atandı`);
          this.render();
        }
      } catch (er) {
        console.error(er);
        toast(er.message || String(er), "err");
      }
    }
    refreshTree() {
      const el = this.root.querySelector("#orgtree");
      if (el) el.innerHTML = this.tree();
    }
    async addNode(ust) {
      const org = this.c.org, depth = ust == null ? 0 : org.depth(ust) + 1;
      const v = await promptDialog({ title: ust == null ? "Kök düğüm ekle" : "Düğüm ekle", label: org.levelName(depth) + " adı", validate: (v2) => {
        try {
          org.clean(v2);
        } catch (er) {
          return er.message;
        }
        return org.nameTaken(v2, ust) ? "Bu üst düğümün altında aynı ad var" : "";
      } });
      if (!v) return;
      const id = org.add(v, ust);
      if (ust != null) this.open_.add(ust);
      this.sel = id;
      this.render();
    }
    async moveNode(n) {
      const org = this.c.org, targets = org.validMoveTargets(n.id).filter((x) => x.node.id !== n.ust_id);
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-ok type="button">Taşı</button>';
      const m = openModal({ title: "Taşı: " + esc(n.ad), width: 560, cls: "fitf", footer: foot, content: `<label class="fl" for="mvT">Yeni üst düğüm</label><select id="mvT" class="sel ft-form" style="width:100%">${n.ust_id != null ? '<option value="root">(Kök seviye)</option>' : ""}${targets.map((x) => `<option value="${x.node.id}">${nbsp(x.depth)}${esc(x.node.ad)} — ${esc(org.pathText(x.node.id))}</option>`).join("")}</select><div class="errtxt" id="mvE"></div><p class="muted sm mt-2">Bağlı personelin bölüm metni yeni yola göre otomatik güncellenir.</p>` });
      foot.querySelector("[data-x]").onclick = () => m.close();
      foot.querySelector("[data-ok]").onclick = () => {
        try {
          const v = m.el.querySelector("#mvT").value;
          const k = org.move(n.id, v === "root" ? null : +v);
          m.close();
          toast(k ? `Taşındı, ${k} personelin bölümü güncellendi` : "Taşındı");
          this.render();
        } catch (er) {
          m.el.querySelector("#mvE").textContent = er.message;
        }
      };
    }
    // Düğüme ana hesap / masraf yeri tanımlama: bu düğümdeki ve alt dallardaki personele otomatik yazılır
    codesDlg(n) {
      const org = this.c.org, ef = org.effective(n.id);
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-ok type="button">Kaydet ve personele uygula</button>';
      const m = openModal({ title: "Ana hesap / masraf yeri", width: 560, cls: "fitf", footer: foot, onRequestClose: () => m.close(), content: `<p class="sm"><b>${esc(org.pathText(n.id))}</b></p>
      <p class="muted sm">Buraya yazılan değerler, bu düğüme ve alt dallarına bağlı tüm personelin Ana hesap / Masraf yeri alanına yazılır. Alt düğümde ayrı değer girilirse o dal için o geçerli olur; boş bırakılırsa üst düğümden devralınır. Düğüme sonradan atanan veya yeni eklenen personele de otomatik uygulanır.</p>
      <label class="fl" for="ocA">Ana hesap</label><input id="ocA" class="inp ft-form" style="width:100%" maxlength="40" value="${esc(n.ana_hesap || "")}" placeholder="${esc(ef.ana_hesap ? "Devralınan: " + ef.ana_hesap : "")}">
      <label class="fl mt-2" for="ocM">Masraf yeri</label><input id="ocM" class="inp ft-form" style="width:100%" maxlength="40" value="${esc(n.masraf_yeri || "")}" placeholder="${esc(ef.masraf_yeri ? "Devralınan: " + ef.masraf_yeri : "")}">
      <div class="errtxt" id="ocE"></div>` });
      foot.querySelector("[data-x]").onclick = () => m.close();
      foot.querySelector("[data-ok]").onclick = () => {
        try {
          const k = org.setCodes(n.id, { ana_hesap: m.el.querySelector("#ocA").value, masraf_yeri: m.el.querySelector("#ocM").value });
          m.close();
          toast(k ? `Kaydedildi; ${k} personel alanı güncellendi` : "Kaydedildi");
          this.render();
        } catch (er) {
          m.el.querySelector("#ocE").textContent = er.message;
        }
      };
    }
    async deleteNode(n) {
      const org = this.c.org, ids = org.subtreeIds(n.id), cnt = org.counts().get(n.id), people = cnt.total;
      if (!people) {
        const r = await confirmDialog({ title: "Düğüm silinsin mi?", message: `<p><b>${esc(org.pathText(n.id))}</b>${ids.length > 1 ? ` ve altındaki ${ids.length - 1} düğüm` : ""} silinecek.</p>`, buttons: [{ id: "ok", label: "Sil", kind: "danger" }, { id: null, label: "Vazgeç", kind: "primary" }] });
        if (r !== "ok") return;
        org.remove(n.id, null);
        this.sel = null;
        return this.render();
      }
      const targets = org.flat().filter((x) => !ids.includes(x.node.id));
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-danger" data-ok type="button">Sil</button>';
      const m = openModal({ title: "Düğüm silinsin mi?", width: 600, cls: "fitf", footer: foot, content: `<p><b>${esc(org.pathText(n.id))}</b>${ids.length > 1 ? ` ve altındaki ${ids.length - 1} düğüm` : ""} silinecek. Bu dallarda <b>${people}</b> personel bağlı. Personel ne olsun?</p>
      <label class="opt"><input type="radio" name="dto" value="free" checked> “Tanımsız bölümler”e al (bölüm metni korunur, sonra yeniden atanır)</label>
      <label class="opt"><input type="radio" name="dto" value="node" ${targets.length ? "" : "disabled"}> Şu düğüme taşı:</label>
      <select id="dtoSel" class="sel ft-form" style="width:100%" ${targets.length ? "" : "disabled"}>${targets.map((x) => `<option value="${x.node.id}">${nbsp(x.depth)}${esc(x.node.ad)} — ${esc(org.pathText(x.node.id))}</option>`).join("")}</select><div class="errtxt" id="dtoE"></div>` });
      foot.querySelector("[data-x]").onclick = () => m.close();
      foot.querySelector("[data-ok]").onclick = () => {
        try {
          const mode = m.el.querySelector("[name=dto]:checked").value;
          const r = org.remove(n.id, mode === "node" ? +m.el.querySelector("#dtoSel").value : null);
          m.close();
          this.sel = null;
          toast(`Silindi (${r.nodes} düğüm; ${r.moved} personel taşındı, ${r.freed} personel Tanımsız’a alındı)`);
          this.render();
        } catch (er) {
          m.el.querySelector("#dtoE").textContent = er.message;
        }
      };
    }
    bulk() {
      const org = this.c.org;
      let parsed = null;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 w-full";
      foot.innerHTML = '<label class="btn btn-sm">Excel / CSV dosyası seç<input type="file" id="bkFile" accept=".xlsx,.xls,.csv,.tsv,.txt" hidden></label><div class="grow"></div><button class="btn" data-x type="button">Vazgeç</button><button class="btn" data-prev type="button">Önizle</button><button class="btn btn-primary" data-ok type="button" disabled>Şemaya ekle</button>';
      const m = openModal({ title: "Toplu ekle", width: 820, cls: "fitf", footer: foot, onRequestClose: () => m.close(), content: `<p class="sm">Düğümleri aşağıya yapıştırın. Var olan düğümler tekrar eklenmez, yalnızca eksikler eklenir.</p>
      <label class="fl2 ft-form mb-2">Biçim <select class="sel ft-form" id="bkMode" style="max-width:420px"><option value="auto">Otomatik algıla</option><option value="girinti">Girintili liste (boşluk/sekme ile iç içe)</option><option value="yol">Yol satırları (A › B › C veya A &gt; B &gt; C)</option><option value="sutun">Excel sütunları (her sütun bir seviye, boş hücre = üstteki satırla aynı)</option></select></label>
      <textarea id="bkText" class="inp ft-form" rows="10" style="width:100%;font-family:Consolas,monospace" placeholder="Üretim Direktörlüğü&#10;  Montaj Müdürlüğü&#10;    Teknisyen&#10;    Mühendis&#10;  Bakım Müdürlüğü"></textarea><div id="bkOut" class="mt-2"></div>` });
      const q = (s) => m.el.querySelector(s);
      const parse = () => {
        parsed = parseOutline(q("#bkText").value, q("#bkMode").value, org.getLevels());
        return parsed;
      };
      const invalidate = () => {
        q("[data-ok]").disabled = true;
        parsed = null;
      };
      q("#bkText").addEventListener("input", invalidate);
      q("#bkMode").addEventListener("change", invalidate);
      q("#bkFile").addEventListener("change", async (ev) => {
        const f = ev.target.files[0];
        if (!f) return;
        try {
          q("#bkText").value = await fileToTsv(f);
          q("#bkMode").value = "sutun";
          invalidate();
        } catch (er) {
          toast("Dosya okunamadı: " + er.message, "err");
        }
      });
      foot.querySelector("[data-x]").onclick = () => m.close();
      foot.querySelector("[data-prev]").onclick = () => {
        const p = parse();
        if (!p.paths.length) {
          q("#bkOut").innerHTML = '<p class="note n-warn">Eklenecek satır bulunamadı.</p>';
          return;
        }
        const pr = org.previewPaths(p.paths);
        q("[data-ok]").disabled = !pr.created.length || pr.tooDeep;
        q("#bkOut").innerHTML = `<p class="note ${pr.created.length ? "n-ok" : "n-warn"}"><b>${pr.created.length}</b> yeni düğüm eklenecek, ${p.paths.length} satırın ${pr.existing} tanesinin son düğümü zaten var.${p.skipped.length ? ` ${p.skipped.length} satır atlandı: ${esc(p.skipped[0])}` : ""}${pr.tooDeep ? " Bazı yollar 10 seviyeyi aşıyor." : ""}</p>
        <div class="prevbox"><table class="grid-t mini"><tbody>${pr.created.slice(0, 60).map((x) => `<tr><td>${nbsp(x.depth)}${esc(x.path[x.path.length - 1])}</td><td class="muted">${esc(org.levelName(x.depth))}</td></tr>`).join("")}${pr.created.length > 60 ? `<tr><td colspan="2" class="muted">… ve ${pr.created.length - 60} düğüm daha</td></tr>` : ""}</tbody></table></div>`;
      };
      foot.querySelector("[data-ok]").onclick = () => {
        try {
          const k = org.applyPaths(parsed.paths);
          m.close();
          this.render();
          toast(`${k} düğüm eklendi`);
          org.flat().forEach(({ node, depth }) => {
            if (depth <= 1) this.open_.add(node.id);
          });
          this.render();
        } catch (er) {
          q("#bkOut").innerHTML = `<p class="errbox">${esc(er.message)}</p>`;
        }
      };
    }
  };

