  // src/js/services/vcard.js
  // Telefon rehberi çıktısı: vCard 2.1 / 3.0 / 4.0, Outlook CSV, Google Kişiler CSV (VCARD_REHBER aracından uyarlandı; saf işlevler, DOM/SQL yok)
  var VC_TEL = ["cell", "work", "fax", "home"];
  var VC_TEL_ONEK = {
    "2.1": { cell: "TEL;CELL", work: "TEL;WORK", fax: "TEL;WORK;FAX;PREF", home: "TEL;HOME" },
    "3.0": { cell: "TEL;TYPE=CELL", work: "TEL;TYPE=WORK", fax: "TEL;TYPE=WORK,FAX", home: "TEL;TYPE=HOME" },
    "4.0": { cell: "TEL;TYPE=cell", work: "TEL;TYPE=work", fax: "TEL;TYPE=work,fax", home: "TEL;TYPE=home" }
  };
  var VC_Q21 = ";CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE";
  // Denetim karakterleri (satır sonu dışında) ve sıfır genişlikli işaretler atılır; Google/telefonlar bunlarda dosyayı reddedebiliyor
  var vcT = (s) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u2028\u2029\uFEFF]/g, "").trim();
  // UTF-8 → Quoted-Printable (ASCII dışı, boşluk, '=' ve ';' → =XX)
  var vcQp = (s) => {
    let o = "";
    for (const x of new TextEncoder().encode(s || "")) o += x >= 33 && x <= 126 && x !== 61 && x !== 59 ? String.fromCharCode(x) : "=" + x.toString(16).toUpperCase().padStart(2, "0");
    return o;
  };
  var vcEsc = (s) => String(s).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  // 3.0 / 4.0: satır en çok 75 BAYT (UTF-8); devam satırı boşlukla başlar (Türkçe harfler 2 bayt, karakter ortasından bölünmez)
  var vcKatla = (satir) => {
    const enc = new TextEncoder(), o = [];
    let cur = "", n = 0, lim = 75;
    for (const ch of satir) {
      const b = enc.encode(ch).length;
      if (n + b > lim) {
        o.push(cur);
        cur = " ";
        n = 1;
        lim = 75;
      }
      cur += ch;
      n += b;
    }
    o.push(cur);
    return o;
  };
  // Telefon: +90 biçimine getirir; tanınmayan değeri olduğu gibi bırakır (ok=false)
  var vcTelNorm = (s) => {
    s = vcT(s);
    if (!s) return { ok: true, v: "" };
    let arti = s.charAt(0) === "+", d = s.replace(/\D/g, "");
    if (!d) return { ok: false, v: s };
    if (s.indexOf("00") === 0 && !arti) {
      arti = true;
      d = d.slice(2);
    }
    if (arti) return d.length >= 8 && d.length <= 15 ? { ok: true, v: "+" + d } : { ok: false, v: s };
    if (d.length >= 3 && d.length <= 6) return { ok: true, v: d };
    if (d.length === 12 && d.indexOf("90") === 0) return { ok: true, v: "+" + d };
    if (d.length === 11 && d.charAt(0) === "0") d = d.slice(1);
    if (d.length === 10) return { ok: true, v: "+90" + d };
    return { ok: false, v: s };
  };
  var vcMailOk = (s) => /^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]{2,}$/.test(vcT(s));
  var vcTelDeger = (r, k, o) => {
    let x = vcT(r[k]);
    if (o.tel && x) {
      const n = vcTelNorm(x);
      if (n.ok) x = n.v;
    }
    return x;
  };
  // ORG: " > " ile ayrılmış birim yolu bileşenli yazılır (Kurum;Müdürlük;Birim)
  var vcOrg = (org, o) => {
    org = vcT(org);
    if (o.orgBilesen && /\s>\s/.test(org)) return org.split(/\s*>\s*/).filter(Boolean);
    return org ? [org] : [];
  };
  // Tek kişi → satır dizisi. o: {tel, orgBilesen, dahiliMod:'ayri'|'ekle', foto, google}
  // google: Google Kişiler uyumlu — dahili virgülle birleştirilmez (ayrı iş telefonu satırı), N hiçbir zaman boş bırakılmaz
  var vcKart = (r, v, o) => {
    const L = [], metin = (s) => v === "2.1" ? vcQp(s) : vcEsc(s);
    const ekle = (onek, deger, metinMi) => {
      deger = vcT(deger);
      if (deger === "") return;
      L.push(onek + (metinMi && v === "2.1" ? VC_Q21 : "") + ":" + (metinMi ? metin(deger) : deger));
    };
    const ad = vcT(r.name) || vcT(r.disp), dm = o.google ? "ayri" : o.dahiliMod;
    L.push("BEGIN:VCARD", "VERSION:" + v);
    const w = ad.split(/\s+/).filter(Boolean), aile = w.length > 1 ? w.pop() : "", veri = w.join(" ");
    L.push(v === "2.1" ? "N" + VC_Q21 + ":" + vcQp(aile) + ";" + vcQp(veri) + ";;;" : "N:" + vcEsc(aile) + ";" + vcEsc(veri) + ";;;");
    const fn = vcT(r.disp) || ad;
    if (fn) L.push("FN" + (v === "2.1" ? VC_Q21 : "") + ":" + metin(fn));
    ekle("NICKNAME", r.nick, true);
    const ext = vcT(r.ext);
    VC_TEL.forEach((k) => {
      let x = vcTelDeger(r, k, o);
      if (k === "work" && ext && dm === "ekle" && x) x = x + "," + ext;
      ekle(VC_TEL_ONEK[v][k], x, false);
      if (k === "work" && ext && dm !== "ekle" && x) ekle(VC_TEL_ONEK[v].work, ext, false);
    });
    if (ext && !vcTelDeger(r, "work", o)) ekle(VC_TEL_ONEK[v].work, ext, false);
    ekle(v === "2.1" ? "EMAIL;PREF;INTERNET" : v === "3.0" ? "EMAIL;TYPE=INTERNET,PREF" : "EMAIL", r.mail, false);
    ekle(v === "2.1" ? "EMAIL;INTERNET" : v === "3.0" ? "EMAIL;TYPE=INTERNET" : "EMAIL", r.mail2, false);
    const sokak = vcT(r.addr), sehir = vcT(r.city), posta = vcT(r.zip);
    if (sokak || sehir || posta) L.push((v === "2.1" ? "ADR;WORK" + VC_Q21 : v === "3.0" ? "ADR;TYPE=WORK" : "ADR;TYPE=work") + ":;;" + [sokak, sehir, "", posta, ""].map(metin).join(";"));
    const p = vcOrg(r.org, o);
    if (p.length) L.push("ORG" + (v === "2.1" ? VC_Q21 : "") + ":" + p.map(metin).join(";"));
    ekle("TITLE", r.title, true);
    ekle("URL", r.url, false);
    ekle("CATEGORIES", r.cat, true);
    ekle("NOTE", r.note, true);
    if (/^\d{8}$/.test(vcT(r.bday))) L.push("BDAY:" + (v === "3.0" ? r.bday.slice(0, 4) + "-" + r.bday.slice(4, 6) + "-" + r.bday.slice(6) : r.bday));
    if (o.foto && r._img) {
      const b64 = r._img.split(",")[1] || "";
      if (v === "2.1") {
        L.push("PHOTO;ENCODING=BASE64;JPEG:");
        for (let q = 0; q < b64.length; q += 76) L.push(" " + b64.slice(q, q + 76));
        L.push("");
      } else L.push(v === "3.0" ? "PHOTO;ENCODING=b;TYPE=JPEG:" + b64 : "PHOTO:data:image/jpeg;base64," + b64);
    }
    L.push("END:VCARD");
    return v === "2.1" ? L : L.reduce((t, x) => t.concat(vcKatla(x)), []);
  };
  // Adı, telefonu ve e-postası boş olan kişi rehbere yazılmaz
  var vcBosMu = (r) => !vcT(r.name) && !vcT(r.disp) && !VC_TEL.some((k) => vcT(r[k])) && !vcT(r.ext) && !vcT(r.mail);
  var vcUret = (rows, v, o) => {
    const L = [];
    let kart = 0, atlanan = 0;
    rows.forEach((r) => {
      if (vcBosMu(r)) {
        atlanan++;
        return;
      }
      L.push(...vcKart(r, v, o));
      kart++;
    });
    return { metin: L.join("\r\n") + "\r\n", kart, atlanan };
  };
  // Üretilen metni geri okur (kaçışlar, QP, katlama çözülür): kendini sınama için
  var vcOku = (metin) => {
    const sat = [];
    metin.split(/\r?\n/).forEach((s) => {
      if (/^[ \t]/.test(s) && sat.length) sat[sat.length - 1] += s.slice(1);
      else sat.push(s);
    });
    const qpCoz = (s) => {
      const b = [];
      for (let i = 0; i < s.length; i++) {
        if (s[i] === "=" && /^[0-9A-F]{2}$/i.test(s.substr(i + 1, 2))) {
          b.push(parseInt(s.substr(i + 1, 2), 16));
          i += 2;
        } else b.push(s.charCodeAt(i));
      }
      return new TextDecoder().decode(new Uint8Array(b));
    };
    const bol = (s) => {
      const o = [];
      let c = "";
      for (let i = 0; i < s.length; i++) {
        if (s[i] === "\\" && i + 1 < s.length) {
          c += s[i] + s[++i];
        } else if (s[i] === ";") {
          o.push(c);
          c = "";
        } else c += s[i];
      }
      o.push(c);
      return o;
    };
    const coz = (s) => s.replace(/\\([\\,;nN])/g, (m, x) => x === "n" || x === "N" ? "\n" : x);
    const kartlar = [];
    let k = null;
    sat.forEach((s) => {
      const u = s.toUpperCase();
      if (u === "BEGIN:VCARD") {
        k = { tel: [], mail: [], fn: "", n: [], org: [], title: "", bday: "", foto: false, ek: {} };
        return;
      }
      if (u === "END:VCARD") {
        if (k) kartlar.push(k);
        k = null;
        return;
      }
      const i = s.indexOf(":");
      if (!k || i < 0) return;
      const bas = s.slice(0, i).split(";"), ad = bas[0].toUpperCase(), qp = /QUOTED-PRINTABLE/i.test(s.slice(0, i)), ham = s.slice(i + 1);
      const dec = (x) => qp ? qpCoz(x) : coz(x);
      if (ad === "N") k.n = bol(ham).map(dec);
      else if (ad === "FN") k.fn = dec(ham);
      else if (ad === "TEL") k.tel.push(ham.trim());
      else if (ad === "EMAIL") k.mail.push(ham.trim());
      else if (ad === "ORG") k.org = bol(ham).map(dec);
      else if (ad === "TITLE") k.title = dec(ham);
      else if (ad === "BDAY") k.bday = ham.trim();
      else if (ad === "PHOTO") k.foto = true;
      else if (ad === "ADR") k.ek.adr = bol(ham).map(dec);
      else if (ad === "NOTE" || ad === "NICKNAME" || ad === "CATEGORIES" || ad === "URL") k.ek[ad] = dec(ham);
    });
    return kartlar;
  };
  // Kendini sınama: üretilen vCard'ı geri okuyup kaynak satırlarla karşılaştırır
  var vcDogrula = (rows, metin, o) => {
    const geri = vcOku(metin), kaynak = rows.filter((r) => !vcBosMu(r)), sorun = [];
    if (geri.length !== kaynak.length) sorun.push(`Kişi sayısı uyuşmuyor: ${kaynak.length} → ${geri.length}`);
    for (let i = 0; i < Math.min(geri.length, kaynak.length); i++) {
      const a = kaynak[i], b = geri[i], no = "#" + (i + 1) + " " + vcT(a.name);
      const ad = vcT(a.name);
      if (ad && [b.n[1], b.n[0]].filter(Boolean).join(" ") !== ad) sorun.push(`${no}: ad farklı`);
      VC_TEL.forEach((k) => {
        const x = vcTelDeger(a, k, o);
        if (x && !b.tel.some((t) => t === x || t === x + "," + vcT(a.ext))) sorun.push(`${no}: ${k} telefonu yok`);
      });
      if (vcT(a.ext) && !b.tel.some((t) => t === vcT(a.ext) || t.endsWith("," + vcT(a.ext)))) sorun.push(`${no}: dahili yok`);
      [a.mail, a.mail2].forEach((m) => {
        if (vcT(m) && !b.mail.includes(vcT(m))) sorun.push(`${no}: e-posta yok`);
      });
      if (vcT(a.title) && b.title !== vcT(a.title)) sorun.push(`${no}: unvan farklı`);
      if (vcT(a.org) && b.org.join(" > ") !== vcOrg(a.org, o).join(" > ")) sorun.push(`${no}: birim farklı`);
      if (vcT(a.note) && b.ek.NOTE !== vcT(a.note)) sorun.push(`${no}: not farklı`);
    }
    return { kisi: geri.length, sorun };
  };
  // ----- CSV biçimleri -----
  var vcCsvHucre = (v) => {
    v = String(v == null ? "" : v);
    if (/^[=@]/.test(v) || /^-[^0-9]/.test(v)) v = "'" + v;
    if (/[",\r\n]/.test(v)) v = '"' + v.replace(/"/g, '""') + '"';
    return v;
  };
  var vcCsv = (bas, sat) => "\uFEFF" + [bas, ...sat].map((r) => r.map(vcCsvHucre).join(",")).join("\r\n") + "\r\n";
  var vcAdAyir = (r) => {
    const w = vcT(r.name || r.disp).split(/\s+/).filter(Boolean), soyad = w.length > 1 ? w.pop() : "";
    return [w.join(" "), soyad];
  };
  var vcKurum = (org) => {
    const p = vcT(org).split(/\s*>\s*/).filter(Boolean);
    return [p[0] || "", p.slice(1).join(" / ")];
  };
  var vcTarih = (b, fmt) => {
    if (!/^\d{8}$/.test(b)) return "";
    const y = b.slice(0, 4), m = b.slice(4, 6), d = b.slice(6);
    return fmt === "yyyy-aa-gg" ? y + "-" + m + "-" + d : fmt === "aa/gg/yyyy" ? m + "/" + d + "/" + y : d + "." + m + "." + y;
  };
  var vcDeger = (r, k, o) => VC_TEL.includes(k) ? vcTelDeger(r, k, o) : vcT(r[k]);
  var vcOutlookCsv = (rows, o, tarih) => {
    const bas = ["First Name", "Last Name", "Company", "Department", "Job Title", "Business Street", "Business City", "Business Postal Code", "Business Fax", "Business Phone", "Business Phone 2", "Home Phone", "Mobile Phone", "E-mail Address", "E-mail 2 Address", "Notes", "Birthday", "Web Page", "Categories", "Nickname"];
    const sat = rows.filter((r) => !vcBosMu(r)).map((r) => {
      const [ad, soyad] = vcAdAyir(r), [firma, birim] = vcKurum(r.org), d = (k) => vcDeger(r, k, o);
      return [ad, soyad, firma, birim, d("title"), d("addr"), d("city"), d("zip"), d("fax"), d("work"), d("ext"), d("home"), d("cell"), d("mail"), d("mail2"), d("note"), vcTarih(r.bday, tarih), d("url"), d("cat"), d("nick")];
    });
    return { metin: vcCsv(bas, sat), n: sat.length };
  };
  var vcGoogleCsv = (rows, o) => {
    const bas = ["First Name", "Middle Name", "Last Name", "Nickname", "Organization Name", "Organization Department", "Organization Title", "Birthday", "Notes", "Labels", "E-mail 1 - Label", "E-mail 1 - Value", "E-mail 2 - Label", "E-mail 2 - Value", "Phone 1 - Label", "Phone 1 - Value", "Phone 2 - Label", "Phone 2 - Value", "Phone 3 - Label", "Phone 3 - Value", "Phone 4 - Label", "Phone 4 - Value", "Phone 5 - Label", "Phone 5 - Value", "Address 1 - Label", "Address 1 - Street", "Address 1 - City", "Address 1 - Postal Code", "Website 1 - Value"];
    const sat = rows.filter((r) => !vcBosMu(r)).map((r) => {
      const [ad, soyad] = vcAdAyir(r), [firma, birim] = vcKurum(r.org), d = (k) => vcDeger(r, k, o);
      const tel = [["Mobile", d("cell")], ["Work", d("work")], ["Work Extension", d("ext")], ["Work Fax", d("fax")], ["Home", d("home")]], hc = [];
      tel.forEach((t) => hc.push(t[1] ? t[0] : "", t[1]));
      return [ad, "", soyad, d("nick"), firma, birim, d("title"), vcTarih(r.bday, "yyyy-aa-gg"), d("note"), d("cat"), d("mail") ? "Work" : "", d("mail"), d("mail2") ? "Other" : "", d("mail2"), ...hc, d("addr") || d("city") || d("zip") ? "Work" : "", d("addr"), d("city"), d("zip"), d("url")];
    });
    return { metin: vcCsv(bas, sat), n: sat.length };
  };
  // Resmi ortadan kare kırpıp 200×200 JPEG (data URL) yapar
  var vcJpeg200 = (blob) => new Promise((res, rej) => {
    const url = URL.createObjectURL(blob), im = new Image();
    im.onload = () => {
      const S = 200, cv = document.createElement("canvas");
      cv.width = cv.height = S;
      const x = cv.getContext("2d");
      x.fillStyle = "#fff";
      x.fillRect(0, 0, S, S);
      const m = Math.min(im.width, im.height);
      x.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, S, S);
      URL.revokeObjectURL(url);
      res(cv.toDataURL("image/jpeg", 0.85));
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      rej(new Error("Resim açılamadı"));
    };
    im.src = url;
  });
