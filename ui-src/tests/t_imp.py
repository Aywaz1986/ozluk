from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    pg.evaluate('''()=>{const w=new ImportWizard(__ctx);window.__w=w;w.open();
      w.src={kind:"sheet",name:"t.xlsx",sheets:[{name:"S",rows:[["Sicil No","Adı Soyadı","Ayakkabı No","Yaka Kartı Tarihi","Not"],["101","Ali Veli",42,"01.02.2024","a"],["102","Ayşe Can",38,"03.04.2024","b"]]}]};
      w.sheetIdx=0;w.headerRow=0;w.step=2;w.render();}''')
    pg.click('[data-w=next]');pg.wait_for_timeout(300)
    print('block:',pg.evaluate('()=>(document.querySelector("details.photo-det")||{}).innerText'))
    # tick Ayakkabı No and Yaka Kartı Tarihi, leave Not
    pg.evaluate('''()=>{for(const ci of [2,3]){const i=document.querySelector(`[data-nc=on][data-ci="${ci}"]`);i.checked=true;i.dispatchEvent(new Event("change",{bubbles:true}))}}''')
    # cancel path
    pg.click('[data-w=next]');pg.wait_for_timeout(400)
    print('confirm:',pg.evaluate('()=>(document.querySelector(".confirm-msg")||{}).innerText'))
    pg.click('text=Vazgeç >> nth=-1');pg.wait_for_timeout(300)
    print('after cancel fields:',pg.evaluate('()=>__ctx.cfields.list().length'),'step',pg.evaluate('()=>__w.step'))
    pg.click('[data-w=next]');pg.wait_for_timeout(400)
    pg.click('text=Evet, ekle');pg.wait_for_timeout(800)
    print('step',pg.evaluate('()=>__w.step'),'fields',pg.evaluate('()=>__ctx.cfields.list().map(f=>f.etiket+":"+f.tur)'))
    print('recs',pg.evaluate('()=>__w.recs.map(r=>r.status+"|"+r.sicil+"|"+JSON.stringify(r.data||r.vals||{}).slice(0,160))'))
    pg.click('[data-w=commit]');pg.wait_for_timeout(1000)
    print('db',pg.evaluate('()=>__ctx.database.all("SELECT * FROM personeller").map(r=>Object.entries(r).filter(([k,v])=>/^ek_|sicil/.test(k)).map(x=>x.join("=")).join(","))'))
    print(errs);b.close()
