  // src/js/components/requestsView.js
  // "Bilgi talepleri" sayfası: açık / yanıt gelen / süresi geçen / tamamlanan / iptal edilen talepler
  var RequestsView = class {
    constructor(ctx) {
      this.c = ctx;
      this.root = null;
      this.active = false;
      this.tab = "acik";
      this.sel = new Set();
      this.q = "";
      const again = () => this.active && this.render();
      ctx.bus.on("db:changed", again);
      ctx.bus.on("db:replaced", again);
      ctx.bus.on("degisiklik:changed", again);
    }
    mount(el) {
      this.root = document.createElement("div");
      this.root.className = "host";
      el.replaceChildren(this.root);
      this.active = true;
      this.root.addEventListener("click", (e) => this.onClick(e));
      this.root.addEventListener("input", (e) => {
        if (e.target.id !== "btQ") return;
        this.q = e.target.value;
        this.render();
        const i = this.root.querySelector("#btQ");
        i.focus();
        i.setSelectionRange(i.value.length, i.value.length);
      });
      this.root.addEventListener("change", (e) => {
        const ck = e.target.closest("[data-pick]");
        if (!ck) return;
        const id = +ck.dataset.pick;
        ck.checked ? this.sel.add(id) : this.sel.delete(id);
        this.render();
      });
      this.render();
    }
    unmount() {
      this.active = false;
    }
    pred() {
      return {
        acik: (r) => r.state === "gonderildi" || r.state === "gecti",
        yanit: (r) => r.state === "yanit",
        gecti: (r) => r.state === "gecti",
        tamam: (r) => r.state === "uygulandi",
        iptal: (r) => r.state === "iptal",
        onay: () => false
      };
    }
    // Arama: ad soyad, sicil veya e-posta (Türkçe karakter/büyük-küçük harf duyarsız)
    match(r) {
      const q = trFold(this.q.trim());
      return !q || trFold([r.adi_soyadi, r.sicil_no, r.eposta].join(" ")).includes(q);
    }
    rows(filtered = true) {
      return this.c.requests.list().filter(this.pred()[this.tab]).filter((r) => !filtered || this.match(r));
    }
    render() {
      if (!this.root) return;
      const { requests, access } = this.c;
      const q = requests.counts(), all = requests.list();
      const P = this.pred(), hit = this.q.trim() ? all.filter((r) => this.match(r)) : null;
      const cnt = hit ? Object.fromEntries(Object.keys(P).map((k) => [k, hit.filter(P[k]).length])) : { acik: q.gonderildi + q.gec, yanit: q.yanit, gecti: q.gec, tamam: q.tamam, iptal: all.filter((r) => r.state === "iptal").length };
      const onayOn = !!(this.c.degisiklik && access.can("onay"));
      const onayN = onayOn ? this.c.degisiklik.bekleyen().length : 0;
      const TABS2 = [["acik", "Açık talepler"], ["yanit", "Yanıt gelenler"], ["gecti", "Süresi geçenler"], ["tamam", "Tamamlananlar"], ["iptal", "İptal"]];
      if (onayOn) TABS2.push(["onay", "Onay bekleyenler"]);
      const rows = this.tab === "onay" ? [] : this.rows();
      const ids = new Set(this.rows(false).map((r) => r.id));
      for (const id of [...this.sel]) if (!ids.has(id)) this.sel.delete(id);
      const remindable = rows.filter((r) => r.durum === "gonderildi");
      const turL = { yeni: "Yeni personel", eksik: "Eksik bilgi", guncelle: "Güncelleme" };
      const durL = (r) => r.state === "yanit" ? '<span class="tag t-amb">Yanıt geldi</span>' : r.state === "gecti" ? `<span class="tag t-red">${Math.abs(r.kalan)} gün gecikti</span>` : r.state === "gonderildi" ? `<span class="tag t-blue">${r.kalan} gün kaldı</span>` : r.state === "uygulandi" ? '<span class="tag t-ok">Uygulandı</span>' : '<span class="tag">İptal</span>';
      const actions = (r) => {
        const b = (a, l, cls = "") => `<button class="btn btn-sm ${cls}" data-act="${a}" data-id="${r.id}" data-need="edit" type="button">${l}</button>`;
        if (r.state === "yanit") return b("process", "Yanıtı işle", "btn-primary") + b("cancel", "İptal");
        if (r.state === "gonderildi" || r.state === "gecti") return b("remind", "Hatırlat") + b("process", "Yanıtı yükle") + b("cancel", "İptal");
        if (r.state === "iptal") return b("resend", "Yeniden gönder");
        return "";
      };
      this.root.innerHTML = `<div class="pane fs-talep scroll"><div class="bt-head"><h2 class="ft-baslik">Bilgi talepleri ve güncelleme</h2><div class="grow"></div>
      <input type="search" id="btQ" class="inp" style="width:260px" placeholder="Ad, sicil veya e-posta ara…" value="${esc(this.q)}" aria-label="Talep ara"><button class="btn" data-act="load" data-need="edit" type="button">Yanıt dosyalarını yükle…</button>
      <button class="btn" data-act="bulk" data-need="edit" type="button">Toplu talep…</button><button class="btn btn-primary" data-act="new" data-need="edit" type="button">+ Yeni talep</button></div>
      <div class="bt-tabs" role="tablist">${TABS2.map(([k, l]) => `<button class="bt-tab" role="tab" aria-selected="${this.tab === k}" data-tab="${k}" type="button">${l} ${k === "onay" ? `<span class="bt-n bt-red" id="onaycount" ${onayN ? "" : "hidden"}>${onayN}</span>` : `<span class="bt-n">${cnt[k]}</span>`}</button>`).join("")}</div>
      ${this.tab === "onay" ? '<div id="btOnay"></div>' : ""}
      ${remindable.length && this.tab !== "tamam" && this.tab !== "onay" ? `<div class="bt-bulk"><span class="muted sm">${this.sel.size ? this.sel.size + " talep seçili" : "Hatırlatılacak talepleri seçin"}</span><button class="btn btn-sm" data-act="bulkRemind" data-need="edit" type="button" ${this.sel.size ? "" : "disabled"}>Seçilenleri hatırlat (.eml paketi)</button><button class="btn btn-sm" data-act="selAll" type="button">${this.sel.size === remindable.length ? "Seçimi kaldır" : "Tümünü seç"}</button></div>` : ""}
      ${this.tab === "onay" ? "" : rows.length ? `<table class="tbl bt-tbl"><thead><tr><th></th><th>Personel</th><th>Tür</th><th>Alan</th><th>E-posta</th><th>Gönderim</th><th>Son tarih</th><th>Durum</th><th>Hatırlatma</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.durum === "gonderildi" ? `<input type="checkbox" data-pick="${r.id}" ${this.sel.has(r.id) ? "checked" : ""} aria-label="Seç">` : ""}</td><td><button class="lnk" data-open="${r.personel_id}" type="button">${esc(r.adi_soyadi || "(silinmiş)")}</button><div class="muted xs">${esc(r.sicil_no || "")}</div></td><td>${turL[r.tur] || r.tur}</td><td>${r.keys.length}</td><td>${esc(r.eposta || "")}</td><td>${fmtDate((r.gonderim || "").slice(0, 10))}</td><td>${fmtDate(r.son_tarih)}</td><td>${durL(r)}</td><td>${r.hatirlatma || 0}${r.son_hatirlatma ? `<div class="muted xs">${fmtDate(String(r.son_hatirlatma).slice(0, 10))}</div>` : ""}</td><td class="bt-act">${actions(r)}</td></tr>`).join("")}</tbody></table>` : `<p class="muted bt-empty">${this.q.trim() ? "Aramaya uyan talep yok (diğer sekmelere bakın)." : "Bu sekmede talep yok."}</p>`}
      </div>`;
      if (this.tab === "onay") this.c.inbox?.embed(this.root.querySelector("#btOnay"));
      for (const b of this.root.querySelectorAll("[data-need]")) if (!access.can(b.dataset.need)) b.disabled = true;
    }
    async onClick(e) {
      const { requests, bus } = this.c;
      const tab = e.target.closest("[data-tab]");
      if (tab) {
        this.tab = tab.dataset.tab;
        this.sel.clear();
        return this.render();
      }
      const op = e.target.closest("[data-open]");
      if (op) return bus.emit("personel:open", { id: +op.dataset.open });
      const a = e.target.closest("[data-act]");
      if (!a) return;
      const act = a.dataset.act, id = +a.dataset.id;
      try {
        if (act === "new") return this.pickPerson();
        if (act === "bulk") return bus.emit("info:bulk", { onDone: () => this.active && this.render() });
        if (act === "load") return bus.emit("info:process", { reqId: null, onDone: () => this.render() });
        if (act === "process") return bus.emit("info:process", { reqId: requests.get(id).durum === "yanit" ? id : null, onDone: () => this.render() });
        if (act === "remind") return await this.remind([id]);
        if (act === "bulkRemind") return await this.remind([...this.sel]);
        if (act === "selAll") {
          const all = this.rows().filter((r) => r.durum === "gonderildi").map((r) => r.id);
          if (this.sel.size === all.length) this.sel.clear();
          else all.forEach((i) => this.sel.add(i));
          return this.render();
        }
        if (act === "cancel") {
          const ok = await confirmDialog({ title: "Talep iptal edilsin mi?", message: "<p>Talep iptal edilir; personelin dönen formu artık işlenemez. İsterseniz sonra yeniden gönderebilirsiniz.</p>", buttons: [{ id: "n", label: "Vazgeç" }, { id: "y", label: "Talebi iptal et", kind: "danger" }] });
          if (ok !== "y") return;
          requests.cancel(id);
          return toast("Talep iptal edildi");
        }
        if (act === "resend") {
          requests.resend(id);
          return await this.remind([id], true);
        }
      } catch (err) {
        console.error(err);
        toast(humanErr(err), "err");
      }
    }
    // Hatırlatma: her talep için Outlook taslağı (.eml); birden çoksa zip
    async remind(ids, resend = false) {
      const { requests, repo, infoForm } = this.c;
      const out = [];
      for (const id of ids) {
        const req = requests.get(id);
        const person = req && repo.get(req.personel_id);
        if (!req || !person) continue;
        const d = await infoForm.draft(person, { ...req, keys: requests._dec(req).keys });
        const mail = resend ? d.mail : requests.remindMail(person, { ...req, keys: requests._dec(req).keys }, d.mail);
        const eml = buildEml({ ...mail, filename: d.filename, bytes: d.bytes });
        out.push({ name: `Hatirlatma_${btAscii(person.sicil_no)}.eml`, eml, id, noMail: !req.eposta });
        if (!resend) requests.remind(id);
      }
      if (!out.length) return;
      if (out.length === 1) download(out[0].eml, out[0].name);
      else {
        const zip = new globalThis.JSZip();
        for (const o of out) zip.file(o.name, await o.eml.arrayBuffer());
        download(await zip.generateAsync({ type: "blob" }), `Bilgi-Talebi-Hatirlatmalari_${todayIso()}.zip`);
      }
      this.sel.clear();
      const nm = out.filter((o) => o.noMail).length;
      toast(`${out.length} Outlook taslağı hazırlandı${nm ? ` (${nm} talepte e-posta adresi yok)` : ""}`);
    }
    // "+ Yeni talep": personel ara ve seç
    pickPerson() {
      const { repo, bus } = this.c;
      const body = `<div class="bt-dlg"><input class="inp ft-form" id="bpQ" placeholder="Ad soyad veya sicil ara…" autocomplete="off"><div id="bpL" class="bt-list"></div></div>`;
      const m = openModal({ title: "Talep için personel seç", width: 560, content: body, footer: '<button class="btn" data-x type="button">Vazgeç</button>' });
      const el = m.el, inp = el.querySelector("#bpQ"), L = el.querySelector("#bpL");
      const draw = () => {
        const rows = repo.list({ filters: { durum: "aktif", q: inp.value.trim() }, pageSize: 12 }).rows;
        L.innerHTML = rows.length ? rows.map((r) => `<button class="bt-ent" data-p="${r.id}" type="button"><span class="bt-t">${esc(r.adi_soyadi)}</span><span class="muted sm"> ${esc(r.sicil_no || "")} ${esc(r.bolum || "")}</span></button>`).join("") : '<p class="muted">Eşleşen personel yok.</p>';
      };
      inp.addEventListener("input", draw);
      L.addEventListener("click", (e) => {
        const b = e.target.closest("[data-p]");
        if (!b) return;
        m.close();
        bus.emit("info:request", { personId: +b.dataset.p, onDone: () => this.active && this.render() });
      });
      el.querySelector("[data-x]").onclick = () => m.close();
      draw();
      inp.focus();
    }
  };
