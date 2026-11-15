import sys, numpy as np, trimesh, glob, os
sys.path.insert(0,'.')
from specimen import ras_to_local
from vtkio import read_vtk
from scipy.spatial import cKDTree
SP=sys.argv[1]; RIGID=True
oe={os.path.basename(f)[3:-4]:trimesh.load(f,process=False) for f in glob.glob(f"{SP}/dl_openear/*.ply")}
for k,m in oe.items(): print(f"OE {k:25s} V={len(m.vertices):6d} ctr={np.round(m.vertices.mean(0),1)} ext={np.round(np.ptp(m.vertices,0),1)}")
def loc(n): p,f=read_vtk(f"{SP}/dl_spl/"+n); return ras_to_local(p)
tgt={'Malleus':loc('Model_140_Malleus_Bone.vtk'),'Incus':loc('Model_14_Incus_Bone.vtk'),'Stapes':loc('Model_17_Stapes_Bone.vtk'),'Tympanic Membrane':loc('Model_4_Tympanic_Membrane.vtk')}
keys=list(tgt)
A=np.array([oe[k].vertices.mean(0) for k in keys]); Bm=np.array([tgt[k].mean(0) for k in keys])
def sim(A,B,allow_reflect=False):
    ca,cb=A.mean(0),B.mean(0); A0,B0=A-ca,B-cb
    U,S,Vt=np.linalg.svd(A0.T@B0); d=np.sign(np.linalg.det(Vt.T@U.T))
    D=np.diag([1,1,d if not allow_reflect else 1]); Rm=Vt.T@D@U.T
    s=1.0 if RIGID else (S*np.diag(D)).sum()/(A0**2).sum(); t=cb-s*Rm@ca; return s,Rm,t
s,Rm,t=sim(A,Bm)
print('init scale',round(s,3),'det',round(np.linalg.det(Rm)))
src=np.vstack([oe[k].vertices for k in keys]); tg=np.vstack([tgt[k] for k in keys]); tree=cKDTree(tg)
for it in range(40):
    X=(s*(Rm@src.T)).T+t; d,idx=tree.query(X)
    keep=d<np.percentile(d,90)
    s2,R2,t2=sim(src[keep],tg[idx[keep]])
    s,Rm,t=s2,R2,t2
print('ICP scale',round(s,3),'mean dist',round(d.mean(),3))
for k in keys:
    X=(s*(Rm@oe[k].vertices.T)).T+t; dd,_=cKDTree(tgt[k]).query(X); print(f'  {k:20s} mean surf dist {dd.mean():.2f} mm')
np.save(f"{SP}/build/oe_to_local.npy",np.vstack([np.r_[s,0,0],Rm,t]))
