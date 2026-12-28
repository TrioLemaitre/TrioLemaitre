# Zeichnet Risse, Versatzkarten (Brechung je Scherbe) und Scherben-Helligkeit für 1920x1080
import math,random
from PIL import Image,ImageDraw,ImageFilter,ImageChops
random.seed(11)
W,H,Q=1920,1080,2
CX,CY=1592,446
def strahl(a,laenge,zack):
    p=[(CX,CY)];r=0;b=a
    while r<laenge:
        s=random.uniform(18,46)*(1+r/320); r+=s
        b=a+random.gauss(0,zack)*60/(60+r)+math.sin(r/420+a*5)*0.03
        p.append((CX+math.cos(b)*r,CY+math.sin(b)*r))
    return p
# Winkel von Hand: kein Riss läuft durch ein Gesicht
winkel=[math.radians(g) for g in (9,50,77,99,131,161,185,213,252,284,323)]; n=len(winkel)
haupt=[strahl(a,2300,.07) for a in winkel]
def bei(p,r):
    for q in p:
        if math.dist(q,(CX,CY))>=r: return q
    return p[-1]
linien=[(p,1.0) for p in haupt]
for i,a in enumerate(winkel):            # kurze Nebenrisse
    if random.random()<.8: linien.append((strahl(a+random.uniform(.12,.4),random.uniform(50,240),.12),.7))
for i in range(n):                       # Äste weit draußen
    if random.random()<.4:
        s=bei(haupt[i],random.uniform(300,800)); a=winkel[i]+random.choice((-1,1))*random.uniform(.35,.7); q=[s]
        for _ in range(random.randint(4,8)):
            a+=random.gauss(0,.09); l=random.uniform(30,70); q.append((q[-1][0]+math.cos(a)*l,q[-1][1]+math.sin(a)*l))
        linien.append((q,.6))
for r,w in ((26,1),(58,.9),(120,.7),(235,.45),(430,.25)):   # Querrisse zwischen den Strahlen
    for i in range(n):
        if random.random()<w:
            a=bei(haupt[i],r*random.uniform(.85,1.15)); b=bei(haupt[(i+1)%n],r*random.uniform(.85,1.15))
            m=((a[0]+b[0])/2+random.uniform(-.06,.06)*r,(a[1]+b[1])/2+random.uniform(-.06,.06)*r)
            linien.append(([a,m,b],.75))
def neu(v=0,q=Q): return Image.new('L',(W*q,H*q),v)
kern,breit=neu(),neu(); dk,db=ImageDraw.Draw(kern),ImageDraw.Draw(breit)
for p,st in linien:
    for a,b in zip(p,p[1:]):
        r=math.dist(a,(CX,CY)); v=st*(.55+.45*math.exp(-r/500))*random.uniform(.45,1)
        k=[(x*Q,y*Q) for x,y in (a,b)]
        dk.line(k,fill=int(255*v),width=2 if st==1 else 1)
        if random.random()<.4:           # Bruchkante: schmale Facette neben dem Riss
            nx,ny=-(b[1]-a[1]),b[0]-a[0]; l=math.hypot(nx,ny) or 1; t=random.uniform(1,3.5)*random.choice((-1,1))
            m=((a[0]+b[0])/2+nx/l*t,(a[1]+b[1])/2+ny/l*t)
            db.polygon([(x*Q,y*Q) for x,y in (a,m,b)],fill=int(210*v))
def klein(i): return i.resize((W,H),Image.LANCZOS)
kern,breit=klein(kern),klein(breit)
riss=ImageChops.lighter(kern,breit.filter(ImageFilter.GaussianBlur(.6)))
# Leuchten je nach Abstand zu den drei Scheinwerfern (feste Kamera): warm am Licht, fern nur ein kühler Schimmer
px=riss.load(); aus=Image.new('RGB',(W,H)); ap=aus.load()
for y in range(H):
    for x in range(W):
        v=px[x,y]
        if v:
            l=sum(g*math.exp(-math.hypot(x-a,(y-b)*1.1)/s) for a,b,g,s in ((400,758,1.1,190),(1563,768,1.5,230),(1022,890,.6,130)))
            ap[x,y]=(min(255,int(v*(.42+l))),min(255,int(v*(.45+l*.88))),min(255,int(v*(.49+l*.68))))
aus.save('riss.png')
# dunkle Kante leicht versetzt, gibt dem Glas Dicke
ImageChops.offset(kern,2,2).filter(ImageFilter.GaussianBlur(1)).point(lambda v:255-int(v*.6)).convert('RGB').save('dunkel.png')
vx,vy,gx,gy,ton=neu(128,1),neu(128,1),neu(128,1),neu(128,1),neu(0,1)
for i in range(n):
    poly=haupt[i]+haupt[(i+1)%n][::-1]
    a=random.uniform(0,2*math.pi); s=random.uniform(3,8)
    for im,v in ((vx,128+s*math.cos(a)),(vy,128+s*math.sin(a)),(gx,128+random.uniform(-70,70)),(gy,128+random.uniform(-45,45)),(ton,random.uniform(0,11))):
        ImageDraw.Draw(im).polygon(poly,fill=round(v))
for name,im in dict(vx=vx,vy=vy,gx=gx,gy=gy,ton=ton).items(): im.convert('RGB').save(name+'.png')

g=neu(0,1); d=ImageDraw.Draw(g)          # Gewicht: vor allem die Scheinwerfer am Boden blenden
for y in range(H): d.line((0,y,W,y),fill=round(255*(.12+.88*min(1,max(0,(y-600)/80)))))
g.convert('RGB').save('gewicht.png')
