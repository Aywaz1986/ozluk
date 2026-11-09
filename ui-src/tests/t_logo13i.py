from playwright.sync_api import sync_playwright
PNG="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC"
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':900,'height':600});errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.add_init_script("window.chrome=window.chrome||{};window.chrome.webview={addEventListener(){},postMessage(){}};localStorage.setItem('ozluk_logo_v1','%s')"%PNG)
    pg.goto("file:///tmp/idx.html");pg.wait_for_timeout(1200)
    print("splash logo img:",pg.evaluate("!!document.querySelector('#splash img.sp-logo')"),"svg:",pg.evaluate("!!document.querySelector('#splash svg')"))
    pg.evaluate("window.__ozlukApp.ctx.database.run(\"DELETE FROM ayarlar WHERE anahtar='logo_data'\")")
    print("push/sync:",pg.evaluate("""(()=>{const f=__ozlukApp.fonts,d=__ozlukApp.ctx.database;f.pushLogo('data:image/png;base64,AAAA');const a=d.get("SELECT deger FROM ayarlar WHERE anahtar='logo_data'").deger;localStorage.removeItem('ozluk_logo_v1');f.syncLogo();return [a,localStorage.getItem('ozluk_logo_v1')]})()"""))
    print("errs",errs);b.close()
