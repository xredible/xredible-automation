import json, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import bible_map as bm
W,H=1080,1920; COSL=bm.COSL
FD='/home/claude/live/mw/ref/fonts/ec-hindi/'; BR='/home/claude/live/mw/elevating-christ/brand/'
F=lambda w,s: ImageFont.truetype(FD+f'Baloo2_{w}.ttf',s,layout_engine=ImageFont.Layout.RAQM)
GOLD=(212,175,55); LG=(232,200,96); CREAM=(245,240,227); CH=(28,28,28)
lon0,lon1,lat0,lat1,S=34.3,36.1,30.9,32.5,2600
base=Image.open('base-close-03.png').convert('RGB')
clo,cla,wd=35.1,31.68,0.95   # view centre + width in degrees
k=W/(wd*COSL*S)             # base px -> frame px
bx=(clo-lon0)*COSL*S; by=(lat1-cla)*S
cw,chh=W/k,H/k
img=base.crop((int(bx-cw/2),int(by-chh/2),int(bx+cw/2),int(by+chh/2))).resize((W,H),Image.LANCZOS)
fs=k*S
px=lambda lo,la:(W/2+(lo-clo)*COSL*fs, H/2-(la-cla)*fs+60)
# shift map down a bit (60px) to leave room for title: redo crop offset
img=Image.new('RGB',(W,H),CH); m=base.crop((int(bx-cw/2),int(by-(chh/2)+60/k),int(bx+cw/2),int(by+chh/2+60/k))).resize((W,H),Image.LANCZOS); img.paste(m,(0,0))
px=lambda lo,la:(W/2+(lo-clo)*COSL*fs, H/2-(la-cla)*fs+60)
spec=json.load(open('spec-03.json'))
glow=Image.new('RGBA',(W,H),(0,0,0,0)); g=ImageDraw.Draw(glow); line=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(line)
cols=[(232,200,96)]
for r,c in zip(spec['routes'],cols):
    pts=[px(*p) for p in r['pts']]
    g.line(pts,fill=c+(150,),width=26,joint='curve'); d.line(pts,fill=c+(255,),width=8,joint='curve')
glow=glow.filter(ImageFilter.GaussianBlur(14))
img=Image.alpha_composite(img.convert('RGBA'),glow); img=Image.alpha_composite(img,line)
# top + bottom charcoal fades
ov=Image.new('RGBA',(W,H)); o=np.zeros((H,W,4),np.uint8); o[...,:3]=CH
y=np.arange(H)[:,None]; a=np.clip((560-y)/560,0,1)*235+np.clip((y-1380)/540,0,1)*235
o[...,3]=np.broadcast_to(np.clip(a,0,235),(H,W)).astype(np.uint8); img=Image.alpha_composite(img,Image.fromarray(o))
dr=ImageDraw.Draw(img)
def ctext(t,y,f,fill,stroke=0):
    w=dr.textlength(t,font=f); dr.text(((W-w)/2,y),t,font=f,fill=fill,stroke_width=stroke,stroke_fill=CH)
# places
for name,ll in [('यरूशलेम',(35.23,31.78)),('बैतलहम',(35.2,31.705)),('मोरेशेत',(34.92,31.60))]:
    x,yy=px(*ll); dr.ellipse((x-13,yy-13,x+13,yy+13),fill=CREAM,outline=GOLD,width=5)
    f=F('700Bold',50); tw=dr.textlength(name,font=f)
    tx=x+26 if name=='यरूशलेम' else x-tw-26; ty=yy-34
    dr.text((tx,ty),name,font=f,fill=CREAM,stroke_width=5,stroke_fill=CH)
# star above Bethlehem
x,yy=px(35.2,31.705); sx,sy=x-70,yy-95
st=Image.new('RGBA',(W,H)); sd=ImageDraw.Draw(st)
P=[(sx+ (34 if i%2==0 else 12)*math.cos(math.pi/2+i*math.pi/4), sy- (34 if i%2==0 else 12)*math.sin(math.pi/2+i*math.pi/4)) for i in range(8)]
sd.ellipse((sx-70,sy-70,sx+70,sy+70),fill=(255,230,150,110)); st=st.filter(ImageFilter.GaussianBlur(22)); sd=ImageDraw.Draw(st)
sd.polygon(P,fill=(255,244,200,255)); img=Image.alpha_composite(img,st); dr=ImageDraw.Draw(img)
# logo lockup top
lk=Image.open(BR+'ElevatingCHRIST-lockup-horizontal-transparent.png').convert('RGBA'); lw=440; lk=lk.resize((lw,int(lk.height*lw/lk.width)),Image.LANCZOS)
img.alpha_composite(lk,((W-lw)//2,90)); dr=ImageDraw.Draw(img)
# series pill
f=F('700Bold',42); t='क्रिसमस 2026'; tw=dr.textlength(t,font=f)
dr.rounded_rectangle(((W-tw)/2-34,300,(W+tw)/2+34,372),radius=36,fill=CH+(0,),outline=GOLD,width=3); ctext(t,306,f,CREAM)
ctext('700 साल पहले',390,F('800ExtraBold',150),LG,stroke=6)
ctext('लिखी गई क्रिसमस की कहानी',580,F('700Bold',64),(255,255,255),stroke=5)
# bottom
ctext('3 भविष्यवाणियाँ · जो पूरी हुईं',1440,F('700Bold',54),CREAM,stroke=4)
f=F('600SemiBold',40); t='यशायाह 7:14 · मीका 5:2 · यशायाह 9:6'; tw=dr.textlength(t,font=f)
dr.rounded_rectangle(((W-tw)/2-30,1530,(W+tw)/2+30,1596),radius=33,outline=GOLD,width=3); ctext(t,1536,f,LG)
img.convert('RGB').save('out/03-bhavishyavaniyan/cover-branded.jpg',quality=92)
img.convert('RGB').crop((0,285,1080,1635)).resize((360,450)).save('/tmp/cover-grid.jpg')
