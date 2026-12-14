# Kılavuz ekran görüntüleri: önce `python3 ui-src/build.py /tmp/idx.html` (ui-src içinde), sonra bu betik. Sahte (MOCK) veriyle çalışır.
import os
HERE=os.path.dirname(os.path.abspath(__file__))
os.chdir(os.path.join(HERE,'..','..','ui-src','tests'))
src=open('t_degisiklik14b.py',encoding='utf-8').read()
exec(src.split("pg,errs=run(")[0])
D=os.path.join(HERE,'shots')+os.sep
os.makedirs(D,exist_ok=True)
def sh(pg,n,sel=None):
    pg.wait_for_timeout(500)
    (pg.locator(sel).first.screenshot(path=D+n+'.png') if sel else pg.screenshot(path=D+n+'.png'))
    print(n)
Y='[{"kod":"edit"},{"kod":"onay"},{"kod":"reveal"}]'
pg,e=run("yonetici",Y)
sh(pg,'01_genel')
pg.evaluate("document.querySelector('[data-nav=liste]').click()");sh(pg,'01b_liste')
pg.evaluate("document.querySelector('[data-nav=album]').click()");sh(pg,'02_album')
pg.evaluate("document.querySelector('[data-nav=talep]').click()");sh(pg,'04_talep')
pg.evaluate("document.querySelector('[data-tab=onay]').click()");sh(pg,'05_onay')
pg.keyboard.press('Escape')
pg.evaluate("document.querySelector('[data-nav=liste]').click()");pg.wait_for_timeout(400)
pg.evaluate("document.querySelector('table.pt-c tbody tr td:nth-child(3)').click()");sh(pg,'06_kart')
pg.keyboard.press('Escape')
pg.evaluate("__ozlukApp.fonts.open()");sh(pg,'07_ayar_gorunum')
for i,n in [('org','08_ayar_org'),('guv','09_ayar_guvenlik'),('alan','10_ayar_ozelalan'),('belge','11_ayar_belge'),('kural','12_ayar_kural')]:
    pg.click('[data-st=%s]'%i);sh(pg,n)
pg.evaluate("__ozlukApp.ctx.server._kullaniciEkrani()");sh(pg,'13_kullanicilar')
pp,e2=run("personel","null")
sh(pp,'14_personel_kart')
pp.evaluate("document.querySelector('[data-self-edit]').click()");sh(pp,'15_personel_form')

pb=P.chromium.launch().new_page(viewport={'width':1200,'height':800});pb.add_init_script(MOCK)
pb.goto('file:///tmp/idx.html');pb.wait_for_selector('#srvOv');sh(pb,'00_baglan')

pt,_e=run("yonetici",Y)
pt.evaluate("__ozlukApp.fonts.open()");pt.wait_for_timeout(300)
pt.click('[data-th="sec:gokmavi"]');pt.evaluate("document.querySelector('.thcard').scrollIntoView()");sh(pt,'16_tema_ayar')
pt.keyboard.press('Escape');pt.evaluate("document.querySelector('.modal,.mback')?.remove()")
sh(pt,'17_tema_gok')
for _id,_ad in (("gececami","18_tema_gece"),("gunbatimi","19_tema_gunbatimi")):
    pt.click('[data-th="sec:%s"]'%_id) if pt.query_selector('[data-th="sec:%s"]'%_id) else pt.evaluate("__ozlukApp.fonts.open()")
    pt.wait_for_timeout(300)
    if pt.query_selector('[data-th="sec:%s"]'%_id): pt.click('[data-th="sec:%s"]'%_id)
    pt.keyboard.press('Escape');pt.evaluate("document.querySelector('.modal,.mback')?.remove()");pt.evaluate("__ozlukApp.ctx.store.set({view:'liste'})");pt.wait_for_timeout(300)
    sh(pt,_ad)

