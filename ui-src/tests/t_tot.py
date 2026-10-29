from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page()
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    print(pg.evaluate('''()=>{const c=__ctx,d=c.database;
      const a=c.org.add("A"),b2=c.org.add("B");
      d.run("INSERT INTO personeller (sicil_no,adi_soyadi,org_id) VALUES ('1','x',?),('2','y',?),('3','z',NULL)",[a,b2]);
      d.run("INSERT INTO personeller (sicil_no,adi_soyadi,ayrilis_tarihi) VALUES ('4','l','2025-01-01')");
      c.repo.setSayacAyar({ayrilan:true,bagsiz:true,org:[b2]});
      const r=c.repo.analytics();return JSON.stringify({t:r.toplam,a:r.aktif,l:r.ayrilan})}'''))
    b.close()
