import sys, json, numpy as np, trimesh
sys.path.insert(0,'.')
from raster import rasterize, face_id_buffer, basis
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
SP=sys.argv[1]
ear=trimesh.load(f"{SP}/build/pp58_ear_crop.ply",process=False); V,F=np.asarray(ear.vertices),np.asarray(ear.faces)
vd,up,_,_=np.load(f"{SP}/build/ear_view.npy"); size=1000; B=(-66,-6,-34,36)
fid,(cx,cy,s)=face_id_buffer(V,F,vd,up,B,size)
R=json.load(open(f"{SP}/build/ear_regions_px.json"))
order=["lobule","anthelix","branche_sup_anthelix","scapha","fosse_triangulaire","branche_inf_anthelix","cymba","cavum","racine_helix","antitragus","tragus","incisure_intertragique"]
names=["tete","helix"]+order+["face_mediale"]   # 0 head,1 helix, ..., last medial
lab=Image.new('I',(size,size),0); d=ImageDraw.Draw(lab)
for k in order: d.polygon([tuple(p) for p in R[k]],fill=names.index(k))
lab=np.array(lab)
mask=Image.new('L',(size,size),0); ImageDraw.Draw(mask).polygon([(100,350),(130,180),(220,60),(330,25),(450,35),(520,70),(555,140),(575,260),(600,390),(660,400),(740,460),(800,560),(805,660),(850,700),(870,820),(830,960),(720,1000),(560,1000),(420,880),(300,760),(200,620),(120,480)],fill=1)
mask=np.array(mask).astype(bool)
# per-face label from visible pixels (majority vote)
flab=np.zeros(len(F),int)   # 0=head
vis=fid>=0
dnear,(iy_,ix_)=ndi.distance_transform_edt(lab==0,return_indices=True)
nearest=lab[iy_,ix_]
yy,xx=np.indices(lab.shape)
antinf=(xx>560)&(yy>380)
fill=np.where(lab>0,lab,np.where((dnear<26)|antinf,nearest,1))
pix_lab=np.where(mask,fill,0)
ids=fid[vis]; pl=pix_lab[vis]
for L in range(len(names)):
    pass
# majority: count
import collections
cnt=collections.defaultdict(collections.Counter)
for f_,l_ in zip(ids,pl): cnt[f_][l_]+=1
visible=np.zeros(len(F),bool)
for f_,c in cnt.items(): flab[f_]=c.most_common(1)[0][0]; visible[f_]=True
# hidden faces: inside auricle mask footprint -> medial face; else head
r,u,f=basis(vd,up)
C=V[F].mean(1); px=((C@r-cx)*s+size/2).astype(int); py=(size/2-(C@u-cy)*s).astype(int)
ok=(px>=0)&(px<size)&(py>=0)&(py<size)
inmask=np.zeros(len(F),bool); inmask[ok]=mask[py[ok],px[ok]]
# hidden faces in mask: those deeper than local head surface? use depth: medial surface faces lie behind visible auricle
hid=(~visible)&inmask
flab[hid]=names.index("face_mediale")
# small cleanup: propagate labels over face adjacency for unlabeled hidden faces outside mask that touch auricle? skip
np.save(f"{SP}/build/ear_face_labels.npy",flab); json.dump(names,open(f"{SP}/build/ear_label_names.json","w"))
print({n:int((flab==i).sum()) for i,n in enumerate(names)})
