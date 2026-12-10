  // src/js/components/vcardDialog.js
  // Telefon rehberi (.vcf / Outlook CSV / Google CSV): sunucudaki kayıtlardan eşleşen alanlar otomatik gelir,
  // sunucuda karşılığı olmayan alanlar (iş/ev telefonu, adres, web, grup, not…) elle doldurulur. Elle girilenler yalnızca bu oturumda tutulur.
  var VC_SUNUCU = [["name", "Ad soyad"], ["cell", "Mobil (GSM)"], ["ext", "Dahili"], ["mail", "E-posta (internet)"], ["addr", "Adres"], ["org", "Müdürlük / birim"], ["title", "Unvan"], ["bday", "Doğum tarihi"]];
  var VC_ELLE = [["work", "İş telefonu (sabit)"], ["fax", "Fax"], ["home", "Ev telefonu"], ["city", "Şehir"], ["zip", "Posta kodu"], ["url", "Web"], ["cat", "Grup"], ["nick", "Takma ad"], ["note", "Not"]];
  var VcardDialog = class {
    constructor(ctx) {
      this.c = ctx;
      // Varsayılan sabitler: tüm kişilere uygulanır, üst satırdan değiştirilebilir
      this.oturum = { sabit: { work: "+90 312 592 10 00", city: "Ankara" }, kisi: {}, onek: "", bolum: null };
      this.fotoOnbellek = /* @__PURE__ */ new Map();
    }
    base(rec) {
      const { org } = this.c;
      // Birim: yalnız son iki düzey (müdürlük > birim)
      const yol = rec.org_id != null && org.get(rec.org_id) ? org.pathNames(rec.org_id).slice(-2).join(" > ") : vcT(rec.bolum);
      const d = vcT(rec.dogum_tarihi), b8 = /^\d{4}-\d{2}-\d{2}/.test(d) && d > "1000-01-01" && d < "9998-01-01" ? d.slice(0, 10).replace(/-/g, "") : "";
      return { id: rec.id, name: vcT(rec.adi_soyadi), disp: vcT(rec.adi_soyadi), cell: vcT(rec.gsm_no), ext: vcT(rec.dahili), mail: vcT(rec.e_mail), mail2: "", addr: vcT(rec.ev_adresi), org: yol, title: vcT(rec.unvan), bday: b8 };
    }
    // Bölüm ön ekleri (Dilim 37): anahtar = müdürlük/birim; ortak ayar "rehber_bolum_onek" (JSON {bölüm: ön ek}) olarak saklanır
    bolumAnahtar(r, duzey) {
      const t = vcT(r.org);
      return duzey === "mud" ? t.split(/\s*>\s*/)[0] : t;
    }
    bolumYukle() {
      if (this.oturum.bolum) return;
      try {
        const x = JSON.parse(this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar='rehber_bolum_onek'")?.deger || "{}");
        this.oturum.bolum = x && typeof x === "object" && !Array.isArray(x) ? x : {};
      } catch { this.oturum.bolum = {}; }
    }
    bolumKaydet() {
      const m = {};
      for (const [k, v] of Object.entries(this.oturum.bolum || {})) if (vcT(v)) m[k] = vcT(v);
      try { this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('rehber_bolum_onek',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(m)]); } catch (e) { console.error(e); }
    }
    // Kişiye uygulanacak ön ek: bölüm ön eki varsa o, yoksa "Ada başa ekle" ortak ön eki
    onekOf(r, opt) {
      return vcT((this.oturum.bolum || {})[this.bolumAnahtar(r, opt.duzey)]) || vcT(opt.onek);
    }
    bolumOzet(m) {
      const o = this.opts(m), ks = new Set(this.rows.map((r) => this.bolumAnahtar(r, o.duzey)));
      const dolu = [...ks].filter((k) => vcT(this.oturum.bolum[k])).length;
      return `${dolu} / ${ks.size} bölüme tanımlı (boş bırakılan bölümde yukarıdaki "Ada başa ekle" ön eki kullanılır)`;
    }
    bolumPanel(m) {
      const o = this.opts(m), say = new Map();
      this.rows.forEach((r) => { const k = this.bolumAnahtar(r, o.duzey); say.set(k, (say.get(k) || 0) + 1); });
      const list = [...say.entries()].sort((a, b) => a[0].localeCompare(b[0], "tr"));
      const dolu = list.filter(([k]) => vcT(this.oturum.bolum[k])).length;
      m.el.querySelector("#vcBolum").innerHTML = `<details class="sm" ${dolu || this.bolumAcik ? "open" : ""}><summary><b>Bölüm ön ekleri:</b> <span>${this.bolumOzet(m)}</span></summary>
        <div class="flex gap-2 mt-1"><label class="opt">Bölüm düzeyi <select id="vcDuzey" class="sel"><option value="tam" ${o.duzey === "tam" ? "selected" : ""}>Müdürlük &gt; birim (tam)</option><option value="mud" ${o.duzey === "mud" ? "selected" : ""}>Yalnız müdürlük</option></select></label></div>
        <div style="overflow:auto;max-height:26vh"><table class="grid-t"><thead><tr><th>Bölüm</th><th>Kişi</th><th>Ön ek</th></tr></thead><tbody>${list.map(([k, n]) => `<tr><td>${k ? esc(k) : "<i>(birim yok)</i>"}</td><td>${n}</td><td><input class="inp" style="min-width:180px" data-bolum="${esc(k)}" placeholder="örn. ASEL KYD" value="${esc(this.oturum.bolum[k] || "")}"></td></tr>`).join("")}</tbody></table></div></details>`;
    }
    // Elle girilen (kişiye özel > tüm kişilere sabit) değerler üzerine biniş
    eff(r, opt) {
      const o = { ...r }, ki = this.oturum.kisi[r.id] || {};
      for (const [k] of VC_ELLE) o[k] = vcT(ki[k]) || vcT(this.oturum.sabit[k]);
      if (!opt.bday) o.bday = "";
      // İsim ön eki ("Başa ekle"): tüm çıktılarda ad ve görünen ad önüne eklenir (örn. "Asel KYD Murat ÜNAL")
      const on = this.onekOf(r, opt);
      if (on) {
        o.name = on + " " + o.name;
        o.disp = on + " " + o.disp;
      }
      return o;
    }
    opts(m) {
      const q = (id) => m.el.querySelector(id);
      return { tel: q("#vcTel").checked, orgBilesen: q("#vcOrgB").checked, dahiliMod: q("#vcDahili").value, foto: q("#vcFoto").checked, bday: q("#vcBday").checked && !q("#vcBday").disabled, surum: q("#vcSurum").value, google: q("#vcGoogle").checked, onek: q("#vcOnek").value, duzey: q("#vcDuzey") ? q("#vcDuzey").value : (this.oturum.duzey || "tam"), tarih: q("#vcTarih").value };
    }
    // Kısa denetim: boş ad, telefonsuz kişi, geçersiz telefon/e-posta, aynı telefonu paylaşanlar
    denetim(rows, o) {
      const sor = { "Adı boş": [], "Hiç telefonu yok": [], "Geçersiz telefon": [], "Geçersiz e-posta": [], "Aynı mobil numarayı paylaşıyor": [] }, gor = /* @__PURE__ */ new Map();
      rows.forEach((r) => {
        const ad = r.name || "(adsız)";
        if (!r.name) sor["Adı boş"].push(ad);
        if (!VC_TEL.some((k) => vcT(r[k])) && !vcT(r.ext)) sor["Hiç telefonu yok"].push(ad);
        if (VC_TEL.some((k) => vcT(r[k]) && !vcTelNorm(r[k]).ok)) sor["Geçersiz telefon"].push(ad);
        if ([r.mail].some((x) => vcT(x) && !vcMailOk(x))) sor["Geçersiz e-posta"].push(ad);
        const t = vcTelDeger(r, "cell", o);
        if (t) gor.set(t, [...gor.get(t) || [], ad]);
      });
      for (const [, l] of gor) if (l.length > 1) sor["Aynı mobil numarayı paylaşıyor"].push(l.join(" / "));
      return sor;
    }
    open(recs) {
      const c = this.c, canBday = c.access.can("reveal");
      c.access.require("admin");
      this.rows = recs.map((r) => this.base(r));
      this.bolumYukle();
      this.pg = 0;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 w-full";
      foot.innerHTML = '<span class="muted sm grow" id="vcDurum"></span><button class="btn" data-a="x" type="button">Kapat</button><button class="btn" data-a="google" type="button">Google CSV</button><button class="btn" data-a="outlook" type="button">Outlook CSV</button><button class="btn btn-primary" data-a="vcf" type="button">.vcf indir</button>';
      const body = `<p class="muted sm">Sunucudan gelen alanlar: ${VC_SUNUCU.map(([, l]) => esc(l)).join(", ")} (adres, kayıttaki ev adresidir). İş telefonu (+90 312 592 10 00, dahiliyle birleştirilir) ve şehir (Ankara) hazır gelir. Diğer alanları aşağıdaki kutulara siz yazarsınız: üst satıra yazdığınız değer <b>tüm kişilere</b>, satırdaki kutuya yazdığınız değer <b>yalnız o kişiye</b> uygulanır. Elle girilenler sunucuya yazılmaz, yalnızca bu oturumda hatırlanır.</p>
      <div class="expgrid ft-form">
        <fieldset><legend class="fl">Biçim</legend>
          <label class="opt">vCard sürümü <select id="vcSurum" class="sel"><option value="3.0">3.0 (önerilen)</option><option value="2.1">2.1 (eski telefonlar)</option><option value="4.0">4.0</option></select></label>
          <label class="opt">Dahili <select id="vcDahili" class="sel"><option value="ekle">ana numara,dahili (birleşik)</option><option value="ayri">ayrı iş numarası</option></select></label>
          <label class="opt" title="Rehberdeki her adın önüne yazılır; boş bırakılırsa eklenmez">Ada başa ekle <input id="vcOnek" class="inp" style="width:150px" placeholder="örn. Asel KYD" value="${esc(this.oturum.onek)}"></label>
          <label class="opt">CSV tarih <select id="vcTarih" class="sel"><option value="gg.aa.yyyy">gg.aa.yyyy</option><option value="yyyy-aa-gg">yyyy-aa-gg</option><option value="aa/gg/yyyy">aa/gg/yyyy</option></select></label></fieldset>
        <fieldset><legend class="fl">Seçenekler</legend>
          <label class="opt" title="Dahili ana numaraya virgülle eklenmez, ayrı iş telefonu olarak yazılır (Google .vcf içe aktarma için)"><input type="checkbox" id="vcGoogle" checked> Google Kişiler uyumlu (dahili ayrı satır)</label>
          <label class="opt"><input type="checkbox" id="vcTel" checked> Telefonları +90 biçimine düzelt</label>
          <label class="opt"><input type="checkbox" id="vcOrgB" checked> Birim yolunu kurum;müdürlük;birim olarak yaz</label>
          <label class="opt"><input type="checkbox" id="vcFoto"> Fotoğrafları ekle (200×200)</label>
          <label class="opt" title="${canBday ? "" : "Hassas alan görme yetkiniz yok"}"><input type="checkbox" id="vcBday" ${canBday ? "" : "disabled"}> Doğum tarihini ekle</label></fieldset></div>
      <div id="vcBolum" class="mt-2"></div>
      <div id="vcDenetim" class="mt-2"></div>
      <div id="vcTablo" class="mt-2"></div>`;
      const m = openModal({ title: "Telefon rehberi hazırla", width: 1040, content: body, footer: foot });
      this.m = m;
      const ciz = () => this.tablo(m);
      this.bolumPanel(m);
      const den = () => {
        const o = this.opts(m), sor = this.denetim(this.rows.map((r) => this.eff(r, o)), o), top = Object.entries(sor).filter(([, l]) => l.length);
        m.el.querySelector("#vcDenetim").innerHTML = top.length ? `<details class="sm"><summary><b>Denetim:</b> ${top.map(([a, l]) => `${esc(a)}: ${l.length}`).join(" · ")}</summary>${top.map(([a, l]) => `<div class="mt-1"><b>${esc(a)}</b>: ${esc(l.slice(0, 12).join(", "))}${l.length > 12 ? ` … (+${l.length - 12})` : ""}</div>`).join("")}</details>` : '<span class="sm" style="color:var(--ok,#1a7f4b)">✔ Denetimde sorun yok</span>';
      };
      this.den = den;
      m.el.addEventListener("input", (e) => {
        const t = e.target;
        if (t.id === "vcOnek") this.oturum.onek = t.value;
        else if (t.dataset.bolum !== undefined) { this.oturum.bolum[t.dataset.bolum] = t.value; }
        else if (t.dataset.sabit) this.oturum.sabit[t.dataset.sabit] = t.value;
        else if (t.dataset.k) (this.oturum.kisi[t.dataset.id] = this.oturum.kisi[t.dataset.id] || {})[t.dataset.k] = t.value;
      });
      m.el.addEventListener("change", (e) => {
        if (e.target.id === "vcDuzey") { this.oturum.duzey = e.target.value; this.bolumPanel(m); ciz(); den(); return; }
        if (e.target.dataset.bolum !== undefined) { this.bolumKaydet(); const sm = m.el.querySelector("#vcBolum summary b + span"); if (sm) sm.textContent = this.bolumOzet(m); ciz(); den(); return; }
        if (e.target.dataset.sabit || e.target.dataset.k) ciz();
        den();
      });
      m.el.addEventListener("click", (e) => {
        const pg = e.target.closest("[data-pg]")?.dataset.pg;
        if (pg) {
          this.pg = Math.max(0, Math.min(Math.ceil(this.rows.length / 15) - 1, this.pg + +pg));
          return ciz();
        }
      });
      foot.addEventListener("click", (e) => {
        const a = e.target.closest("[data-a]")?.dataset.a;
        if (a === "x") m.close();
        else if (a) this.indir(m, a);
      });
      ciz();
      den();
    }
    tablo(m) {
      const bas = this.pg * 15, goster = this.rows.slice(bas, bas + 15), top = Math.ceil(this.rows.length / 15) || 1;
      const th = [...VC_SUNUCU.map(([, l]) => `<th>${esc(l)}</th>`), ...VC_ELLE.map(([, l]) => `<th>${esc(l)}</th>`), "<th>Rehberdeki ad</th>"].join("");
      const op = this.opts(m), ust = VC_SUNUCU.map(() => "<td></td>").join("") + "" + VC_ELLE.map(([k, l]) => `<td><input class="inp" style="min-width:110px" data-sabit="${k}" placeholder="Tümüne: ${esc(l)}" value="${esc(this.oturum.sabit[k] || "")}"></td>`).join("") + "<td></td>";
      const sat = goster.map((r) => {
        const ki = this.oturum.kisi[r.id] || {};
        return `<tr>${VC_SUNUCU.map(([k]) => `<td>${esc(k === "bday" ? vcTarih(r.bday, "gg.aa.yyyy") : r[k])}</td>`).join("")}${VC_ELLE.map(([k]) => `<td><input class="inp" style="min-width:110px" data-id="${esc(r.id)}" data-k="${k}" placeholder="${esc(this.oturum.sabit[k] || "")}" value="${esc(ki[k] || "")}"></td>`).join("")}<td class="muted">${esc(this.eff(r, op).disp)}</td></tr>`;
      }).join("");
      m.el.querySelector("#vcTablo").innerHTML = `<div style="overflow:auto;max-height:46vh"><table class="grid-t"><thead><tr>${th}</tr><tr class="vc-sabit">${ust}</tr></thead><tbody>${sat}</tbody></table></div>
      <div class="flex gap-2 mt-1 sm"><span class="muted">${this.rows.length} kişi</span><div class="grow"></div><button class="btn btn-sm" data-pg="-1" type="button" ${this.pg ? "" : "disabled"}>‹</button><span>${this.pg + 1} / ${top}</span><button class="btn btn-sm" data-pg="1" type="button" ${this.pg + 1 < top ? "" : "disabled"}>›</button></div>`;
    }
    async indir(m, tur) {
      const c = this.c, d = m.el.querySelector("#vcDurum");
      try {
        c.access.require("admin");
        const o = this.opts(m);
        const rows = this.rows.map((r) => this.eff(r, o));
        if (o.foto) {
          let n = 0;
          for (const r of rows) {
            if (!this.fotoOnbellek.has(r.id)) {
              const b = c.repo.getPhoto(r.id);
              this.fotoOnbellek.set(r.id, b ? await vcJpeg200(new Blob([b])).catch(() => null) : null);
              if (++n % 15 === 0) d.textContent = `Fotoğraflar işleniyor… ${n}`;
            }
            r._img = this.fotoOnbellek.get(r.id);
          }
          d.textContent = "";
        }
        let blob, ad, n, ek = "";
        if (tur === "vcf") {
          const s = vcUret(rows, o.surum, o), t = vcDogrula(rows, s.metin, o);
          blob = new Blob([s.metin], { type: "text/vcard;charset=utf-8" });
          ad = `rehber_${fileStamp()}.vcf`;
          n = s.kart;
          ek = t.sorun.length ? ` — kendini sınama: ${t.sorun.length} sorun (${t.sorun.slice(0, 2).join("; ")})` : " — kendini sınama temiz";
          if (t.sorun.length) toast(`Kendini sınamada ${t.sorun.length} sorun: ${t.sorun[0]}`, "warn");
        } else {
          const s = tur === "outlook" ? vcOutlookCsv(rows, o, o.tarih) : vcGoogleCsv(rows, o);
          blob = new Blob([s.metin], { type: "text/csv;charset=utf-8" });
          ad = `rehber_${tur}_${fileStamp()}.csv`;
          n = s.n;
        }
        if (!n) return toast("Rehbere yazılacak kişi yok", "warn");
        download(blob, ad);
        c.audit.log("Dışa aktarma", `Telefon rehberi (${tur === "vcf" ? "vCard " + o.surum : tur === "outlook" ? "Outlook CSV" : "Google CSV"}): ${n} kişi${o.foto ? ", fotoğraflı" : ""}${o.bday ? ", doğum tarihli" : ""}`);
        d.textContent = `${n} kişi indirildi${ek}`;
        toast(`${n} kişilik rehber indirildi`);
      } catch (e) {
        console.error(e);
        toast("Rehber hazırlanamadı: " + (e.message || e), "err");
      }
    }
  };
