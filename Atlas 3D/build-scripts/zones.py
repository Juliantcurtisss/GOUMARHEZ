import sys, numpy as np, nrrd, json
sys.path.insert(0,'.')
from specimen import ras_to_local, idx_to_ras
from vtkio import read_vtk
from scipy import ndimage as ndi
SP=sys.argv[1]
ct,ch=nrrd.read(f"{SP}/dl_spl/Ear-CT-256.nrrd"); o=np.array(ch['space origin']); sp=np.diag(ch['space directions'])
d=np.load(f"{SP}/build/air_masks2.npz"); cleft=d['cleft']
idx=np.argwhere(cleft); P=ras_to_local(idx_to_ras(idx,o,sp))
tm,_=read_vtk(f"{SP}/dl_spl/Model_4_Tympanic_Membrane.vtk"); tm=ras_to_local(tm)
c=tm.mean(0); Vt=np.linalg.svd(tm-c,full_matrices=False)[2]; n=Vt[2]
if n[1]>0: n=-n          # lateral = -y for right ear
sup=np.array([0,0,1.0]); b_ax=sup-(sup@n)*n; b_ax/=np.linalg.norm(b_ax); a_ax=np.cross(b_ax,n)
if a_ax[0]<0: a_ax=-a_ax  # anterior = +x
ta=(tm-c)@a_ax; tb=(tm-c)@b_ax
print('TM a range',ta.min().round(2),ta.max().round(2),' b range',tb.min().round(2),tb.max().round(2))
A=(P-c)@a_ax; Bv=(P-c)@b_ax; D=-(P-c)@n   # D>0 medial
amin,amax,bmin,bmax=ta.min(),ta.max(),tb.min(),tb.max()
# core tympanic cavity box
box=(A>amin-5)&(A<amax+3.5)&(Bv>bmin-4.5)&(Bv<bmax+7.5)&(D>-4)&(D<9)
core=np.zeros(cleft.shape,bool); core[tuple(idx[box].T)]=True
lbl,nc=ndi.label(core)
# seed: mesotympanum centroid region (D ~ 2-4, A~0, B~0)
seedsel=np.where(box&(np.abs(A)<2)&(np.abs(Bv)<2)&(D>1.5)&(D<5))[0]
from collections import Counter
cid=Counter(lbl[tuple(idx[seedsel].T)]).most_common(1)[0][0]
cav=(lbl==cid)
print('core comps',nc,'cavity voxels',cav.sum(),'of cleft',cleft.sum())
# zones inside cavity
ci=np.argwhere(cav); Pc=ras_to_local(idx_to_ras(ci,o,sp)); Ac=(Pc-c)@a_ax; Bc=(Pc-c)@b_ax
zone=np.full(len(ci),'meso',object)
zone[Ac<amin]='retro'; zone[Ac>amax]='pro'
zone[Bc<bmin]='hypo'
zone[(Bc>bmax-0.8)]='epi'     # above upper TM margin (pars flaccida level)
Z={k:np.zeros(cleft.shape,bool) for k in ['epi','meso','hypo','pro','retro']}
for k in Z: Z[k][tuple(ci[zone==k].T)]=True
rest=cleft&~cav
# split rest: anterior part (A > amax) -> tube ; posterior -> mastoid
ri=np.argwhere(rest); Pr=ras_to_local(idx_to_ras(ri,o,sp)); Ar=(Pr-c)@a_ax
tube=np.zeros(cleft.shape,bool); mast=np.zeros(cleft.shape,bool)
tube[tuple(ri[Ar>amax+1].T)]=True; mast[tuple(ri[Ar<=amax+1].T)]=True
# keep tube comps adjacent to protympanum only
lt,_=ndi.label(tube); touch=np.unique(lt[ndi.binary_dilation(Z['pro'],iterations=2)&tube]); touch=touch[touch>0]
tube=np.isin(lt,touch); mast|=(rest&~tube&(np.argwhere(rest) is not None))
mast=rest&~tube
# antrum: largest-thickness cell in mastoid near the attic (posterosuperior)
dt=ndi.distance_transform_edt(mast)
mi=np.argwhere(mast); Pm=ras_to_local(idx_to_ras(mi,o,sp)); Am=(Pm-c)@a_ax; Bm=(Pm-c)@b_ax
near=(Am>amin-16)&(Bm>bmax-4)
cand=mi[near]; best=cand[dt[tuple(cand.T)].argmax()]
op=ndi.binary_opening(mast,structure=ndi.generate_binary_structure(3,1),iterations=2)
lo,_=ndi.label(op); antrum=(lo==lo[tuple(best)]) if lo[tuple(best)]>0 else np.zeros_like(mast)
antrum=ndi.binary_dilation(antrum,iterations=2)&mast
cells=mast&~antrum
print({k:int(v.sum()) for k,v in Z.items()},'tube',tube.sum(),'antrum',antrum.sum(),'cells',cells.sum())
np.savez_compressed(f"{SP}/build/zones.npz", **{f'z_{k}':v for k,v in Z.items()}, tube=tube, antrum=antrum, cells=cells, eac=d['eac'])
json.dump(dict(c=c.tolist(),n=n.tolist(),a=a_ax.tolist(),b=b_ax.tolist(),amin=float(amin),amax=float(amax),bmin=float(bmin),bmax=float(bmax)),open(f"{SP}/build/tm_frame.json","w"))
