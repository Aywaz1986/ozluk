from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1400,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:150]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    r=pg.evaluate('''()=>{const o={};
      o.def=printCss("body{font:11pt/1.35 \\"Segoe UI\\",Calibri,Arial}h2{font-size:11.5pt}@page{margin:14mm}");
      localStorage.setItem("ozluk_font_settings_v1",JSON.stringify({cikti:{size:14,font:"Tahoma"}}));
      o.big=printCss("body{font:11pt/1.35 \\"Segoe UI\\",Calibri,Arial}h2{font-size:11.5pt}@page{margin:14mm}");
      localStorage.removeItem("ozluk_font_settings_v1");return o}''')
    print(r)
    # settings UI rows & defaults
    pg.click('#b_settings');pg.wait_for_selector('[data-size]')
    print(pg.evaluate('()=>[...document.querySelectorAll("[data-size]")].map(i=>i.dataset.size+"="+i.value).join(" ")'))
    pg.fill('[data-size=cikti]','14');pg.fill('[data-size=album]','15')
    pg.click('[data-a=save]');pg.wait_for_timeout(300)
    print(pg.evaluate('localStorage.getItem("ozluk_font_settings_v1")'),pg.evaluate('getComputedStyle(document.documentElement).getPropertyValue("--fs-album")'))
    print('ERR',errs)
