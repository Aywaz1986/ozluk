import sys,glob
s=open('head.txt',encoding='utf-8').read()
for f in sorted(glob.glob('app/*.js')): s+=open(f,encoding='utf-8').read()
s+=open('tail.txt',encoding='utf-8').read()
open(sys.argv[1],'w',encoding='utf-8').write(s)
