from playwright.sync_api import sync_playwright
mock=open('/home/claude/ozb/tests/mockfs.js').read()
with sync_playwright() as p:
    b=p.chromium.launch();errs=[]
    pg=b.new_page();pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500);pg.evaluate(mock)
    pg.evaluate('''async()=>{const c=__ctx;const d=new MockDir("o");await c.fileStore.connect(d,{silent:true});c.org.add("Dir A",null)}''')
    pg.evaluate("__ctx.copies.manager.open()");pg.wait_for_timeout(300)
    pg.click('[data-cm=new]');pg.wait_for_timeout(300)
    st=lambda:pg.evaluate("[...document.querySelectorAll('#cfPerms [data-p]:checked')].map(x=>x.dataset.p).join(',')")
    print('yeni kapsamsız:',st())
    pg.click('#cfScoped');pg.wait_for_timeout(100);print('kapsamlı işaretlenince:',st())
    pg.click('#cfPerms [data-p=delete]');pg.click('#cfScoped');pg.wait_for_timeout(100);print('dokununca kapsam değişse de korunur:',st())
    pg.click('[data-f=pdef]');print('varsayılan (kapsamsız):',st())
    pg.fill('#cfAd','Test');pg.fill('#cfKod','K1')
    pg.evaluate("document.querySelectorAll('#cfPerms [data-p]').forEach(x=>x.checked=['edit','delete'].includes(x.dataset.p))")
    pg.click('[data-f=save]');pg.wait_for_timeout(400)
    print('kayıt:',pg.evaluate("JSON.stringify(__ctx.copies.read()[0].yetkiler)"),'| liste:',pg.evaluate("document.querySelector('.cm-t').innerText.replace(/\\s+/g,' ').slice(0,200)"))
    print('errs',errs);b.close()
