import re
src=open('t_degisiklik14b.py',encoding='utf-8').read()
exec(src.split("pg,errs=run(")[0])
pg,errs=run("yonetici",'null')
pg.evaluate("__ozlukApp.fonts.open()");pg.wait_for_timeout(300)
print('sekmeler:',pg.evaluate("[...document.querySelectorAll('.stabbtn')].map(b=>b.textContent).join('|')"))
pg.click('[data-st=alan]');pg.wait_for_timeout(300)
print('kart sekmeleri tablo:',pg.evaluate("[...document.querySelectorAll('[data-ct]')].length"),'| hak sutunu:',pg.evaluate("document.querySelectorAll('.ph-sel').length"))
print('phHost:',pg.evaluate("!!document.querySelector('#phHost #phFoto')"))
pg.evaluate("document.querySelector('[data-ct^=down\\\\:1]').click()");pg.wait_for_timeout(200)
print('1 asagi (cekirdek ilk, aşağı gidebilir):',pg.evaluate("[...document.querySelectorAll('[data-ct^=ren]')].map(b=>b.closest('tr').querySelector('b').textContent).join('|')"))
pg.evaluate("document.querySelector('[data-ct^=off\\\\:3]').click()");pg.wait_for_timeout(200)
print('3 pasif:',pg.evaluate("document.querySelector('[data-ct^=on\\\\:3]')?'evet':'hayir'"),'| tab1 pasif butonu var mi:',pg.evaluate("!!document.querySelector('[data-ct^=off\\\\:1]')"))
print('TABS:',pg.evaluate("TABS_DBG"))if False else None
# hak sutunu: gsm_no -> onaysiz
n=pg.evaluate("(()=>{const s=document.querySelector('.ph-sel[data-phk=gsm_no]');if(!s)return 'yok';s.value='onaysiz';s.dispatchEvent(new Event('change',{bubbles:true}));return s.value})()");pg.wait_for_timeout(2500)
print('gsm hak:',n,'| ayarYaz cagri:',pg.evaluate("(window.__posted||[]).filter(m=>m.cmd==='ayarYaz').map(m=>m.args.anahtar+'='+m.args.deger.slice(0,60)).join(' ; ')"))
# zoom UI
pg.click('[data-st=gorunum]');pg.wait_for_timeout(200)
print('zoom ui:',pg.evaluate("!!document.querySelector('#zmSel')"),pg.evaluate("document.querySelector('#zmNote')?.textContent"))
print('errs',errs)
