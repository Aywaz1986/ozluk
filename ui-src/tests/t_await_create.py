import re,glob
# Sunucu modunda repo.create Promise döner; çağıran her yer await etmeli
bad=[]
for f in glob.glob('../app/*.js'):
    for i,l in enumerate(open(f,encoding='utf-8'),1):
        if re.search(r'\brepo\.create\(',l) and 'await' not in l: bad.append(f'{f}:{i}')
print('await eksik:',bad); assert not bad
