from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    pg.evaluate('()=>{localStorage.setItem("ozluk_kisi","Murat");localStorage.setItem("diger","x");sessionStorage.setItem("ozluk_sid","s")}')
    pg.click('#b_settings');pg.click('[data-st=veri]');pg.click('[data-a=wipe]');pg.wait_for_selector('#wpOk')
    print('fd disabled:',pg.evaluate('document.querySelector("#wpFd").disabled'),'btn disabled:',pg.evaluate('document.querySelector("[data-go]").disabled'))
    pg.fill('#wpOk','SİL');print('btn after:',pg.evaluate('document.querySelector("[data-go]").disabled'))
    pg.click('[data-go]');pg.wait_for_timeout(2600);pg.wait_for_function('window.__ctx')
    print(pg.evaluate('()=>JSON.stringify({kisi:localStorage.getItem("ozluk_kisi"),diger:localStorage.getItem("diger"),sid:sessionStorage.getItem("ozluk_sid")})'))
    print(errs)
