from playwright.sync_api import sync_playwright
mock=open('/home/claude/ozb/tests/mockfs.js').read()
with sync_playwright() as p:
    b=p.chromium.launch()
    a=b.new_page();a.goto('file:///tmp/test_ctx.html');a.wait_for_function('window.__ctx');a.wait_for_timeout(500);a.evaluate(mock)
    for sicil in ("A1","A2"): a.evaluate('(s)=>__ctx.database.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum) VALUES (?,?,?)",[s,"Kisi "+s,"x"])',sicil)
    a.evaluate('async()=>{window.D=new MockDir("ortak");await __ctx.fileStore.connect(D,{silent:true});__ctx.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES (\'min_surum\',\'2099.01.01.01\') ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger");await __ctx.fileStore.persistNow()}')
    a.wait_for_timeout(500)
    data=a.evaluate('()=>Array.from(D.m.get("ozluk.db").data)')
    print('db bytes',len(data))
    u=b.new_page();errs=[];u.on('pageerror',lambda e:errs.append(str(e)[:200]))
    u.goto('file:///tmp/user_ctx.html');u.wait_for_function('window.__ctx');u.wait_for_timeout(500);u.evaluate(mock)
    r=u.evaluate('''async(arr)=>{const c=__ctx;const d=new MockDir("ortak");const fh=await d.getFileHandle("ozluk.db",{create:true});const w=await fh.createWritable();await w.write(new Uint8Array(arr));await w.close();
      await c.fileStore.connect(d,{silent:true});
      return {count:c.database.count(),tooOld:c.store.get("tooOld"),canEdit:c.access.can("edit"),banner:1,noedit:document.body.classList.contains("no-edit")}}''',data)
    print(r,errs)
    b.close()
