  // src/js/components/health.js
  var HC_DATE = /^\d{4}-\d{2}-\d{2}$/;
  var hcDateOk = (s) => {
    if (!HC_DATE.test(s)) return false;
    const [y, m, d] = s.split("-").map(Number), t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
  };
  var HC_MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var HC_CHECKS = [
    { id: "tc_gecersiz", sev: "red", l: "TC kimlik numarası doğrulamaya uymuyor", scope: "all" },
    { id: "tc_yok", sev: "amb", l: "TC kimlik numarası girilmemiş", scope: "aktif" },
    { id: "mukerrer", sev: "red", l: "Mükerrer olabilecek kayıtlar (aynı ad, e-posta veya GSM)", scope: "all" },
    { id: "ad_bicim", sev: "inf", l: "Ad soyad biçimi hatalı (rakam/simge, tamamı büyük veya küçük harf)", scope: "all" },
    { id: "mail_bicim", sev: "amb", l: "E-posta biçimi hatalı", scope: "all" },
    { id: "gsm_bicim", sev: "amb", l: "GSM numarası biçimi hatalı (5XX ile başlayan 10 hane olmalı)", scope: "all" },
    { id: "bolum_yok", sev: "amb", l: "Organizasyon biriminde yer almıyor (bölüm atanmamış)", scope: "aktif" },
    { id: "dogum_hata", sev: "red", l: "Doğum tarihi geçersiz veya mantıksız (gelecekte, 16 yaşından küçük, 80 yaşından büyük)", scope: "all" },
    { id: "ise_hata", sev: "red", l: "İşe başlama / bölüme başlama tarihi tutarsız", scope: "all" },
    { id: "ayrilis_hata", sev: "red", l: "Ayrılış tarihi işe başlamadan önce veya geçersiz", scope: "ayrilan" },
    { id: "neden_yok", sev: "inf", l: "Ayrılış nedeni girilmemiş", scope: "ayrilan" },
    { id: "msb_tutarsiz", sev: "amb", l: "MSB numarası var ama tarihi yok (veya tarihi var, numarası yok)", scope: "aktif" },
    { id: "kullanici_mukerrer", sev: "red", l: "Aynı kullanıcı adı birden fazla kişide", scope: "all" },
    { id: "foto_yok", sev: "inf", l: "Fotoğrafı yok", scope: "aktif" },
    { id: "vesikalik", sev: "amb", l: "Profil fotoğrafı yok ama belgelerinde vesikalık var (Genel analiz › Dikkat edilecekler'den atanır)", scope: "aktif" },
    { id: "belge_eksik", sev: "amb", l: "Zorunlu belgesi eksik (Ayarlar › Belge kontrol listesi)", scope: "aktif" }
  ];
  var hcLabel = (c) => c.id === "dogum_hata" ? `Doğum tarihi geçersiz veya mantıksız (gelecekte, ${RULES.yasMin} yaşından küçük, ${RULES.yasMax} yaşından büyük)` : c.l;
  var HealthCheck = class {
    constructor(ctx) {
      this.c = ctx;
    }
    // Kalıbı bozuk ama güvenle düzeltilebilen değerler: [{ id, sicil_no, adi_soyadi, k (alan), tur, eski, yeni }]
    fixPlan(adMode = "title") {
      const d = this.c.database, T = (v) => String(v ?? "").trim(), out = [];
      const DATES = [["dogum_tarihi", "Doğum tarihi"], ["ise_baslama_tarihi", "İşe başlama tarihi"], ["bolume_baslama_tarihi", "Bölüme başlama tarihi"], ["ayrilis_tarihi", "Ayrılış tarihi"]];
      const rows = d.all("SELECT id, sicil_no, adi_soyadi, tc_kimlik_no, gsm_no, e_mail, dogum_tarihi, ise_baslama_tarihi, bolume_baslama_tarihi, ayrilis_tarihi FROM personeller ORDER BY adi_soyadi");
      const tcUsed = new Set(rows.map((r) => T(r.tc_kimlik_no)).filter(Boolean));
      for (const r of rows) {
        const add = (k, tur, eski, yeni) => out.push({ id: r.id, sicil_no: r.sicil_no, adi_soyadi: r.adi_soyadi, k, tur, eski, yeni });
        const ad = String(r.adi_soyadi ?? "");
        if (T(ad) && NAME_RE.test(T(ad))) {
          const t = T(ad), up = t === t.toLocaleUpperCase("tr") && /\p{L}{2}/u.test(t), low = t === t.toLocaleLowerCase("tr");
          const w = t.split(/\s+/);
          const y = adMode === "soyad" ? w.map((x, i) => i === w.length - 1 && w.length > 1 ? x.toLocaleUpperCase("tr") : titleTr(x)).join(" ") : up || low ? titleTr(t) : t.replace(/\s+/g, " ");
          if (y !== ad) add("adi_soyadi", "ad", ad, y);
        }
        const gs = T(r.gsm_no);
        if (gs && phoneOk(gs) && fmtPhone(gs) !== r.gsm_no) add("gsm_no", "gsm", r.gsm_no, fmtPhone(gs));
        const ml = T(r.e_mail), my = ml.replace(/\s+/g, "").toLocaleLowerCase("en");
        if (ml && my !== r.e_mail && HC_MAIL.test(my)) add("e_mail", "mail", r.e_mail, my);
        const tc = T(r.tc_kimlik_no), ty = tc.replace(/\D/g, "");
        if (tc && ty.length === 11 && ty !== r.tc_kimlik_no && !tcUsed.has(ty)) {
          tcUsed.add(ty);
          add("tc_kimlik_no", "tc", r.tc_kimlik_no, ty);
        }
        for (const [k] of DATES) {
          const v = T(r[k]);
          if (!v || HC_DATE.test(v)) continue;
          const iso = toIso(v);
          if (iso && hcDateOk(iso)) add(k, "tarih", r[k], iso);
        }
      }
      return out;
    }
    // Tüm kayıtları tarar; her kontrol için { ...kontrol, items: [{ id, sicil_no, adi_soyadi, bolum, detay }] } döner
    scan() {
      const { database: d, repo, org } = this.c, today = todayIso();
      const has = (k) => !!FIELD_MAP[k];
      const W3 = repo._sayacWhere({ saglik: true });
      let rows = d.all(`SELECT id, sicil_no, adi_soyadi, bolum, org_id, tc_kimlik_no, gsm_no, e_mail, kullanici_adi, dogum_tarihi, ise_baslama_tarihi, bolume_baslama_tarihi, ayrilis_tarihi, ayrilis_nedeni, msb_no, msb_st, (foto IS NOT NULL) AS foto FROM personeller WHERE ${W3.s} ORDER BY sicil_no`, W3.p);
      const skipLeft = true;   // ayrılan personel veri sağlığına alınmaz (veri takibi gerekmez); ayrılana özgü kontroller gizlenir
      const T = (v) => String(v ?? "").trim();
      const out = Object.fromEntries(HC_CHECKS.map((c) => [c.id, []]));
      const orgIds = org && org.size > 0 ? new Set(d.all("SELECT id FROM organizasyon").map((r) => r.id)) : null;
      const byId = new Map(rows.map((r) => [r.id, r]));
      const add = (id, r, detay) => out[id].push({ id: r.id, sicil_no: r.sicil_no, adi_soyadi: r.adi_soyadi, bolum: r.bolum, detay: detay || "" });
      const bz = this.c.docs.requiredState();
      const vesik = new Set(this.c.repo.vesikalikAdaylari().map((x) => x.pid));
      const kullanici = /* @__PURE__ */ new Map();
      for (const r of rows) {
        const left = !!T(r.ayrilis_tarihi), aktif = !left;
        const tc = T(r.tc_kimlik_no);
        if (tc && !tcChecksumOk(tc)) add("tc_gecersiz", r, tc.length !== 11 ? `${tc.length} haneli` : "sağlama basamakları uyuşmuyor");
        if (!tc && aktif) add("tc_yok", r);
        const ad = T(r.adi_soyadi);
        if (ad) {
          const bad = !NAME_RE.test(ad), up = ad === ad.toLocaleUpperCase("tr") && /\p{L}{2}/u.test(ad), low = ad === ad.toLocaleLowerCase("tr");
          if (bad) add("ad_bicim", r, "rakam veya simge içeriyor");
          else if (low && RULES.adKucuk) add("ad_bicim", r, "tamamı küçük harf");
          else if (up && RULES.adBuyuk) add("ad_bicim", r, "tamamı büyük harf");
        }
        const ml = T(r.e_mail);
        if (ml && !HC_MAIL.test(ml)) add("mail_bicim", r, ml);
        const gs = T(r.gsm_no);
        if (gs && !phoneOk(gs)) add("gsm_bicim", r, gs);
        if (aktif && orgIds && (r.org_id == null || !orgIds.has(r.org_id))) add("bolum_yok", r, T(r.bolum) ? `metin: ${T(r.bolum)}` : "bölüm boş");
        else if (aktif && !orgIds && !T(r.bolum)) add("bolum_yok", r, "bölüm boş");
        const dg = T(r.dogum_tarihi);
        if (dg) {
          if (!hcDateOk(dg)) add("dogum_hata", r, `geçersiz tarih: ${dg}`);
          else {
            const age = (Date.parse(today) - Date.parse(dg)) / 315576e5;
            if (dg > today) add("dogum_hata", r, `gelecekte: ${fmtDate(dg)}`);
            else if (age < RULES.yasMin) add("dogum_hata", r, `${Math.floor(age)} yaşında`);
            else if (age > RULES.yasMax) add("dogum_hata", r, `${Math.floor(age)} yaşında`);
          }
        }
        const ib = T(r.ise_baslama_tarihi), bb = T(r.bolume_baslama_tarihi), ay = T(r.ayrilis_tarihi);
        const iseNot = [];
        if (ib && !hcDateOk(ib)) iseNot.push(`işe başlama geçersiz: ${ib}`);
        else if (ib) {
          if (ib > today) iseNot.push(`işe başlama gelecekte: ${fmtDate(ib)}`);
          if (dg && hcDateOk(dg) && (Date.parse(ib) - Date.parse(dg)) / 315576e5 < RULES.iseYasMin) iseNot.push(`işe başlarken ${RULES.iseYasMin} yaşından küçük`);
        }
        if (bb && !hcDateOk(bb)) iseNot.push(`bölüme başlama geçersiz: ${bb}`);
        else if (bb && ib && hcDateOk(ib) && bb < ib) iseNot.push("bölüme başlama işe başlamadan önce");
        if (iseNot.length) add("ise_hata", r, iseNot.join("; "));
        if (left) {
          if (!hcDateOk(ay)) add("ayrilis_hata", r, `geçersiz tarih: ${ay}`);
          else if (ib && hcDateOk(ib) && ay < ib) add("ayrilis_hata", r, `ayrılış (${fmtDate(ay)}) işe başlamadan (${fmtDate(ib)}) önce`);
          if (has("ayrilis_nedeni") && !T(r.ayrilis_nedeni)) add("neden_yok", r);
        }
        if (aktif && has("msb_no") && has("msb_st") && this.c.sgroups.applies("msb_no", r) && this.c.sgroups.applies("msb_st", r)) {
          const n = T(r.msb_no), s = T(r.msb_st);
          if (n && !s) add("msb_tutarsiz", r, "numara var, tarih yok");
          else if (!n && s) add("msb_tutarsiz", r, "tarih var, numara yok");
        }
        const ku = T(r.kullanici_adi).toLowerCase();
        if (ku) (kullanici.get(ku) || kullanici.set(ku, []).get(ku)).push(r);
        if (aktif && !r.foto) add("foto_yok", r);
        if (aktif && vesik.has(r.id)) add("vesikalik", r, "vesikalık belgesi var, profil fotoğrafı yok");
        if (aktif && bz.req.length) {
          const h = bz.have.get(r.id), eks = bz.req.filter((x) => !h || !h.has(x));
          if (eks.length) add("belge_eksik", r, "eksik: " + eks.join(", "));
        }
      }
      for (const [k, list] of kullanici) if (list.length > 1) for (const r of list) add("kullanici_mukerrer", r, `"${k}" ${list.length} kişide`);
      for (const g of repo.duplicateGroups()) {
        if (g.ids.filter((i) => byId.has(i)).length < 2) continue;
        const names = g.ids.map((i) => byId.get(i)?.sicil_no).filter(Boolean).join(", ");
        for (const i of g.ids) if (byId.get(i)) {
          add("mukerrer", byId.get(i), `${g.reasons.join(" + ")} (sicil: ${names})`);
          out.mukerrer[out.mukerrer.length - 1].key = g.key;
        }
      }
      const off = new Set(RULES.kapali);
      const ig = repo.healthIgnored();
      const checks = HC_CHECKS.map((c) => {
        const all = off.has(c.id) ? [] : out[c.id];
        return { ...c, l: hcLabel(c), off: off.has(c.id), hid: skipLeft && c.scope === "ayrilan", items: all.filter((it) => !ig.has(c.id + ":" + it.id)), ignored: all.filter((it) => ig.has(c.id + ":" + it.id)) };
      });
      const bad = /* @__PURE__ */ new Set();
      for (const c of checks) if (c.sev !== "inf") for (const it of c.items) bad.add(it.id);
      return { checks, skipLeft, total: rows.length, sorunlu: bad.size, temiz: rows.length - bad.size, at: nowStamp() };
    }
    exportXlsx(res) {
      const XL = globalThis.XLSX;
      if (!XL) throw new Error("Excel kütüphanesi yüklenemedi");
      const wb = XL.utils.book_new();
      const sum = [
        ["Veri sağlığı raporu"],
        ["Oluşturulma", res.at],
        ["Toplam kayıt", res.total],
        ["Sorunsuz kayıt (önemli kontrollerde)", res.temiz],
        [],
        ["Kontrol", "Önem", "Kayıt sayısı"],
        ...res.checks.map((c) => [c.l, { red: "Yüksek", amb: "Orta", inf: "Bilgi" }[c.sev], c.items.length])
      ];
      const ws0 = XL.utils.aoa_to_sheet(sum);
      ws0["!cols"] = [{ wch: 80 }, { wch: 12 }, { wch: 14 }];
      ws0.A1.s = { font: { bold: true, sz: 14 } };
      XL.utils.book_append_sheet(wb, ws0, "Özet");
      const rows = [];
      for (const c of res.checks) for (const it of c.items) rows.push([c.l, { red: "Yüksek", amb: "Orta", inf: "Bilgi" }[c.sev], it.sicil_no, it.adi_soyadi, it.bolum || "", it.detay]);
      XL.utils.book_append_sheet(wb, sheet(XL, ["Kontrol", "Önem", "Sicil", "Personel", "Bölüm", "Ayrıntı"], rows, [60, 10, 12, 28, 30, 60]), "Sorunlar");
      const bytes = XL.write(wb, { type: "array", bookType: "xlsx" });
      return { blob: new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name: `veri_sagligi_${fileStamp()}.xlsx`, n: rows.length };
    }
  };
  // Kontrol başına satır içi düzeltilebilen alanlar; bolum_yok için organizasyon seçici açılır
  var HC_EDIT = { tc_gecersiz: ["tc_kimlik_no"], tc_yok: ["tc_kimlik_no"], ad_bicim: ["adi_soyadi"], mail_bicim: ["e_mail"], gsm_bicim: ["gsm_no"], bolum_yok: ["@org"], dogum_hata: ["dogum_tarihi"], ise_hata: ["ise_baslama_tarihi", "bolume_baslama_tarihi", "dogum_tarihi"], ayrilis_hata: ["ayrilis_tarihi", "ise_baslama_tarihi"], neden_yok: ["ayrilis_nedeni"], msb_tutarsiz: ["msb_no", "msb_st"], kullanici_mukerrer: ["kullanici_adi"] };
  var HealthDialog = class {
    constructor(ctx) {
      this.c = ctx;
      this.svc = new HealthCheck(ctx);
      ctx.bus.on("db:changed", () => {
        if (this.m?.el.isConnected) this.scan(true);
      });
    }
    open() {
      if (this.m?.el.isConnected) return;
      this.sel = null;
      this.m = openModal({ title: "Veri sağlığı", width: Math.round(window.innerWidth * 0.9), cls: "hc-modal", content: '<div class="hcroot"></div>', onRequestClose: () => this.m.close() });
      this.root = this.m.body.querySelector(".hcroot");
      this.m.foot.innerHTML = '<button class="btn" data-a="scan" type="button">Yeniden tara</button><button class="btn" data-a="xlsx" type="button">Excel\'e aktar</button><button class="btn btn-primary" data-a="fix" type="button">Kalıp hatalarını toplu düzelt…</button><button class="btn" data-a="liste" type="button" title="Şirket bölüm listesini Özlük kayıtlarıyla karşılaştır">Liste kontrolü…</button><div class="grow"></div><button class="btn" data-a="close" type="button">Kapat</button>';
      this.m.el.addEventListener("click", (e) => this.onClick(e));
      this.scan();
    }
    scan(keep) {
      try {
        this.res = this.svc.scan();
      } catch (e) {
        console.error(e);
        this.root.innerHTML = `<p class="errtxt">Tarama başarısız: ${esc(e.message)}</p>`;
        return;
      }
      if (!keep || !this.res.checks.some((c) => c.id === this.sel)) this.sel = (this.res.checks.find((c) => c.items.length && c.sev !== "inf") || this.res.checks.find((c) => c.items.length))?.id || null;
      this.draw();
    }
    draw() {
      const r = this.res, pct = r.total ? Math.round(r.temiz / r.total * 100) : 100;
      const dot = { red: "#c0392b", amb: "#d68910", inf: "#2e86c1" };
      const left = r.checks.map((c) => `<button type="button" class="hc-item${c.id === this.sel ? " on" : ""}${c.items.length ? "" : " ok"}" data-c="${c.id}"><span class="hc-dot" style="background:${c.items.length ? dot[c.sev] : "#27ae60"}"></span><span class="hc-l">${esc(c.l)}</span><b>${c.off ? "kapalı" : c.hid ? "hariç" : c.items.length ? c.items.length : "✓"}</b></button>`).join("");
      const cur = r.checks.find((c) => c.id === this.sel);
      const right = !cur ? `<div class="hc-empty"><b>Sorun bulunmadı.</b><br>Tüm kontroller temiz.</div>` : !cur.items.length && cur.id === "vesikalik" ? (() => { const t = this.c.repo.vesikalikTani(); return `<div class="hc-empty"><b>Bu kontrolde sorun yok.</b><br><span class="muted sm">Tanı: bellekte ${t.belgeToplam} belge; “vesikalık” geçen ${t.belge} (tür/mime: ${esc(t.mimeler || "yok")}); bunlardan fotoğrafı olmayan kişi: ${t.fotosuz}<br>Aktif fotoğrafsız: ${t.aktifFotosuz}; kapsamda: ${t.aktifFotosuzKapsam}; vesikalıklı: ${t.aktifFotosuzVesik}; vesikalıklı+kapsamda: ${t.aktifFotosuzVesikKapsam}<br>Örnek: ${esc(t.ornek || "yok")}<br>Kapsam: ${esc(t.w3)} | organizasyon satırı: ${t.organizasyonSatir} | örnek org var mı: ${t.ornekOrgVar}</span></div>`; })() : cur.items.length ? `<h4 class="hc-h">${esc(cur.l)} <span class="muted">(${cur.items.length})</span></h4>
        <div class="hc-tw"><table class="grid-t mini"><thead><tr><th>Sicil</th><th>Ad soyad</th><th>Bölüm</th><th>Ayrıntı</th><th>İşlem</th></tr></thead><tbody>${cur.items.slice(0, 500).map((it) => `<tr><td>${esc(it.sicil_no)}</td><td>${esc(it.adi_soyadi)}</td><td>${esc(it.bolum || "")}</td><td>${esc(it.detay)}</td><td class="hc-act">${this.rowBtns(cur, it)}</td></tr>`).join("")}</tbody></table></div>${cur.items.length > 500 ? `<p class="muted sm">İlk 500 kayıt gösteriliyor; tamamı için Excel'e aktarın.</p>` : ""}${this.ignBox(cur)}` : `<div class="hc-empty"><b>${esc(cur.l)}</b><br>Bu kontrolde sorun yok.</div>${this.ignBox(cur)}`;
      this.root.innerHTML = `<div class="hc-top"><div class="hc-score"><b>%${pct}</b><span>sorunsuz kayıt</span></div><div class="muted sm">${r.total} kayıt tarandı · ${r.sorunlu} kayıtta en az bir önemli sorun var · ${esc(r.at)}<br>Kırmızı: yüksek, turuncu: orta, mavi: bilgi (fotoğraf, ayrılış nedeni vb. puana dahil değildir).${r.skipLeft ? '<br><b>Ayrılan personel taranmadı</b> (Ayarlar › Organizasyon ve sayaç › “Ayrılan personeli sayma” işaretli).' : ''}</div></div>
        <div class="hc-grid"><div class="hc-list">${left}</div><div class="hc-detail">${right}</div></div>`;
    }
    rowBtns(cur, it) {
      const b = (a, t, extra = "", cls = "") => `<button class="btn sm ${cls}" type="button" data-hr="${a}" data-id="${it.id}" data-ck="${cur.id}"${extra}>${t}</button>`;
      let s = "";
      if (cur.id === "mukerrer") s += b("merge", "Birleştir…", ` data-key="${esc(it.key || "")}"`) + b("notdup", "Mükerrer değil", ` data-key="${esc(it.key || "")}"`);
      else {
        if (HC_EDIT[cur.id]) s += b("fix", "Düzelt");
        s += b("ign", "Yoksay");
      }
      return s + b("open", "Kartı aç");
    }
    // Yoksayılan kayıtlar: görüntüle ve geri al
    ignBox(cur) {
      if (!cur.ignored?.length) return "";
      if (!this.showIgn) return `<p class="muted sm mt-2">${cur.ignored.length} kayıt yoksayıldı. <button class="btn sm" type="button" data-hr="showign">Göster</button></p>`;
      return `<h4 class="hc-h mt-2">Yoksayılanlar <span class="muted">(${cur.ignored.length})</span> <button class="btn sm" type="button" data-hr="hideign">Gizle</button></h4><div class="hc-tw"><table class="grid-t mini"><tbody>${cur.ignored.map((it) => `<tr><td>${esc(it.sicil_no)}</td><td>${esc(it.adi_soyadi)}</td><td>${esc(it.detay)}</td><td><button class="btn sm" type="button" data-hr="unign" data-id="${it.id}" data-ck="${cur.id}">Yoksaymayı kaldır</button></td></tr>`).join("")}</tbody></table></div>`;
    }
    // Satır içi düzeltme penceresi: kontrolün ilgili alanları (veya organizasyon seçici)
    fixOne(ck, id) {
      const c = this.c, r = c.repo.get(id);
      if (!r) return toast("Kayıt bulunamadı", "err");
      if (!c.access.can("edit")) return toast("Düzenleme yetkiniz yok", "warn");
      const keys = (HC_EDIT[ck] || []).filter((k) => k === "@org" || FIELD_MAP[k]);
      let org = r.org_id ?? null;
      const body = document.createElement("div");
      body.innerHTML = `<p class="muted sm"><b>${esc(r.sicil_no)} ${esc(r.adi_soyadi)}</b> — değişiklik, kayıt geçmişine “Veri sağlığı” gerekçesiyle yazılır.</p>${keys.map((k) => k === "@org" ? '<label class="fld"><span>Organizasyon birimi</span><div data-org></div></label>' : `<label class="fld"><span>${esc(FIELD_MAP[k].l)}</span><input class="inp" data-k="${k}" value="${esc(r[k] ?? "")}" ${FIELD_MAP[k].t === "date" ? 'placeholder="GG.AA.YYYY"' : ""}></label>`).join("")}<p class="errtxt" data-err></p>`;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-go type="button">Kaydet</button>';
      const m = openModal({ title: "Veri sağlığı: düzelt", content: body, footer: foot, width: 520, cls: "fit" });
      const oh = body.querySelector("[data-org]");
      if (oh) new OrgPicker(c, oh, { value: org, allLabel: "— Seçiniz —", onChange: (v) => {
        org = v;
      } });
      foot.querySelector("[data-x]").addEventListener("click", () => m.close());
      foot.querySelector("[data-go]").addEventListener("click", () => {
        const d = {};
        for (const i of body.querySelectorAll("[data-k]")) if (String(i.value).trim() !== String(r[i.dataset.k] ?? "").trim()) d[i.dataset.k] = i.value.trim();
        const opt = { sebep: "Veri sağlığı" };
        if (oh) {
          if (org == null) return body.querySelector("[data-err]").textContent = "Bir birim seçin.";
          opt.org = org;
        }
        if (!Object.keys(d).length && !oh) return m.close();
        const er = c.repo.validate({ ...r, ...d }, id).errors;
        if (er.length) return body.querySelector("[data-err]").textContent = er.map((x) => x.msg).join("; ");
        try {
          c.repo.update(id, d, opt);
          c.bus.emit("db:changed", { lazy: false });
          m.close();
          toast("Kayıt düzeltildi");
        } catch (err) {
          body.querySelector("[data-err]").textContent = err.message;
        }
      });
    }
    // Kalıp hatalarını (büyük/küçük harf, telefon, e-posta, TC, tarih biçimi) önizleyip onayla düzeltir
    openFix() {
      const c = this.c;
      if (!c.access.can("bulk") || !c.access.can("edit")) return toast("Toplu düzeltme için yetkiniz yok", "warn");
      this.adMode = localStorage.getItem("ozluk_ad_modu") === "soyad" ? "soyad" : "title";
      let plan = [];
      const TUR = { ad: "Ad soyad biçimi", gsm: "GSM biçimi (+90 (5XX) XXX XX XX)", mail: "E-posta (boşluk sil, küçük harf)", tc: "TC kimlik (boşluk / nokta temizle)", tarih: "Tarih biçimi (GG.AA.YYYY → kayıt biçimi)" };
      const body = document.createElement("div");
      const draw = () => {
        plan = this.svc.fixPlan(this.adMode);
        const cnt = (t) => plan.filter((x) => x.tur === t).length;
        body.innerHTML = `<p class="muted sm">Yalnızca <b>güvenle düzeltilebilen</b> biçim hataları listelenir; anlamı değişecek değerlere (geçersiz TC, rakam içeren ad vb.) dokunulmaz. Önce işaretlediklerinizi kontrol edin; uygulamadan önce otomatik yedek alınır, her değişiklik geçmişe yazılır.</p>
      <div class="flex gap-2 flex-wrap mt-2 items-center"><b>Ad soyad yazımı:</b><label class="opt"><input type="radio" name="adm" value="title" ${this.adMode === "title" ? "checked" : ""}> Murat Ünal</label><label class="opt"><input type="radio" name="adm" value="soyad" ${this.adMode === "soyad" ? "checked" : ""}> Murat ÜNAL (soyadı büyük harf)</label></div>
      <div class="flex gap-2 flex-wrap mt-2">${Object.keys(TUR).filter(cnt).map((t) => `<label class="opt"><input type="checkbox" data-t="${t}" checked> ${esc(TUR[t])} <b>(${cnt(t)})</b></label>`).join("")}</div>
      ${plan.length ? `<div class="hc-tw mt-2" style="max-height:55vh;overflow:auto"><table class="grid-t mini"><thead><tr><th></th><th>Sicil</th><th>Ad soyad</th><th>Alan</th><th>Eski</th><th>Yeni</th></tr></thead><tbody>${plan.map((x, i) => `<tr data-t="${x.tur}"><td><input type="checkbox" data-i="${i}" checked></td><td>${esc(x.sicil_no)}</td><td>${esc(x.adi_soyadi)}</td><td>${esc(FIELD_MAP[x.k]?.l || x.k)}</td><td>${esc(x.eski)}</td><td><b>${esc(x.yeni)}</b></td></tr>`).join("")}</tbody></table></div>` : '<p class="mt-2"><b>Düzeltilecek kalıp hatası yok.</b></p>'}`;
      };
      draw();
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full items-center";
      foot.innerHTML = '<span class="muted sm grow" data-n></span><button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-go type="button">Seçilenleri düzelt</button>';
      const m = openModal({ title: "Veri sağlığı: kalıp düzeltme", content: body, footer: foot, width: 1100, cls: "fit" });
      const sel = () => [...body.querySelectorAll("[data-i]:checked")].map((x) => plan[+x.dataset.i]);
      const sync = () => {
        const n = sel().length;
        foot.querySelector("[data-n]").textContent = `${n} / ${plan.length} değişiklik seçili`;
        foot.querySelector("[data-go]").disabled = !n;
      };
      body.addEventListener("change", (e) => {
        if (e.target.name === "adm") {
          this.adMode = e.target.value;
          try {
            localStorage.setItem("ozluk_ad_modu", this.adMode);
          } catch {
          }
          draw();
          return sync();
        }
        const t = e.target.dataset.t;
        if (t && e.target.tagName === "INPUT") body.querySelectorAll(`tr[data-t="${t}"] [data-i]`).forEach((x) => {
          x.checked = e.target.checked;
        });
        sync();
      });
      sync();
      foot.querySelector("[data-x]").addEventListener("click", () => m.close());
      foot.querySelector("[data-go]").addEventListener("click", async (e) => {
        const list = sel();
        if (!list.length) return;
        e.target.disabled = true;
        try {
          await c.backup?.guard("Kalıp düzeltme öncesi");
          const by = new Map();
          for (const x of list) {
            if (!by.has(x.id)) by.set(x.id, {});
            by.get(x.id)[x.k] = x.yeni;
          }
          const res = c.repo.patchMany([...by].map(([id, d]) => ({ id, d })), "Veri sağlığı");
          c.bus.emit("db:changed", { lazy: false });
          m.close();
          toast(`${res.touched} kayıt düzeltildi (${list.length} değişiklik)`);
        } catch (err) {
          e.target.disabled = false;
          toast("Düzeltme yapılamadı: " + err.message, "err");
        }
      });
    }
    onClick(e) {
      const c = e.target.closest("[data-c]"), o = e.target.closest("[data-hcopen]"), a = e.target.closest("[data-a]")?.dataset.a, hr = e.target.closest("[data-hr]");
      if (hr) {
        const { hr: act, id, ck, key } = hr.dataset;
        try {
          if (act === "open") this.c.bus.emit("personel:open", { id: +id });
          else if (act === "fix") this.fixOne(ck, +id);
          else if (act === "merge") this.c.bus.emit("ui:dup", { key });
          else if (act === "notdup") {
            this.c.repo.dupIgnore(key);
            this.c.bus.emit("db:changed", {});
            toast("Mükerrer değil olarak işaretlendi");
          } else if (act === "ign" || act === "unign") {
            this.c.repo.healthIgnore([ck + ":" + id], act === "ign");
            this.scan(true);
            toast(act === "ign" ? "Yoksayıldı" : "Yeniden açıldı");
          } else if (act === "showign" || act === "hideign") {
            this.showIgn = act === "showign";
            this.draw();
          }
        } catch (err) {
          toast(err.message, "err");
        }
        return;
      }
      if (c) {
        this.sel = c.dataset.c;
        this.draw();
      } else if (o) this.c.bus.emit("personel:open", { id: +o.dataset.hcopen });
      else if (a === "close") this.m.close();
      else if (a === "fix") this.openFix();
      else if (a === "liste") this.c.access.can("edit") ? this.c.listCheck.open() : toast("Bu işlem için yetkiniz yok", "warn");
      else if (a === "scan") {
        this.scan(true);
        toast("Yeniden tarandı");
      } else if (a === "xlsx") {
        try {
          const x = this.svc.exportXlsx(this.res);
          download(x.blob, x.name);
          this.c.audit.log("Dışa aktarma", `Veri sağlığı raporu (${x.n} sorun satırı)`);
          toast("Rapor indirildi: " + x.name);
        } catch (err) {
          toast("Rapor oluşturulamadı: " + err.message, "err");
        }
      }
    }
  };

