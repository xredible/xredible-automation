import json, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import bible_map as bm
W,H=1080,1920; COSL=bm.COSL
FD='/home/claude/live/mw/ref/fonts/ec-hindi/'; BR='/home/claude/live/mw/elevating-christ/brand/'
F=lambda w,s: ImageFont.truetype(FD+f'Baloo2_{w}.ttf',s,layout_engine=ImageFont.Layout.RAQM)
GOLD=(212,175,55); LG=(232,200,96); CREAM=(245,240,227); CH=(28,28,28)
lon0,lon1,lat0,lat1,S=25,46,23,39,300
base=Image.open('base-wide.png').convert('RGB')
clo,cla,wd=33.6,31.55,5.2   # view centre + width in degrees
k=W/(wd*COSL*S)             # base px -> frame px
bx=(clo-lon0)*COSL*S; by=(lat1-cla)*S
cw,chh=W/k,H/k
img=base.crop((int(bx-cw/2),int(by-chh/2),int(bx+cw/2),int(by+chh/2))).resize((W,H),Image.LANCZOS)
fs=k*S
px=lambda lo,la:(W/2+(lo-clo)*COSL*fs, H/2-(la-cla)*fs+60)
# shift map down a bit (60px) to leave room for title: redo crop offset
img=Image.new('RGB',(W,H),CH); m=base.crop((int(bx-cw/2),int(by-(chh/2)+60/k),int(bx+cw/2),int(by+chh/2+60/k))).resize((W,H),Image.LANCZOS); img.paste(m,(0,0))
px=lambda lo,la:(W/2+(lo-clo)*COSL*fs, H/2-(la-cla)*fs+60)
spec=json.load(open('spec-01-v5.json'))
glow=Image.new('RGBA',(W,H),(0,0,0,0)); g=ImageDraw.Draw(glow); line=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(line)
cols=[(232,200,96),(255,236,170),(232,200,96),(140,215,255)]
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
for name,ll in [('नासरत',(35.3,32.7)),('बैतलहम',(35.2,31.705)),('मिस्र',(31.7,30.75))]:
    x,yy=px(*ll); dr.ellipse((x-13,yy-13,x+13,yy+13),fill=CREAM,outline=GOLD,width=5)
    f=F('700Bold',50); tw=dr.textlength(name,font=f)
    tx=x-tw-26 if name!='मिस्र' else x-tw/2; ty=yy-34 if name!='मिस्र' else yy+20
    dr.text((tx,ty),name,font=f,fill=CREAM,stroke_width=5,stroke_fill=CH)
# star above Bethlehem
x,yy=px(35.2,31.705); sx,sy=x+55,yy-70
st=Image.new('RGBA',(W,H)); sd=ImageDraw.Draw(st)
P=[(sx+ (34 if i%2==0 else 12)*math.cos(math.pi/2+i*math.pi/4), sy- (34 if i%2==0 else 12)*math.sin(math.pi/2+i*math.pi/4)) for i in range(8)]
sd.ellipse((sx-70,sy-70,sx+70,sy+70),fill=(255,230,150,110)); st=st.filter(ImageFilter.GaussianBlur(22)); sd=ImageDraw.Draw(st)
sd.polygon(P,fill=(255,244,200,255)); img=Image.alpha_composite(img,st); dr=ImageDraw.Draw(img)
# logo lockup top
lk=Image.open(BR+'ElevatingCHRIST-lockup-horizontal-transparent.png').convert('RGBA'); lw=440; lk=lk.resize((lw,int(lk.height*lw/lk.width)),Image.LANCZOS)
img.alpha_composite(lk,((W-lw)//2,90)); dr=ImageDraw.Draw(img)
# series pill
f=F('700Bold',42); t='बाइबल नक्शे पर · भाग 1'; tw=dr.textlength(t,font=f)
dr.rounded_rectangle(((W-tw)/2-34,300,(W+tw)/2+34,372),radius=36,fill=CH+(0,),outline=GOLD,width=3); ctext(t,306,f,CREAM)
ctext('यीशु का सफ़र',390,F('800ExtraBold',168),LG,stroke=6)
ctext('नक्शे पर क्रिसमस की पूरी कहानी',600,F('700Bold',62),(255,255,255),stroke=5)
# bottom
ctext('नासरत → बैतलहम → मिस्र → नासरत',1440,F('700Bold',54),CREAM,stroke=4)
f=F('600SemiBold',40); t='लूका 2 · मत्ती 2'; tw=dr.textlength(t,font=f)
dr.rounded_rectangle(((W-tw)/2-30,1530,(W+tw)/2+30,1596),radius=33,outline=GOLD,width=3); ctext(t,1536,f,LG)
img.convert('RGB').save('out/01-yeshu-ka-safar-v5/cover-branded.jpg',quality=92)
img.convert('RGB').crop((0,285,1080,1635)).resize((360,450)).save('/tmp/cover-grid.jpg')
