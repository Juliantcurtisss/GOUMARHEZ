import sys, json, numpy as np, trimesh
sys.path.insert(0,'.')
from raster import basis, rasterize
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
SP=sys.argv[1]
ear=trimesh.load(f"{SP}/build/pp58_ear_crop.ply",process=False); V,F=np.asarray(ear.vertices),np.asarray(ear.faces)
vd,up,_,_=np.load(f"{SP}/build/ear_view.npy"); size=1000; B=(-66,-6,-34,36)
flab=np.load(f"{SP}/build/ear_face_labels.npy"); names=json.load(open(f"{SP}/build/ear_label_names.json"))
r,u,f=basis(vd,up); span=70; cx,cy=-36,1; s=size/span
mask=Image.new('L',(size,size),0); ImageDraw.Draw(mask).polygon([(100,350),(130,180),(220,60),(330,25),(450,35),(520,70),(555,140),(575,260),(600,390),(660,400),(740,460),(800,560),(805,660),(850,700),(870,820),(830,960),(720,1000),(560,1000),(420,880),(300,760),(200,620),(120,480)],fill=1)
mask=np.array(mask).astype(bool); dist_out=ndi.distance_transform_edt(~mask)/s  # mm outside mask
Pr=V@r; Pu=V@u; Pz=V@f
px=((Pr-cx)*s+size/2).astype(int); py=(size/2-(Pu-cy)*s).astype(int)
ok=(px>=0)&(px<size)&(py>=0)&(py<size)
dd=np.full(len(V),99.0); dd[ok]=dist_out[py[ok],px[ok]]
ring=(dd>3)&(dd<18)
# for ring vertices keep the deepest per local cell (head surface, not ear)
A=np.stack([np.ones(ring.sum()),Pr[ring],Pu[ring],Pr[ring]**2,Pr[ring]*Pu[ring],Pu[ring]**2],1)
coef,*_=np.linalg.lstsq(A,Pz[ring],rcond=None)
base=lambda pr,pu: np.stack([np.ones_like(pr),pr,pu,pr**2,pr*pu,pu**2],1)@coef
res=Pz[ring]-base(Pr[ring],Pu[ring]); print('base fit residual mm: median',np.median(np.abs(res)).round(2),'p95',np.percentile(np.abs(res),95).round(2))
C=V[F].mean(1); cdepth=C@f - base(C@r,C@u)   # negative = lateral of head surface (toward camera)
med=names.index("face_mediale")
hid=flab==med
newm=hid&(cdepth< -2.0)
flab[hid&~newm]=0
print('medial kept',newm.sum(),'returned to head',(hid&~newm).sum())
# also: visible faces labeled helix/lobule that lie on head surface (cdepth > -1) near mask border -> head
for nm in ["helix","lobule"]:
    k=names.index(nm); bad=(flab==k)&(cdepth>-1.0); flab[bad]=0; print(nm,'->head',bad.sum())
# smooth labels: majority filter over face adjacency (2 passes) for auricle labels
adj=ear.face_adjacency
for _ in range(2):
    nb=[[] for _ in range(len(F))]
    for a,b in adj: nb[a].append(b); nb[b].append(a)
    new=flab.copy()
    for i in range(len(F)):
        if not nb[i]: continue
        vals=np.bincount(flab[nb[i]],minlength=len(names))
        if vals.max()>=2 and vals.argmax()!=flab[i] and (flab[nb[i]]==flab[i]).sum()==0: new[i]=vals.argmax()
    flab=new
np.save(f"{SP}/build/ear_face_labels2.npy",flab)
print({n:int((flab==i).sum()) for i,n in enumerate(names)})
pal=np.array([(225,200,185),(230,90,70),(240,170,60),(70,150,230),(60,190,170),(150,110,220),(250,220,90),(110,200,90),(240,120,170),(100,200,230),(190,90,40),(200,160,230),(70,90,200),(30,30,30),(160,160,160)],float)
cols=pal[flab]
imgs=[]
for vdir,upv,b in [(vd,up,B),((0,1,0),(0,0,1),(-45,15,-32,42)),((0.7,0.7,0),(0,0,1),None),((-0.6,0.8,0.1),(0,0,1),None)]:
    vdir=np.array(vdir,float); vdir/=np.linalg.norm(vdir)
    if b is None:
        rr,uu,_=basis(vdir,upv); auric=flab>0; Cc=C[auric]; b=((Cc@rr).min()-4,(Cc@rr).max()+4,(Cc@uu).min()-4,(Cc@uu).max()+4)
    im,_=rasterize([(V,F,cols)],view_dir=vdir,up=upv,bounds=b,size=600,spec=0.08,ambient=0.45)
    imgs.append(im)
W=Image.new('RGB',(1200,1200),'white')
for i,im in enumerate(imgs): W.paste(im,((i%2)*600,(i//2)*600))
W.save(f"{SP}/preview/ear_labels.png")
