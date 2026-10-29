from playwright.sync_api import sync_playwright
mock=open('/home/claude/ozb/tests/mockfs.js').read()
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(accept_downloads=True);pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500);pg.evaluate(mock)
    pg.evaluate('''async()=>{const c=__ctx;const d=new MockDir("ortak");await c.fileStore.connect(d,{silent:true});
      const A=c.org.add("Dir A",null),B=c.org.add("Dir B",null);c.repo.create({sicil_no:"1",adi_soyadi:"Ali"},{org:A});
      c.sgroups.save([{id:"g1",ad:"HASC",aktif:true,kart:true,units:[B],persons:[]}])}''')
    pg.click('text=Ayarlar');pg.wait_for_timeout(300)
    pg.click('.modal button:has-text("Kullanıcılar ve güvenlik")');pg.wait_for_timeout(300)
    pg.click('button[data-a=ucopy]');pg.wait_for_timeout(300)
    print('modal title',pg.inner_text('.modal-title >> nth=-1'))
    pg.click('button[data-cm=new]');pg.wait_for_timeout(200)
    pg.fill('#cfAd','HASC IK');pg.check('#cfScoped');pg.check('[data-g=g1]');pg.check('[data-u]:nth-of-type(1)') if False else None
    with pg.expect_download() as d: pg.click('button[data-f=savedl]')
    print('dl',d.value.suggested_filename)
    pg.wait_for_timeout(300)
    # simulate a heartbeat + log of that copy
    pg.evaluate('''()=>{const c=__ctx;const e=c.copies.read()[0];
      c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES (?,?)",["kopya_son_"+e.id,JSON.stringify({t:"2026-10-15 11:00:00",v:"2026.10.14.01",k:"Ayse"})]);
      c.database.run("INSERT INTO islem_log (tarih_saat,islem_turu,aciklama,kullanici) VALUES (?,?,?,?)",["2026-10-15 11:05:00","Personel güncelleme","x","Ayse (Düzenleyici) [K-"+e.id+"]"])}''')
    pg.click('button[data-cm=refresh]');pg.wait_for_timeout(200)
    print(pg.inner_text('.cm-t'))
    # raise min then see durum, cancel, delete
    print('kod cell:',pg.inner_text('.cm-t tbody td:nth-child(3)'))
    pg.click('button[data-cm=cancel]');pg.wait_for_timeout(100);print('cancel:',pg.inner_text('.cm-t tbody td:nth-child(4)'))
    pg.screenshot(path='/tmp/cm.png')
    # health in scoped copy later
    pg.click('button[data-cm=del]');pg.wait_for_timeout(200);pg.click('text=Evet, sil');pg.wait_for_timeout(200)
    print('left',pg.evaluate('__ctx.copies.read().length'))
    print('errs',errs);b.close()
