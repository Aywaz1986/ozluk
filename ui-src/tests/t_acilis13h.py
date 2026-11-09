from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1100,'height':760});errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.add_init_script("window.chrome=window.chrome||{};window.chrome.webview={addEventListener(){},postMessage(){}};")
    pg.goto("file:///tmp/idx.html");pg.wait_for_timeout(1500)
    print("splash gorunur:",pg.evaluate("!!document.getElementById('splash')&&!document.getElementById('splash').hidden"),"banner:",pg.evaluate("(document.getElementById('banner')||{}).textContent||''")[:40])
    pg.screenshot(path="/tmp/splash.png")
    pg.evaluate("__ozlukApp.ctx&&0")
    print("errs",errs);b.close()
    b=p.chromium.launch();pg=b.new_page();pg.goto("file:///tmp/idx.html");pg.wait_for_timeout(1500)
    print("tarayici splash:",pg.evaluate("document.getElementById('splash').hidden"));b.close()
