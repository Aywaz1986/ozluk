import json,sys
from playwright.sync_api import sync_playwright
JS=open('tests/t_fssize.py').read().split("JS='''")[1].split("'''")[0]
out={}
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1400,'height':900})
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    pg.evaluate('''()=>{const c=__ctx;for(let i=1;i<=6;i++)c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum) VALUES (?,?,?)",["S"+i,"Kişi "+i,"A > B"]);c.bus.emit("db:changed",{})}''')
    pg.wait_for_timeout(400)
    def snap(t): out[t]=pg.evaluate(JS)
    def close():
        for _ in range(3): pg.keyboard.press('Escape');pg.wait_for_timeout(80)
    for nav in ("analiz","talep","album","liste"):
        pg.click('[data-nav=%s]'%nav);pg.wait_for_timeout(500);snap(nav)
    for ev in ("health","log","dup","import","export","bulkout"):
        pg.evaluate('(ev)=>__ctx.bus.emit("ui:"+ev)',ev);pg.wait_for_timeout(600);snap(ev);close()
json.dump(out,open(sys.argv[1],'w'))
