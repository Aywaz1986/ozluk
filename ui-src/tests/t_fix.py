from playwright.sync_api import sync_playwright
mock=open('/home/claude/ozb/tests/mockfs.js').read()
with sync_playwright() as p:
    b=p.chromium.launch();errs=[]
    pg=b.new_page(viewport={'width':1366,'height':800});pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500);pg.evaluate(mock)
    pg.evaluate('''async()=>{const c=__ctx;const d=new MockDir("o");await c.fileStore.connect(d,{silent:true});
     const ins=(s,a,g,m,tc,dt)=>c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi,gsm_no,e_mail,tc_kimlik_no,dogum_tarihi) VALUES (?,?,?,?,?,?)",[s,a,g||null,m||null,tc||null,dt||null]);
     ins("1","AHMET YILMAZ","0532 123 45 67","Ali@Mail.COM ","123 456 789 01","15.03.1985");
     ins("2","ayşe  kaya","+90 (532) 123 45 67","a@b.com","12345678901","1990-01-02");
     ins("3","Mehmet Demir","5321234567","x y@z","1234","31.02.1990");
     ins("4","İLKNUR ŞAHİN","","", "","");
     ins("5","Ali 2","", "", "", "")}''')
    pg.evaluate("__ctx.bus.emit('ui:health')");pg.wait_for_timeout(500)
    pg.click('[data-a=fix]');pg.wait_for_timeout(300)
    print(pg.evaluate("[...document.querySelectorAll('.modal:last-of-type tbody tr, #modalRoot tbody tr')].map(r=>r.innerText.replace(/\\s+/g,' ')).slice(-12)"))
    print(pg.evaluate("document.querySelector('[data-n]').textContent"))
    pg.click('input[name=adm][value=soyad]');pg.wait_for_timeout(200)
    print([r for r in pg.evaluate("[...document.querySelectorAll('tbody tr')].map(r=>r.innerText.replace(/\\s+/g,' '))") if 'Adı' in r])
    pg.click('button.btn[data-go]');pg.wait_for_timeout(900);print('toast:',pg.evaluate('document.getElementById("toastRoot")?.innerText'))
    print(pg.evaluate("__ctx.database.all('SELECT sicil_no,adi_soyadi,gsm_no,e_mail,tc_kimlik_no,dogum_tarihi FROM personeller ORDER BY sicil_no').map(r=>Object.values(r).join('|'))"))
    print(pg.evaluate("__ctx.database.all('SELECT islem,alan,eski_deger,yeni_deger,sebep FROM personel_degisiklik LIMIT 3')"))
    print('errs',errs);b.close()
