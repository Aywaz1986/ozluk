from playwright.sync_api import sync_playwright
import json
mock=open('/home/claude/ozb/tests/mockfs.js').read()
with sync_playwright() as p:
    b=p.chromium.launch();errs=[]
    pg=b.new_page();pg.on('pageerror',lambda e:errs.append('ADM '+str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500);pg.evaluate(mock)
    r=pg.evaluate('''async()=>{const c=__ctx;const d=new MockDir("ortak");window.D=d;await c.fileStore.connect(d,{silent:true});
      const A=c.org.add("Dir A",null), A1=c.org.add("Mud A1",A), B=c.org.add("Dir B",null), B1=c.org.add("Mud B1",B);
      let n=0;const mk=(ad,org,left)=>c.repo.create({sicil_no:String(++n),adi_soyadi:ad,...(left?{ayrilis_tarihi:"2024-01-01"}:{})},{org});
      mk("Ali A",A);mk("Veli A1",A1);mk("Can B",B);mk("Deniz B1",B1);mk("Ece B1",B1);mk("Gul Ayrilan A1",A1,true);
      c.sgroups.save([{id:"g1",ad:"HASC",aktif:true,kart:true,units:[B1],persons:[]}]);
      const K="2026.10.15.01";
      const e1=c.copies.save({ad:"Birim A kopyasi",units:[A],gruplar:[],kod:K});
      const e2=c.copies.save({ad:"HASC kopyasi",units:[],gruplar:["g1"],kod:K});
      const e3=c.copies.save({ad:"Tum personel",units:[],gruplar:[],kod:K});
      const e4=c.copies.save({ad:"Kodu degisecek",units:[A],gruplar:[],kod:K});
      const e5=c.copies.save({ad:"Iptal",units:[B],gruplar:[],kod:K});
      const e6=c.copies.save({ad:"Kodu ayni kalan",units:[B],gruplar:[],kod:K});
      await c.fileStore.persistNow();
      const out={};for(const e of [e1,e2,e3,e4,e5,e6]) out[e.id]=c.copies.html(e);c.copies.save({...e4,kod:"2026.10.16.01"});c.copies.save({...e5,iptal:true});await c.fileStore.persistNow();
      return {ids:[e1,e2,e3,e4,e5,e6].map(x=>x.id),out,db:Array.from(D.m.get("ozluk.db").data),sum:c.copies.summary(e1)}}''')
    print('admin ok',r['ids'],r['sum'],errs)
    pg.close()
    names=['A','HASC','ALL','ESKIKOD','IPTAL','AYNI']
    for i,id in enumerate(r['ids']):
        open(f'/tmp/uc_{i}.html','w',encoding='utf-8').write(r['out'][id])
    res={}
    for i,id in enumerate(r['ids']):
        pg=b.new_page();pg.on('pageerror',lambda e,i=i:errs.append(f'U{i} '+str(e)[:200]))
        pg.goto(f'file:///tmp/uc_{i}.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500);pg.evaluate(mock)
        o=pg.evaluate('''async(db)=>{const c=__ctx;const d=new MockDir("ortak");const f=await d.getFileHandle("ozluk.db",{create:true});const w=await f.createWritable();await w.write(new Uint8Array(db));await w.close();
          await c.fileStore.connect(d,{silent:true});
          const g=(k)=>c.store.get(k);
          const names=c.repo.listAll({}).map(x=>x.adi_soyadi);
          const a=c.repo.analytics();
          return {id:window.OZLUK_COPY&&window.OZLUK_COPY.id,names,toplam:a.toplam,aktif:a.aktif,scoped:g("scoped"),tooOld:g("tooOld"),blocked:g("copyBlocked"),warn:g("copyWarn"),
            can:{imp:c.access.can("import"),exp:c.access.can("export"),alb:c.access.can("album"),log:c.access.can("log"),bo:c.access.can("bulkout"),edit:c.access.can("edit")},
            orgRoots:c.org.roots.map(r=>r.ad+":"+r.kids.map(k=>k.ad).join("/")),
            beat:!!c.database.get("SELECT 1 x FROM ayarlar WHERE anahtar LIKE 'kopya_son_%'"),
            brand:document.querySelector(".brand-s").textContent,
            cls:["no-import","no-export","no-album","no-log","no-bulkout"].filter(k=>document.body.classList.contains(k))}}''',r['db'])
        res[names[i]]=o;print(names[i],json.dumps(o,ensure_ascii=False))
        if i==0:
            t=pg.evaluate('''async()=>{const c=__ctx;const out={};
              out.getOut=c.repo.get(3)?1:0;
              try{c.repo.update(3,{adi_soyadi:"HACK"});out.upd="NO-ERR"}catch(e){out.upd=e.message.slice(0,40)}
              try{c.repo.create({sicil_no:"90",adi_soyadi:"Dis"},{org:c.org.nodes.size&&[...c.org.nodes.values()].find(x=>x.ad==="Dir B").id});out.createOut="NO-ERR"}catch(e){out.createOut=e.message.slice(0,50)}
              out.afterCreateOut=c.database.get("SELECT COUNT(*) c FROM main.personeller WHERE sicil_no='90'").c;
              const A=[...c.org.nodes.values()].find(x=>x.ad==="Dir A").id;
              out.createIn=c.repo.create({sicil_no:"91",adi_soyadi:"Ic"},{org:A})>0;
              try{c.repo.update(c.repo.listAll({})[0].id,{},{org:[...c.org.nodes.values()].find(x=>x.ad==="Dir B").id});out.moveOut="NO-ERR"}catch(e){out.moveOut=e.message.slice(0,30)}
              out.reqs=c.requests.list?c.requests.list({}).length:-1;
              out.dupSicil=c.repo.validate({sicil_no:"3",adi_soyadi:"x"}).errors.length;
              try{c.exporter.run({format:"xlsx"});out.exp="NO-ERR"}catch(e){out.exp=e.message}
              c.store.set({view:"album"});out.view=c.store.get("view");
              return out}''');print('  ops',json.dumps(t,ensure_ascii=False))
            pg.evaluate("__ctx.store.set({view:'liste'})");pg.wait_for_timeout(300)
            print('  rows in table:',pg.evaluate("document.querySelectorAll('table tbody tr').length"))
            pg.evaluate("__ctx.store.set({view:'analiz'})");pg.wait_for_timeout(400)
            print('  nav album visible:',pg.evaluate("getComputedStyle(document.querySelector('[data-nav=album]')).display"),' log btn:',pg.evaluate("getComputedStyle(document.getElementById('b_log')).display"),' export btn:',pg.evaluate("getComputedStyle(document.getElementById('b_export')).display"))
            pg.evaluate("__ctx.bus.emit('ui:health')");pg.wait_for_timeout(800)
            print('  health text:',pg.evaluate("(document.querySelector('.modal:last-of-type')||document.body).innerText.slice(0,300)").replace('\n',' | '))
            pg.keyboard.press('Escape')
        pg.close()
    print('errs',errs);b.close()
