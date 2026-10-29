import sys
from playwright.sync_api import sync_playwright
mock=open('/home/claude/ozb/tests/mockfs.js').read()
def run(page_url, label):
    with sync_playwright() as p:
        b=p.chromium.launch();pg=b.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        pg.goto(page_url);pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500);pg.evaluate(mock)
        r=pg.evaluate('''async()=>{const c=__ctx;const d=new MockDir("ortak");
          try{await c.fileStore.connect(d,{silent:true})}catch(e){return {err:e.message}}
          return {names:[...d.m.keys()],backupDir:!!c.fileStore.backupDir,connected:c.store.get("connected"),tooOld:c.store.get("tooOld"),ro:c.store.get("readOnly")}}''')
        print(label,r,errs);b.close()
run('file:///tmp/test_ctx.html','ADMIN')
run('file:///tmp/user_ctx.html','USER ')
