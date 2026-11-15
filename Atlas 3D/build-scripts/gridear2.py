import sys, numpy as np, trimesh
sys.path.insert(0,'.')
from raster import rasterize
from PIL import ImageDraw, Image
SP=sys.argv[1]
ear=trimesh.load(f"{SP}/build/pp58_ear_crop.ply",process=False)
V,F=ear.vertices,ear.faces
B=(-45,15,-32,42); size=800
def grid(img,cx,cy,s):
    d=ImageDraw.Draw(img); P=lambda x,z:((x-cx)*s+size/2, size/2-(z-cy)*s)
    for x in range(-45,16,5):
        d.line([P(x,-32),P(x,42)],fill=(60,60,255) if x%10==0 else (150,150,255)); d.text((P(x,41)[0]+2,P(x,41)[1]),str(x),fill=(0,0,160))
    for z in range(-30,43,5):
        d.line([P(-45,z),P(15,z)],fill=(60,60,255) if z%10==0 else (150,150,255)); d.text((P(-45,z)[0]+2,P(-45,z)[1]-11),str(z),fill=(0,0,160))
img1,(cx,cy,s)=rasterize([(V,F,(232,200,182))],view_dir=(0,1,0),up=(0,0,1),bounds=B,size=size,light=(0.1,-1,0.25),spec=0.1,ambient=0.35)
grid(img1,cx,cy,s)
# depth colormap: y of face centroid (more lateral = more negative y)
fy=V[F].mean(1)[:,1]
t=np.clip((fy-(-95))/((-60)-(-95)),0,1)   # 0 lateral(-95) .. 1 deep(-60)
import colorsys
cols=np.array([colorsys.hsv_to_rgb(0.75*ti,0.65,1.0) for ti in t])*255
img2,_=rasterize([(V,F,cols)],view_dir=(0,1,0),up=(0,0,1),bounds=B,size=size,light=(0.1,-1,0.25),spec=0.05,ambient=0.5)
grid(img2,cx,cy,s)
W=Image.new('RGB',(size*2,size)); W.paste(img1,(0,0)); W.paste(img2,(size,0)); W.save(f"{SP}/preview/ear_grid3.png")
