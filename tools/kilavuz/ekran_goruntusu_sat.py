# Kılavuz: Satın Almalar ekran görüntüleri (ayrı süreç; ekran_goruntusu.py'den sonra veya önce çalışır). Önce ui-src'de `python3 build.py /tmp/idx.html`.
import os
HERE=os.path.dirname(os.path.abspath(__file__))
os.chdir(os.path.join(HERE,'..','..','ui-src','tests'))
src=open('t_dilim34.py',encoding='utf-8').read()
exec(src.split("sorun=[]")[0])
D=os.path.join(HERE,'shots')+os.sep
os.makedirs(D,exist_ok=True)
def sh(pg,n):
    pg.wait_for_timeout(500); pg.screenshot(path=D+n+'.png'); print(n)
ps,_e=run("yonetici",'[{"kod":"edit"},{"kod":"admin"}]')
ps.set_viewport_size({'width':1280,'height':800})
ps.click('[data-nav=sat]');ps.wait_for_selector('#satTable tbody tr');sh(ps,'20_sat_liste')
ps.click('#satNew');ps.wait_for_selector('#f_firma');sh(ps,'21_sat_form')
ps.evaluate("document.querySelectorAll('.sat-overlay,.modal,.mback').forEach(e=>e.remove())")
ps.evaluate("window.__ozlukApp.ctx.server.b.call('satSil',{id:window.__sat.rows[0].id})")
ps.click('[data-nav=liste]');ps.wait_for_timeout(200);ps.click('[data-nav=sat]');ps.wait_for_selector('#satTable tbody tr')
ps.click('#satSilinen');ps.wait_for_selector('[data-geri]');sh(ps,'22_sat_silinenler')
