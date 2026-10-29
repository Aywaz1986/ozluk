from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1200,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    r=pg.evaluate('''()=>{const c=__ctx,d=c.database,o={};
      d.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum,kan_grubu,msb_no) VALUES ('A1','Aktif Kisi','x','0 Rh+',NULL)");
      d.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum,kan_grubu,ayrilis_tarihi) VALUES ('H1','Hasc Kisi','y',NULL,NULL)");
      d.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum,kan_grubu,ayrilis_tarihi) VALUES ('L1','Ayrilan Kisi','z',NULL,'2025-01-01')");
      const ids=d.all("SELECT id,sicil_no FROM personeller ORDER BY id");const id=s=>ids.find(x=>x.sicil_no===s).id;
      c.sgroups.save([{id:"g1",ad:"HASC",aktif:true,units:[],persons:[id("H1")]}]);
      const rec=s=>({...d.get("SELECT * FROM personeller WHERE sicil_no=?",[s])});
      o.before=["A1","H1","L1"].map(s=>c.sgroups.applies("kan_grubu",rec(s)));
      c.cfields.setScope("kan_grubu",["grp:g1"]);
      o.hasc=["A1","H1","L1"].map(s=>c.sgroups.applies("kan_grubu",rec(s)));
      o.shows=["A1","H1","L1"].map(s=>c.sgroups.shows("kan_grubu",rec(s)));  // A1 has value -> shown
      c.cfields.setScope("kan_grubu",["ayrilan"]);
      o.ayr=["A1","H1","L1"].map(s=>c.sgroups.applies("kan_grubu",rec(s)));
      c.cfields.setScope("kan_grubu",["aktif","grp:g1"]);
      o.akt=["A1","H1","L1"].map(s=>c.sgroups.applies("kan_grubu",rec(s)));
      // msb eksik analiz
      const base=c.repo.analytics().msbNoYok;
      c.cfields.setScope("msb_no",["grp:g1"]);
      o.msbNoYok=[base,c.repo.analytics().msbNoYok];
      
      o.persisted=d.fieldScope();
      o.sql=c.sgroups.sqlFor("msb_no");
      try{c.cfields.setScope("sicil_no",["aktif"])}catch(e){o.locked=e.message}
      c.sgroups.save([]);o.pruned=d.fieldScope();
      return o}''')
    print(r)
    # card UI
    pg.evaluate('''()=>{const c=__ctx;c.cfields.setScope("kan_grubu",["ayrilan"]);}''')
    pg.evaluate('''()=>{const c=__ctx;const id=c.database.get("SELECT id FROM personeller WHERE sicil_no='H1'").id;window.__id=id;c.bus.emit("person:open",{id})}''')
    pg.wait_for_timeout(500)
    print('modal?',pg.evaluate('!!document.querySelector(".modal")'),errs)
    b.close()
