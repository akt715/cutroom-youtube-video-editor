"""Optional maintainer tool. Input is cmudict/data/cmudict.dict (cmudict 1.1.3).
The deployed editor ships the compressed, derived data and upstream notice.
"""
from pathlib import Path
import gzip, re, sys

src = Path(sys.argv[1])
out = Path(__file__).resolve().parent/'dist/dub'
consonants = dict(zip('B CH D DH F G HH JH K L M N NG P R S SH T TH V W Y Z ZH'.split(),
                      'ब च ड द फ़ ग ह ज क ल म न ङ प र स श ट थ व व य ज़ झ'.split()))
vowels = {'AA':'ऑॉ','AE':'ऐै','AH':'अ','AO':'ऑॉ','AW':'आा+उ','AY':'आा+इ',
          'EH':'एे','ER':'अ+र','EY':'एे','IH':'इि','IY':'ईी','OW':'ओो','OY':'ऑॉ+य',
          'UH':'उु','UW':'ऊू'}

def convert(phones):
    s = ''
    pending = False
    for i, token in enumerate(phones):
        p = token.rstrip('012')
        nxt = phones[i+1].rstrip('012') if i+1<len(phones) else ''
        if p in consonants:
            if p=='NG':
                s+='ं' if nxt in ('K','G') else 'ंग'
                pending=nxt not in ('K','G')
                continue
            s+=('्' if pending else '')+consonants[p]
            pending=True
        else:
            form=vowels[p]
            if p=='AA' and nxt=='R': form='आा'
            if p=='AO' and nxt=='R': form='ओो'
            if p=='ER' and token!='ER0': form='अ+र्' if nxt in consonants else 'अ+र'
            if p=='AY' and not nxt: form='आा+ई'
            if p=='AW' and not nxt: form='आा+उ'
            if p=='AH' and not nxt: form='आा'
            vowel,_,ending=form.partition('+')
            s+=(vowel[1:] if pending else vowel[0])+ending
            pending=ending=='र'
    return s

entries={}
for line in src.read_text().splitlines():
    word,*phones=line.split('#')[0].strip().split()
    if not re.fullmatch("[a-z]+(?:'[a-z]+)*",word) or not phones: continue
    entries[word]=convert(phones)
assert len(entries)>110000
payload='\n'+''.join(f'{w} {entries[w]}\n' for w in sorted(entries))
(out/'english.bin').write_bytes(gzip.compress(payload.encode(),compresslevel=9,mtime=0))
(out/'cmudict-license.txt').write_bytes(src.with_name('LICENSE').read_bytes())
print(len(entries),'pronunciations')
