  // src/js/services/cardPrint.js
  var b64 = (u8) => {
    let s = "";
    for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768));
    return btoa(s);
  };
  function printCss(css) {
    let st = {};
    try { st = JSON.parse(localStorage.getItem("ozluk_font_settings_v1") || "{}").cikti || {}; } catch {}
    const k = (st.size >= 6 && st.size <= 30 ? st.size : 11) / 11;
    let o = css.replace(/(\d+(?:\.\d+)?)pt/g, (m, n) => +(+n * k).toFixed(2) + "pt");
    if (st.font) o = o.replace('"Segoe UI",Calibri', '"' + String(st.font).replace(/["\\]/g, "") + '","Segoe UI",Calibri');
    return o;
  }
  var CSS = `@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font:11pt/1.35 "Segoe UI",Calibri,Arial,sans-serif;color:#1c2733;margin:0}
.head{display:flex;gap:14px;align-items:center;border-bottom:2px solid #245a97;padding-bottom:10px;margin-bottom:10px}
.head img.ph{width:100px;height:125px;object-fit:cover;border:1px solid #9aa8b8}.head .ph0{width:100px;height:125px;border:1px solid #9aa8b8;display:flex;align-items:center;justify-content:center;font-size:30pt;color:#6b7c93}
.head .nm{font-size:18pt;font-weight:700}.head .sb{color:#4b5b6e;margin-top:3px}.head .lg{margin-left:auto;max-height:60px;max-width:150px}
h2{font-size:11.5pt;margin:12px 0 4px;color:#245a97;border-bottom:1px solid #cdd6e3;padding-bottom:2px;break-after:avoid}
table{width:100%;border-collapse:collapse}td{border:1px solid #d5dce6;padding:3px 7px;vertical-align:top}td.l{width:30%;background:#f3f6fa;color:#4b5b6e}
tr{break-inside:avoid}.wmk{position:fixed;left:0;top:0;width:100%;height:100%;display:flex;align-items:center;justify-content:center;z-index:-1;pointer-events:none}.wmk img{max-width:100%;max-height:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}.ft{margin-top:14px;font-size:9pt;color:#6b7c93;border-top:1px solid #cdd6e3;padding-top:5px}.sens{color:#9b2c2c;font-weight:600}`;
  function cardModel({ rec, photo, logo, org, sensitive, sg = null }) {
    const val = (f) => {
      const v = rec[f.k];
      if (f.k === "bolum" && rec.org_id != null && org?.get(rec.org_id)) return org.pathText(rec.org_id);
      if (v == null || v === "") return "";
      if (f.s && !sensitive) return "••••••";
      return f.t === "date" ? fmtDate(v) : f.k === "gsm_no" ? fmtPhone(v) : String(v);
    };
    const sections = TABS.filter((t) => !t.off && (t.id !== 8 || rec.ayrilis_tarihi)).map((t) => ({ title: t.l, rows: FIELDS.filter((f) => f.tab === t.id && (!sg || sg.shows(f.k, rec))).map((f) => ({ l: f.l, v: val(f), s: !!f.s && sensitive })) })).filter((s) => !sg || s.rows.length);
    const ayr = rec.ayrilis_tarihi ? `Ayrıldı ${fmtDate(rec.ayrilis_tarihi)}` : "Aktif";
    return { name: rec.adi_soyadi || "", sub: [rec.sicil_no && "Sicil " + rec.sicil_no, rec.unvan, val({ k: "bolum" })].filter(Boolean).join("  /  "), ayr, sections, photo, logo, sensitive };
  }
  function cardHtml(m, { who = "", imgSrc = null, word = false, wm = null } = {}) {
    const ph = m.photo ? `<img class="ph" src="${imgSrc || "data:image/jpeg;base64," + b64(m.photo)}" alt="">` : `<div class="ph0">${esc((m.name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join(""))}</div>`;
    const lg = m.logo ? `<img class="lg" src="${m.logo}" alt="">` : "";
    const wmk = !word && wm?.on && m.logo ? `<div class="wmk"><img src="${m.logo}" alt="" style="width:${Math.round(120 * (wm.sz || 100) / 100)}mm;opacity:${(wm.op || 8) / 100}"></div>` : "";
    const body = `${wmk}<div class="head">${ph}<div><div class="nm">${esc(m.name)}</div><div class="sb">${esc(m.sub)}</div><div class="sb">${esc(m.ayr)}</div></div>${lg}</div>
    ${m.sections.map((s) => `<h2>${esc(s.title)}</h2><table>${s.rows.map((r) => `<tr><td class="l">${esc(r.l)}</td><td class="${r.s ? "sens" : ""}">${esc(r.v).replace(/\n/g, "<br>")}</td></tr>`).join("")}</table>`).join("")}
    <div class="ft">Basım: ${(/* @__PURE__ */ new Date()).toLocaleString("tr-TR")}${who ? " — " + esc(who) : ""}${m.sensitive ? " — <b>HASSAS ALANLAR DAHİL</b>" : " — hassas alanlar maskeli"}</div>`;
    return `<!DOCTYPE html><html lang="tr"${word ? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"' : ""}><head><meta charset="utf-8"><title>Özlük kartı — ${esc(m.name)}</title><style>${printCss(CSS)}</style></head><body>${body}</body></html>`;
  }
  function cardsBatchHtml(models, { who = "", wm = null } = {}) {
    const body = models.map((m, i) => {
      const h = cardHtml(m, { who, wm: i ? null : wm });
      return `<section class="pg">${/<body>([\s\S]*)<\/body>/.exec(h)[1]}</section>`;
    }).join("");
    return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Özlük kartları (${models.length})</title><style>${printCss(CSS)}.pg{break-after:page}.pg:last-child{break-after:auto}</style></head><body>${body}</body></html>`;
  }
  function printHtml(html) {
    return new Promise((res) => {
      const f = document.createElement("iframe");
      f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
      f.srcdoc = html;
      f.onload = () => {
        try {
          f.contentWindow.focus();
          f.contentWindow.print();
        } finally {
          setTimeout(() => {
            f.remove();
            res();
          }, 1500);
        }
      };
      document.body.appendChild(f);
    });
  }
  function wordBlob(m, { who = "" } = {}) {
    const parts = [];
    const imgs = [];
    if (m.photo) imgs.push({ cid: "foto", type: "image/jpeg", data: b64(m.photo) });
    const html = cardHtml({ ...m, logo: "" }, { who, imgSrc: m.photo ? "cid:foto" : null, word: true });
    const bnd = "----=_Ozluk_" + Math.random().toString(36).slice(2);
    parts.push(`MIME-Version: 1.0\r
Content-Type: multipart/related; type="text/html"; boundary="${bnd}"\r
\r
--${bnd}\r
Content-Type: text/html; charset="utf-8"\r
Content-Transfer-Encoding: base64\r
Content-Location: file:///kart.html\r
\r
${btoa(unescape(encodeURIComponent(html))).replace(/.{76}/g, "$&\r\n")}\r
`);
    for (const i of imgs) parts.push(`--${bnd}\r
Content-Type: ${i.type}\r
Content-Transfer-Encoding: base64\r
Content-ID: <${i.cid}>\r
Content-Location: cid:${i.cid}\r
\r
${i.data.replace(/.{76}/g, "$&\r\n")}\r
`);
    parts.push(`--${bnd}--\r
`);
    return new Blob([parts.join("")], { type: "message/rfc822" });
  }

