s=open('/home/claude/ozb/dist.html',encoding='utf-8').read()
k='document.getElementById("boot")?.remove();'
i=s.rfind(k)+len(k)
s=s[:i]+'window.__ctx = ctx; window.__FL = FileLock; window.printCss=printCss;window.FIELDS=FIELDS;window.buildSteps=buildSteps;window.runWipe=runWipe;window.FIELD_MAP=FIELD_MAP;window.COLUMNS=COLUMNS;window.ImportWizard=ImportWizard;'+s[i:]
open('/tmp/test_ctx.html','w',encoding='utf-8').write(s)
