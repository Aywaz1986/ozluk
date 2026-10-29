import json
from playwright.sync_api import sync_playwright
IDS="genel tablo baslik form kart analiz talep org rapor ayar yeni".split()
JS='''()=>{const out=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while(n=w.nextNode()){const t=n.nodeValue.trim();if(!t)continue;const e=n.parentElement;if(!e)continue;
  const r=e.getBoundingClientRect();const cs=getComputedStyle(e);if(!(r.width>0&&r.height>0)||cs.visibility==="hidden"||["SCRIPT","STYLE"].includes(e.tagName))continue;
  let p=[],x=e;for(let k=0;k<3&&x&&x!==document.body;k++){p.push(x.tagName.toLowerCase()+(x.id?"#"+x.id:"")+(x.className&&typeof x.className=="string"?"."+x.className.trim().split(/\\s+/).slice(0,2).join("."):""));x=x.parentElement}
  out.push([parseFloat(cs.fontSize),t.slice(0,26),p.join("<")])}return out}'''
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1400,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:150]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    pg.evaluate('''()=>{const c=__ctx;for(let i=1;i<=6;i++)c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum) VALUES (?,?,?)",["S"+i,"Kişi "+i,"A > B"]);c.bus.emit("db:changed",{})}''')
    pg.wait_for_timeout(400)
    S1='(ids)=>{__ctx.fonts.apply({})}'
    S2='(ids)=>{const s={};ids.forEach(i=>s[i]={size:26});__ctx.fonts.apply(s)}'
    seen={}
    def snap(tag):
        pg.evaluate(S1,IDS);a=pg.evaluate(JS);pg.evaluate(S2,IDS);b2=pg.evaluate(JS);pg.evaluate(S1,IDS)
        bad={}
        if len(a)!=len(b2): print(tag,'len mismatch',len(a),len(b2));return
        for x,y in zip(a,b2):
            if x[0]==y[0]:
                bad.setdefault((x[2],x[0]),x[1])
        print(tag,'fixed-size items:',len(bad))
        for (path,sz),t in list(bad.items())[:14]: print('    ',sz,t,'|',path)
    def closeall():
        for _ in range(3): pg.keyboard.press('Escape');pg.wait_for_timeout(80)
    for nav in ("analiz","talep","album","liste"):
        pg.click('[data-nav=%s]'%nav);pg.wait_for_timeout(500);snap("nav_"+nav)
    pg.click('#twrap tbody tr >> nth=0');pg.wait_for_timeout(500);snap("kart");closeall()
    for ev in ("settings","org","health","log","dup","import","export","bulkout"):
        pg.evaluate('(ev)=>__ctx.bus.emit("ui:"+ev)',ev);pg.wait_for_timeout(600);snap("m_"+ev);closeall()
    pg.evaluate('()=>__ctx.bus.emit("ui:settings")');pg.wait_for_timeout(500)
    for st in "gorunum org guv alan talep sg belge ics kural veri".split():
        pg.click('[data-st=%s]'%st);pg.wait_for_timeout(300);snap("set_"+st)
    print('ERR',errs)
