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
      return { id: rec.id, name: vcT(rec.adi_soyadi), disp: vcT(rec.adi_soyadi), cell: vcT(rec.gsm_no), ext: vcT(rec.dahili), mail: vcT(rec.e_mail), mail2: "", org_id: rec.org_id, ayrildi: !!vcT(rec.ayrilis_tarihi), addr: vcT(rec.ev_adresi), org: yol, title: vcT(rec.unvan), bday: b8 };
    }
    // Bölüm ağacı (Dilim 37/38): ön ek düğümde tanımlanır, alt dallar devralır (en yakın dolu üst düğüm geçerli); soldaki tik kalkarsa o birimin kişileri rehbere girmez.
    // Ortak ayar "rehber_bolum_onek" = JSON {onek: {düğümId|"none": ön ek}, haric: [düğümId|"none"]}
    bolumYukle() {
      if (this.oturum.bolum) return;
      let x = {};
      try { x = JSON.parse(this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar='rehber_bolum_onek'")?.deger || "{}") || {}; } catch { x = {}; }
      const on = x.onek && typeof x.onek === "object" && !Array.isArray(x.onek) ? x.onek : {};
      this.oturum.bolum = { onek: { ...on }, haric: new Set((Array.isArray(x.haric) ? x.haric : []).map(String)) };
      this.c.org.load();
      this.bExp = new Set();
      this.c.org.roots.forEach((r) => this.bExp.add(r.id));
    }
    bolumKaydet() {
      const b = this.oturum.bolum, on = {};
      for (const [k, v] of Object.entries(b.onek)) if (vcT(v)) on[k] = vcT(v);
      try { this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('rehber_bolum_onek',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify({ onek: on, haric: [...b.haric] })]); } catch (e) { console.error(e); }
    }
    bolumKey(r) {
      return r.org_id != null && this.c.org.get(r.org_id) ? String(r.org_id) : "none";
    }
    // Düğümün geçerli ön eki: kendisi ya da en yakın dolu üst düğüm
    onekDevral(key) {
      const org = this.c.org, on = this.oturum.bolum.onek;
      if (key === "none") return vcT(on.none);
      let n = org.get(+key), g = 0;
      while (n && g++ < 50) {
        if (vcT(on[n.id])) return vcT(on[n.id]);
        n = org.get(n.ust_id);
      }
      return "";
    }
    // Kişiye uygulanacak ön ek: bölüm ağacından (devralınan dahil), yoksa "Ada başa ekle" ortak ön eki
    onekOf(r, opt) {
      return this.onekDevral(this.bolumKey(r)) || vcT(opt.onek);
    }
    dahil() {
      const ay = !!this.m?.el.querySelector("#vcAyrilan")?.checked;
      return this.rows.filter((r) => (ay || !r.ayrildi) && !this.oturum.bolum.haric.has(this.bolumKey(r)));
    }
    bolumOzet() {
      const n = this.rows.filter((r) => (this.m?.el.querySelector("#vcAyrilan")?.checked || !r.ayrildi) && this.oturum.bolum.haric.has(this.bolumKey(r))).length, dolu = Object.values(this.oturum.bolum.onek).filter((v) => vcT(v)).length;
      return `${dolu} bölümde ön ek tanımlı${n ? ` · ${n} kişi rehber dışında` : ""} (alt birimler üst birimin ön ekini devralır; boşsa "Ada başa ekle" geçerli)`;
    }
    bolumPanel(m) {
      const org = this.c.org, b = this.oturum.bolum, say = new Map(), own = new Map();
      const ay = !!this.m?.el.querySelector("#vcAyrilan")?.checked;
      this.rows.filter((r) => ay || !r.ayrildi).forEach((r) => {
        const k = this.bolumKey(r);
        own.set(k, (own.get(k) || 0) + 1);
        say.set(k, (say.get(k) || 0) + 1);
        let n = k === "none" ? null : org.get(+k), g = 0;
        while (n && n.ust_id != null && g++ < 50) {
          n = org.get(n.ust_id);
          if (n) say.set(String(n.id), (say.get(String(n.id)) || 0) + 1);
        }
      });
      // alt dalda kişisi olmayan düğümler gösterilmez
      const durum = (id) => {
        const ids = org.subtreeIds(id).filter((x) => own.get(String(x)));
        const h = ids.filter((x) => b.haric.has(String(x))).length;
        return !ids.length ? "yok" : h === 0 ? "hepsi" : h === ids.length ? "hic" : "kismi";
      };
      const sat = [];
      const walk = (nd, d) => {
        const n = say.get(String(nd.id)) || 0;
        if (!n) return;
        const kids = nd.kids.filter((k) => say.get(String(k.id)));
        const acik = this.bExp.has(nd.id), st = durum(nd.id), dev = nd.ust_id != null ? this.onekDevral(String(nd.ust_id)) : "";
        sat.push(`<div class="bt-row" style="display:flex;align-items:center;gap:8px;padding:3px 4px 3px ${4 + d * 22}px;border-bottom:1px solid var(--line)">
          <input type="checkbox" data-chk="${nd.id}" ${st === "hepsi" || st === "kismi" ? "checked" : ""} data-ind="${st === "kismi" ? 1 : 0}" title="İşaretli değilse bu birimin kişileri rehbere eklenmez">
          <button type="button" class="caret" data-caret="${nd.id}" tabindex="-1" style="width:16px">${kids.length ? (acik ? "▾" : "▸") : ""}</button>
          <span class="lvl lvl${Math.min(d, 3)}">${esc(org.levelName(d))}</span>
          <span class="grow" style="min-width:0;${st === "hic" ? "opacity:.5;" : ""}">${esc(nd.ad)}</span>
          <span class="muted" style="width:34px;text-align:right">${n}</span>
          <input class="inp" style="width:190px" data-bolum="${nd.id}" placeholder="${esc(dev ? "Devralınan: " + dev : "Ön ek")}" value="${esc(b.onek[nd.id] || "")}"></div>`);
        if (acik) kids.forEach((k) => walk(k, d + 1));
      };
      org.roots.forEach((r) => walk(r, 0));
      const yok = say.get("none") || 0;
      if (yok) sat.push(`<div class="bt-row" style="display:flex;align-items:center;gap:8px;padding:3px 4px;border-bottom:1px solid var(--line)"><input type="checkbox" data-chk="none" ${b.haric.has("none") ? "" : "checked"}><span style="width:16px"></span><span class="grow"><i>Şemaya bağlı olmayanlar</i></span><span class="muted" style="width:34px;text-align:right">${yok}</span><input class="inp" style="width:190px" data-bolum="none" placeholder="Ön ek" value="${esc(b.onek.none || "")}"></div>`);
      const host = m.el.querySelector("#vcBolum"), eski = host.querySelector(".bt-list"), top = eski ? eski.scrollTop : 0, acik0 = host.querySelector("details")?.open;
      host.innerHTML = `<details class="sm" ${acik0 || acik0 === undefined && Object.keys(b.onek).length ? "open" : ""}><summary><b>Bölüm ön ekleri:</b> <span>${this.bolumOzet()}</span></summary><div class="bt-list" style="overflow:auto;max-height:34vh;margin-top:6px">${sat.join("")}</div></details>`;
      host.querySelectorAll("[data-ind='1']").forEach((c) => { c.indeterminate = true; });
      const yeni = host.querySelector(".bt-list"); if (yeni) yeni.scrollTop = top;
    }
    // Ön ek kutularının "Devralınan" ipuçlarını yerinde tazeler (odak kaybolmasın diye yeniden çizmez)
    bolumIpucu(m) {
      const org = this.c.org;
      m.el.querySelectorAll("[data-bolum]").forEach((i) => {
        const k = i.dataset.bolum, n = k === "none" ? null : org.get(+k), dev = n && n.ust_id != null ? this.onekDevral(String(n.ust_id)) : "";
        i.placeholder = dev ? "Devralınan: " + dev : "Ön ek";
      });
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
      return { tel: q("#vcTel").checked, orgBilesen: q("#vcOrgB").checked, dahiliMod: q("#vcDahili").value, foto: q("#vcFoto").checked, bday: q("#vcBday").checked && !q("#vcBday").disabled, surum: q("#vcSurum").value, google: q("#vcGoogle").checked, onek: q("#vcOnek").value, tarih: q("#vcTarih").value };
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
          <label class="opt" title="İşaretli değilse işten ayrılmış personel rehbere eklenmez"><input type="checkbox" id="vcAyrilan" ${(() => { try { return localStorage.getItem("ozluk_rehber_ayrilan") === "1" ? "checked" : ""; } catch { return ""; } })()}> Ayrılanları dahil et</label>
          <label class="opt" title="${canBday ? "" : "Hassas alan görme yetkiniz yok"}"><input type="checkbox" id="vcBday" ${canBday ? "" : "disabled"}> Doğum tarihini ekle</label></fieldset></div>
      <div id="vcBolum" class="mt-2"></div>
      <div id="vcDenetim" class="mt-2"></div>
      <div id="vcTablo" class="mt-2"></div>`;
      const m = openModal({ title: "Telefon rehberi hazırla", width: 1040, content: body, footer: foot });
      this.m = m;
      const ciz = () => this.tablo(m);
      this.bolumPanel(m);
      const den = () => {
        const o = this.opts(m), sor = this.denetim(this.dahil().map((r) => this.eff(r, o)), o), top = Object.entries(sor).filter(([, l]) => l.length);
        m.el.querySelector("#vcDenetim").innerHTML = top.length ? `<details class="sm"><summary><b>Denetim:</b> ${top.map(([a, l]) => `${esc(a)}: ${l.length}`).join(" · ")}</summary>${top.map(([a, l]) => `<div class="mt-1"><b>${esc(a)}</b>: ${esc(l.slice(0, 12).join(", "))}${l.length > 12 ? ` … (+${l.length - 12})` : ""}</div>`).join("")}</details>` : '<span class="sm" style="color:var(--ok,#1a7f4b)">✔ Denetimde sorun yok</span>';
      };
      this.den = den;
      m.el.addEventListener("input", (e) => {
        const t = e.target;
        if (t.id === "vcOnek") this.oturum.onek = t.value;
        else if (t.dataset.bolum !== undefined) { this.oturum.bolum.onek[t.dataset.bolum] = t.value; this.bolumIpucu(m); }
        else if (t.dataset.sabit) this.oturum.sabit[t.dataset.sabit] = t.value;
        else if (t.dataset.k) (this.oturum.kisi[t.dataset.id] = this.oturum.kisi[t.dataset.id] || {})[t.dataset.k] = t.value;
      });
      m.el.addEventListener("change", (e) => {
        if (e.target.id === "vcAyrilan") { try { localStorage.setItem("ozluk_rehber_ayrilan", e.target.checked ? "1" : "0"); } catch {} this.pg = 0; this.bolumPanel(m); ciz(); den(); return; }
        if (e.target.dataset.bolum !== undefined) { this.bolumKaydet(); const sm = m.el.querySelector("#vcBolum summary b + span"); if (sm) sm.textContent = this.bolumOzet(); this.bolumIpucu(m); ciz(); den(); return; }
        if (e.target.dataset.chk !== undefined) {
          const k = e.target.dataset.chk, ids = k === "none" ? ["none"] : this.c.org.subtreeIds(+k).map(String);
          ids.forEach((x) => (e.target.checked ? this.oturum.bolum.haric.delete(x) : this.oturum.bolum.haric.add(x)));
          this.bolumKaydet(); this.pg = 0; this.bolumPanel(m); ciz(); den(); return;
        }
        if (e.target.dataset.sabit || e.target.dataset.k) ciz();
        den();
      });
      m.el.addEventListener("click", (e) => {
        const car = e.target.closest("[data-caret]")?.dataset.caret;
        if (car) {
          this.bExp.has(+car) ? this.bExp.delete(+car) : this.bExp.add(+car);
          return this.bolumPanel(m);
        }
        const pg = e.target.closest("[data-pg]")?.dataset.pg;
        if (pg) {
          this.pg = Math.max(0, Math.min(Math.ceil(this.dahil().length / 15) - 1, this.pg + +pg));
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
      const dl = this.dahil(), bas = this.pg * 15, goster = dl.slice(bas, bas + 15), top = Math.ceil(dl.length / 15) || 1;
      const th = [...VC_SUNUCU.map(([, l]) => `<th>${esc(l)}</th>`), ...VC_ELLE.map(([, l]) => `<th>${esc(l)}</th>`), "<th>Rehberdeki ad</th>"].join("");
      const op = this.opts(m), ust = VC_SUNUCU.map(() => "<td></td>").join("") + "" + VC_ELLE.map(([k, l]) => `<td><input class="inp" style="min-width:110px" data-sabit="${k}" placeholder="Tümüne: ${esc(l)}" value="${esc(this.oturum.sabit[k] || "")}"></td>`).join("") + "<td></td>";
      const sat = goster.map((r) => {
        const ki = this.oturum.kisi[r.id] || {};
        return `<tr>${VC_SUNUCU.map(([k]) => `<td>${esc(k === "bday" ? vcTarih(r.bday, "gg.aa.yyyy") : r[k])}</td>`).join("")}${VC_ELLE.map(([k]) => `<td><input class="inp" style="min-width:110px" data-id="${esc(r.id)}" data-k="${k}" placeholder="${esc(this.oturum.sabit[k] || "")}" value="${esc(ki[k] || "")}"></td>`).join("")}<td class="muted">${esc(this.eff(r, op).disp)}</td></tr>`;
      }).join("");
      m.el.querySelector("#vcTablo").innerHTML = `<div style="overflow:auto;max-height:46vh"><table class="grid-t"><thead><tr>${th}</tr><tr class="vc-sabit">${ust}</tr></thead><tbody>${sat}</tbody></table></div>
      <div class="flex gap-2 mt-1 sm"><span class="muted">${dl.length} kişi</span><div class="grow"></div><button class="btn btn-sm" data-pg="-1" type="button" ${this.pg ? "" : "disabled"}>‹</button><span>${this.pg + 1} / ${top}</span><button class="btn btn-sm" data-pg="1" type="button" ${this.pg + 1 < top ? "" : "disabled"}>›</button></div>`;
    }
    async indir(m, tur) {
      const c = this.c, d = m.el.querySelector("#vcDurum");
      try {
        c.access.require("admin");
        const o = this.opts(m);
        const rows = this.dahil().map((r) => this.eff(r, o));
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
