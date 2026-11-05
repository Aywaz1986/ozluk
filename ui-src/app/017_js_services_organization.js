  // src/js/services/organization.js
  var SEP = " › ";
  function orgColumns(org) {
    return [{ k: "org_yolu", l: "Organizasyon yolu", t: "orgpath" }, ...org.getLevels().slice(0, 4).map((l, i) => ({ k: "org_s" + i, l: "Org: " + l, t: "orglevel", i }))];
  }
  var DEFAULT_LEVELS = ["Direktörlük", "Müdürlük", "Birim", "Alt dal"];
  var MAX_DEPTH = 10;
  var AYRILDI2 = "(ayrilis_tarihi IS NOT NULL AND TRIM(ayrilis_tarihi)<>'')";
  var UNASSIGNED = "(org_id IS NULL OR org_id NOT IN (SELECT id FROM organizasyon))";
  function parseOutline(text2, mode = "auto", levels = DEFAULT_LEVELS) {
    let lines = String(text2 || "").replace(/\r/g, "").split("\n").filter((l) => l.trim() !== "");
    if (mode === "auto") mode = lines.some((l) => /[>›]/.test(l)) ? "yol" : lines.some((l) => /\S[ ]*\t+[ ]*\S/.test(l)) ? "sutun" : "girinti";
    const paths = [], skipped = [];
    if (mode === "yol") {
      for (const l of lines) {
        const p = l.split(/\s*[>›]\s*/).map((x) => x.trim()).filter(Boolean);
        if (p.length) paths.push(p);
      }
    } else if (mode === "sutun") {
      const lv = new Set(levels.map(trFold));
      if (lines.length && lines[0].split("	").map((x) => trFold(x.trim())).filter(Boolean).every((x) => lv.has(x))) lines = lines.slice(1);
      let prev = [];
      lines.forEach((l, i) => {
        const cells = l.split("	").map((x) => x.trim());
        while (cells.length && !cells[cells.length - 1]) cells.pop();
        if (!cells.length) return;
        const path = cells.map((c, k) => c || prev[k] || "");
        if (path.some((x) => !x)) {
          skipped.push(`Satır ${i + 1}: üst seviye boş ve üstünde devralınacak değer yok`);
          return;
        }
        paths.push(path);
        prev = path;
      });
    } else {
      const stack2 = [];
      for (const l of lines) {
        const w = [.../^[\t ]*/.exec(l)[0]].reduce((a, c) => a + (c === "	" ? 4 : 1), 0);
        const name = l.trim().replace(/^[-•*]\s*/, "");
        while (stack2.length && stack2[stack2.length - 1].w >= w) stack2.pop();
        const path = [...stack2.length ? stack2[stack2.length - 1].path : [], name];
        stack2.push({ w, path });
        paths.push(path);
      }
    }
    return { paths, skipped, mode };
  }
  var OrgTree = class {
    constructor({ database, audit, bus }) {
      this.d = database;
      this.audit = audit;
      this.dirty = true;
      this.nodes = /* @__PURE__ */ new Map();
      this.roots = [];
      bus.on("db:changed", () => {
        this.dirty = true;
      });
      bus.on("db:replaced", () => {
        this.dirty = true;
      });
    }
    load() {
      if (!this.dirty) return;
      const rows = this.d.all("SELECT id,ad,ust_id,sira,ana_hesap,masraf_yeri FROM organizasyon ORDER BY sira,id");
      this.nodes = new Map(rows.map((r) => [r.id, { ...r, kids: [] }]));
      this.roots = [];
      for (const n of this.nodes.values()) (this.nodes.get(n.ust_id) ? this.nodes.get(n.ust_id).kids : this.roots).push(n);
      this.dirty = false;
      // Kapsamlı kopya: yalnızca kapsamdaki kişilerin bağlı olduğu dallar (ve üst yolları) görünür
      if (this.d.scoped) {
        const vis = /* @__PURE__ */ new Set();
        const add = (id) => {
          for (let n = this.nodes.get(id), g = 0; n && g++ < 50; n = this.nodes.get(n.ust_id)) vis.add(n.id);
        };
        for (const r of this.d.all("SELECT DISTINCT org_id FROM personeller WHERE org_id IS NOT NULL")) add(r.org_id);
        for (const id of this.scopeUnits?.() || []) add(id);
        const keep = (n) => vis.has(n.id);
        for (const n of this.nodes.values()) n.kids = n.kids.filter(keep);
        this.roots = this.roots.filter(keep);
      }
    }
    get size() {
      this.load();
      return this.nodes.size;
    }
    get(id) {
      this.load();
      return this.nodes.get(id) || null;
    }
    parentOf(id) {
      return this.get(this.get(id)?.ust_id) || null;
    }
    depth(id) {
      let d = 0, n = this.get(id);
      while (n && this.nodes.get(n.ust_id) && d < 50) {
        d++;
        n = this.nodes.get(n.ust_id);
      }
      return d;
    }
    pathNames(id) {
      const out = [];
      let n = this.get(id), g = 0;
      while (n && g++ < 50) {
        out.unshift(n.ad);
        n = this.nodes.get(n.ust_id);
      }
      return out;
    }
    pathText(id) {
      return this.pathNames(id).join(SEP);
    }
    subtreeIds(id) {
      const out = [];
      const walk = (n2) => {
        out.push(n2.id);
        n2.kids.forEach(walk);
      };
      const n = this.get(id);
      if (n) walk(n);
      return out;
    }
    siblings(ustId) {
      this.load();
      return ustId == null ? this.roots : this.nodes.get(ustId)?.kids || [];
    }
    // Düzenleme listeleri için: derinlik sırasıyla tüm düğümler [{node, depth}]
    flat() {
      this.load();
      const out = [];
      const walk = (n, d) => {
        out.push({ node: n, depth: d });
        n.kids.forEach((k) => walk(k, d + 1));
      };
      this.roots.forEach((r) => walk(r, 0));
      return out;
    }
    getLevels() {
      try {
        const v = JSON.parse(this.d.get("SELECT deger FROM ayarlar WHERE anahtar='org_seviyeler'")?.deger);
        if (Array.isArray(v) && v.length) return v;
      } catch {
      }
      return [...DEFAULT_LEVELS];
    }
    setLevels(list) {
      const l = list.map((x) => String(x).trim()).filter(Boolean);
      if (!l.length) throw new Error("En az bir seviye adı gerekli");
      this.d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('org_seviyeler',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", [JSON.stringify(l)]);
      this.audit.log("Organizasyon", "Seviye adları: " + l.join(" > "));
    }
    levelName(depth) {
      const l = this.getLevels();
      return l[Math.min(depth, l.length - 1)];
    }
    clean(ad) {
      const s = String(ad ?? "").replace(/\s+/g, " ").trim();
      if (!s) throw new Error("Ad boş olamaz");
      if (s.length > 80) throw new Error("Ad en fazla 80 karakter olabilir");
      if (/[›]/.test(s)) throw new Error("Ad “›” karakterini içeremez (yol ayırıcısıdır)");
      return s;
    }
    nameTaken(ad, ustId, exceptId = null) {
      const f = trFold(ad);
      return this.siblings(ustId).some((n) => n.id !== exceptId && trFold(n.ad) === f);
    }
    _mut(fn) {
      this.access?.require("org");
      const hook = this.srv && !this._inMut ? this.srv : null;
      if (!hook) {
        this._inMut = (this._inMut || 0) + 1;
        try {
          const r2 = this.d.tx(fn);
          this.dirty = true;
          return r2;
        } finally {
          this._inMut--;
        }
      }
      // Sunucu modu: değişiklik öncesi/sonrası farkı sunucuya işlem olarak gönderilir
      const snap = hook.orgSnap(), logs = [], isl = /* @__PURE__ */ new Map();
      const oLog = this.audit.log, oChg = this.audit.change;
      this.audit.log = (tur, ac, ...r2) => { if (tur === "Organizasyon") logs.push(ac); return oLog.call(this.audit, tur, ac, ...r2); };
      this.audit.change = (o) => { if (o?.personel_id != null) isl.set(Number(o.personel_id), o.islem); return oChg.call(this.audit, o); };
      this._inMut = 1;
      let r;
      try {
        r = this.d.tx(fn);
      } finally {
        this._inMut = 0;
        this.audit.log = oLog;
        this.audit.change = oChg;
      }
      this.dirty = true;
      hook.orgDiff(snap, logs, isl);
      return r;
    }
    add(ad, ustId = null) {
      ad = this.clean(ad);
      if (ustId != null && !this.get(ustId)) throw new Error("Üst düğüm bulunamadı");
      if (ustId != null && this.depth(ustId) + 1 >= MAX_DEPTH) throw new Error(`En fazla ${MAX_DEPTH} seviye eklenebilir`);
      if (this.nameTaken(ad, ustId)) throw new Error(`“${ad}” bu üst düğümün altında zaten var`);
      return this._mut(() => {
        const sira = Math.max(0, ...this.siblings(ustId).map((n) => n.sira)) + 1;
        this.d.run("INSERT INTO organizasyon (ad,ust_id,sira) VALUES (?,?,?)", [ad, ustId, sira]);
        const id = this.d.get("SELECT last_insert_rowid() id").id;
        this.dirty = true;
        this.audit.log("Organizasyon", "Düğüm eklendi: " + this.pathText(id));
        return id;
      });
    }
    // Yol (veya alt ağaç) değişince bağlı personelin 'bolum' metni yeni yola göre güncellenir
    _syncBolum(ids, islem) {
      let n = 0;
      for (const id of ids) {
        const txt = this.pathText(id);
        for (const p of this.d.all("SELECT id,sicil_no,adi_soyadi,bolum FROM personeller WHERE org_id=?", [id])) {
          if ((p.bolum ?? "") === txt) continue;
          this.d.run("UPDATE personeller SET bolum=? WHERE id=?", [txt, p.id]);
          this.audit.change({ personel_id: p.id, sicil_no: p.sicil_no, adi_soyadi: p.adi_soyadi, islem, alan: "Bölüm", eski: p.bolum, yeni: txt });
          n++;
        }
      }
      return n;
    }
    // ---- Ana hesap / masraf yeri: düğümde tanımlanır, alt dallar devralır (en yakın dolu üst düğüm geçerli)
    effective(id) {
      const out = { ana_hesap: "", masraf_yeri: "", ana_hesap_src: null, masraf_yeri_src: null };
      let n = this.get(id), g = 0;
      while (n && g++ < 50) {
        for (const k of ["ana_hesap", "masraf_yeri"]) if (!out[k] && String(n[k] ?? "").trim()) {
          out[k] = String(n[k]).trim();
          out[k + "_src"] = n.id;
        }
        n = this.nodes.get(n.ust_id);
      }
      return out;
    }
    // Personelin kodlarını bağlı olduğu düğümün (devralınan) değerlerine çeker; düğümde değer yoksa personelin mevcut değerine dokunmaz
    applyCodes(ids, islem = "organizasyon: ana hesap / masraf yeri") {
      let n = 0;
      for (const id of ids) {
        const ef = this.effective(id);
        if (!ef.ana_hesap && !ef.masraf_yeri) continue;
        for (const p of this.d.all("SELECT id,sicil_no,adi_soyadi,ana_hesap,masraf_yeri FROM personeller WHERE org_id=?", [id])) {
          for (const [k, l] of [["ana_hesap", "Ana hesap"], ["masraf_yeri", "Masraf yeri"]]) {
            if (!ef[k] || (p[k] ?? "") === ef[k]) continue;
            this.d.run(`UPDATE personeller SET ${k}=? WHERE id=?`, [ef[k], p.id]);
            this.audit.change({ personel_id: p.id, sicil_no: p.sicil_no, adi_soyadi: p.adi_soyadi, islem, alan: l, eski: p[k], yeni: ef[k] });
            n++;
          }
        }
      }
      return n;
    }
    // Tek personel için (yeni kayıt / düğüm değişimi)
    applyCodesTo(personId) {
      const p = this.d.get("SELECT org_id FROM personeller WHERE id=?", [personId]);
      if (!p || p.org_id == null || !this.get(p.org_id)) return 0;
      const ef = this.effective(p.org_id), cur = this.d.get("SELECT id,sicil_no,adi_soyadi,ana_hesap,masraf_yeri FROM personeller WHERE id=?", [personId]);
      let n = 0;
      for (const [k, l] of [["ana_hesap", "Ana hesap"], ["masraf_yeri", "Masraf yeri"]]) {
        if (!ef[k] || (cur[k] ?? "") === ef[k]) continue;
        this.d.run(`UPDATE personeller SET ${k}=? WHERE id=?`, [ef[k], personId]);
        this.audit.change({ personel_id: personId, sicil_no: cur.sicil_no, adi_soyadi: cur.adi_soyadi, islem: "organizasyon: ana hesap / masraf yeri", alan: l, eski: cur[k], yeni: ef[k] });
        n++;
      }
      return n;
    }
    setCodes(id, { ana_hesap, masraf_yeri }) {
      const n = this.get(id);
      if (!n) throw new Error("Düğüm bulunamadı");
      const cl = (v) => {
        const t = String(v ?? "").trim();
        if (t.length > 40) throw new Error("Değer en çok 40 karakter olabilir");
        return t || null;
      };
      const a = cl(ana_hesap), m = cl(masraf_yeri);
      return this._mut(() => {
        this.d.run("UPDATE organizasyon SET ana_hesap=?, masraf_yeri=? WHERE id=?", [a, m, id]);
        this.dirty = true;
        const k = this.applyCodes(this.subtreeIds(id));
        this.audit.log("Organizasyon", `Ana hesap / masraf yeri: ${this.pathText(id)} → ${a || "—"} / ${m || "—"} (${k} personel alanı güncellendi)`);
        return k;
      });
    }
    rename(id, ad) {
      ad = this.clean(ad);
      const n = this.get(id);
      if (!n) throw new Error("Düğüm bulunamadı");
      if (this.nameTaken(ad, n.ust_id, id)) throw new Error(`“${ad}” bu üst düğümün altında zaten var`);
      return this._mut(() => {
        const old = this.pathText(id);
        this.d.run("UPDATE organizasyon SET ad=? WHERE id=?", [ad, id]);
        this.dirty = true;
        const k = this._syncBolum(this.subtreeIds(id), "organizasyon: yeniden adlandırma");
        this.audit.log("Organizasyon", `Yeniden adlandırıldı: ${old} → ${this.pathText(id)} (${k} personelin bölümü güncellendi)`);
        return k;
      });
    }
    validMoveTargets(id) {
      const bad = new Set(this.subtreeIds(id));
      return this.flat().filter((x) => !bad.has(x.node.id) && x.depth + 1 + this.subtreeDepth(id) < MAX_DEPTH);
    }
    subtreeDepth(id) {
      const n = this.get(id);
      return n && n.kids.length ? 1 + Math.max(...n.kids.map((k) => this.subtreeDepth(k.id))) : 0;
    }
    move(id, newUst) {
      const n = this.get(id);
      if (!n) throw new Error("Düğüm bulunamadı");
      if (newUst != null) {
        if (this.subtreeIds(id).includes(newUst)) throw new Error("Düğüm kendi alt dalına taşınamaz");
        if (!this.get(newUst)) throw new Error("Hedef bulunamadı");
        if (this.depth(newUst) + 2 + this.subtreeDepth(id) > MAX_DEPTH) throw new Error("Taşıma seviye sınırını aşar");
      }
      if (this.nameTaken(n.ad, newUst, id)) throw new Error(`“${n.ad}” hedef düğümün altında zaten var`);
      return this._mut(() => {
        const old = this.pathText(id), sira = Math.max(0, ...this.siblings(newUst).map((x) => x.sira)) + 1;
        this.d.run("UPDATE organizasyon SET ust_id=?, sira=? WHERE id=?", [newUst, sira, id]);
        this.dirty = true;
        const k = this._syncBolum(this.subtreeIds(id), "organizasyon: taşıma");
        this.applyCodes(this.subtreeIds(id));
        this.audit.log("Organizasyon", `Taşındı: ${old} → ${this.pathText(id)} (${k} personelin bölümü güncellendi)`);
        return k;
      });
    }
    reorder(id, dir) {
      const n = this.get(id);
      if (!n) return;
      const sib = this.siblings(n.ust_id), i = sib.findIndex((x) => x.id === id), j = i + dir;
      if (j < 0 || j >= sib.length) return;
      this._mut(() => {
        const order = sib.map((x) => x.id);
        [order[i], order[j]] = [order[j], order[i]];
        order.forEach((x, k) => this.d.run("UPDATE organizasyon SET sira=? WHERE id=?", [k + 1, x]));
      });
    }
    // to: düğüm kimliği (personel oraya taşınır) | null (personel "Tanımsız"a düşer, bölüm metni korunur)
    remove(id, to = null) {
      const ids = this.subtreeIds(id);
      if (!ids.length) throw new Error("Düğüm bulunamadı");
      if (to != null && ids.includes(to)) throw new Error("Personel silinen dalın içine taşınamaz");
      if (to != null && !this.get(to)) throw new Error("Hedef bulunamadı");
      return this._mut(() => {
        const label = this.pathText(id);
        let moved = 0, freed = 0;
        for (const nid of ids) {
          const people = this.d.all("SELECT id,sicil_no,adi_soyadi,bolum FROM personeller WHERE org_id=?", [nid]);
          for (const p of people) {
            if (to != null) {
              const txt = this.pathText(to);
              this.d.run("UPDATE personeller SET org_id=?, bolum=? WHERE id=?", [to, txt, p.id]);
              this.audit.change({ personel_id: p.id, sicil_no: p.sicil_no, adi_soyadi: p.adi_soyadi, islem: "organizasyon: düğüm silindi", alan: "Bölüm", eski: p.bolum, yeni: txt });
              moved++;
            } else {
              this.d.run("UPDATE personeller SET org_id=NULL WHERE id=?", [p.id]);
              freed++;
            }
          }
        }
        ids.forEach((x) => this.d.run("DELETE FROM organizasyon WHERE id=?", [x]));
        this.dirty = true;
        if (to != null) this.applyCodes([to]);
        this.audit.log("Organizasyon", `Silindi: ${label} (${ids.length} düğüm; ${moved} personel taşındı, ${freed} personel Tanımsız'a alındı)`);
        return { nodes: ids.length, moved, freed };
      });
    }
    // Düğüm başına personel sayıları: own (doğrudan), total (alt dallar dahil), aktifOwn, aktifTotal
    counts() {
      this.load();
      const m = /* @__PURE__ */ new Map();
      for (const id of this.nodes.keys()) m.set(id, { own: 0, total: 0, aktifOwn: 0, aktifTotal: 0 });
      for (const r of this.d.all(`SELECT org_id id, COUNT(*) n, SUM(CASE WHEN ${AYRILDI2} THEN 0 ELSE 1 END) a FROM personeller WHERE org_id IS NOT NULL GROUP BY org_id`)) {
        const x = m.get(r.id);
        if (!x) continue;
        x.own = r.n;
        x.aktifOwn = r.a || 0;
        let n = this.nodes.get(r.id), g = 0;
        while (n && g++ < 50) {
          const t = m.get(n.id);
          t.total += r.n;
          t.aktifTotal += r.a || 0;
          n = this.nodes.get(n.ust_id);
        }
      }
      return m;
    }
    // ---- Tanımsız bölümler: bir düğüme bağlı olmayan personelin mevcut bölüm metinleri
    unassigned() {
      return this.d.all(`SELECT COALESCE(NULLIF(TRIM(bolum),''),'') v, COUNT(*) n FROM personeller WHERE ${UNASSIGNED} GROUP BY v ORDER BY n DESC, v`);
    }
    unassignedAktif() {
      return this.d.get(`SELECT COUNT(*) c FROM personeller WHERE ${UNASSIGNED} AND NOT ${AYRILDI2}`).c;
    }
    unassignedTotal() {
      return this.d.get(`SELECT COUNT(*) c FROM personeller WHERE ${UNASSIGNED}`).c;
    }
    assignByBolum(value, orgId) {
      if (!this.get(orgId)) throw new Error("Düğüm bulunamadı");
      const txt = this.pathText(orgId);
      return this._mut(() => {
        const people = this.d.all(`SELECT id,sicil_no,adi_soyadi,bolum FROM personeller WHERE ${UNASSIGNED} AND COALESCE(NULLIF(TRIM(bolum),''),'')=?`, [value]);
        for (const p of people) {
          this.d.run("UPDATE personeller SET org_id=?, bolum=? WHERE id=?", [orgId, txt, p.id]);
          if ((p.bolum ?? "") !== txt) this.audit.change({ personel_id: p.id, sicil_no: p.sicil_no, adi_soyadi: p.adi_soyadi, islem: "toplu organizasyon ataması", alan: "Bölüm", eski: p.bolum, yeni: txt });
        }
        this.dirty = true;
        this.applyCodes([orgId], "toplu organizasyon ataması");
        this.audit.log("Organizasyon", `Toplu atama: “${value || "(boş)"}” → ${txt} (${people.length} personel)`);
        return people.length;
      });
    }
    // Bölüm metni bir düğümün tam yoluna ya da (tek bir düğümde geçen) adına birebir uyuyorsa otomatik atar; belirsiz olanlara dokunmaz
    autoMatch() {
      this.load();
      const byPath = /* @__PURE__ */ new Map(), byName = /* @__PURE__ */ new Map();
      for (const { node } of this.flat()) {
        const pk = trFold(this.pathText(node.id)), nk = trFold(node.ad);
        byPath.set(pk, [...byPath.get(pk) || [], node.id]);
        byName.set(nk, [...byName.get(nk) || [], node.id]);
      }
      let assigned = 0;
      const skipped = [];
      for (const { v, n } of this.unassigned()) {
        if (!v) continue;
        const k = trFold(v.replace(/\s*>\s*/g, SEP));
        const hit = byPath.get(k)?.length === 1 ? byPath.get(k) : byName.get(trFold(v));
        if (hit?.length === 1) assigned += this.assignByBolum(v, hit[0]);
        else skipped.push({ value: v, n, reason: hit?.length > 1 ? `${hit.length} düğümde aynı ad var` : "şemada karşılığı yok" });
      }
      return { assigned, skipped };
    }
    // Metin ya da ad dizisinden düğüm bulur: {status:'eslesti'|'belirsiz'|'kismi'|'yok'|'bos', id, names, count}
    resolve(input) {
      this.load();
      const nz = (x) => trFold(String(x).replace(/\s+/g, " ").trim());
      let names = Array.isArray(input) ? input.map((x) => String(x).trim()).filter(Boolean) : null;
      if (!names) {
        const t = String(input ?? "").trim();
        if (!t) return { status: "bos" };
        if (/[>›]/.test(t)) names = t.split(/\s*[>›]\s*/).map((x) => x.trim()).filter(Boolean);
        else {
          const byPath = this.flat().filter((x) => nz(this.pathText(x.node.id)) === nz(t));
          if (byPath.length === 1) return { status: "eslesti", id: byPath[0].node.id };
          const byName = this.flat().filter((x) => nz(x.node.ad) === nz(t));
          if (byName.length === 1) return { status: "eslesti", id: byName[0].node.id };
          return byName.length > 1 ? { status: "belirsiz", count: byName.length, names: [t] } : { status: "yok", names: [t] };
        }
      }
      if (!names.length) return { status: "bos" };
      let cur = null, found = 0;
      for (const n of names) {
        const hit = this.siblings(cur).find((k) => nz(k.ad) === nz(n));
        if (!hit) break;
        cur = hit.id;
        found++;
      }
      return found === names.length ? { status: "eslesti", id: cur } : { status: found ? "kismi" : "yok", names, found };
    }
    // ---- Toplu ekleme
    previewPaths(paths) {
      this.load();
      const byKey = /* @__PURE__ */ new Map();
      for (const n of this.nodes.values()) byKey.set(`${n.ust_id ?? ""}|${trFold(n.ad)}`, n.id);
      const newKeys = /* @__PURE__ */ new Set(), created = [];
      let existing = 0;
      for (const p of paths) {
        let cur = "";
        p.forEach((name, i) => {
          const k = `${cur}|${trFold(name)}`;
          const id = byKey.get(k);
          if (id != null) {
            cur = String(id);
            if (i === p.length - 1) existing++;
            return;
          }
          if (!newKeys.has(k)) {
            newKeys.add(k);
            created.push({ path: p.slice(0, i + 1), depth: i });
          }
          cur = "n:" + k;
        });
      }
      return { created, existing, tooDeep: paths.some((p) => p.length > MAX_DEPTH) };
    }
    applyPaths(paths) {
      if (paths.some((p) => p.length > MAX_DEPTH)) throw new Error(`Yol en fazla ${MAX_DEPTH} seviye olabilir`);
      return this._mut(() => {
        let created = 0;
        for (const p of paths) {
          let cur = null;
          for (const raw of p) {
            const name = this.clean(raw);
            const hit = this.siblings(cur).find((n) => trFold(n.ad) === trFold(name));
            if (hit) cur = hit.id;
            else {
              cur = this.add(name, cur);
              created++;
            }
          }
        }
        this.audit.log("Organizasyon", `Toplu ekleme: ${created} yeni düğüm`);
        return created;
      });
    }
  };

