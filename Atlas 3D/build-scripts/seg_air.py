import numpy as np, nrrd, sys
from scipy import ndimage as ndi
SP=sys.argv[1]
ct,ch=nrrd.read(f"{SP}/dl_spl/Ear-CT-256.nrrd"); seg,sh=nrrd.read(f"{SP}/dl_spl/Ear-seg.nrrd")
o=np.array(ch['space origin']); sp=np.diag(ch['space directions'])
# downsample labels to 256 grid by 2x2x2 blocks (any)
s=seg[:512,:512,:414].reshape(256,2,256,2,207,2)
def lab(*ids):
    m=np.zeros(s.shape,bool)
    for i in ids: m|=(s==i)
    return m.any(axis=(1,3,5))
tm=lab(4); vessels=lab(21,24); ossic=lab(140,14,17); lab_inner=lab(10,12,23); nerves=lab(5,9,25); muscles=lab(19,28)
print('labels done', tm.sum(), vessels.sum())
air=ct<600
bone=ct>1800
# envelope: closing of (bone|soft tissue) with large radius to cap openings
solid=(ct>=600)
env=ndi.binary_closing(solid, structure=ndi.generate_binary_structure(3,1), iterations=10)
env=ndi.binary_fill_holes(env)
barrier = (~air) | ndi.binary_dilation(tm,iterations=2) | ndi.binary_dilation(vessels,iterations=1) | (~env)
free = ~barrier
# seed: midpoint between stapes centroid and malleus centroid (mesotympanum)
def cen(m): return np.argwhere(m).mean(0)
st=cen(lab(17)); ma=cen(lab(140)); tmc=cen(tm)
seedf=(st*0.5+ma*0.2+tmc*0.3)
print('stapes',st.round(1),'malleus',ma.round(1),'tm',tmc.round(1),'seed',seedf.round(1))
lbl,n=ndi.label(free)
# pick the component nearest the seed
near=np.argwhere(free); d=((near-seedf)**2).sum(1); k=near[d.argmin()]
comp=lbl[tuple(k)]; cleft=(lbl==comp)
print('components',n,'cleft voxels',cleft.sum(),'bbox',np.argwhere(cleft).min(0),np.argwhere(cleft).max(0))
# EAC: air lateral to TM inside envelope
np.savez_compressed(f"{SP}/build/air_masks.npz", cleft=cleft, tm=tm, env=env, air=air, origin=o, spacing=sp, seed=seedf, st=st, ma=ma, tmc=tmc)
