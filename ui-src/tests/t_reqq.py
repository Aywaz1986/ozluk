from playwright.sync_api import sync_playwright
mock=open('/home/claude/ozb/tests/mockfs.js').read()
with sync_playwright() as p:
    b=p.chromium.launch();errs=[]
    pg=b.new_page(viewport={'width':1366,'height':800});pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500);pg.evaluate(mock)
    pg.evaluate('''async()=>{const c=__ctx;await c.fileStore.connect(new MockDir("o"),{silent:true});
     const names=["İlknur Şahin","Murat Ünal","Ayşe Kaya","Ali Veli"];
     names.forEach((n,i)=>{c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi,e_mail) VALUES (?,?,?)",[String(i+1),n,"k"+i+"@x.com"]);
       const id=c.database.get("SELECT id FROM personeller WHERE sicil_no=?",[String(i+1)]).id;
       c.requests.create({personelId:id,tur:"eksik",keys:["gsm_no"],eposta:"k"+i+"@x.com",sonTarih:"2030-01-01"})});
     c.store.set({view:"talep"})}''')
    pg.wait_for_timeout(500)
    print(pg.evaluate("document.querySelector('#btQ')?!!1:'yok'"))
    pg.click('#btQ');pg.keyboard.type('unal')
    pg.wait_for_timeout(300)
    print(pg.evaluate("[document.activeElement.id,document.querySelector('#btQ').value,[...document.querySelectorAll('.bt-tbl tbody tr')].map(r=>r.innerText.replace(/\\s+/g,' ').slice(0,30)),document.querySelector('.bt-tab').innerText]"))
    pg.fill('#btQ','ilk');pg.wait_for_timeout(200)
    print(pg.evaluate("[...document.querySelectorAll('.bt-tbl tbody tr')].length"))
    pg.fill('#btQ','zzz');pg.wait_for_timeout(200);print(pg.evaluate("document.querySelector('.bt-empty')?.innerText"))
    print(errs);b.close()
