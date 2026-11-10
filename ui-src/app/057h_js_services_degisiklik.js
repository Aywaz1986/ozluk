  // src/js/services/degisiklik.js — Dilim 14b: personel alan hakları, değişiklik talebi ve onay kutusu
  // Haklar: ayarlar.personel_alan_hak = [{alan, hak}], hak: gizli | kilitli | onayli. Belirtilmeyen: hassas alan gizli, diğerleri kilitli.
  var PH_NOEDIT = ["sicil_no", "adi_soyadi", "bolum", "kullanici_adi", "foto", "durum", "ayrilis_tarihi", "ayrilis_nedeni"];   // hiçbir zaman değiştirilemez (kimlik/yetki alanları)
  var PH_LABEL = { gizli: "Gizli", kilitli: "Kilitli (salt okunur)", onayli: "Onaylı düzenlenir", onaysiz: "Onaysız düzenlenir (doğrudan işlenir)" };
  var PersonelHak = class {
    constructor(ctx) {
      this.c = ctx;
    }
    rules() {
      try {
        const r = JSON.parse(this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar='personel_alan_hak'")?.deger || "[]");
        return new Map(r.map((x) => [x.alan, x.hak]));
      } catch {
        return /* @__PURE__ */ new Map();
      }
    }
    fields() {
      return FIELDS.filter((f) => f.k !== "foto");
    }
    hak(f, m = this.rules()) {
      if (PH_NOEDIT.includes(f.k)) return f.s ? "gizli" : "kilitli";
      const h = m.get(f.k);
      return h && PH_LABEL[h] ? h : f.s ? "gizli" : "kilitli";
    }
    // Dilim 14d: personelin yükleyebileceği dosyalar. ayarlar.personel_belge_hak = {foto: bool, turler: [belge türü]}
    belgeHak() {
      try {
        const v = JSON.parse(this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar='personel_belge_hak'")?.deger || "{}");
        return { foto: v.foto === true, turler: Array.isArray(v.turler) ? v.turler.map(String) : [] };
      } catch {
        return { foto: false, turler: [] };
      }
    }
    saveBelgeHak(h) {
      this.c.access.require("admin");
      const v = { foto: !!h.foto, turler: [...new Set(h.turler.map(String))] };
      this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('personel_belge_hak',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(v)]);
      this.c.audit.log("Ayarlar", `Personel dosya hakları güncellendi (fotoğraf ${v.foto ? "evet" : "hayır"}, ${v.turler.length} belge türü)`);
      this.c.bus.emit("personelhak:changed");
    }
    save(map) {
      this.c.access.require("admin");
      const list = [];
      for (const f of this.fields()) {
        const h = map[f.k];
        if (h && !PH_NOEDIT.includes(f.k) && h !== (f.s ? "gizli" : "kilitli")) list.push({ alan: f.k, hak: h });
      }
      this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('personel_alan_hak',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(list)]);
      this.c.audit.log("Ayarlar", `Personel alan hakları güncellendi (${list.length} özel hak)`);
      this.c.bus.emit("personelhak:changed");
    }
  };
  var dosyaAlan = (a) => a === "foto" || String(a).startsWith("belge:");
  var dosyaEtiket = (a) => a === "foto" ? "Fotoğraf" : "Belge: " + String(a).slice(6);
  var PhPanel = class {
    constructor(ctx) {
      this.c = ctx;
    }
    mount(host) {
      this.host = host;
      this.draw();
    }
    draw() {
      const ph = this.c.phak, m = ph.rules(), bh = ph.belgeHak();
      const rows = ph.fields().map((f) => {
        const kilit = PH_NOEDIT.includes(f.k), h = ph.hak(f, m);
        const opts = Object.entries(PH_LABEL).map(([k, l]) => `<option value="${k}" ${k === h ? "selected" : ""}>${l}</option>`).join("");
        return `<tr><td><b>${esc(f.l)}</b>${f.s ? ' <span class="tag t-amb">hassas</span>' : ""}</td><td>${kilit ? `<span class="muted">${h === "gizli" ? "Gizli" : "Kilitli (değiştirilemez)"}</span>` : `<select class="inp ph-sel" data-k="${esc(f.k)}">${opts}</select>`}</td></tr>`;
      }).join("");
      this.host.innerHTML = `<p class="muted sm">Personel rolündeki kişinin <b>kendi kartında</b> her alan için hakkı. <b>Gizli</b>: görmez. <b>Kilitli</b>: görür, değiştiremez. <b>Onaylı düzenlenir</b>: değişikliği gönderir, onaydan sonra kayda geçer. <b>Onaysız düzenlenir</b>: hemen kayda geçer, değişiklik geçmişine ve günlüğe yazılır. Varsayılan: hassas alanlar gizli, diğerleri kilitli. Kimlik alanları (sicil, ad, bölüm, kullanıcı adı) hiçbir zaman değiştirilemez. Kişiyi eşleştirmek için personel kaydındaki <b>Kullanıcı adı</b> alanı kullanılır (ALAN\\kullanici ya da kullanici).</p>
      <div class="cf-wrap"><table class="grid-t mini cf-t"><thead><tr><th>Alan</th><th>Personel için</th></tr></thead><tbody>${rows}</tbody></table></div>
      <h4 class="sec mt-3">Dosya yükleme (onaylı)</h4><p class="muted sm">İşaretli dosyaları personel kendi kartından yükler; yönetici onaylayınca fotoğraf/belge kartına işlenir. İşaretlenmeyen yüklenemez.</p>
      <label class="opt"><input type="checkbox" id="phFoto" ${bh.foto ? "checked" : ""}> Fotoğraf (en çok 2 MB, resim)</label>
      ${DOC_TYPES.map((t) => `<label class="opt"><input type="checkbox" data-phtur="${esc(t)}" ${bh.turler.includes(t) ? "checked" : ""}> Belge: ${esc(t)}</label>`).join("")}
      <div class="mt-2"><button class="btn btn-primary btn-sm" type="button" data-phsave>Kaydet</button></div>`;
      this.host.querySelector("[data-phsave]").addEventListener("click", () => {
        const map = {};
        for (const s of this.host.querySelectorAll(".ph-sel")) map[s.dataset.k] = s.value;
        try {
          this.c.phak.save(map);
          this.c.phak.saveBelgeHak({ foto: this.host.querySelector("#phFoto").checked, turler: [...this.host.querySelectorAll("[data-phtur]:checked")].map((x) => x.dataset.phtur) });
          toast("Personel alan hakları kaydedildi");
        } catch (e) {
          toast(e.message, "err");
        }
      });
    }
  };
  function phShow(f, v) {
    if (v == null || v === "") return "";
    if (f.t === "date") return fmtDate(v);
    if (f.k === "gsm_no") return fmtPhone(v);
    return String(v);
  }
  // Onay kutusu: yönetici / onay yetkili kişi (kapsamındaki personel)
  var ChangeInbox = class {
    constructor(ctx) {
      this.c = ctx;
      ctx.bus.on("degisiklik:changed", () => {
        this.badge();
        if (this.m?.el?.isConnected) this.draw();
      });
    }
    badge() {
      const n = this.c.degisiklik ? this.c.degisiklik.bekleyen().length : 0, el = document.getElementById("onaycount");
      if (el) {
        el.textContent = n;
        el.hidden = !n;
      }
    }
    open() {
      if (!this.c.degisiklik) return toast("Bu özellik yalnızca sunucu bağlantısında kullanılabilir", "warn");
      this.body = document.createElement("div");
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-x type="button">Kapat</button>';
      this.m = openModal({ title: "Onay bekleyen değişiklikler", content: this.body, footer: foot, width: 940, cls: "fit" });
      foot.querySelector("[data-x]").addEventListener("click", () => this.m.close());
      this.body.addEventListener("click", (e) => this.click(e));
      this.c.degisiklik.yukle().catch((er) => toast(er.message, "err"));
      this.draw();
    }
    cur(it) {
      return this.c.database.get(`SELECT * FROM personeller WHERE id=?`, [it.pid]);
    }
    draw() {
      const L = this.c.degisiklik.bekleyen();
      const rows = L.map((it) => {
        const dos = dosyaAlan(it.alan);
        const r = this.cur(it), f = dos ? { k: it.alan, l: dosyaEtiket(it.alan), t: "text" } : FIELD_MAP[it.alan] || { k: it.alan, l: it.alan, t: "text" };
        const cak = !dos && r && String(r[it.alan] ?? "") !== String(it.eski ?? "");
        const own = it.eden === this.c.degisiklik.ben;
        return `<tr><td><input type="checkbox" data-sel="${it.id}" ${cak ? "" : "checked"}></td><td>${esc(r ? r.adi_soyadi : "#" + it.pid)}<div class="muted sm">${esc(it.tarih || "")}</div></td><td>${esc(f.l)}</td><td class="old">${dos ? "—" : esc(phShow(f, r ? r[it.alan] : it.eski))}</td><td class="new"><b>${esc(phShow(f, it.yeni))}</b>${dos ? ` <button class="btn sm" type="button" data-view="${it.id}">Önizle</button>` : ""}</td><td>${cak ? '<span class="tag t-amb" title="Kayıt, talep gönderildikten sonra değişmiş">çakışma</span>' : ""}${own && !cak ? '<span class="muted sm">kendi talebiniz</span>' : ""}</td><td><button class="btn sm" type="button" data-ok="${it.id}">${cak ? "Yine de onayla" : "Onayla"}</button> <button class="btn sm" type="button" data-no="${it.id}">Reddet</button></td></tr>`;
      }).join("");
      this.body.innerHTML = L.length ? `<p class="muted sm">${L.length} değişiklik bekliyor. Onaylanan değer kişinin kartına yazılır ve kayıt geçmişine “Personel talebi” gerekçesiyle işlenir.</p>
        <div class="hc-tw"><table class="grid-t mini"><thead><tr><th></th><th>Personel</th><th>Alan</th><th>Şimdiki</th><th>İstenen</th><th></th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="flex gap-2 items-center flex-wrap mt-2"><input class="inp" id="dgGer" maxlength="300" placeholder="Ret gerekçesi (isteğe bağlı)" style="flex:1;min-width:220px"><button class="btn" type="button" data-selno>Seçilenleri reddet</button><button class="btn btn-primary" type="button" data-selok>Seçilenleri onayla</button></div>` : '<p class="muted">Onay bekleyen değişiklik yok.</p>';
    }
    sel(id) {
      return id ? [id] : [...this.body.querySelectorAll("[data-sel]:checked")].map((x) => +x.dataset.sel);
    }
    async click(e) {
      const ok = e.target.closest("[data-ok]"), no = e.target.closest("[data-no]"), vw = e.target.closest("[data-view]");
      try {
        if (vw) await this.onizle(+vw.dataset.view);
        else if (ok) await this.onayla([+ok.dataset.ok]);
        else if (no) await this.reddet([+no.dataset.no]);
        else if (e.target.closest("[data-selok]")) await this.onayla(this.sel());
        else if (e.target.closest("[data-selno]")) await this.reddet(this.sel());
      } catch (er) {
        toast(er.message || String(er), "err");
      }
    }
    async onizle(id) {
      const f = await this.c.degisiklik.dosyaVeri(id), url = URL.createObjectURL(new Blob([f.bytes], { type: f.mime }));
      const m = openModal({ title: "Önizleme — " + f.ad, width: 760, content: f.mime === "application/pdf" ? `<iframe src="${url}" style="width:100%;height:70vh;border:0"></iframe>` : `<img src="${url}" style="max-width:100%;max-height:70vh;display:block;margin:auto" alt="">`, onClose: () => URL.revokeObjectURL(url) });
      return m;
    }
    // Dosya talebi: bayt sunucudan alınır, mevcut belge/fotoğraf yoluyla işlenir, sonra karar kapatılır
    async dosyaIsle(it) {
      const r = this.c.repo.get(it.pid);
      if (!r) throw new Error("Kişi kaydı bulunamadı");
      const f = await this.c.degisiklik.dosyaVeri(it.id), dosya = new File([f.bytes], f.ad || "dosya", { type: f.mime });
      if (it.alan === "foto") this.c.repo.update(it.pid, {}, { photo: f.bytes, sebep: `Personel fotoğraf talebi #${it.id} (${it.eden})` });
      else {
        const tur = it.alan.slice(6), var_ = this.c.database.get("SELECT id FROM belgeler WHERE personel_id=? AND tur=? ORDER BY id DESC LIMIT 1", [it.pid, tur]);
        if (var_) await this.c.docs.newVersion(var_.id, dosya);
        else await this.c.docs.add(it.pid, dosya, { tur, baslik: "" });
      }
      await this.c.degisiklik.karar(it.id, "onaylandi", "");
    }
    async onayla(ids) {
      const d = this.c.degisiklik, items = d.bekleyen().filter((x) => ids.includes(x.id));
      if (!items.length) return toast("Satır seçin", "warn");
      let n = 0;
      for (const it of items.filter((x) => dosyaAlan(x.alan))) {
        await this.dosyaIsle(it);
        n++;
      }
      const per = /* @__PURE__ */ new Map();
      for (const it of items.filter((x) => !dosyaAlan(x.alan))) {
        if (!per.has(it.pid)) per.set(it.pid, []);
        per.get(it.pid).push(it);
      }
      for (const [pid, l] of per) {
        const r = this.c.repo.get(pid), ch = {};
        if (!r) throw new Error("Kişi kaydı bulunamadı");
        for (const it of l) ch[it.alan] = it.yeni ?? "";
        const er = this.c.repo.validate({ ...r, ...ch }, pid).errors;
        if (er.length) throw new Error(`${r.adi_soyadi}: ${er.map((x) => x.msg).join("; ")} (talebi reddedebilirsiniz)`);
        this.c.repo.update(pid, ch, { sebep: `Personel talebi #${l.map((x) => x.id).join(",#")} (${l[0].eden})` });
        for (const it of l) {
          await d.karar(it.id, "onaylandi", "");
          n++;
        }
      }
      toast(`${n} değişiklik onaylandı`);
    }
    async reddet(ids) {
      const d = this.c.degisiklik, items = d.bekleyen().filter((x) => ids.includes(x.id));
      if (!items.length) return toast("Satır seçin", "warn");
      const g = this.body.querySelector("#dgGer")?.value || "";
      for (const it of items) await d.karar(it.id, "reddedildi", g);
      toast(`${items.length} değişiklik reddedildi`);
    }
  };
  ServerMode.prototype._degisiklikBagla = function () {
    const srv = this, c = this.ctx;
    const d = c.degisiklik = {
      list: [],
      ben: this.me.hesap,
      bekleyen: () => d.list.filter((x) => x.durum === "bekliyor"),
      yukle: async () => {
        const r = await srv.b.call("degisiklikListe");
        d.list = r.satirlar.map((s) => ({ id: s[0], pid: s[1], alan: s[2], eski: s[3], yeni: s[4], durum: s[5], eden: s[6], tarih: s[7], karar_veren: s[8], karar_tarih: s[9], gerekce: s[10] }));
        c.bus.emit("degisiklik:changed");
        return d.list;
      },
      gonder: async (liste) => {
        const r = await srv.b.call("degisiklikGonder", { liste });
        await d.yukle();
        return r;
      },
      dosyaGonder: async (alan, file) => {
        const buf = new Uint8Array(await file.arrayBuffer());
        const r = await srv.b.call("dosyaTalepGonder", { alan, ad: file.name, mime: file.type || "", veri: ServerMode.b64(buf) });
        await d.yukle();
        return r;
      },
      dosyaVeri: async (id) => {
        const r = await srv.b.call("dosyaTalepVeri", { id });
        return { bytes: ServerMode.unb64(r.veri), mime: r.mime, ad: r.ad };
      },
      karar: async (id, k, g) => {
        await srv.b.call("degisiklikKarar", { id, karar: k, gerekce: g || "" });
        await d.yukle();
      }
    };
    const onay = c.access.can("onay"), kendi = c.access.role === "personel";
    const b = document.getElementById("b_onay");
    if (b) b.hidden = !onay;
    clearInterval(this._dgT);
    if (!onay && !kendi) return;
    const sor = () => d.yukle().catch(() => { });
    sor();
    this._dgT = setInterval(sor, 20000);
  };
