  // src/js/serverMode.js — SQL Server modu (Dilim 4): bağlantı ekranı, veriyi bellek tablosuna yükleme, salt okunur
  // Yalnızca WebView2 içinde (köprü varsa) etkindir; tarayıcıda eski dosya akışı aynen çalışır.
  var ServerBridge = class {
    constructor() {
      this.seq = 0;
      this.pend = new Map();
      globalThis.chrome.webview.addEventListener("message", (e) => {
        const m = e.data, p = this.pend.get(m.id);
        if (!p) return;
        this.pend.delete(m.id);
        if (m.ok) p.res(m.data);
        else {
          const err = new Error(m.error || "Hata");
          err.code = m.code;
          p.rej(err);
        }
      });
    }
    call(cmd, args = {}) {
      return new Promise((res, rej) => {
        const id = ++this.seq;
        this.pend.set(id, { res, rej });
        globalThis.chrome.webview.postMessage({ id, cmd, args });
      });
    }
  };
  // Dilim 4: yalnızca okuma yetkileri (yazma, silme, içe aktarma, yedek, organizasyon, yönetim kapalı)
  var SRV_PERMS = {
    yonetici: /* @__PURE__ */ new Set(["reveal", "exportSensitive", "export", "bulkout", "album", "log"]),
    duzenleyici: /* @__PURE__ */ new Set(["reveal", "export", "bulkout", "album", "log"]),
    goruntuleyici: /* @__PURE__ */ new Set(["export", "bulkout", "album", "log"])
  };
  var SRV_ROLE = { yonetici: "yonetici", ik: "duzenleyici", goruntuleyici: "goruntuleyici" };
  var ServerMode = class {
    static available() {
      return !!globalThis.chrome?.webview && !/[?&]dosya\b/.test(location.search);
    }
    constructor(ctx) {
      this.ctx = ctx;
      this.b = new ServerBridge();
      this.me = null;
      this.fp = null;
      this.timer = 0;
    }
    _css() {
      if (document.getElementById("srvCss")) return;
      document.head.insertAdjacentHTML("beforeend", `<style id="srvCss">
#srvOv{position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.72);display:flex;align-items:center;justify-content:center;font-family:inherit}
#srvOv .box{background:#fff;color:#0f172a;border-radius:12px;padding:22px 24px;width:min(460px,92vw);box-shadow:0 20px 60px rgba(0,0,0,.35)}
#srvOv h2{margin:0 0 4px;font-size:18px}#srvOv p{margin:0 0 12px;color:#475569;font-size:13px}
#srvOv label{display:block;font-size:12px;color:#475569;margin:8px 0 2px}
#srvOv input[type=text],#srvOv input[type=password]{width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid #cbd5e1;border-radius:6px;font-size:14px}
#srvOv .chk{display:flex;gap:6px;align-items:center;margin-top:8px;font-size:13px}
#srvOv button{margin-top:14px;padding:8px 16px;border:0;border-radius:6px;background:#0f766e;color:#fff;font-size:14px;cursor:pointer}
#srvOv button:disabled{opacity:.5;cursor:wait}
#srvOv .err{color:#b91c1c;font-size:13px;margin-top:10px;white-space:pre-wrap}#srvOv .inf{color:#0f766e;font-size:13px;margin-top:10px}
#srvBar{position:fixed;left:10px;bottom:10px;z-index:9000;background:#0f172a;color:#e2e8f0;border-radius:999px;padding:5px 12px;font-size:12px;display:flex;gap:10px;align-items:center;box-shadow:0 4px 14px rgba(0,0,0,.3)}
#srvBar b{color:#5eead4}#srvBar button{background:#334155;color:#fff;border:0;border-radius:999px;padding:2px 10px;cursor:pointer;font-size:12px}
#srvBar.yeni button{background:#f59e0b;color:#111}
body.srv #banner,body.srv #b_connect,body.srv #b_backups,body.srv #pill,body.srv [data-act=new],body.srv [data-act=import],body.srv [data-act=edit],body.srv [data-act=rmphoto],body.srv [data-act=del],body.srv [data-act=depart]{display:none!important}
</style>`);
    }
    async open(mesaj = "") {
      this._css();
      let saved = null;
      try { saved = await this.b.call("loadConn"); } catch { }
      document.getElementById("srvOv")?.remove();
      const v = (k, d = "") => esc(saved?.[k] ?? d);
      document.body.insertAdjacentHTML("beforeend", `<div id="srvOv"><div class="box">
<h2>SQL Server'a bağlan</h2><p>Personel verisi sunucudan okunur. Yetkiniz Windows hesabınızdan belirlenir.</p>
<label>Sunucu (örn. toka03,50959)</label><input type="text" id="srvS" value="${v("Server")}">
<label>Veritabanı</label><input type="text" id="srvD" value="${v("Database", "SST_Ozluk")}">
<div class="chk"><input type="checkbox" id="srvW" ${saved && !saved.WindowsAuth ? "" : "checked"}><label for="srvW" style="margin:0">Windows kimliği (önerilir)</label></div>
<div id="srvSql" style="display:none"><label>Kullanıcı</label><input type="text" id="srvU" value="${v("User")}"><label>Parola</label><input type="password" id="srvP"></div>
<div class="chk"><input type="checkbox" id="srvT" ${saved?.Trust ? "checked" : ""}><label for="srvT" style="margin:0">Sertifikaya güven</label>
<input type="checkbox" id="srvR" ${saved ? "checked" : ""} style="margin-left:12px"><label for="srvR" style="margin:0">Hatırla</label></div>
<button id="srvGo">Bağlan</button><div class="err" id="srvE">${esc(mesaj)}</div><div class="inf" id="srvI"></div></div></div>`);
      const q = (id) => document.getElementById(id);
      const sync = () => (q("srvSql").style.display = q("srvW").checked ? "none" : "block");
      q("srvW").onchange = sync;
      sync();
      q("srvGo").onclick = () => this._connect({
        server: q("srvS").value.trim(), database: q("srvD").value.trim(), windowsAuth: q("srvW").checked,
        user: q("srvU").value.trim(), password: q("srvP").value, encrypt: true, trust: q("srvT").checked, remember: q("srvR").checked
      });
    }
    async _connect(args) {
      const q = (id) => document.getElementById(id);
      q("srvGo").disabled = true;
      q("srvE").textContent = "";
      try {
        q("srvI").textContent = "Bağlanılıyor…";
        await this.b.call("connect", args);
        const me = await this.b.call("ben");
        if (!me.kayitli || !me.aktif) {
          throw new Error(`Hesabınız (${me.hesap}) bu uygulamada ${me.kayitli ? "pasif" : "kayıtlı değil"}. Yöneticiye başvurun.`);
        }
        this.me = me;
        this.args = args;
        await this.reload();
        document.getElementById("srvOv")?.remove();
        this._bar();
        this._poll();
      } catch (e) {
        q("srvE").textContent = e.message || String(e);
        q("srvI").textContent = "";
        q("srvGo").disabled = false;
      }
    }
    // Sunucudaki (yetkiniz dahilindeki) veriyi bellek tablosuna yükler
    async reload(info = (t) => { const i = document.getElementById("srvI"); if (i) i.textContent = t; }) {
      const { database, bus, store, access } = this.ctx;
      info("Birimler okunuyor…");
      const orgs = await this.b.call("organizasyonYukle");
      const rows = [];
      let cols = null, son = 0;
      for (;;) {
        const r = await this.b.call("personelYukle", { sonId: son, adet: 1000 });
        cols = r.kolonlar;
        rows.push(...r.satirlar);
        son = r.son;
        info(`Personel okunuyor… ${rows.length}`);
        if (r.bitti) break;
      }
      info("Arayüze yükleniyor…");
      database.begin();
      try {
        database.db.run("DELETE FROM personeller");
        database.db.run("DELETE FROM organizasyon");
        const so = database.db.prepare("INSERT INTO organizasyon (id,ad,ust_id,sira,ana_hesap,masraf_yeri) VALUES (?,?,?,?,?,?)");
        for (const o of orgs) so.run(o);
        so.free();
        const sp = database.db.prepare(`INSERT INTO personeller (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`);
        for (const r of rows) sp.run(r);
        sp.free();
        database.commit();
      } catch (e) {
        database.rollback();
        throw e;
      }
      bus.emit("db:replaced");
      access.role = SRV_ROLE[this.me.rol] || "goruntuleyici";
      // Klasör/dosya kavramı yok: dosya kilidi (readOnly) kullanılmaz; yazma yetkileri aşağıda kapatılır (Dilim 5'e kadar)
      if (!access._ozCan) {
        access._ozCan = true;
        access.can = (perm) => !!access.role && (SRV_PERMS[access.role] || SRV_PERMS.goruntuleyici).has(perm);
      }
      document.body.classList.add("srv");
      store.set({ readOnly: false, folderName: this._host() });
      access.apply();
      this.fp = await this.b.call("personelSurum");
      this.n = rows.length;
      bus.emit("db:changed", {});
    }
    _host() {
      return (this.args?.server || "") + " · " + (this.args?.database || "");
    }
    _bar() {
      document.getElementById("srvBar")?.remove();
      const rolAd = ROLES[SRV_ROLE[this.me.rol]] || this.me.rol;
      document.body.insertAdjacentHTML("beforeend", `<div id="srvBar"><span>● <b>SQL Server</b> · ${esc(this._host())} · ${esc(this.me.hesap)} · ${esc(rolAd)} · salt okunur · <span id="srvN">${this.n}</span> kayıt</span><button id="srvRf">Yenile</button></div>`);
      document.getElementById("srvRf").onclick = async () => {
        const bt = document.getElementById("srvRf");
        bt.disabled = true;
        try {
          await this.reload(() => { });
          document.getElementById("srvN").textContent = this.n;
          document.getElementById("srvBar").classList.remove("yeni");
          toast("Sunucudan yenilendi: " + this.n + " kayıt");
        } catch (e) {
          toast("Yenileme başarısız: " + (e.message || e), "err");
        }
        bt.disabled = false;
      };
    }
    _poll() {
      clearInterval(this.timer);
      this.timer = setInterval(async () => {
        try {
          const f = await this.b.call("personelSurum");
          if (this.fp && (f.sayi !== this.fp.sayi || f.enYuksekRv !== this.fp.enYuksekRv)) {
            document.getElementById("srvBar")?.classList.add("yeni");
          }
        } catch { }
      }, 60000);
    }
  };
