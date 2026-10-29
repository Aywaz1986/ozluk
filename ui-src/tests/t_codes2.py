from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page()
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    print(pg.evaluate('''()=>{const c=__ctx,d=c.database;
      d.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum) VALUES ('1','A','Dir X'),('2','B','Dir X')");
      const a=c.org.add("Dir X");c.org.setCodes(a,{ana_hesap:"900",masraf_yeri:"M9"});
      const n=c.org.autoMatch();
      return JSON.stringify([n.assigned,d.all("SELECT ana_hesap,masraf_yeri FROM personeller")])}'''))
    b.close()
