from playwright.sync_api import sync_playwright
import json
mock=open('/home/claude/ozb/tests/mockfs.js').read()
K="2026.10.15.01"
with sync_playwright() as p:
    b=p.chromium.launch();errs=[]
    pg=b.new_page();pg.on('pageerror',lambda e:errs.append('ADM '+str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500);pg.evaluate(mock)
    r=pg.evaluate('''async()=>{const c=__ctx;const d=new MockDir("ortak");window.D=d;await c.fileStore.connect(d,{silent:true});
      const A=c.org.add("Dir A",null);const B=c.org.add("Dir B",null);
      c.repo.create({sicil_no:"1",adi_soyadi:"Ali A"},{org:A});c.repo.create({sicil_no:"2",adi_soyadi:"Can B"},{org:B});
      const K="2026.10.15.01";const out={};
      const defs={
        gor:{ad:"Sadece gor",yetkiler:[]},
        sil:{ad:"Silebilen kapsamli",units:[A],yetkiler:["edit","delete","log"]},
        tam:{ad:"Tam",yetkiler:["edit","delete","reveal","import","bulk","export","exportSensitive","bulkout","album","log","admin","org","backup","zzz"]},
        eski:{ad:"Eski kural kapsamli",units:[A]},
      };
      const ids={};for(const [k,v] of Object.entries(defs)){const e=c.copies.save({units:[],gruplar:[],kod:K,...v});ids[k]=e.id;out[k]=e.yetkiler;out[k+"_txt"]=c.copies.permText(e);window["H_"+k]=c.copies.html(e)}
      await c.fileStore.persistNow();
      const html={};for(const k of Object.keys(defs))html[k]=window["H_"+k];
      return {ids,out,html,db:Array.from(D.m.get("ozluk.db").data)}}''')
    print('admin',json.dumps(r['out'],ensure_ascii=False))
    # ayarlar sekmesi yerleşimi
    pg.evaluate("__ctx.bus.emit('ui:settings')");pg.wait_for_timeout(600)
    pl=pg.evaluate('''()=>{const g=(id)=>document.querySelector('.spanel[data-p="'+id+'"]');return {guv:!!g("guv")?.querySelector('[data-a=ucopy]'),veri:!!g("veri")?.querySelector('[data-a=ucopy]')}}''')
    print('yerleşim',pl)
    pg.close()
    names=list(r['html'].keys())
    for k in names:
        open(f'/tmp/up_{k}.html','w',encoding='utf-8').write(r['html'][k])
    for k in names:
        pg=b.new_page();pg.on('pageerror',lambda e,k=k:errs.append(k+' '+str(e)[:200]))
        pg.goto(f'file:///tmp/up_{k}.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500);pg.evaluate(mock)
        o=pg.evaluate('''async(db)=>{const c=__ctx;const d=new MockDir("ortak");const f=await d.getFileHandle("ozluk.db",{create:true});const w=await f.createWritable();await w.write(new Uint8Array(db));await w.close();
          await c.fileStore.connect(d,{silent:true});
          const P=["edit","delete","reveal","import","bulk","export","exportSensitive","bulkout","album","log","admin","org","backup"];
          const can={};P.forEach(x=>can[x]=c.access.can(x));
          const open=P.filter(x=>can[x]);
          return {n:c.repo.listAll({}).length,open,cls:["no-edit","no-delete","no-import","no-log"].filter(x=>document.body.classList.contains(x))}}''',r['db'])
        print(k,json.dumps(o,ensure_ascii=False))
        pg.close()
    print('errs',errs);b.close()
