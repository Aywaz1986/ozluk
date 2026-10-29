from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1200,'height':800})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:150]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    pg.evaluate('''()=>{const c=__ctx;c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum,gsm_no,e_mail) VALUES (?,?,?,?,?)",["S1","Ahmet Mehmet Yılmaz","Üretim Direktörlüğü > Montaj Müdürlüğü > Mekanik Montaj Şefliği > Teknisyen Grubu","05321234567","ahmet.yilmaz@kurum.com.tr"]);
      c.store.set({cols:["sicil_no","adi_soyadi","bolum","gsm_no","e_mail","durum"]});c.bus.emit("db:changed",{})}''')
    pg.click('[data-nav=liste]');pg.wait_for_timeout(600)
    print(pg.evaluate('''()=>{const tw=document.querySelector("#twrap");return JSON.stringify({sw:tw.scrollWidth,cw:tw.clientWidth,
      cells:[...document.querySelectorAll("#twrap tbody tr:first-child td")].map(td=>[td.className,Math.round(td.getBoundingClientRect().height),td.textContent.trim().slice(0,20)])})}'''))
    pg.screenshot(path='/tmp/tbl.png')
    print('boot present:',pg.evaluate('!!document.getElementById("boot")'),errs)
