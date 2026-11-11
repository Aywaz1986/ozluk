  // Dilim 9a: Kullanıcılar ve yetkiler ekranı (yalnızca tüm kurum kapsamlı yönetici) + kartta rol rozeti
  var UA_ROL = { yonetici: "Yönetici", ik: "Düzenleyici", goruntuleyici: "Görüntüleyici" };
  var UA_ROLKEY = { yonetici: "yonetici", ik: "duzenleyici", goruntuleyici: "goruntuleyici" };
  var UA_YETKI = [
    ["edit", "Kayıt ekleme ve düzenleme", "Personel, belge ekleme, bilgi talebi, içe aktarma ve toplu düzenleme için gerekli (sunucuda zorunlu)"],
    ["delete", "Silme ve birleştirme", "Kayıt/belge silme, mükerrer birleştirme (sunucuda zorunlu)"],
    ["import", "İçe aktarma", "Excel/CSV içe aktarma ekranı; kayıt yazmak için Düzenleme de gerekir"],
    ["bulk", "Toplu düzenleme", "Seçili kayıtlarda alan değiştirme; Düzenleme de gerekir"],
    ["reveal", "Hassas alan ve belge/yanıt içeriği", "TC, sağlık vb. alanlar ve belge içeriği (belge/yanıt içeriği sunucuda zorunlu)"],
    ["export", "Dışa aktarma", "Hassas olmayan alanlar (yalnızca arayüz)"],
    ["exportSensitive", "Hassas alanlı dışa aktarma", "(yalnızca arayüz)"],
    ["bulkout", "Toplu çıktı", "Rehber, imza föyü, kartlar (yalnızca arayüz)"],
    ["album", "Albüm", "(yalnızca arayüz)"],
    ["log", "İşlem günlüğü ve denetim", "(yalnızca arayüz)"],
    ["onay", "Personel değişikliklerini onaylama", "Personelin kendi kartından gönderdiği değişiklikleri onaylar/reddeder; yalnızca kapsamındaki kişiler; uygulamak için Düzenleme de gerekir (sunucuda zorunlu)"],
    ["org", "Organizasyon, özel alan, belge türü", "Yalnızca kapsamı olmayan kullanıcıda çalışır (sunucuda zorunlu)"],
    ["admin", "Ortak ayarlar", "(sunucuda zorunlu)"],
    ["backup", "Yedekleme", "(yalnızca arayüz)"]
  ];
  var uaTrNorm = (t) => String(t || "").trim().replace(/[İIı]/g, "i").toLowerCase();
  var uaKisa = (h) => uaTrNorm(String(h || "").split("\\").pop());
  ServerMode.prototype._rozetYukle = async function () {
    try {
      const l = await this.b.call("kullaniciRozet");
      this.rozet = new Map(l.map((x) => [uaKisa(x.hesap), x]));
    } catch { this.rozet = new Map(); }
  };
  ServerMode.prototype._rozetBagla = function () {
    this.ctx.kullaniciRozet = (r) => {
      const n = uaTrNorm(r?.kullanici_adi);
      const k = n ? this.rozet?.get(n) : null;
      if (!k) return "";
      const ad = k.aktif ? UA_ROL[k.rol] || k.rol : "Pasif kullanıcı";
      const org = k.kapsam_org_id ? this.ctx.database.get("SELECT ad FROM organizasyon WHERE id=?", [k.kapsam_org_id])?.ad : null;
      const tip = [k.aktif ? "Rol: " + (UA_ROL[k.rol] || k.rol) : "Pasif", "Kapsam: " + (org || "Tüm kurum"), k.ozel ? "Kişiye özel yetki var" : ""].filter(Boolean).join(" · ");
      return ` <span class="badge b-on" style="font-size:11px;vertical-align:middle" title="${esc(tip)}">(${esc(ad.toLocaleUpperCase("tr"))})</span>`;
    };
  };
  ServerMode.prototype._orgSecenek = function (secili) {
    const o = this.ctx.database.all("SELECT id,ad,ust_id FROM organizasyon ORDER BY sira,ad");
    const ch = new Map();
    for (const x of o) { const k = x.ust_id ?? 0; if (!ch.has(k)) ch.set(k, []); ch.get(k).push(x); }
    let s = `<option value="">Tüm kurum</option>`;
    const yaz = (k, d) => { for (const x of ch.get(k) || []) { s += `<option value="${x.id}" ${String(secili) === String(x.id) ? "selected" : ""}>${"  ".repeat(d)}${esc(x.ad)}</option>`; yaz(x.id, d + 1); } };
    yaz(0, 0);
    return s;
  };
  ServerMode.prototype._kapsamSayi = function (orgId) {
    const d = this.ctx.database;
    if (!orgId) return d.get("SELECT COUNT(*) c FROM personeller").c;
    const o = d.all("SELECT id,ust_id FROM organizasyon"), ids = new Set([Number(orgId)]);
    for (let ch = true; ch;) { ch = false; for (const x of o) if (!ids.has(x.id) && ids.has(x.ust_id)) { ids.add(x.id); ch = true; } }
    return d.get(`SELECT COUNT(*) c FROM personeller WHERE org_id IN (${[...ids].join(",")})`).c;
  };
  ServerMode.prototype._kullaniciEkrani = async function () {
    const srv = this;
    let liste;
    try { liste = await this.b.call("kullaniciListe"); } catch (e) { return toast("Kullanıcılar okunamadı: " + (e.message || e), "err"); }
    const orgAd = (id) => id ? this.ctx.database.get("SELECT ad FROM organizasyon WHERE id=?", [id])?.ad || "#" + id : "Tüm kurum";
    const foot = document.createElement("div");
    foot.className = "flex gap-2 justify-end w-full";
    foot.innerHTML = '<button class="btn" data-toplu type="button">Toplu ekle</button><button class="btn btn-primary" data-yeni type="button">+ Kullanıcı ekle</button><button class="btn" data-k type="button">Kapat</button>';
    const m = openModal({ title: "Kullanıcılar ve yetkiler", width: 1000, footer: foot, content: "" });
    const ciz = () => {
      m.body.innerHTML = `<p class="muted sm">Sunucuya bağlanabilen herkes uygulamayı açabilir, ancak yalnızca bu listedeki etkin hesaplar kayıt görür; burada kişinin <b>rolü, kapsamı ve özel yetkileri</b> tanımlanır. Kaydı olmayan kişi bağlansa da hiç kayıt göremez.</p>
      <table class="tbl" style="width:100%"><thead><tr><th>Hesap</th><th>Ad / Özlük kartı</th><th>Rol</th><th>Kapsam</th><th>Özel yetki</th><th>Durum</th><th></th></tr></thead><tbody>${liste.map((k) => {
        const y = k.yetkiler ? JSON.parse(k.yetkiler) : [];
        return `<tr><td>${esc(k.hesap)}</td><td>${esc(k.kisi_adi || k.ad || "")}${k.kisi_adi ? "" : ' <span class="muted sm">(kartı yok)</span>'}</td><td>${esc(UA_ROL[k.rol] || k.rol)}</td><td>${esc(orgAd(k.kapsam_org_id))}</td><td>${y.length ? y.length + " fark" : "—"}</td><td>${k.aktif ? "Etkin" : "<b>Pasif</b>"}</td><td><button class="btn btn-sm" data-d="${k.id}" type="button">Düzenle</button> ${k.rol === "personel" ? "" : `<button class="btn btn-sm" data-pr="${k.id}" type="button" title="Kaydı listeden siler; kişi personel listesinde varsa yalnız Personel yetkisiyle girer">Kaldır</button>`}</td></tr>`;
      }).join("")}</tbody></table>`;
      m.body.querySelectorAll("[data-pr]").forEach((b) => b.onclick = async () => {
        const k = liste.find((x) => x.id === Number(b.dataset.pr));
        if (!k || !confirm(`${k.hesap} kullanıcılar listesinden kaldırılacak (rol, kapsam ve özel yetkiler silinir). Personel listesinde kayıtlıysa yalnız Personel yetkisiyle girer. Onaylıyor musunuz?`)) return;
        try { await srv.b.call("kullaniciKaldir", { hesap: k.hesap }); await yenile(); } catch (e) { toast("Kaldırılamadı: " + (e.message || e), "err"); }
      });
      m.body.querySelectorAll("[data-d]").forEach((b) => b.onclick = () => duzenle(liste.find((x) => x.id === Number(b.dataset.d))));
    };
    const yenile = async () => {
      liste = await srv.b.call("kullaniciListe");
      await srv._rozetYukle();
      ciz();
    };
    const kaydet = async (ops) => {
      try { await srv.b.call("kullaniciYaz", { ops }); await yenile(); toast("Kullanıcı kaydedildi", "ok"); return true; }
      catch (e) { toast("Kaydedilemedi: " + (e.message || e), "err"); return false; }
    };
    // Personel listesi (combobox): kartta "Kullanıcı adı" varsa Windows hesabı ondan, yoksa ad-soyaddan üretilir
    const ALAN = "ASELSAN";
    const kisiler = this.ctx.database.all("SELECT sicil_no, adi_soyadi, kullanici_adi FROM personeller WHERE TRIM(COALESCE(adi_soyadi,''))<>'' ORDER BY adi_soyadi").map((p) => {
      const ku = String(p.kullanici_adi || "").trim().replace(/^.*\\/, "");
      return { etiket: `${p.adi_soyadi} · ${p.sicil_no}`, ad: p.adi_soyadi, hesap: `${ALAN}\\${ku || trFold(p.adi_soyadi).replace(/[^a-z0-9]/g, "")}`, uretildi: !ku };
    });
    const duzenle = (k) => {
      const yeni = !k;
      k = k || { hesap: "", ad: "", rol: "goruntuleyici", kapsam_org_id: null, aktif: true, yetkiler: null };
      const ov = {};
      for (const y of k.yetkiler ? JSON.parse(k.yetkiler) : []) ov[y.kod] = !!y.izin;
      const fo = document.createElement("div");
      fo.className = "flex gap-2 justify-end w-full";
      fo.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-ok type="button">Kaydet</button>';
      const e = openModal({ title: yeni ? "Kullanıcı ekle" : "Kullanıcı düzenle", width: 760, footer: fo, content: `
        <div class="grid" style="grid-template-columns:1fr 1fr;gap:8px">
          <div><label class="fl">Windows hesabı (ALAN\\kullanici)</label><input id="uaH" class="inp" style="width:100%" value="${esc(k.hesap)}" ${yeni ? "" : "readonly"} placeholder="ASELSAN\\ad.soyad"></div>
          <div><label class="fl">Ad soyad ${yeni ? "(personel listesinden seçin veya yazın)" : "(isteğe bağlı)"}</label><input id="uaA" class="inp" style="width:100%" value="${esc(k.ad || "")}" ${yeni ? 'list="uaPL" autocomplete="off" placeholder="Yazarak arayın…"' : ""}>${yeni ? `<datalist id="uaPL">${kisiler.map((p) => `<option value="${esc(p.etiket)}"></option>`).join("")}</datalist>` : ""}</div>
          <div><label class="fl">Rol</label><select id="uaR" class="inp" style="width:100%">${Object.entries(UA_ROL).map(([v, t]) => `<option value="${v}" ${k.rol === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
          <div><label class="fl">Kapsam (seçilen birim ve altı)</label><select id="uaK" class="inp" style="width:100%">${srv._orgSecenek(k.kapsam_org_id)}</select></div>
        </div>
        <label class="mt-2" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="uaE" ${k.aktif ? "checked" : ""}> Etkin (kaldırılırsa kullanıcı hiçbir kayıt göremez)</label>
        <div id="uaOz" class="mt-2 sm"></div>
        <label class="fl mt-2">Yetkiler <span class="muted sm">(rolün varsayılanı işaretli gelir; değiştirdiğiniz kutular kişiye özel olur)</span></label>
        <div id="uaY" style="display:grid;grid-template-columns:1fr 1fr;gap:2px 12px"></div>
        <div id="uaU" class="errtxt" style="margin-top:6px"></div>` });
      const g = (s) => e.el.querySelector(s);
      const varsayilan = (kod) => SRV_PERMS[UA_ROLKEY[g("#uaR").value]].has(kod);
      const ciz2 = () => {
        const kapsam = g("#uaK").value;
        g("#uaOz").innerHTML = `Bu kullanıcı <b>${srv._kapsamSayi(kapsam)}</b> kişilik kayıt kümesini görür${["yonetici", "ik"].includes(g("#uaR").value) || Object.values(ov).some(Boolean) ? "; yazma yetkisi olan işlemler yalnızca bu kümede çalışır" : ""}. Kapsam: <b>${esc(orgAd(kapsam || null))}</b>.`;
        g("#uaY").innerHTML = UA_YETKI.map(([kod, ad, ac]) => {
          const etkin = kod in ov ? ov[kod] : varsayilan(kod);
          const fark = kod in ov && ov[kod] !== varsayilan(kod);
          return `<label title="${esc(ac)}" style="display:flex;gap:6px;align-items:center${fark ? ";font-weight:600" : ""}"><input type="checkbox" data-y="${kod}" ${etkin ? "checked" : ""}> ${esc(ad)}${fark ? (etkin ? " <span class='muted sm'>(+ eklendi)</span>" : " <span class='muted sm'>(− kaldırıldı)</span>") : ""}</label>`;
        }).join("");
        g("#uaY").querySelectorAll("[data-y]").forEach((c) => c.onchange = () => {
          if (c.checked === varsayilan(c.dataset.y)) delete ov[c.dataset.y]; else ov[c.dataset.y] = c.checked;
          ciz2();
        });
        const u = [], et = (kod) => (kod in ov ? ov[kod] : varsayilan(kod));
        if ((et("import") || et("bulk")) && !et("edit")) u.push("İçe aktarma/toplu düzenleme Düzenleme yetkisi olmadan kayıt yazamaz.");
        if (kapsam && (et("org") || et("admin"))) u.push("Organizasyon/özel alan yetkisi kapsamı olan kullanıcıda çalışmaz (tüm kurum gerekir).");
        g("#uaU").innerHTML = u.map(esc).join("<br>");
      };
      g("#uaR").onchange = ciz2;
      g("#uaK").onchange = ciz2;
      ciz2();
      if (yeni) {
        // Personel seçilince Windows hesabı otomatik gelir; elle değiştirilirse artık üzerine yazılmaz
        let elle = false;
        const ipucu = document.createElement("div");
        ipucu.className = "muted sm";
        g("#uaH").parentNode.appendChild(ipucu);
        g("#uaH").addEventListener("input", () => { elle = true; ipucu.textContent = ""; });
        g("#uaA").addEventListener("input", () => {
          const p = kisiler.find((x) => x.etiket === g("#uaA").value);
          if (!p) return;
          g("#uaA").value = p.ad;
          if (!elle) {
            g("#uaH").value = p.hesap;
            ipucu.textContent = p.uretildi ? "Kartta “Kullanıcı adı” boş: hesap ad-soyaddan üretildi, doğru olduğundan emin olun." : "Hesap, kartın “Kullanıcı adı” alanından alındı.";
            ipucu.style.color = p.uretildi ? "#b45309" : "";
          }
          if (liste.some((x) => String(x.hesap).toLowerCase() === p.hesap.toLowerCase())) { ipucu.textContent = "Bu hesap zaten kullanıcı listesinde."; ipucu.style.color = "#b3382c"; }
        });
      }
      fo.querySelector("[data-x]").onclick = () => e.close();
      fo.querySelector("[data-ok]").onclick = async () => {
        const hesap = g("#uaH").value.trim();
        if (!hesap) return toast("Hesap boş olamaz", "warn");
        if (!hesap.includes("\\")) { if (!confirm("Hesap 'ALAN\\kullanici' biçiminde değil. Yine de kaydedilsin mi?")) return; }
        const rol = g("#uaR").value;
        const yetkiler = Object.entries(ov).filter(([kod, v]) => v !== SRV_PERMS[UA_ROLKEY[rol]].has(kod)).map(([kod, izin]) => ({ kod, izin }));
        const kap = g("#uaK").value;
        if (await kaydet([{ hesap, ad: g("#uaA").value.trim() || null, rol, kapsam_org_id: kap ? Number(kap) : null, aktif: g("#uaE").checked, yetkiler }])) e.close();
      };
    };
    const toplu = () => {
      const fo = document.createElement("div");
      fo.className = "flex gap-2 justify-end w-full";
      fo.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-ok type="button">Ekle</button>';
      const e = openModal({ title: "Toplu kullanıcı ekle", width: 640, footer: fo, content: `
        <p class="muted sm">Her satıra bir hesap yazın (isteğe bağlı <code>hesap;ad</code>). Hepsi aynı rol ve kapsamla eklenir; <b>listede zaten olan hesapların rolü ve kapsamı da bu değerlere çekilir</b>, özel yetkilerine dokunulmaz.</p>
        <textarea id="uaT" class="inp" style="width:100%;height:160px" placeholder="ASELSAN\\ad.soyad;Ad Soyad"></textarea>
        <div class="grid" style="grid-template-columns:1fr 1fr;gap:8px"><div><label class="fl">Rol</label><select id="uaR2" class="inp" style="width:100%">${Object.entries(UA_ROL).map(([v, t]) => `<option value="${v}" ${v === "goruntuleyici" ? "selected" : ""}>${t}</option>`).join("")}</select></div>
        <div><label class="fl">Kapsam</label><select id="uaK2" class="inp" style="width:100%">${srv._orgSecenek(null)}</select></div></div>` });
      fo.querySelector("[data-x]").onclick = () => e.close();
      fo.querySelector("[data-ok]").onclick = async () => {
        const satir = e.el.querySelector("#uaT").value.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
        const rol = e.el.querySelector("#uaR2").value, kap = e.el.querySelector("#uaK2").value;
        const ops = satir.map((s) => { const [h, ...a] = s.split(";"); return { hesap: h.trim(), ad: a.join(";").trim() || null, rol, kapsam_org_id: kap ? Number(kap) : null, aktif: true }; });
        if (!ops.length) return toast("Liste boş", "warn");
        if (ops.length > 200) return toast("En çok 200 satır", "warn");
        if (await kaydet(ops)) e.close();
      };
    };
    foot.querySelector("[data-k]").onclick = () => m.close();
    foot.querySelector("[data-yeni]").onclick = () => duzenle(null);
    foot.querySelector("[data-toplu]").onclick = toplu;
    ciz();
  };

  // Asgari uygulama sürümü: bu sürümden eski exe sunucuya bağlanamaz (yalnızca yönetici; çalışan sürümden büyük olamaz)
  ServerMode.prototype._asgariEkrani = async function () {
    let b;
    try { b = await this.b.call("asgariSurumOku"); } catch (e) { return toast("Okunamadı: " + (e.message || e), "err"); }
    const fo = document.createElement("div");
    fo.className = "flex gap-2 justify-end w-full";
    fo.innerHTML = '<button class="btn" data-x type="button">Kapat</button><button class="btn btn-primary" data-ok type="button">Kaydet</button>';
    const m = openModal({ title: "Asgari uygulama sürümü", width: 520, footer: fo, content: `
      <p class="muted sm">Bu sürümden <b>eski</b> exe sunucuya bağlanamaz ve “Güncel exe'yi kullanın” uyarısı alır. Yeni exe'yi herkese dağıttıktan sonra yükseltin.</p>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
        <div><label class="fl">Çalışan sürüm (bu exe)</label><input class="inp" style="width:100%" readonly value="${esc(b.uygulama)}"></div>
        <div><label class="fl">Şema sürümü</label><input class="inp" style="width:100%" readonly value="${esc(b.sema ?? "-")}"></div>
        <div style="grid-column:1/3"><label class="fl">Asgari sürüm (örn. 0.1.25)</label><input id="agS" class="inp" style="width:100%" value="${esc(b.asgari || "")}"></div>
      </div>
      <p class="muted sm" style="margin-top:8px">Çalışan sürümden büyük bir değer girilemez (kendinizi kilitlersiniz). Geri almak için <b>0.0.0</b> yazın.</p>` });
    fo.querySelector("[data-x]").onclick = () => m.close();
    fo.querySelector("[data-ok]").onclick = async () => {
      const v = m.body.querySelector("#agS").value.trim();
      if (!/^\d+(\.\d+){1,3}$/.test(v)) return toast("Sürüm biçimi geçersiz (örn. 0.1.25)", "warn");
      try { await this.b.call("asgariSurumAyarla", { surum: v }); toast("Asgari sürüm kaydedildi: " + v, "ok"); m.close(); }
      catch (e) { toast("Kaydedilemedi: " + (e.message || e), "err"); }
    };
  };

  // Acil kapatma: ayarlar.acil_kapat dolu iken yönetici dışındaki herkes en geç 20 sn içinde oturumdan atılır ve yeni giriş yapamaz.
  ServerMode.prototype._acilEkrani = async function () {
    let ay;
    try { ay = await this.b.call("ayarYukle"); } catch (e) { return toast("Okunamadı: " + (e.message || e), "err"); }
    const mevcut = String((ay.find((x) => x[0] === "acil_kapat") || [])[1] ?? "").trim();
    const fo = document.createElement("div");
    fo.className = "flex gap-2 justify-end w-full";
    fo.innerHTML = '<button class="btn" data-x type="button">Kapat</button>' + (mevcut ? '<button class="btn" data-ac type="button">Kapatmayı kaldır</button>' : '<button class="btn btn-primary" data-kp type="button">Uygulamayı şimdi kapat</button>');
    const m = openModal({ title: "Acil kapatma", width: 560, footer: fo, content: `
      <p class="muted sm">Durum: <b>${mevcut ? "KAPALI (yönetici dışında kimse giremez)" : "Açık"}</b></p>
      <p class="muted sm">Kapatınca açık oturumlar en geç 20 saniye içinde aşağıdaki uyarıyı görüp kapanır; yeni girişler engellenir. Yönetici rolü etkilenmez.</p>
      <label class="fl">Kullanıcılara gösterilecek mesaj</label>
      <textarea id="acM" class="inp" style="width:100%;height:70px" maxlength="300">${esc(mevcut || "Bakım nedeniyle uygulama geçici olarak kapatıldı. Lütfen çalışmanızı bırakın.")}</textarea>` });
    const yaz = async (v, ok) => {
      try { await this.b.call("ayarYaz", { anahtar: "acil_kapat", deger: v, kisisel: false }); toast(ok, "ok"); m.close(); }
      catch (e) { toast("Kaydedilemedi: " + (e.message || e), "err"); }
    };
    fo.querySelector("[data-x]").onclick = () => m.close();
    const kp = fo.querySelector("[data-kp]");
    if (kp) kp.onclick = () => { const v = m.body.querySelector("#acM").value.trim(); if (!v) return toast("Mesaj boş olamaz", "warn"); yaz(v, "Uygulama kapatıldı"); };
    const ac = fo.querySelector("[data-ac]");
    if (ac) ac.onclick = () => yaz(null, "Kapatma kaldırıldı");
  };
