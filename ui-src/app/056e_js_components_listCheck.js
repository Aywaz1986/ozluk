  // src/js/components/listCheck.js
  // Liste kontrolü penceresi: şirket bölüm listesi (yapıştır / dosya) ↔ Özlük kayıtları; olmayanlar için hızlı kayıt
  var LK_SEKMELER = [["yok", "Özlük'te yok", "Hızlı kayıt başlatılacaklar"], ["gecici", "Geçici sicil", "Özlük'te geçici sicille kayıtlı, listede gerçek sicili var: sicili güncelleyin"], ["benzer", "Benzer kayıt var", "Sicil yok ama aynı ad var: aynı kişi olabilir"], ["ayrildi", "Ayrılmış görünüyor", "Listede var, Özlük'te ayrılmış"], ["listedeYok", "Listede yok", "Özlük'te aktif, listede yok: ayrılmış olabilir"], ["adFarkli", "Ad farklı", "Sicil aynı, ad soyad farklı"], ["birimFarkli", "Birim farklı", "Sicil aynı, bölüm uyuşmuyor"], ["bosSicil", "Sicilsiz", "Listede sicil boş satırlar"], ["yinelenen", "Yinelenen", "Listede aynı sicil birden çok"]];
  var ListCheckDialog = class {
    constructor(ctx) {
      this.c = ctx;
      this.kaydedilen = /* @__PURE__ */ new Set();
      this.guncellenen = /* @__PURE__ */ new Set();
    }
    // Özlük kayıtları (tümü; aktiflik ayrilis_tarihi ile ayrılır)
    kayitlar() {
      const { repo, org } = this.c;
      return repo.listAll({}, null).map((r) => ({ id: r.id, sicil_no: r.sicil_no, adi_soyadi: r.adi_soyadi, ayrilis_tarihi: r.ayrilis_tarihi, yol: r.org_id != null && org.get(r.org_id) ? org.pathNames(r.org_id).join(" > ") : r.bolum || "" }));
    }
    open() {
      const c = this.c;
      c.access.require("edit");
      this.rows = [];
      this.sonuc = null;
      this.sek = "yok";
      const foot = document.createElement("div");
      foot.className = "flex gap-2 w-full";
      foot.innerHTML = '<span class="muted sm grow" id="lkDurum"></span><button class="btn" data-a="x" type="button">Kapat</button><button class="btn" data-a="xlsx" type="button" disabled>Excel indir</button><button class="btn btn-primary" data-a="kars" type="button" disabled>Karşılaştır</button>';
      const body = `<p class="muted sm">Şirket veritabanından aldığınız bölüm listesini yapıştırın veya dosya olarak yükleyin (Sicil, Ad Soyad, Bölüm). Liste, Özlük'teki kayıtlarla <b>sicile göre</b> karşılaştırılır; Özlük'te bulunmayanlar için tek tek hızlı kayıt başlatabilirsiniz. Liste sunucuya yazılmaz.</p>
      <div class="bt-row"><label class="grow">Liste (yapıştır)<textarea class="inp ft-form" id="lkMetin" rows="6" style="width:100%" placeholder="Sicil&#9;Ad Soyad&#9;Bölüm"></textarea></label>
      <div style="width:240px"><label>Ya da dosya (xlsx, csv, txt)<input type="file" id="lkDosya" accept=".xlsx,.xls,.csv,.tsv,.txt"></label><label class="opt mt-1"><input type="checkbox" id="lkBaslik" checked> İlk satır başlık</label><label class="opt mt-1" title="Yeni başlayana gerçek sicil verilene kadar uydurma sayıyla (örn. 10001) kayıt açılır; bu değer ve üstü geçici sayılır. 0 = kapalı">Geçici sicil ≥ <input class="inp" id="lkEsik" type="number" min="0" style="width:90px" value="10000"></label><label class="opt mt-1" title="Liste yalnız bir bölümse, diğer birimlerin personeli \"listede yok\" sayılmaz"><input type="checkbox" id="lkSinir" checked> \"Listede yok\"u listedeki bölümlerle sınırla</label></div></div>
      <div class="bt-row mt-1" id="lkSec"></div>
      <div id="lkOnizle" class="muted sm mt-1"></div>
      <div id="lkSonuc" class="mt-2"></div>`;
      const m = openModal({ title: "Liste kontrolü", width: 1100, content: body, footer: foot });
      this.m = m;
      const el = m.el, q = (s) => el.querySelector(s);
      const oku = () => {
        this.rows = lkMetinSatirlar(q("#lkMetin").value);
        this.secimCiz();
      };
      q("#lkMetin").addEventListener("input", debounce(oku, 250));
      q("#lkBaslik").addEventListener("change", () => this.secimCiz());
      q("#lkDosya").addEventListener("change", async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          const src = await readImportFile(f, c.database);
          const sh = src.sheets.find((s) => s.rows.length) || src.sheets[0];
          this.rows = (sh?.rows || []).map((r) => r.map((h) => h == null ? "" : String(h).trim()));
          q("#lkMetin").value = "";
          this.secimCiz();
        } catch (err) {
          toast("Dosya okunamadı: " + (err.message || err), "err");
        }
      });
      el.addEventListener("change", (e) => {
        if (e.target.matches("[data-sec]")) this.onizle();
      });
      el.addEventListener("click", (e) => {
        const sk = e.target.closest("[data-sek]")?.dataset.sek;
        if (sk) {
          this.sek = sk;
          return this.sonucCiz();
        }
        const gs = e.target.closest("[data-gs]")?.dataset.gs;
        if (gs) return this.siciliGuncelle(gs);
        const hk = e.target.closest("[data-hk]")?.dataset.hk;
        if (hk) return this.hizliKayit(hk);
      });
      foot.addEventListener("click", (e) => {
        const a = e.target.closest("[data-a]")?.dataset.a;
        if (a === "x") m.close();
        else if (a === "kars") this.karsilastir();
        else if (a === "xlsx") this.excel();
      });
    }
    secimCiz() {
      const el = this.m.el, rows = this.rows, bas = el.querySelector("#lkBaslik").checked;
      const tah = rows.length ? lkTahmin(rows[0]) : null, w = rows.length ? Math.max(...rows.slice(0, 20).map((r) => r.length)) : 0;
      el.querySelector("[data-a=kars]").disabled = !rows.length;
      if (!rows.length) {
        el.querySelector("#lkSec").innerHTML = "";
        el.querySelector("#lkOnizle").textContent = "";
        return;
      }
      const baslikTahmin = lkBaslikMi(rows[0]);
      if (baslikTahmin !== bas && !this.baslikElle) el.querySelector("#lkBaslik").checked = baslikTahmin;
      const opt = (sel, bos) => `${bos ? '<option value="-1">— yok —</option>' : ""}${Array.from({ length: w }, (_, i) => `<option value="${i}" ${i === sel ? "selected" : ""}>${i + 1}. ${esc(rows[0][i] || "")}</option>`).join("")}`;
      const t = tah, mk = (k, l, sel, bos) => `<label>${l}<select class="sel" data-sec="${k}">${opt(sel, bos)}</select></label>`;
      el.querySelector("#lkSec").innerHTML = mk("sicil", "Sicil sütunu", t.sicil) + mk("ad", "Ad soyad (veya Ad)", t.ad) + mk("soyad", "Soyad (ayrı sütunsa)", t.soyad, true).replace(`<option value="-1">`, `<option value="-1" ${t.soyad < 0 ? "selected" : ""}>`) + mk("bolum", "Bölüm", t.bolum, true).replace(`<option value="-1">`, `<option value="-1" ${t.bolum < 0 ? "selected" : ""}>`);
      this.onizle();
    }
    secim() {
      const g = (k) => +this.m.el.querySelector(`[data-sec=${k}]`).value;
      return { sicil: g("sicil"), ad: g("ad"), soyad: g("soyad"), bolum: g("bolum") };
    }
    listeB() {
      return lkListeB(this.rows, this.secim(), this.m.el.querySelector("#lkBaslik").checked);
    }
    onizle() {
      const b = this.listeB();
      this.m.el.querySelector("#lkOnizle").innerHTML = `${b.length} satır okundu. İlk satır: <b>${b[0] ? esc(`${b[0].sicil} · ${b[0].ad}${b[0].bolum ? " · " + b[0].bolum : ""}`) : "—"}</b>`;
    }
    karsilastir() {
      const el = this.m.el;
      try {
        const B = this.listeB();
        if (!B.length) return toast("Listede satır yok", "warn");
        this.B = B;
        this.sonuc = lkKarsilastir(this.kayitlar(), B, el.querySelector("#lkSinir").checked, +el.querySelector("#lkEsik").value || 0);
        this.kaydedilen.clear();
        this.guncellenen.clear();
        el.querySelector("[data-a=xlsx]").disabled = false;
        this.sek = this.sonuc.yok.length ? "yok" : LK_SEKMELER.find(([k]) => this.sonuc[k]?.length)?.[0] || "yok";
        this.c.audit.log("Liste kontrolü", `${B.length} satırlık liste karşılaştırıldı: ${this.sonuc.yok.length} Özlük'te yok, ${this.sonuc.gecici.length} geçici sicil, ${this.sonuc.listedeYok.length} listede yok`);
        this.sonucCiz();
      } catch (e) {
        console.error(e);
        toast("Karşılaştırma yapılamadı: " + (e.message || e), "err");
      }
    }
    sonucCiz() {
      const s = this.sonuc, el = this.m.el;
      if (!s) return;
      const sayi = (k) => k === "yok" ? s.yok.length - [...this.kaydedilen].filter((x) => s.yok.some((y) => y.sicil === x)).length : k === "gecici" ? s.gecici.length - s.gecici.filter((x) => this.guncellenen.has(x.kayit.id)).length : s[k].length;
      const chips = LK_SEKMELER.filter(([k]) => s[k].length || k === "yok").map(([k, l, t]) => `<button type="button" class="btn btn-sm ${this.sek === k ? "btn-primary" : ""}" data-sek="${k}" title="${esc(t)}">${esc(l)} (${sayi(k)})</button>`).join(" ");
      const [, ad, ack] = LK_SEKMELER.find(([k]) => k === this.sek);
      const liste = s[this.sek], hk = this.sek === "yok" || this.sek === "benzer";
      const hucre = (x) => this.sek === "listedeYok" ? `<td>${esc(x.sicil_no)}</td><td>${esc(x.adi_soyadi)}</td><td>${esc(x.yol || "")}</td>` : `<td>${esc(x.sicil)}</td><td>${esc(x.ad)}</td><td>${esc(x.bolum)}</td>`;
      const ek = (x) => this.sek === "gecici" ? `<td>${esc(`${x.kayit.sicil_no} (geçici) ${x.kayit.adi_soyadi}`)}</td>` : this.sek === "benzer" ? `<td>${x.esler.map((e) => esc(`${e.sicil_no} ${e.adi_soyadi}`)).join("<br>")}</td>` : this.sek === "adFarkli" || this.sek === "ayrildi" || this.sek === "birimFarkli" ? `<td>${esc(this.sek === "birimFarkli" ? x.kayit.yol : `${x.kayit.sicil_no} ${x.kayit.adi_soyadi}`)}</td>` : "";
      const bas = this.sek === "listedeYok" ? "<th>Sicil</th><th>Ad soyad</th><th>Birim</th>" : "<th>Sicil</th><th>Ad soyad</th><th>Bölüm</th>";
      const ekBas = this.sek === "gecici" ? "<th>Özlük'teki kayıt</th>" : this.sek === "benzer" ? "<th>Özlük'teki benzer kayıt</th>" : this.sek === "birimFarkli" ? "<th>Özlük'teki birim</th>" : ["adFarkli", "ayrildi"].includes(this.sek) ? "<th>Özlük'teki kayıt</th>" : "";
      const sat = liste.slice(0, 500).map((x, i) => {
        const yapildi = hk && this.kaydedilen.has(x.sicil);
        return `<tr>${hucre(x)}${ek(x)}${this.sek === "gecici" ? `<td>${this.guncellenen.has(x.kayit.id) ? "✔ güncellendi" : `<button class="btn btn-sm" type="button" data-gs="${i}">Sicili güncelle</button>`}</td>` : ""}${hk ? `<td>${yapildi ? "✔ kaydedildi" : `<button class="btn btn-sm" type="button" data-hk="${i}">Hızlı kayıt</button>`}</td>` : ""}</tr>`;
      }).join("");
      el.querySelector("#lkSonuc").innerHTML = `<div class="sm"><b>${s.toplamB}</b> satırlık liste · ortak (aktif): <b>${s.ortak}</b></div><div class="flex gap-2 mt-1" style="flex-wrap:wrap">${chips}</div>
      <p class="muted sm mt-1">${esc(ad)} — ${esc(ack)}</p>
      ${this.sek === "gecici" && liste.length ? `<p class="mt-1"><button class="btn btn-sm btn-primary" type="button" data-gs="hepsi">Tümünün sicilini güncelle</button></p>` : ""}${liste.length ? `<div style="overflow:auto;max-height:42vh"><table class="grid-t"><thead><tr>${bas}${ekBas}${this.sek === "gecici" ? "<th></th>" : ""}${hk ? "<th></th>" : ""}</tr></thead><tbody>${sat}</tbody></table></div>${liste.length > 500 ? `<p class="muted sm">İlk 500 satır gösterildi; tamamı Excel çıktısında.</p>` : ""}` : '<p class="sm" style="color:var(--ok,#1a7f4b)">✔ Bu başlıkta kayıt yok</p>'}`;
      el.querySelector("#lkDurum").textContent = `${s.yok.length - this.kaydedilen.size} kişi Özlük'te yok`;
    }
    // Geçici (uydurma) sicili listedeki gerçek sicille değiştirir; kayıt kimliği (id) değişmez, değişiklik geçmişine yazılır
    siciliGuncelle(i) {
      const c = this.c, liste = this.sonuc.gecici.filter((x) => !this.guncellenen.has(x.kayit.id)), hedef = i === "hepsi" ? liste : [this.sonuc.gecici[+i]].filter(Boolean);
      if (!hedef.length) return;
      const ok = i === "hepsi" ? confirm(`${hedef.length} kişinin geçici sicili listedeki gerçek sicille değiştirilecek. Devam edilsin mi?`) : true;
      if (!ok) return;
      let n = 0;
      const hata = [], var_ = new Map(c.repo.listAll({}, null).map((r) => [lkSicil(r.sicil_no), r.id]));
      for (const x of hedef) {
        try {
          const sahip = var_.get(lkSicil(x.sicil));
          if (sahip != null && sahip !== x.kayit.id) throw new Error("bu sicil başka kayıtta var");
          c.repo.update(x.kayit.id, { sicil_no: x.sicil }, { sebep: "Liste kontrolü: geçici sicil gerçek sicille değiştirildi (" + x.kayit.sicil_no + " → " + x.sicil + ")" });
          var_.delete(lkSicil(x.kayit.sicil_no));
          var_.set(lkSicil(x.sicil), x.kayit.id);
          this.guncellenen.add(x.kayit.id);
          n++;
        } catch (e) {
          hata.push(`${x.ad}: ${e.message || e}`);
        }
      }
      if (n) c.audit.log("Liste kontrolü", `${n} kişinin geçici sicili güncellendi`);
      toast(hata.length ? `${n} güncellendi, ${hata.length} güncellenemedi: ${hata[0]}` : `${n} kişinin sicili güncellendi`, hata.length ? "warn" : "ok");
      this.sonucCiz();
    }
    hizliKayit(i) {
      const x = this.sonuc[this.sek][+i], c = this.c;
      if (!x) return;
      const w = x.ad.split(/\s+/).filter(Boolean), soyad = x.soyadAyri || (w.length > 1 ? w.pop() : ""), ad = x.adAyri || w.join(" ");
      c.quick.open(() => {
        this.kaydedilen.add(x.sicil);
        this.sonucCiz();
      }, { ad, soyad, sicil: x.sicil });
    }
    excel() {
      const s = this.sonuc, XL = X(), wb = XL.utils.book_new();
      const ekle = (ad, bas, sat) => XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([bas, ...sat]), ad);
      const B = (l) => l.map((x) => [x.sicil, x.ad, x.bolum]);
      ekle("Özet", ["Başlık", "Kişi"], [["Liste satırı", s.toplamB], ["Ortak (aktif)", s.ortak], ...LK_SEKMELER.map(([k, l]) => [l, s[k].length])]);
      ekle("Özlükte yok", ["Sicil", "Ad soyad", "Bölüm", "Hızlı kayıt yapıldı"], s.yok.map((x) => [x.sicil, x.ad, x.bolum, this.kaydedilen.has(x.sicil) ? "Evet" : ""]));
      ekle("Geçici sicil", ["Listedeki sicil", "Ad soyad", "Bölüm", "Özlük'teki geçici sicil", "Güncellendi"], s.gecici.map((x) => [x.sicil, x.ad, x.bolum, x.kayit.sicil_no, this.guncellenen.has(x.kayit.id) ? "Evet" : ""]));
      ekle("Benzer kayıt", ["Sicil", "Ad soyad", "Bölüm", "Özlük'teki kayıt"], s.benzer.map((x) => [x.sicil, x.ad, x.bolum, x.esler.map((e) => `${e.sicil_no} ${e.adi_soyadi}`).join(" / ")]));
      ekle("Ayrılmış görünüyor", ["Sicil", "Ad soyad", "Bölüm"], B(s.ayrildi));
      ekle("Listede yok", ["Sicil", "Ad soyad", "Birim"], s.listedeYok.map((x) => [x.sicil_no, x.adi_soyadi, x.yol]));
      ekle("Ad farklı", ["Sicil", "Listedeki ad", "Bölüm", "Özlük'teki ad"], s.adFarkli.map((x) => [x.sicil, x.ad, x.bolum, x.kayit.adi_soyadi]));
      ekle("Birim farklı", ["Sicil", "Ad soyad", "Listedeki bölüm", "Özlük'teki birim"], s.birimFarkli.map((x) => [x.sicil, x.ad, x.bolum, x.kayit.yol]));
      download(new Blob([XL.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `liste_kontrol_${fileStamp()}.xlsx`);
      this.c.audit.log("Liste kontrolü", "Sonuç Excel olarak indirildi");
    }
  };
