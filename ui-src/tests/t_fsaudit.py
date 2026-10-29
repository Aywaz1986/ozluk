import json,sys
from playwright.sync_api import sync_playwright
IDS="genel tablo baslik form kart analiz talep org rapor ayar yeni".split()
JS='''()=>{
 const ids=%s;const res={};
 const vis=e=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return r.width>0&&r.height>0&&cs.visibility!=="hidden"&&cs.display!=="none"};
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while(n=w.nextNode()){const t=n.nodeValue.trim();if(!t)continue;const e=n.parentElement;if(!e||!vis(e))continue;
  if(["SCRIPT","STYLE"].includes(e.tagName))continue;
  const cs=getComputedStyle(e);const ff=cs.fontFamily;let sc="(yok)";
  for(const i of ids){if(ff.includes("ZZ"+i+"ZZ")){sc=i;break}}
  const key=sc+"|"+cs.fontSize;
  const path=(()=>{let p=[],x=e;for(let k=0;k<3&&x&&x!==document.body;k++){p.push(x.tagName.toLowerCase()+(x.id?"#"+x.id:"")+(x.className&&typeof x.className=="string"?"."+x.className.trim().split(/\\s+/).slice(0,2).join("."):""));x=x.parentElement}return p.join("<")})();
  (res[sc]=res[sc]||[]).push([cs.fontSize,ff.slice(0,30),t.slice(0,28),path])}
 return res}'''%json.dumps(IDS)
def summarize(tag,res):
    out={}
    for sc,items in res.items():
        out[sc]=len(items)
    print(tag,out)
    for sc in ("(yok)",):
        seen=set()
        for it in res.get(sc,[]):
            k=(it[3],it[0])
            if k in seen: continue
            seen.add(k)
            print("   UNSCOPED",it[0],it[2],"|",it[3])
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1400,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:150]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    pg.evaluate('''(ids)=>{const c=__ctx;
      for(let i=1;i<=6;i++)c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum) VALUES (?,?,?)",["S"+i,"Kişi "+i,"A > B"]);
      const s={};ids.forEach((id,k)=>{s[id]={font:"ZZ"+id+"ZZ"}});c.fonts.apply(s);c.bus.emit("db:changed",{});}''',IDS)
    pg.wait_for_timeout(500)
    MK='(ids)=>{const s={};ids.forEach(id=>{s[id]={font:"ZZ"+id+"ZZ"}});__ctx.fonts.apply(s)}'
    def snap(tag):
        pg.evaluate(MK,IDS); summarize(tag,pg.evaluate(JS)); pg.screenshot(path='/tmp/au_%s.png'%tag)
    snap("liste")
    for nav in ("analiz","talep","album","liste"):
        pg.click('[data-nav=%s]'%nav);pg.wait_for_timeout(500);snap("nav_"+nav)
    pg.click('[data-nav=liste]')
    # kart: ilk satır
    try:
        pg.click('#twrap tbody tr >> nth=0');pg.wait_for_timeout(500);snap("kart")
        pg.keyboard.press('Escape')
    except Exception as e: print('kart fail',str(e)[:100])
    for ev in ("settings","org","health","log","backups","dup","import","export","bulkout","bulk","bdiff"):
        try:
            pg.evaluate('(ev)=>__ctx.bus.emit("ui:"+ev)',ev);pg.wait_for_timeout(600);snap("m_"+ev)
            for _ in range(3): pg.keyboard.press('Escape');pg.wait_for_timeout(100)
        except Exception as e: print(ev,'fail',str(e)[:100])
    # ayar sekmeleri
    pg.evaluate('()=>__ctx.bus.emit("ui:settings")');pg.wait_for_timeout(500)
    for st in "gorunum org guv alan talep sg belge ics kural veri".split():
        pg.evaluate('(st)=>document.querySelector("[data-st=%s]")&&document.querySelector("[data-st=%s]").click()'%("X","X") if False else '()=>0')
        pg.click('[data-st=%s]'%st);pg.wait_for_timeout(300);snap("set_"+st)
    print('ERR',errs)
