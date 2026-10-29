  // src/js/services/copies.js
  // Kullanıcı kopyaları: her kopyanın kimliği, kapsamı (birim + durum grubu) ve sürüm kuralı veritabanındaki kayıt defterinde (ayarlar.kopyalar) tutulur.
  // Kopya açılırken KENDİ kaydını okur; kapsam, yetki ve sürüm kontrolü bu kayda göre uygulanır. Yönetici kaydı değiştirince kopya bir sonraki açılışta (veya veritabanı yenilenince) yeni kurala uyar.
    var sqlInline = (sql, p) => {
    let i = 0;
    return sql.replace(/\?/g, () => {
      const v = p[i++];
      return typeof v === "number" ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
    });
  };
  var CopyService = class {
    constructor(ctx) {
      this.c = ctx;
      this.state = { scoped: false, tooOld: false, blocked: "", warn: "", entry: null, text: "" };
      this.timer = null;
      this.authed = /* @__PURE__ */ new Set();
      this.fails = 0;
      this.until = 0;
      this.idle = false;
      this.last = Date.now();
      this.limit = 0;
      if (USER_COPY) {
        ctx.bus.on("db:replaced", () => this.refresh());
        ctx.bus.on("sgroups:changed", () => this.refresh());
      }
    }
    read() {
      try {
        const v = JSON.parse(this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar='kopyalar'")?.deger);
        return Array.isArray(v) ? v.filter((e) => e && e.id && e.ad).map((e) => ({
          id: String(e.id), ad: String(e.ad), not: String(e.not || ""), klasor: String(e.klasor || ""), olusturma: String(e.olusturma || ""), surum: String(e.surum || ""),
          units: (e.units || []).map(Number).filter(Number.isFinite), gruplar: (e.gruplar || []).map(String),
          kod: String(e.kod || ""), iptal: !!e.iptal, bosta: Math.max(0, Math.min(1440, Math.trunc(Number(e.bosta) || 0))),
          sifre: e.sifre && e.sifre.salt && e.sifre.hash ? { salt: String(e.sifre.salt), hash: String(e.sifre.hash) } : null,
          yetkiler: Array.isArray(e.yetkiler) ? [...new Set(e.yetkiler.map(String).filter((k) => COPY_GRANT_KEYS.has(k)))] : null
        })) : [];
      } catch {
        return [];
      }
    }
    // Sürüm kodu (kimlik) taşımayan eski kopyalar: "kapat" (varsayılan) veya "izin"
    legacyRule() {
      try {
        return JSON.parse(this.c.database.get("SELECT deger FROM ayarlar WHERE anahtar='kopya_ayar'")?.deger).kimliksiz === "izin" ? "izin" : "kapat";
      } catch {
        return "kapat";
      }
    }
    setLegacyRule(v) {
      this.c.access.require("admin");
      this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('kopya_ayar',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify({ kimliksiz: v === "izin" ? "izin" : "kapat" })]);
      this.c.audit.log("Ayarlar", "Sürüm kodu taşımayan kopyalar: " + (v === "izin" ? "açılabilir" : "kapalı"));
    }
    // Kopya açılış şifresi (ikinci güvenlik): tuzlu PBKDF2 özeti kayıt defterinde tutulur
    async _pw(pw, salt) {
      const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(pw)), "PBKDF2", false, ["deriveBits"]);
      const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 12e4 }, base, 256));
      return [...bits].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    async makePw(pw) {
      if (!CryptoService.supported()) throw new Error("Bu tarayıcı şifre korumasını desteklemiyor (güvenli bağlam gerekir)");
      if (String(pw).length < 4) throw new Error("Açılış şifresi en az 4 karakter olmalı");
      const salt = crypto.getRandomValues(new Uint8Array(16));
      return { salt: [...salt].map((b) => b.toString(16).padStart(2, "0")).join(""), hash: await this._pw(pw, salt) };
    }
    // Kopyada: şifre doğruysa oturum boyunca açılır
    async unlock(pw) {
      if (Date.now() < this.until) throw new Error(`Çok fazla hatalı deneme; ${Math.ceil((this.until - Date.now()) / 1e3)} sn bekleyin`);
      const e = this.state.entry;
      if (!e?.sifre) return;
      const ok = await this._pw(pw, Uint8Array.from(e.sifre.salt.match(/../g), (x) => parseInt(x, 16))) === e.sifre.hash;
      if (!ok) {
        if (++this.fails >= 5) {
          this.until = Date.now() + 3e4;
          this.fails = 0;
        }
        throw new Error("Şifre yanlış");
      }
      this.fails = 0;
      this.authed.add(e.id);
      this.refresh();
      this.beat();
    }
    write(list) {
      this.c.access.require("admin");
      this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('kopyalar',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(list)]);
    }
    get(id) {
      return this.read().find((e) => e.id === id) || null;
    }
    // Ad ve kapsam doğrulaması; kayıt eklenir/güncellenir
    save(e) {
      this.c.access.require("admin");
      const ad = String(e.ad || "").replace(/\s+/g, " ").trim();
      if (!ad) throw new Error("Kopya adı (kime verileceği) boş olamaz");
      if (ad.length > 60) throw new Error("Kopya adı en çok 60 karakter olabilir");
      const list = this.read();
      if (!String(e.kod || "").trim()) throw new Error("Sürüm kodu boş olamaz (kopyanın veritabanına erişim anahtarı)");
      if (list.some((x) => x.id !== e.id && trFold(x.ad) === trFold(ad))) throw new Error(`“${ad}” adında başka bir kopya var`);
      const rec = {
        id: e.id || Math.random().toString(36).slice(2, 8), ad, not: String(e.not || "").trim(), klasor: String(e.klasor || "").trim(), olusturma: e.olusturma || nowStamp(), surum: e.surum || APP_BUILD,
        units: [...new Set((e.units || []).map(Number))], gruplar: [...new Set((e.gruplar || []).map(String))],
        kod: String(e.kod || "").trim(), iptal: !!e.iptal, bosta: Math.max(0, Math.min(1440, Math.trunc(Number(e.bosta) || 0))),
        sifre: e.sifre && e.sifre.salt && e.sifre.hash ? e.sifre : null,
        yetkiler: Array.isArray(e.yetkiler) ? [...new Set(e.yetkiler.map(String).filter((k) => COPY_GRANT_KEYS.has(k)))] : null
      };
      const i = list.findIndex((x) => x.id === rec.id);
      if (i >= 0) list[i] = rec;
      else list.push(rec);
      this.write(list);
      this.c.audit.log("Ayarlar", `Kullanıcı kopyası ${i >= 0 ? "güncellendi" : "tanımlandı"}: ${ad} [K-${rec.id}] — ${this.summary(rec)}`);
      return rec;
    }
    remove(id) {
      const e = this.get(id);
      if (!e) return;
      this.write(this.read().filter((x) => x.id !== id));
      this.c.database.run("DELETE FROM ayarlar WHERE anahtar=?", ["kopya_son_" + id]);
      this.c.audit.log("Ayarlar", `Kullanıcı kopyası silindi: ${e.ad} [K-${id}]`);
    }
    // Kopyanın etkin yetki anahtarları (kayıtta seçim yoksa eski kuralın karşılığı)
    perms(e) {
      return e.yetkiler ?? copyDefaultPerms((e.units || []).length > 0 || (e.gruplar || []).length > 0);
    }
    permText(e) {
      const p = new Set(this.perms(e));
      const t = COPY_GRANT.filter((x) => p.has(x[0])).map((x) => x[3]);
      return t.length ? t.join(", ") : "Yalnızca görüntüleme";
    }
    summary(e) {
      const org = this.c.org, parts = [];
      const un = (e.units || []).map((u) => org.get(u) ? org.pathText(u) : null).filter(Boolean);
      if (un.length) parts.push("Birim: " + un.join("; ") + " (yalnızca işaretli birim)");
      const gr = (e.gruplar || []).map((g) => this.c.sgroups.get(g)?.ad || "(silinmiş grup)");
      if (gr.length) parts.push("Durum: " + gr.join(", "));
      return parts.join(" · ") || "Kapsamsız (tüm personel)";
    }
    // Kopyanın personel kapsamı SQL koşulu (kapsamsızsa null; tanımlı ama boşalmışsa "0": hiç kimse)
    clause(e) {
      if (!(e.units || []).length && !(e.gruplar || []).length) return null;
      const parts = [], org = this.c.org;
      const units = (e.units || []).filter((u) => org.get(u));
      if (units.length) parts.push(`org_id IN (${units.map((u) => Math.trunc(u)).join(",")})`);
      for (const g of e.gruplar || []) {
        const [s, p] = this.c.sgroups.clause(g);
        if (s !== "0") parts.push(sqlInline(s, p));
      }
      return parts.length ? "(" + parts.join(" OR ") + ")" : "0";
    }
    // Yalnızca kullanıcı kopyasında: kaydı okur, kapsamı/sürüm kapısını uygular
    refresh() {
      const st = { scoped: false, tooOld: false, blocked: "", warn: "", entry: null, text: "", auth: false }, db = this.c.database;
      if (!USER_COPY) return st;
      db.setScope(null);
      let clause = null;
      let gmin = "";
      try {
        gmin = db.get("SELECT deger FROM ayarlar WHERE anahtar='min_surum'")?.deger || "";
      } catch {
      }
      if (COPY) {
        const e = this.get(COPY.id);
        st.entry = e;
        if (!e) st.blocked = "Bu kopyanın kaydı bu veritabanında yok (silinmiş veya başka bir veritabanına bağlandınız). Yöneticiden yeni kopya isteyin.";
        else if (e.iptal) st.blocked = "Bu kopya yönetici tarafından iptal edildi. Yöneticiyle görüşün.";
        else {
          clause = this.clause(e);
          st.scoped = clause != null;
          st.text = st.scoped ? this.summary(e) : "";
          if (String(COPY.kod || "") !== e.kod) st.blocked = "Bu kopyanın sürüm kodu veritabanındaki geçerli kodla eşleşmiyor (kopya eski veya yetkisiz). Veriye erişim kapalı; yöneticiniz ile iletişime geçin ve yeni kopya isteyin.";
        }
        if (!st.blocked && this.idle) {
          st.idle = true;
          st.tooOld = true;
          clause = "0";
        }
        if (!st.blocked && !st.idle && e?.sifre && !this.authed.has(e.id)) {
          st.auth = true;
          st.tooOld = true;
          clause = "0";
        }
        if (st.blocked) {
          clause = "0";
          st.tooOld = true;
        }
      } else if (this.legacyRule() !== "izin") {
        st.blocked = "Bu kopya sürüm kodu taşımıyor (eski sürümde üretilmiş). Veriye erişim kapalı; yöneticiniz ile iletişime geçin ve yeni kopya isteyin.";
        st.tooOld = true;
        clause = "0";
      } else st.tooOld = !!gmin && String(APP_BUILD) < String(gmin);
      st.perms = st.entry && !st.blocked && !st.idle && !st.auth ? st.entry.yetkiler : null;
      db.setScope(clause);
      this.c.repo.scopeText = st.text;
      this.state = st;
      this.c.org.dirty = true;
      this.c.store.set({ tooOld: st.tooOld, copyBlocked: st.blocked, copyWarn: st.warn, scoped: st.scoped, copyAuth: !!st.auth, copyIdle: !!st.idle, copyIdleMin: this.limit, copyPerms: st.perms || null });
      this.c.access.apply();
      const bs = document.querySelector(".brand-s");
      if (bs) bs.textContent = "Kullanıcı kopyası" + (COPY ? " · " + COPY.ad : "") + (st.scoped ? " · kapsamlı" : "");
      this.watch(st.entry && !st.blocked ? st.entry.bosta : 0);
      if (st.auth || st.idle) st.text = "";
      if (USER_COPY && !this.c.access.can("album") && this.c.store.get("view") === "album") this.c.store.set({ view: "analiz" });
      return st;
    }
    // Boşta kalma sınırı: dakika boyunca fare/klavye etkinliği yoksa veri erişimi kapanır (0 = sınırsız)
    watch(min) {
      this.limit = min || 0;
      if (!this._act) {
        this._act = true;
        const bump = () => {
          if (!this.idle) this.last = Date.now();
        };
        for (const ev of ["mousemove", "mousedown", "keydown", "wheel", "touchstart", "scroll"]) window.addEventListener(ev, bump, { passive: true, capture: true });
        setInterval(() => {
          if (this.limit && !this.idle && this.c.store.get("connected") && Date.now() - this.last > this.limit * 6e4) this.goIdle();
        }, 1e4);
      }
    }
    goIdle() {
      this.idle = true;
      this.authed.clear();
      this.c.audit.log("Oturum", `Boşta kalma sınırı (${this.limit} dk) doldu: veri erişimi kapatıldı`);
      this.refresh();
      this.c.fileStore.lock?.release().catch(() => {
      });
    }
    // "Yeniden aç": kilit yeniden alınır, güncel veritabanı yüklenir, kayıt/şifre/sürüm kodu yeniden denetlenir
    async resume() {
      this.idle = false;
      this.last = Date.now();
      try {
        const lk = this.c.fileStore.lock;
        if (lk?.dir) {
          const r = await lk.acquire(lk.dir, { ask: false });
          if (r !== "readonly") await this.c.fileStore.reloadFromDisk();
        }
      } catch (e) {
        console.error(e);
      }
      this.refresh();
      this.beat();
    }
    scopeUnitIds() {
      return this.state.blocked ? [] : this.state.entry?.units || [];
    }
    // Kopyanın "son görülme" kaydı (kendi anahtarı: kopyalar birbirinin kaydını ezmez)
    beat() {
      if (!USER_COPY || !COPY) return;
      clearInterval(this.timer);
      const go = () => {
        const s = this.state, st = this.c.store;
        if (s.blocked || s.tooOld || st.get("readOnly")) return;
        try {
          this.c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES (?,?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", ["kopya_son_" + COPY.id, JSON.stringify({ t: nowStamp(), v: APP_BUILD, kod: COPY.kod || "", k: myName() || "" })], { lazy: true });
        } catch (e) {
          console.error(e);
        }
      };
      go();
      this.timer = setInterval(go, 9e5);
    }
    seen() {
      const out = {};
      try {
        for (const r of this.c.database.all("SELECT anahtar a, deger d FROM ayarlar WHERE anahtar LIKE 'kopya_son_%'")) {
          try {
            out[r.a.slice(10)] = JSON.parse(r.d);
          } catch {
          }
        }
      } catch {
      }
      return out;
    }
    activity(id) {
      try {
        const r = this.c.database.get("SELECT COUNT(*) n, MAX(tarih_saat) son FROM islem_log WHERE kullanici LIKE ?", ["%[K-" + id + "]%"]);
        const ch = this.c.database.get("SELECT COUNT(*) n FROM personel_degisiklik WHERE kullanici LIKE ?", ["%[K-" + id + "]%"]);
        return { n: r.n, son: r.son || "", degisiklik: ch.n };
      } catch {
        return { n: 0, son: "", degisiklik: 0 };
      }
    }
    html(e) {
      const src = window.__SRC0;
      if (!src || src.length < 1e5 || !src.includes("<head>")) throw new Error("Sayfa kaynağı okunamadı; sayfayı yenileyip tekrar deneyin");
      const meta = JSON.stringify({ id: e.id, ad: e.ad, kod: e.kod, surum: APP_BUILD, klasor: e.klasor || "" }).replace(/</g, "\\u003c");
      return src.replace("<head>", "<head><script>window.OZLUK_USER=1;window.OZLUK_COPY=" + meta + ";<\/script>").replace("<title>Personel Özlük Bilgileri</title>", "<title>Personel Özlük (Kullanıcı)</title>");
    }
    download(id) {
      this.c.access.require("admin");
      let e = this.get(id);
      if (!e) throw new Error("Kopya kaydı bulunamadı");
      if (e.surum !== APP_BUILD) e = this.save({ ...e, surum: APP_BUILD });
      const out = this.html(e);
      const slug = trFold(e.ad).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || e.id;
      download(new Blob([out], { type: "text/html;charset=utf-8" }), `ozluk-kullanici_${slug}.html`);
      this.c.audit.log("Ayarlar", `Kullanıcı kopyası indirildi: ${e.ad} [K-${e.id}] (sürüm ${APP_BUILD})`);
    }
  };
