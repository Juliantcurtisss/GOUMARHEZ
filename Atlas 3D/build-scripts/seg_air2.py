import numpy as np, nrrd, sys
from scipy import ndimage as ndi
SP=sys.argv[1]
ct,ch=nrrd.read(f"{SP}/dl_spl/Ear-CT-256.nrrd"); seg,sh=nrrd.read(f"{SP}/dl_spl/Ear-seg.nrrd")
anis=np.array([1,1,0.8/0.625])  # voxel aspect (k is longer)
s=seg[:512,:512,:414].reshape(256,2,256,2,207,2)
def lab(*ids):
    m=np.zeros(s.shape,bool)
    for i in ids: m|=(s==i)
    return m.any(axis=(1,3,5))
tm=lab(4); vessels=lab(21,24)
_l,_n=ndi.label(tm,structure=np.ones((3,3,3))); _s=ndi.sum(tm,_l,range(1,_n+1)); tm=(_l==(np.argmax(_s)+1))
air=ct<600
solid=(ct>=600)
env=ndi.binary_fill_holes(ndi.binary_closing(solid, structure=ndi.generate_binary_structure(3,1), iterations=10))
def cen(m): return np.argwhere(m).mean(0)
st=cen(lab(17)); ma=cen(lab(140)); tmc=cen(tm)
P=np.argwhere(tm)*anis; c=P.mean(0); U,S,Vt=np.linalg.svd(P-c,full_matrices=False)
n=Vt[2]; lat=(ma-st)*anis
if n@lat<0: n=-n
e1,e2=Vt[0],Vt[1]
print('TM normal (index space, lateral):',n.round(3),' extents',[(np.ptp((P-c)@v)).round(1) for v in Vt])
# grid coords
I,J,K=np.indices(ct.shape); X=np.stack([I,J,K],-1).reshape(-1,3)*anis
dn=(X-c)@n; du=(X-c)@e1; dv=(X-c)@e2
# footprint
fu=(P-c)@e1; fv=(P-c)@e2
umin,umax,vmin,vmax=fu.min()-12,fu.max()+12,fv.min()-12,fv.max()+12
res=1.0; nu=int((umax-umin)/res)+1; nv=int((vmax-vmin)/res)+1
F=np.zeros((nu,nv),bool); F[((fu-umin)/res).astype(int),((fv-vmin)/res).astype(int)]=True
F=ndi.binary_fill_holes(ndi.binary_closing(F,iterations=3))
Fd=ndi.binary_dilation(F,iterations=7)
iu=np.clip(((du-umin)/res).astype(int),0,nu-1); iv=np.clip(((dv-vmin)/res).astype(int),0,nv-1)
inside=((du>=umin)&(du<umax)&(dv>=vmin)&(dv<vmax)) & Fd[iu,iv]
plug=(np.abs(dn)<=2.5)&inside
plug=plug.reshape(ct.shape)
barrier=(~air)|ndi.binary_dilation(tm,iterations=1)|ndi.binary_dilation(vessels,iterations=1)|(~env)|plug
free=~barrier
lbl,nc=ndi.label(free)
def comp_near(pt):
    near=np.argwhere(free); d=(((near-pt)*anis)**2).sum(1); k=near[d.argmin()]; return lbl[tuple(k)]
seed_me=(st*0.5+ma*0.2+tmc*0.3)
cm=comp_near(seed_me); cleft=(lbl==cm)
seed_eac=tmc+ (n*14)/anis   # ~14 index units lateral
ce=comp_near(seed_eac); eac=(lbl==ce)
print('cleft comp',cm,cleft.sum(),' eac comp',ce,eac.sum(), 'same?',cm==ce)
np.savez_compressed(f"{SP}/build/air_masks2.npz", cleft=cleft, eac=eac, tm=tm, plug=plug, n=n, c=c, e1=e1, e2=e2, st=st, ma=ma, tmc=tmc)
