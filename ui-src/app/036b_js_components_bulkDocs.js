  // src/js/components/bulkDocs.js
  // Toplu belge işlemleri: dosya adından kişi+tür eşleştirerek toplu yükleme (önizleme ve onayla) ve seçili kişilerin belgelerini .zip indirme
  var BulkDocs = class {
    constructor(ctx) {
      this.c = ctx;
    }
    open({ ids = null, tab = "up", pid = null } = {}) {
      this.ids = ids && ids.length ? ids : pid ? [pid] : null;
      this.defPid = pid || null;
      this.tab = tab;
      this.rows = [];
      this.people = this.c.database.all("SELECT id,sicil_no,adi_soyadi,org_id FROM personeller ORDER BY adi_soyadi");
      this.byLabel = new Map(this.people.map((p) => [this.label(p), p]));
      this.m = openModal({ title: "Toplu belge işlemleri", width: 1509, content: '<div class="bdroot ft-form"></div>', footer: '<button class="btn" data-x type="button">Kapat</button>' });
      this.m.foot.querySelector("[data-x]").onclick = () => this.m.close();
      this.root = this.m.body.querySelector(".bdroot");
      this.root.addEventListener("click", (e) => this.onClick(e));
      this.root.addEventListener("change", (e) => this.onChange(e));
      this.root.addEventListener("input", (e) => this.onInput(e));
      this.root.addEventListener("dragover", (e) => {
        if (e.target.closest("#bdDrop")) {
          e.preventDefault();
          e.target.closest("#bdDrop").classList.add("over");
        }
      });
      this.root.addEventListener("dragleave", (e) => e.target.closest("#bdDrop")?.classList.remove("over"));
      this.root.addEventListener("drop", (e) => {
        if (!e.target.closest("#bdDrop")) return;
        e.preventDefault();
        e.target.closest("#bdDrop").classList.remove("over");
        this.addFiles([...e.dataTransfer.files]);
      });
      this.draw();
    }
    label(p) {
      return `${p.adi_soyadi} (${p.sicil_no || "sicilsiz"})`;
    }
    // ---- Eşleştirme: önce ad-soyad, bulunamazsa/belirsizse sicil
    match(fileName) {
      let base = trFold(fileName.replace(/\.[^.]+$/, "").replace(/[_\-.]+/g, " ")).replace(/\s+/g, " ").trim(), numTur = "";
      const mn = /^(\d{1,2})(?=\s|$)/.exec(base);
      if (mn) {
        numTur = this.c.docs.typeByNo(+mn[1]);
        if (numTur) base = base.slice(mn[0].length).trim();
      }
      const padded = " " + base + " ";
      let cand = this.people.filter((p) => p.adi_soyadi && padded.includes(" " + trFold(p.adi_soyadi).replace(/\s+/g, " ").trim() + " "));
      let how = "ad-soyad", rest = base;
      if (cand.length > 1) {
        const max = Math.max(...cand.map((p) => p.adi_soyadi.length));
        const longest = cand.filter((p) => p.adi_soyadi.length === max);
        if (longest.length === 1) cand = longest;
      }
      if (cand.length !== 1) {
        const nums = base.split(" ").filter((t) => /^\d{3,}$/.test(t)), bySicil = this.people.filter((p) => p.sicil_no && nums.includes(trFold(String(p.sicil_no))));
        if (cand.length === 0 && bySicil.length === 1) {
          cand = bySicil;
          how = "sicil";
        } else if (cand.length > 1) {
          const ek = cand.filter((p) => bySicil.some((q) => q.id === p.id));
          if (ek.length === 1) {
            cand = ek;
            how = "ad-soyad+sicil";
          }
        }
      }
      const p = cand.length === 1 ? cand[0] : null;
      if (p) rest = base.replace(trFold(p.adi_soyadi).replace(/\s+/g, " ").trim(), " ").replace(new RegExp("\\b" + trFold(String(p.sicil_no || "#")).replace(/[^a-z0-9]/g, "") + "\\b"), " ");
      const turler = [...this.c.docs.typeCfg().filter((t) => t.aktif).map((t) => t.ad), "Diğer"].sort((a, b) => b.length - a.length);
      const t = turler.find((x) => (" " + rest + " ").includes(" " + trFold(x) + " ")) || turler.find((x) => rest.includes(trFold(x)));
      return { p, cand: cand.length > 1 ? cand : [], how: p ? how : cand.length > 1 ? "belirsiz" : "yok", tur: numTur || t || "", byNo: !!numTur };
    }
    addFiles(files) {
      for (const f of files) {
        if (this.rows.length >= 300) {
          toast("Bir seferde en çok 300 dosya", "warn");
          break;
        }
        const m = this.match(f.name);
        this.rows.push({ f, pid: m.p?.id ?? this.defPid ?? null, how: m.p ? m.how : this.defPid ? "varsayılan" : m.how, cand: m.cand, tur: m.tur, gec: "", durum: "" });
      }
      this.draw();
    }
    ok(r) {
      return r.pid && r.tur && (!this.c.docs.sureliTurler().has(r.tur) || r.gec);
    }
    draw() {
      const up = this.tab === "up", tabs = `<div class="flex gap-2" style="margin-bottom:10px"><button class="btn ${up ? "btn-primary" : ""}" data-t="up" type="button">Toplu yükleme</button><button class="btn ${up ? "" : "btn-primary"}" data-t="dl" type="button">Toplu indirme (.zip)</button></div>`;
      this.root.innerHTML = tabs + (up ? this.upHtml() : this.dlHtml());
    }
    upHtml() {
      const { access, docs } = this.c;
      if (!access.can("edit")) return '<p class="muted">Belge yükleme yetkiniz yok.</p>';
      const turler = [...docs.typeCfg().filter((t) => t.aktif).map((t) => t.ad), "Diğer"], sureli = docs.sureliTurler();
      const defP = this.defPid ? this.people.find((x) => x.id === this.defPid) : null;
      const dl = `<datalist id="bdPL">${this.people.map((p) => `<option value="${esc(this.label(p))}">`).join("")}</datalist>`;
      const body = this.rows.map((r, i) => {
        const p = r.pid ? this.people.find((x) => x.id === r.pid) : null;
        const chip = r.durum ? `<span class="tag ${r.durum.startsWith("✓") ? "t-ok" : "t-amb"}">${esc(r.durum)}</span>` : this.ok(r) ? `<span class="tag t-ok">${r.how === "sicil" ? "Eşleşti (sicil)" : "Eşleşti (ad-soyad)"}</span>` : r.how === "belirsiz" ? '<span class="tag t-amb">Birden fazla aday</span>' : '<span class="tag" style="background:#fee2e2;color:#991b1b">Eşleşmedi / eksik</span>';
        return `<tr><td class="xs">${esc(r.f.name)}</td><td><input class="inp ft-form" list="bdPL" data-bk="${i}" value="${esc(p ? this.label(p) : "")}" placeholder="${r.cand.length ? r.cand.length + " aday: yazarak seçin" : "Kişi seçin"}" style="width:230px"></td><td><select class="sel ft-form" data-bt="${i}"><option value="">Seçin…</option>${turler.map((t) => `<option ${t === r.tur ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>${sureli.has(r.tur) ? `<input type="date" class="inp ft-form" data-bg="${i}" value="${esc(r.gec)}" title="Geçerlilik tarihi" style="margin-left:4px">` : ""}</td><td class="xs muted">${r.pid && r.tur ? esc(this.c.docs.stdName(this.c.repo.get(r.pid), r.tur, r.f.name, r.pid)) : ""}</td><td>${chip}</td><td><button class="btn btn-sm" data-bx="${i}" type="button" aria-label="Çıkar">✕</button></td></tr>`;
      }).join("");
      const hazir = this.rows.filter((r) => this.ok(r) && !r.durum.startsWith("✓")).length;
      return `${dl}<div class="flex gap-2 items-center" style="margin-bottom:8px"><label class="muted sm">Dosyaların kişisi (adında kişi yoksa bu kişiye atanır):</label><input class="inp ft-form" list="bdPL" id="bdDef" value="${esc(defP ? this.label(defP) : "")}" placeholder="Kişi seçin (isteğe bağlı)" style="width:260px"></div><div class="bgdrop" id="bdDrop">Dosyaları buraya <b>sürükleyip bırakın</b> veya <label class="btn btn-sm">dosya seç…<input type="file" id="bdFiles" accept="${DOC_ACCEPT}" multiple hidden></label><div class="muted xs" style="margin-top:4px">Dosya adı örnekleri: “Ali Veli - Adli sicil.pdf” (önce ad-soyad, bulunamazsa sicil no) · “11.pdf” veya “11 - Ali Veli.pdf” (başındaki sayı belge türü numarasıdır, Ayarlar › Belge kontrol listesi). Yüklenen dosya otomatik “NN - Ad Soyad - Tür” adını alır. Önizlemeyi kontrol edip onaylamadan yükleme yapılmaz.</div></div>
      ${this.rows.length ? `<table class="grid-t mini" style="margin-top:10px"><thead><tr><th>Dosya</th><th>Kişi</th><th>Belge türü</th><th>Yeni ad</th><th>Durum</th><th></th></tr></thead><tbody>${body}</tbody></table><div class="flex gap-2 items-center" style="margin-top:10px"><span class="tag t-ok">${hazir} hazır</span><span class="tag t-amb">${this.rows.filter((r) => !this.ok(r) && !r.durum).length} elle tamamlanacak</span><span class="sp" style="flex:1"></span><button class="btn" data-a="clear" type="button">Listeyi temizle</button><button class="btn btn-primary" data-a="go" type="button" ${hazir ? "" : "disabled"}>Onayla ve yükle (${hazir})</button></div><p class="muted xs">Aynı kişide aynı türde belge varsa dosya o belgenin yeni sürümü olarak eklenir.</p>` : ""}`;
    }
    dlHtml() {
      const { access, docs } = this.c;
      if (!access.can("reveal") || !access.can("bulkout")) return '<p class="muted">Toplu belge indirme için “Hassas alanları görme” ve “Toplu çıktı” yetkisi gerekir.</p>';
      const kisi = this.ids ? this.ids.length : this.people.length, turler = [...docs.typeCfg().map((t) => t.ad), "Diğer"];
      this.dlTur = this.dlTur || new Set(turler);
      const ids = this.ids || this.people.map((p) => p.id), qs = ids.map(() => "?").join(",");
      const sayim = ids.length && ids.length < 900 ? this.c.database.get(`SELECT COUNT(*) n, COALESCE(SUM(boyut),0) b FROM belgeler WHERE personel_id IN (${qs})`, ids) : this.c.database.get("SELECT COUNT(*) n, COALESCE(SUM(boyut),0) b FROM belgeler");
      const dlist = `<datalist id="bdPL">${this.people.map((p) => `<option value="${esc(this.label(p))}">`).join("")}</datalist>`;
      const chips = (this.ids || []).map((id) => { const p = this.people.find((x) => x.id === id); return p ? `<span class="tag t-ok" style="margin:2px 4px 2px 0">${esc(this.label(p))} <button type="button" class="lnk" data-bdx="${id}" title="Kişiyi çıkar" aria-label="Kişiyi çıkar">✕</button></span>` : ""; }).join("");
      const secici = `${dlist}<div class="flex gap-2 items-center" style="margin-bottom:6px;flex-wrap:wrap"><label class="muted sm">Kişi seç:</label><input class="inp ft-form" list="bdPL" id="bdAdd" placeholder="Ad, soyad veya sicil yazın; birden çok kişi ekleyebilirsiniz" style="width:360px">${this.ids ? '<button class="btn btn-sm" type="button" data-a="hepsi">Seçimi temizle (kapsamdaki tüm kişiler)</button>' : ""}</div>${chips ? `<div style="margin-bottom:8px">${chips}</div>` : ""}`;
      return `${secici}<p><b>${kisi}</b> kişi (${this.ids ? "seçili" : "kişi seçilmedi: kapsamdaki tüm kişiler"}) · yaklaşık <b>${sayim.n}</b> belge, <b>${fmtBytes(sayim.b)}</b>. Zip düzeni: <code>Birim/Ad Soyad (sicil)/Tür.pdf</code></p>
      <p class="muted sm">İndirilecek belge türleri:</p><div class="flex gap-2" style="flex-wrap:wrap">${turler.map((t, i) => `<label class="opt"><input type="checkbox" data-dt="${esc(t)}" ${this.dlTur.has(t) ? "checked" : ""}> ${esc(t)}</label>`).join("")}</div>
      <div class="flex gap-2 items-center" style="margin-top:12px"><button class="btn btn-primary" data-a="zip" type="button">Zip oluştur ve indir</button><span id="bdProg" class="muted sm"></span></div>
      <p class="muted xs">Her belgenin açılışı işlem günlüğüne yazılır. Seçim yapılmadıysa liste ekranında kişileri işaretleyip “Belgeleri indir (.zip)” de kullanılabilir.</p>`;
    }
    onClick(e) {
      const kx = e.target.closest("[data-bdx]");
      if (kx) {
        this.ids = this.ids.filter((i) => i !== +kx.dataset.bdx);
        if (!this.ids.length) this.ids = null;
        return this.draw();
      }
      const t = e.target.closest("[data-t],[data-a],[data-bx]");
      if (!t) return;
      if (t.dataset.t) {
        this.tab = t.dataset.t;
        return this.draw();
      }
      if (t.dataset.bx != null) {
        this.rows.splice(+t.dataset.bx, 1);
        return this.draw();
      }
      if (t.dataset.a === "clear") {
        this.rows = [];
        return this.draw();
      }
      if (t.dataset.a === "hepsi") {
        this.ids = null;
        return this.draw();
      }
      if (t.dataset.a === "go") return this.upload();
      if (t.dataset.a === "zip") return this.zip();
    }
    onChange(e) {
      const t = e.target;
      if (t.id === "bdFiles") {
        this.addFiles([...t.files]);
        t.value = "";
      } else if (t.dataset.bt != null) {
        this.rows[+t.dataset.bt].tur = t.value;
        this.draw();
      } else if (t.dataset.bg != null) {
        this.rows[+t.dataset.bg].gec = t.value;
        this.draw();
      } else if (t.dataset.bk != null) {
        const r = this.rows[+t.dataset.bk], p = this.byLabel.get(t.value);
        r.pid = p ? p.id : null;
        r.how = p ? "elle" : "yok";
        this.draw();
      } else if (t.id === "bdDef") {
        const p = this.byLabel.get(t.value);
        this.defPid = p ? p.id : null;
        if (p) for (const r of this.rows) if (!r.pid) {
          r.pid = p.id;
          r.how = "varsayılan";
        }
        this.draw();
      } else if (t.id === "bdAdd") {
        const p = this.byLabel.get(t.value);
        if (p) this.ids = [...new Set([...(this.ids || []), p.id])];
        else if (t.value.trim()) toast("Listeden bir kişi seçin", "warn");
        this.draw();
      } else if (t.dataset.dt != null) {
        t.checked ? this.dlTur.add(t.dataset.dt) : this.dlTur.delete(t.dataset.dt);
      }
    }
    onInput() {
    }
    async upload() {
      const { docs, audit } = this.c;
      let ok = 0, yeniSurum = 0, hata = 0;
      const go = this.root.querySelector('[data-a="go"]');
      if (go) go.disabled = true;
      for (const r of this.rows) {
        if (!this.ok(r) || r.durum.startsWith("✓")) continue;
        try {
          const var_ = docs.list(r.pid).find((b) => b.tur === r.tur);
          if (var_) {
            await docs.newVersion(var_.id, r.f, { gecerlilik: r.gec });
            yeniSurum++;
            r.durum = "✓ Yeni sürüm";
          } else {
            await docs.add(r.pid, r.f, { tur: r.tur, baslik: "", gecerlilik: r.gec });
            ok++;
            r.durum = "✓ Yüklendi";
          }
        } catch (e) {
          hata++;
          r.durum = "Hata: " + (e.message || e);
        }
        this.draw();
        await new Promise((x) => setTimeout(x));
      }
      audit.log("Toplu belge yükleme", `${ok} yeni belge, ${yeniSurum} yeni sürüm, ${hata} hata`);
      toast(`${ok} belge yüklendi${yeniSurum ? `, ${yeniSurum} yeni sürüm` : ""}${hata ? `, ${hata} hata` : ""}`, hata ? "warn" : "ok");
      this.c.bus.emit("db:changed", { lazy: true });
    }
    async zip() {
      const { docs, org, audit } = this.c, prog = this.root.querySelector("#bdProg"), safe = (s) => String(s || "").replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, " ").trim().slice(0, 80) || "_";
      if (!globalThis.JSZip) return toast("Zip kütüphanesi yüklenemedi", "err");
      const ids = new Set(this.ids || this.people.map((p) => p.id)), sel = this.dlTur;
      const list = this.people.filter((p) => ids.has(p.id)).flatMap((p) => docs.list(p.id).filter((b) => sel.has(b.tur)).map((b) => ({ p, b })));
      if (!list.length) return toast("İndirilecek belge yok", "warn");
      const zip = new globalThis.JSZip(), used = /* @__PURE__ */ new Set(), tek = new Set(list.map((x) => x.p.id)).size === 1;
      let n = 0;
      try {
        for (const { p, b } of list) {
          prog.textContent = `${++n} / ${list.length} belge hazırlanıyor…`;
          const d = await docs.blob(b.id), ext = (d.name.match(/\.[^.]+$/) || [".bin"])[0], birim = safe(p.org_id ? org.pathNames(p.org_id).slice(-1)[0] : "Birimsiz");
          let ad = tek ? safe(b.tur) : `${birim}/${safe(p.adi_soyadi)} (${safe(p.sicil_no || "sicilsiz")})/${safe(b.tur)}`, yol = ad + ext, k = 2;
          while (used.has(yol)) yol = `${ad}_${k++}${ext}`;
          used.add(yol);
          zip.file(yol, d.bytes);
          if (n % 5 === 0) await new Promise((x) => setTimeout(x));
        }
        prog.textContent = "Zip sıkıştırılıyor…";
        const blob = await zip.generateAsync({ type: "blob", compression: "STORE" });
        download(blob, tek ? `Belgeler_${safe(list[0].p.adi_soyadi)}_${safe(list[0].p.sicil_no || "sicilsiz")}.zip` : `Ozluk-Belgeler_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.zip`);
        audit.log("Toplu belge indirme", `${list.length} belge, ${new Set(list.map((x) => x.p.id)).size} kişi`);
        prog.textContent = `${list.length} belge indirildi.`;
      } catch (e) {
        prog.textContent = "";
        toast(e.message || String(e), "err");
      }
    }
  };
