  // src/js/components/dashboard.js
  var DashboardView = class {
    constructor(ctx) {
      this.c = ctx;
      this.root = null;
      this.active = false;
      this.drill = null;
      const again = () => this.active && this.render();
      ctx.bus.on("db:changed", again);
      ctx.bus.on("state", ({ keys }) => {
        if (keys.includes("backupWarn")) again();
      });
      ctx.bus.on("db:replaced", again);
    }
    mount(el) {
      this.root = document.createElement("div");
      this.root.className = "host";
      el.replaceChildren(this.root);
      el = this.root;
      this.active = true;
      el.addEventListener("click", (e) => {
        const dr = e.target.closest("[data-drill]");
        if (dr) {
          this.drill = dr.dataset.drill === "" ? null : +dr.dataset.drill;
          return this.render();
        }
        const mo = e.target.closest("[data-mon]");
        if (mo) {
          const d = +mo.dataset.mon, n = /* @__PURE__ */ new Date();
          if (!d) this.ym = { y: n.getFullYear(), m: n.getMonth() + 1 };
          else {
            let { y, m } = this.ym;
            m += d;
            if (m < 1) {
              m = 12;
              y--;
            } else if (m > 12) {
              m = 1;
              y++;
            }
            this.ym = { y, m };
          }
          return this.render();
        }
        if (e.target.closest("[data-dsif]")) {
          this.siraYaz([]);
          return this.render();
        }
        if (e.target.closest("[data-ui=backups]")) return this.c.bus.emit("ui:backups");
        if (e.target.closest("[data-dup]")) return this.c.bus.emit("ui:dup");
        if (e.target.closest("[data-vesik]")) return void this.c.vesikalik.open().catch((er) => toast(er.message || String(er), "err"));
        const vw = e.target.closest("[data-view]");
        if (vw) return this.c.store.set({ view: vw.dataset.view });
        const b = e.target.closest("[data-go]");
        const p = e.target.closest("[data-open]");
        if (p) return this.c.bus.emit("personel:open", { id: +p.dataset.open });
        if (!b) return;
        this.c.store.set({ view: "liste", filters: { durum: "hepsi", ...JSON.parse(b.dataset.go) }, query: "", page: 1 });
      });
      // Kart sürükle-bırak (tutamaç: ⠿) ve klavye (Alt+↑/↓)
      el.addEventListener("dragstart", (e) => {
        const g = e.target.closest?.("[data-dgrip]");
        if (!g) return;
        this.dragId = g.dataset.dgrip;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", this.dragId);
        const b = g.closest(".dblk");
        b.classList.add("dsur");
        try { e.dataTransfer.setDragImage(b, 12, 12); } catch { /* sürükleme görüntüsü desteklenmiyorsa varsayılan */ }
      });
      const hedefBul = (e) => {
        const b = e.target.closest?.(".dblk");
        if (!b || !this.dragId || b.dataset.blk === this.dragId) return null;
        const r = b.getBoundingClientRect(), yan = b.classList.contains("dhalf") && r.width < el.clientWidth * 0.9;
        return { b, sonra: (yan ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height) > 0.5 };
      };
      el.addEventListener("dragover", (e) => {
        if (!this.dragId) return;
        e.preventDefault();
        el.querySelectorAll(".dover-b,.dover-a").forEach((x) => x.classList.remove("dover-b", "dover-a"));
        const h = hedefBul(e);
        if (h) h.b.classList.add(h.sonra ? "dover-a" : "dover-b");
      });
      el.addEventListener("drop", (e) => {
        if (!this.dragId) return;
        e.preventDefault();
        const h = hedefBul(e), id = this.dragId;
        this.dragId = null;
        if (h) this.tasi(id, h.b.dataset.blk, h.sonra);
        else this.render();
      });
      el.addEventListener("dragend", () => {
        this.dragId = null;
        el.querySelectorAll(".dsur,.dover-b,.dover-a").forEach((x) => x.classList.remove("dsur", "dover-b", "dover-a"));
      });
      el.addEventListener("keydown", (e) => {
        const g = e.target.closest?.("[data-dgrip]");
        if (!g || !["ArrowUp", "ArrowDown"].includes(e.key) || !(e.altKey || e.key.startsWith("Arrow"))) return;
        e.preventDefault();
        const id = g.dataset.dgrip, o = [...el.querySelectorAll(".dblk")].map((x) => x.dataset.blk), i = o.indexOf(id), j = e.key === "ArrowUp" ? i - 1 : i + 1;
        if (j < 0 || j >= o.length) return;
        this.tasi(id, o[j], e.key === "ArrowDown");
        [...el.querySelectorAll("[data-dgrip]")].find((x) => x.dataset.dgrip === id)?.focus();
      });
      this.render();
    }
    unmount() {
      this.active = false;
    }
    // Seçili düğümün altındaki dalların aktif personel dağılımı (alt dallar dahil), yol kırıntısı ve gezinme düğmeleri
    // Ayarlar › Durum grupları: her grubun sayısı ve listede gösterme bağlantısı
    grupSection() {
      const sg = this.c.sgroups, list = (sg?.list() || []).filter((g) => g.units.length || g.persons.length);
      if (!list.length) return "";
      return `<section class="mt-5"><h3 class="ft-baslik sec">Durum grupları <span class="muted sm">(Ayarlar › Durum grupları)</span></h3><div class="kgrp">${list.map((g) => `<button class="kpi" type="button" data-go="${esc(JSON.stringify({ durum: "grp:" + g.id }))}"><span class="kn">${sg.count(g.id)}</span><span class="kl">${esc(g.ad)}</span></button>`).join("")}</div></section>`;
    }
    orgSection() {
      const org = this.c.org;
      org.load();
      const cnt = org.counts();
      let node = this.drill != null ? org.get(this.drill) : null;
      if (this.drill != null && !node) {
        this.drill = null;
        node = null;
      }
      const kids = node ? node.kids : org.roots, depth = node ? org.depth(node.id) + 1 : 0;
      const crumbs = [`<button class="lnk" data-drill="" type="button">Tümü</button>`];
      if (node) org.pathNames(node.id).forEach((_, i, arr) => {
        const id = org.subtreeIds ? this.idAt(node.id, i, arr.length) : null;
        crumbs.push(i === arr.length - 1 ? `<b>${esc(arr[i])}</b>` : `<button class="lnk" data-drill="${id}" type="button">${esc(arr[i])}</button>`);
      });
      const rows = kids.map((k) => ({ id: k.id, name: k.ad, n: cnt.get(k.id).aktifTotal, more: k.kids.length > 0 }));
      const max = Math.max(1, ...rows.map((r) => r.n), node ? cnt.get(node.id).aktifTotal : 0, org.unassignedAktif());
      const go = (id) => esc(JSON.stringify({ org: id, durum: "aktif" }));
      const line = (r) => `<div class="bar2"><button class="bl2" type="button" ${r.more ? `data-drill="${r.id}" title="Alt dalları göster"` : `data-go="${go(r.id)}" title="Listede göster"`}>${r.more ? "▸ " : ""}${esc(r.name)}</button><span class="bt"><i style="width:${Math.max(r.n ? 3 : 0, r.n / max * 100)}%"></i></span><span class="bn">${r.n}</span><button class="bgo" type="button" data-go="${go(r.id)}" title="Bu birimi listede göster" aria-label="Listede göster">↗</button></div>`;
      let html = rows.map(line).join("") || '<p class="muted sm">Bu düğümün alt dalı yok.</p>';
      if (node) {
        const c = cnt.get(node.id);
        html += `<div class="muted sm mt-2">${esc(node.ad)} toplam <b>${c.aktifTotal}</b> aktif personel${node.kids.length && c.aktifOwn ? `, bunun ${c.aktifOwn} kişisi doğrudan bu düğüme bağlı` : ""}. <button class="lnk" data-go="${go(node.id)}" type="button">Listede göster</button></div>`;
      } else {
        const u = org.unassignedAktif();
        if (u) html += `<div class="bar2 bar-un"><button class="bl2" type="button" data-go="${esc(JSON.stringify({ org: "none", durum: "aktif" }))}">Şemaya bağlı olmayanlar</button><span class="bt"><i style="width:${Math.max(3, u / max * 100)}%"></i></span><span class="bn">${u}</span><span></span></div>`;
      }
      return `<section><h3 class="ft-baslik sec">Organizasyon dağılımı (aktif)</h3><div class="crumbs sm">${crumbs.join('<span class="sep2"> › </span>')}<span class="muted"> · ${esc(org.levelName(depth))} bazında</span></div>${html}</section>`;
    }
    idAt(nodeId, i, len) {
      let id = nodeId;
      for (let k = 0; k < len - 1 - i; k++) id = this.c.org.get(id).ust_id;
      return id;
    }
    // yol kırıntısındaki i. düğümün kimliği
    // "Dikkat edilecekler": MSB ve veri kalitesi uyarıları tek kutuda, önem sırasıyla
    attention(a) {
      const k = a.kalite || {}, org = this.c.org, H2 = Object.fromEntries(["msb_st", "msb_no", "ayrilis_nedeni"].map((x) => [x, !!FIELD_MAP[x]]));
      const items = [
        ["red", H2.msb_st ? a.msbDolan : 0, "MSB süresi dolmuş", { durum: "aktif", msb: "dolan", analiz: 1 }],
        ["amb", H2.msb_st ? a.msbYakin : 0, `MSB süresi ${RULES.msbGun} gün içinde dolacak`, { durum: "aktif", msb: "yakin", analiz: 1 }],
        ["amb", H2.msb_no ? a.msbNoYok : 0, "MSB numarası girilmemiş", { durum: "aktif", msb: "noyok", analiz: 1 }],
        ["amb", H2.msb_st ? a.msbEksik : 0, "MSB tarihi girilmemiş", { durum: "aktif", msb: "eksik", analiz: 1 }],
        ["amb", k.tcgecersiz, "TC kimlik numarası doğrulamaya uymuyor", { durum: "hepsi", kalite: "tcgecersiz", analiz: 1 }],
        ["amb", k.tcyok, "TC kimlik numarası girilmemiş (aktif)", { durum: "aktif", kalite: "tcyok", analiz: 1 }],
        ["amb", org.size > 0 ? k.bagsiz : 0, "Organizasyon şemasına bağlı olmayan (aktif)", { org: "none", durum: "aktif" }],
        ["amb", k.vesikalik, "Profil fotoğrafı yok ama belgelerinde vesikalık var — fotoğraf olarak ata", "vesik"],
        ["inf", k.fotoyok, "Fotoğrafı olmayan (aktif)", { durum: "aktif", kalite: "fotoyok", analiz: 1 }],
        ["inf", H2.ayrilis_nedeni ? k.nedenyok : 0, "Ayrılış nedeni girilmemiş", { durum: "ayrilan", kalite: "nedenyok", analiz: 1 }]
      ].filter((x) => x[1] > 0);
      const q2 = this.c.requests.counts();
      const reqItems = (q2.yanit ? `<button class="attn amb" type="button" data-view="talep"><span class="an">${q2.yanit}</span><span class="al">Personelden yanıt geldi — işlenmeyi bekliyor</span></button>` : "") + (q2.gec ? `<button class="attn red" type="button" data-view="talep"><span class="an">${q2.gec}</span><span class="al">Bilgi talebinin süresi geçti — hatırlat</span></button>` : "");
      const dup = reqItems + (a.mukerrer ? `<button class="attn amb" type="button" data-dup="1" data-need="edit"><span class="an">${a.mukerrer}</span><span class="al">Olası mükerrer kayıt grubu — incele ve birleştir</span></button>` : "");
      const bw = this.c.store.get("backupWarn"), bk = bw ? `<button class="attn amb" type="button" data-ui="backups"><span class="an">!</span><span class="al">${esc(bw)} — Yedekler’i aç</span></button>` : "";
      const body = bk + items.map(([sev, n, l, go]) => `<button class="attn ${sev}" type="button" ${go === "vesik" ? 'data-vesik="1" data-need="edit"' : `data-go="${esc(JSON.stringify(go))}"`}><span class="an">${n}</span><span class="al">${l}</span></button>`).join("") + dup;
      return `<section class="attnbox"><h3 class="ft-baslik sec">Dikkat edilecekler</h3>${body ? `<div class="attngrid">${body}</div>` : '<p class="muted">Takip gerektiren bir durum yok.</p>'}</section>`;
    }
    // Süre takibi açık tarih alanları için otomatik kartlar (takip kapatılınca / alan pasife alınınca kart kalkar)
    takipSection(a) {
      if (!(a.takip || []).length) return "";
      const go = (k, m) => esc(JSON.stringify({ durum: "aktif", tk: k, tkm: m, analiz: 1 }));
      const card = (t) => `<div class="tkcard"><div class="tkt">${esc(t.l)} <span class="muted xs">· ${t.gun} gün kala uyarı</span></div>
      <button class="tkrow ${t.dolan ? "red" : "ok"}" type="button" ${t.dolan ? `data-go="${go(t.k, "dolan")}"` : "disabled"}><span class="an">${t.dolan}</span><span class="al">süresi dolmuş</span></button>
      <button class="tkrow ${t.yakin ? "amb" : "ok"}" type="button" ${t.yakin ? `data-go="${go(t.k, "yakin")}"` : "disabled"}><span class="an">${t.yakin}</span><span class="al">${t.gun} gün içinde dolacak</span></button></div>`;
      return `<section class="tkbox"><h3 class="ft-baslik sec">Süre takibi</h3><div class="tkgrid">${a.takip.map(card).join("")}</div></section>`;
    }
    // "Bu ay" kutusu: doğum günleri ve işe giriş yıldönümleri (ay gezintili)
    monthBox() {
      const now = /* @__PURE__ */ new Date();
      this.ym = this.ym || { y: now.getFullYear(), m: now.getMonth() + 1 };
      const { y, m } = this.ym, ev = this.c.repo.monthEvents(y, m), AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
      const cur = y === now.getFullYear() && m === now.getMonth() + 1, today = now.getDate();
      const li = (r, t) => `<li class="mrow ${cur && r.gun === today ? "today" : ""}" data-open="${r.id}" tabindex="0"><span class="md">${r.gun}</span><span class="mn">${esc(r.adi_soyadi)}${cur && r.gun === today ? ' <span class="tag t-today">Bugün</span>' : ""}</span><span class="mt muted xs">${esc(t)}</span></li>`;
      const col = (h, list, f) => `<div><h4 class="mh">${h} <span class="muted xs">(${list.length})</span></h4>${list.length ? `<ul class="mlist">${list.map(f).join("")}</ul>` : '<p class="muted sm">Kayıt yok</p>'}</div>`;
      return `<section class="monthbox"><h3 class="ft-baslik sec">Bu ay <span class="mnav"><button class="btn btn-sm" type="button" data-mon="-1" aria-label="Önceki ay">‹</button><span class="mlab">${AY[m - 1]} ${y}</span><button class="btn btn-sm" type="button" data-mon="1" aria-label="Sonraki ay">›</button>${cur ? "" : '<button class="btn btn-sm" type="button" data-mon="0">Bugün</button>'}</span></h3>
      <div class="mcols">${col("🎂 Doğum günleri", ev.dogum, (r) => li(r, r.yas + " yaş"))}${col("🏅 İşe giriş yıldönümleri", ev.yildonumu, (r) => li(r, r.yil + ". yıl"))}</div></section>`;
    }
    // Büyük kartların sırası (Dilim 29): kullanıcıya özel, bu bilgisayarda tutulur; bilinmeyen/yeni kartlar sona eklenir
    siraOku() {
      try {
        const o = JSON.parse(localStorage.getItem("ozluk_analiz_sira") || "[]");
        return Array.isArray(o) ? o.filter((x) => typeof x === "string") : [];
      } catch {
        return [];
      }
    }
    siraYaz(o) {
      try {
        if (o && o.length) localStorage.setItem("ozluk_analiz_sira", JSON.stringify(o));
        else localStorage.removeItem("ozluk_analiz_sira");
      } catch { /* depolama yoksa sıra yalnız bu görünümde geçerli */ }
    }
    sirala(blk) {
      const o = this.siraOku(), ids = blk.filter((b) => b[1]).map((b) => b[0]);
      const sira = [...o.filter((x) => ids.includes(x)), ...ids.filter((x) => !o.includes(x))];
      const kart = (id) => {
        const b = blk.find((x) => x[0] === id);
        return `<div class="dblk ${b[2] ? "dfull" : "dhalf"}" data-blk="${esc(id)}"><button class="dgrip" type="button" draggable="true" data-dgrip="${esc(id)}" aria-label="Kartı taşı (sürükleyin veya Alt+Yukarı/Aşağı)" title="Sürükleyip bırakın (veya Alt+↑/↓)">⠿</button>${b[1]}</div>`;
      };
      return `<div class="dgrid">${sira.map(kart).join("")}</div>${o.length ? '<div class="dsifw"><button class="btn btn-sm" data-dsif type="button">Kart sırasını sıfırla</button></div>' : ""}`;
    }
    // Kartı hedefin önüne/arkasına taşı ve kaydet
    tasi(id, hedef, sonra) {
      const o = [...this.root.querySelectorAll(".dblk")].map((x) => x.dataset.blk).filter((x) => x !== id);
      const i = hedef == null ? o.length : o.indexOf(hedef) + (sonra ? 1 : 0);
      o.splice(Math.max(0, i), 0, id);
      this.siraYaz(o);
      this.render();
    }
    render() {
      const a = this.c.repo.analytics(), org = this.c.org;
      if (!a.toplam) {
        this.root.innerHTML = `<div class="pane"><div class="empty"><p class="ft-baslik">Analiz için veri yok</p><p>Veritabanı boş. İçe aktararak başlayın; özet, dağılımlar ve süre uyarıları burada görünecek.</p>
        <div class="flex gap-2 justify-center mt-3"><button class="btn btn-primary" id="dbImport" type="button">İçe aktar</button></div></div></div>`;
        this.root.querySelector("#dbImport").onclick = () => this.c.bus.emit("import:open");
        return;
      }
      const a_y = a.yaklasan;
      const cell = (n, l, go, cls = "") => `<button class="kpi ${cls}" ${go ? `data-go="${esc(JSON.stringify(go))}"` : "disabled"} type="button"><span class="kn">${n}</span><span class="kl">${l}</span></button>`;
      const bars = (list, key, ek) => {
        const max = Math.max(...list.map((x) => x.n), 1);
        return list.slice(0, RULES.analizSatir).map((x) => `<button class="bar" data-go="${esc(JSON.stringify(ek ? { ek, ekv: x.k, durum: "aktif" } : { [key]: x.k, durum: "aktif" }))}" type="button"><span class="bl">${esc(x.k)}</span><span class="bt"><i style="width:${Math.max(3, x.n / max * 100)}%"></i></span><span class="bn">${x.n}</span></button>`).join("") + (list.length > RULES.analizSatir ? `<div class="muted sm mt-1">+${list.length - RULES.analizSatir} diğer</div>` : "");
      };
      const blk = [["takip", this.takipSection(a), 1], ["dikkat", this.attention(a), 1], ["org", org.size > 0 ? this.orgSection() : `<section><h3 class="ft-baslik sec">Bölüm dağılımı (aktif)</h3>${bars(a.byBolum, "bolum")}</section>`, 0], ["ay", this.monthBox(), 0]];
      for (const g of a.byEk || []) blk.push(["ek:" + g.k, `<section><h3 class="ft-baslik sec">${esc(g.l)} dağılımı (aktif)</h3>${bars(g.rows, "ekv", g.k)}</section>`, 0]);
      blk.push(["msb", FIELD_MAP.msb_st && FIELD_MAP.msb_no ? `<section class="mt-5"><h3 class="ft-baslik sec">MSB takip listesi <span class="muted sm">(numarası yok, tarihi yok, süresi dolmuş veya ${RULES.msbGun} gün içinde dolacak — aktif personel)</span></h3>
        ${a_y.length ? `<table class="grid-t mini"><thead><tr><th>Sicil</th><th>Adı soyadı</th><th>Bölüm</th><th>MSB ST</th><th>Durum</th></tr></thead><tbody>${a_y.map((r) => {
        const tags = [];
        if (!String(r.msb_no ?? "").trim()) tags.push('<span class="tag t-amb">MSB no yok</span>');
        if (!String(r.msb_st ?? "").trim()) tags.push('<span class="tag t-amb">Tarih yok</span>');
        else {
          const d = daysBetween(a.today, r.msb_st);
          if (d < 0) tags.push(`<span class="tag t-red">${-d} gün önce doldu</span>`);
          else if (d <= RULES.msbGun) tags.push(`<span class="tag t-amb">${d} gün kaldı</span>`);
        }
        return `<tr data-open="${r.id}" tabindex="0"><td>${esc(r.sicil_no)}</td><td>${esc(r.adi_soyadi)}</td><td>${esc(r.bolum)}</td><td>${fmtDate(r.msb_st)}</td><td>${tags.join(" ")}</td></tr>`;
      }).join("")}</tbody></table>${a.yaklasan.length >= 200 ? '<p class="muted sm">İlk 200 kayıt gösteriliyor; tamamı için yukarıdaki kartlara tıklayın.</p>' : ""}` : '<p class="muted">Takip gerektiren MSB kaydı yok.</p>'}
      </section>` : "", 1]);
      this.root.innerHTML = `<div class="pane fs-analiz scroll">
      <div class="kpis">
        <div class="kgrp">${cell(a.toplam, "Toplam çalışan", { durum: "aktif" })}${cell(a.aktif, "Aktif", { durum: "aktif" })}${(this.c.sgroups?.list() || []).filter((g) => g.kart && (g.units.length || g.persons.length)).map((g) => cell(this.c.sgroups.count(g.id), esc(g.ad), { durum: "grp:" + g.id })).join("")}${a.haric.ayrilan ? "" : cell(a.ayrilan, "Ayrılan", { durum: "ayrilan" })}</div>
        <div class="kgrp">${(() => { const q = this.c.requests.counts(); return `<button class="kpi" type="button" data-view="talep"><span class="kn">${q.bekleyen}</span><span class="kl">Ek bilgi talebi</span><span class="ks">${q.gec} süresi geçti · ${q.yanit} yanıt işlenmeyi bekliyor</span></button>`; })()}</div>
      </div>
      ${a.haric.ayrilan ? '<p class="muted sm excl-note">Ayrılan personel analize dahil edilmiyor; personel listesinde görünmeye devam ediyor (Ayarlar › Organizasyon ve sayaç).</p>' : ""}
      ${this.sirala(blk)}</div>`;
    }
  };

