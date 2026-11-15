  // src/js/components/topbar.js
  var Topbar = class {
    constructor(ctx) {
      this.c = ctx;
      const { store, bus } = ctx;
      this.q = document.getElementById("quick");
      this.q.addEventListener("input", debounce(() => {
        store.set({ query: this.q.value.trim(), view: "liste", page: 1 });
      }, 200));
      store.bus.on("state:query", (v) => {
        if (this.q.value.trim() !== v) this.q.value = v;
      });
      for (const id of ["connect", "import", "export", "bulkout", "backups", "health", "listekontrol", "log", "settings"]) document.getElementById("b_" + id).addEventListener("click", () => bus.emit("ui:" + id));
      if (USER_COPY) document.getElementById("b_settings").textContent = "Aa Yazı ayarları";
      document.querySelectorAll("[data-nav]").forEach((b) => b.addEventListener("click", () => store.set({ view: b.dataset.nav })));
      document.getElementById("b_lock").addEventListener("click", () => ctx.access.lock());
      bus.on("state", () => this.render());
      bus.on("db:changed", () => this.render());
      bus.on("degisiklik:changed", () => this.render());
      this.render();
    }
    // Kapalı kopya: ekranın ortasında geniş uyarı; arkadaki tüm düğmeler/alanlar kilitlenir (inert)
    copyLock(msg) {
      let el = document.getElementById("copyLock");
      if (!msg) {
        if (el) {
          el.remove();
          for (const n of [...document.body.children]) n.removeAttribute("inert");
        }
        return;
      }
      if (!el) {
        el = document.createElement("div");
        el.id = "copyLock";
        el.setAttribute("role", "alertdialog");
        el.setAttribute("aria-modal", "true");
        el.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.88);display:flex;align-items:center;justify-content:center;padding:24px";
        el.innerHTML = '<div style="background:#fff;border-top:10px solid #b91c1c;border-radius:12px;max-width:880px;width:90%;padding:44px 52px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.5)"><div style="font-size:56px;line-height:1">⛔</div><h2 style="font-size:30px;font-weight:700;color:#b91c1c;margin:14px 0 18px">Kopya kapalı</h2><p id="copyLockMsg" style="font-size:20px;line-height:1.5;color:#1e293b"></p><p style="margin-top:22px;font-size:16px;color:#475569">Personel verilerine erişim engellendi. <b>Yöneticiniz ile iletişime geçin.</b></p></div>';
        document.body.appendChild(el);
      }
      el.querySelector("#copyLockMsg").textContent = msg;
      for (const n of [...document.body.children]) if (n !== el) n.setAttribute("inert", "");
      document.querySelectorAll(".modal-wrap").forEach((m) => m.remove());
    }
    // Kullanıcı kopyası klasöre bağlanana kadar: ortada büyük uyarı, arkadaki her şey kilitli
    connectGate(on, fs) {
      let el = document.getElementById("connectGate");
      if (!on) {
        if (el) {
          el.remove();
          for (const n of [...document.body.children]) n.removeAttribute("inert");
        }
        return;
      }
      const s = (k) => this.c.store.get(k), can = fs.supported && !fs.inIframe;
      const html = `<div style="background:#fff;border-top:10px solid #1d4ed8;border-radius:12px;max-width:880px;width:90%;padding:44px 52px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.5)"><div style="font-size:56px;line-height:1">📁</div><h2 style="font-size:30px;font-weight:700;color:#1d4ed8;margin:14px 0 18px">Klasöre bağlanın</h2>
        ${!can ? `<p style="font-size:20px;line-height:1.5;color:#1e293b">${fs.inIframe ? "Araç başka bir sayfanın içinde açılmış; ayrı bir sekmede açın." : "Bu tarayıcı klasör erişimini desteklemiyor (Edge veya Chrome gerekir)."}</p>` : `${COPY?.klasor ? `<p style="font-size:18px;color:#475569">Bağlanılacak klasör:</p><p style="font-size:26px;font-weight:700;color:#0f172a;word-break:break-all;margin:6px 0 14px">${esc(COPY.klasor)}</p>` : ""}
        <p style="font-size:18px;line-height:1.5;color:#1e293b">Devam etmek için aşağıdaki düğmeye basın ve ${COPY?.klasor ? "bu klasörü" : "ortak veri klasörünü"} seçin. Klasöre bağlanana kadar diğer işlemler kapalıdır.</p>
        <div style="margin-top:26px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap">${s("pendingHandle") ? `<button class="btn btn-primary" style="font-size:18px;padding:12px 26px" data-b="resume" type="button">Önceki klasöre bağlan (${esc(s("pendingName"))})</button>` : ""}<button class="btn ${s("pendingHandle") ? "" : "btn-primary"}" style="font-size:18px;padding:12px 26px" data-b="connect" type="button">Klasöre bağlan</button></div>`}</div>`;
      if (!el) {
        el = document.createElement("div");
        el.id = "connectGate";
        el.setAttribute("role", "alertdialog");
        el.setAttribute("aria-modal", "true");
        el.style.cssText = "position:fixed;inset:0;z-index:40;background:rgba(15,23,42,.88);display:flex;align-items:center;justify-content:center;padding:24px";
        document.body.appendChild(el);
      }
      if (el.dataset.k !== html) {
        el.innerHTML = html;
        el.dataset.k = html;
      }
      for (const n of [...document.body.children]) if (n !== el && n.id !== "modalRoot" && n.id !== "toastRoot") n.setAttribute("inert", "");
    }
    // Kopya açılış şifresi: sürüm kodu eşleştikten sonra istenir; doğrulanana kadar veri ve düğmeler kapalı
    authGate(on) {
      let el = document.getElementById("copyAuth");
      if (!on) {
        if (el) {
          el.remove();
          for (const n of [...document.body.children]) n.removeAttribute("inert");
        }
        return;
      }
      if (!el) {
        el = document.createElement("div");
        el.id = "copyAuth";
        el.setAttribute("role", "alertdialog");
        el.setAttribute("aria-modal", "true");
        el.style.cssText = "position:fixed;inset:0;z-index:40;background:rgba(15,23,42,.9);display:flex;align-items:center;justify-content:center;padding:24px";
        el.innerHTML = '<form style="background:#fff;border-top:10px solid #1d4ed8;border-radius:12px;max-width:640px;width:90%;padding:40px 48px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.5)"><div style="font-size:52px;line-height:1">🔒</div><h2 style="font-size:28px;font-weight:700;color:#1d4ed8;margin:12px 0 10px">Kullanıcı şifresi</h2><p style="font-size:17px;color:#334155;margin-bottom:18px">Bu kopyayı açmak için yöneticinizin verdiği şifreyi girin.</p><input id="caPw" type="password" autocomplete="off" class="inp" style="width:100%;font-size:20px;padding:10px 14px;text-align:center"><div id="caErr" style="color:#b91c1c;min-height:24px;margin-top:8px;font-size:15px"></div><button type="submit" class="btn btn-primary" style="font-size:18px;padding:10px 32px;margin-top:8px">Aç</button></form>';
        document.body.appendChild(el);
        el.querySelector("form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const pw = el.querySelector("#caPw"), er = el.querySelector("#caErr");
          try {
            await this.c.copies.unlock(pw.value);
          } catch (err) {
            er.textContent = err.message;
            pw.value = "";
            pw.focus();
          }
        });
        setTimeout(() => el.querySelector("#caPw")?.focus(), 30);
      }
      for (const n of [...document.body.children]) if (n !== el && n.id !== "toastRoot") n.setAttribute("inert", "");
    }
    // Boşta kalma sınırı dolduğunda: veri erişimi kapalı, tek düğme "Yeniden aç"
    idleGate(on, min) {
      let el = document.getElementById("copyIdle");
      if (!on) {
        if (el) {
          el.remove();
          for (const n of [...document.body.children]) n.removeAttribute("inert");
        }
        return;
      }
      if (!el) {
        el = document.createElement("div");
        el.id = "copyIdle";
        el.setAttribute("role", "alertdialog");
        el.setAttribute("aria-modal", "true");
        el.style.cssText = "position:fixed;inset:0;z-index:40;background:rgba(15,23,42,.92);display:flex;align-items:center;justify-content:center;padding:24px";
        el.innerHTML = `<div style="background:#fff;border-top:10px solid #b45309;border-radius:12px;max-width:760px;width:90%;padding:44px 52px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.5)"><div style="font-size:56px;line-height:1">⏱️</div><h2 style="font-size:30px;font-weight:700;color:#b45309;margin:14px 0 14px">Oturum süresi doldu</h2><p style="font-size:19px;line-height:1.5;color:#1e293b"><span data-m></span> dakika işlem yapılmadığı için veri erişimi güvenlik amacıyla kapatıldı.</p><button type="button" class="btn btn-primary" data-resume style="font-size:18px;padding:12px 32px;margin-top:24px">Yeniden aç</button></div>`;
        document.body.appendChild(el);
        el.querySelector("[data-resume]").addEventListener("click", async (e) => {
          e.target.disabled = true;
          try {
            await this.c.copies.resume();
          } finally {
            e.target.disabled = false;
          }
        });
      }
      el.querySelector("[data-m]").textContent = min;
      for (const n of [...document.body.children]) if (n !== el && n.id !== "modalRoot" && n.id !== "toastRoot") n.setAttribute("inert", "");
    }
    render() {
      const { store, fileStore: fs } = this.c;
      const s = (key) => store.get(key);
      document.querySelectorAll("[data-nav]").forEach((b) => b.setAttribute("aria-current", b.dataset.nav === s("view") ? "page" : "false"));
      const st = s("saveState");
      const pill = document.getElementById("pill");
      const map = { idle: ["Bellekte, kaydedilmiyor", "p-amb"], pending: ["Kaydedilecek…", "p-blue"], saving: ["Kaydediliyor…", "p-yel"], saved: ["Kayıtlı", "p-ok"], error: ["Kaydedilemiyor", "p-red"] };
      const [txt, cls] = s("connected") ? map[st] || map.saved : map.idle;
      pill.className = "pill " + cls;
      pill.textContent = s("connected") ? `${s("folderName")}: ${txt}` : txt;
      document.getElementById("b_connect").textContent = s("connected") ? "Klasörü değiştir" : "Klasöre bağlan";
      const lk = document.getElementById("b_lock");
      lk.hidden = USER_COPY || !s("rolesOn");
      lk.textContent = "🔒 Kilitle (" + ({ yonetici: "Yönetici", duzenleyici: "Düzenleyici", goruntuleyici: "Görüntüleyici" }[s("role")] || "") + ")";
      const nb = document.getElementById("navcount");
      if (nb) nb.textContent = s("dbCount") ?? "";
      const tb = document.getElementById("talepcount");
      if (tb) {
        // Kırmızı: ilgilenilmesi gereken (yanıt gelen + süresi geçen). Yalnızca bekleyen talep varsa turuncu rozet açık talep sayısını gösterir.
        let n = 0, w = 0;
        try {
          const q = this.c.requests.counts();
          n = q.yanit + q.gec;
          w = q.gonderildi;
          if (this.c.degisiklik && this.c.access.can("onay")) n += this.c.degisiklik.bekleyen().length;
        } catch {
        }
        tb.textContent = n || w;
        tb.hidden = !(n || w);
        tb.classList.toggle("navwait", !n && w > 0);
        tb.title = n ? `${n} talep ilgi bekliyor (yanıt gelen / süresi geçen)` : w ? `${w} açık talep yanıt bekliyor` : "";
      }
      this.copyLock(USER_COPY ? s("copyBlocked") : "");
      this.idleGate(USER_COPY && !s("copyBlocked") && s("copyIdle"), s("copyIdleMin"));
      this.authGate(USER_COPY && !s("copyBlocked") && s("copyAuth"));
      this.connectGate(USER_COPY && !s("connected") && !s("copyBlocked"), fs);
      const bn = document.getElementById("banner");
      let html = "";
      if (USER_COPY && s("copyBlocked")) html = `<div class="banner b-red" role="alert"><span><b>Kopya kapalı:</b> ${esc(s("copyBlocked"))}</span></div>`;
      else if (USER_COPY && s("tooOld")) html = '<div class="banner b-red" role="alert"><span><b>Bu kopya eski:</b> veritabanı daha yeni bir sürüm istiyor. Kayıt yazma kapalı; yöneticiden yeni kullanıcı kopyası isteyin ve masaüstündeki dosyayı onunla değiştirin.</span></div>';
      else if (USER_COPY && s("copyWarn")) html = `<div class="banner b-amb" role="status"><span><b>Sürüm uyarısı:</b> ${esc(s("copyWarn"))}</span></div>`;
      else if (st === "error" && s("connected")) html = `<div class="banner b-red" role="alert"><span><b>Kaydedilemedi:</b> ${esc(s("saveError"))}. Değişiklikler bellekte duruyor; 15 saniyede bir otomatik denenir. Sekmeyi kapatmayın.</span><span class="flex gap-2"><button class="btn btn-sm" data-b="retry" type="button">Şimdi tekrar dene</button><button class="btn btn-sm" data-b="rebind" type="button">Klasörü yeniden bağla</button></span></div>`;
      else if (!s("connected") && USER_COPY) html = "";
      else if (!s("connected") && !globalThis.chrome?.webview) {
        if (!fs.supported) html = '<div class="banner b-amb" role="status"><span>Bu tarayıcı klasör erişimini desteklemiyor (Edge veya Chrome gerekir). Veriler yalnızca bellekte tutulur; çıkmadan önce Dışa aktar › SQLite ile kaydedin.</span></div>';
        else if (fs.inIframe) html = '<div class="banner b-amb" role="status"><span>Araç başka bir sayfanın içinde (iframe) açılmış; klasör bağlantısı bu modda engellenir. Aracı ayrı bir sekmede açın. Şu an veriler yalnızca bellekte tutulur.</span></div>';
        else html = `<div class="banner b-amb" role="status"><span>${USER_COPY && COPY?.klasor ? `Bağlanılacak klasör: <b>${esc(COPY.klasor)}</b> (“Klasöre bağlan”a basıp bu klasörü seçin; sonraki açılışlarda tarayıcı hatırlar). ` : ""}Veritabanı bir klasöre bağlı değil. Bağlanınca <b>ozluk.db</b> dosyası otomatik oluşturulur ve her değişiklik ona yazılır. Bağlanmazsanız veriler sayfa kapanınca kaybolur.</span><span class="flex gap-2">${s("pendingHandle") ? `<button class="btn btn-sm btn-primary" data-b="resume" type="button">Önceki klasöre bağlan (${esc(s("pendingName"))})</button>` : ""}<button class="btn btn-sm ${s("pendingHandle") ? "" : "btn-primary"}" data-b="connect" type="button">Klasöre bağlan</button></span></div>`;
      }
      bn.innerHTML = html;
      bn.classList.toggle("hidden", !html);
    }
  };

