import sys, json, pickle, numpy as np, trimesh, collections
sys.path.insert(0,'.')
from raster import basis
from meshutil import decimate
from PIL import Image, ImageDraw
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
SP=sys.argv[1]
m=trimesh.load(f"{SP}/dl_hutubs/3D head meshes/pp58_3DheadMesh.ply",process=False); m.apply_scale(1000.0)
V=np.asarray(m.vertices); Fh=np.asarray(m.faces)
sel=(V[:,1]<-45)&(V[:,0]>-60)&(V[:,0]<25)&(V[:,2]>-40)&(V[:,2]<55)
fi=np.where(sel[Fh].all(1))[0]; F=Fh[fi]
flab=np.load(f"{SP}/build/ear_face_labels.npy"); names=json.load(open(f"{SP}/build/ear_label_names.json"))
assert len(flab)==len(F)
vd,up,_,_=np.load(f"{SP}/build/ear_view.npy"); r,u,f=basis(vd,up); size=1000; cx,cy=-36,1; s=size/70
mask=Image.new('L',(size,size),0); ImageDraw.Draw(mask).polygon([(100,350),(130,180),(220,60),(330,25),(450,35),(520,70),(555,140),(575,260),(600,390),(660,400),(740,460),(800,560),(805,660),(850,700),(870,820),(830,960),(720,1000),(560,1000),(420,880),(300,760),(200,620),(120,480)],fill=1)
mask=np.array(mask).astype(bool)
from scipy import ndimage as ndi
dist_out=ndi.distance_transform_edt(~mask)/s
Pr=V@r; Pu=V@u; Pz=V@f
px=((Pr-cx)*s+size/2).astype(int); py=(size/2-(Pu-cy)*s).astype(int)
ok=(px>=0)&(px<size)&(py>=0)&(py<size)&sel
dd=np.full(len(V),99.0); dd[ok]=dist_out[py[ok],px[ok]]
ring=(dd>3)&(dd<18)
Aq=np.stack([np.ones(ring.sum()),Pr[ring],Pu[ring],Pr[ring]**2,Pr[ring]*Pu[ring],Pu[ring]**2],1)
coef,*_=np.linalg.lstsq(Aq,Pz[ring],rcond=None)
base=lambda pr,pu: np.stack([np.ones_like(pr),pr,pu,pr**2,pr*pu,pu**2],1)@coef
C=V[F].mean(1); cdepth=C@f-base(C@r,C@u)
MED=names.index('face_mediale'); HEL=names.index('helix'); LOB=names.index('lobule')
fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12
# orient outward: lateral-most faces of the ear should face -y
if np.median(fn[C[:,1]<-88][:,1])>0: fn=-fn
hid=flab==MED; flab[hid&((cdepth>=-1.5)|(fn[:,1]<-0.2))]=0
flab[(flab==HEL)&(cdepth>0.6)]=0
flab[(flab==LOB)&(cdepth>0.6)]=0
# face adjacency graph
tm=trimesh.Trimesh(V,F,process=False); adj=tm.face_adjacency
def cleanup(flab,minsize=60):
    for it in range(3):
        same=flab[adj[:,0]]==flab[adj[:,1]]
        e=adj[same]; g=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(F),len(F)))
        nc,cl=connected_components(g,directed=False)
        sizes=np.bincount(cl)
        small=sizes[cl]<minsize
        # also: for each auricle label keep only its largest component(s) >= 10% of label size
        for L in range(1,len(names)):
            idx=np.where(flab==L)[0]
            if len(idx)==0: continue
            comps=collections.Counter(cl[idx]); big=max(comps.values())
            for cid,sz in comps.items():
                if sz<0.08*big: small[cl==cid]=True
        if not small.any(): break
        nb=collections.defaultdict(collections.Counter)
        a,b=adj[:,0],adj[:,1]
        for x,y in zip(a,b):
            if small[x] and not small[y]: nb[x][flab[y]]+=1
            if small[y] and not small[x]: nb[y][flab[x]]+=1
        new=flab.copy()
        for i in np.where(small)[0]:
            if nb[i]: new[i]=nb[i].most_common(1)[0][0]
        flab=new
    return flab
flab=cleanup(flab)
same=flab[adj[:,0]]==flab[adj[:,1]]; e=adj[same]
g=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(F),len(F))); nc,cl=connected_components(g,directed=False)
for L in range(1,len(names)):
    idx=np.where(flab==L)[0]
    if len(idx)==0: continue
    cnt=collections.Counter(cl[idx]); big=max(cnt.values())
    for cid,sz in cnt.items():
        if sz<0.25*big: flab[(cl==cid)&(flab==L)]=0
# fill gap: head faces enclosed by auricle labels (holes) -> nearest auricle label
for it in range(18):
    nb=collections.defaultdict(collections.Counter)
    for x,y in adj:
        if flab[x]==0 and flab[y]>0: nb[x][flab[y]]+=1
        if flab[y]==0 and flab[x]>0: nb[y][flab[x]]+=1
    ch=0
    for i,cn in nb.items():
        if sum(cn.values())>=1 and cdepth[i]<-2.0: flab[i]=cn.most_common(1)[0][0]; ch+=1
    if ch==0: break
print({n:int((flab==i).sum()) for i,n in enumerate(names)})
OUT={}; ANCH={}
targets={'helix':6000,'lobule':3000,'anthelix':2200,'branche_sup_anthelix':900,'scapha':1200,'fosse_triangulaire':900,'branche_inf_anthelix':450,'cymba':800,'cavum':1600,'racine_helix':700,'antitragus':900,'tragus':1100,'incisure_intertragique':350,'face_mediale':7000}
for L,nm in enumerate(names):
    if L==0: continue
    ff=F[flab==L]
    if len(ff)==0: continue
    vv,f2=decimate(V,ff,targets.get(nm,1000),preserve_border=True)
    OUT['aur_'+nm]=(vv,f2)
    # anchor: visible vertex closest to region centroid
    cc=V[np.unique(ff)]; cen=cc.mean(0); k=np.argmin(np.linalg.norm(cc-cen,axis=1)+0.0*cc[:,1]); ANCH['aur_'+nm]=cc[k]
    print(f'  aur_{nm:24s} {len(ff)} -> {len(f2)}')
# head without auricle
aur_full=fi[flab>0]
keepF=np.ones(len(Fh),bool); keepF[aur_full]=False
vh,fh=decimate(V,Fh[keepF],40000,preserve_border=True)
OUT['tete']=(vh,fh); print('  tete',len(fh))
pickle.dump(dict(OUT=OUT,ANCH=ANCH),open(f"{SP}/build/ear_parts.pkl","wb"))
