  // src/js/components/infoRequest.js
  // "Ek bilgi talep et" penceresi ve yanıt işleme penceresi
  var InfoRequestDialog = class {
    constructor(ctx) {
      this.c = ctx;
    }
    // opts: { personId, tur, keys, lockTur, onDone }
    open(opts = {}) {
      const { repo, requests, access } = this.c;
      const p = repo.get(opts.personId);
      if (!p) return toast("Kayıt bulunamadı", "err");
      if (!access.can("edit")) return toast("Bilgi talebi göndermek için düzenleme yetkisi gerekir", "warn");
      this.p = p;
      this.opts = opts;
      this.tur = opts.tur || (requests.emptyKeys(p).length ? "eksik" : "guncelle");
      this.sel = new Set(opts.keys || (this.tur === "eksik" ? requests.emptyKeys(p) : []));
      this.dirty = false;
      const open = requests.openFor(p.id);
      const body = `<div class="bt-dlg">
        ${open.length ? `<div class="bt-warn">Bu kişi için bekleyen ${open.length} talep var (${open.map((r) => BT_TUR[r.tur] + " – " + BT_DURUM[r.state]).join(", ")}). Yeni talep ayrıca kaydedilir.</div>` : ""}
        <div class="bt-who"><b>${esc(p.adi_soyadi)}</b> <span class="muted">· Sicil ${esc(p.sicil_no)}</span></div>
        <div id="btTur" class="bt-tur"></div>
        <div id="btFields" class="bt-fields"></div>
        <div class="bt-row"><label class="fl" for="btMail">Alıcı e-posta</label><input id="btMail" class="inp ft-form" type="email" value="${esc(p.e_mail || "")}" placeholder="ad.soyad@kurum.local">
        <label class="fl" for="btDue">Son tarih</label><input id="btDue" class="inp ft-form" type="date" value="${btAddDays(btToday(), requests.ayar().gun)}"></div>
        <label class="fl" for="btSubj">Konu</label><input id="btSubj" class="inp ft-form" style="width:100%">
        <label class="fl" for="btBody">Mail metni <span class="muted sm">(şablondan gelir; bu gönderim için düzenleyebilirsiniz)</span></label><textarea id="btBody" class="inp ft-form" rows="9" style="width:100%"></textarea>
        <p class="muted sm">Tarayıcı Outlook'a dosya eki ekleyemediği için <b>.eml taslağı</b> indirilir: dosyaya çift tıklayınca Outlook'ta ekli ve hazır bir mail açılır, siz yalnızca Gönder'e basarsınız. Açılmazsa “Mailto” seçeneğini kullanın (form ayrıca indirilir, maile siz eklersiniz).</p></div>`;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full flex-wrap";
      foot.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn" data-mt type="button">Mailto ile aç + formu indir</button><button class="btn btn-primary" data-eml type="button">Outlook taslağını oluştur (.eml)</button><button class="btn btn-primary" data-ol type="button" style="display:none">Outlook\'ta aç (ekli)</button>';
      this.m = openModal({ title: "Ek bilgi talep et", width: 820, content: body, footer: foot, cls: "modal-bt" });
      const el = this.m.el;
      this.el = el;
      foot.querySelector("[data-x]").onclick = () => this.m.close();
      foot.querySelector("[data-eml]").onclick = () => this.send("eml");
      foot.querySelector("[data-mt]").onclick = () => this.send("mailto");
      // Klasik Outlook kuruluysa (exe içinde) taslak doğrudan Outlook'ta ekli olarak açılır; .eml düğmesi yedek olarak kalır
      const olBtn = foot.querySelector("[data-ol]");
      olBtn.onclick = () => this.send("outlook");
      this.c.server?.b?.call("outlookVar").then((r) => {
        if (r?.var) { olBtn.style.display = ""; foot.querySelector("[data-eml]").classList.remove("btn-primary"); }
      }).catch(() => { });
      el.querySelector("#btDue").addEventListener("change", () => this.preview());
      for (const id of ["btSubj", "btBody"]) el.querySelector("#" + id).addEventListener("input", () => {
        this.dirty = true;
      });
      el.querySelector("#btFields").addEventListener("change", (e) => {
        const k = e.target.dataset?.k;
        if (!k) return;
        e.target.checked ? this.sel.add(k) : this.sel.delete(k);
        this.counts();
        this.preview();
      });
      this.drawTur();
      this.drawFields();
      this.preview(true);
    }
    keys() {
      return this.tur === "yeni" ? this.c.requests.keysFor("yeni") : [...this.sel];
    }
    drawTur() {
      const el = this.el.querySelector("#btTur"), { requests } = this.c;
      const opt = (v, t, d) => `<label class="opt"><input type="radio" name="btTur" value="${v}" ${this.tur === v ? "checked" : ""} ${this.opts.lockTur ? "disabled" : ""}> <b>${t}</b> <span class="muted sm">${d}</span></label>`;
      el.innerHTML = opt("yeni", "Yeni personel formu", "(tüm alanlar istenir)") + opt("eksik", "Eksik bilgi tamamlama", `(kartta boş olan ${requests.emptyKeys(this.p).length} alan seçildi)`) + opt("guncelle", "Güncelleme", "(yalnızca seçtiğiniz alanlar; mevcut değer forma yazılır)");
      el.onchange = (e) => {
        if (e.target.name !== "btTur") return;
        this.tur = e.target.value;
        if (this.tur === "eksik") this.sel = new Set(requests.emptyKeys(this.p));
        else if (this.tur === "guncelle") this.sel = new Set();
        this.drawFields();
        this.preview();
      };
    }
    drawFields() {
      const el = this.el.querySelector("#btFields"), { requests, access } = this.c, p = this.p;
      const yeni = this.tur === "yeni", allowed = new Set(requests.keysFor(this.tur)), canSens = access.can("exportSensitive");
      const tabs = [...TABS, ...PLACE_TABS.filter((t) => !TABS.some((x) => x.id === t.id))];
      let html = "";
      if (yeni) {
        const n = requests.keysFor("yeni").length;
        html += `<p class="bt-info"><b>${n} alan</b> istenecek: kişisel, iletişim, eğitim, pasaport, kurumun doldurduğu alanlar (sicil, kullanıcı adı, masraf yeri, ana hesap, MSB/klerans vb.) ve tanımlı özel alanların tamamı. Yalnızca ayrılış bilgileri ${this.c.org?.size > 0 ? "ve organizasyon şemasındaki bölüm " : ""}forma konmaz.</p>`;
      } else {
        for (const tab of tabs) {
          const fl = FIELDS.filter((f) => f.tab === tab.id && allowed.has(f.k));
          if (!fl.length) continue;
          html += `<div class="bt-grp"><h4>${esc(tab.l)} <span class="bt-n">${fl.length}</span></h4><div class="bt-grid">${fl.map((f) => {
            const empty = p[f.k] == null || String(p[f.k]).trim() === "", lock = f.s && !canSens;
            return `<label class="bt-chk ${empty ? "isempty" : ""} ${f.s ? "sens" : ""}" title="${lock ? "Hassas alanı yalnızca Yönetici talep edebilir" : empty ? "Kartta boş" : "Kartta dolu"}"><input type="checkbox" data-k="${f.k}" ${this.sel.has(f.k) ? "checked" : ""} ${lock ? "disabled" : ""}><span class="bt-nm">${esc(f.l)}</span><span class="bt-tg">${f.s ? '<i class="bt-lock">hassas</i>' : ""}${BT_KURUM_KEYS.includes(f.k) ? '<i class="bt-lock">kurum</i>' : ""}${empty ? '<i class="bt-bos">boş</i>' : '<i class="bt-dolu">dolu</i>'}</span></label>`;
          }).join("")}</div></div>`;
        }
        html += '<p class="muted sm" id="btCount"></p>';
      }
      el.innerHTML = html;
      this.counts();
    }
    counts() {
      const c = this.el.querySelector("#btCount");
      if (c) c.textContent = `${this.sel.size} alan seçili`;
    }
    preview(force = false) {
      if (this.dirty && !force) return;
      const { requests } = this.c, keys = this.keys();
      const due = this.el.querySelector("#btDue").value || btAddDays(btToday(), 7);
      const m = requests.mailFor(this.p, { eposta: this.el.querySelector("#btMail").value, son_tarih: due, tur: this.tur, keys }, this.tur, keys);
      this.el.querySelector("#btSubj").value = m.subject;
      this.el.querySelector("#btBody").value = m.body;
      this.dirty = false;
    }
    async send(mode) {
      const { requests, infoForm } = this.c, el = this.el;
      const keys = this.keys();
      if (this.tur !== "yeni" && !keys.length) return toast("En az bir alan seçin", "warn");
      let req = null;
      try {
        req = await requests.create({ personelId: this.p.id, tur: this.tur, keys, eposta: el.querySelector("#btMail").value, sonTarih: el.querySelector("#btDue").value });
        const bytes = await infoForm.build(this.p, req);
        const mail = { to: req.eposta, subject: el.querySelector("#btSubj").value, body: el.querySelector("#btBody").value };
        const filename = infoForm.fileName(this.p, req);
        let olHata = null;
        if (mode === "outlook") {
          try {
            await this.c.server.b.call("outlookTaslak", { to: mail.to, subject: mail.subject, body: mail.body, kaydet: false, ek: [{ ad: filename, veri: ServerMode.b64(bytes) }] });
          } catch (e) {
            olHata = humanErr(e);
            download(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), filename);
            download(buildEml({ ...mail, filename, bytes }), `Ozluk-Bilgi-Talebi_${btAscii(this.p.sicil_no)}.eml`);
          }
        } else if (mode === "eml") download(buildEml({ ...mail, filename, bytes }), `Ozluk-Bilgi-Talebi_${btAscii(this.p.sicil_no)}.eml`);
        else {
          download(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), filename);
          const a = document.createElement("a");
          a.href = mailtoHref(mail);
          a.click();
        }
        if (olHata) toast("Talep kaydedildi ama Outlook açılamadı: " + olHata + " — Excel formu ve .eml taslağı indirildi; .eml dosyasını açıp Gönder'e basın.", "warn");
        else toast(mode === "outlook" ? "Talep kaydedildi; Outlook'ta mail açıldı — Gönder'e basın" : mode === "eml" ? "Talep kaydedildi; .eml taslağı indirildi — açıp Gönder'e basın" : "Talep kaydedildi; form indirildi, mail taslağı açıldı — formu maile ekleyin");
        this.m.close();
        this.opts.onDone?.(req);
      } catch (e) {
        if (req) {
          try {
            requests.cancel(req.id);
          } catch {
          }
        }
        toast(humanErr(e), "err");
      }
    }
  };
  var InfoResponseDialog = class {
    constructor(ctx) {
      this.c = ctx;
    }
    // reqId verilirse bekleyen (kayıtlı) yanıt işlenir; yoksa dosya seçilir
    open({ reqId = null, files = null, onDone = null } = {}) {
      const { access } = this.c;
      if (!access.can("edit")) return toast("Yanıt işlemek için düzenleme yetkisi gerekir", "warn");
      this.entries = [];
      this.revealOn = false;
      this.cur = 0;
      this.onDone = onDone;
      const body = `<div class="bt-resp"><div class="bt-drop" id="brDrop"><input type="file" id="brFile" accept=".xlsx" multiple hidden><button class="btn" type="button" id="brPick">Yanıt dosyalarını seç (.xlsx)</button> <span class="muted sm">veya buraya sürükleyin — birden çok dosya aynı anda işlenebilir</span></div><div id="brList" class="bt-list"></div><div id="brDet"></div></div>`;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full flex-wrap";
      foot.innerHTML = '<span class="muted sm" id="brSum" style="margin-right:auto"></span><button class="btn" data-x type="button">Kapat</button><button class="btn" data-later type="button">Sonra işle</button><button class="btn btn-primary" data-ok type="button">Seçilenleri uygula</button>';
      this.m = openModal({ title: "Bilgi talebi yanıtı", width: 940, content: body, footer: foot, cls: "modal-bt" });
      const el = this.m.el;
      this.el = el;
      foot.querySelector("[data-x]").onclick = () => {
        this.m.close();
        this.onDone?.();
      };
      foot.querySelector("[data-later]").onclick = () => this.later();
      foot.querySelector("[data-ok]").onclick = () => this.applyCur();
      const fi = el.querySelector("#brFile");
      el.querySelector("#brPick").onclick = () => fi.click();
      fi.onchange = () => this.addFiles([...fi.files]);
      const dz = el.querySelector("#brDrop");
      dz.addEventListener("dragover", (e) => {
        e.preventDefault();
      });
      dz.addEventListener("drop", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.addFiles([...e.dataTransfer.files]);
      });
      if (reqId != null) this.addStored(reqId);
      else if (files?.length) this.addFiles(files);
      else this.draw();
    }
    addStored(reqId) {
      const { requests, infoForm } = this.c;
      try {
        const req = requests.get(reqId);
        if (!req) throw new Error("Talep bulunamadı");
        const raw = requests.storedReply(reqId), r = infoForm.inspect(req, raw);
        this.entries.push({ name: "Kayıtlı yanıt", req, ...r, sel: new Set(r.rows.filter((x) => x.status === "yeni" || x.status === "degisiyor").map((x) => x.key)), stored: true });
      } catch (e) {
        this.entries.push({ name: "Kayıtlı yanıt", error: e.message });
      }
      this.cur = this.entries.length - 1;
      this.draw();
    }
    async addFiles(files) {
      const { requests, infoForm } = this.c;
      for (const f of files) {
        try {
          if (!/\.xlsx$/i.test(f.name)) throw new Error("Yalnızca .xlsx dosyaları işlenir");
          const { meta, values } = infoForm.parse(await f.arrayBuffer());
          const req = requests.byTalepId(meta.talep_id);
          if (!req) throw new Error("Bu form bu veritabanındaki bir talebe ait değil (talep bulunamadı)");
          if (req.durum === "uygulandi") throw new Error("Bu talep daha önce uygulanmış");
          if (req.durum === "iptal") throw new Error("Bu talep iptal edilmiş");
          if (this.entries.some((e) => e.req?.id === req.id)) throw new Error("Bu talep listede zaten var");
          const r = infoForm.inspect(req, values, meta);
          this.entries.push({ name: f.name, req, ...r, values, sel: new Set(r.rows.filter((x) => x.status === "yeni" || x.status === "degisiyor").map((x) => x.key)) });
        } catch (e) {
          this.entries.push({ name: f.name, error: e.message });
        }
      }
      this.cur = Math.max(0, this.entries.findIndex((e) => !e.error && !e.done));
      this.draw();
    }
    draw() {
      const el = this.el, es = this.entries;
      el.querySelector("#brList").innerHTML = es.map((e, i) => `<button type="button" class="bt-ent ${i === this.cur ? "on" : ""} ${e.error ? "err" : ""} ${e.done ? "done" : ""}" data-i="${i}">${e.error ? "⚠ " + esc(e.name) : e.done ? "✔ " : ""}${e.req ? esc(e.person.adi_soyadi) + ' <span class="muted sm">' + esc(BT_TUR[e.req.tur]) + "</span>" : ""}</button>`).join("");
      el.querySelectorAll(".bt-ent").forEach((b) => {
        b.onclick = () => {
          this.cur = +b.dataset.i;
          this.draw();
        };
      });
      const e = es[this.cur], det = el.querySelector("#brDet");
      const ok = el.querySelector("[data-ok]"), later = el.querySelector("[data-later]");
      ok.disabled = later.disabled = !e || !!e.error || !!e.done;
      if (!e) {
        det.innerHTML = '<p class="muted">Henüz dosya seçilmedi.</p>';
        el.querySelector("#brSum").textContent = "";
        return;
      }
      if (e.error) {
        det.innerHTML = `<div class="bt-warn"><b>${esc(e.name)}</b>: ${esc(e.error)}</div>`;
        return;
      }
      const rows = e.rows;
      det.innerHTML = `${e.problems.map((x) => `<div class="bt-warn">${esc(x)}</div>`).join("")}${e.warns.map((x) => `<div class="bt-warn soft">${esc(x)}</div>`).join("")}
        <p class="muted sm">${esc(e.name)} · talep ${esc(String(e.req.talep_id).slice(0, 8))} · ${e.asked} alan istenmişti, ${rows.length} alan dolu geldi${e.ignored ? `, istenmeyen ${e.ignored} alan yok sayıldı` : ""}.</p>
        ${rows.some((x) => x.sens) && this.c.access.can("reveal") ? `<label class="opt"><input type="checkbox" id="brRev" ${this.revealOn ? "checked" : ""}> Hassas verileri göster <span class="muted sm">(gösterim günlüğe yazılır)</span></label>` : ""}
        ${rows.length ? `<table class="grid-t mini bt-t"><thead><tr><th><input type="checkbox" id="brAll" ${rows.every((x) => x.status === "gecersiz" || x.status === "ayni" || e.sel.has(x.key)) ? "checked" : ""}></th><th>Alan</th><th>Mevcut değer</th><th>Gelen değer</th><th>Kontrol</th></tr></thead><tbody>${rows.map((x) => {
        const dis = x.status === "gecersiz" || x.status === "ayni", show = (v) => x.sens && !this.revealOn ? "••••••" : v === "" || v == null ? '<span class="muted">(boş)</span>' : esc(FIELD_MAP[x.key]?.t === "date" ? fmtDate(v) : v);
        return `<tr class="bt-${x.status}"><td><input type="checkbox" data-k="${x.key}" ${e.sel.has(x.key) ? "checked" : ""} ${dis ? "disabled" : ""}></td><td>${esc(x.label)}${x.sens ? ' <i class="bt-lock">hassas</i>' : ""}</td><td>${show(x.old)}</td><td>${x.err ? "" : show(x.val)}</td><td>${x.status === "gecersiz" ? "✖ " + esc(x.err) : x.status === "ayni" ? "= Aynı" : x.status === "yeni" ? "✔ Yeni" : "⚠ Değişiyor"}</td></tr>`;
      }).join("")}</tbody></table>` : '<p class="bt-warn soft">Formda doldurulmuş alan yok.</p>'}`;
      det.querySelector("#brRev")?.addEventListener("change", (ev) => {
        this.revealOn = ev.target.checked;
        if (this.revealOn && !e.logged) {
          e.logged = true;
          this.c.audit.log("Erişim", "Hassas alanlar bilgi talebi yanıt önizlemesinde gösterildi", e.person?.id);
        }
        this.draw();
      });
      det.querySelector("#brAll")?.addEventListener("change", (ev) => {
        e.sel = new Set(ev.target.checked ? rows.filter((x) => x.status === "yeni" || x.status === "degisiyor").map((x) => x.key) : []);
        this.draw();
      });
      det.querySelectorAll("input[data-k]").forEach((cb) => {
        cb.onchange = () => {
          cb.checked ? e.sel.add(cb.dataset.k) : e.sel.delete(cb.dataset.k);
          this.sum();
        };
      });
      this.sum();
    }
    sum() {
      const e = this.entries[this.cur];
      this.el.querySelector("#brSum").textContent = e && !e.error ? `${e.sel.size} alan uygulanacak, ${e.rows.filter((x) => x.status === "gecersiz").length} geçersiz` : "";
    }
    applyCur() {
      const { infoForm, requests } = this.c, e = this.entries[this.cur];
      if (!e || e.error || e.done) return;
      try {
        const n = infoForm.apply(e.req, e.rows, [...e.sel]);
        e.done = true;
        toast(`${e.person.adi_soyadi}: ${n} alan güncellendi`);
        const nx = this.entries.findIndex((x) => !x.error && !x.done);
        if (nx >= 0) this.cur = nx;
        this.draw();
        if (nx < 0) {
          this.m.close();
          this.onDone?.();
        }
      } catch (err) {
        toast(humanErr(err), "err");
      }
      void requests;
    }
    later() {
      const { requests } = this.c, e = this.entries[this.cur];
      if (!e || e.error || e.done) return;
      const vals = {};
      for (const x of e.rows) if (x.status !== "gecersiz" && x.val != null) vals[x.key] = x.val;
      for (const x of e.rows) if (x.status === "gecersiz") vals[x.key] = "";
      try {
        requests.saveReply(e.req.id, vals);
        e.done = true;
        toast("Yanıt kaydedildi; Bilgi talepleri sayfasında “Yanıt geldi” olarak işlenmeyi bekliyor");
        this.draw();
        if (!this.entries.some((x) => !x.error && !x.done)) {
          this.m.close();
          this.onDone?.();
        }
      } catch (err) {
        toast(humanErr(err), "err");
      }
    }
  };
