  // src/js/app.js
  var SQLITE_EXT = ["sqlite", "sqlite3", "db", "db3"];
  var App = class {
    async start() {
      if (USER_COPY) {
        document.body.classList.add("user-copy");
        const bs = document.querySelector(".brand-s");
        if (bs) bs.textContent = "Kullanıcı kopyası";
      }
      const bus = new EventBus();
      let cols = DEFAULT_COLS;
      try {
        const c = JSON.parse(localStorage.getItem("ozluk_cols_v1"));
        const ok = COLUMNS.map((x) => x.k);
        if (Array.isArray(c) && c.length && c.every((k) => ok.includes(k) || /^org_/.test(k) || /^ek_\d+$/.test(k))) cols = c;
      } catch {
      }
      const store = new Store(bus, {
        view: "analiz",
        filters: { durum: "hepsi" },
        query: "",
        sort: { col: "sicil_no", dir: "asc" },
        page: 1,
        pageSize: +localStorage.getItem("ozluk_pagesize") || 50,
        cols,
        total: 0,
        dbCount: 0,
        connected: false,
        folderName: "",
        saveState: "idle",
        saveError: "",
        pendingHandle: false,
        pendingName: ""
      });
      const database = new Database(bus);
      try {
        await database.init();
      } catch (e) {
        document.body.insertAdjacentHTML("afterbegin", `<div class="banner b-red">Veritabanı motoru başlatılamadı: ${esc(e.message)}</div>`);
        throw e;
      }
      const audit = new AuditLog(database), repo = new PersonelRepository(database, audit), mask = new MaskingPolicy(audit);
      const org = new OrgTree({ database, audit, bus });
      repo.setOrg(org);
      const access = new Access({ database, audit, bus, store });
      audit.whoFn = () => {
        const n = myName(), r = ROLES[access.role] || "";
        return ((n ? n + (r ? " (" + r + ")" : "") : r) || "") + (COPY ? " [K-" + COPY.id + "]" : "") || null;
      };
      repo.access = access;
      org.access = access;
      mask.access = access;
      const crypto2 = new CryptoService();
      const fileStore = new FileStore({ bus, store, database, audit, crypto: crypto2, access });
      const backup = new BackupService({ fileStore, database, audit });
      const exporter = new ExportService({ repo, database, audit, store, org });
      exporter.access = access;
      const docs = new DocumentService({ database, audit, access, repo });
      const ctx = this.ctx = { docs, access, crypto: crypto2, bus, store, database, audit, repo, mask, fileStore, backup, exporter, org };
      ctx.cfields = new CustomFieldService(ctx);
      ctx.sgroups = new StatusGroups(ctx);
      ctx.vis = new Visibility(ctx);
      ctx.phak = new PersonelHak(ctx);
      TabCfg.apply(database);
      bus.on("db:changed", () => TabCfg.apply(database));
      Theme.uygulaSecili(database);
      bus.on("db:changed", () => {
        Theme.uygulaSecili(database);
        KurumVar.zoomUygula(ctx);
      });
      bus.on("kurumvar:changed", () => {
        Theme.uygulaSecili(database);
        KurumVar.zoomUygula(ctx);
      });
      docs.vis = ctx.vis;
      ctx.copies = new CopyService(ctx);
      ctx.copies.manager = new CopyManager(ctx);
      fileStore.copies = ctx.copies;
      org.scopeUnits = () => ctx.copies.scopeUnitIds();
      ctx.ics = new IcsExport(ctx);
      ctx.vcard = new VcardDialog(ctx);
      repo.sgroups = ctx.sgroups;
      ctx.rules = new RulesService(ctx);
      ctx.rules.load();
      ctx.docs.loadTypes();
      ctx.prefs = new PrefSync(ctx);
      bus.on("db:replaced", () => {
        ctx.rules.load();
        ctx.docs.loadTypes();
        ctx.prefs.load();
      });
      bus.on("prefs:loaded", () => {
        ctx.fonts?.reload();
        mask.enabled = localStorage.getItem("ozluk_mask") !== "0";
        store.set({ cols: ctx.prefs.cols(), pageSize: ctx.prefs.pageSize() });
        bus.emit("db:changed", { lazy: true });
      });
      ctx.requests = new InfoRequestService(ctx);
      ctx.infoForm = new InfoFormService(ctx);
      const pruneCols = () => {
        const ok = new Set(COLUMNS.map((x) => x.k)), cur2 = store.get("cols"), nx = cur2.filter((k) => ok.has(k) || /^org_/.test(k));
        if (nx.length !== cur2.length) store.set({ cols: nx.length ? nx : DEFAULT_COLS });
      };
      bus.on("fields:changed", () => {
        pruneCols();
        const f = store.get("filters");
        if (f.ek && !COLUMNS.some((c) => c.k === f.ek)) {
          const g = { ...f };
          delete g.ek;
          delete g.ekv;
          store.set({ filters: g });
        }
      });
      this.fonts = new FontSettings(ctx);
      ctx.fonts = this.fonts;
      this.table = new PersonelTable(ctx);
      this.dash = new DashboardView(ctx);
      this.album = new AlbumView(ctx);
      this.reqView = new RequestsView(ctx);
      this.selfCard = new SelfCard(ctx);
      this.inbox = ctx.inbox = new ChangeInbox(ctx);
      this.reqDlg = new InfoRequestDialog(ctx);
      this.bulkReq = new BulkRequestDialog(ctx);
      this.bulkDocs = new BulkDocs(ctx);
      this.vesikalik = ctx.vesikalik = new VesikalikAta(ctx);
      this.respDlg = new InfoResponseDialog(ctx);
      this.quick = ctx.quick = new QuickPersonDialog(ctx);
      ctx.listCheck = new ListCheckDialog(ctx);
      this.bulkOut = new BulkOutput(ctx);
      this.modal = new PersonelModal(ctx);
      this.newWiz = new PersonelWizard(ctx);
      this.wizard = new ImportWizard(ctx);
      this.expo = new ExportDialog(ctx);
      this.logs = new LogViewer(ctx);
      ctx.logs = this.logs;
      this.backups = new BackupManager(ctx);
      this.health = new HealthDialog(ctx);
      this.bdiff = new BackupDiffDialog(ctx);
      this.bulk = new BulkEditor(ctx);
      this.dups = new DuplicateManager(ctx);
      this.orgEditor = new OrgEditor(ctx);
      new Topbar(ctx);
      new LockScreen(ctx);
      if (ServerMode.available()) {
        ctx.server = new ServerMode(ctx);
        setTimeout(() => ctx.server.open(), 0);
      }
      bus.on("db:replaced", () => access.reload());
      const guard = (fn) => async (...a) => {
        try {
          return await fn(...a);
        } catch (e) {
          console.error(e);
          toast(humanErr(e), "err");
        }
      };
      bus.on("personel:open", ({ id }) => guard(() => this.modal.open(id))());
      bus.on("personel:new", () => guard(() => this.newWiz.open((id) => this.modal.open(id)))());
      bus.on("info:quick", ({ onSaved }) => guard(() => this.quick.open(onSaved))());
      bus.on("info:request", (o) => guard(() => this.reqDlg.open(o))());
      bus.on("ui:belgeler", ({ ids, tab, pid } = {}) => guard(() => this.bulkDocs.open({ ids, tab, pid }))());
      bus.on("info:bulk", (o) => guard(() => this.bulkReq.open(o || {}))());
      bus.on("info:process", (o) => guard(() => this.respDlg.open(o))());
      bus.on("info:remind", (o) => guard(async () => {
        await this.reqView.remind([o.reqId]);
        o.onDone?.();
      })());
      bus.on("import:open", () => {
        if (access.can("import")) this.wizard.open();
      });
      bus.on("ui:import", () => {
        if (access.can("import")) this.wizard.open();
      });
      bus.on("ui:export", () => access.can("export") ? this.expo.open() : toast("Bu kopyada dışa aktarma kapalıdır", "warn"));
      bus.on("ui:bulkout", ({ ids } = {}) => access.can("bulkout") ? this.bulkOut.open({ ids }) : toast("Bu kopyada toplu çıktı kapalıdır", "warn"));
      bus.on("ui:bulk", ({ ids }) => {
        if (access.can("bulk")) this.bulk.open(ids);
      });
      bus.on("ui:listekontrol", () => access.can("edit") ? ctx.listCheck.open() : toast("Bu işlem için yetkiniz yok", "warn"));
      bus.on("ui:onay", () => this.inbox.open());
      bus.on("ui:dup", (o) => {
        if (access.can("edit")) this.dups.open(o?.key);
      });
      bus.on("ui:org", () => {
        if (access.can("org")) this.orgEditor.open();
        else toast("Organizasyon şemasını yalnızca Yönetici düzenleyebilir", "warn");
      });
      bus.on("ui:log", () => access.can("log") ? this.logs.open() : toast("Bu kopyada işlem günlüğü kapalıdır", "warn"));
      store.bus.on("state:view", (v) => {
        if (access.role === "personel" && v !== "kendi") return store.set({ view: "kendi" });
        if (v === "album" && !access.can("album")) store.set({ view: "analiz" });
      });
      bus.on("ui:health", () => this.health.open());
      bus.on("ui:bdiff", (o) => USER_COPY ? toast("Kullanıcı kopyasında yedek karşılaştırma yoktur", "warn") : guard(() => this.bdiff.open(o?.name ? { name: o.name } : null))());
      bus.on("ui:backups", () => USER_COPY ? toast("Kullanıcı kopyasında yedek yönetimi yoktur", "warn") : this.backups.open());
      bus.on("ui:settings", () => this.fonts.open());
      bus.on("fs:reload", () => fileStore.reloadFromDisk());
      bus.on("ui:connect", guard(() => fileStore.pickFolder()));
      bus.on("ui:backup", guard(async () => {
        const n = await backup.backup("Elle");
        toast("Yedek alındı ve doğrulandı: " + n);
      }));
      const notify = () => setTimeout(() => {
        try {
          if (access.locked || !database.count()) return;
          const a = repo.analytics();
          if (a.msbDolan || a.msbYakin) toast(`MSB uyarısı: ${a.msbDolan} kişinin süresi dolmuş, ${a.msbYakin} kişinin ${RULES.msbGun} gün içinde dolacak. Ayrıntı: Genel analiz › Dikkat edilecekler`, "warn");
        } catch {
        }
      }, 800);
      bus.on("fs:connected", notify);
      store.bus.on("state:locked", (v) => {
        if (!v) notify();
      });
      bus.on("fs:connected", guard(async () => {
        const n = await backup.maybeDaily();
        if (n) toast("Günlük yedek alındı: " + n);
      }));
      const cnt = () => store.set({ dbCount: repo.sayacCount() });
      bus.on("db:changed", cnt);
      bus.on("db:replaced", () => {
        store.set({ page: 1, filters: { durum: "hepsi" }, query: "" });
        cnt();
      });
      cnt();
      document.addEventListener("click", guard(async (e) => {
        const b = e.target.closest("[data-b]")?.dataset.b;
        if (!b) return;
        if (b === "connect") await fileStore.pickFolder();
        else if (b === "resume") await fileStore.reconnectPending();
        else if (b === "retry") await fileStore.persistNow();
        else if (b === "rebind") await fileStore.pickFolder();
      }));
      document.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        const t = e.target;
        if (t.matches?.("tr[data-id]")) bus.emit("personel:open", { id: +t.dataset.id });
        else if (t.matches?.("tr[data-open]")) bus.emit("personel:open", { id: +t.dataset.open });
        else if (t.matches?.("th[data-sort]")) t.click();
      });
      window.addEventListener("unhandledrejection", (e) => {
        console.error(e.reason);
        toast("Beklenmeyen hata: " + (e.reason?.message || e.reason), "err");
      });
      window.addEventListener("error", (e) => {
        if (e.message && !/ResizeObserver/.test(e.message)) toast("Hata: " + e.message, "err");
      });
      this.setupDrop(ctx);
      document.getElementById("sqliteIn").addEventListener("change", (e) => {
        const f = e.target.files[0];
        e.target.value = "";
        if (f) this.handleFile(f);
      });
      let cur = null;
      const show = () => {
        const v = store.get("view");
        document.body.classList.toggle("no-wm", v === "album");
        const comp = v === "kendi" ? this.selfCard : v === "liste" ? this.table : v === "album" ? this.album : v === "talep" ? this.reqView : this.dash;
        if (cur && cur !== comp) cur.unmount();
        if (cur === comp) return;
        cur = comp;
        comp.mount(document.getElementById("content"));
      };
      bus.on("state:view", show);
      show();
      try {
        await fileStore.restore();
      } finally {
        document.getElementById("boot")?.remove();
      }
      return ctx;
    }
    setupDrop({}) {
      // Sürükle-bırak yalnızca "İçe aktar" penceresinin kendi alanında çalışır; başka yerlerde dosya bırakılırsa sayfa dosyayı açmasın diye engellenir.
      const has = (e) => [...e.dataTransfer?.types || []].includes("Files");
      window.addEventListener("dragover", (e) => {
        if (has(e)) e.preventDefault();
      });
      window.addEventListener("drop", (e) => {
        if (has(e)) e.preventDefault();
      });
    }
    // .sqlite: personeller tablosu varsa yükle/birleştir seçeneği; yoksa içe aktarma sihirbazı. Diğer dosyalar sihirbaza gider
    async handleFile(file) {
      const { database, backup, fileStore, bus, audit, store } = this.ctx;
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      if (!this.ctx.access.can(SQLITE_EXT.includes(ext) ? "admin" : "import")) return toast("Bu işlem için yetkiniz yok", "warn");
      if (!SQLITE_EXT.includes(ext)) return this.wizard.open(file);
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        let t, hasP = false, n = 0;
        try {
          t = database.openTemp(bytes);
          hasP = database.all("SELECT name FROM sqlite_master WHERE type='table' AND name='personeller'", [], t).length > 0;
          if (hasP) n = database.all("SELECT COUNT(*) c FROM personeller", [], t)[0].c;
        } catch {
          throw new Error("Geçerli bir SQLite dosyası değil");
        } finally {
          try {
            t?.close();
          } catch {
          }
        }
        if (!hasP) return this.wizard.open(file);
        const cur = database.count();
        const r = await confirmDialog({
          title: "SQLite dosyası yüklensin mi?",
          message: `<p><b>${esc(file.name)}</b> (${fmtBytes(bytes.length)}) içinde <b>${n}</b> personel kaydı var. Şu anki veritabanında ${cur} kayıt var.</p>
          <p><b>Değiştir:</b> mevcut veritabanı bu dosyayla değiştirilir${fileStore.connected ? " (önce Yedekler/Ozluk klasörüne yedeklenir)" : ""}.<br><b>Birleştir:</b> kayıtlar sicil no eşleşmesiyle mevcut veritabanına içe aktarma sihirbazıyla eklenir.</p>`,
          buttons: [{ id: "replace", label: "Değiştir", kind: "danger" }, { id: "merge", label: "Birleştir (sihirbaz)", kind: "primary" }, { id: null, label: "Vazgeç" }]
        });
        if (r === "merge") return this.wizard.open(file);
        if (r !== "replace") return;
        if (fileStore.connected && cur > 0) await backup.backup("Değiştirme öncesi");
        await database.init(bytes);
        bus.emit("db:replaced");
        audit.log("Veritabanı yüklendi", `${file.name} (${n} kayıt)`);
        store.set({ view: "analiz" });
        toast(`Veritabanı yüklendi: ${n} kayıt`);
        if (database.migrated.length) toast("Eski dosya şeması güncellendi: " + database.migrated.length + " sütun eklendi", "warn");
      } catch (e) {
        console.error(e);
        toast("Dosya yüklenemedi: " + humanErr(e), "err");
      }
    }
  };
  globalThis.__ozlukApp = new App();
  $("#boot") && globalThis.__ozlukApp.start().catch((e) => console.error("[start]", e));
})();
