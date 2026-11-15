import numpy as np, trimesh
from PIL import Image
def look_basis(view_dir, up):
    f = np.asarray(view_dir, float); f /= np.linalg.norm(f)          # camera looks along f
    u = np.asarray(up, float); r = np.cross(f, u); r /= np.linalg.norm(r); u = np.cross(r, f)
    return r, u, f
def render(items, view_dir, up, size=800, pts_per_mm2=40, bounds=None, max_pts=3_000_000, bg=(245,245,245), light=None):
    """items: list of (trimesh, rgb tuple 0-255, alpha unused). Orthographic point-splat render."""
    r,u,f = look_basis(view_dir, up)
    light = -f if light is None else np.asarray(light,float)/np.linalg.norm(light)
    P=[];N=[];C=[]
    total_area = sum(m.area for m,_ in items)
    for m,col in items:
        n = int(min(max_pts * m.area/ max(total_area,1e-9), max(m.area*pts_per_mm2, 2000)))
        p, fi = trimesh.sample.sample_surface(m, n)
        P.append(p); N.append(m.face_normals[fi]); C.append(np.tile(np.array(col,float),(len(p),1)))
    P=np.vstack(P);N=np.vstack(N);C=np.vstack(C)
    x=P@r; y=P@u; z=P@f
    if bounds is None: bounds=(x.min(),x.max(),y.min(),y.max())
    x0,x1,y0,y1=bounds; span=max(x1-x0,y1-y0)*1.05; cx=(x0+x1)/2; cy=(y0+y1)/2
    px=((x-cx)/span+0.5)*size; py=(0.5-(y-cy)/span)*size
    ok=(px>=0)&(px<size-1)&(py>=0)&(py<size-1)
    px=px[ok];py=py[ok];z=z[ok];N=N[ok];C=C[ok]
    shade = np.abs(N@light)*0.75+0.25
    col = np.clip(C*shade[:,None],0,255)
    order=np.argsort(-z)  # far first, near last
    img=np.full((size,size,3),bg,float)
    ix=px[order].astype(int); iy=py[order].astype(int)
    for dx in (0,1):
        for dy in (0,1):
            img[iy+dy, ix+dx] = col[order]
    return Image.fromarray(img.astype(np.uint8)), (x0,x1,y0,y1)
