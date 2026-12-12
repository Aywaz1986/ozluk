  // src/js/components/satinalma.js  (Dilim 34)
  // "Satın Almalar" sekmesi: SAT takip aracı (v16) arayüzü birebir taşındı. Veri: sunucu (dbo.satinalma, dbo.sat_havuz), köprü komutları satYukle/satKaydet/satSil/satHavuzYaz.
  // Görme: yönetici + İK. Yazma (ekle/düzenle/kopyala/sil/havuz): yalnız yönetici (sunucu da denetler). Stiller: ui-src/sat.css (.sat altında).
  // SAT'taki dosya/yedek/çakışma/yazı-logo kodları yoktur (sunucu: işlem, rv çakışma, günlük). Excel/içe aktarma/mükerrer SAT: Dilim 35. Günlük görüntüleyici: ayrı (Özlük İşlem günlüğü kullanılır).
  var SatView = class {
    constructor(ctx) {
      this.c = ctx;
      this.api = satFactory(ctx);
    }
    mount(el) { this.api.mount(el); }
    unmount() { this.api.unmount(); }
    static gorebilir(me) { return !!me && (me.rol === "yonetici" || me.rol === "ik"); }
  };
  function satFactory(ctx) {
    const POOL_CATS = [
      { key: "bolge", label: "SAT Bölgesi" }, { key: "seyahat_nedeni", label: "SAT Türü" }, { key: "olcu_birimi", label: "Ölçü Birimi" },
      { key: "sehir", label: "Şehir" }, { key: "para_birimi", label: "Para Birimi" }, { key: "merkezi_srm", label: "Merkezi Satınalma SRM" }
    ];
    const POOL_COLUMN_MAP = { bolge: "sat_bolgesi", seyahat_nedeni: "seyahat_nedeni", merkezi_srm: "sorumlu_muhendis", olcu_birimi: "olcu_birimi", sehir: "sehir", para_birimi: "para_birimi" };
    const FIELD_LABELS = {
      sat_bolgesi: "SAT Bölgesi", sat_talep_tarihi: "Talep Tarihi", sorumlu_personel: "Sorumlu Personel", sicil_no: "Sicil No", onayci: "Onaycı",
      seyahat_nedeni: "SAT Türü", sat_tarihi: "SAT Tarihi", olcu_birimi: "Ölçü Birimi", sat_adeti: "SAT Adeti", sehir: "Şehir", sat_aciklamasi: "Açıklama",
      sat_firma: "Firma / Kurum / Kuruluş", sat_tutari: "Tutar", para_birimi: "Para Birimi", masraf_yeri: "Masraf Yeri", pyp: "PYP", ana_hesap: "Ana Hesap",
      sorumlu_muhendis: "Merkezi Satınalma SRM", sat_emri: "SAT Emri", sas_emri: "SAS Emri", ek_sat_emri: "Ek SAT Emri", red_nedeni: "Red Nedeni",
      cep_tel: "Cep Telefonu", e_mail: "E-Posta", duzenleme_gcm: "Düzenleme Geçmişi"
    };
    const IMPORT_TARGETS = Object.keys(FIELD_LABELS);
    const DATE_FIELDS = /* @__PURE__ */ new Set(["sat_talep_tarihi", "sat_tarihi"]);
    const DETAIL_GROUPS = [
      { title: "Talep Bilgileri", fields: ["sat_bolgesi", "sat_talep_tarihi", "seyahat_nedeni"] },
      { title: "Personel & Onay", fields: ["sorumlu_personel", "sicil_no", "cep_tel", "e_mail", "onayci", "sorumlu_muhendis"] },
      { title: "Görev ve Mali Bilgiler", fields: ["sat_tarihi", "sat_adeti", "olcu_birimi", "sehir", "sat_firma", "sat_tutari", "para_birimi", "masraf_yeri", "pyp", "ana_hesap"] },
      { title: "SAT Emri", fields: ["sat_emri", "sas_emri", "ek_sat_emri", "red_nedeni"] }
    ];
    let rows = [], pools = {}, root = null, overlay = null, active = false;
    let expandedId = null, searchTerm = "", poolActiveTab = "bolge", modalGuard = false;
    let filterState = { tarihBas: "", tarihBit: "", bolge: "", personel: "", onayci: "", sadeceEksikEmri: false, kart: "" };
    let sortState = { col: "id", dir: "desc" };
    const me = () => ctx.server?.me || {};
    const yazabilir = () => me().rol === "yonetici";
    const kim = () => me().ad || me().hesap || "";
    const call = (cmd, args) => ctx.server.b.call(cmd, args || {});
    const $ = (s) => root?.querySelector(s) || overlay?.querySelector(s);
    const gid = (id) => document.getElementById(id);

    // ---------- yardımcılar (SAT 06) ----------
    function el(tag, attrs, children) {
      const e = document.createElement(tag);
      if (attrs) for (const k in attrs) {
        if (k === "html") e.innerHTML = attrs[k];
        else if (k === "class") e.className = attrs[k];
        else if (k.startsWith("on") && typeof attrs[k] === "function") e.addEventListener(k.slice(2), attrs[k]);
        else e.setAttribute(k, attrs[k]);
      }
      (children || []).forEach((c) => { if (c != null) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
      return e;
    }
    const esc = (s) => (s == null ? "" : String(s)).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    const normName = (s) => (s || "").toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim();
    function levenshtein(a, b) {
      a = normName(a); b = normName(b);
      const m = a.length, n = b.length;
      if (!m) return n;
      if (!n) return m;
      const dp = [];
      for (let i = 0; i <= m; i++) { dp.push(new Array(n + 1).fill(0)); dp[i][0] = i; }
      for (let j = 0; j <= n; j++) dp[0][j] = j;
      for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      return dp[m][n];
    }
    function parseNumberTR(s) {
      let t = String(s).replace(/ /g, " ").trim();
      t = t.replace(/(TRY|TL|USD|EUR|GBP|₺|\$|€|£)/gi, "").replace(/\s+/g, "");
      if (!/^-?[\d.,]+$/.test(t) || !/\d/.test(t)) return null;
      const hasDot = t.includes("."), hasComma = t.includes(",");
      if (hasDot && hasComma) {
        const dec = t.lastIndexOf(".") > t.lastIndexOf(",") ? "." : ",";
        const th = dec === "." ? "," : ".";
        t = t.split(th).join("").replace(dec, ".");
      } else if (hasComma) {
        if ((t.match(/,/g) || []).length > 1) t = t.replace(/,/g, ""); else t = t.replace(",", ".");
      } else if (hasDot) {
        if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
      }
      const n = Number(t);
      return isFinite(n) ? n : null;
    }
    function numOfOrNaN(v) {
      if (typeof v === "number") return v;
      const t = String(v == null ? "" : v).trim();
      if (!t) return NaN;
      if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
      const n = parseNumberTR(t);
      return n == null ? NaN : n;
    }
    const numOf = (v) => { const n = numOfOrNaN(v); return isNaN(n) ? 0 : n; };
    function fmtTutar(v) {
      if (v === null || v === "" || v === void 0) return "";
      const n = numOfOrNaN(v);
      if (isNaN(n)) return esc(v);
      return n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function fmtTarihDisplay(iso) {
      if (!iso) return "";
      const p = String(iso).split("-");
      return p.length === 3 ? `${p[2]}.${p[1]}.${p[0]}` : iso;
    }
    const z2 = (n) => String(n).padStart(2, "0");
    const todayISO = () => { const d = new Date(); return d.getFullYear() + "-" + z2(d.getMonth() + 1) + "-" + z2(d.getDate()); };
    const nowStamp = () => { const d = new Date(); return `${z2(d.getDate())}.${z2(d.getMonth() + 1)}.${d.getFullYear()} ${z2(d.getHours())}:${z2(d.getMinutes())}`; };
    function normalizeImportDate(v) {
      const s = String(v == null ? "" : v).trim();
      let m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s);
      if (m) return `${m[3]}-${z2(m[2])}-${z2(m[1])}`;
      return s;
    }

    // ---------- veri (sunucudan bellek kopyası) ----------
    const getPool = (k) => (pools[k] || []).slice().sort((a, b) => a.localeCompare(b, "tr"));
    function getPersonelList() {
      try {
        return ctx.database.all("SELECT adi_soyadi AS ad_soyad, sicil_no, gsm_no AS cep_tel, e_mail, masraf_yeri, ana_hesap FROM personeller WHERE ayrilis_tarihi IS NULL OR ayrilis_tarihi='' ORDER BY adi_soyadi COLLATE NOCASE");
      } catch (e) { return []; }
    }
    const findPersonel = (ad) => { const t = normName(ad); return t ? getPersonelList().find((p) => normName(p.ad_soyad) === t) || null : null; };
    function findSimilarPersonel(ad) {
      const target = normName(ad);
      if (!target) return null;
      const m = getPersonelList().map((p) => p.ad_soyad).find((e0) => { const e = normName(e0); return e !== target && levenshtein(target, e) <= 2 && Math.abs(target.length - e.length) <= 3; });
      return m || null;
    }
    async function load() {
      {
        const d = await call("satYukle");
        rows = d.satirlar || [];
        pools = {};
        (d.havuz || []).forEach((h) => { (pools[h.kategori] = pools[h.kategori] || []).push(h.deger); });
      }
    }
    function toast2(msg, kind) { toast(msg, kind === "err" ? "err" : "ok"); }

    // ---------- modal altyapısı (SAT 21) ----------
    function showModal(modalEl, opts) {
      opts = opts || {};
      const backdrop = el("div", { class: "modal-backdrop", onclick: (e) => { if (e.target === backdrop && !opts.disableBackdropClose) closeModal(); } });
      backdrop.appendChild(modalEl);
      modalGuard = !!opts.disableBackdropClose;
      overlay.innerHTML = "";
      overlay.appendChild(backdrop);
    }
    function closeModal() { modalGuard = false; if (overlay) overlay.innerHTML = ""; }
    function onKey(e) {
      if (!active) return;
      if (e.key === "Escape") {
        if (overlay.children.length) {
          if (modalGuard && !confirm("Açık pencere kapatılsın mı? Kaydedilmemiş değişiklikler kaybolur.")) return;
          closeModal();
          e.stopPropagation();
        }
        return;
      }
      if (overlay.children.length) return;
      const tag = (e.target.tagName || "").toLowerCase();
      if (["input", "select", "textarea"].includes(tag)) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const rs = getFilteredRecords();
        if (!rs.length) return;
        e.preventDefault();
        let idx = rs.findIndex((r) => r.id === expandedId);
        if (idx === -1) idx = e.key === "ArrowDown" ? 0 : rs.length - 1;
        else idx = e.key === "ArrowDown" ? Math.min(idx + 1, rs.length - 1) : Math.max(idx - 1, 0);
        expandedId = rs[idx].id;
        renderTable();
        root.querySelector("tr.expanded")?.scrollIntoView({ block: "nearest" });
      }
    }

    // ---------- liste / filtre / özet (SAT 13) ----------
    const filtersActive = () => !!(searchTerm || filterState.tarihBas || filterState.tarihBit || filterState.bolge || filterState.personel || filterState.onayci || filterState.sadeceEksikEmri || filterState.kart);
    const foldSearch = (v) => String(v == null ? "" : v).toLocaleLowerCase("tr-TR").replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/i̇/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u");
    function recordHaystack(r) {
      const parts = [];
      Object.keys(r).forEach((k) => {
        const v = r[k];
        if (v == null || v === "" || k === "rv") return;
        parts.push(String(v));
        if (DATE_FIELDS.has(k)) parts.push(fmtTarihDisplay(v));
        if (k === "sat_tutari") { const n = numOfOrNaN(v); if (!isNaN(n)) parts.push(n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })); }
        if (k === "created_at" || k === "updated_at") parts.push(fmtTarihDisplay(String(v).slice(0, 10)));
      });
      return foldSearch(parts.join(" | "));
    }
    const CARD_LABELS = { eksik: "SAT Emri Eksik", red: "Reddedilen" };
    const cardLabel = (k) => k.startsWith("para:") ? "Para birimi: " + (k.slice(5) || "—") : CARD_LABELS[k] || k;
    function matchesCard(r, k) {
      if (k === "eksik") return !r.sat_emri || !String(r.sat_emri).trim();
      if (k === "red") return !!(r.red_nedeni && String(r.red_nedeni).trim());
      if (k.startsWith("para:")) return (r.para_birimi || "") === k.slice(5);
      return true;
    }
    function getFilteredRecords(skipCard) {
      let rs = rows.slice().sort((a, b) => b.id - a.id);
      if (searchTerm) {
        const terms = foldSearch(searchTerm).split(/\s+/).filter(Boolean);
        rs = rs.filter((r) => { const hay = recordHaystack(r); return terms.every((t) => hay.includes(t)); });
      }
      if (filterState.tarihBas) rs = rs.filter((r) => r.sat_talep_tarihi && r.sat_talep_tarihi >= filterState.tarihBas);
      if (filterState.tarihBit) rs = rs.filter((r) => r.sat_talep_tarihi && r.sat_talep_tarihi <= filterState.tarihBit);
      if (filterState.bolge) rs = rs.filter((r) => r.sat_bolgesi === filterState.bolge);
      if (filterState.personel) rs = rs.filter((r) => r.sorumlu_personel === filterState.personel);
      if (filterState.onayci) rs = rs.filter((r) => r.onayci === filterState.onayci);
      if (filterState.sadeceEksikEmri) rs = rs.filter((r) => !r.sat_emri || !String(r.sat_emri).trim());
      if (filterState.kart && !skipCard) rs = rs.filter((r) => matchesCard(r, filterState.kart));
      if (sortState.col === "id") {
        if (sortState.dir === "asc") rs = rs.slice().reverse();
      } else {
        const col = sortState.col, dir = sortState.dir === "asc" ? 1 : -1;
        rs = rs.slice().sort((a, b) => {
          let av = a[col], bv = b[col];
          if (col === "sat_tutari") { av = numOf(av); bv = numOf(bv); }
          else { av = (av || "").toString().toLocaleLowerCase("tr-TR"); bv = (bv || "").toString().toLocaleLowerCase("tr-TR"); }
          return av < bv ? -1 * dir : av > bv ? 1 * dir : 0;
        });
      }
      return rs;
    }
    function renderFilterOptions() {
      const bolgeSel = gid("satFiltBolge");
      if (!bolgeSel) return;
      const distinct = (col) => [...new Set(rows.map((r) => r[col]).filter((v) => v != null && String(v).trim() !== ""))].sort((a, b) => String(a).localeCompare(String(b), "tr"));
      const fill = (sel, values, cur) => { sel.innerHTML = `<option value="">Tümü</option>` + values.map((v) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(v)}</option>`).join(""); };
      fill(bolgeSel, distinct("sat_bolgesi"), filterState.bolge);
      fill(gid("satFiltPersonel"), distinct("sorumlu_personel"), filterState.personel);
      fill(gid("satFiltOnayci"), distinct("onayci"), filterState.onayci);
    }
    function renderSummary(rs) {
      const bar = gid("satSummaryBar");
      if (!bar) return;
      if (!rs.length) { bar.innerHTML = ""; bar.classList.add("hidden"); return; }
      bar.classList.remove("hidden");
      const totals = {};
      let eksik = 0, red = 0;
      rs.forEach((r) => {
        if (r.sat_tutari) { const cur = r.para_birimi || "—"; totals[cur] = (totals[cur] || 0) + numOf(r.sat_tutari); }
        if (!r.sat_emri || !String(r.sat_emri).trim()) eksik++;
        if (r.red_nedeni && String(r.red_nedeni).trim()) red++;
      });
      const act = (k) => filterState.kart === k ? " sum-active" : "";
      const totalsHtml = Object.entries(totals).map(([cur, v]) => { const k = "para:" + (cur === "—" ? "" : cur); return `<div class="sum-card sum-click${act(k)}" data-card="${esc(k)}" title="Tıklayın: sadece ${esc(cur)} kayıtlarını göster"><b>${v.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b><span>Toplam ${esc(cur)}</span></div>`; }).join("");
      bar.innerHTML = `
        <div class="sum-card sum-click${filterState.kart ? "" : " sum-active"}" data-card="" title="Tıklayın: kart filtresini kaldır, tüm kayıtları göster"><b>${rs.length}</b><span>Kayıt</span></div>
        ${totalsHtml}
        <div class="sum-card sum-click${eksik ? " sum-warn" : ""}${act("eksik")}" data-card="eksik" title="Tıklayın: SAT emri boş olan kayıtları göster"><b>${eksik}</b><span>SAT Emri Eksik</span></div>
        <div class="sum-card sum-click${red ? " sum-warn" : ""}${act("red")}" data-card="red" title="Tıklayın: reddedilen kayıtları göster"><b>${red}</b><span>Reddedilen</span></div>`;
      bar.querySelectorAll(".sum-click").forEach((c) => {
        c.onclick = () => { const k = c.dataset.card; filterState.kart = k === "" || filterState.kart === k ? "" : k; expandedId = null; renderTable(); };
      });
    }
    function updateSortHeaderUI() {
      root.querySelectorAll("#satTable thead th[data-sort]").forEach((th) => {
        const a = th.querySelector(".sort-arrow");
        if (a) a.textContent = th.dataset.sort === sortState.col ? (sortState.dir === "asc" ? " ▲" : " ▼") : "";
      });
    }
    const btnIcon = (sym, title, onclick) => el("button", { class: "btn btn-ghost btn-sm", title, onclick }, [sym]);
    function renderTable() {
      if (!root) return;
      renderFilterOptions();
      const rs = getFilteredRecords();
      const summaryRows = filterState.kart ? getFilteredRecords(true) : rs;
      const act = filtersActive();
      const tbody = gid("satTableBody");
      tbody.innerHTML = "";
      gid("satEmptyState").classList.toggle("hidden", rs.length > 0 || act);
      gid("satTable").style.display = rs.length === 0 && !act ? "none" : "";
      gid("satResultCount").textContent = (rs.length ? `${rs.length} kayıt` : act ? "0 sonuç" : "") + (filterState.kart ? ` — kart filtresi: ${cardLabel(filterState.kart)}` : "");
      renderSummary(summaryRows);
      updateSortHeaderUI();
      const w = yazabilir();
      rs.forEach((r, idx) => {
        const missing = !r.sat_emri || !String(r.sat_emri).trim();
        const cls = [idx % 2 === 1 ? "zebra" : "", missing ? "row-missing-emri" : ""].filter(Boolean).join(" ");
        const tr = el("tr", { class: cls, onclick: () => toggleExpand(r.id) });
        if (expandedId === r.id) tr.classList.add("expanded");
        const chev = document.createElement("td");
        chev.innerHTML = `<svg class="chev${expandedId === r.id ? " open" : ""}" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="9 6 15 12 9 18"/></svg>`;
        tr.appendChild(chev);
        tr.appendChild(el("td", {}, [el("span", { class: "pill" }, [r.sat_bolgesi || "—"])]));
        tr.appendChild(el("td", {}, [fmtTarihDisplay(r.sat_talep_tarihi) || "—"]));
        tr.appendChild(el("td", {}, [r.sorumlu_personel || "—"]));
        tr.appendChild(el("td", {}, [r.sat_firma || "—"]));
        tr.appendChild(el("td", {}, [fmtTarihDisplay(r.sat_tarihi) || "—"]));
        tr.appendChild(el("td", { class: "col-tutar" }, [r.sat_tutari ? fmtTutar(r.sat_tutari) + " " + (r.para_birimi || "") : "—"]));
        tr.appendChild(el("td", {}, [missing ? el("span", { class: "emri-missing" }, ["SAT Emri Yok"]) : r.sat_emri]));
        const actTd = el("td", { class: "row-actions" });
        if (w) {
          actTd.appendChild(btnIcon("✎", "Düzenle", (e) => { e.stopPropagation(); openRecordModal(r.id); }));
          actTd.appendChild(btnIcon("⧉", "Kopyala ve Düzenle", (e) => { e.stopPropagation(); openRecordModal(null, r); }));
          actTd.appendChild(btnIcon("🗑", "Sil", (e) => { e.stopPropagation(); confirmDelete(r.id); }));
        }
        tr.appendChild(actTd);
        tbody.appendChild(tr);
        if (expandedId === r.id) {
          const dtr = el("tr", { class: "detail-row" });
          const td = el("td", { colspan: "9" });
          td.appendChild(renderDetailPanel(r));
          dtr.appendChild(td);
          tbody.appendChild(dtr);
        }
      });
    }

    // ---------- detay / yazdır (SAT 14) ----------
    function toggleExpand(id) { expandedId = expandedId === id ? null : id; renderTable(); }
    function detailFieldValue(r, f) {
      if (f === "sat_talep_tarihi" || f === "sat_tarihi") return fmtTarihDisplay(r[f]);
      if (f === "sat_tutari") return r[f] ? fmtTutar(r[f]) : "";
      return r[f];
    }
    function renderDetailPanel(r) {
      const wrap = el("div", { class: "detail-panel" });
      const flex = el("div", { class: "detail-flex" });
      const descCol = el("div", { class: "detail-desc-col" });
      descCol.appendChild(el("div", { class: "detail-desc-label" }, ["Açıklama"]));
      descCol.appendChild(el("div", { class: "detail-desc-box" + (r.sat_aciklamasi ? "" : " empty") }, [r.sat_aciklamasi || "Açıklama girilmemiş."]));
      flex.appendChild(descCol);
      const fieldsCol = el("div", { class: "detail-fields-col" });
      DETAIL_GROUPS.forEach((g) => {
        const section = el("div", { class: "detail-subsection" });
        section.appendChild(el("h4", { class: "detail-subhead" }, [g.title]));
        const grid = el("div", { class: "detail-grid" });
        g.fields.forEach((f) => {
          const v = detailFieldValue(r, f);
          grid.appendChild(el("div", { class: "dfield" }, [el("label", {}, [FIELD_LABELS[f]]), el("div", { class: "val" + (v ? "" : " empty") }, [v || "Girilmemiş"])]));
        });
        section.appendChild(grid);
        fieldsCol.appendChild(section);
      });
      flex.appendChild(fieldsCol);
      wrap.appendChild(flex);
      const footer = el("div", { class: "detail-footer" });
      footer.appendChild(el("div", { class: "gcm-box" }, [r.duzenleme_gcm || "Henüz düzenleme kaydı yok."]));
      const btns = el("div", { class: "detail-btns" });
      if (yazabilir()) {
        btns.appendChild(el("button", { class: "btn btn-sm", onclick: () => openRecordModal(r.id) }, ["Düzenle"]));
        btns.appendChild(el("button", { class: "btn btn-sm", onclick: () => openRecordModal(null, r) }, ["Kopyala ve Düzenle"]));
      }
      btns.appendChild(el("button", { class: "btn btn-sm", onclick: () => printRecord(r) }, ["🖨 Yazdır"]));
      if (yazabilir()) btns.appendChild(el("button", { class: "btn btn-sm btn-danger", onclick: () => confirmDelete(r.id) }, ["Sil"]));
      footer.appendChild(btns);
      wrap.appendChild(footer);
      return wrap;
    }
    const PRINT_GCM_KEY = "satinalma_print_gcm_v1";
    const loadPrintGcmPref = () => { try { const v = localStorage.getItem(PRINT_GCM_KEY); return v === null ? true : v === "1"; } catch (e) { return true; } };
    const savePrintGcmPref = (v) => { try { localStorage.setItem(PRINT_GCM_KEY, v ? "1" : "0"); } catch (e) { } };
    function printRecord(r) {
      const modal = el("div", { class: "modal" });
      modal.innerHTML = `
        <div class="modal-head"><h2>Yazdırma Seçenekleri</h2><button class="btn btn-ghost btn-sm" id="pClose">✕</button></div>
        <div class="modal-body">
          <p class="field-hint" style="margin-bottom:12px;">Satın Alma Kaydı #${r.id} yazdırılacak.</p>
          <label style="display:flex;gap:8px;align-items:center;font-weight:600;"><input type="checkbox" id="pIncGcm" ${loadPrintGcmPref() ? "checked" : ""}> Düzenleme Geçmişi çıktıya dahil edilsin</label>
          <p class="mini" style="margin-top:8px;">Seçiminiz bir sonraki yazdırmada hatırlanır.</p>
        </div>
        <div class="modal-foot"><button class="btn" id="pCancel">Vazgeç</button><button class="btn btn-primary" id="pGo">🖨 Yazdır</button></div>`;
      showModal(modal);
      $("#pClose").onclick = closeModal;
      $("#pCancel").onclick = closeModal;
      $("#pGo").onclick = () => { const inc = $("#pIncGcm").checked; savePrintGcmPref(inc); closeModal(); doPrintRecord(r, inc); };
    }
    function doPrintRecord(r, includeGcm) {
      const BOLD = ["sat_emri", "sas_emri", "ek_sat_emri"];
      let body = `<h1>Satın Alma Kaydı #${r.id}</h1><div class="p-desc"><b>Açıklama:</b><br>${esc(r.sat_aciklamasi || "—")}</div>`;
      DETAIL_GROUPS.forEach((g) => {
        body += `<h3>${esc(g.title)}</h3><table class="p-table">`;
        g.fields.forEach((f) => {
          const v = detailFieldValue(r, f);
          const cell = BOLD.includes(f) ? `<td class="p-no">${esc(v || "—")}</td>` : `<td>${esc(v || "—")}</td>`;
          body += `<tr><td class="p-label${BOLD.includes(f) ? " p-label-no" : ""}">${esc(FIELD_LABELS[f])}</td>${cell}</tr>`;
        });
        body += `</table>`;
      });
      if (includeGcm) body += `<h3>Düzenleme Geçmişi</h3><pre class="p-gcm">${esc(r.duzenleme_gcm || "—")}</pre>`;
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Satın Alma #${r.id}</title><style>
        body{font-family:Arial,sans-serif; padding:24px; color:#111;}
        h1{font-size:18px; border-bottom:2px solid #333; padding-bottom:8px;}
        h3{font-size:13px; margin:18px 0 6px; color:#444;}
        table.p-table{width:100%; border-collapse:collapse; font-size:12.5px;}
        table.p-table td{padding:4px 8px; border-bottom:1px solid #ddd; vertical-align:top;}
        td.p-label{width:180px; color:#666; font-weight:600;} td.p-label-no{color:#111;}
        td.p-no{font-weight:700; font-size:15px; letter-spacing:.3px; color:#000;}
        .p-desc{font-size:12.5px; margin-bottom:10px; white-space:pre-wrap;}
        .p-gcm{font-size:11px; white-space:pre-wrap; background:#f5f5f5; padding:8px; border-radius:4px;}
        @media print{ body{padding:0;} }</style></head><body>${body}</body></html>`;
      printHtml(html);
    }
    async function confirmDelete(id) {
      if (!yazabilir()) return;
      if (!confirm('Bu satın alma kaydını silmek istediğinize emin misiniz? Silinen kayıt sunucuda işaretlenir (yönetici veritabanından geri getirebilir).')) return;
      try {
        await call("satSil", { id });
        expandedId = null;
        await load();
        renderTable();
        toast2("Kayıt silindi.", "ok");
      } catch (e) { toast2(humanErr(e), "err"); }
    }

    // ---------- kayıt formu (SAT 15) ----------
    function personelOptionsHtml(selected) {
      const list = getPersonelList();
      const eslesen = selected ? findPersonel(selected) : null;   // büyük/küçük harf ve boşluk farkı yok sayılır (UMUT SEYHAN = Umut Seyhan)
      let html = `<option value="">Seçiniz...</option>`;
      list.forEach((p) => { html += `<option value="${esc(p.ad_soyad)}" ${eslesen && p.ad_soyad === eslesen.ad_soyad ? "selected" : ""}>${esc(p.ad_soyad)}</option>`; });
      if (selected && !eslesen) html += `<option value="${esc(selected)}" selected>${esc(selected)} (listede yok)</option>`;
      return html + `<option value="__new__">+ Listede olmayan kişi yaz...</option>`;
    }
    function poolOptionsHtml(kategori, selected) {
      const list = getPool(kategori);
      let html = `<option value="">Seçiniz...</option>`;
      list.forEach((v) => { html += `<option value="${esc(v)}" ${v === selected ? "selected" : ""}>${esc(v)}</option>`; });
      if (selected && !list.includes(selected)) html += `<option value="${esc(selected)}" selected>${esc(selected)} (havuzda yok)</option>`;
      return html + `<option value="__new__">+ Yeni ekle...</option>`;
    }
    function comboField(id, label, kind, kategori, value, opts) {
      opts = opts || {};
      const html = kind === "personel" ? personelOptionsHtml(value) : poolOptionsHtml(kategori, value);
      return `<div class="f${opts.span2 ? " span2" : ""}"><label for="${id}">${label}${opts.req ? " *" : ""}</label><div class="combo-row"><select id="${id}" data-kind="${kind}" data-kategori="${kategori || ""}">${html}</select></div><input type="text" id="${id}_new" class="hidden" placeholder="Yeni ${label.toLowerCase()} girin"></div>`;
    }
    function bindComboNewOption(id) {
      const sel = gid(id), txt = gid(id + "_new");
      sel.addEventListener("change", () => { if (sel.value === "__new__") { txt.classList.remove("hidden"); txt.focus(); } else txt.classList.add("hidden"); });
    }
    function comboValue(id) {
      const sel = gid(id);
      return sel.value === "__new__" ? (gid(id + "_new").value || "").trim() : sel.value;
    }
    function dateInputHtml(id, val) {
      val = val == null ? "" : String(val);
      let ok = val === "";
      if (!ok && /^\d{4}-\d{2}-\d{2}$/.test(val)) { const d = new Date(val + "T00:00:00Z"); ok = !isNaN(d) && d.toISOString().slice(0, 10) === val; }
      if (ok) return `<input type="date" id="${id}" value="${esc(val)}" data-orig="${esc(val)}">`;
      return `<input type="text" id="${id}" value="${esc(val)}" data-orig="${esc(val)}" placeholder="gg.aa.yyyy" title="Bu kayıttaki tarih standart biçimde değil; dokunmazsanız aynen korunur, gg.aa.yyyy yazarak düzeltebilirsiniz.">`;
    }
    function readDateInput(id, label) {
      const e = gid(id), v = (e.value || "").trim();
      if (e.type === "date") return v;
      const orig = e.dataset.orig || "";
      if (v === orig || !v) return v;
      const n = normalizeImportDate(v);
      if (/^\d{4}-\d{2}-\d{2}$/.test(n)) return n;
      throw new Error(`${label}: "${v}" tanınamadı, gg.aa.yyyy biçiminde yazın.`);
    }
    function readNumInput(id, label) {
      const e = gid(id), v = (e.value || "").trim(), orig = e.dataset.orig || "";
      if (v === orig || !v) return v;
      const n = parseNumberTR(v);
      if (n == null) throw new Error(`${label}: "${v}" sayı olarak tanınamadı (örn. 1234,50).`);
      return String(n);
    }
    function openRecordModal(id, copyFrom) {
      if (!yazabilir()) return;
      try {
        const isEdit = !!id;
        const rec = isEdit ? rows.find((r) => r.id === id) : copyFrom ? Object.assign({}, copyFrom, { id: null, rv: null, sat_talep_tarihi: todayISO(), sat_tarihi: todayISO(), sat_emri: "", sas_emri: "", ek_sat_emri: "", red_nedeni: "", duzenleme_gcm: "" }) : {};
        if (isEdit && !rec) { toast2("Kayıt bulunamadı; liste yenileniyor.", "err"); load().then(renderTable); return; }
        const v = (f) => rec && rec[f] != null ? rec[f] : "";
        const modal = el("div", { class: "modal wide" });
        modal.innerHTML = `
          <div class="modal-head"><h2>${isEdit ? "Satın Almayı Düzenle" : copyFrom ? "Kopyadan Yeni Satın Alma" : "Yeni Satın Alma"}</h2><button class="btn btn-ghost btn-sm" id="mClose">✕</button></div>
          <div class="modal-body">
            <div class="form-section"><h3>Talep Bilgileri</h3><div class="form-grid">
              ${comboField("f_bolge", "SAT Bölgesi", "pool", "bolge", v("sat_bolgesi"))}
              <div class="f"><label>Talep Tarihi</label>${dateInputHtml("f_talep_tarihi", v("sat_talep_tarihi"))}</div>
              ${comboField("f_seyahat_nedeni", "SAT Türü", "pool", "seyahat_nedeni", v("seyahat_nedeni"))}
              <div class="f span-all"><label>Açıklama</label><textarea id="f_aciklama" rows="6">${esc(v("sat_aciklamasi"))}</textarea></div>
            </div></div>
            <div class="form-section"><h3>Personel &amp; Onay</h3><div class="form-grid">
              ${comboField("f_sorumlu_personel", "Sorumlu Personel", "personel", "", v("sorumlu_personel"), { req: true })}
              ${comboField("f_onayci", "Onaycı", "personel", "", v("onayci"))}
              ${comboField("f_sorumlu_muhendis", "Merkezi Satınalma SRM", "pool", "merkezi_srm", v("sorumlu_muhendis"))}
              <div class="f readonly"><label>Sicil No</label><input type="text" id="f_sicil_no" value="${esc(v("sicil_no"))}"></div>
              <div class="f readonly"><label>Cep Telefonu</label><input type="text" id="f_cep_tel" value="${esc(v("cep_tel"))}"></div>
              <div class="f readonly"><label>E-Posta</label><input type="text" id="f_e_mail" value="${esc(v("e_mail"))}"></div>
            </div><div class="autofill-note">Sorumlu personel seçildiğinde sicil no, telefon, e-posta, masraf yeri ve ana hesap Özlük personel kaydından otomatik doldurulur; gerekirse üzerine yazabilirsiniz.</div></div>
            <div class="form-section"><h3>Görev ve Mali Bilgiler</h3><div class="form-grid">
              <div class="f"><label>SAT Tarihi</label>${dateInputHtml("f_sat_tarihi", v("sat_tarihi"))}</div>
              <div class="f"><label>SAT Adeti</label><input type="text" inputmode="decimal" id="f_sat_adeti" value="${esc(v("sat_adeti"))}" data-orig="${esc(v("sat_adeti"))}"></div>
              ${comboField("f_olcu_birimi", "Ölçü Birimi", "pool", "olcu_birimi", v("olcu_birimi"))}
              ${comboField("f_sehir", "Şehir", "pool", "sehir", v("sehir"))}
              <div class="f span2"><label>Firma / Kurum / Kuruluş</label><input type="text" id="f_firma" value="${esc(v("sat_firma"))}"></div>
              <div class="f"><label>Tutar</label><input type="text" inputmode="decimal" id="f_tutar" value="${esc(v("sat_tutari"))}" data-orig="${esc(v("sat_tutari"))}"></div>
              ${comboField("f_para_birimi", "Para Birimi", "pool", "para_birimi", v("para_birimi"))}
              <div class="f"><label>Masraf Yeri</label><input type="text" id="f_masraf_yeri" value="${esc(v("masraf_yeri"))}"></div>
              <div class="f"><label>PYP</label><input type="text" id="f_pyp" value="${esc(v("pyp"))}"></div>
              <div class="f"><label>Ana Hesap</label><input type="text" id="f_ana_hesap" value="${esc(v("ana_hesap"))}"></div>
            </div></div>
            <div class="form-section"><h3>SAT Emri</h3><div class="form-grid">
              <div class="f"><label>SAT Emri</label><input type="text" id="f_sat_emri" value="${esc(v("sat_emri"))}"></div>
              <div class="f"><label>SAS Emri</label><input type="text" id="f_sas_emri" value="${esc(v("sas_emri"))}"></div>
              <div class="f"><label>Ek SAT Emri</label><input type="text" id="f_ek_sat_emri" value="${esc(v("ek_sat_emri"))}"></div>
              <div class="f span2"><label>Red Nedeni</label><input type="text" id="f_red_nedeni" value="${esc(v("red_nedeni"))}"></div>
            </div></div>
            ${isEdit ? `<div class="field-hint">Kaydettiğinizde yapılan her değişiklik düzenleme geçmişine otomatik olarak satır satır eklenecek; isterseniz kısa bir not da ekleyebilirsiniz.</div>` : ""}
          </div>
          <div class="modal-foot"><button class="btn" id="mCancel">Vazgeç</button><button class="btn btn-primary" id="mSave">${isEdit ? "Kaydet" : "Ekle"}</button></div>`;
        showModal(modal, { disableBackdropClose: true });
        ["f_bolge", "f_seyahat_nedeni", "f_sorumlu_personel", "f_onayci", "f_sorumlu_muhendis", "f_olcu_birimi", "f_sehir", "f_para_birimi"].forEach(bindComboNewOption);
        gid("f_sorumlu_personel").addEventListener("change", function () {
          if (this.value && this.value !== "__new__") {
            const p = findPersonel(this.value);
            if (p) {
              gid("f_sicil_no").value = p.sicil_no || "";
              gid("f_cep_tel").value = p.cep_tel || "";
              gid("f_e_mail").value = p.e_mail || "";
              if (p.masraf_yeri && !gid("f_masraf_yeri").value) gid("f_masraf_yeri").value = p.masraf_yeri;
              if (p.ana_hesap && !gid("f_ana_hesap").value) gid("f_ana_hesap").value = p.ana_hesap;
            }
          }
        });
        $("#mClose").onclick = closeModal;
        $("#mCancel").onclick = closeModal;
        $("#mSave").onclick = () => saveRecordForm(id);
        modal.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") { e.preventDefault(); $("#mSave").click(); } });
      } catch (err) {
        console.error("openRecordModal hata:", err);
        toast2("Pencere açılırken hata oluştu: " + err.message, "err");
      }
    }
    function buildChangeLines(oldRec, newData, note) {
      const stamp = nowStamp(), k = kim(), lines = [];
      if (note && note.trim()) lines.push(`*${stamp} Not: ${note.trim()} [${k}]`);
      IMPORT_TARGETS.filter((f) => f !== "duzenleme_gcm").forEach((f) => {
        const o = (oldRec && oldRec[f] != null ? oldRec[f] : "").toString().trim();
        const n = (newData[f] != null ? newData[f] : "").toString().trim();
        if (o !== n) lines.push(`*${stamp} ${FIELD_LABELS[f]}: "${o || "—"}" → "${n || "—"}" [${k}]`);
      });
      return lines;
    }
    let kaydediyor = false;
    async function saveRecordForm(id) {
      if (kaydediyor) return;
      try {
        const isEdit = !!id;
        const sorumluPersonel = comboValue("f_sorumlu_personel"), onayci = comboValue("f_onayci");
        const firma = gid("f_firma").value.trim();
        if (!sorumluPersonel) { toast2("Sorumlu personel seçimi zorunludur.", "err"); return; }
        if (!firma) { toast2("Firma / Kurum / Kuruluş alanı zorunludur.", "err"); return; }
        for (const n of [sorumluPersonel, onayci]) {
          if (!n || findPersonel(n)) continue;
          const sim = findSimilarPersonel(n);
          if (sim && !confirm(`"${n}" personel listesinde yok. Yazım hatası olabilir mi? Benzer bir kayıt var: "${sim}". Yine de "${n}" adıyla kaydedilsin mi?`)) return;
        }
        const data = {
          sat_bolgesi: comboValue("f_bolge"), sat_talep_tarihi: readDateInput("f_talep_tarihi", "Talep Tarihi"), sorumlu_personel: sorumluPersonel,
          sicil_no: gid("f_sicil_no").value.trim(), onayci, seyahat_nedeni: comboValue("f_seyahat_nedeni"), sat_tarihi: readDateInput("f_sat_tarihi", "SAT Tarihi"),
          olcu_birimi: comboValue("f_olcu_birimi"), sat_adeti: readNumInput("f_sat_adeti", "SAT Adeti"), sehir: comboValue("f_sehir"),
          sat_aciklamasi: gid("f_aciklama").value.trim(), sat_firma: firma, sat_tutari: readNumInput("f_tutar", "Tutar"), para_birimi: comboValue("f_para_birimi"),
          masraf_yeri: gid("f_masraf_yeri").value.trim(), pyp: gid("f_pyp").value.trim(), ana_hesap: gid("f_ana_hesap").value.trim(),
          sorumlu_muhendis: comboValue("f_sorumlu_muhendis"), sat_emri: gid("f_sat_emri").value.trim(), sas_emri: gid("f_sas_emri").value.trim(),
          ek_sat_emri: gid("f_ek_sat_emri").value.trim(), red_nedeni: gid("f_red_nedeni").value.trim(), cep_tel: gid("f_cep_tel").value.trim(), e_mail: gid("f_e_mail").value.trim()
        };
        let existing = null, not = "";
        if (isEdit) {
          existing = rows.find((r) => r.id === id);
          if (!existing) { toast2('Bu kayıt artık yok (başka biri silmiş olabilir). Formdaki bilgileri kopyalayıp "Yeni Satın Alma" ile ekleyebilirsiniz.', "err"); return; }
          const pn = prompt("Bu değişiklikle ilgili eklemek istediğiniz bir not var mı? (Boş bırakabilirsiniz — yapılan her değişiklik zaten otomatik olarak kaydedilecek)\n\nİptal = kaydetmeden forma dön");
          if (pn === null) return;
          not = pn;
          const lines = buildChangeLines(existing, data, not);
          data.duzenleme_gcm = lines.length ? (existing.duzenleme_gcm ? existing.duzenleme_gcm + "\n" + lines.join("\n") : lines.join("\n")) : existing.duzenleme_gcm || "";
        } else {
          data.duzenleme_gcm = `*${nowStamp()} Kayıt oluşturuldu [${kim()}]`;
        }
        kaydediyor = true;
        const sonuc = await call("satKaydet", { id: isEdit ? id : null, rv: existing ? existing.rv : null, alanlar: data });
        closeModal();
        await load();
        renderTable();
        const savedId = sonuc.id;
        if (filtersActive() && !getFilteredRecords().some((r) => r.id === savedId)) toast2((isEdit ? "Kayıt güncellendi" : "Yeni kayıt eklendi") + ' ama aktif filtre/arama nedeniyle listede görünmüyor. "Filtreleri Temizle" ile görebilirsiniz.', "ok");
        else toast2(isEdit ? "Kayıt güncellendi." : "Yeni kayıt eklendi.", "ok");
      } catch (err) {
        console.error("saveRecordForm hata:", err);
        toast2("Kayıt kaydedilirken hata oluştu: " + (err.message || humanErr(err)), "err");
        if (/başka biri/.test(String(err.message))) { closeModal(); await load().catch(() => { }); renderTable(); }
      } finally { kaydediyor = false; }
    }

    // ---------- havuz yöneticisi (SAT 20; personel sekmesi yok: personel Özlük'ten gelir) ----------
    function openPoolManager() {
      if (!yazabilir()) return;
      const modal = el("div", { class: "modal" });
      modal.innerHTML = `
        <div class="modal-head"><h2>Havuzları Yönet</h2><button class="btn btn-ghost btn-sm" id="mClose">✕</button></div>
        <div class="modal-body">
          <div class="pool-tabs" id="poolTabs"></div>
          <div class="pool-add-row"><input type="text" id="poolNewVal" placeholder="Yeni değer..."><button class="btn btn-primary btn-sm" id="poolAddBtn">Ekle</button></div>
          <div class="field-hint" style="margin:-4px 0 10px;">Sorumlu Personel ve Onaycı listesi Özlük personel kayıtlarından gelir; burada yönetilmez.</div>
          <div class="pool-list" id="poolListWrap"></div>
        </div>
        <div class="modal-foot"><button class="btn" id="mCancel">Kapat</button></div>`;
      showModal(modal);
      $("#mClose").onclick = closeModal;
      $("#mCancel").onclick = closeModal;
      const tabWrap = $("#poolTabs");
      POOL_CATS.forEach((t) => tabWrap.appendChild(el("button", { class: "pool-tab", onclick: () => { poolActiveTab = t.key; renderPoolManagerBody(); } }, [t.label])));
      $("#poolAddBtn").onclick = async () => {
        const val = $("#poolNewVal").value.trim();
        if (!val) return;
        try {
          await call("satHavuzYaz", { ops: [{ t: "e", kategori: poolActiveTab, deger: val }] });
          $("#poolNewVal").value = "";
          await load();
          renderPoolManagerBody();
          renderTable();
        } catch (e) { toast2(humanErr(e), "err"); }
      };
      renderPoolManagerBody();
    }
    function renderPoolManagerBody() {
      const tabWrap = $("#poolTabs");
      if (!tabWrap) return;
      [...tabWrap.children].forEach((b, i) => b.classList.toggle("active", POOL_CATS[i].key === poolActiveTab));
      const wrap = $("#poolListWrap");
      wrap.innerHTML = "";
      const list = getPool(poolActiveTab);
      if (!list.length) { wrap.innerHTML = `<div class="pool-item"><span class="mini">Henüz değer eklenmedi.</span></div>`; return; }
      list.forEach((v) => {
        const item = el("div", { class: "pool-item" });
        item.appendChild(el("div", { class: "pi-main" }, [el("b", {}, [v])]));
        item.appendChild(el("button", { class: "btn btn-ghost btn-sm", onclick: async () => {
          const col = POOL_COLUMN_MAP[poolActiveTab];
          const usage = col ? rows.filter((r) => r[col] === v).length : 0;
          const msg = usage > 0 ? `"${v}" değeri ${usage} kayıtta kullanılıyor. Silme işlemi mevcut kayıtları etkilemez, sadece yeni kayıtlarda bu seçenek görünmeyecek. Devam edilsin mi?` : `"${v}" değerini silmek istediğinize emin misiniz?`;
          if (!confirm(msg)) return;
          try {
            await call("satHavuzYaz", { ops: [{ t: "s", kategori: poolActiveTab, deger: v }] });
            await load();
            renderPoolManagerBody();
          } catch (e) { toast2(humanErr(e), "err"); }
        } }, ["Sil"]));
        wrap.appendChild(item);
      });
    }

    // ---------- Excel'e aktar (SAT 22) ----------
    function exportExcel() {
      const rs = getFilteredRecords().slice().reverse();
      if (!rs.length) { toast2("Aktarılacak kayıt yok.", "err"); return; }
      const XL = globalThis.XLSX;
      if (!XL) { toast2("Excel kütüphanesi yüklenemedi.", "err"); return; }
      const fields = IMPORT_TARGETS.filter((f) => f !== "duzenleme_gcm");
      const aoa = [fields.map((f) => FIELD_LABELS[f])];
      rs.forEach((r) => aoa.push(fields.map((f) => DATE_FIELDS.has(f) ? fmtTarihDisplay(r[f]) : r[f] == null ? "" : r[f])));
      const ws = XL.utils.aoa_to_sheet(aoa);
      const thin = { style: "thin", color: { rgb: "C9D8E8" } };
      const border = { top: thin, bottom: thin, left: thin, right: thin };
      aoa.forEach((row, ri) => row.forEach((_, ci) => {
        const a = XL.utils.encode_cell({ r: ri, c: ci });
        if (!ws[a]) ws[a] = { t: "s", v: "" };
        ws[a].s = ri === 0 ? { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "134072" } }, alignment: { vertical: "center" }, border }
          : { fill: { fgColor: { rgb: ri % 2 === 0 ? "EAF2FB" : "FFFFFF" } }, border, alignment: { vertical: "center", wrapText: true } };
      }));
      ws["!cols"] = fields.map(() => ({ wch: 18 }));
      ws["!autofilter"] = { ref: XL.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: aoa.length - 1, c: fields.length - 1 } }) };
      const wb = XL.utils.book_new();
      XL.utils.book_append_sheet(wb, ws, "Satın Almalar");
      const name = `SatinAlma_${todayISO()}.xlsx`;
      download(new Blob([XL.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name);
      toast2(`${rs.length} kayıt Excel'e aktarıldı: ${name}`, "ok");
    }

    // ---------- içe aktar (satinalma.db / Excel / CSV) (SAT 24-26, sadeleştirilmiş) ----------
    const foldKey = (v) => foldSearch(v).replace(/[^a-z0-9]/g, "");
    const HEADER_ALIASES = {
      sat_bolgesi: ["bolge"], seyahat_nedeni: ["sat turu", "seyahat nedeni"], sorumlu_muhendis: ["merkezi satinalma srm", "sorumlu muhendis", "srm"],
      sat_firma: ["firma", "firma kurum kurulus"], sat_tutari: ["tutar"], sat_aciklamasi: ["aciklama", "sat aciklamasi"], sat_talep_tarihi: ["talep tarihi"],
      sorumlu_personel: ["sorumlu personel", "personel"], cep_tel: ["cep telefonu", "telefon", "gsm"], e_mail: ["e posta", "eposta", "email", "e mail"]
    };
    function buildHeaderMap(headers) {
      const idx = {};
      IMPORT_TARGETS.forEach((f) => {
        const keys = [f, FIELD_LABELS[f]].concat(HEADER_ALIASES[f] || []).map(foldKey);
        const i = headers.findIndex((h) => keys.includes(foldKey(h)));
        if (i >= 0) idx[f] = i;
      });
      return idx;
    }
    function cellToField(f, v) {
      if (v == null) return "";
      if (v instanceof Date) {
        if (DATE_FIELDS.has(f)) return v.getFullYear() + "-" + z2(v.getMonth() + 1) + "-" + z2(v.getDate());
        return v.toISOString();
      }
      if (typeof v === "number") return String(v);
      const t = String(v).trim();
      if (!t) return "";
      if (DATE_FIELDS.has(f)) return normalizeImportDate(t);
      if (f === "sat_tutari" || f === "sat_adeti") { const n = parseNumberTR(t); return n == null ? t : String(n); }
      return t;
    }
    function recFromRow(headerIdx, row) {
      const rec = {};
      IMPORT_TARGETS.forEach((f) => { rec[f] = headerIdx[f] != null ? cellToField(f, row[headerIdx[f]]) : ""; });
      return rec;
    }
    function fingerprint(r) {
      const n = (x) => String(x == null ? "" : x).toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim();
      return [n(r.sat_talep_tarihi), n(r.sorumlu_personel), n(r.sat_firma), numOf(r.sat_tutari).toFixed(2), n(r.sat_emri), n(r.pyp), n(r.sat_aciklamasi).slice(0, 60)].join("|");
    }
    function flagDuplicates(recs) {
      const have = new Map();
      rows.forEach((r) => { const k = fingerprint(r); have.set(k, (have.get(k) || 0) + 1); });
      const seen = new Map();
      return recs.map((r) => { const k = fingerprint(r); const c = (seen.get(k) || 0) + 1; seen.set(k, c); return c <= (have.get(k) || 0); });
    }
    async function readImportFile(file) {
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      const buf = new Uint8Array(await file.arrayBuffer());
      if (["db", "sqlite", "sqlite3"].includes(ext)) {
        const SQLc = ctx.database.SQL;
        if (!SQLc) throw new Error("SQLite motoru hazır değil.");
        const src = new SQLc.Database(buf);
        try {
          const tbl = src.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='satinalmalar'");
          if (!tbl.length) throw new Error("Dosyada 'satinalmalar' tablosu yok; satinalma.db dosyası seçin.");
          const res = src.exec("SELECT * FROM satinalmalar ORDER BY id");
          const cols = res.length ? res[0].columns : [], vals = res.length ? res[0].values : [];
          const idx = {};
          IMPORT_TARGETS.forEach((f) => { const i = cols.indexOf(f); if (i >= 0) idx[f] = i; });
          const ci = cols.indexOf("created_at");
          const recs = vals.map((row) => { const r = recFromRow(idx, row); r.created_at = ci >= 0 && row[ci] ? String(row[ci]) : ""; return r; });
          const pool = [];
          const hv = src.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='secenek_havuzlari'");
          if (hv.length) {
            const r2 = src.exec("SELECT kategori, deger FROM secenek_havuzlari");
            if (r2.length) r2[0].values.forEach(([k, d]) => { if (POOL_COLUMN_MAP[k] && d) pool.push({ kategori: k, deger: String(d) }); });
          }
          return { recs, pool, tur: "SQLite" };
        } finally { src.close(); }
      }
      const XL = globalThis.XLSX;
      if (!XL) throw new Error("Excel kütüphanesi yüklenemedi.");
      const wb = XL.read(buf, { type: "array", cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const aoa = XL.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "" });
      let hi = aoa.findIndex((r) => Object.keys(buildHeaderMap(r.map(String))).length >= 3);
      if (hi < 0) throw new Error("Başlık satırı tanınamadı. İlk satırda 'Sorumlu Personel', 'Firma / Kurum / Kuruluş', 'Tutar' gibi sütun başlıkları olmalı (Excel'e Aktar çıktısı uygundur).");
      const idx = buildHeaderMap(aoa[hi].map(String));
      const recs = aoa.slice(hi + 1).filter((r) => r.some((c) => String(c).trim() !== "")).map((r) => recFromRow(idx, r));
      return { recs, pool: [], tur: "Excel", eslesen: Object.keys(idx).length };
    }
    function openImport() {
      if (!yazabilir()) return;
      let st = null;
      const modal = el("div", { class: "modal" });
      modal.innerHTML = `
        <div class="modal-head"><h2>İçe Aktar</h2><button class="btn btn-ghost btn-sm" id="mClose">✕</button></div>
        <div class="modal-body">
          <p class="field-hint" style="margin-bottom:10px;"><b>satinalma.db</b> (eski SAT dosyası) veya <b>Excel/CSV</b> (ilk satırda sütun başlıkları; "Excel'e Aktar" çıktısı uygundur) seçin. Önce önizleme gösterilir, aktarmadan hiçbir şey yazılmaz.</p>
          <input type="file" id="impFile" accept=".db,.sqlite,.sqlite3,.xlsx,.xls,.csv">
          <div id="impInfo" style="margin-top:12px;"></div>
        </div>
        <div class="modal-foot"><button class="btn" id="mCancel">Vazgeç</button><button class="btn btn-primary" id="impGo" disabled>Aktar</button></div>`;
      showModal(modal, { disableBackdropClose: true });
      $("#mClose").onclick = closeModal;
      $("#mCancel").onclick = closeModal;
      const info = $("#impInfo"), go = $("#impGo");
      const recount = () => {
        const inc = $("#impAll")?.checked;
        const fresh = st.recs.filter((r, i) => inc || !st.flags[i]);
        st.fresh = fresh;
        go.textContent = `${fresh.length} kaydı aktar`;
        go.disabled = !fresh.length;
      };
      $("#impFile").onchange = async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        info.textContent = "Okunuyor...";
        go.disabled = true;
        try {
          const d = await readImportFile(f);
          const flags = flagDuplicates(d.recs);
          st = { ...d, flags, file: f.name };
          const dup = flags.filter(Boolean).length;
          const preview = d.recs.slice(0, 8).map((r) => `<tr><td>${esc(fmtTarihDisplay(r.sat_talep_tarihi))}</td><td>${esc(r.sorumlu_personel)}</td><td>${esc(r.sat_firma)}</td><td>${esc(r.sat_tutari)} ${esc(r.para_birimi)}</td><td>${esc(r.sat_emri)}</td></tr>`).join("");
          info.innerHTML = `<div class="autofill-note">${esc(d.tur)} dosyasında <b>${d.recs.length}</b> kayıt bulundu${d.eslesen ? ` (${d.eslesen} sütun eşleşti)` : ""}${d.pool.length ? `, ${d.pool.length} havuz değeri` : ""}. Sunucuda zaten aynısı olan <b>${dup}</b> kayıt var.</div>
            ${dup ? `<label style="display:flex;gap:6px;align-items:center;margin:8px 0;"><input type="checkbox" id="impAll"> Aynısı olanları da ekle (varsayılan: atla)</label>` : ""}
            <div class="preview-scroll"><table class="preview-table"><thead><tr><th>Talep</th><th>Personel</th><th>Firma</th><th>Tutar</th><th>SAT Emri</th></tr></thead><tbody>${preview}</tbody></table></div>
            ${d.recs.length > 8 ? `<div class="mini">İlk 8 kayıt gösterildi.</div>` : ""}`;
          $("#impAll")?.addEventListener("change", recount);
          recount();
        } catch (err) {
          info.innerHTML = `<div class="autofill-note" style="background:var(--red-bg);color:var(--red);">${esc(err.message)}</div>`;
        }
      };
      go.onclick = async () => {
        if (!st || !st.fresh.length) return;
        go.disabled = true;
        const stamp = nowStamp(), k = kim();
        const list = st.fresh.map((r) => {
          const o = {};
          IMPORT_TARGETS.forEach((f) => { o[f] = r[f] || null; });
          if (!o.duzenleme_gcm) o.duzenleme_gcm = `*${stamp} İçe aktarıldı (${st.file}) [${k}]`;
          if (r.created_at) o.created_at = r.created_at;
          return o;
        });
        try {
          let toplam = 0;
          for (let i = 0; i < list.length; i += 500) {
            const r = await call("satTopluEkle", { satirlar: list.slice(i, i + 500), havuz: i === 0 ? st.pool : [], kaynak: st.file });
            toplam += r.eklenen;
            go.textContent = `${toplam}/${list.length} aktarıldı...`;
          }
          closeModal();
          await load();
          renderTable();
          toast2(`${toplam} kayıt içe aktarıldı.`, "ok");
        } catch (err) {
          go.disabled = false;
          toast2("İçe aktarma hatası: " + humanErr(err) + " (önceki parçalar eklenmiş olabilir; listeyi kontrol edin)", "err");
          await load().catch(() => { }); renderTable();
        }
      };
    }

    // ---------- Mükerrer SAT tarama / birleştirme (SAT 27) ----------
    let dupState = null;
    const DUP_FIELDS = IMPORT_TARGETS.filter((f) => f !== "duzenleme_gcm");
    const dupVal = (r, f) => r[f] == null ? "" : String(r[f]).trim();
    const dupDisplay = (f, v) => DATE_FIELDS.has(f) ? fmtTarihDisplay(v) : v;
    const satKey = (v) => String(v == null ? "" : v).toLocaleUpperCase("tr-TR").replace(/[\s ]+/g, "");
    function findSatDuplicateGroups() {
      const map = new Map();
      rows.slice().sort((a, b) => a.id - b.id).forEach((r) => { const k = satKey(r.sat_emri); if (!k) return; if (!map.has(k)) map.set(k, []); map.get(k).push(r); });
      return Array.from(map.entries()).filter(([, list]) => list.length > 1).map(([k, list]) => ({ key: k, label: list[0].sat_emri, recs: list }));
    }
    const dupFilledCount = (r) => DUP_FIELDS.filter((f) => dupVal(r, f)).length;
    function dupComputeChoices(g) {
      const main = g.recs.find((r) => r.id === g.mainId);
      g.choices = {}; g.conflicts = []; g.options = {};
      DUP_FIELDS.forEach((f) => {
        const distinct = [];
        g.recs.forEach((r) => { const v = dupVal(r, f); if (v && !distinct.some((d) => d.toLocaleLowerCase("tr-TR") === v.toLocaleLowerCase("tr-TR"))) distinct.push(v); });
        g.options[f] = distinct;
        g.choices[f] = dupVal(main, f) || distinct[0] || "";
        if (distinct.length > 1) g.conflicts.push(f);
      });
    }
    function dupInitGroup(g) {
      g.mainId = g.recs.slice().sort((a, b) => dupFilledCount(b) - dupFilledCount(a) || a.id - b.id)[0].id;
      dupComputeChoices(g);
      g.include = g.conflicts.length === 0;
      return g;
    }
    function openDupMerge() {
      if (!yazabilir()) return;
      const groups = findSatDuplicateGroups();
      if (!groups.length) { toast2("SAT numarasına göre mükerrer kayıt bulunamadı.", "ok"); return; }
      dupState = { groups: groups.map(dupInitGroup) };
      renderDupModal();
    }
    const dupRecTitle = (r) => `#${r.id} — ${r.sat_firma || "(firma yok)"} — ${fmtTarihDisplay(r.sat_talep_tarihi) || "tarih yok"} — ${r.sat_tutari ? fmtTutar(r.sat_tutari) + " " + (r.para_birimi || "") : "tutar yok"}`;
    function dupRenderCard(gi) {
      const g = dupState.groups[gi];
      const card = el("div", { class: "dup-card", style: "border:1px solid var(--line); border-radius:10px; padding:10px 12px; margin-bottom:12px; background:var(--panel);" });
      const confl = g.conflicts.length;
      const frows = DUP_FIELDS.filter((f) => g.recs.some((r) => dupVal(r, f)));
      card.innerHTML = `
        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-bottom:8px;">
          <label style="display:flex;gap:6px;align-items:center;font-weight:700;"><input type="checkbox" class="dup-inc" ${g.include ? "checked" : ""}> SAT No: ${esc(g.label)}</label>
          <span class="mini">${g.recs.length} kayıt</span>
          ${confl ? `<span style="background:var(--amber-bg);color:var(--amber);padding:2px 8px;border-radius:999px;font-size:12px;">⚠ ${confl} alanda farklı değer var — aşağıdan seçin</span>` : `<span style="color:var(--green);font-size:12px;">✓ Çakışma yok</span>`}
          <span style="flex:1"></span>
          <label class="mini">Ana kayıt: <select class="dup-main">${g.recs.map((r) => `<option value="${r.id}" ${r.id === g.mainId ? "selected" : ""}>${esc(dupRecTitle(r))}</option>`).join("")}</select></label>
        </div>
        <div class="preview-scroll" style="max-height:300px;"><table class="preview-table"><thead><tr><th>Alan</th>${g.recs.map((r) => `<th>#${r.id}${r.id === g.mainId ? " (ana)" : ""}</th>`).join("")}<th>Birleşik değer</th></tr></thead>
        <tbody>${frows.map((f) => {
          const isC = g.conflicts.includes(f);
          const result = isC ? `<select class="dup-choice" data-f="${f}">${g.options[f].map((v) => `<option value="${esc(v)}" ${v === g.choices[f] ? "selected" : ""}>${esc(dupDisplay(f, v))}</option>`).join("")}</select>` : esc(dupDisplay(f, g.choices[f]));
          return `<tr${isC ? ' style="background:var(--amber-bg)"' : ""}><td><b>${esc(FIELD_LABELS[f])}</b></td>${g.recs.map((r) => `<td>${esc(dupDisplay(f, dupVal(r, f)))}</td>`).join("")}<td>${result}</td></tr>`;
        }).join("")}</tbody></table></div>`;
      card.querySelector(".dup-inc").onchange = (e) => { g.include = e.target.checked; dupUpdateFoot(); };
      card.querySelector(".dup-main").onchange = (e) => { g.mainId = Number(e.target.value); dupComputeChoices(g); card.replaceWith(dupRenderCard(gi)); dupUpdateFoot(); };
      card.querySelectorAll(".dup-choice").forEach((sel) => { sel.onchange = () => { g.choices[sel.dataset.f] = sel.value; }; });
      return card;
    }
    function dupUpdateFoot() {
      const sel = dupState.groups.filter((g) => g.include);
      const removed = sel.reduce((a, g) => a + g.recs.length - 1, 0);
      const b = $("#dupGo");
      if (b) { b.textContent = `Seçili ${sel.length} grubu birleştir (${removed} kayıt silinecek)`; b.disabled = !sel.length; }
    }
    function renderDupModal() {
      const total = dupState.groups.reduce((a, g) => a + g.recs.length, 0);
      const modal = el("div", { class: "modal wide" });
      modal.innerHTML = `
        <div class="modal-head"><h2>Mükerrer SAT Tarama</h2><button class="btn btn-ghost btn-sm" id="mClose">✕</button></div>
        <div class="modal-body">
          <p class="field-hint" style="margin-bottom:10px;"><b>${dupState.groups.length}</b> SAT numarasında toplam <b>${total}</b> kayıt mükerrer görünüyor. Her grupta bir <b>ana kayıt</b> seçilir; diğerleri ana kayıtta birleşir ve silinir (sunucuda işaretlenir). Farklı değerli alanlarda hangisinin kalacağını siz seçersiniz; elenen değerler Düzenleme Geçmişi'ne yazılır.</p>
          <div style="display:flex; gap:8px; margin-bottom:10px;"><button class="btn btn-sm" id="dupAll">Tümünü seç</button><button class="btn btn-sm" id="dupNone">Hiçbirini seçme</button></div>
          <div id="dupList"></div>
        </div>
        <div class="modal-foot"><button class="btn" id="dupCancel">Vazgeç</button><button class="btn btn-primary" id="dupGo"></button></div>`;
      showModal(modal, { disableBackdropClose: true });
      const list = $("#dupList");
      dupState.groups.forEach((g, i) => list.appendChild(dupRenderCard(i)));
      $("#mClose").onclick = () => { dupState = null; closeModal(); };
      $("#dupCancel").onclick = () => { dupState = null; closeModal(); };
      $("#dupAll").onclick = () => { dupState.groups.forEach((g) => g.include = true); list.querySelectorAll(".dup-inc").forEach((c) => c.checked = true); dupUpdateFoot(); };
      $("#dupNone").onclick = () => { dupState.groups.forEach((g) => g.include = false); list.querySelectorAll(".dup-inc").forEach((c) => c.checked = false); dupUpdateFoot(); };
      $("#dupGo").onclick = runDupMerge;
      dupUpdateFoot();
    }
    async function runDupMerge() {
      const sel = dupState.groups.filter((g) => g.include);
      if (!sel.length) return;
      const removed = sel.reduce((a, g) => a + g.recs.length - 1, 0);
      const withConf = sel.filter((g) => g.conflicts.length).length;
      if (!confirm(`${sel.length} grup birleştirilecek, ${removed} kayıt silinecek.` + (withConf ? `\n(${withConf} grupta farklı değerler vardı; seçtiğiniz değerler kalacak, elenenler Düzenleme Geçmişi'ne yazılacak.)` : "") + "\nDevam edilsin mi?")) return;
      const btn = $("#dupGo"); if (btn) btn.disabled = true;
      try {
        const k = kim(), st = nowStamp();
        const ops = sel.map((g) => {
          const main = g.recs.find((r) => r.id === g.mainId);
          const others = g.recs.filter((r) => r.id !== g.mainId);
          const alanlar = {};
          DUP_FIELDS.forEach((f) => { alanlar[f] = g.choices[f]; });
          const seen = new Set(), lines = [];
          [main].concat(others).forEach((r) => (r.duzenleme_gcm || "").split("\n").map((x) => x.trim()).filter(Boolean).forEach((l) => { if (!seen.has(l)) { seen.add(l); lines.push(l); } }));
          lines.push(`*${st} Mükerrer SAT birleştirme (SAT ${g.label}): ${others.map((r) => "#" + r.id).join(", ")} kayıtları #${main.id} ile birleştirildi [${k}]`);
          g.conflicts.forEach((f) => g.recs.forEach((r) => {
            const v = dupVal(r, f);
            if (v && v.toLocaleLowerCase("tr-TR") !== String(g.choices[f]).toLocaleLowerCase("tr-TR")) lines.push(`*${st} ${FIELD_LABELS[f]}: birleştirmede elenen değer "${dupDisplay(f, v)}" (#${r.id}) [${k}]`);
          }));
          alanlar.duzenleme_gcm = lines.join("\n");
          return { ana: main.id, sil: others.map((r) => r.id), alanlar, etiket: String(g.label) };
        });
        const sonuc = await call("satBirlestir", { ops });
        dupState = null; expandedId = null;
        closeModal();
        await load();
        renderTable();
        toast2(`${sonuc.grup} SAT grubu birleştirildi, ${sonuc.silinen} mükerrer kayıt silindi.`, "ok");
      } catch (e) {
        console.error(e);
        toast2("Birleştirme hatası — hiçbir değişiklik yapılmadı: " + humanErr(e), "err");
        if (btn) btn.disabled = false;
      }
    }

    // ---------- İsimleri düzelt (Dilim 36): Sorumlu Personel / Onaycı yazımını personel listesindeki yazıma çevirir ----------
    const NAME_FIELDS = ["sorumlu_personel", "onayci"];
    function findNameFixes() {
      const fixes = [];
      let yok = 0;
      rows.forEach((r) => {
        const ch = [];
        NAME_FIELDS.forEach((f) => {
          const v = (r[f] || "").trim();
          if (!v) return;
          const p = findPersonel(v);
          if (!p) { yok++; return; }
          if (p.ad_soyad !== r[f]) ch.push({ f, eski: r[f], yeni: p.ad_soyad });
        });
        if (ch.length) fixes.push({ r, ch, include: true });
      });
      return { fixes, yok };
    }
    function openNameFix() {
      if (!yazabilir()) return;
      const { fixes, yok } = findNameFixes();
      if (!fixes.length) { toast2("Düzeltilecek isim yok." + (yok ? ` (${yok} isim personel listesinde bulunamadı.)` : ""), "ok"); return; }
      const modal = el("div", { class: "modal wide" });
      const trs = fixes.map((x, i) => `<tr><td><input type="checkbox" class="nf-inc" data-i="${i}" checked></td><td>#${x.r.id}</td><td>${esc(x.r.sat_firma || "")}</td><td>${x.ch.map((c) => `${esc(FIELD_LABELS[c.f])}: <s>${esc(c.eski)}</s> → <b>${esc(c.yeni)}</b>`).join("<br>")}</td></tr>`).join("");
      modal.innerHTML = `
        <div class="modal-head"><h2>İsimleri Düzelt</h2><button class="btn btn-ghost btn-sm" id="mClose">✕</button></div>
        <div class="modal-body">
          <p class="field-hint" style="margin-bottom:10px;"><b>${fixes.length}</b> kayıtta Sorumlu Personel / Onaycı yazımı personel listesindekinden farklı (büyük-küçük harf, boşluk). İşaretli kayıtlar personel listesindeki yazıma çevrilir; her değişiklik Düzenleme Geçmişi'ne yazılır.${yok ? ` Ayrıca ${yok} isim listede hiç bulunamadı, onlara dokunulmaz.` : ""}</p>
          <table class="sat-table"><thead><tr><th></th><th>Kayıt</th><th>Firma</th><th>Değişiklik</th></tr></thead><tbody>${trs}</tbody></table>
        </div>
        <div class="modal-foot"><button class="btn" id="nfCancel">Vazgeç</button><button class="btn btn-primary" id="nfGo">Uygula</button></div>`;
      showModal(modal, { disableBackdropClose: true });
      modal.querySelectorAll(".nf-inc").forEach((c) => { c.onchange = () => { fixes[+c.dataset.i].include = c.checked; }; });
      $("#mClose").onclick = closeModal;
      $("#nfCancel").onclick = closeModal;
      $("#nfGo").onclick = () => runNameFix(fixes);
    }
    async function runNameFix(fixes) {
      const sel = fixes.filter((x) => x.include);
      if (!sel.length) return;
      if (!confirm(`${sel.length} kaydın isim yazımı değiştirilecek. Devam edilsin mi?`)) return;
      const btn = $("#nfGo"); if (btn) btn.disabled = true;
      const k = kim(), st = nowStamp();
      let ok = 0, hata = 0;
      for (const x of sel) {
        try {
          const alanlar = {};
          Object.keys(FIELD_LABELS).forEach((f) => { alanlar[f] = x.r[f] == null ? "" : x.r[f]; });
          const lines = x.ch.map((c) => { alanlar[c.f] = c.yeni; return `*${st} ${FIELD_LABELS[c.f]}: "${c.eski}" → "${c.yeni}" (isim düzeltme) [${k}]`; });
          alanlar.duzenleme_gcm = (x.r.duzenleme_gcm ? x.r.duzenleme_gcm + "\n" : "") + lines.join("\n");
          await call("satKaydet", { id: x.r.id, rv: x.r.rv, alanlar });
          ok++;
        } catch (e) { console.error(e); hata++; }
      }
      closeModal();
      await load();
      renderTable();
      toast2(`${ok} kayıt düzeltildi` + (hata ? `, ${hata} kayıt güncellenemedi (başkası değiştirmiş olabilir; tekrar deneyin).` : "."), hata ? "err" : "ok");
    }

    // ---------- Silinenler / geri al (Dilim 40) ----------
    async function openSilinenler() {
      if (!yazabilir()) return;
      let liste;
      try { liste = (await call("satSilinenler", {})).silinenler || []; } catch (e) { toast2(humanErr(e), "err"); return; }
      const modal = el("div", { class: "modal wide" });
      const trs = liste.map((x) => `<tr><td>#${x.id}</td><td>${esc(x.sat_firma || "")}</td><td>${esc(x.sorumlu_personel || "")}</td><td>${esc(fmtTarihDisplay(x.sat_tarihi) || "")}</td><td style="text-align:right">${esc(fmtTutar(x.sat_tutari))} ${esc(x.para_birimi || "")}</td><td>${esc((x.silindi_zaman || "").replace("T", " "))}<br><span class="muted">${esc(x.silen || "")}</span></td><td><button class="btn btn-sm" data-geri="${x.id}">Geri al</button></td></tr>`).join("");
      modal.innerHTML = `
        <div class="modal-head"><h2>Silinen Satın Almalar</h2><button class="btn btn-ghost btn-sm" id="mClose">✕</button></div>
        <div class="modal-body">${liste.length ? `<table class="sat-table"><thead><tr><th>Kayıt</th><th>Firma</th><th>Sorumlu</th><th>SAT Tarihi</th><th>Tutar</th><th>Silinme</th><th></th></tr></thead><tbody>${trs}</tbody></table>` : `<p class="field-hint">Silinmiş kayıt yok.</p>`}</div>
        <div class="modal-foot"><button class="btn" id="slKapat">Kapat</button></div>`;
      showModal(modal, { disableBackdropClose: true });
      $("#mClose").onclick = closeModal;
      $("#slKapat").onclick = closeModal;
      modal.querySelectorAll("[data-geri]").forEach((b) => {
        b.onclick = async () => {
          if (!confirm(`#${b.dataset.geri} numaralı kayıt geri alınsın mı?`)) return;
          b.disabled = true;
          try {
            await call("satGeriAl", { id: +b.dataset.geri });
            closeModal();
            await load();
            renderTable();
            toast2("Kayıt geri alındı.", "ok");
          } catch (e) { b.disabled = false; toast2(humanErr(e), "err"); }
        };
      });
    }

    // ---------- sayfa ----------
    function html() {
      const w = yazabilir();
      return `
        <div class="toolbar">
          <div class="search-wrap">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="satSearch" placeholder="Tüm sütunlarda ara (firma, personel, SAT/SAS emri, tutar, tarih, açıklama, PYP, geçmiş...)">
          </div>
          <div class="toolbar-count" id="satResultCount"></div>
          <div class="toolbar-actions">
            <button class="btn btn-ghost" id="satExport">⬇ Excel'e Aktar</button>
            <button class="btn btn-ghost" id="satToggleFilters">🔎 Gelişmiş Filtre</button>
            ${w ? `<button class="btn" id="satImport">İçe Aktar</button><button class="btn" id="satDup">Mükerrer SAT</button><button class="btn" id="satNameFix">İsimleri Düzelt</button><button class="btn" id="satSilinen">Silinenler</button><button class="btn" id="satManagePools">Havuzları Yönet</button><button class="btn btn-primary" id="satNew">+ Yeni Satın Alma</button>` : ""}
          </div>
        </div>
        <div class="filter-bar hidden" id="satFilterBar">
          <div class="filt-f"><label>Talep Tarihi (Başlangıç)</label><input type="date" id="satFiltTarihBas"></div>
          <div class="filt-f"><label>Talep Tarihi (Bitiş)</label><input type="date" id="satFiltTarihBit"></div>
          <div class="filt-f"><label>Bölge</label><select id="satFiltBolge"><option value="">Tümü</option></select></div>
          <div class="filt-f"><label>Sorumlu Personel</label><select id="satFiltPersonel"><option value="">Tümü</option></select></div>
          <div class="filt-f"><label>Onaycı</label><select id="satFiltOnayci"><option value="">Tümü</option></select></div>
          <div class="filt-f filt-check"><label><input type="checkbox" id="satFiltEksikEmri"> Sadece SAT Emri boş olanlar</label></div>
          <button class="btn btn-ghost btn-sm" id="satFiltClear">Filtreleri Temizle</button>
        </div>
        <div class="summary-bar hidden" id="satSummaryBar"></div>
        <div class="shell"><div class="panel">
          <div class="table-wrap"><table class="sat-table" id="satTable">
            <thead><tr>
              <th style="width:26px;"></th>
              <th class="th-sort" data-sort="sat_bolgesi">Bölge<span class="sort-arrow"></span></th>
              <th class="th-sort" data-sort="sat_talep_tarihi">Talep Tarihi<span class="sort-arrow"></span></th>
              <th class="th-sort" data-sort="sorumlu_personel">Sorumlu Personel<span class="sort-arrow"></span></th>
              <th class="th-sort" data-sort="sat_firma">Firma / Kurum / Kuruluş<span class="sort-arrow"></span></th>
              <th class="th-sort" data-sort="sat_tarihi">SAT Tarihi<span class="sort-arrow"></span></th>
              <th class="th-sort" data-sort="sat_tutari" style="text-align:right;">Tutar<span class="sort-arrow"></span></th>
              <th class="th-sort" data-sort="sat_emri">SAT Emri<span class="sort-arrow"></span></th>
              <th style="text-align:right;">İşlemler</th>
            </tr></thead><tbody id="satTableBody"></tbody></table></div>
          <div class="empty-state hidden" id="satEmptyState"><div class="big">📋</div><h3>Henüz satın alma kaydı yok</h3><p>${w ? "Yeni bir kayıt ekleyin." : "Kayıt eklemeyi yönetici yapar."}</p></div>
        </div></div>`;
    }
    function wire() {
      const on = (id, ev, fn) => { const e = gid(id); if (e) e.addEventListener(ev, fn); };
      on("satNew", "click", () => openRecordModal(null));
      on("satManagePools", "click", openPoolManager);
      on("satImport", "click", openImport);
      on("satDup", "click", openDupMerge);
      on("satNameFix", "click", openNameFix);
      on("satSilinen", "click", openSilinenler);
      on("satExport", "click", exportExcel);
      on("satSearch", "input", (e) => { searchTerm = e.target.value.trim(); renderTable(); });
      on("satToggleFilters", "click", () => gid("satFilterBar").classList.toggle("hidden"));
      on("satFiltTarihBas", "change", (e) => { filterState.tarihBas = e.target.value; renderTable(); });
      on("satFiltTarihBit", "change", (e) => { filterState.tarihBit = e.target.value; renderTable(); });
      on("satFiltBolge", "change", (e) => { filterState.bolge = e.target.value; renderTable(); });
      on("satFiltPersonel", "change", (e) => { filterState.personel = e.target.value; renderTable(); });
      on("satFiltOnayci", "change", (e) => { filterState.onayci = e.target.value; renderTable(); });
      on("satFiltEksikEmri", "change", (e) => { filterState.sadeceEksikEmri = e.target.checked; renderTable(); });
      on("satFiltClear", "click", () => {
        filterState = { tarihBas: "", tarihBit: "", bolge: "", personel: "", onayci: "", sadeceEksikEmri: false, kart: "" };
        gid("satFiltTarihBas").value = ""; gid("satFiltTarihBit").value = ""; gid("satFiltEksikEmri").checked = false;
        renderTable();
      });
      root.querySelectorAll("#satTable thead th[data-sort]").forEach((th) => th.addEventListener("click", () => {
        const col = th.dataset.sort;
        if (sortState.col === col) sortState.dir = sortState.dir === "asc" ? "desc" : "asc";
        else { sortState.col = col; sortState.dir = "asc"; }
        renderTable();
      }));
    }
    return {
      async mount(host) {
        root = document.createElement("div");
        root.className = "sat";
        root.innerHTML = html();
        host.replaceChildren(root);
        overlay = document.createElement("div");
        overlay.className = "sat sat-overlay";
        document.body.appendChild(overlay);
        active = true;
        document.addEventListener("keydown", onKey, true);
        wire();
        if (searchTerm) gid("satSearch").value = searchTerm;
        renderTable();
        try {
          await load();
          if (active) renderTable();
        } catch (e) {
          console.error(e);
          toast2("Satın almalar yüklenemedi: " + humanErr(e), "err");
        }
      },
      unmount() {
        active = false;
        document.removeEventListener("keydown", onKey, true);
        overlay?.remove();
        overlay = null;
        root = null;
      },
      // testler için
      _durum: () => ({ rows, pools })
    };
  }
