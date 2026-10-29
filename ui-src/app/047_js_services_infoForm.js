  // src/js/services/infoForm.js
  // Personelin dolduracağı Excel formunu üretir/okur, yanıtı kayıtla karşılaştırır ve Outlook taslağını (.eml) hazırlar
  var emlWrap = (s) => s.replace(/(.{76})/g, "$1\r\n");
  var emlB64Bytes = (bytes) => {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return emlWrap(btoa(bin));
  };
  var emlHeader = (t) => {
    if (/^[\x20-\x7e]*$/.test(t)) return t;
    const enc = new TextEncoder(), words = [];
    let cur = [];
    for (const ch of t) {
      const b = [...enc.encode(ch)];
      if (cur.length + b.length > 42) {
        words.push(cur);
        cur = [];
      }
      cur.push(...b);
    }
    if (cur.length) words.push(cur);
    return words.map((a) => "=?UTF-8?B?" + btoa(String.fromCharCode(...a)) + "?=").join("\r\n ");
  };
  var btAscii = (s) => trFold(s).replace(/[^a-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || "form";
  function buildEml({ to, subject, body, filename, bytes }) {
    const bnd = "=_ozluk_" + btGuid().replace(/-/g, "").slice(0, 20);
    const bodyB64 = (() => {
      const u = new TextEncoder().encode(String(body).replace(/\r?\n/g, "\r\n"));
      return emlB64Bytes(u);
    })();
    const L = [
      "X-Unsent: 1",
      "To: " + String(to).replace(/[\r\n]+/g, " "),
      "Subject: " + emlHeader(subject),
      "MIME-Version: 1.0",
      `Content-Type: multipart/mixed; boundary="${bnd}"`,
      "",
      "--" + bnd,
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      bodyB64,
      "--" + bnd,
      `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet; name="${filename}"`,
      "Content-Transfer-Encoding: base64",
      `Content-Disposition: attachment; filename="${filename}"`,
      "",
      emlB64Bytes(bytes),
      "--" + bnd + "--",
      ""
    ];
    return new Blob([L.join("\r\n")], { type: "message/rfc822" });
  }
  function mailtoHref({ to, subject, body }) {
    const b = String(body).length > 1400 ? String(body).slice(0, 1400) + "…" : String(body);
    return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(b)}`;
  }
  var InfoFormService = class {
    constructor(ctx) {
      this.c = ctx;
    }
    fileName(person, req) {
      return `Ozluk-Bilgi-Formu_${btAscii(person.sicil_no || "")}${req.tur === "yeni" ? "" : "_" + req.tur}.xlsx`;
    }
    // ---- Excel formu üretimi ----
    async build(person, req) {
      const EJ = window.ExcelJS;
      if (!EJ) throw new Error("Excel motoru yüklenemedi");
      const keys = req.keys, tur = req.tur, set = new Set(keys);
      const wb = new EJ.Workbook();
      wb.creator = "Personel özlük";
      wb.created = new Date();
      const ws = wb.addWorksheet("Form", { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
      ws.columns = [{ width: 36 }, { width: 46 }, { width: 50 }];
      const NAVY = "FF1F3A5F", YEL = "FFFFF7CC", GRY = "FFE8EDF3", thin = { style: "thin", color: { argb: "FF9AA5B1" } }, bd = { top: thin, bottom: thin, left: thin, right: thin };
      const lst = wb.addWorksheet("_listeler");
      lst.state = "veryHidden";
      let listCol = 0;
      ws.getCell("A1").value = tur === "yeni" ? "ÖZLÜK BİLGİ FORMU" : "ÖZLÜK BİLGİ TALEBİ";
      ws.getCell("A1").font = { name: "Calibri", size: 18, bold: true, color: { argb: NAVY } };
      ws.mergeCells("A2:C2");
      ws.getCell("A2").value = tur === "yeni" ? "Lütfen yalnızca SARI hücreleri doldurun. Yıldızlı (*) alanlar zorunludur. Dosya adını değiştirmeyin." : "Lütfen yalnızca SARI hücreleri doldurun. Boş bıraktığınız alanlar değişmeyecektir. Dosya adını değiştirmeyin.";
      ws.getCell("A2").font = { italic: true, color: { argb: "FF555555" } };
      ws.getCell("A2").alignment = { wrapText: true };
      ws.getRow(2).height = 30;
      try {
        const ph = this.c.repo.getPhoto(person.id);
        if (ph && ph.length) {
          ws.getColumn(4).width = 26;
          const png = ph[0] === 137;
          const imgId = wb.addImage({ buffer: ph, extension: png ? "png" : "jpeg" });
          ws.addImage(imgId, { tl: { col: 3.15, row: 0.4 }, ext: { width: 140, height: 187 } });
          ws.getCell("D1").value = "";
        }
      } catch (e) {
        console.warn("Forma fotoğraf eklenemedi", e);
      }
      let r = 4;
      for (const [lab, val] of [["Ad soyad", person.adi_soyadi], ["Sicil no", person.sicil_no], ["E-posta", req.eposta || person.e_mail || ""], ["Son gönderim tarihi", fmtDate(req.son_tarih)], ["Talep türü", BT_TUR[tur]]]) {
        const a = ws.getCell(r, 1), b = ws.getCell(r, 2);
        a.value = lab;
        a.font = { bold: true };
        a.fill = b.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GRY } };
        a.border = b.border = bd;
        b.value = String(val ?? "");
        b.numFmt = "@";
        r++;
      }
      r++;
      const refs = {};
      const tabs0 = [...TABS, ...PLACE_TABS.filter((t) => !TABS.some((x) => x.id === t.id))];
      const known = new Set(tabs0.map((t) => t.id));
      const tabs = [...tabs0, { id: "__x", l: "Ek bilgiler" }];
      const inTab = (f, tab) => tab.id === "__x" ? !known.has(f.tab) : f.tab === tab.id;
      const reqStar = tur === "yeni" ? /* @__PURE__ */ new Set(["tc_kimlik_no", "dogum_tarihi", "gsm_no", "ev_adresi", "acil_durumda"]) : set;
      for (const tab of tabs) {
        const fl = FIELDS.filter((f) => inTab(f, tab) && set.has(f.k));
        if (!fl.length) continue;
        ws.mergeCells(r, 1, r, 3);
        const h = ws.getCell(r, 1);
        h.value = tab.l;
        h.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 12 };
        h.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
        r++;
        for (const f of fl) {
          const a = ws.getCell(r, 1), b = ws.getCell(r, 2), c = ws.getCell(r, 3), star = reqStar.has(f.k);
          a.value = f.l + (star ? " *" : "");
          a.font = { bold: star };
          a.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GRY } };
          a.border = bd;
          a.alignment = { vertical: "top", wrapText: true };
          b.fill = { type: "pattern", pattern: "solid", fgColor: { argb: YEL } };
          b.border = bd;
          b.protection = { locked: false };
          b.alignment = { wrapText: true, vertical: "top" };
          if (tur === "yeni" && !f.s && person[f.k] != null && String(person[f.k]).trim() !== "") {
            const pv = person[f.k];
            if (f.t === "date") {
              const mm = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(pv));
              if (mm) b.value = new Date(Date.UTC(+mm[1], +mm[2] - 1, +mm[3]));
            } else if (f.t === "int" || f.t === "num") b.value = Number(pv);
            else b.value = String(pv);
          }
          const ref = "B" + r, dv = { allowBlank: true, showErrorMessage: true, errorStyle: "stop" };
          let hint = "";
          if (f.t === "date") {
            b.numFmt = "dd.mm.yyyy";
            hint = "gg.aa.yyyy";
            b.dataValidation = { ...dv, type: "date", operator: "between", formulae: [/* @__PURE__ */ new Date(1930, 0, 1), /* @__PURE__ */ new Date(2100, 11, 31)], errorTitle: "Geçersiz tarih", error: "Tarihi gg.aa.yyyy biçiminde girin." };
          } else if (f.t === "int") {
            b.numFmt = "0";
            hint = "Tam sayı";
            b.dataValidation = { ...dv, type: "whole", operator: "between", formulae: [0, 50], errorTitle: "Geçersiz sayı", error: "0 ile 50 arasında bir sayı girin." };
          } else if (f.t === "num") {
            hint = "Sayı";
            b.dataValidation = { ...dv, type: "decimal", operator: "between", formulae: [-1e12, 1e12], errorTitle: "Geçersiz sayı", error: "Sayı girin." };
          } else if (f.t === "select" && f.o?.length) {
            listCol++;
            f.o.forEach((o, i) => {
              lst.getCell(i + 1, listCol).value = o;
            });
            const colL = lst.getColumn(listCol).letter;
            b.numFmt = "@";
            hint = "Listeden seçin";
            b.dataValidation = { ...dv, type: "list", formulae: [`_listeler!$${colL}$1:$${colL}$${f.o.length}`], errorTitle: "Geçersiz seçim", error: "Lütfen listeden seçin." };
          } else {
            b.numFmt = "@";
            if (f.k === "tc_kimlik_no") {
              hint = "11 haneli";
              b.dataValidation = { ...dv, type: "custom", formulae: [`AND(LEN(${ref})=11,ISNUMBER(--${ref}))`], errorTitle: "Geçersiz T.C. kimlik no", error: "11 haneli ve yalnızca rakam olmalıdır." };
            } else if (f.k === "gsm_no") {
              hint = "+90 (5XX) XXX XX XX";
              b.dataValidation = { ...dv, type: "textLength", operator: "greaterThanOrEqual", formulae: [10], errorTitle: "Geçersiz telefon", error: "Telefonu +90 (5XX) XXX XX XX biçiminde girin." };
            } else if (f.k === "e_mail" || f.k === "e_mail_int") {
              hint = "ornek@alanadi.com";
              b.dataValidation = { ...dv, type: "custom", formulae: [`AND(ISNUMBER(FIND("@",${ref})),ISNUMBER(FIND(".",${ref})))`], errorTitle: "Geçersiz e-posta", error: "Geçerli bir e-posta adresi girin." };
            } else hint = f.t === "textarea" ? "Birden fazla satır yazabilirsiniz" : "";
          }
          if (f.s && tur === "yeni") hint = (hint ? hint + " · " : "") + "Hassas bilgi";
          if (tur === "guncelle") {
            const cur = person[f.k];
            hint = f.s ? "Hassas alan — mevcut değer gösterilmez" : "Mevcut: " + (cur == null || String(cur).trim() === "" ? "(boş)" : f.t === "date" ? fmtDate(cur) : String(cur));
          }
          c.value = hint;
          c.font = { italic: true, color: { argb: "FF777777" }, size: 9 };
          c.alignment = { vertical: "top", wrapText: true };
          if (f.t === "textarea") ws.getRow(r).height = 48;
          refs[f.k] = "Form!" + ref;
          r++;
        }
        r++;
      }
      ws.getCell(r, 1).value = "Doldurduktan sonra dosyayı kaydedip bu maile yanıt olarak ekleyin.";
      ws.getCell(r, 1).font = { italic: true, color: { argb: "FF555555" } };
      const m = wb.addWorksheet("_meta");
      m.state = "veryHidden";
      [["form_surumu", BT_FORM_VERSION], ["talep_id", req.talep_id], ["personel_id", String(person.id)], ["sicil", String(person.sicil_no ?? "")], ["tur", tur], ["hazirlanma", btToday()]].forEach(([k, v], i) => {
        m.getCell(i + 1, 1).value = k;
        m.getCell(i + 1, 2).value = v;
      });
      let i = 10;
      for (const [k, ref] of Object.entries(refs)) {
        m.getCell(i, 1).value = "alan:" + k;
        m.getCell(i, 2).value = ref;
        i++;
      }
      await ws.protect("", { selectLockedCells: true, selectUnlockedCells: true, formatColumns: false, formatRows: false });
      return new Uint8Array(await wb.xlsx.writeBuffer());
    }
    // ---- yanıt dosyasını okuma ----
    parse(buf) {
      let wb;
      try {
        wb = XLSX.read(new Uint8Array(buf), { type: "array" });
      } catch {
        throw new Error("Dosya okunamadı (geçerli bir .xlsx değil)");
      }
      const m = wb.Sheets["_meta"], f = wb.Sheets["Form"];
      if (!m || !f) throw new Error("Bu dosya bir özlük bilgi formu değil (form sayfası veya talep bilgisi yok)");
      const rows = XLSX.utils.sheet_to_json(m, { header: 1, raw: true, defval: "" });
      const meta = {}, values = {};
      for (const [k, v] of rows) {
        if (typeof k === "string" && k.startsWith("alan:")) {
          const cell = f[String(v).replace(/^Form!/, "")];
          values[k.slice(5)] = cell ? cell.v : void 0;
        } else if (k) meta[k] = String(v);
      }
      if (!meta.talep_id) throw new Error("Formda talep numarası yok");
      return { meta, values };
    }
    // Talep + değerler -> alan alan karşılaştırma
    inspect(req, values, meta = null) {
      const { repo } = this.c;
      const person = repo.get(req.personel_id);
      if (!person) throw new Error("Talebin personeli bulunamadı (kayıt silinmiş olabilir)");
      const problems = [];
      if (meta) {
        if (String(meta.personel_id) !== String(req.personel_id) || String(meta.sicil) !== String(person.sicil_no ?? "")) problems.push("Formdaki kişi bilgisi talep ile uyuşmuyor");
        if (meta.form_surumu && meta.form_surumu !== BT_FORM_VERSION) problems.push("Form farklı bir sürümle hazırlanmış; alanlar eşleşmeyebilir");
      }
      const rows = [], norm = {};
      for (const key of req.keys) {
        const f = FIELD_MAP[key];
        if (!f) continue;
        const raw = values[key];
        if (raw == null || String(raw).trim() === "") continue;
        let v = null, err = "";
        if (f.t === "date") {
          v = toIso(raw);
          if (!v) err = "Geçersiz tarih (gg.aa.yyyy)";
        } else if (f.t === "int") {
          const n = Number(String(raw).replace(",", "."));
          if (!Number.isInteger(n) || n < 0) err = "Tam sayı olmalı";
          else v = String(n);
        } else if (f.t === "num") {
          const n = Number(String(raw).replace(",", "."));
          if (isNaN(n)) err = "Sayı olmalı";
          else v = String(raw).trim();
        } else if (f.t === "select" && f.o?.length) {
          const hit = f.o.find((o) => trFold(o) === trFold(String(raw).trim()));
          if (!hit) err = "Listede olmayan değer";
          else v = hit;
        } else {
          v = String(raw).trim();
          if (key === "tc_kimlik_no") v = v.replace(/\s+/g, "");
          if (key === "gsm_no") v = fmtPhone(v);
        }
        const old = person[key];
        const oldS = old == null ? "" : String(old);
        rows.push({ key, label: f.l, sens: !!f.s, old: oldS, val: v, err, status: err ? "gecersiz" : oldS === "" ? "yeni" : oldS === String(v) ? "ayni" : "degisiyor" });
        if (!err) norm[key] = v;
      }
      const val = repo.validate({ ...person, ...norm }, person.id);
      for (const e of val.errors) {
        const row = rows.find((x) => x.key === e.k);
        if (row && row.status !== "gecersiz") {
          row.status = "gecersiz";
          row.err = e.msg;
        }
      }
      const warns = val.warnings || [];
      const ignored = Object.keys(values).filter((k) => !req.keys.includes(k) && values[k] != null && String(values[k]).trim() !== "").length;
      return { person, rows, problems, warns, ignored, asked: req.keys.length };
    }
    // Seçilen satırları kayda uygula
    apply(req, rows, selected) {
      const { repo, access, audit, database } = this.c;
      access?.require("edit");
      const use = rows.filter((x) => selected.includes(x.key) && x.status !== "gecersiz" && x.status !== "ayni");
      if (use.some((x) => x.sens) && !access?.can("reveal")) throw new Error("Hassas alanları işlemek için yetkiniz yok");
      const d = {};
      for (const x of use) d[x.key] = x.val;
      const sebep = `Bilgi talebi #${String(req.talep_id).slice(0, 8)}`;
      let n = 0;
      database.tx(() => {
        if (Object.keys(d).length) n = repo.update(req.personel_id, d, { sebep });
        const ok = use.map((x) => x.label), skip = rows.filter((x) => !use.includes(x)).map((x) => x.label);
        database.run("UPDATE bilgi_talepleri SET durum='uygulandi', uygulama_tarih=?, uygulayan=?, yanit=? WHERE id=?", [nowStamp(), audit.who(), JSON.stringify({ uygulanan: ok, atlanan: skip }), req.id]);
        audit.log("Bilgi talebi", `${req.sicil_no} ${req.adi_soyadi} — yanıt uygulandı (${n} değişiklik)`, req.personel_id);
      });
      return n;
    }
    // Outlook taslağı (.eml) ve yedek: mailto
    async draft(person, req) {
      const bytes = await this.build(person, req);
      const mail = this.c.requests.mailFor(person, req);
      const filename = this.fileName(person, req);
      return { bytes, mail, filename, eml: buildEml({ ...mail, filename, bytes }) };
    }
  };
