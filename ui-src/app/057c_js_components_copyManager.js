  // src/js/components/copyManager.js
  // Yönetici ekranı: üretilmiş tüm kullanıcı kopyaları (kapsam, sürüm, son bağlantı, işlem sayısı) ve yeni kopya tanımı
  var CopyManager = class {
    constructor(ctx) {
      this.c = ctx;
    }
    open() {
      this.c.access.require("admin");
      this.m = openModal({ title: "Kullanıcı kopyaları", width: 1280, cls: "fit", content: '<div class="cmroot"></div>', footer: '<button class="btn" data-cm="x" type="button">Kapat</button>' });
      this.root = this.m.body.querySelector(".cmroot");
      this.m.el.addEventListener("click", (e) => this.onClick(e));
      this.m.el.addEventListener("change", (e) => {
        if (e.target.id === "cmLegacy") this.c.copies.setLegacyRule(e.target.checked ? "kapat" : "izin");
      });
      this.render();
    }
    stat(e, seen) {
      if (e.iptal) return ['<span class="tag t-red">İptal</span>', ""];
      const s = seen[e.id];
      if (!s) return ['<span class="tag t-amb">Henüz bağlanmadı</span>', ""];
      if (String(s.kod || "") !== e.kod) return ['<span class="tag t-red">Eski kod (engelli)</span>', ""];
      return ['<span class="tag t-ok">Güncel</span>', ""];
    }
    render() {
      const { copies } = this.c, list = copies.read(), seen = copies.seen();
      const rows = list.map((e) => {
        const s = seen[e.id], a = copies.activity(e.id), [chip] = this.stat(e, seen);
        return `<tr data-id="${esc(e.id)}"><td><b>${esc(e.ad)}</b><div class="muted xs">K-${esc(e.id)}${e.not ? " · " + esc(e.not) : ""}</div></td>
        <td class="sm">${esc(copies.summary(e))}<br><span class="muted xs">Yetkiler: ${esc(copies.permText(e))}</span>${e.sifre ? '<br><span class="tag t-ok">Açılış şifreli</span>' : ""}${e.bosta ? `<br><span class="muted xs">Boşta sınırı: ${e.bosta} dk</span>` : ""}</td>
        <td class="sm">Kod: <b>${esc(e.kod)}</b><br><span class="muted xs">Üretim sürümü: ${esc(e.surum || "-")}</span></td>
        <td>${chip}</td>
        <td class="sm">${s ? `${esc(s.t)}<br><span class="muted xs">${esc(s.k || "—")} · sürüm ${esc(s.v)}</span>` : '<span class="muted">—</span>'}</td>
        <td class="sm">${a.n} günlük<br><span class="muted xs">${a.degisiklik} alan değişikliği${a.son ? "<br>son: " + esc(a.son) : ""}</span></td>
        <td class="cm-act"><button class="btn btn-sm" data-cm="edit" type="button">Düzenle</button> <button class="btn btn-sm" data-cm="dl" type="button">Yeniden indir</button> <button class="btn btn-sm" data-cm="cancel" type="button">${e.iptal ? "Geri aç" : "İptal et"}</button> <button class="btn btn-sm btn-danger" data-cm="del" type="button">Sil</button></td></tr>`;
      }).join("");
      this.root.innerHTML = `<p class="muted sm">Her kopyanın kimliği, kapsamı ve sürüm kuralı <b>veritabanında</b> durur; kopya her açılışta kendi kaydını okur. Burada yaptığınız değişiklik (kapsam, iptal, sürüm kodu) kopyanın <b>bir sonraki açılışında</b> (veya veritabanını yenilediğinde) geçerli olur. Kısıtlar arayüz düzeyindedir; gerçek koruma için klasör izinlerini de ayarlayın.</p>
      <label class="opt"><input type="checkbox" id="cmLegacy" ${copies.legacyRule() === "kapat" ? "checked" : ""}> <b>Sürüm kodu taşımayan (eski) kopyalar hiç açılmasın</b> — “Yöneticiniz ile iletişime geçin” uyarısı gösterilir, personel verisi görünmez</label>
      <div class="flex gap-2 flex-wrap mb-2"><button class="btn btn-primary" data-cm="new" type="button">Yeni kopya tanımla…</button><button class="btn" data-cm="refresh" type="button">Listeyi yenile</button></div>
      ${list.length ? `<table class="cf-t cm-t"><thead><tr><th>Kopya</th><th>Kapsam</th><th>Sürüm kodu</th><th>Durum</th><th>Son bağlantı</th><th>Etkinlik</th><th></th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="muted">Henüz tanımlı kopya yok. “Yeni kopya tanımla…” ile her kullanıcı için ayrı kimlikli kopya üretin.</p>'}
      <p class="muted xs mt-2">“Etkinlik”: kopyanın kimliğiyle ([K-…]) işlem günlüğüne yazılan kayıtlardır. Yetkiler her kopya için “Özel yetkiler” bölümünden seçilir; yedek, ayarlar, organizasyon şeması düzenleme, rol/PIN ve izleri silme hiçbir kopyaya verilemez. Kapsamlı kopyada liste, analiz, veri sağlığı ve talepler yalnızca kapsamdaki personeli gösterir. “Son bağlantı” kopya yazabildiği sürece güncellenir (salt okunur/kapalı kopya yazamaz).</p>`;
    }
    async onClick(e) {
      const b = e.target.closest("[data-cm]");
      if (!b) return;
      const a = b.dataset.cm, id = b.closest("tr")?.dataset.id, { copies } = this.c;
      try {
        if (a === "x") this.m.close();
        else if (a === "new") this.form(null);
        else if (a === "edit") this.form(copies.get(id));
        else if (a === "refresh") this.render();
        else if (a === "dl") {
          copies.download(id);
          this.render();
        } else if (a === "cancel") {
          const x = copies.get(id);
          copies.save({ ...x, iptal: !x.iptal });
          this.render();
        } else if (a === "del") {
          const x = copies.get(id);
          const r = await confirmDialog({ title: "Kopya silinsin mi?", message: `<b>${esc(x.ad)}</b> kaydı silinir. Bu kimlikli dosyayı kullanan kişi bir sonraki açılışta veriye erişemez (kayıt bulunamadı). Geri alınamaz.`, buttons: [{ id: null, label: "Vazgeç" }, { id: "go", label: "Evet, sil", kind: "danger" }] });
          if (r === "go") {
            copies.remove(id);
            this.render();
          }
        }
      } catch (err) {
        console.error(err);
        toast(err.message, "err");
      }
    }
    form(e) {
      const { copies, org, sgroups } = this.c, cur = e || { id: "", ad: "", not: "", units: [], gruplar: [], kod: APP_BUILD, bosta: 20, iptal: false };
      const scoped = cur.units.length || cur.gruplar.length;
      const perms = copies.perms(cur);
      const units = org.size > 0 ? org.flat().map((x) => `<label class="opt" style="padding-left:${x.depth * 18}px"><input type="checkbox" data-u="${x.node.id}" ${cur.units.includes(x.node.id) ? "checked" : ""}> ${esc(x.node.ad)}</label>${x.node.kids.length ? ` <button type="button" class="lnk xs" data-sub="${x.node.id}" style="margin-left:${x.depth * 18 + 24}px">alt dalları da işaretle</button>` : ""}`).join("") : '<p class="muted sm">Organizasyon şeması tanımlı değil.</p>';
      const grs = sgroups.list().map((g) => `<label class="opt"><input type="checkbox" data-g="${esc(g.id)}" ${cur.gruplar.includes(g.id) ? "checked" : ""}> ${esc(g.ad)}${g.aktif ? ' <span class="muted xs">(yalnızca aktifler)</span>' : ""}</label>`).join("") || '<p class="muted sm">Tanımlı durum grubu yok (Ayarlar › Durum grupları).</p>';
      const foot = '<button class="btn" data-f="x" type="button">Vazgeç</button><button class="btn" data-f="save" type="button">Kaydet</button><button class="btn btn-primary" data-f="savedl" type="button">Kaydet ve indir</button>';
      const m = openModal({
        title: e ? "Kopyayı düzenle" : "Yeni kullanıcı kopyası", width: 900, cls: "fitf", footer: foot, onRequestClose: () => m.close(), content: `
        <div class="setrow"><div><b>Kopya adı</b><div class="muted sm">Kime/hangi birime verildiği (örn. “HASC İK”)</div></div><input id="cfAd" class="inp ft-form" style="width:300px" maxlength="60" value="${esc(cur.ad)}"></div>
        <div class="setrow"><div><b>Bağlanılacak klasör yolu</b><div class="muted sm">Yalnızca bilgi: kopya açılınca bağlantı uyarısında gösterilir (tarayıcılar yolu önceden verip otomatik bağlanmaya izin vermez)</div></div><input id="cfKl" class="inp ft-form" style="width:300px" maxlength="200" value="${esc(cur.klasor || "")}" placeholder="\\\\sunucu\\ozluk"></div>
        <div class="setrow"><div><b>Not</b><div class="muted sm">İsteğe bağlı</div></div><input id="cfNot" class="inp ft-form" style="width:300px" maxlength="120" value="${esc(cur.not)}"></div>
        <label class="opt"><input type="checkbox" id="cfScoped" ${scoped ? "checked" : ""}> <b>Kapsamlı kopya:</b> yalnızca seçilen birimlerdeki ve/veya durum gruplarındaki personeli görsün (hangi işlevlerin açık olacağını aşağıdaki “Özel yetkiler”den siz seçersiniz)</label>
        <div id="cfScope" ${scoped ? "" : "hidden"}><div class="grid2"><div><h5 class="sec mt-2">Organizasyon birimleri <span class="muted sm">(yalnızca işaretlediğiniz birim; alt dalları ayrıca işaretleyin)</span></h5><div class="syorg">${units}</div></div><div><h5 class="sec mt-2">Durum grupları</h5><div class="syorg">${grs}</div><p class="muted xs mt-1">Birim ve grup birlikte seçilirse kişi ikisinden birinde yer alıyorsa görünür.</p></div></div></div>
        <h5 class="sec mt-3">Özel yetkiler</h5>
        <p class="muted sm">Bu kopyada hangi işlevler açık olsun? İşaretlemediğiniz işlev kopyada düğmesiyle birlikte kapanır. Hiçbiri işaretli değilse kopya yalnızca görüntüleme yapar. Yedek, ayarlar, organizasyon şeması düzenleme, rol/PIN ve izleri silme hiçbir kopyaya verilemez.</p>
        <div class="syorg" id="cfPerms">${COPY_GRANT.map(([k, l, h]) => `<label class="opt"><input type="checkbox" data-p="${k}" ${perms.includes(k) ? "checked" : ""}> <b>${esc(l)}</b><div class="muted xs" style="margin-left:22px">${esc(h)}</div></label>`).join("")}</div>
        <div class="mt-1"><button type="button" class="lnk xs" data-f="pdef">Varsayılana döndür</button> <span class="muted xs">(kapsamsız: tüm işlevler; kapsamlı: yalnızca düzenleme, hassas alan, toplu düzenleme)</span></div>
        <h5 class="sec mt-3">İkinci güvenlik: açılış şifresi</h5>
        <div class="setrow"><div><b>Açılış şifresi</b><div class="muted sm">İsteğe bağlı. Kopya klasöre bağlandıktan sonra önce sürüm kodu kontrol edilir, ardından bu şifre istenir; ikisi de uyarsa dosya açılır. ${cur.sifre ? "Şu an <b>şifre tanımlı</b>; değiştirmek için yenisini yazın, boş bırakırsanız mevcut korunur." : "Boş bırakırsanız şifre sorulmaz."}</div></div><input id="cfPw" type="text" autocomplete="off" class="inp ft-form" style="width:200px" placeholder="${cur.sifre ? "(değiştirmek için yazın)" : "en az 4 karakter"}"></div>
        ${cur.sifre ? '<label class="opt"><input type="checkbox" id="cfPwDel"> Şifreyi kaldır</label>' : ""}
        <h5 class="sec mt-3">Açık kalma süresi</h5>
        <div class="setrow"><div><b>Boşta kalma sınırı (dakika)</b><div class="muted sm">Bu süre boyunca fare/klavye kullanılmazsa kopya veri erişimini kapatır; kullanıcı “Yeniden aç” der (şifre varsa yeniden sorulur, sürüm kodu ve kayıt tekrar denetlenir). 0 = sınırsız.</div></div><input id="cfIdle" type="number" min="0" max="1440" class="inp ft-form" style="width:100px" value="${cur.bosta ?? 20}"></div>
        <h5 class="sec mt-3">Sürüm kodu (erişim anahtarı)</h5>
        <div class="setrow"><div><b>Sürüm kodu</b><div class="muted sm">Kopya yalnızca dosyasındaki kod buradaki kodla <b>aynıysa</b> veritabanına erişir; eşleşmezse veri görünmez ve “yöneticiniz ile iletişime geçin” uyarısı çıkar. Yeni kopya üretirken kodu değiştirirseniz eski kopyalar çalışmaz.</div></div><input id="cfKod" class="inp ft-form" style="width:200px" value="${esc(cur.kod)}" placeholder="${esc(APP_BUILD)}"></div>
        <div class="errtxt" id="cfErr"></div>` });
      const q = (s) => m.el.querySelector(s);
      m.el.addEventListener("click", (ev) => {
        const sb = ev.target.closest("[data-sub]");
        if (!sb) return;
        for (const id of org.subtreeIds(+sb.dataset.sub)) {
          const cb = m.el.querySelector(`[data-u="${id}"]`);
          if (cb) cb.checked = true;
        }
      });
      let touched = !!e;
      const setPerms = (list) => m.el.querySelectorAll("[data-p]").forEach((x) => x.checked = list.includes(x.dataset.p));
      m.el.querySelector("#cfPerms").addEventListener("change", () => touched = true);
      q("#cfScoped").onchange = (ev) => {
        q("#cfScope").hidden = !ev.target.checked;
        if (!touched) setPerms(copyDefaultPerms(ev.target.checked));
      };
      m.el.addEventListener("click", async (ev) => {
        const f = ev.target.closest("[data-f]")?.dataset.f;
        if (!f) return;
        if (f === "x") return m.close();
        if (f === "pdef") {
          setPerms(copyDefaultPerms(q("#cfScoped").checked));
          return;
        }
        try {
          let sifre = cur.sifre || null;
          const pw = q("#cfPw").value;
          if (q("#cfPwDel")?.checked) sifre = null;
          if (pw) sifre = await copies.makePw(pw);
          const sc = q("#cfScoped").checked;
          const un = sc ? [...m.el.querySelectorAll("[data-u]:checked")].map((x) => +x.dataset.u) : [], gr = sc ? [...m.el.querySelectorAll("[data-g]:checked")].map((x) => x.dataset.g) : [];
          if (sc && !un.length && !gr.length) throw new Error("Kapsamlı kopya için en az bir birim veya durum grubu seçin (ya da kapsamı kapatın)");
          const rec = copies.save({ ...cur, ad: q("#cfAd").value, not: q("#cfNot").value, klasor: q("#cfKl").value, units: un, gruplar: gr, kod: q("#cfKod").value.trim(), sifre, yetkiler: [...m.el.querySelectorAll("[data-p]:checked")].map((x) => x.dataset.p), bosta: +q("#cfIdle").value || 0 });
          m.close();
          if (f === "savedl") copies.download(rec.id);
          this.render();
        } catch (err) {
          q("#cfErr").textContent = err.message;
        }
      });
    }
  };
