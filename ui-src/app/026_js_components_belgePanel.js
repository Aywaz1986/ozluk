  // src/js/components/belgePanel.js
  var BelgePanel = class {
    constructor(ctx, getId, rerender) {
      this.c = ctx;
      this.getId = getId;
      this.rerender = rerender;
    }
    html() {
      const { docs, access } = this.c, id = this.getId(), list = docs.list(id), canEdit = access.can("edit"), canDel = access.can("delete"), canSee = access.can("reveal"), rec = this.c.repo.get(id), kapsam = docs.kapsamda(rec), sureli = docs.sureliTurler(), bugun = new Date().toISOString().slice(0, 10), esik = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
      const total = list.reduce((a, b) => a + b.boyut, 0), cfg = docs.typeCfg(), flt = this.filter || "all";
      const durum = (b) => !b.gecerlilik ? "ok" : b.gecerlilik < bugun ? "dolmus" : b.gecerlilik <= esik ? "yaklasan" : "ok";
      const req = kapsam ? docs.required() : [], have = new Set(list.map((b) => b.tur));
      const eksik = req.filter((t) => !have.has(t)), yuklu = req.length - eksik.length;
      const yak = list.filter((b) => durum(b) === "yaklasan").length, dol = list.filter((b) => durum(b) === "dolmus").length;
      const pct = req.length ? Math.round(yuklu * 100 / req.length) : 0;
      const sum = `<div class="bgsum">${req.length ? `<div class="bgring" style="--p:${pct}" title="Zorunlu belge doluluğu"><b>%${pct}</b></div>` : ""}<div class="bgstat">${req.length ? `<div><span>Zorunlu</span><strong>${yuklu} / ${req.length}</strong></div><div><span>Eksik zorunlu</span><strong style="color:${eksik.length ? "var(--red,#c62828)" : "inherit"}">${eksik.length}</strong></div>` : ""}<div><span>Toplam belge</span><strong>${list.length}</strong></div><div><span>Süresi yaklaşan</span><strong style="color:${yak ? "#b45309" : "inherit"}">${yak}</strong></div><div><span>Süresi dolmuş</span><strong style="color:${dol ? "var(--red,#c62828)" : "inherit"}">${dol}</strong></div></div>${list.length ? `<select class="sel ft-form" id="bgFlt" aria-label="Süz"><option value="all"${flt === "all" ? " selected" : ""}>Tümü</option><option value="eksik"${flt === "eksik" ? " selected" : ""}>Yalnız eksik</option><option value="yak"${flt === "yak" ? " selected" : ""}>Süresi yaklaşan/dolmuş</option></select><button class="btn" type="button" data-bg="zipkisi" title="Bu kişinin tüm belgelerini tek .zip olarak indir">⬇ Belgeleri indir (.zip)</button>` : ""}</div>`;
      const icon = (t) => /sağlık/i.test(t) ? "🩺" : /kimlik|nüfus/i.test(t) ? "🪪" : /diploma|sertifika/i.test(t) ? "🎓" : /sözleşme/i.test(t) ? "✍️" : "📄";
      const tag = (b) => { const d = durum(b); return b.gecerlilik ? (d === "dolmus" ? ` <span class="tag" style="background:#fee2e2;color:#991b1b">Süresi doldu · ${esc(b.gecerlilik)}</span>` : d === "yaklasan" ? ` <span class="tag t-amb">Yakında dolar · ${esc(b.gecerlilik)}</span>` : ` <span class="tag t-ok">✓ Geçerli · ${esc(b.gecerlilik)}</span>`) : ` <span class="tag t-ok">✓ Yüklendi</span>`; };
      const docRow = (b) => `<div class="bgrow ${durum(b) === "dolmus" ? "er" : durum(b) === "yaklasan" ? "wr" : "ok"}"><div class="bgic">${icon(b.tur)}</div><div><b>${esc(b.tur)}</b> · ${esc(b.baslik)}${(b.surum || 1) > 1 ? ` <span class="tag">Sürüm ${b.surum}</span>` : ""}${tag(b)}<div class="bgm">${esc(b.dosya_adi)} · ${fmtBytes(b.boyut)}${b.asil_boyut > b.boyut * 1.15 ? ` (asıl ${fmtBytes(b.asil_boyut)})` : ""} · ${esc(b.tarih)} · ${esc(b.yukleyen || "")}</div></div><div class="bgacts">${canSee ? `<button class="btn btn-sm" data-bg="open" data-id="${b.id}" type="button">Önizle</button><button class="btn btn-sm" data-bg="dl" data-id="${b.id}" type="button">İndir</button>` : '<span class="muted xs">Görüntüleme yetkisi yok</span>'}${(b.surum || 1) > 1 ? `<button class="btn btn-sm" data-bg="hist" data-id="${b.id}" type="button">Geçmiş</button>` : ""}${canEdit ? `<label class="btn btn-sm" title="Yeni sürüm yükle">Yeni sürüm<input type="file" data-bg-ver="${b.id}" accept="${DOC_ACCEPT}" hidden></label>` : ""}${canDel ? `<button class="btn btn-sm" data-bg="del" data-id="${b.id}" type="button" aria-label="Belgeyi sil">Sil</button>` : ""}</div></div>`;
      const slot = (t, zor) => `<div class="bgrow ${zor ? "er" : ""}"><div class="bgic">${icon(t.ad)}</div><div><b>${esc(t.ad)}</b> ${zor ? '<span class="tag" style="background:#fee2e2;color:#991b1b">● Eksik · zorunlu</span>' : '<span class="tag">İsteğe bağlı</span>'}<div class="bgm">${esc(t.aciklama || "Henüz yüklenmedi")}${t.sureli ? " · süreli" : ""}</div></div><div class="bgacts">${canEdit ? `<button class="btn btn-sm ${zor ? "btn-primary" : ""}" data-bg="pick" data-tur="${esc(t.ad)}" type="button">Yükle</button>` : ""}</div></div>`;
      const rows = [], bilinen = new Set(cfg.map((t) => t.ad));
      for (const t of cfg) {
        const mine = list.filter((b) => b.tur === t.ad);
        if (mine.length) mine.forEach((b) => { if (flt === "all" || (flt === "yak" && durum(b) !== "ok")) rows.push(docRow(b)); });
        else if (t.aktif && flt !== "yak" && (flt === "all" || req.includes(t.ad))) {
          const zor = req.includes(t.ad);
          if (zor || flt === "all") rows.push(slot(t, zor));
        }
      }
      if (flt !== "eksik") list.filter((b) => !bilinen.has(b.tur)).forEach((b) => { if (flt === "all" || durum(b) !== "ok") rows.push(docRow(b)); });
      const add = canEdit ? `<div class="bgadd ft-form" style="margin-top:10px"><select class="sel ft-form" id="bgTur">${DOC_TYPES.map((t) => `<option>${esc(t)}</option>`).join("")}</select>
      <input class="inp ft-form" id="bgBas" placeholder="Başlık (isteğe bağlı, örn. Lisans diploması)">
      <label class="opt" id="bgGecW" ${sureli.has(DOC_TYPES[0]) ? "" : "hidden"}>Geçerlilik: <input type="date" class="inp ft-form" id="bgGec"></label>
      <button class="btn" type="button" data-bg="toplu" title="Birden çok dosyayı dosya adından eşleştirerek yükle / bu kişinin belgelerini zip indir">Toplu belge…</button>
      <label class="btn btn-primary">＋ Belge yükle<input type="file" id="bgFile" data-bg-file accept="${DOC_ACCEPT}" multiple hidden></label></div>
      <div class="bgdrop" id="bgDrop">Dosyaları buraya <b>sürükleyip bırakın</b> (yukarıda seçili türle eklenir) · PDF en çok ${fmtBytes(LIMITS.pdf)}, JPG/PNG/WEBP olduğu gibi saklanır (küçültülmez) · kayıt başına en çok ${LIMITS.perRec} belge</div>` : "";
      return `<div class="bgroot">${sum}<div class="bglist">${rows.join("") || '<p class="muted" style="padding:14px">Gösterilecek belge yok.</p>'}</div>${add}<p class="muted sm mt-2">${list.length} belge, toplam ${fmtBytes(total)}. Belgeler veritabanında saklanır; açma/indirme işlemleri günlüğe yazılır.</p></div>`;
    }
    setFilter(v) {
      this.filter = v;
      this.rerender();
    }
    // Sürükle-bırak: bırakılan dosyalar seçili türle yüklenir
    drop(files) {
      if (!files?.length) return;
      this.addFiles({ files, set value(_) {} });
    }
    pick(tur) {
      const sel = document.getElementById("bgTur");
      if (sel) {
        sel.value = tur;
        this.tarSecim();
      }
      document.getElementById("bgFile")?.click();
    }
    async addFiles(input) {
      const files = [...input.files];
      input.value = "";
      if (!files.length) return;
      const tur = document.getElementById("bgTur")?.value, bas = document.getElementById("bgBas")?.value || "", gec = document.getElementById("bgGecW")?.hidden ? "" : document.getElementById("bgGec")?.value || "";
      if (this.c.docs.sureliTurler().has(tur) && !gec) return toast("Bu belge türü süreli: geçerlilik tarihini girin", "warn");
      let ok = 0;
      for (const f of files) {
        try {
          const r = await this.c.docs.add(this.getId(), f, { tur, gecerlilik: gec, baslik: files.length === 1 ? bas : "" });
          ok++;
          if (r.after < r.before * 0.85) toast(`${r.name}: ${fmtBytes(r.before)} → ${fmtBytes(r.after)}`);
        } catch (e) {
          toast(e.message, "err");
        }
      }
      if (ok) toast(`${ok} belge eklendi`);
      this.rerender();
    }
    async addVersion(input) {
      const f = input.files[0], id = +input.dataset.bgVer;
      input.value = "";
      if (!f) return;
      try {
        const row = this.c.docs.list(this.getId()).find((x) => x.id === id);
        let gec = "";
        if (this.c.docs.sureliTurler().has(row?.tur)) {
          gec = await promptDialog({ title: "Geçerlilik tarihi", label: "Yeni sürümün geçerlilik tarihi (YYYY-AA-GG)", value: "" });
          if (!gec) return toast("Süreli tür: geçerlilik tarihi gerekli", "warn");
        }
        const r = await this.c.docs.newVersion(id, f, { gecerlilik: gec });
        toast(`Sürüm ${r.surum} yüklendi (eski sürüm geçmişte; en çok 3 sürüm tutulur)`);
        this.rerender();
      } catch (e) {
        toast(e.message, "err");
      }
    }
    async history(id) {
      const canSee = this.c.access.can("reveal"), row = this.c.docs.list(this.getId()).find((x) => x.id === id);
      let v = [];
      try {
        v = await this.c.docs.versions(id);
      } catch (e) {
        return toast(e.message, "err");
      }
      const cur = row ? `<tr><td><b>Sürüm ${row.surum || 1}</b> <span class="tag t-ok">güncel</span></td><td>${esc(row.dosya_adi)}</td><td>${esc(row.tarih)}<div class="muted xs">${esc(row.yukleyen || "")}</div></td><td></td></tr>` : "";
      const rows = v.map((x) => `<tr><td><b>Sürüm ${x.surum}</b></td><td>${esc(x.dosya_adi)}<div class="muted xs">${fmtBytes(x.boyut)}</div></td><td>${esc(x.tarih)}<div class="muted xs">${esc(x.yukleyen || "")}</div></td><td>${canSee ? `<button class="btn btn-sm" data-vh="open" data-sid="${x.id}" type="button">Aç</button><button class="btn btn-sm" data-vh="dl" data-sid="${x.id}" type="button">İndir</button>` : ""}</td></tr>`).join("");
      const m = openModal({ title: "Sürüm geçmişi", width: 760, content: `<table class="grid-t mini"><thead><tr><th>Sürüm</th><th>Dosya</th><th>Tarih / ekleyen</th><th></th></tr></thead><tbody>${cur}${rows}</tbody></table><p class="muted sm mt-2">Güncel sürümle birlikte en çok 3 sürüm tutulur; daha eskisi otomatik silinir. Her işlem günlüğe yazılır.</p>`, footer: '<button class="btn" data-x type="button">Kapat</button>' });
      m.foot.querySelector("[data-x]").onclick = () => m.close();
      m.body.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-vh]");
        if (!b) return;
        try {
          const d = await this.c.docs.versionBlob(+b.dataset.sid), blob = new Blob([d.bytes], { type: d.mime });
          if (b.dataset.vh === "dl") download(blob, d.name);
          else {
            const url = URL.createObjectURL(blob);
            if (d.mime === "application/pdf") {
              if (!window.open(url, "_blank")) download(blob, d.name);
              setTimeout(() => URL.revokeObjectURL(url), 12e4);
            } else {
              const m2 = openModal({ title: esc(d.title), width: 980, content: `<div class="bgview"><img src="${url}" alt="${esc(d.title)}"></div>`, footer: '<button class="btn" data-x type="button">Kapat</button>' });
              m2.foot.querySelector("[data-x]").onclick = () => m2.close();
            }
          }
        } catch (err) {
          toast(err.message, "err");
        }
      });
    }
    tarSecim() {
      const t = document.getElementById("bgTur")?.value, w = document.getElementById("bgGecW");
      if (w) w.hidden = !this.c.docs.sureliTurler().has(t);
    }
    async click(e) {
      const b = e.target.closest("[data-bg]");
      if (!b) return;
      const id = +b.dataset.id, a = b.dataset.bg;
      try {
        if (a === "zipkisi") return this.c.bus.emit("ui:belgeler", { ids: [this.getId()], tab: "dl" });
        if (a === "toplu") return this.c.bus.emit("ui:belgeler", { pid: this.getId(), tab: "up" });
        if (a === "hist") return this.history(id);
        if (a === "del") {
          const ok = await confirmDialog({ title: "Belgeyi sil", message: "<p>Bu belge kalıcı olarak silinecek.</p>", buttons: [{ id: "n", label: "Vazgeç" }, { id: "y", label: "Sil", kind: "danger" }] });
          if (ok === "y") {
            await this.c.docs.remove(id);
            this.rerender();
          }
        } else if (a === "dl") {
          const d = await this.c.docs.blob(id);
          download(new Blob([d.bytes], { type: d.mime }), d.name);
        } else if (a === "pick") {
          this.pick(b.dataset.tur);
        } else if (a === "open") {
          const d = await this.c.docs.blob(id), url = URL.createObjectURL(new Blob([d.bytes], { type: d.mime }));
          const body = d.mime === "application/pdf" ? `<iframe class="bgprev" src="${url}" title="${esc(d.title)}"></iframe>` : `<div class="bgview"><img src="${url}" alt="${esc(d.title)}"></div>`;
          const m = openModal({ title: esc(d.title), width: 980, content: body, footer: '<button class="btn" data-d type="button">İndir</button><button class="btn" data-x type="button">Kapat</button>' });
          m.foot.querySelector("[data-x]").onclick = () => { m.close(); URL.revokeObjectURL(url); };
          m.foot.querySelector("[data-d]").onclick = () => download(new Blob([d.bytes], { type: d.mime }), d.name);
        }
      } catch (err) {
        toast(err.message, "err");
      }
    }
  };

