import sys, numpy as np, pickle
sys.path.insert(0,'.')
from raster import rasterize, basis
from PIL import Image, ImageDraw
SP=sys.argv[1]
D=pickle.load(open(f"{SP}/build/specimen_parts.pkl","rb")); OUT=D['OUT']; A=D['ANCH']
col={'marteau':(240,190,40),'enclume':(240,190,40),'etrier':(240,190,40),'tympan_pars_tensa':(205,205,150),'tympan_pars_flaccida':(230,150,60),
'epitympan':(235,110,110),'mesotympan':(110,190,240),'hypotympan':(110,110,230),'protympan':(110,215,140),'retrotympan':(235,175,80),'trompe_osseuse':(60,160,90),'trompe_cartilagineuse':(60,160,90),
'antre':(190,90,220),'cellules_mastoidiennes':(215,205,235),'mae_osseux':(250,220,170),'mae_cartilagineux_a':(250,170,120),'mae_cartilagineux_b':(250,170,120),
'nerf_facial_1_labyrinthique':(255,240,120),'nerf_facial_2_tympanique':(255,215,0),'nerf_facial_3_mastoidien':(230,170,0),'corde_tympan':(255,120,0),
'muscle_tenseur_tympan':(220,90,120),'muscle_stapedien':(220,90,120),'labyrinthe':(230,225,210),'carotide_interne':(210,60,50),'sinus_sigmoide_jugulaire':(70,100,200),'nerf_vestibulocochleaire':(250,240,150),'fenetre_ronde':(80,200,200),'os_temporal':(235,230,215)}
def draw(keys, views, span, fname, center=None):
    its=[(OUT[k][0],OUT[k][1],col[k]) for k in keys if k in OUT]
    cen=A['_tm_center'] if center is None else center
    W=Image.new('RGB',(500*len(views),520),'white'); d=ImageDraw.Draw(W)
    for i,(vd,up,lbl) in enumerate(views):
        r,u,f=basis(np.array(vd,float),np.array(up,float))
        im,_=rasterize(its,view_dir=vd,up=up,bounds=(cen@r-span,cen@r+span,cen@u-span,cen@u+span),size=500,spec=0.12,ambient=0.38)
        W.paste(im,(i*500,20)); d.text((i*500+6,4),lbl,fill=(0,0,0))
    W.save(f"{SP}/preview/{fname}")
V3=[((0,1,0),(0,0,1),'lateral'),((0,0,-1),(1,0,0),'superior (ant=up)'),((0,-1,0),(0,0,1),'medial')]
if __name__=='__main__':
    which=sys.argv[2]
    if which=='cavity':
        draw(['epitympan','mesotympan','hypotympan','protympan','retrotympan','marteau','enclume','etrier','antre','trompe_osseuse'],V3,13,'spec_cavity.png')
    elif which=='all':
        draw([k for k in col if k!='os_temporal'],V3,34,'spec_all.png')
    elif which=='bone':
        draw(['os_temporal'],V3,26,'spec_bone.png')
    elif which=='nerves':
        draw(['marteau','enclume','etrier','tympan_pars_tensa','tympan_pars_flaccida','nerf_facial_1_labyrinthique','nerf_facial_2_tympanique','nerf_facial_3_mastoidien','corde_tympan','muscle_tenseur_tympan','muscle_stapedien','labyrinthe','fenetre_ronde'],V3,16,'spec_nerves.png')
