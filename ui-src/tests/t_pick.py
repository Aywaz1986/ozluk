from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    pid=pg.evaluate('''()=>{const c=__ctx,d=c.database;const a=c.org.add("Dir A"),m=c.org.add("Mud 1",a);c.org.add("Mud 2",a);
      const id=c.repo.create({sicil_no:'1',adi_soyadi:'K1'},{org:m});c.bus.emit("personel:open",{id});return id}''')
    pg.wait_for_timeout(500)
    pg.evaluate('()=>document.querySelector("[data-act=edit]").click()');pg.wait_for_timeout(400)
    print(pg.evaluate('()=>document.querySelector("[data-orgfield]")?.outerHTML.slice(0,300)'))
    pg.evaluate('()=>{window.__n=0;new MutationObserver(()=>{window.__n++}).observe(document.querySelector(".orgpick").parentElement,{childList:true,subtree:true})}')
    pg.click('.orgpick-btn');pg.wait_for_timeout(400)
    print('muts',pg.evaluate('()=>window.__n'),pg.evaluate('()=>!!document.querySelector(".orgpick-panel")'))
    print(pg.evaluate('()=>{const p=document.querySelector(".orgpick-panel");const r=p.getBoundingClientRect();const e=document.elementFromPoint(r.left+30,r.top+30);return {z:getComputedStyle(p).zIndex,top:e&&e.className,r:[r.left,r.top,r.width,r.height]}}'))
    pg.click('.orgpick-panel [data-v="3"]');pg.wait_for_timeout(500)
    print(pg.evaluate('()=>({panel:!!document.querySelector(".orgpick-panel"),val:document.querySelector(".orgpick-val")?.textContent})'))
    print(errs);b.close()
