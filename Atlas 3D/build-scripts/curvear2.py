import sys, numpy as np, trimesh
sys.path.insert(0,'.')
from raster import rasterize
from PIL import ImageDraw, Image
SP=sys.argv[1]
ear=trimesh.load(f"{SP}/build/pp58_ear_crop.ply",process=False); V,F=ear.vertices,ear.faces
H=np.load(f"{SP}/build/ear_curv.npy"); vd,up,r,u=np.load(f"{SP}/build/ear_view.npy")
q=np.clip(H/np.percentile(np.abs(H),95),-1,1); fq=q[F].mean(1)
cols=np.where(fq[:,None]>0, np.array([240,236,230])*(1-fq[:,None])+np.array([40,90,220])*fq[:,None], np.array([240,236,230])*(1+fq[:,None])+np.array([220,60,40])*(-fq[:,None]))
size=1000; B=(-66,-6,-34,36)
img,(cx,cy,s)=rasterize([(V,F,cols)],view_dir=vd,up=up,bounds=B,size=size,light=None,spec=0.05,ambient=0.55)
d=ImageDraw.Draw(img); P2=lambda a,b:((a-cx)*s+size/2, size/2-(b-cy)*s)
for a in np.arange(-66,-5,2.5):
    major=abs(a%10)<1e-6 or abs(a%10-10)<1e-6
    d.line([P2(a,B[2]),P2(a,B[3])],fill=(60,60,60) if a%5==0 else (175,175,175))
    if a%5==0: d.text((P2(a,B[3])[0]+2,P2(a,B[3])[1]+2),str(int(a)),fill=(0,0,0))
for b in np.arange(-32.5,36,2.5):
    d.line([P2(B[0],b),P2(B[1],b)],fill=(60,60,60) if b%5==0 else (175,175,175))
    if b%5==0: d.text((P2(B[0],b)[0]+2,P2(B[0],b)[1]-11),str(int(b)),fill=(0,0,0))
img.save(f"{SP}/preview/ear_curv2.png")
