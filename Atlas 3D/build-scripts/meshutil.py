import numpy as np, trimesh, pyfqmr
from skimage import measure
from scipy import ndimage as ndi
from specimen import ras_to_local, idx_to_ras
def decimate(V,F,target,preserve_border=False,aggr=7):
    if len(F)<=target: return np.asarray(V),np.asarray(F)
    s=pyfqmr.Simplify(); s.setMesh(np.asarray(V,float),np.asarray(F,np.int32)); s.simplify_mesh(target_count=int(target),aggressiveness=aggr,preserve_border=preserve_border,verbose=False)
    v,f,_=s.getMesh(); return v,f
def fix_orientation(V,F):
    m=trimesh.Trimesh(V,F,process=False)
    try:
        vol=m.volume
        if vol<0: F=F[:,::-1]
    except Exception: pass
    return V,F
def mask_to_mesh(mask, origin, spacing, sigma=0.8, target=None, smooth_iter=8, min_comp=0):
    m=mask.astype(np.float32)
    if min_comp:
        l,n=ndi.label(mask); sz=ndi.sum(mask,l,range(1,n+1)); keep=np.isin(l,np.where(sz>=min_comp)[0]+1); m=keep.astype(np.float32)
    m=np.pad(m,2); m=ndi.gaussian_filter(m,sigma)
    v,f,_,_=measure.marching_cubes(m,0.5)
    v=v-2
    V=ras_to_local(idx_to_ras(v,origin,spacing)); F=f[:,::-1].copy()
    tm=trimesh.Trimesh(V,F,process=False)
    if smooth_iter: trimesh.smoothing.filter_taubin(tm,iterations=smooth_iter)
    V,F=np.asarray(tm.vertices),np.asarray(tm.faces)
    if target: V,F=decimate(V,F,target)
    return fix_orientation(V,F)
