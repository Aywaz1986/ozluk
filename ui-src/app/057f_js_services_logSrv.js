  // Dilim 9b: işlem günlüğü ve denetim raporu sunucudaki islem_log'dan okunur (tarih aralığıyla, istek anında)
  ServerMode.prototype._logCek = async function (bas, bit) {
    try {
      const satir = [];
      let son = 0, kesik = false;
      for (let k = 0; ; k++) {
        if (k >= 20) { kesik = true; break; }
        const g = await this.b.call("logYukle", { bas, bit, son, adet: 5000 });
        satir.push(...g.satirlar);
        son = g.son;
        if (g.bitti) break;
      }
      const d = this.ctx.database;
      d.begin();
      try {
        d.db.run("DELETE FROM islem_log");
        const st = d.db.prepare("INSERT INTO islem_log (id,tarih_saat,islem_turu,aciklama,ilgili_kayit_id,kullanici) VALUES (?,?,?,?,?,?)");
        for (const r of satir) st.run(r);
        st.free();
        d.commit();
      } catch (e) { d.rollback(); throw e; }
      this.logAralik = { bas, bit };
      if (kesik) toast("Günlükte çok kayıt var; ilk 100.000 kayıt yüklendi. Aralığı daraltın.", "warn");
      return true;
    } catch (e) {
      toast("Günlük okunamadı: " + (e.message || e), "err");
      return false;
    }
  };
  ServerMode.prototype._logBagla = function () {
    const srv = this, lv = this.ctx.logs;
    if (!lv || lv._srv) return;
    lv._srv = true;
    const open = lv.open.bind(lv), report = lv.report.bind(lv);
    lv.open = async () => {
      const t = todayIso();
      if (!(await srv._logCek(addDays(t, -30), t))) return;
      try { open(); } catch (e) { toast("Günlük ekranı açılamadı: " + (e.message || e), "err"); return; }
      lv.m.el.addEventListener("change", async (e) => {
        const k = e.target.dataset.f;
        if (k !== "from" && k !== "to") return;
        const t2 = todayIso(), bas = lv.f.from || addDays(t2, -30), bit = lv.f.to || t2;
        const a = srv.logAralik;
        if (a && bas >= a.bas && bit <= a.bit) return;
        if (await srv._logCek(bas < (a?.bas || bas) ? bas : a?.bas || bas, bit > (a?.bit || bit) ? bit : a?.bit || bit)) lv.render();
      });
    };
    lv.report = async () => {
      const from = lv.m.el.querySelector("#arFrom").value, to = lv.m.el.querySelector("#arTo").value;
      if (!from || !to || from > to) return toast("Geçerli bir tarih aralığı seçin", "error");
      if (await srv._logCek(from, to)) report();
    };
  };
