  // src/js/services/listCheck.js
  // Liste kontrolü (Liste_karsilastirma uyarlaması): Özlük kayıtları (A) ile şirket veritabanından alınan bölüm listesi (B) sicile göre karşılaştırılır. Saf işlevler, DOM/SQL yok.
  var lkSicil = (s) => {
    let x = String(s ?? "").trim().replace(/\.0+$/, "");
    x = trFold(x).replace(/\s+/g, "");
    return /^0+\d/.test(x) ? x.replace(/^0+/, "") : x;
  };
  // Geçici sicil: yeni başlayana gerçek sicil atanana kadar verilen uydurma sayı (örn. 10001). esik>0 ve yalnız rakamlardan oluşan, esik'e eşit/büyük sicil geçicidir
  var lkGecici = (sicil, esik) => esik > 0 && /^\d+$/.test(String(sicil ?? "").trim()) && Number(String(sicil).trim()) >= esik;
  var lkAd = (s) => trFold(String(s ?? "")).replace(/[^a-z0-9]+/g, " ").trim();
  var lkBaslikMi = (satir) => satir.some((h) => /^(sicil|sicil no|sicil numarasi|ad soyad|adi soyadi|isim|ad|adi|soyad|soyadi|bolum|birim|mudurluk|departman|name|no)$/.test(lkAd(h)));
  // Başlık adlarından sütun tahmini: {sicil, ad, soyad, bolum} (sütun indeksi, yoksa -1)
  var lkTahmin = (satir) => {
    const bul = (re, atla = []) => satir.findIndex((h, i) => !atla.includes(i) && re.test(lkAd(h)));
    const sicil = bul(/^(sicil|sicil no|sicil numarasi|no|personel no)$/);
    const adSoyad = bul(/^(ad soyad|adi soyadi|isim|ad soyadi|personel adi)$/);
    const ad = adSoyad >= 0 ? -1 : bul(/^(ad|adi)$/);
    const soyad = adSoyad >= 0 ? -1 : bul(/^(soyad|soyadi)$/);
    const bolum = bul(/^(bolum|birim|mudurluk|departman|bolumu|organizasyon)$/);
    return { sicil: sicil >= 0 ? sicil : 0, ad: adSoyad >= 0 ? adSoyad : ad >= 0 ? ad : 1, soyad, bolum: bolum >= 0 ? bolum : -1 };
  };
  // Yapıştırılan metin → satır dizisi (sekme, noktalı virgül, | veya virgül; tırnak desteği yalın)
  var lkMetinSatirlar = (metin) => {
    const sat = String(metin || "").split(/\r?\n/).filter((s) => s.trim());
    if (!sat.length) return [];
    const say = (c) => sat.slice(0, 5).reduce((t, s) => t + s.split(c).length - 1, 0);
    const ayr = ["\t", ";", "|", ","].map((c) => [c, say(c)]).sort((a, b) => b[1] - a[1])[0];
    const c = ayr[1] ? ayr[0] : "\t";
    return sat.map((s) => s.split(c).map((h) => h.trim().replace(/^"(.*)"$/, "$1")));
  };
  // rows: dizi dizisi; sec: {sicil, ad, soyad, bolum}; ilkBaslik: ilk satır başlık mı
  var lkListeB = (rows, sec, ilkBaslik) => {
    const g = (r, i) => i >= 0 && r[i] != null ? String(r[i]).trim() : "";
    return rows.slice(ilkBaslik ? 1 : 0).map((r, i) => {
      const ad = g(r, sec.ad), soyad = g(r, sec.soyad);
      return { sat: i + 1 + (ilkBaslik ? 1 : 0), sicil: g(r, sec.sicil).replace(/\.0+$/, ""), ad: soyad ? ad + " " + soyad : ad, adAyri: soyad ? ad : "", soyadAyri: soyad, bolum: g(r, sec.bolum) };
    }).filter((x) => x.sicil || x.ad);
  };
  // A: Özlük kayıtları [{id, sicil_no, adi_soyadi, ayrilis_tarihi, yol}], B: lkListeB çıktısı
  // sinirla: "Listede yok" yalnız listedeki bölümlerle aynı birimdeki Özlük kayıtlarından çıkar (kısmi bölüm listesi için)
  var lkKarsilastir = (A, B, sinirla, esik = 0) => {
    const aSic = /* @__PURE__ */ new Map(), aAd = /* @__PURE__ */ new Map();
    A.forEach((r) => {
      aSic.set(lkSicil(r.sicil_no), r);
      const k = lkAd(r.adi_soyadi);
      if (k) aAd.set(k, [...aAd.get(k) || [], r]);
    });
    const bSic = /* @__PURE__ */ new Set(), eslesen = /* @__PURE__ */ new Set(), yok = [], gecici = [], benzer = [], ayrildi = [], adFarkli = [], birimFarkli = [], bosSicil = [], yinelenen = [];
    let ortak = 0;
    const goruldu = /* @__PURE__ */ new Set();
    B.forEach((b) => {
      const ks = lkSicil(b.sicil);
      if (!ks) {
        bosSicil.push(b);
        const o = aAd.get(lkAd(b.ad));
        if (!o) yok.push(b);
        return;
      }
      if (goruldu.has(ks)) return yinelenen.push(b);
      goruldu.add(ks);
      bSic.add(ks);
      const a = aSic.get(ks);
      if (!a) {
        const o = aAd.get(lkAd(b.ad));
        const g = o && o.find((r) => lkGecici(r.sicil_no, esik) && !(r.ayrilis_tarihi && String(r.ayrilis_tarihi).trim()) && !eslesen.has(r.id));
        if (g) {
          eslesen.add(g.id);
          gecici.push({ ...b, kayit: g });
        } else (o ? benzer : yok).push(o ? { ...b, esler: o } : b);
        return;
      }
      if (a.ayrilis_tarihi && String(a.ayrilis_tarihi).trim()) return ayrildi.push({ ...b, kayit: a });
      ortak++;
      if (lkAd(b.ad) && lkAd(b.ad) !== lkAd(a.adi_soyadi)) adFarkli.push({ ...b, kayit: a });
      if (b.bolum && a.yol && !lkAd(a.yol).includes(lkAd(b.bolum)) && !lkAd(b.bolum).includes(lkAd(a.yol.split(" > ").pop()))) birimFarkli.push({ ...b, kayit: a });
    });
    const bolumler = [...new Set(B.map((b) => lkAd(b.bolum)).filter(Boolean))];
    const kapsamda = (r) => !sinirla || !bolumler.length || bolumler.some((b) => lkAd(r.yol).includes(b));
    const listedeYok = A.filter((r) => !(r.ayrilis_tarihi && String(r.ayrilis_tarihi).trim()) && !bSic.has(lkSicil(r.sicil_no)) && !eslesen.has(r.id) && kapsamda(r));
    return { yok, gecici, benzer, ayrildi, adFarkli, birimFarkli, listedeYok, bosSicil, yinelenen, ortak, toplamB: B.length };
  };
