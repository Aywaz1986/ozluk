from playwright.sync_api import sync_playwright
import zipfile,io
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1300,'height':950},accept_downloads=True)
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    print(pg.evaluate('''()=>{const c=__ctx,d=c.database;
      for(const [s,n,m] of [['11','Ali Yılmaz','a@x.co'],['12','Ayşe Çelik',''],['13','Can Öz','c@x.co']])d.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum,e_mail) VALUES (?,?,?,?)",[s,n,'x',m]);
      return JSON.stringify(c.org.flat().map(x=>x.node.ad))}'''))
    pg.evaluate('()=>__ctx.bus.emit("info:bulk",{})');pg.wait_for_timeout(400)
    pg.fill('#bkQ','ali');pg.wait_for_timeout(200)
    pg.evaluate('()=>{const i=document.querySelector("[data-p]");i.checked=true;i.dispatchEvent(new Event("change",{bubbles:true}))}')
    pg.fill('#bkQ','ay');pg.wait_for_timeout(200)
    pg.evaluate('()=>{const i=[...document.querySelectorAll("[data-p]")].find(x=>!x.checked);i.checked=true;i.dispatchEvent(new Event("change",{bubbles:true}))}')
    print(pg.inner_text('#bkSum'))
    print(pg.evaluate('()=>({dis:document.querySelector("[data-bkgo]").disabled,sum:document.querySelector("#bkSum").innerText})'))
    print(pg.evaluate('()=>({w:document.querySelectorAll(".modal-wrap").length,g:document.querySelectorAll("[data-bkgo]").length,t:[...document.querySelectorAll(".modal-title")].map(x=>x.textContent)})'))
    pg.on('console',lambda m:print('C',m.text[:300]));pg.on('dialog',lambda d:d.dismiss())
    with pg.expect_download() as dl: pg.evaluate('()=>document.querySelector("[data-bkgo]").click()')
    z=zipfile.ZipFile(dl.value.path());print(dl.value.suggested_filename,z.namelist());print(z.read('Ozet.csv').decode('utf-8-sig'))
    print(pg.evaluate('()=>({n:__ctx.requests.list().length,prog:document.querySelector("#bkProg")?.innerText,toast:[...document.querySelectorAll(".toast")].map(x=>x.innerText)})'))
    print(errs);b.close()
