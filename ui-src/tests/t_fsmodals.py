from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1400,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:150]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    pg.evaluate('''()=>{const c=__ctx;for(let i=1;i<=3;i++)c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum) VALUES (?,?,?)",["S"+i,"Kişi "+i,"A > B"]);c.bus.emit("db:changed",{})}''')
    pg.wait_for_timeout(400)
    def mods(): return pg.evaluate('()=>[...document.querySelectorAll(".modal")].map(m=>m.querySelector(".modal-title").textContent+" => "+(m.className.match(/fs-\\w+/)||["YOK"])[0])')
    def close():
        for _ in range(4): pg.keyboard.press('Escape');pg.wait_for_timeout(80)
    pg.click('[data-nav=liste]');pg.wait_for_timeout(400)
    pg.click('button:has-text("Yeni personel")');pg.wait_for_timeout(700);print('wizard',mods());close()
    pg.click('#twrap tbody tr >> nth=0');pg.wait_for_timeout(500)
    print('kart buttons',pg.evaluate('()=>[...document.querySelectorAll(".modal button")].map(b=>b.textContent.trim()).filter(Boolean).slice(0,40)'))
    for t in ("Ayrılış","Ek bilgi","Yazdır","PDF"):
        l=pg.locator('.modal button:has-text("%s")'%t)
        if l.count():
            try: l.first.click();pg.wait_for_timeout(600);print(t,mods())
            except Exception as e: print(t,'fail',str(e)[:80])
            pg.keyboard.press('Escape');pg.wait_for_timeout(100)
    close()
    print('ERR',errs)
