  // src/js/components/belgePanel.js
  var BelgePanel = class {
    constructor(ctx, getId, rerender) {
      this.c = ctx;
      this.getId = getId;
      this.rerender = rerender;
    }
    html() {
      const { docs, access } = this.c, id = this.getId(), list = docs.list(id), canEdit = access.can("edit"), canDel = access.can("delete"), canSee = access.can("reveal"), rec = this.c.repo.get(id), kapsam = docs.kapsamda(rec), sureli = docs.sureliTurler(), bugun = new Date().toISOString().slice(0, 10), esik = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
      const total = list.reduce((a, b) => a + b.boyut, 0);
      const add = canEdit ? `<div class="bgadd ft-form"><select class="sel ft-form" id="bgTur">${DOC_TYPES.map((t) => `<option>${esc(t)}</option>`).join("")}</select>
      <input class="inp ft-form" id="bgBas" placeholder="Başlık (isteğe bağlı, örn. Lisans diploması)">
      <label class="opt" id="bgGecW" ${sureli.has(DOC_TYPES[0]) ? "" : "hidden"}>Geçerlilik: <input type="date" class="inp ft-form" id="bgGec"></label>
      <label class="btn btn-primary">Dosya seç…<input type="file" id="bgFile" data-bg-file accept="${DOC_ACCEPT}" multiple hidden></label></div>
      <p class="muted sm">PDF (en çok ${fmtBytes(LIMITS.pdf)}), JPG, PNG veya WEBP. Resimler yüklenirken otomatik küçültülüp sıkıştırılır. Bir kayda en çok ${LIMITS.perRec} belge.</p>` : "";
      const rows = list.map((b) => `<tr><td>${esc(b.tur)}</td><td><b>${esc(b.baslik)}</b>${(b.surum || 1) > 1 ? ` <span class="tag">Sürüm ${b.surum}</span>` : ""}${b.gecerlilik ? (b.gecerlilik < bugun ? ` <span class="tag t-amb" style="background:#fee2e2;color:#991b1b">Süresi doldu · ${esc(b.gecerlilik)}</span>` : b.gecerlilik <= esik ? ` <span class="tag t-amb">Yakında dolar · ${esc(b.gecerlilik)}</span>` : ` <span class="tag t-ok">Geçerli · ${esc(b.gecerlilik)}</span>`) : ""}<div class="muted xs">${esc(b.dosya_adi)}</div></td><td>${fmtBytes(b.boyut)}${b.asil_boyut > b.boyut * 1.15 ? `<div class="muted xs">asıl ${fmtBytes(b.asil_boyut)}</div>` : ""}</td><td class="xs">${esc(b.tarih)}<div class="muted">${esc(b.yukleyen || "")}</div></td>
      <td class="bgact">${canEdit ? `<label class="btn btn-sm" title="Yeni sürüm yükle">Yeni sürüm<input type="file" data-bg-ver="${b.id}" accept="${DOC_ACCEPT}" hidden></label>` : ""}${(b.surum || 1) > 1 ? `<button class="btn btn-sm" data-bg="hist" data-id="${b.id}" type="button">Geçmiş</button>` : ""}${canSee ? `<button class="btn btn-sm" data-bg="open" data-id="${b.id}" type="button">Aç</button><button class="btn btn-sm" data-bg="dl" data-id="${b.id}" type="button">İndir</button>` : '<span class="muted xs">Görüntüleme yetkisi yok</span>'}${canDel ? `<button class="btn btn-sm" data-bg="del" data-id="${b.id}" type="button" aria-label="Belgeyi sil">Sil</button>` : ""}</td></tr>`).join("");
      const req = kapsam ? docs.required() : [], have = new Set(list.map((b) => b.tur));
      const chk = req.length ? `<div class="bgchk" title="Ayarlar › Belge kontrol listesi">${req.map((t) => have.has(t) ? `<span class="tag t-ok">✓ ${esc(t)}</span>` : `<span class="tag t-amb">✗ ${esc(t)} eksik</span>`).join("")}</div>` : "";
      return `<div class="bgroot">${chk}${add}${list.length ? `<table class="grid-t mini"><thead><tr><th>Tür</th><th>Belge</th><th>Boyut</th><th>Ekleyen</th><th></th></tr></thead><tbody>${rows}</tbody></table><p class="muted sm mt-2">${list.length} belge, toplam ${fmtBytes(total)}. Belgeler veritabanı dosyasının içinde saklanır; açma/indirme işlemleri günlüğe yazılır.</p>` : '<p class="muted">Bu kayıt için belge yok.</p>'}</div>`;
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
        } else if (a === "open") {
          const d = await this.c.docs.blob(id), url = URL.createObjectURL(new Blob([d.bytes], { type: d.mime }));
          if (d.mime === "application/pdf") {
            const w = window.open(url, "_blank");
            if (!w) {
              download(new Blob([d.bytes], { type: d.mime }), d.name);
            }
            setTimeout(() => URL.revokeObjectURL(url), 12e4);
          } else {
            const m = openModal({ title: esc(d.title), width: 980, content: `<div class="bgview"><img src="${url}" alt="${esc(d.title)}"></div>`, footer: '<button class="btn" data-x type="button">Kapat</button>', onClose: () => URL.revokeObjectURL(url) });
            m.foot.querySelector("[data-x]").onclick = () => m.close();
          }
        }
      } catch (err) {
        toast(err.message, "err");
      }
    }
  };

