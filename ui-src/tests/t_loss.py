from playwright.sync_api import sync_playwright
import json
mock=open('/home/claude/ozb/tests/mockfs.js').read()
with sync_playwright() as p:
    b=p.chromium.launch();errs=[]
    pg=b.new_page();pg.on('pageerror',lambda e:errs.append('ADM '+str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500);pg.evaluate(mock)
    # D) bağlı değilken beforeunload
    d=pg.evaluate('''async()=>{const c=__ctx;const ev0=new Event("beforeunload",{cancelable:true});window.dispatchEvent(ev0);
      c.repo.create({sicil_no:"1",adi_soyadi:"Mem Kisi"});
      const ev=new Event("beforeunload",{cancelable:true});window.dispatchEvent(ev);return {before:ev0.defaultPrevented,after:ev.defaultPrevented}}''')
    print('D memory warn',d)
    # B) admin: guard yedek + belge silme yetkisi (admin silebilir)
    r=pg.evaluate('''async()=>{const c=__ctx;const dir=new MockDir("ortak");await c.fileStore.connect(dir,{silent:true});
      const ids=[1,2,3].map(i=>c.repo.create({sicil_no:"S"+i,adi_soyadi:"Kisi "+i}));
      const bk=()=>[...dir.m.get("Yedekler").m.get("Ozluk").m.keys()];
      const n0=bk().length;
      const g=await c.backup.guard("Toplu duzenleme oncesi");
      const n1=bk().length;
      c.repo.bulkUpdate(ids,{unvan:"X"},{});
      let delOk="?";try{c.database.run("INSERT INTO belgeler (personel_id,tur,baslik,dosya_adi) VALUES (?,?,?,?)",[ids[0],"Diploma","d","d.pdf"]);const bid=c.database.get("SELECT id FROM belgeler").id;c.docs.remove(bid);delOk="silindi"}catch(e){delOk="HATA "+e.message.slice(0,60)}
      return {g,n0,n1,delOk,names:bk()}}''')
    print('B admin',json.dumps(r,ensure_ascii=False))
    # C) 0 bayt
    r=pg.evaluate('''async()=>{const c=__ctx;const dir=new MockDir("sifir");
      await dir.getDirectoryHandle("Yedekler",{create:true}).then(y=>y.getDirectoryHandle("Ozluk",{create:true})).then(o=>o.getFileHandle("ozluk_2026.db",{create:true}));
      const f=await dir.getFileHandle("ozluk.db",{create:true});
      await c.fileStore.disconnect();
      let err="yok";try{await c.fileStore.connect(dir,{silent:true})}catch(e){err=e.message.slice(0,90)}
      const size=(await f.getFile()).size;
      const dir2=new MockDir("temiz");await dir2.getFileHandle("ozluk.db",{create:true});
      let err2="yok";try{await c.fileStore.connect(dir2,{silent:true})}catch(e){err2=e.message.slice(0,60)}
      return {err,size,connected:c.fileStore.connected===true,err2,size2:(await (await dir2.getFileHandle("ozluk.db")).getFile()).size}}''')
    print('C 0 bayt',json.dumps(r,ensure_ascii=False))
    # kopya üret
    pg.evaluate('''async()=>{const c=__ctx;await c.fileStore.disconnect();const d=new MockDir("o2");window.D=d;await c.fileStore.connect(d,{silent:true});
      const p=c.repo.create({sicil_no:"77",adi_soyadi:"Ali"});c.database.run("INSERT INTO belgeler (personel_id,tur,baslik,dosya_adi) VALUES (?,?,?,?)",[p,"Diploma","d","d.pdf"]);
      const e=c.copies.save({ad:"Duz kopya",units:[],gruplar:[],kod:"2026.10.15.01"});window.HT=c.copies.html(e);await c.fileStore.persistNow()}''')
    ht=pg.evaluate('window.HT');db=pg.evaluate('Array.from(D.m.get("ozluk.db").data)');pg.close()
    open('/tmp/uc_loss.html','w',encoding='utf-8').write(ht)
    pg=b.new_page();pg.on('pageerror',lambda e:errs.append('U '+str(e)[:200]))
    pg.goto('file:///tmp/uc_loss.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500);pg.evaluate(mock)
    o=pg.evaluate('''async(db)=>{const c=__ctx;const d=new MockDir("ortak");window.D=d;const f=await d.getFileHandle("ozluk.db",{create:true});const w=await f.createWritable();await w.write(new Uint8Array(db));await w.close();
      await c.fileStore.connect(d,{silent:true});
      const out={};out.canDel=c.access.can("delete");
      try{c.docs.remove(c.database.get("SELECT id FROM belgeler").id);out.docDel="NO-ERR"}catch(e){out.docDel=e.message.slice(0,40)}
      out.docLeft=c.database.get("SELECT COUNT(*) c FROM belgeler").c;
      // dışarıdan değişiklik simüle et
      const g=await d.getFileHandle("ozluk.db");const cur=new Uint8Array((await g.getFile()).size+1);const old=(await g.getFile());cur.set(new Uint8Array(await old.arrayBuffer()));cur[cur.length-1]=7;
      const w2=await g.createWritable();await w2.write(cur);await w2.close();
      const id=c.repo.listAll({})[0].id;c.repo.update(id,{unvan:"Y"});
      for(let i=0;i<30&&!document.querySelector(".modal");i++)await new Promise(r=>setTimeout(r,100));
      out.btns=[...document.querySelectorAll(".modal button")].map(x=>x.textContent.trim());
      return out}''',db)
    print('A kopya',json.dumps(o,ensure_ascii=False))
    print('errs',errs);b.close()
