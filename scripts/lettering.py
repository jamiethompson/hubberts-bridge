"""Build the original Hubberts Bridge pixel alphabet with fontTools.
Run manually after changing the drawings. Prebuilt WOFF files ship with the game.
Each pair of hex digits describes one row, top first. Short letters sit
on the baseline. A slash separates descenders from the main drawing."""
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from unicodedata import normalize

rows = r"""
A 0e1111111f1111
B 1e11111e11111e
C 0f10101010100f
D 1e11111111111e
E 1f10101e10101f
F 1f10101e101010
G 0e11101311110f
H 1111111f111111
I 07020202020207
J 07010101010906
K 11121418141211
L 1010101010101f
M 21332d2d212121
N 11191915131311
O 0e11111111110e
P 1e11111e101010
Q 0e11111115120d
R 1e11111e141211
S 0f10100e01011e
T 1f040404040404
U 1111111111110e
V 111111110a0a04
W 41414149492a14
X 11110a040a1111
Y 11110a04040404
Z 1f01020408101f
a 0e010f090f
b 08080e0909090e
c 0708080807
d 01010709090907
e 06090f0807
f 0304040e040404
g 0709090907/010e
h 08080e09090909
i 01000101010101
j 01000301010101/0106
k 0808090a0c0a09
l 02020202020201
m 3e29292929
n 0e09090909
o 0609090906
p 0e0909090e/0808
q 0709090907/0101
r 0704040404
s 070806010e
t 04040e04040403
u 0909090907
v 1111110a04
w 2121292916
x 110a040a11
y 0909090907/010e
z 0f0102040f
0 0e11131519110e
1 040c040404040e
2 0e11010204081f
3 1e01010601011e
4 02060a121f0202
5 1f101e0101110e
6 0e10101e11110e
7 1f010204080808
8 0e11110e11110e
9 0e11110f01010e
! 01010101010001
" 05050500000000
# 0a0a1f0a1f0a0a
$ 040f140e051e04
% 326a3408162b26
& 0c12140c15120d
' 01010100000000
( 0102040404040201
) 0402010101010204
* 04150e15040000
+ 04041f040400
, 01/02
- 070000
. 01
/ 01010204081010
: 01000001
; 01000001/02
< 01020408040201
= 0f000f00
> 08040201020408
? 0e110102040004
@ 1e212d35352e201e
[ 0302020202020203
\ 10100804020101
] 0301010101010103
^ 040a1100000000
_ 00/1f
{ 0302020402020203
| 01010101010101
} 0602020102020206
~ 0d120000
£ 0611081c08081f
° 02050200000000
· 010000
… 15
’ 01010200000000
‘ 01020200000000
“ 050a0a00000000
” 05050a00000000
– 1f0000
— 7f0000
× 110a040a11
÷ 04001f0004
± 04041f0404001f
½ 41824408172247
© 1c22494949221c
→ 04023f0204
← 08103f1008
↓ 0404150e04
↑ 040e150404
‹ 0102040201
› 0402010204
⦿ 0e1115110e
• 03030000
€ 07101e101e1007
™ 5f151511000000
− 0f0000
✓ 010102120c
""".strip()
def parse(code):
    bits, _, desc = code.partition('/')
    return (list(bytes.fromhex(bits+desc)), len(bits)//2)
letters={c:parse(code) for c,code in (row.split() for row in rows.splitlines())}
letters.update({' ': ([], 0), '\u00a0': ([], 0), '\u202f':([],0), '\u2009':([],0),
                chr(96):parse('02010000000000'), '‑':letters['-'], '‐':letters['-']})
accents={'\u0300':[4,2],'\u0301':[2,4],'\u0302':[2,5],'\u0308':[5],'\u0303':[5,10],'\u030a':[2,5,2]}
for n in range(192,384):
    ch=chr(n)
    parts=normalize('NFD',ch)
    if len(parts)!=2 or parts[0] not in letters or parts[1] not in accents:
        continue
    a,h=letters[parts[0]]
    if parts[0]=='i':a,h=[2]*5,5
    mark=accents[parts[1]]
    letters[ch]=(mark+[0]+a,len(mark)+1+h)

def build(bold):
    font=FontBuilder(1000,isTTF=True)
    cmap={ord(ch):f'uni{ord(ch):04X}' for ch in letters}
    font.setupGlyphOrder(['.notdef',*cmap.values()])
    font.setupCharacterMap(cmap)
    glyphs,metrics={},{}
    for ch,(pattern,top) in [(None,parse('1f11111111111f')),*letters.items()]:
        name=cmap[ord(ch)] if ch else '.notdef'
        pen=TTGlyphPen(None)
        digit=ch and ch.isdecimal()
        # Tabular figures on the clock, narrower side bearings for lowercase.
        w=max(pattern,default=0).bit_length()
        width=5 if digit else w
        margin=54 if bold else 55
        weight=31 if bold else 4
        if pattern:
            for j,val in enumerate(pattern):
                col=0
                while col<w:
                    if not val & (1<<(w-1-col)):
                        col+=1
                        continue
                    start=col
                    while col<w and val & (1<<(w-1-col)):
                        col+=1
                    x0=margin+50*(width-w)+start*100
                    x1=x0+100*(col-start)+weight
                    y0=100*(top-1-j)
                    y1=y0+100+weight//2
                    pen.moveTo((x0,y0))
                    pen.lineTo((x0,y1))
                    pen.lineTo((x1,y1))
                    pen.lineTo((x1,y0))
                    pen.closePath()
            advance=width*100+margin*2+weight
        else:
            advance=210 if ch in ('\u202f','\u2009') else 328
        glyphs[name]=pen.glyph()
        metrics[name]=(advance,margin+50*(width-w) if w else 0)
    font.setupGlyf(glyphs)
    font.setupHorizontalMetrics(metrics)
    font.setupHorizontalHeader(ascent=850,descent=-250)
    style='Bold' if bold else 'Regular'
    font.setupNameTable({'familyName':'Hubberts','styleName':style,
        'uniqueFontIdentifier':f'Hubberts-{style}-1','fullName':f'Hubberts {style}',
        'psName':f'Hubberts-{style}','version':'Version 1.0'})
    font.setupOS2(sTypoAscender=850,sTypoDescender=-250,sTypoLineGap=0,
        sxHeight=500,sCapHeight=700,usWinAscent=1120,usWinDescent=250,
        usWeightClass=700 if bold else 400,fsSelection=32 if bold else 64)
    font.setupPost()
    font.font['head'].macStyle=int(bold)
    font.font['head'].created=font.font['head'].modified=3881001600
    font.font.recalcTimestamp=False
    font.font.flavor='woff'
    font.save(Path(__file__).resolve().parents[1]/'game'/f'hubberts-{style.lower()}.woff')

if __name__=='__main__':
    build(False)
    build(True)
