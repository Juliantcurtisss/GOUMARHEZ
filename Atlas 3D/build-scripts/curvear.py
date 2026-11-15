import sys, numpy as np, trimesh, scipy.sparse as sps
sys.path.insert(0,'.')
from raster import rasterize, vertex_normals
from PIL import ImageDraw, Image
SP=sys.argv[1]
ear=trimesh.load(f"{SP}/build/pp58_ear_crop.ply",process=False)
V,F=ear.vertices,ear.faces
# auricle plane from protruding part
P=V[V[:,1]<-80]; c=P.mean(0); Vt=np.linalg.svd(P-c,full_matrices=False)[2]; nrm=Vt[2]
if nrm[1]>0: nrm=-nrm     # point laterally (-y)
print('auricle normal',nrm.round(3), 'center',c.round(1))
# mean curvature proxy: umbrella laplacian dot normal, smoothed
n=len(V); i=np.concatenate([F[:,0],F[:,1],F[:,2],F[:,1],F[:,2],F[:,0]]); j=np.concatenate([F[:,1],F[:,2],F[:,0],F[:,0],F[:,1],F[:,2]])
A=sps.csr_matrix((np.ones(len(i)),(i,j)),shape=(n,n)); A.data[:]=1
deg=np.asarray(A.sum(1)).ravel(); Lap=(A@V)/deg[:,None]-V
vn=vertex_normals(V,F)
# make normals outward: majority should point toward -y for lateral faces
if (vn[V[:,1]<-85][:,1]).mean()>0: vn=-vn
H=(Lap*vn).sum(1)
for _ in range(6): H=(A@H)/deg   # smooth
np.save(f"{SP}/build/ear_curv.npy",H); np.save(f"{SP}/build/ear_plane.npy",np.vstack([c,nrm]))
q=np.clip(H/np.percentile(np.abs(H),95),-1,1)
fq=q[F].mean(1)
cols=np.where(fq[:,None]>0, np.array([235,235,235])*(1-fq[:,None])+np.array([40,90,220])*fq[:,None], np.array([235,235,235])*(1+fq[:,None])+np.array([220,60,40])*(-fq[:,None]))
# view perpendicular to auricle plane
vd=-nrm; up=np.array([0,0,1.0]); up=up-(up@vd)*vd
size=900
img,(cx,cy,s)=rasterize([(V,F,cols)],view_dir=vd,up=up,bounds=(-38,38,-38,38) ,size=size,light=None,spec=0.05,ambient=0.55)
# bounds relative: rasterize uses absolute projected coords; recompute with center
r=np.cross(vd/np.linalg.norm(vd),up/np.linalg.norm(up)); r/=np.linalg.norm(r); u=np.cross(r,vd/np.linalg.norm(vd))
pc=np.array([c@r, c@u]); print('plane center proj',pc.round(1))
img,(cx,cy,s)=rasterize([(V,F,cols)],view_dir=vd,up=up,bounds=(pc[0]-38,pc[0]+38,pc[1]-40,pc[1]+36),size=size,light=None,spec=0.05,ambient=0.55)
d=ImageDraw.Draw(img)
P2=lambda a,b:((a-cx)*s+size/2, size/2-(b-cy)*s)
for a in range(int(pc[0]-38)//5*5, int(pc[0]+38), 5):
    d.line([P2(a,pc[1]-40),P2(a,pc[1]+36)],fill=(120,120,120)); d.text((P2(a,pc[1]+35)[0]+2,P2(a,pc[1]+35)[1]),str(a),fill=(0,0,0))
for b in range(int(pc[1]-40)//5*5, int(pc[1]+36), 5):
    d.line([P2(pc[0]-38,b),P2(pc[0]+38,b)],fill=(120,120,120)); d.text((P2(pc[0]-38,b)[0]+2,P2(pc[0]-38,b)[1]-11),str(b),fill=(0,0,0))
img.save(f"{SP}/preview/ear_curv.png")
np.save(f"{SP}/build/ear_view.npy",np.vstack([vd,up,r,u]))
