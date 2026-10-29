  // src/js/services/auditReport.js
  var hdr = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "1F4E79" } }, alignment: { vertical: "center", wrapText: true } };
  var sheet = (XL, head, rows, widths) => {
    const ws = XL.utils.aoa_to_sheet([head, ...rows]);
    head.forEach((_, c) => {
      const a = XL.utils.encode_cell({ r: 0, c });
      if (ws[a]) ws[a].s = hdr;
    });
    ws["!cols"] = widths.map((w) => ({ wch: w }));
    ws["!freeze"] = { xSplit: 0, ySplit: 1 };
    ws["!autofilter"] = { ref: ws["!ref"] };
    return ws;
  };
  var cut = (v) => {
    const t = String(v ?? "");
    return t.length > 1e3 ? t.slice(0, 1e3) + "…" : t;
  };
  function buildAuditReport(audit, { from, to }) {
    const XL = globalThis.XLSX;
    if (!XL) throw new Error("Excel kütüphanesi yüklenemedi");
    const { deg, log } = audit.range({ from, to });
    const who = (r) => r.kullanici || "(belirtilmemiş)";
    const degRows = deg.map((r) => [
      r.tarih_saat,
      who(r),
      r.sicil_no,
      r.adi_soyadi,
      r.islem,
      r.alan,
      r.islem === "silme" ? "(silinen kaydın içeriği rapora alınmadı)" : cut(r.eski_deger),
      cut(r.yeni_deger),
      r.sebep || ""
    ]);
    const logRows = log.map((r) => [r.tarih_saat, who(r), r.islem_turu, r.aciklama]);
    const cnt = (list, f) => {
      const m = /* @__PURE__ */ new Map();
      for (const r of list) {
        const k = f(r);
        m.set(k, (m.get(k) || 0) + 1);
      }
      return [...m].sort((a, b) => b[1] - a[1]);
    };
    const wb = XL.utils.book_new();
    const sum = [
      ["Denetim raporu"],
      ["Dönem", `${fmtDate(from)} – ${fmtDate(to)}`],
      ["Oluşturulma", nowStamp()],
      ["Alan değişikliği sayısı", deg.length],
      ["İşlem günlüğü kaydı sayısı", log.length],
      [],
      ["Kullanıcıya göre alan değişiklikleri", "Adet"],
      ...cnt(deg, who),
      [],
      ["İşlem türüne göre", "Adet"],
      ...cnt(deg, (r) => r.islem),
      [],
      ["Günlük türüne göre", "Adet"],
      ...cnt(log, (r) => r.islem_turu)
    ];
    const ws0 = XL.utils.aoa_to_sheet(sum);
    ws0["!cols"] = [{ wch: 38 }, { wch: 30 }];
    ws0.A1.s = { font: { bold: true, sz: 14 } };
    XL.utils.book_append_sheet(wb, ws0, "Özet");
    XL.utils.book_append_sheet(wb, sheet(XL, ["Tarih", "Kullanıcı", "Sicil", "Personel", "İşlem", "Alan", "Eski değer", "Yeni değer", "Sebep"], degRows, [19, 24, 10, 26, 12, 22, 34, 34, 24]), "Değişiklikler");
    XL.utils.book_append_sheet(wb, sheet(XL, ["Tarih", "Kullanıcı", "Tür", "Açıklama"], logRows, [19, 24, 18, 80]), "İşlem günlüğü");
    const bytes = XL.write(wb, { type: "array", bookType: "xlsx" });
    return { blob: new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), deg: deg.length, log: log.length, name: `denetim_raporu_${from}_${to}_${fileStamp()}.xlsx` };
  }
  var saveAuditReport = (audit, range) => {
    const r = buildAuditReport(audit, range);
    download(r.blob, r.name);
    audit.log("Dışa aktarma", `Denetim raporu: ${range.from} – ${range.to} (${r.deg} değişiklik, ${r.log} günlük kaydı)`);
    return r;
  };

