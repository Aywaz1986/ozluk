from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    r=pg.evaluate('''()=>{const c=__ctx,o={};
      c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum,asel_deneyimi) VALUES ('1','Ali','A','Proje X')");
      c.database.reloadFields();
      const tab4=FIELDS.filter(f=>f.tab===4).map(f=>f.k+(f.w===0?"(dar)":""));o.tab4=tab4.join(",");
      c.cfields.setStdView("asel_deneyimi",{l:"Aselsan görev geçmişi",tab:3});
      o.l=FIELD_MAP.asel_deneyimi.l;o.tab=FIELD_MAP.asel_deneyimi.tab;o.col=COLUMNS.find(x=>x.k==="asel_deneyimi").l;
      try{c.cfields.setStdView("lise",{l:"Lisans",tab:4})}catch(e){o.clash=e.message}
      c.cfields.moveStd("asel_deneyimi",-1);o.order3=FIELDS.filter(f=>f.tab===3).map(f=>f.k).join(",");
      o.stored=c.database.get("SELECT deger FROM ayarlar WHERE anahtar='alan_gorunum'").deger.slice(0,80);
      c.cfields.resetStdView("asel_deneyimi");o.back=FIELD_MAP.asel_deneyimi.l+"/"+FIELD_MAP.asel_deneyimi.tab;
      return JSON.stringify(o)}''')
    print(r)
    # wizard step 3 contains asel next to bolume
    pg.click('[data-nav=liste]');pg.wait_for_timeout(300);pg.click('button:has-text("Yeni personel")');pg.wait_for_timeout(500)
    print(pg.evaluate('''()=>{const s=document.querySelector(".modal").textContent;return /Aselsan deneyimi/.test(s)}'''))
    print(pg.evaluate('()=>[...document.querySelectorAll(".modal .wizstep,.modal .wiz-step")].length'))
    pg.screenshot(path='/tmp/wiz.png');print(errs)
