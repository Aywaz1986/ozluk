  // src/js/components/bulkRequest.js
  // Toplu ek bilgi talebi: birim / durum grubu / kişi seçimi → kişi başına ayrı Excel formu (zip arşiv) + bekleyen talep kaydı
  var btPerson = (p) => {
    const ad = trFold(p.adi_soyadi || "").split(/[^a-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("");
    return `Ozluk-bilgi-formu_${ad || "Kisi"}-${btAscii(p.sicil_no || "")}`;
  };
  var BulkRequestDialog = class {
    constructor(ctx) {
      this.c = ctx;
    }
    open(opts = {}) {
      const { access, org, sgroups } = this.c;
      if (!access.can("edit")) return toast("Toplu talep için düzenleme yetkisi gerekir", "warn");
      this.opts = opts;
      Object.assign(this, { units: /* @__PURE__ */ new Set(), groups: /* @__PURE__ */ new Set(), people: /* @__PURE__ */ new Map(), tur: "eksik", keys: /* @__PURE__ */ new Set(), left: false, skipOpen: true, eml: true, q: "", busy: false });
      const days = this.c.requests.ayar().gun;
      const body = `<div class="bt-dlg bt-bulkdlg">
        <p class="muted sm">Kimlere talep gönderileceğini birim, durum grubu ve/veya kişi olarak seçin; seçimler birleştirilir. Her kişi için ayrı Excel formu üretilir, hepsi tek zip içinde arşivlenir ve talepler “bekleyenler” listesine eklenir.</p>
        <div class="bt-cols">
          <div><h4>Organizasyon birimleri <span class="muted sm">(alt dalları dahil)</span></h4><div class="bt-pick" id="bkOrg"></div></div>
          <div><h4>Durum grupları</h4><div class="bt-pick" id="bkGrp"></div>
            <h4 class="mt-2">Kişiler</h4><input id="bkQ" class="inp ft-form" style="width:100%" placeholder="Ad, sicil veya bölüm ara…"><div class="bt-pick" id="bkPpl"></div></div>
        </div>
        <div class="bt-grp"><h4>Talep türü</h4><div id="bkTur"></div></div>
        <div id="bkFields" class="bt-fields" hidden></div>
        <div class="bt-row mt-2"><label class="fl" for="bkDue">Son tarih</label><input id="bkDue" class="inp ft-form" type="date" value="${btAddDays(btToday(), days)}">
          <label class="opt"><input type="checkbox" id="bkLeft"> Ayrılanları da dahil et</label>
          <label class="opt"><input type="checkbox" id="bkSkip" checked> Açık talebi olanları atla</label>
          <label class="opt"><input type="checkbox" id="bkEml" checked> Outlook taslaklarını (.eml) da pakete ekle</label>
          <label class="opt" id="bkOlW" style="display:none"><input type="checkbox" id="bkOl"> Outlook <b>Taslaklar</b> klasörüne kaydet <span class="muted sm">(gönderilmez; Outlook'ta Taslaklar'dan ekli olarak gözden geçirip gönderirsiniz)</span></label></div>
        <div class="note mt-2" id="bkSum"></div><div id="bkProg" class="progress hidden"><i></i><span></span></div></div>`;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full flex-wrap";
      foot.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-bkgo type="button" disabled>Talepleri oluştur ve arşivi indir</button>';
      this.m = openModal({ title: "Toplu ek bilgi talebi", width: 980, content: body, footer: foot, cls: "modal-bt", onRequestClose: () => this.busy ? null : this.m.close() });
      this.el = this.m.el;
      this.go = foot.querySelector("[data-bkgo]");
      this.c.server?.b?.call("outlookVar").then((r) => { if (r?.var) this.el.querySelector("#bkOlW").style.display = ""; }).catch(() => { });
      foot.querySelector("[data-x]").onclick = () => this.busy || this.m.close();
      this.go.onclick = () => this.run();
      this.el.addEventListener("change", (e) => this.onChange(e));
      this.el.querySelector("#bkQ").addEventListener("input", (e) => {
        this.q = e.target.value;
        this.drawPeople();
      });
      this.drawOrg();
      this.drawGroups();
      this.drawPeople();
      this.drawTur();
      this.update();
    }
    drawOrg() {
      const { org } = this.c, el = this.el.querySelector("#bkOrg");
      if (!(org?.size > 0)) {
        el.innerHTML = '<p class="muted sm">Organizasyon şeması tanımlı değil.</p>';
        return;
      }
      const cnt = org.counts();
      el.innerHTML = org.flat().map((x) => `<label class="bt-chk" style="padding-left:${6 + x.depth * 16}px"><input type="checkbox" data-u="${x.node.id}" ${this.units.has(x.node.id) ? "checked" : ""}><span class="bt-nm">${esc(x.node.ad)}</span><span class="bt-tg"><i>${cnt.get(x.node.id)?.total ?? 0}</i></span></label>`).join("");
    }
    drawGroups() {
      const { sgroups } = this.c, el = this.el.querySelector("#bkGrp"), gs = sgroups.list();
      el.innerHTML = gs.length ? gs.map((g) => `<label class="bt-chk"><input type="checkbox" data-g="${esc(g.id)}" ${this.groups.has(g.id) ? "checked" : ""}><span class="bt-nm">${esc(g.ad)}</span><span class="bt-tg"><i>${sgroups.count(g.id)}</i></span></label>`).join("") : '<p class="muted sm">Tanımlı durum grubu yok.</p>';
    }
    searchPeople() {
      const q = trFold(this.q.trim());
      if (!q) return [];
      return this.c.database.all(`SELECT id,sicil_no,adi_soyadi,bolum FROM personeller WHERE (${this.left ? "1" : "NOT " + AYRILDI}) ORDER BY adi_soyadi`).filter((p) => trFold(`${p.adi_soyadi} ${p.sicil_no} ${p.bolum || ""}`).includes(q)).slice(0, 40);
    }
    drawPeople() {
      const el = this.el.querySelector("#bkPpl"), picked = [...this.people.values()];
      const found = this.searchPeople().filter((p) => !this.people.has(p.id));
      const row = (p, on) => `<label class="bt-chk"><input type="checkbox" data-p="${p.id}" ${on ? "checked" : ""}><span class="bt-nm">${esc(p.adi_soyadi)}</span><span class="bt-tg"><i>${esc(p.sicil_no)}</i></span></label>`;
      el.innerHTML = picked.map((p) => row(p, true)).join("") + found.map((p) => row(p, false)).join("") || '<p class="muted sm">Aramayla kişi ekleyin.</p>';
    }
    drawTur() {
      const o = (v, t, d) => `<label class="opt"><input type="radio" name="bkT" value="${v}" ${this.tur === v ? "checked" : ""}> <b>${t}</b> <span class="muted sm">${d}</span></label>`;
      this.el.querySelector("#bkTur").innerHTML = o("eksik", "Eksik bilgi tamamlama", "(her kişi için kartında boş olan alanlar istenir)") + o("yeni", "Yeni personel formu", "(tüm alanlar)") + o("guncelle", "Güncelleme", "(aşağıda seçtiğiniz alanlar)");
      const f = this.el.querySelector("#bkFields");
      f.hidden = this.tur !== "guncelle";
      if (this.tur !== "guncelle") return;
      const { requests, access } = this.c, allowed = new Set(requests.keysFor("guncelle")), canSens = access.can("exportSensitive");
      const tabs = [...TABS, ...PLACE_TABS.filter((t) => !TABS.some((x) => x.id === t.id))];
      f.innerHTML = tabs.map((tab) => {
        const fl = FIELDS.filter((x) => x.tab === tab.id && allowed.has(x.k));
        if (!fl.length) return "";
        return `<div class="bt-grp"><h4>${esc(tab.l)}</h4><div class="bt-grid">${fl.map((x) => `<label class="bt-chk ${x.s ? "sens" : ""}"><input type="checkbox" data-k="${x.k}" ${this.keys.has(x.k) ? "checked" : ""} ${x.s && !canSens ? "disabled" : ""}><span class="bt-nm">${esc(x.l)}</span><span class="bt-tg">${x.s ? "<i>hassas</i>" : ""}</span></label>`).join("")}</div></div>`;
      }).join("");
    }
    onChange(e) {
      const t = e.target, d = t.dataset;
      if (d.u) {
        t.checked ? this.units.add(+d.u) : this.units.delete(+d.u);
      } else if (d.g) {
        t.checked ? this.groups.add(d.g) : this.groups.delete(d.g);
      } else if (d.p) {
        const id = +d.p;
        if (t.checked) this.people.set(id, this.c.database.get("SELECT id,sicil_no,adi_soyadi,bolum FROM personeller WHERE id=?", [id]));
        else this.people.delete(id);
        this.drawPeople();
      } else if (d.k) {
        t.checked ? this.keys.add(d.k) : this.keys.delete(d.k);
      } else if (t.name === "bkT") {
        this.tur = t.value;
        this.drawTur();
      } else if (t.id === "bkLeft") {
        this.left = t.checked;
        this.drawPeople();
      } else if (t.id === "bkSkip") this.skipOpen = t.checked;
      else if (t.id === "bkEml") this.eml = t.checked;
      else if (t.id === "bkOl") this.ol = t.checked;
      this.update();
    }
    // Seçimden kişi listesi: birim alt dalları + durum grupları + tek tek seçilenler
    targets() {
      const { database: d, org, sgroups, requests } = this.c, ids = /* @__PURE__ */ new Set(), cols = "id,sicil_no,adi_soyadi,e_mail,bolum,org_id,ayrilis_tarihi";
      const left = this.left ? "1" : "NOT " + AYRILDI;
      const rows = /* @__PURE__ */ new Map();
      const add = (r) => {
        if (r) rows.set(r.id, r);
      };
      const orgIds = [...new Set([...this.units].flatMap((u) => org.get(u) ? org.subtreeIds(u) : []))];
      if (orgIds.length) d.all(`SELECT ${cols} FROM personeller WHERE org_id IN (${orgIds.map(() => "?").join(",")}) AND (${left})`, orgIds).forEach(add);
      for (const g of this.groups) {
        const [s, p] = sgroups.clause(g);
        d.all(`SELECT ${cols} FROM personeller WHERE (${s}) AND (${left})`, p).forEach(add);
      }
      for (const id of this.people.keys()) add(d.get(`SELECT ${cols} FROM personeller WHERE id=?`, [id]));
      const out = [], skipped = { acik: 0, bos: 0 };
      for (const p of [...rows.values()].sort((a, b) => String(a.adi_soyadi).localeCompare(String(b.adi_soyadi), "tr"))) {
        if (this.skipOpen && requests.openFor(p.id).length) {
          skipped.acik++;
          continue;
        }
        const full = this.c.repo.get(p.id);
        const keys = this.tur === "yeni" ? requests.keysFor("yeni") : this.tur === "eksik" ? requests.emptyKeys(full) : [...this.keys];
        if (!keys.length) {
          skipped.bos++;
          continue;
        }
        out.push({ p: full, keys });
      }
      return { out, skipped };
    }
    update() {
      const t = this.targets(), el = this.el.querySelector("#bkSum"), nm = t.out.filter((x) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(x.p.e_mail || "").trim())).length;
      this.cur = t;
      const need = this.tur === "guncelle" && !this.keys.size ? "Güncelleme için en az bir alan seçin." : "";
      el.innerHTML = t.out.length ? `<b>${t.out.length} kişi</b> için talep oluşturulacak.${nm ? ` <span class="tag t-amb">${nm} kişide e-posta yok (formu yine hazırlanır, adres sonra girilir)</span>` : ""}${t.skipped.acik ? ` ${t.skipped.acik} kişi atlandı (açık talebi var).` : ""}${t.skipped.bos ? ` ${t.skipped.bos} kişi atlandı (istenecek boş alan yok).` : ""} ${need}` : `Henüz talep oluşturulacak kişi yok. ${t.skipped.acik ? t.skipped.acik + " kişi açık talepleri nedeniyle atlandı. " : ""}${t.skipped.bos ? t.skipped.bos + " kişide istenecek boş alan yok. " : ""}${need}`;
      this.go.disabled = !t.out.length || !!need || this.busy;
    }
    status(text, frac) {
      const p = this.el.querySelector("#bkProg");
      p.classList.remove("hidden");
      p.querySelector("span").textContent = text;
      p.querySelector("i").style.width = Math.round(frac * 100) + "%";
    }
    async run() {
      const { requests, infoForm } = this.c, list = this.cur.out, due = this.el.querySelector("#bkDue").value;
      if (!list.length || this.busy) return;
      this.busy = true;
      this.go.disabled = true;
      let zip; const used = /* @__PURE__ */ new Map(), sum = [["Sicil", "Adı soyadı", "E-posta", "Tür", "Alan sayısı", "Son tarih", "Dosya"]], made = [];
      const errs = []; let olOk = true, olSay = 0;
      try {
        if (!globalThis.JSZip) throw new Error("Zip kütüphanesi yüklenemedi");
        zip = new globalThis.JSZip();
        for (let i = 0; i < list.length; i++) {
          const { p, keys } = list[i];
          this.status(`${i + 1} / ${list.length} — ${p.adi_soyadi}`, i / list.length);
          await new Promise((r) => setTimeout(r, 0));
          let req = null;
          try {
            req = await requests.create({ personelId: p.id, tur: this.tur, keys, eposta: p.e_mail, sonTarih: due, toplu: true });
            let base = btPerson(p);
            const n = (used.get(base) || 0) + 1;
            used.set(base, n);
            if (n > 1) base += "_" + n;
            const name = base + ".xlsx";
            if (this.eml || this.ol) {
              const d = await infoForm.draft(p, req);
              zip.file(name, d.bytes);
              if (this.ol && olOk) {
                try { await this.c.server.b.call("outlookTaslak", { to: req.eposta, subject: d.mail.subject, body: d.mail.body, kaydet: true, ek: [{ ad: name, veri: ServerMode.b64(d.bytes) }] }); olSay++; }
                catch (e) { olOk = false; errs.push("Outlook: " + humanErr(e) + " (kalan taslaklar yalnızca zip içindedir)"); }
              }
              zip.file(`Outlook-taslaklari/${base}.eml`, await buildEml({ to: req.eposta, subject: d.mail.subject, body: d.mail.body, filename: name, bytes: d.bytes }).arrayBuffer());
            } else zip.file(name, await infoForm.build(p, req));
            sum.push([p.sicil_no, p.adi_soyadi, req.eposta, BT_TUR[this.tur], keys.length, due, name]);
            made.push(req.id);
          } catch (e) {
            if (req) try {
              requests.cancel(req.id);
            } catch {
            }
            errs.push(`${p.adi_soyadi}: ${humanErr(e)}`);
          }
        }
        if (!made.length) throw new Error(errs[0] || "Talep oluşturulamadı");
        const csv = "﻿" + sum.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
        zip.file("Ozet.csv", csv);
        this.status("Arşiv hazırlanıyor…", 1);
        download(await zip.generateAsync({ type: "blob" }), `Ozluk-bilgi-formlari_${todayIso()}.zip`);
        this.c.audit.log("Bilgi talebi", `Toplu talep: ${made.length} kişi (${BT_TUR[this.tur]})`);
        toast(`${made.length} talep oluşturuldu ve arşiv indirildi${olSay ? `; ${olSay} taslak Outlook Taslaklar'a kaydedildi` : ""}${errs.length ? `; ${errs.length} kişi atlandı` : ""}`, errs.length ? "warn" : "ok");
        if (errs.length) console.warn(errs);
        this.busy = false;
        this.m.close();
        this.opts.onDone?.();
      } catch (e) {
        this.busy = false;
        this.update();
        toast(humanErr(e), "err");
      }
    }
  };
