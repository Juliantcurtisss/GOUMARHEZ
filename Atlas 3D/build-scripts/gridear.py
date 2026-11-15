import sys, numpy as np, trimesh
sys.path.insert(0,'.')
from raster import rasterize
from PIL import ImageDraw
SP=sys.argv[1]
ear=trimesh.load(f"{SP}/build/pp58_ear_crop.ply",process=False)
B=(-45,15,-32,42)
img,(cx,cy,s)=rasterize([(ear.vertices,ear.faces,(232,200,182))],view_dir=(0,1,0),up=(0,0,1),bounds=B,size=900)
d=ImageDraw.Draw(img); size=900
P=lambda x,z:((x-cx)*s+size/2, size/2-(z-cy)*s)
for x in range(-45,16,5):
    d.line([P(x,-32),P(x,42)],fill=(90,90,255) if x%10==0 else (185,185,255)); d.text((P(x,41)[0]+2,P(x,41)[1]),str(x),fill=(0,0,180))
for z in range(-30,43,5):
    d.line([P(-45,z),P(15,z)],fill=(90,90,255) if z%10==0 else (185,185,255)); d.text((P(-45,z)[0]+2,P(-45,z)[1]-11),str(z),fill=(0,0,180))
img.save(f"{SP}/preview/ear_grid2.png")
