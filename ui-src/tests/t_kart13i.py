from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1100,'height':700});errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.add_init_script("window.chrome=window.chrome||{};window.chrome.webview={addEventListener(){},postMessage(){}};")
    pg.goto("file:///tmp/idx.html");pg.wait_for_timeout(2500);pg.evaluate("document.getElementById(\"splash\")?.remove();document.getElementById(\"srvOv\")?.remove()")
    pg.evaluate("(()=>{const s=__ozlukApp.ctx.server;s.me={rol:'yonetici',ad:'Test',hesap:'ASELSAN\\\\test'};s.args={server:'toka03',database:'SST_Ozluk'};s._bar&&s._bar()})()")
    pg.wait_for_timeout(400)
    g=lambda:pg.evaluate("(()=>{const c=document.getElementById('srvBar').getBoundingClientRect(),n=[...document.querySelectorAll('#side .nav')].pop().getBoundingClientRect(),s=document.getElementById('side').getBoundingClientRect();return {sidePB:getComputedStyle(document.getElementById('side')).paddingBottom,kucuk:document.getElementById('srvBar').classList.contains('kucuk'),cardL:c.left,cardR:c.right,cardT:c.top,sideR:s.right,navL:n.left,navB:n.bottom}})()")
    print(g());pg.screenshot(path="/tmp/kart1.png")
    pg.click('#srvCol');pg.wait_for_timeout(300);print(g());pg.screenshot(path="/tmp/kart2.png");print(errs);b.close()
