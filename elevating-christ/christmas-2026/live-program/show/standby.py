from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
FD='/home/claude/live/mw/ref/fonts/ec-hindi/'; BR='/home/claude/live/mw/elevating-christ/brand/'
F=lambda w,s: ImageFont.truetype(FD+f'Baloo2_{w}.ttf',s,layout_engine=ImageFont.Layout.RAQM)
W,H=1920,1080; GOLD=(212,175,55); CREAM=(245,240,227); CH=(22,22,22)
bg=Image.open('src/pooja-i03-heaven.png').convert('RGB').resize((W,H),Image.LANCZOS).filter(ImageFilter.GaussianBlur(10))
a=np.asarray(bg).astype(np.float32)*0.10+np.array(CH)*0.90
y,x=np.mgrid[0:H,0:W]; r=np.sqrt(((x-W/2)/W)**2+((y-H*0.42)/H)**2); a+= (np.clip(0.5-r,0,1)/0.5)[...,None]*np.array([34,27,8])
im=Image.fromarray(np.clip(a,0,255).astype(np.uint8)).convert('RGBA')
wm=Image.open(BR+'ElevatingCHRIST-logo-lockup-transparent.png').convert('RGBA'); wm=wm.crop(wm.getbbox()); wm.thumbnail((300,300))
im.alpha_composite(wm,((W-wm.width)//2,100))
d=ImageDraw.Draw(im); yy=100+wm.height+45
d.text((W//2,yy),'क्रिसमस उत्सव 2026',font=F('800ExtraBold',112),anchor='mt',fill=GOLD); yy+=142
d.text((W//2,yy),'Christmas Celebration',font=F('600SemiBold',54),anchor='mt',fill=CREAM); yy+=92
d.line([(W//2-170,yy),(W//2+170,yy)],fill=GOLD,width=3); yy+=30
for s in ['“कि आज दाऊद के नगर में तुम्हारे लिये एक उद्धारकर्ता जन्मा है,','और यही मसीह प्रभु है।”']:
    d.text((W//2,yy),s,font=F('600SemiBold',44),anchor='mt',fill=CREAM); yy+=62
d.text((W//2,yy+6),'लूका 2:11',font=F('600SemiBold',36),anchor='mt',fill=GOLD)
im.convert('RGB').save('out/STANDBY.png')
