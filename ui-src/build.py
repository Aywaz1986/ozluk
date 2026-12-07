import sys,glob
s=open('head.txt',encoding='utf-8').read()
s=s.replace('/*@SAT_CSS@*/',open('sat.css',encoding='utf-8').read(),1)
for f in sorted(glob.glob('app/*.js')): s+=open(f,encoding='utf-8').read()
s+=open('tail.txt',encoding='utf-8').read()
open(sys.argv[1],'w',encoding='utf-8').write(s)
