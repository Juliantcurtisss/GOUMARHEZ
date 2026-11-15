import numpy as np
from PIL import Image
def basis(view_dir, up):
    f=np.asarray(view_dir,float); f/=np.linalg.norm(f); u=np.asarray(up,float)
    r=np.cross(f,u); r/=np.linalg.norm(r); u=np.cross(r,f); return r,u,f
def vertex_normals(V,F):
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
    vn=np.zeros_like(V); 
    for k in range(3): np.add.at(vn,F[:,k],fn)
    vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12; return vn
def rasterize(items, view_dir, up, bounds, size=900, light=None, bg=(250,250,250), two_sided=True, ambient=0.28, spec=0.18):
    """items: list of (V, F, colors) where colors is (3,) or (nF,3) per-face rgb 0-255. Orthographic."""
    r,u,f=basis(view_dir,up)
    L=(-f+0.55*u-0.35*r) if light is None else np.asarray(light,float); L=L/np.linalg.norm(L)
    x0,x1,y0,y1=bounds; span=max(x1-x0,y1-y0); cx=(x0+x1)/2; cy=(y0+y1)/2; s=size/span
    zbuf=np.full((size,size),np.inf); img=np.zeros((size,size,3)); img[:]=bg
    H=(L-f); H/=np.linalg.norm(H)
    for V,F,C in items:
        V=np.asarray(V,float); F=np.asarray(F)
        vn=vertex_normals(V,F)
        X=(V@r-cx)*s+size/2; Y=size/2-(V@u-cy)*s; Z=V@f
        C=np.asarray(C,float); percol=C.ndim==2
        tx=X[F]; ty=Y[F]; tz=Z[F]
        xmin=np.floor(tx.min(1)).astype(int); xmax=np.ceil(tx.max(1)).astype(int)
        ymin=np.floor(ty.min(1)).astype(int); ymax=np.ceil(ty.max(1)).astype(int)
        vis=(xmax>=0)&(xmin<size)&(ymax>=0)&(ymin<size)
        for t in np.where(vis)[0]:
            a0,a1=max(xmin[t],0),min(xmax[t],size-1); b0,b1=max(ymin[t],0),min(ymax[t],size-1)
            if a1<a0 or b1<b0: continue
            gx,gy=np.meshgrid(np.arange(a0,a1+1)+0.5,np.arange(b0,b1+1)+0.5)
            (xa,xb,xc),(ya,yb,yc)=tx[t],ty[t]
            den=(yb-yc)*(xa-xc)+(xc-xb)*(ya-yc)
            if abs(den)<1e-12: continue
            w0=((yb-yc)*(gx-xc)+(xc-xb)*(gy-yc))/den; w1=((yc-ya)*(gx-xc)+(xa-xc)*(gy-yc))/den; w2=1-w0-w1
            inside=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)
            if not inside.any(): continue
            z=w0*tz[t,0]+w1*tz[t,1]+w2*tz[t,2]
            iy=gy[inside].astype(int); ix=gx[inside].astype(int); zz=z[inside]
            closer=zz<zbuf[iy,ix]
            if not closer.any(): continue
            iy,ix,zz=iy[closer],ix[closer],zz[closer]
            ww=np.stack([w0[inside][closer],w1[inside][closer],w2[inside][closer]],1)
            n=ww@vn[F[t]]; n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12
            if two_sided: n=np.where(((n@f)>0)[:,None],-n,n)
            d=np.clip(n@L,0,1); sp=np.clip(n@H,0,1)**30
            col=(C[t] if percol else C)
            img[iy,ix]=np.clip(col*(ambient+(1-ambient)*d)[:,None]+255*spec*sp[:,None],0,255)
            zbuf[iy,ix]=zz
    return Image.fromarray(img.astype(np.uint8)), (cx,cy,s)

def face_id_buffer(V, F, view_dir, up, bounds, size):
    r,u,f=basis(view_dir,up)
    x0,x1,y0,y1=bounds; span=max(x1-x0,y1-y0); cx=(x0+x1)/2; cy=(y0+y1)/2; s=size/span
    X=(V@r-cx)*s+size/2; Y=size/2-(V@u-cy)*s; Z=V@f
    zbuf=np.full((size,size),np.inf); fid=np.full((size,size),-1,int)
    tx=X[F]; ty=Y[F]; tz=Z[F]
    xmin=np.floor(tx.min(1)).astype(int); xmax=np.ceil(tx.max(1)).astype(int)
    ymin=np.floor(ty.min(1)).astype(int); ymax=np.ceil(ty.max(1)).astype(int)
    for t in np.where((xmax>=0)&(xmin<size)&(ymax>=0)&(ymin<size))[0]:
        a0,a1=max(xmin[t],0),min(xmax[t],size-1); b0,b1=max(ymin[t],0),min(ymax[t],size-1)
        gx,gy=np.meshgrid(np.arange(a0,a1+1)+0.5,np.arange(b0,b1+1)+0.5)
        (xa,xb,xc),(ya,yb,yc)=tx[t],ty[t]
        den=(yb-yc)*(xa-xc)+(xc-xb)*(ya-yc)
        if abs(den)<1e-12: continue
        w0=((yb-yc)*(gx-xc)+(xc-xb)*(gy-yc))/den; w1=((yc-ya)*(gx-xc)+(xa-xc)*(gy-yc))/den; w2=1-w0-w1
        ins=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)
        if not ins.any(): continue
        z=(w0*tz[t,0]+w1*tz[t,1]+w2*tz[t,2])[ins]; iy=gy[ins].astype(int); ix=gx[ins].astype(int)
        c=z<zbuf[iy,ix]; zbuf[iy[c],ix[c]]=z[c]; fid[iy[c],ix[c]]=t
    return fid, (cx,cy,s)
