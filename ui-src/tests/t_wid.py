from playwright.sync_api import sync_playwright
import sys,json
W=int(sys.argv[1]) if len(sys.argv)>1 else 1366
mock=open('/home/claude/ozb/tests/mockfs.js').read()
JS='''()=>{const out=[];document.querySelectorAll(".modal").forEach(m=>{const b=m.querySelector(".modal-body");
 const bad=[];b.querySelectorAll("*").forEach(e=>{if(e.closest("[hidden]"))return;const cs=getComputedStyle(e);if(cs.display==="none")return;
   if(e.scrollWidth>e.clientWidth+2&&["auto","scroll"].includes(cs.overflowX)&&e.clientWidth>0)bad.push("scrollbox:"+e.tagName+"."+(e.className||"").toString().slice(0,30)+" "+e.scrollWidth+">"+e.clientWidth);
   const r=e.getBoundingClientRect(),br=b.getBoundingClientRect();if(r.width>0&&r.right>br.right+2&&!e.closest(".stabs"))bad.push("out:"+e.tagName+"."+(e.className||"").toString().slice(0,30)+" "+Math.round(r.right-br.right))});
 out.push({title:m.querySelector(".modal-title")?.textContent.slice(0,30),w:Math.round(m.getBoundingClientRect().width),bodyScroll:b.scrollWidth>b.clientWidth+2,bad:[...new Set(bad)].slice(0,6)})});return out}'''
with sync_playwright() as p:
    b=p.chromium.launch();errs=[]
    pg=b.new_page(viewport={'width':W,'height':800});pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500);pg.evaluate(mock)
    pg.evaluate('''async()=>{const c=__ctx;const d=new MockDir("o");await c.fileStore.connect(d,{silent:true});
      const A=c.org.add("Direktorluk A cok uzun bir ad olabilir",null),A1=c.org.add("Mudurluk A1 uzun ad ornegi",A);
      for(let i=1;i<=8;i++)c.repo.create({sicil_no:String(i),adi_soyadi:"Kisi "+i},{org:A1});
      c.sgroups.save([{id:"g1",ad:"HASC",aktif:true,kart:true,units:[A1],persons:[]}]);
      c.copies.save({ad:"Birim A kopyasi icin uzun bir ad",units:[A],gruplar:["g1"],kod:"2026.10.15.01",not:"uzun not metni uzun not metni"});
      await c.fileStore.persistNow();await c.backup.backup("Elle")}''')
    pg.evaluate("__ctx.bus.emit('ui:settings')");pg.wait_for_timeout(500)
    tabs=pg.evaluate("[...document.querySelectorAll('.stabbtn')].map(b=>b.dataset.st)")
    for t in tabs:
        pg.evaluate(f"document.querySelector('.stabbtn[data-st={t}]').click()");pg.wait_for_timeout(350)
        r=pg.evaluate(JS);print('TAB',t,json.dumps(r,ensure_ascii=False))
    # alt pencereler
    def dlg(name,js,close=True):
        try:
            pg.evaluate(js);pg.wait_for_timeout(500)
            r=pg.evaluate(JS);print('DLG',name,json.dumps(r[-1],ensure_ascii=False))
            if close:
                pg.evaluate("(()=>{const m=document.querySelectorAll('.modal');m[m.length-1].querySelector('[data-x]').click()})()");pg.wait_for_timeout(200)
        except Exception as e: print('DLG',name,'ERR',str(e)[:100])
    pg.evaluate("document.querySelector('.stabbtn[data-st=veri]').click()")
    dlg('backups',"__ctx.bus.emit('ui:backups')")
    pg.evaluate("document.querySelector('.stabbtn[data-st=guv]').click()")
    dlg('kopya liste',"__ctx.copies.manager.open()",close=False)
    dlg('kopya form',"document.querySelector('[data-cm=new]').click()")
    dlg('kopya form edit',"document.querySelector('[data-cm=edit]').click()")
    pg.evaluate("document.querySelector('[data-cm=x]').click()")
    dlg('org',"__ctx.bus.emit('ui:org')")
    dlg('bdiff',"__ctx.bus.emit('ui:bdiff')")
    print('errs',errs);b.close()
