from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    pid=pg.evaluate('''()=>{const c=__ctx;c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum,e_mail) VALUES ('7','Ali Veli','x','a@b.co')");return c.database.get("SELECT id FROM personeller").id}''')
    for tur in ('eksik','yeni'):
        pg.evaluate('(a)=>__ctx.bus.emit("info:request",{personId:a[0],tur:a[1]})',[pid,tur]);pg.wait_for_timeout(500)
        print(tur,pg.evaluate('()=>({chk:[...document.querySelectorAll(".bt-chk")].map(x=>x.textContent.trim().replace(/\\s+/g," ")),info:(document.querySelector(".bt-info")||{}).textContent})'))
        for _ in range(3): pg.keyboard.press('Escape');pg.wait_for_timeout(100)
    print(errs)
