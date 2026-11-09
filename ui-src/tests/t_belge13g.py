from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1200,'height':850});errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file:///tmp/idx.html");pg.wait_for_timeout(3000)
    r=pg.evaluate("""(async()=>{const c=__ozlukApp.ctx,o={};c.access.apply();
      let pid=c.database.get("SELECT id FROM personeller LIMIT 1")?.id;if(!pid){c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi) VALUES (?,?)",["T1","Test Kisi"]);pid=c.database.get("SELECT id FROM personeller LIMIT 1").id}
      o.ustCubuk=!!document.getElementById("b_belgeler");
      const m=__ozlukApp.modal;m.open(pid);m.tab=9;m.render();
      document.querySelector('[data-bg=toplu]').click();await new Promise(r=>setTimeout(r,300));
      o.kart=!!document.querySelector(".bdroot");o.def=document.querySelector("#bdDef")?.value;
      return JSON.stringify(o)})()""")
    print(r)
    pg.evaluate("document.querySelector('.bdroot')?.closest('.modal-wrap,.modal')?.querySelector('[data-x]')?.click()")
    print(pg.evaluate("""(()=>{__ozlukApp.fonts.open();const t=document.querySelector('[data-st=docs]')||[...document.querySelectorAll('.stabbtn')].find(b=>/belge/i.test(b.textContent));t&&t.click();return !!document.querySelector('[data-bb=toplu]')})()"""))
    pg.evaluate("document.querySelector('[data-bb=toplu]')?.click()");pg.wait_for_timeout(300)
    print("ayardan:",pg.evaluate("!!document.querySelector('.bdroot')"));print("errs",errs);b.close()
