import sys, json, pickle, numpy as np, trimesh
SP=sys.argv[1]
S=pickle.load(open(f"{SP}/build/specimen_parts.pkl","rb")); E=pickle.load(open(f"{SP}/build/ear_parts.pkl","rb"))
parts={**S['OUT'],**E['OUT']}; anch={**S['ANCH'],**E['ANCH']}
def split(name,cond,newname):
    V,F=parts[name]; C=np.asarray(V)[F].mean(1); k=cond(C)
    parts[newname]=(V,F[k]); parts[name]=(V,F[~k])
    for nm,ff in [(newname,F[k]),(name,F[~k])]:
        cc=np.asarray(V)[np.unique(ff)]; anch[nm]=cc[np.argmin(np.linalg.norm(cc-cc.mean(0),axis=1))]
split('aur_helix',lambda C:((C[:,2]>22)&(C[:,0]>-22))|((C[:,0]>-13)&(C[:,2]>6)),'aur_helix_antsup')
split('aur_face_mediale',lambda C:C[:,2]>18,'aur_face_mediale_sup')
for k,(V,F) in parts.items(): print(f"{k:30s}{len(F)}")
M=np.array([[0,-1,0],[0,0,1],[-1,0,0]],float)   # head(x ant,y left,z up) -> three(X lat-right, Y up, Z post)
def tf(V): return (M@np.asarray(V,float).T).T
scene=trimesh.Scene(); stats={}
for name,(V,F) in parts.items():
    m=trimesh.Trimesh(tf(V),np.asarray(F),process=False)
    m.remove_unreferenced_vertices(); m.merge_vertices(digits_vertex=5)
    m.vertices=np.round(m.vertices,4)
    scene.add_geometry(m,node_name=name,geom_name=name)
    stats[name]=dict(v=len(m.vertices),f=len(m.faces),c=np.round(m.vertices.mean(0),2).tolist(),bmin=np.round(m.bounds[0],2).tolist(),bmax=np.round(m.bounds[1],2).tolist())
glb=trimesh.exchange.gltf.export_glb(scene,include_normals=False)
open(f"{SP}/site/ear_raw.glb","wb").write(glb)
A={k:np.round(tf(np.asarray(v)[None])[0],3).tolist() for k,v in anch.items() if not k.startswith('_')}
A['_tm_center']=np.round(tf(anch['_tm_center'][None])[0],3).tolist(); A['_tm_normal']=np.round((M@anch['_tm_normal']),4).tolist()
json.dump(dict(anchors=A,stats=stats),open(f"{SP}/site/model_meta.json","w"),indent=1)
print('GLB MB',round(len(glb)/1e6,2),' meshes',len(parts),' faces',sum(s['f'] for s in stats.values()))
