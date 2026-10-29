  // src/js/components/icsExport.js
  // Takvim aktarımı: doğum günü, işe giriş yıldönümü, MSB ve süreli tarih alanlarını .ics (iCalendar) dosyası olarak verir (Outlook / telefon takvimi)
  var icsEsc = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  var icsEnc = new TextEncoder();
  var icsFold = (line) => {
    if (icsEnc.encode(line).length <= 75) return line;
    const enc = icsEnc, out = [];
    let cur = "", n = 0;
    for (const ch of line) {
      const b = enc.encode(ch).length;
      if (n + b > (out.length ? 74 : 75)) {
        out.push(cur);
        cur = "";
        n = 0;
      }
      cur += ch;
      n += b;
    }
    out.push(cur);
    return out.join("\r\n ");
  };
  var icsD = (iso) => iso.replace(/-/g, "");
  var icsAddDay = (iso, n) => {
    const d = new Date(iso + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  var IcsExport = class {
    constructor(ctx) {
      this.c = ctx;
    }
    kinds() {
      const k = [{ id: "dogum", l: "Doğum günleri (her yıl tekrarlanır)", on: true }, { id: "ise", l: "İşe giriş yıldönümleri (her yıl tekrarlanır)", on: true }];
      if (FIELD_MAP.msb_st) k.push({ id: "msb_st", l: `${FIELD_MAP.msb_st.l} — süre bitişi`, on: true });
      for (const f of Object.keys(TAKIP)) if (FIELD_MAP[f]?.t === "date") k.push({ id: f, l: `${FIELD_MAP[f].l} — süre bitişi`, on: true });
      return k;
    }
    // recs: personel kayıtları, ids: seçilen olay türleri → { text, n }
    build(recs, ids) {
      const today = todayIso(), now = (/* @__PURE__ */ new Date()).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""), ev = [];
      const T = (v) => String(v ?? "").trim(), ok = (v) => hcDateOk(T(v)) && T(v) > "1000-01-01" && T(v) < "9998-01-01";
      const alarm = (gun, txt) => gun > 0 ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEsc(txt)}`, `TRIGGER:-P${gun}D`, "END:VALARM"] : [];
      const add = (uid, tarih, ozet, acik, rr, al) => ev.push(["BEGIN:VEVENT", `UID:${uid}@ozluk.local`, `DTSTAMP:${now}`, `DTSTART;VALUE=DATE:${icsD(tarih)}`, `DTEND;VALUE=DATE:${icsD(icsAddDay(tarih, 1))}`, `SUMMARY:${icsEsc(ozet)}`, ...acik ? [`DESCRIPTION:${icsEsc(acik)}`] : [], ...rr ? [`RRULE:${rr}`] : [], "TRANSP:TRANSPARENT", ...al, "END:VEVENT"]);
      for (const r of recs) {
        const kim = `${r.adi_soyadi || ""}`, acik = `Sicil: ${r.sicil_no || ""}${T(r.bolum) ? " — " + T(r.bolum) : ""}`;
        if (ids.has("dogum") && ok(r.dogum_tarihi)) {
          const [y, m, d] = r.dogum_tarihi.split("-");
          add(`dogum-${r.id}`, r.dogum_tarihi, `Doğum günü: ${kim}`, acik, m === "02" && d === "29" ? "FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1" : "FREQ=YEARLY", alarm(RULES.icsAlarmYil, `Doğum günü: ${kim}`));
        }
        if (ids.has("ise") && ok(r.ise_baslama_tarihi)) {
          const [y, m, d] = r.ise_baslama_tarihi.split("-"), ny = +y + 1, leap = ny % 4 === 0 && (ny % 100 !== 0 || ny % 400 === 0), first = `${ny}-${m}-${m === "02" && d === "29" && !leap ? "28" : d}`;
          add(`ise-${r.id}`, first, `İşe giriş yıldönümü: ${kim}`, acik, m === "02" && d === "29" ? "FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1" : "FREQ=YEARLY", alarm(RULES.icsAlarmYil, `İşe giriş yıldönümü: ${kim}`));
        }
        for (const k of ids) {
          if (k === "dogum" || k === "ise" || !FIELD_MAP[k] || !ok(r[k]) || r[k] < today) continue;
          add(`${k}-${r.id}`, r[k], `${FIELD_MAP[k].l} bitiyor: ${kim}`, acik, "", alarm(RULES.icsAlarmSure, `${FIELD_MAP[k].l} süresi doluyor: ${kim}`));
        }
      }
      const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Ozluk Bilgi Ekrani//TR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Özlük takvimi", ...ev.flat(), "END:VCALENDAR"];
      return { text: lines.map(icsFold).join("\r\n") + "\r\n", n: ev.length };
    }
    // Ayarlar › Takvim aktarımı sekmesi (satır içi)
    mount(host) {
      this.host = host;
      const kinds = this.kinds(), canAdm = this.c.access.can("admin");
      const num = (id, v, hi) => `<input type="number" id="${id}" class="inp ft-form" style="width:70px" min="0" max="${hi}" value="${v}" ${canAdm ? "" : "disabled"}>`;
      host.innerHTML = `<section><h4 class="sec ft-baslik">Takvim aktarımı (.ics)</h4>
      <p class="muted sm">Doğum günü, işe giriş yıldönümü, MSB ve süreli tarih alanlarını Outlook veya telefon takvimine aktarılabilir <b>.ics</b> dosyası olarak verir. Doğum tarihi hassas veri sayılır; her aktarım işlem günlüğüne yazılır.</p>
      <div class="setrow"><div><b>Doğum günü / yıldönümü uyarısı (gün önce)</b><div class="muted sm">0 yazarsanız uyarı eklenmez.</div></div>${num("icsY", RULES.icsAlarmYil, 60)}</div>
      <div class="setrow"><div><b>Süre bitişi uyarısı (gün önce)</b><div class="muted sm">MSB ve süreli tarih alanları için; 0 = uyarı yok.</div></div>${num("icsS", RULES.icsAlarmSure, 365)}</div>
      <div class="expgrid ft-form mt-2"><fieldset><legend class="fl">Takvime eklenecekler</legend>${kinds.map((k) => `<label class="opt"><input type="checkbox" data-ik="${esc(k.id)}" ${k.on ? "checked" : ""}> ${esc(k.l)}</label>`).join("")}</fieldset>
      <fieldset><legend class="fl">Kapsam</legend><label class="opt"><input type="radio" name="icsScope" value="aktif" checked> Aktif personel</label><label class="opt"><input type="radio" name="icsScope" value="liste"> Ekrandaki filtreli liste</label></fieldset></div>
      <div class="mt-2"><button class="btn btn-primary" type="button" data-ics="go">.ics dosyası oluştur</button></div>
      <p class="muted sm mt-2">Outlook’ta: Dosya › Aç ve Dışarı Aktar › İçeri/Dışarı Aktar › iCalendar. Aynı dosyayı tekrar aktarırsanız olaylar aynı kimlikle gelir; takvim uygulamanıza göre güncellenir veya çoğalabilir.</p></section>`;
      host.addEventListener("click", (e) => {
        if (e.target.closest("[data-ics=go]")) this.run();
      });
      host.addEventListener("change", (e) => {
        if (e.target.id !== "icsY" && e.target.id !== "icsS") return;
        try {
          const v = this.c.rules.save({ icsAlarmYil: host.querySelector("#icsY").value, icsAlarmSure: host.querySelector("#icsS").value });
          host.querySelector("#icsY").value = v.icsAlarmYil;
          host.querySelector("#icsS").value = v.icsAlarmSure;
        } catch (e2) {
          toast(e2.message, "err");
        }
      });
    }
    run() {
      try {
        this.c.access.require("reveal");
      } catch (e) {
        return toast(e.message, "err");
      }
      const store = this.c.store, host = this.host;
      const ids = new Set([...host.querySelectorAll("[data-ik]:checked")].map((x) => x.dataset.ik));
      if (!ids.size) return toast("En az bir tür seçin", "warn");
      const sc = host.querySelector("[name=icsScope]:checked").value;
      const recs = sc === "liste" ? this.c.repo.listAll({ ...store.get("filters"), q: store.get("query") }) : this.c.repo.listAll({ durum: "aktif" });
      const r = this.build(recs, ids);
      if (!r.n) return toast("Seçimlere uyan tarih bulunamadı", "warn");
      const name = `ozluk_takvim_${fileStamp()}.ics`;
      download(new Blob([r.text], { type: "text/calendar;charset=utf-8" }), name);
      this.c.audit.log("Dışa aktarma", `Takvim (.ics): ${r.n} olay, ${recs.length} kayıt (${[...ids].join(", ")})`);
      toast(`${r.n} olay içeren takvim dosyası indirildi`);
    }
  };
