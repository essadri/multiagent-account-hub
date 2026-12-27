from PIL import Image, ImageDraw, ImageFont, ImageFilter
S=512
img=Image.new('RGBA',(S,S),(0,0,0,0))
# gradient background
bg=Image.new('RGB',(S,S))
px=bg.load()
for y in range(S):
    for x in range(S):
        t=(x+y)/(2*S)
        px[x,y]=(int(5+30*t),int(7+20*t),int(18+70*t))
mask=Image.new('L',(S,S),0)
ImageDraw.Draw(mask).rounded_rectangle([8,8,S-8,S-8],112,fill=255)
img.paste(bg,(0,0),mask)
d=ImageDraw.Draw(img)
d.rounded_rectangle([8,8,S-8,S-8],112,outline=(96,140,255,255),width=6)
# three account tabs on top
tabs=[(70,92,190,150,(37,99,235)),(205,92,325,150,(124,58,237)),(340,92,442,150,(30,41,59))]
for x1,y1,x2,y2,c in tabs:
    d.rounded_rectangle([x1,y1,x2,y2],22,fill=c+(255,),outline=(180,200,255,160),width=3)
    d.ellipse([x1+18,y1+18,x1+40,y1+40],fill=(255,255,255,235))
# big A
try:
    font=ImageFont.truetype('DejaVuSans-Bold.ttf',250)
except Exception:
    font=ImageFont.load_default(size=250)
d.text((256,330),'A',font=font,anchor='mm',fill=(255,255,255,255))
# glow dots accounts
for i,c in enumerate([(34,197,94),(59,130,246),(168,85,247)]):
    cx=176+i*80
    d.ellipse([cx-17,428,cx+17,462],fill=c+(255,),outline=(255,255,255,200),width=3)
import os
os.makedirs('build',exist_ok=True)
img.save('build/icon.png')
print('icon ok')
