"""Рисует пиксельные блоки и предметы для дизайнов «Хотбар» и «Блоки».

Запуск из корня репозитория: python3 scripts/minecraft-art/generate.py
Результат: src/main/resources/web/minecraft-art.css (руками не править).
Рисунки свои, файлы игры не используются.
"""
import zlib,struct,base64,random,json,pathlib
def hx(c): return tuple(int(c[i:i+2],16) for i in(1,3,5))
def png(px,kind=2):
    raw=b''.join(b'\0'+bytes(v for p in r for v in p) for r in px)
    ch=lambda t,d:struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    return 'data:image/png;base64,'+base64.b64encode(b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',16,16,8,kind,0,0,0))+ch(b'IDAT',zlib.compress(raw,9))+ch(b'IEND',b'')).decode()
def noise(cols,seed,run=3):
    r=random.Random(seed);g=[[hx(cols[0])]*16 for _ in range(16)]
    for _ in range(70):
        x,y,c,n=r.randrange(16),r.randrange(16),hx(r.choice(cols)),r.randint(1,run)
        for i in range(n): g[y][(x+i)%16]=c
    return g
def line(g,x0,y0,w,h,c):
    for y in range(y0,y0+h):
        for x in range(x0,x0+w): g[y%16][x%16]=hx(c)
B={}
g=noise(['#3b3b42','#424249','#34343a','#3f3f46'],3)                      # глубинный сланец
for x,y,w,h in[(0,0,7,5),(8,0,8,4),(0,6,4,5),(5,5,7,6),(13,5,3,6),(0,12,8,4),(9,12,7,4)]:
    line(g,x,y,w,1,'#4d4d55');line(g,x,y+h,w,1,'#26262b');line(g,x+w,y,1,h,'#26262b')
B['stone']=g
g=noise(['#6e4c28','#75522c','#664624','#6e4c28'],5,6)                     # дубовые доски
for i,y in enumerate((3,7,11,15)): line(g,0,y,16,1,'#48300f'); line(g,(4,12,7,14)[i],y-3,1,3,'#523713')
B['planks']=g
g=noise(['#4a171f','#521a23','#43141b'],7,2)                               # адский кирпич
for i,y in enumerate((3,7,11,15)):
    line(g,0,y,16,1,'#26090e')
    for x in((7,15) if i%2 else (3,11)): line(g,x,y-3,1,3,'#26090e')
    line(g,0 if i%2 else 4,y-3,6,1,'#6b2530')
B['nether']=g
g=noise(['#a51d1a','#b0241f','#971815','#a51d1a'],9,2)                     # блок редстоуна
line(g,0,0,16,1,'#c93a33');line(g,0,0,1,16,'#c93a33');line(g,0,15,16,1,'#6d0e0c');line(g,15,0,1,16,'#6d0e0c')
for x,y in((3,3),(11,3),(7,7),(3,11),(11,11)): line(g,x,y,2,2,'#7d1210');line(g,x,y,1,1,'#c93a33')
B['redstone']=g
g=noise(['#19703a','#1c7a40','#166534'],11,3)                              # изумрудный блок
line(g,0,0,16,1,'#38a862');line(g,0,0,1,16,'#38a862');line(g,0,15,16,1,'#0c4220');line(g,15,0,1,16,'#0c4220')
line(g,3,3,10,1,'#115729');line(g,3,3,1,10,'#115729');line(g,3,12,10,1,'#2c9554');line(g,12,3,1,10,'#2c9554')
B['emerald']=g
g=noise(['#23605c','#296b65','#1e5552','#2b6f74'],13,4)                    # призмарин
for x,y,w in((0,4,6),(9,2,5),(5,9,7),(12,12,4),(1,14,5)): line(g,x,y,w,1,'#143f3e');line(g,x+w-1,y,1,4,'#143f3e')
B['prismarine']=g
g=noise(['#c49a5c','#c9a064','#bd9355'],15,7)                            # дубовая табличка: ровная, под тёмные буквы
line(g,0,0,16,1,'#e0ba7c');line(g,0,15,16,1,'#6e4c22');line(g,0,0,1,16,'#d8b274');line(g,15,0,1,16,'#8a6630')
for x,y,w in((2,4,6),(9,7,5),(3,11,7),(11,13,3)): line(g,x,y,w,1,'#ad8448')
B['sign']=g
g=noise(['#8a5a26','#91602a','#7f5222'],17,6)                              # сундук: доски и тёмная окантовка
line(g,0,0,16,1,'#2b1a08');line(g,0,15,16,1,'#2b1a08')
for y in(5,10): line(g,0,y,16,1,'#6b441b')
line(g,0,1,16,1,'#b07a38')
B['chest']=g
g=noise(['#3a2410','#432a12'],19,3)                                        # книжная полка: корешки сверху и снизу
line(g,0,0,16,2,'#8a5a2a');line(g,0,7,16,2,'#8a5a2a');line(g,0,14,16,2,'#8a5a2a')
for i,c in enumerate(('#a52f2a','#2f5fa8','#3d8a43','#c8a138','#7a3f8f','#a52f2a','#2f7f86','#b4652a')):
    x=i*2;line(g,x,2+(i%3==1),2,5-(i%3==1),c);line(g,x+2,9+(i%2),2,5-(i%2),c)
B['books']=g
g=noise(['#7a5128','#815629','#714a22'],21,4)                              # верстак: сетка крафта
for v in(0,5,10,15): line(g,v,0,1,16,'#3a240c');line(g,0,v,16,1,'#3a240c')
for x in(1,6,11):
    for y in(1,6,11): line(g,x,y,4,1,'#b0803e')
B['craft']=g
g=noise(['#c0271f','#c92d24','#ab201a'],23,2)                              # динамит: шашки и бумажный пояс
for x in(3,7,11,15): line(g,x,0,1,16,'#7a120e')
line(g,0,0,16,2,'#4a0c09');line(g,0,14,16,2,'#4a0c09');line(g,0,3,16,1,'#e8e0cc');line(g,0,12,16,1,'#e8e0cc')
B['tnt']=g
def lamp(a,b,c,s):
    g=noise(a,s,2)
    line(g,0,0,16,2,b);line(g,0,14,16,2,b);line(g,0,0,2,16,b);line(g,14,0,2,16,b);line(g,7,2,2,12,b);line(g,2,7,12,2,b)
    for x,y in((4,4),(11,4),(4,11),(11,11)): line(g,x-1,y-1,2,2,c)
    return g
B['lamp-off']=lamp(['#4c2c18','#553320'],'#27160c','#6d4529',1)
B['lamp-on']=lamp(['#f1b04c','#ffcf74','#e8a03c'],'#8a4f1c','#fff3c4',2)

# ---------- Предметы: прямоугольники (x, y, ширина, высота, цвет), тёмный контур добавляется сам ----------
def diag(x,y,n,s,c,dx=1,dy=-1): return [(x+i*dx,y+i*dy,s,s,c) for i in range(n)]
GOLD,GOLD2,GOLD3='#f0c040','#fbe58a','#a8741c'
def head(skin,hair,eye,x=2,y=2,s=12):
    return [(x,y,s,s,skin),(x,y,s,3,hair),(x,y,2,5,hair),(x+s-2,y,2,5,hair),(x+2,y+6,2,2,'#ffffff'),(x+3,y+6,1,2,eye),(x+s-4,y+6,2,2,'#ffffff'),(x+s-4,y+6,1,2,eye),(x+4,y+9,s-8,1,'#7a4433')]
I={
 'spyglass':[(1, 12, 3, 3, '#8f4a2b'), (2, 11, 3, 3, '#8f4a2b'), (3, 10, 3, 3, '#8f4a2b'), (4, 9, 3, 3, '#8f4a2b'), (1, 12, 1, 1, '#c07048'), (2, 11, 1, 1, '#c07048'), (3, 10, 1, 1, '#c07048'), (4, 9, 1, 1, '#c07048'), (4, 9, 4, 4, '#d9a441'), (5, 8, 4, 4, '#d9a441'), (4, 9, 1, 1, '#ffe08a'), (5, 8, 1, 1, '#ffe08a'), (6, 6, 5, 5, '#a9573a'), (7, 5, 5, 5, '#a9573a'), (8, 4, 5, 5, '#a9573a'), (9, 3, 5, 5, '#a9573a'), (6, 6, 2, 2, '#e09a6c'), (7, 5, 2, 2, '#e09a6c'), (8, 4, 2, 2, '#e09a6c'), (9, 3, 2, 2, '#e09a6c'), (10, 2, 5, 5, '#d9a441'), (11, 1, 4, 4, '#8fd3ff'), (12, 1, 2, 2, '#e8f8ff')],
 'bell':[(7,1,2,2,'#8a5a2c'),(5,3,6,2,GOLD),(4,5,8,5,GOLD),(3,10,10,2,GOLD),(2,12,12,1,GOLD3),(5,4,1,7,GOLD2),(10,4,1,7,GOLD3),(7,13,2,2,'#c98f2a')],
 'key':[(2,2,6,6,GOLD),(4,4,2,2,'#3a2208'),(2,2,6,1,GOLD2),(2,2,1,6,GOLD2)]+diag(7,7,6,2,GOLD,1,1)+[(12,9,2,2,GOLD3),(9,12,2,2,GOLD3)],
 'lock':[(5,2,6,2,'#c8ccd2'),(4,3,2,5,'#c8ccd2'),(10,3,2,5,'#8d929a'),(2,7,12,7,GOLD),(2,7,12,1,GOLD2),(2,13,12,1,GOLD3),(7,9,2,2,'#3a2208'),(7,11,1,2,'#3a2208'),(8,11,1,2,'#3a2208')],
 'moon':[(6,1,5,2,'#e9ecf5'),(4,3,5,3,'#e9ecf5'),(3,5,4,6,'#d5daea'),(4,10,5,3,'#c3c9de'),(6,12,7,2,'#aab1cc'),(9,11,5,1,'#aab1cc'),(4,6,1,2,'#aab1cc')],
 'sun':[(4,4,8,8,'#ffd84a'),(5,5,6,6,'#fff3a6'),(7,1,2,2,'#ffb52e'),(7,13,2,2,'#ffb52e'),(1,7,2,2,'#ffb52e'),(13,7,2,2,'#ffb52e'),(2,2,2,2,'#ffb52e'),(12,2,2,2,'#ffb52e'),(2,12,2,2,'#ffb52e'),(12,12,2,2,'#ffb52e')],
 'gem':[(6,1,4,2,'#7df5a5'),(4,3,8,2,'#3fdc77'),(3,5,10,6,'#22b257'),(4,11,8,2,'#168a41'),(6,13,4,2,'#0f6a30'),(5,5,3,5,'#6df09a'),(5,5,1,3,'#d4ffe2')],
 'dust':[(6,3,4,2,'#ff4a3d'),(4,5,7,3,'#d8231a'),(2,8,12,3,'#b5160f'),(3,11,9,2,'#8d0e09'),(5,6,2,2,'#ff8a7d'),(9,8,2,1,'#ff6a5c'),(11,4,2,2,'#d8231a'),(2,5,1,1,'#ff4a3d'),(12,12,2,1,'#b5160f')],
 'head':head('#d39a72','#5a3820','#3b5fc4'),
 'heads':head('#a8714e','#2b1a10','#2f7d3a',6,1,9)+[(1,5,10,10,'#1a1214')]+head('#d39a72','#5a3820','#3b5fc4',1,5,9),
 'command':[(1,1,14,14,'#c27a4e'),(2,2,12,12,'#a45f38'),(3,3,10,10,'#d4a07c'),(4,4,8,8,'#2d2a33'),(5,5,2,2,'#6de06d'),(8,6,3,1,'#ffb02e'),(5,9,6,1,'#5ec8ff')],
 'map':[(1,2,14,12,'#e2cf9a'),(1,2,14,1,'#f6e8bd'),(1,13,14,1,'#a98f56'),(3,4,5,4,'#6aa84a'),(8,6,4,5,'#4b87c9'),(4,9,4,3,'#6aa84a'),(10,4,3,2,'#6aa84a'),(9,9,1,1,'#d8231a')],
 'quill':[(1,8,10,7,'#efe6cc'),(1,8,10,1,'#fffaf0'),(3,10,5,1,'#8c7a58'),(3,12,4,1,'#8c7a58')]+diag(7,10,6,2,'#dfe5ee')+[(11,2,4,4,'#ffffff'),(12,3,2,4,'#c2cad8'),(6,11,2,2,'#3a2a1a')],
 'pearl':[(5,2,6,12,'#1e7a68'),(3,4,10,8,'#1e7a68'),(2,6,12,4,'#1e7a68'),(5,4,6,7,'#2fae93'),(5,4,3,3,'#8bf0d8'),(6,5,1,1,'#ffffff'),(10,10,2,2,'#0f4f43')],
 'paper':[(3,1,9,14,'#ece9e0'),(3,1,9,1,'#ffffff'),(11,3,2,12,'#cfcabc'),(5,4,5,1,'#8b8779'),(5,7,5,1,'#8b8779'),(5,10,4,1,'#8b8779')],
 'papers':[(6,1,8,11,'#bdb8a8'),(2,4,9,11,'#f1eee5'),(2,4,9,1,'#ffffff'),(4,7,5,1,'#8b8779'),(4,10,5,1,'#8b8779'),(4,12,3,1,'#8b8779')],
 'lava':[(4,2,8,1,'#d5d9df'),(3,3,1,3,'#d5d9df'),(12,3,1,3,'#8f949c'),(2,5,12,3,'#ff8a1f'),(4,5,3,1,'#ffd04a'),(9,6,3,1,'#ffd04a'),(2,8,12,1,'#eef0f3'),(3,9,10,3,'#b3b8c0'),(4,12,8,3,'#9096a0'),(4,9,2,5,'#e3e6ea')],
 'plus':[(6,2,4,12,'#3fbf4c'),(2,6,12,4,'#3fbf4c'),(6,2,4,1,'#9df0a4'),(2,6,4,1,'#9df0a4'),(6,13,4,1,'#1f7a2a'),(10,9,4,1,'#1f7a2a')],
 'check':diag(2,7,4,3,'#3fbf4c',1,1)+diag(6,9,7,3,'#3fbf4c')+diag(6,9,7,1,'#9df0a4'),
 'cross':diag(3,3,8,2,'#d9dde3',1,1)+diag(3,10,8,2,'#d9dde3')+diag(3,3,8,1,'#ffffff',1,1),
 'note':[(1,3,14,11,'#8a5a34'),(1,3,14,1,'#b98254'),(1,13,14,1,'#5c3a1e'),(5,5,1,5,'#1d120a'),(6,5,4,1,'#1d120a'),(10,5,1,5,'#1d120a'),(3,9,3,2,'#1d120a'),(8,9,3,2,'#1d120a')]+diag(2,12,11,2,'#e23a2e'),
 'boot':[(4,1,6,8,'#b06a35'),(4,1,6,2,'#d48b4f'),(4,9,10,4,'#9a5a2a'),(4,13,11,2,'#4d2a12'),(5,3,1,8,'#d48b4f'),(10,9,3,1,'#c57b41')],
 'tag':[(2,2,3,3,'#8c6a3a'),(3,5,9,3,'#d9b77c')]+diag(5,5,6,5,'#e6c88f',1,1)[:5]+[(6,6,2,2,'#5c4320'),(9,9,3,1,'#8c6a3a')],
 'warn':[(7,1,2,3,'#ffd23c'),(5,4,6,3,'#ffd23c'),(4,7,8,3,'#ffc21f'),(2,10,12,4,'#f0a810'),(7,5,2,5,'#2b1a05'),(7,11,2,2,'#2b1a05')],
 'pick':diag(2,12,8,2,'#8a5a30')+[(5,1,7,2,'#7fe3dc'),(11,2,3,3,'#49c9c0'),(13,4,2,7,'#2ea79e'),(3,2,3,2,'#49c9c0'),(6,1,4,1,'#d9fffb')],
 'lever':[(3,11,10,4,'#77777d'),(3,11,10,1,'#a3a3aa'),(3,14,10,1,'#4c4c52')]+diag(7,9,5,2,'#8a5a30')+[(11,3,3,3,'#b98254')],
 'brush':diag(2,12,6,2,'#8a5a30')+[(8,5,3,3,'#c8ccd2'),(10,2,4,4,'#a06ae0'),(12,1,2,3,'#cfa6ff'),(9,4,2,2,'#a06ae0')],
 'door':[(3,1,10,14,'#a8763f'),(3,1,10,1,'#d09c5e'),(5,3,2,3,'#cfe8f5'),(9,3,2,3,'#cfe8f5'),(5,8,6,2,'#7d5328'),(5,11,6,3,'#7d5328'),(11,8,1,2,'#f0c040')],
 'shelf':[(1,1,14,14,'#8a5a30'),(1,1,14,1,'#b98254'),(2,3,12,4,'#2a180a'),(2,9,12,4,'#2a180a'),(2,3,2,4,'#c9302a'),(5,3,2,4,'#3b77c9'),(7,4,2,3,'#3fa34d'),(10,3,2,4,'#e0b040'),(12,4,2,3,'#8d62d6'),(3,9,2,4,'#3fa34d'),(5,10,2,3,'#e0b040'),(8,9,2,4,'#c9302a'),(11,9,2,4,'#3b77c9')],
 'comparator':[(1,10,14,4,'#9b9ba2'),(1,10,14,1,'#c9c9d0'),(1,13,14,1,'#606067'),(3,5,2,5,'#8a5a30'),(3,3,2,3,'#ff4a3d'),(11,5,2,5,'#8a5a30'),(11,3,2,3,'#ff4a3d'),(7,7,2,3,'#8a5a30'),(7,5,2,2,'#6b1420'),(4,11,8,1,'#b5160f')],
 'arrow':diag(4,11,8,1,'#8a5a30')+[(11,2,3,3,'#c8ccd2'),(13,2,1,1,'#ffffff'),(2,11,3,3,'#e9ecf5'),(4,12,1,2,'#aab1cc'),(2,11,1,1,'#aab1cc')],
 'calendar':[(2,2,12,12,'#ece9e0'),(2,2,12,4,'#c9302a'),(4,1,2,3,'#c8ccd2'),(10,1,2,3,'#c8ccd2'),(4,8,2,2,'#8b8779'),(7,8,2,2,'#8b8779'),(10,8,2,2,'#8b8779'),(4,11,2,2,'#8b8779'),(7,11,2,2,'#c9302a')],
 'bars':[(2,3,12,2,'#d9dde3'),(2,7,12,2,'#d9dde3'),(2,11,12,2,'#d9dde3')],
}
def draw(rects,outline=True):
    g={}
    for x,y,w,h,c in rects:
        for yy in range(y,y+h):
            for xx in range(x,x+w):
                if 0<=xx<16 and 0<=yy<16: g[xx,yy]=c
    edge={(x+a,y+b) for x,y in g for a,b in((1,0),(-1,0),(0,1),(0,-1))}
    for p in edge if outline else ():
        if p not in g and 0<=p[0]<16 and 0<=p[1]<16: g[p]='#1a1214'
    return png([[hx(g[x,y])+(255,) if (x,y) in g else (0,0,0,0) for x in range(16)] for y in range(16)],6)
# Имя иконки панели (renderSvgIcon и data-icon) -> предмет
ICONS=dict(search='spyglass',gear='comparator',shield='shield',shieldAlert='shield',bell='bell',palette='brush',plug='lever',wrench='pick',alert='warn',globe='map',server='grass',terminal='command',users='heads',user='head',scales='gem',zap='dust',moon='moon',sun='sun',save='chest',copy='papers',check='check',key='key',lock='lock',refresh='pearl',message='quill',phone='command',ban='ban',close='cross',menu='bars',file='paper',fileText='paper',download='chest',trash='lava',plus='plus',volumeX='note',userMinus='boot',clock='clock',tag='tag',filter='hopper',dashboard='compass',journal='dos',database='shelf',logout='door',sidebar='bars',pin='arrow',calendar='calendar')
here=pathlib.Path(__file__).parent
ic={k:draw(v,False) for k,v in json.loads((here/'base-icons.json').read_text()).items()}
ic.update({k:draw(v) for k,v in I.items()})
out=':root{'+''.join(f'--bk-{k}:url("{png(v)}");' for k,v in B.items())+''.join(f'--it-{k}:url("{v}");' for k,v in ic.items())+'}\n'
out+=''.join(f'svg[data-icon={k}]{{--ic:var(--it-{v})}}' for k,v in ICONS.items())+'\n'
target=here.parents[1]/'src/main/resources/web/minecraft-art.css'
target.write_text('/* Создано scripts/minecraft-art/generate.py, руками не править. */\n'+out)
print(target.name,len(out),'байт')
