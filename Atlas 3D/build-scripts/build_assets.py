import sys, json, pickle, numpy as np, nrrd, trimesh
sys.path.insert(0,'.')
from specimen import ras_to_local, idx_to_ras
from vtkio import read_vtk
from meshutil import decimate, mask_to_mesh, fix_orientation
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
SP=sys.argv[1]; OUT={}; ANCH={}
def add(name,V,F,target=None,border=False):
    V=np.asarray(V,float); F=np.asarray(F,np.int64)
    if target and len(F)>target: V,F=decimate(V,F,target,preserve_border=border)
    OUT[name]=(np.asarray(V,float),np.asarray(F,np.int64)); print(f'  {name:28s} F={len(F)}')
# ---------------- specimen (local frame) ----------------
ct,ch=nrrd.read(f"{SP}/dl_spl/Ear-CT-256.nrrd"); o=np.array(ch['space origin']); sp=np.diag(ch['space directions'])
def spl(n):
    p,f=read_vtk(f"{SP}/dl_spl/"+n); return ras_to_local(p), f[:,::-1].copy()
tmV,tmF=spl('Model_4_Tympanic_Membrane.vtk')
fr=json.load(open(f"{SP}/build/tm_frame.json")); c=np.array(fr['c']); n=np.array(fr['n']); a_ax=np.array(fr['a']); b_ax=np.array(fr['b'])
amin,amax,bmin,bmax=fr['amin'],fr['amax'],fr['bmin'],fr['bmax']
# translation: TM center -> target in head frame
meatus=np.array([-0.6,-64.6,-0.1]); Dd=np.array([0.3,1.0,-0.2]); Dd/=np.linalg.norm(Dd)
T=(meatus+24*Dd)-c
print('T',T.round(2))
# ---------------- ossicles, TM, muscles, nerves, vessels, inner ear ----------------
malV,malF=spl('Model_140_Malleus_Bone.vtk'); incV,incF=spl('Model_14_Incus_Bone.vtk'); staV,staF=spl('Model_17_Stapes_Bone.vtk')
add('marteau',malV,malF); add('enclume',incV,incF); add('etrier',staV,staF)
# TM split: pars flaccida above lateral process level
lp=malV[((malV-c)@n).argmax()]; a_lp=(lp-c)@a_ax; b_lp=(lp-c)@b_ax
C=tmV[tmF].mean(1); fa=(C-c)@a_ax; fb=(C-c)@b_ax
flac=(fb>b_lp+0.15)&(np.abs(fa-a_lp)<2.6+(fb-b_lp)*0.9)
add('tympan_pars_tensa',tmV,tmF[~flac]); add('tympan_pars_flaccida',tmV,tmF[flac])
ANCH['processus_lateral']=lp
umbo=malV[((malV-c)@b_ax).argmin()]; ANCH['umbo']=umbo
ANCH['tete_marteau']=malV[((malV-c)@b_ax).argmax()]
ANCH['manche_marteau']=malV[np.abs((malV-c)@b_ax-((umbo-c)@b_ax+ (lp-c)@b_ax)/2).argmin()]
d,_=cKDTree(malV).query(incV); ANCH['corps_enclume']=incV[d<np.percentile(d,15)].mean(0)
ANCH['branche_courte_enclume']=incV[((incV-c)@a_ax).argmin()]
ANCH['processus_lenticulaire']=incV[((incV-c)@b_ax).argmin()]
d,_=cKDTree(incV).query(staV); head=staV[d<np.percentile(d,5)].mean(0); ANCH['tete_etrier']=head
dist=np.linalg.norm(staV-head,axis=1); ANCH['platine_etrier']=staV[dist>np.percentile(dist,85)].mean(0)
ANCH['pars_flaccida']=C[flac].mean(0); ANCH['pars_tensa']=C[~flac][((C[~flac]-c)@a_ax<-1.5)].mean(0)
v,f=spl('Model_19_Tensor_Tympani_Muscle.vtk'); add('muscle_tenseur_tympan',v,f)
v,f=spl('Model_28_Stapedius_Muscle.vtk'); add('muscle_stapedien',v,f)
v,f=spl('Model_10_Labyrinth.vtk'); add('labyrinthe',v,f,14000)
v,f=spl('Model_12_Fenestra_Rotunda.vtk'); add('fenetre_ronde',v,f)
v1,f1=spl('Model_9_Cochlear_Nerve.vtk'); v2,f2=spl('Model_25_Vestibular_Nerve.vtk')
add('nerf_vestibulocochleaire',np.vstack([v1,v2]),np.vstack([f1,f2+len(v1)]),5000)
v,f=spl('Model_24_Internal_Carotid_Artery.vtk'); add('carotide_interne',v,f,7000)
v,f=spl('Model_21_Internal_Jugular_Vein.vtk'); add('sinus_sigmoide_jugulaire',v,f,12000)
fnV,fnF=spl('Model_5_Facial_Nerve.vtk')
Cf=fnV[fnF].mean(1); A=(Cf-c)@a_ax; B=(Cf-c)@b_ax; Dm=-(Cf-c)@n
seg=np.full(len(fnF),2)          # 2 = tympanic
seg[(B<bmax-0.5)&(A<amin+2.5)]=3  # mastoid (descending, posterior)
seg[Dm>7.0]=1                     # labyrinthine / meatal
for k,nm in [(1,'nerf_facial_1_labyrinthique'),(2,'nerf_facial_2_tympanique'),(3,'nerf_facial_3_mastoidien')]:
    add(nm,fnV,fnF[seg==k])
# chorda tympani from OpenEar (rigid registration)
X=np.load(f"{SP}/build/oe_to_local.npy"); s_,Rm,t_=X[0,0],X[1:4],X[4]
chm=trimesh.load(f"{SP}/dl_openear/07_Chorda Tympani.ply",process=False); add('corde_tympan',(s_*(Rm@chm.vertices.T)).T+t_,chm.faces,3000)
# ---------------- air cast ----------------
Z=np.load(f"{SP}/build/zones.npz"); dz=np.load(f"{SP}/build/air_masks2.npz")
cleft=dz['cleft']
lab=np.zeros(cleft.shape,np.uint8)
names_air={1:'epitympan',2:'mesotympan',3:'hypotympan',4:'protympan',5:'retrotympan',6:'trompe_osseuse',7:'antre',8:'cellules_mastoidiennes'}
# recompute tympanic zones with tighter attic box
idx=np.argwhere(cleft); P=ras_to_local(idx_to_ras(idx,o,sp)); A=(P-c)@a_ax; Bv=(P-c)@b_ax; D=-(P-c)@n
box=(A>amin-3.5)&(A<amax+2.5)&(Bv>bmin-4.0)&(Bv<b_lp+5.5)&(D>-3.0)&(D<7.5)
core=np.zeros(cleft.shape,bool); core[tuple(idx[box].T)]=True
core=ndi.binary_opening(core,iterations=1)|(core&ndi.binary_dilation(ndi.binary_opening(core,iterations=1),iterations=1))
l,_=ndi.label(core)
seedsel=np.where(box&(np.abs(A)<2)&(np.abs(Bv)<2)&(D>1.5)&(D<5))[0]
from collections import Counter
cid=Counter(l[tuple(idx[seedsel].T)]).most_common(1)[0][0]; cav=(l==cid)
ci=np.argwhere(cav); Pc=ras_to_local(idx_to_ras(ci,o,sp)); Ac=(Pc-c)@a_ax; Bc=(Pc-c)@b_ax
zl=np.full(len(ci),2,np.uint8); zl[Ac<amin]=5; zl[Ac>amax]=4; zl[Bc<bmin]=3; zl[Bc>b_lp-0.3]=1
lab[tuple(ci.T)]=zl
rest=cleft&~cav
ri=np.argwhere(rest); Pr=ras_to_local(idx_to_ras(ri,o,sp)); Ar=(Pr-c)@a_ax
tube=np.zeros(cleft.shape,bool); tube[tuple(ri[Ar>amax+1].T)]=True
lt,_=ndi.label(tube); touch=np.unique(lt[ndi.binary_dilation(lab==4,iterations=2)&tube]); touch=touch[touch>0]; tube=np.isin(lt,touch)
lab[tube]=6
mast=rest&~tube
# antrum: mastoid voxels within 6.5 mm of the aditus point (mastoid voxel closest to posterior attic)
epi_pts=np.argwhere(lab==1); mi=np.argwhere(mast)
tr=cKDTree(epi_pts*np.array([1,1,1.28])); dd,_=tr.query(mi*np.array([1,1,1.28]))
adit=mi[dd.argmin()]
Pm=ras_to_local(idx_to_ras(mi,o,sp)); Pa=ras_to_local(idx_to_ras(adit[None],o,sp))[0]
op=ndi.binary_opening(mast,iterations=2)
near=np.linalg.norm(Pm-Pa,axis=1)<9.0
ant=np.zeros(cleft.shape,bool); ant[tuple(mi[near].T)]=True; ant&=op
la,_=ndi.label(ant); 
if la.max()>0:
    sz=ndi.sum(ant,la,range(1,la.max()+1)); ant=(la==(np.argmax(sz)+1))
lab[ant]=7; lab[mast&~ant]=8
ANCH['aditus']=Pa
print('air labels',{names_air[k]:int((lab==k).sum()) for k in names_air})
# one smooth mesh of cleft, faces labelled by nearest voxel label
mask_all=lab>0
l2,n2=ndi.label(mask_all); sz=ndi.sum(mask_all,l2,range(1,n2+1)); mask_all=np.isin(l2,np.where(sz>=40)[0]+1)
V,F=mask_to_mesh(mask_all,o,sp,sigma=0.7,target=None,smooth_iter=8)
# map faces -> label via nearest labelled voxel (in local coords)
li=np.argwhere(lab>0); Pl=ras_to_local(idx_to_ras(li,o,sp)); tr=cKDTree(Pl)
_,nn=tr.query(V[F].mean(1)); fl=lab[tuple(li[nn].T)]
for k,nm in names_air.items():
    sel=fl==k
    if sel.sum()==0: continue
    tgt={8:60000,7:9000,1:12000,2:9000}.get(k,4000)
    # keep shared vertex buffer -> decimate per part with border preserved
    add(nm,V,F[sel],tgt,border=True)
for k,nm in names_air.items():
    pts=Pl[lab[tuple(li.T)]==k]
    if len(pts): ANCH[nm]=pts[np.linalg.norm(pts-pts.mean(0),axis=1).argmin()]
# ---------------- EAC: OpenEar canal (registered) split bony / cartilaginous + connector tube ----------------
eacm=trimesh.load(f"{SP}/dl_openear/10_External Auditory Canal.ply",process=False)
EV=(s_*(Rm@eacm.vertices.T)).T+t_; EF=np.asarray(eacm.faces)
ec=EV.mean(0); ax=np.linalg.svd(EV-ec,full_matrices=False)[2][0]
if (ec-c)@ax<0: ax=-ax
pr=(EV-c)@ax; fpr=pr[EF].mean(1)
SPLIT=13.5
add('mae_osseux',EV,EF[fpr<SPLIT]); add('mae_cartilagineux_a',EV,EF[fpr>=SPLIT])
ANCH['mae_osseux']=EV[np.abs(pr-7)<0.6].mean(0); ANCH['isthme']=EV[np.abs(pr-SPLIT)<0.6].mean(0)
ANCH['_eac_axis']=ax
# connector from OE lateral rim to meatus
rim=EV[pr>pr.max()-1.0]; rc=rim.mean(0)
u1=np.cross(ax,[0,0,1.0]); u1/=np.linalg.norm(u1); u2=np.cross(ax,u1)
ru=max(np.ptp((rim-rc)@u1)/2,3.0); rv=max(np.ptp((rim-rc)@u2)/2,3.0)
end=meatus-T
p0=rc; p3=end; t0=ax; t3=np.array([-0.1,-1.0,0.15]); t3/=np.linalg.norm(t3)
L=np.linalg.norm(p3-p0); ts=np.linspace(0,1,16)
h00=2*ts**3-3*ts**2+1; h10=ts**3-2*ts**2+ts; h01=-2*ts**3+3*ts**2; h11=ts**3-ts**2
cl=h00[:,None]*p0+h10[:,None]*t0*L+h01[:,None]*p3+h11[:,None]*t3*L
tang=np.gradient(cl,axis=0); tang/=np.linalg.norm(tang,axis=1,keepdims=True)
ra=np.linspace(ru,4.6,len(ts)); rb=np.linspace(rv,3.6,len(ts)); ring_n=28; verts=[]
for i,(p,tg) in enumerate(zip(cl,tang)):
    e1=u2-(u2@tg)*tg; e1/=np.linalg.norm(e1); e2=np.cross(tg,e1)
    for j in range(ring_n):
        th=2*np.pi*j/ring_n; verts.append(p+e1*rb[i]*np.cos(th)+e2*ra[i]*np.sin(th))
verts=np.array(verts); faces=[]
for i in range(len(ts)-1):
    for j in range(ring_n):
        a0=i*ring_n+j; a1=i*ring_n+(j+1)%ring_n; b0=a0+ring_n; b1=a1+ring_n
        faces+=[[a0,b0,a1],[a1,b0,b1]]
add('mae_cartilagineux_b',verts,np.array(faces))
ANCH['mae_cartilagineux']=cl[len(cl)//3]; ANCH['pore_acoustique']=cl[-1]
# ---------------- Eustachian tube cartilaginous extension ----------------
ti=np.argwhere(lab==6); Pt=ras_to_local(idx_to_ras(ti,o,sp)); tc=Pt.mean(0)
tax=np.linalg.svd(Pt-tc,full_matrices=False)[2][0]
if tax@a_ax<0: tax=-tax
tp=(Pt-tc)@tax; start=tc+tax*tp.max()
dirv=tax+np.array([0,0,-0.25]); dirv/=np.linalg.norm(dirv)
cl=np.array([start+dirv*s*24+np.array([0,0,-0.004])*(s*24)**2 for s in np.linspace(0,1,30)])
tang=np.gradient(cl,axis=0); tang/=np.linalg.norm(tang,axis=1,keepdims=True)
verts=[]; ra=np.linspace(1.4,4.5,30); rb=np.linspace(0.9,2.2,30)
for i,(p,tg) in enumerate(zip(cl,tang)):
    e1=np.array([0,0,1.0])-(tg[2])*tg; e1/=np.linalg.norm(e1); e2=np.cross(tg,e1)
    for j in range(20):
        th=2*np.pi*j/20; verts.append(p+e1*ra[i]*np.cos(th)+e2*rb[i]*np.sin(th))
faces=[]
for i in range(29):
    for j in range(20):
        a0=i*20+j; a1=i*20+(j+1)%20; faces+=[[a0,a0+20,a1],[a1,a0+20,a1+20]]
add('trompe_cartilagineuse',np.array(verts),np.array(faces))
ANCH['trompe_cartilagineuse']=cl[15]; ANCH['ostium_pharyngien']=cl[-1]
# ---------------- temporal bone fragment ----------------
s_lab=nrrd.read(f"{SP}/dl_spl/Ear-seg.nrrd")[0][:512,:512,:414].reshape(256,2,256,2,207,2)
oss=((s_lab==140)|(s_lab==14)|(s_lab==17)).any(axis=(1,3,5))
bone=(ct>1700)&~ndi.binary_dilation(oss,iterations=2)
I=np.indices(ct.shape).reshape(3,-1).T
Pall=ras_to_local(idx_to_ras(I,o,sp)); cc=c - n*3
rad=np.linalg.norm(Pall-cc,axis=1).reshape(ct.shape)
bone&=rad<21
l4,n4=ndi.label(bone); sz=ndi.sum(bone,l4,range(1,n4+1)); bone=np.isin(l4,np.where(sz>=200)[0]+1)
V,F=mask_to_mesh(bone,o,sp,sigma=0.8,target=70000,smooth_iter=6); add('os_temporal',V,F)
ANCH['_bone_center']=cc
# ---------------- transform specimen parts to head frame ----------------
for k in list(OUT): V,F=OUT[k]; OUT[k]=(V+T,F)
for k in list(ANCH): ANCH[k]=ANCH[k]+T
ANCH['_tm_center']=c+T; ANCH['_tm_normal']=n; 
for k,nm in [('marteau','marteau'),('enclume','enclume'),('etrier','etrier')]: pass
pickle.dump(dict(OUT=OUT,ANCH=ANCH,T=T),open(f"{SP}/build/specimen_parts.pkl","wb"))
print('done specimen', len(OUT))
