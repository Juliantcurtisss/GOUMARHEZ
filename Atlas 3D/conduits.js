/* Raccords des conduits :
   - MAE : jonction ostéocartilagineuse replacée à l'union 2/3 internes – 1/3 externe (EMC : partie osseuse ≈ 16 mm,
     partie fibrocartilagineuse ≈ 8 mm) ; la partie fibrocartilagineuse prolonge le canal sans décalage jusqu'au pore
     acoustique externe (plan sagittal, Ø vertical ≈ 10 mm, Ø antéropostérieur ≈ 8 mm).
   - Trompe auditive : la partie fibrocartilagineuse (2/3) part exactement du bord de la partie osseuse (1/3),
     dans son prolongement (isthme), puis s'évase vers l'ostium pharyngien.
   Les coupes sont planes (facettes découpées par le plan) et le prolongement part des points mêmes du bord. */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const UP=V(0,1,0);

function soup(m){ m.updateMatrixWorld(true); const g=m.geometry, p=g.attributes.position, out=[];
  const n=g.index?g.index.count:p.count; const v=new THREE.Vector3();
  for(let i=0;i<n;i++){ const k=g.index?g.index.getX(i):i; v.fromBufferAttribute(p,k).applyMatrix4(m.matrixWorld); out.push(v.x,v.y,v.z); }
  return out; }
function setWorld(m,pos){ let g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.applyMatrix4(new THREE.Matrix4().copy(m.matrixWorld).invert()); g=mergeVertices(g,1e-4); g.computeVertexNormals(); m.geometry.dispose(); m.geometry=g; }
const frame=(T,ref)=>{ const u=ref.clone().addScaledVector(T,-ref.dot(T)); u.normalize(); return [u,T.clone().cross(u)]; };
function hermite(p0,m0,p1,m1,s){ const s2=s*s,s3=s2*s; return p0.clone().multiplyScalar(2*s3-3*s2+1).addScaledVector(m0,s3-2*s2+s).addScaledVector(p1,-2*s3+3*s2).addScaledVector(m1,s3-s2); }
function hermiteD(p0,m0,p1,m1,s){ const s2=s*s; return p0.clone().multiplyScalar(6*s2-6*s).addScaledVector(m0,3*s2-4*s+1).addScaledVector(p1,-6*s2+6*s).addScaledVector(m1,3*s2-2*s); }

/* découpe d'une soupe de triangles par le plan n·x = d : renvoie [dessous, dessus] */
function clip(S,n,d){ const lo=[], hi=[];
  const P=i=>V(S[i],S[i+1],S[i+2]);
  const cut=(a,b,da,db)=>{ // point d'intersection, calculé dans un ordre canonique pour être identique entre voisins
    const swap=(a.x<b.x)||(a.x===b.x&&(a.y<b.y||(a.y===b.y&&a.z<b.z)));
    const [p,q,dp,dq]=swap?[a,b,da,db]:[b,a,db,da]; return p.clone().lerp(q,dp/(dp-dq)); };
  const emit=(arr,poly)=>{ for(let k=1;k+1<poly.length;k++) for(const p of [poly[0],poly[k],poly[k+1]]) arr.push(p.x,p.y,p.z); };
  for(let i=0;i<S.length;i+=9){ const t=[P(i),P(i+3),P(i+6)]; const ds=t.map(p=>n.dot(p)-d);
    if(ds.every(x=>x<0)){ emit(lo,t); continue; } if(ds.every(x=>x>=0)){ emit(hi,t); continue; }
    const A=[],B=[];
    for(let k=0;k<3;k++){ const a=t[k],b=t[(k+1)%3],da=ds[k],db=ds[(k+1)%3];
      (da<0?A:B).push(a);
      if((da<0)!==(db<0)){ const x=cut(a,b,da,db); A.push(x); B.push(x.clone()); } }
    emit(lo,A); emit(hi,B); }
  return [lo,hi]; }
/* bords libres d'une soupe (soudure par position) */
function loops(S){ const key=p=>Math.round(p.x*1e4)+','+Math.round(p.y*1e4)+','+Math.round(p.z*1e4);
  const vid=new Map(), P=[]; const id=(x,y,z)=>{ const p=V(x,y,z), k=key(p); if(!vid.has(k)){ vid.set(k,P.length); P.push(p); } return vid.get(k); };
  const E=new Map();
  for(let i=0;i<S.length;i+=9){ const a=id(S[i],S[i+1],S[i+2]), b=id(S[i+3],S[i+4],S[i+5]), c=id(S[i+6],S[i+7],S[i+8]);
    for(const [p,q] of [[a,b],[b,c],[c,a]]){ if(p===q) continue; const k=p<q?p+'_'+q:q+'_'+p; const e=E.get(k); if(e) e.n++; else E.set(k,{p,q,n:1}); } }
  const adj=new Map(); for(const e of E.values()) if(e.n===1){ (adj.get(e.p)||adj.set(e.p,[]).get(e.p)).push(e.q); (adj.get(e.q)||adj.set(e.q,[]).get(e.q)).push(e.p); }
  const seen=new Set(), out=[];
  for(const s of adj.keys()){ if(seen.has(s)) continue; const L=[]; let cur=s, prev=-1;
    while(cur!=null && !seen.has(cur)){ seen.add(cur); L.push(P[cur]); const nx=adj.get(cur).find(x=>x!==prev&&!seen.has(x)); prev=cur; cur=nx; }
    if(L.length>5) out.push(L); }
  return out; }
/* prolongement d'un bord plan : la section passe du contour réel à une ellipse (a,b,φ) le long d'une courbe d'Hermite */
function loft({loop,C0,T0,P1,T1,k0=.8,k1=.8,NR=30,blend=1,sec,path,endN}){
  const [u0,v0]=frame(T0,UP);
  const pts=loop.map(p=>{ const o=p.clone().sub(C0); return {x:o.dot(u0),y:o.dot(v0),h:o.dot(T0),p}; });
  // sens de parcours : angles croissants
  let area=0; for(let j=0;j<pts.length;j++){ const a=pts[j],b=pts[(j+1)%pts.length]; area+=a.x*b.y-b.x*a.y; } if(area<0) pts.reverse();
  // contour lissé (moyenne glissante) : les petites irrégularités du bord s'effacent dans les premiers millimètres
  const K=Math.max(2,Math.round(pts.length/30)), M0=pts.length;
  const sm=pts.map((_,j)=>{ let x=0,y=0; for(let k=-K;k<=K;k++){ const q=pts[(j+k+M0)%M0]; x+=q.x; y+=q.y; } return {x:x/(2*K+1),y:y/(2*K+1)}; });
  let pos, tan;
  if(path){ pos=path.p; tan=path.d; }
  else { const L=P1.distanceTo(C0), m0=T0.clone().multiplyScalar(L*k0), m1=T1.clone().multiplyScalar(L*k1); pos=s=>hermite(C0,m0,P1,m1,s); tan=s=>hermiteD(C0,m0,P1,m1,s); }
  const R=[];
  for(let i=0;i<=NR;i++){ const s=i/NR, z=Math.min(1,s/blend), w=z*z*(3-2*z);
    const Cs=pos(s), Ts=tan(s).normalize();
    if(endN){ const e=Math.max(0,(s-.75)/.25), we=e*e*(3-2*e); Ts.lerp(endN,we).normalize(); }   // dernier anneau dans le plan imposé
    const [us,vs]=frame(Ts,UP);
    const {a,b,phi}=sec(s);
    const z2=Math.min(1,s/Math.min(.15,blend)), w2=z2*z2*(3-2*z2);
    if(i===0){ R.push(pts.map(q=>q.p.clone())); continue; }          // 1er anneau = points exacts du bord (soudure parfaite)
    R.push(pts.map((q,j)=>{ const qx=q.x+(sm[j].x-q.x)*w2, qy=q.y+(sm[j].y-q.y)*w2;
      const th=Math.atan2(qy,qx), c=Math.cos(th-phi), sn=Math.sin(th-phi); const r=a*b/Math.sqrt((b*c)**2+(a*sn)**2);
      const X=qx+(r*Math.cos(th)-qx)*w, Y=qy+(r*Math.sin(th)-qy)*w;
      return Cs.clone().addScaledVector(us,X).addScaledVector(vs,Y).addScaledVector(Ts,q.h*(1-w)); })); }
  const out=[], M=R[0].length;
  const c1=centroid(R[1]), n=R[1][0].clone().sub(R[0][0]).cross(R[0][1].clone().sub(R[0][0])); const flip=n.dot(R[0][0].clone().sub(c1))<0;
  for(let i=0;i<NR;i++) for(let j=0;j<M;j++){ const j1=(j+1)%M; const q=flip?[R[i][j],R[i][j1],R[i+1][j], R[i][j1],R[i+1][j1],R[i+1][j]]:[R[i][j],R[i+1][j],R[i][j1], R[i][j1],R[i+1][j],R[i+1][j1]]; for(const p of q) out.push(p.x,p.y,p.z); }
  return {tris:out,mid:s=>pos(s)}; }
const centroid=L=>L.reduce((a,p)=>a.add(p.clone()),V(0,0,0)).multiplyScalar(1/L.length);
function ellipseOf(L,C,T){ const [u,v]=frame(T,UP); let xx=0,yy=0,xy=0; for(const p of L){ const o=p.clone().sub(C); const a=o.dot(u), b=o.dot(v); xx+=a*a; yy+=b*b; xy+=a*b; }
  xx/=L.length; yy/=L.length; xy/=L.length; const tr=(xx+yy)/2, dt=Math.sqrt(Math.max(0,((xx-yy)/2)**2+xy*xy));
  return {a:Math.sqrt(2*(tr+dt)),b:Math.sqrt(2*Math.max(1e-4,tr-dt)),phi:.5*Math.atan2(2*xy,xx-yy)}; }

export function fixConduits({meshes,A}){
  const res={};
  /* ---------------- MAE ---------------- */
  try{
    const mo=meshes.mae_osseux, ma=meshes.mae_cartilagineux_a, mb=meshes.mae_cartilagineux_b;
    const c=A._tm_center.clone(), ax=A.isthme.clone().sub(c).normalize(), pore=A.pore_acoustique.clone();
    const Lc=pore.clone().sub(c).dot(ax);
    const tJ=Lc*2/3;                                   // jonction : 2/3 internes osseux, 1/3 externe fibrocartilagineux
    // l'ancien raccord osseux/cartilagineux (t ≈ 13,5) n'est pas soudé et la fin du canal OpenEar se referme en calotte :
    // on garde le canal osseux jusqu'à 1,4 mm avant ce raccord (petit pli du maillage au-delà), puis on prolonge le canal jusqu'au pore
    const tSeam=A.isthme.clone().sub(c).dot(ax), tCut=tSeam-1.4;
    const [keep]=clip(soup(mo),ax,ax.dot(c)+tCut);
    const Ls=loops(keep).map(L=>({L,t:centroid(L).sub(c).dot(ax)})).sort((x,y)=>y.t-x.t);
    const loop=Ls[0].L, C0=centroid(loop);
    const back=loops(clip(keep,ax,ax.dot(c)+tCut-3)[0]).map(L=>({L,t:centroid(L).sub(c).dot(ax)})).sort((x,y)=>y.t-x.t)[0];
    const T0=back?C0.clone().sub(centroid(back.L)).normalize():ax.clone();
    // trajet (EMC, fig. 12-13) : de dedans en dehors, la partie osseuse monte et part en arrière ; à la jonction, coude :
    // la partie fibrocartilagineuse est horizontale et se porte un peu en avant, puis le court segment d'entrée
    // revient en arrière jusqu'au pore. Tirer l'auricule en haut et en arrière aligne les deux segments.
    const J=C0.clone().addScaledVector(T0,tJ-tCut);
    const P=V(pore.x,J.y+.3,pore.z);                         // portion fibrocartilagineuse quasi horizontale
    const B1=J.clone().lerp(P,.68); B1.z-=1.6; B1.y=J.y+.15;  // 1er coude (le plus antérieur), ≈ 2,5 mm avant le pore
    const cr=new THREE.CatmullRomCurve3([C0,C0.clone().addScaledVector(T0,(tJ-tCut)*.5),J,B1,P],false,'centripetal');
    const lf=loft({loop,C0,T0,path:{p:s=>cr.getPoint(s),d:s=>cr.getTangent(s)},endN:V(1,0,0),NR:40,blend:1,sec:()=>({a:4.9,b:3.9,phi:0})});
    A.pore_acoustique=P.clone();
    const [lOs,lCa]=clip(lf.tris,ax,ax.dot(c)+tJ);
    const [ca1,ca2]=clip(lCa,ax,ax.dot(c)+tJ+3.5);
    setWorld(mo,[...keep,...lOs]); setWorld(ma,ca1); setWorld(mb,ca2);
    const jl=loops(lOs).map(L=>({L,t:centroid(L).sub(c).dot(ax)})).sort((x,y)=>Math.abs(x.t-tJ)-Math.abs(y.t-tJ))[0];
    A['@mae_jonction']=jl?centroid(jl.L):c.clone().addScaledVector(ax,tJ);
    A.mae_cartilagineux=lf.mid(.62);
    res.mae={tJ:+tJ.toFixed(1),tCut:+tCut.toFixed(1),L:+Lc.toFixed(1),loop:loop.length};
  }catch(e){ console.error('MAE',e); }

  /* ---------------- Trompe auditive ---------------- */
  try{
    const mo=meshes.trompe_osseuse, mc=meshes.trompe_cartilagineuse;
    const S=soup(mo); const pts=[]; for(let i=0;i<S.length;i+=3) pts.push(V(S[i],S[i+1],S[i+2]));
    const cen=centroid(pts);
    const Cv=[[0,0,0],[0,0,0],[0,0,0]]; for(const p of pts){ const d=[p.x-cen.x,p.y-cen.y,p.z-cen.z]; for(let a=0;a<3;a++)for(let b=0;b<3;b++) Cv[a][b]+=d[a]*d[b]; }
    let ax=V(1,1,1); for(let k=0;k<80;k++) ax=V(Cv[0][0]*ax.x+Cv[0][1]*ax.y+Cv[0][2]*ax.z,Cv[1][0]*ax.x+Cv[1][1]*ax.y+Cv[1][2]*ax.z,Cv[2][0]*ax.x+Cv[2][1]*ax.y+Cv[2][2]*ax.z).normalize();
    if(ax.y>0) ax.negate();                           // vers le pharynx : en bas et en avant
    const t=pts.map(p=>p.clone().sub(cen).dot(ax)); const tMax=Math.max(...t);
    const sl=(t0,w)=>centroid(pts.filter((p,i)=>Math.abs(t[i]-t0)<w));
    // la pointe segmentée se recourbe en dehors (artefact) : coupe 4,5 mm avant la pointe, dans l'axe du canal
    const tC=tMax-4.5;
    const d0=sl(tC,.6).sub(sl(tC-5,.8)).normalize();
    const Pc=sl(tC,.6);
    const [keep]=clip(S,d0,d0.dot(Pc));
    const Ls=loops(keep).map(L=>({L,t:centroid(L).sub(Pc).dot(d0),n:L.length})).filter(o=>Math.abs(o.t)<.3).sort((x,y)=>y.n-x.n);
    const loop=Ls[0].L, C0=centroid(loop);
    const e0=ellipseOf(loop,C0,d0);
    // ostium pharyngien : ≈ 24 mm plus loin (2/3 de la trompe), en avant, en dedans et en bas ; angle ouvert entre les deux segments
    const OST=V(22.5,-28.5,-38.5);                        // paroi latérale du rhinopharynx
    const dir=OST.clone().sub(C0).normalize();
    const T0=d0.clone();
    const lf=loft({loop,C0,T0,P1:OST,T1:dir,k0:.65,k1:.7,NR:44,blend:.14,sec:s=>{
      const g=s<.06?0:Math.pow((s-.06)/.94,1.7);
      return {a:e0.a+(4.6-e0.a)*g,b:e0.b+(2.5-e0.b)*g,phi:e0.phi*(1-Math.min(1,s*1.6))}; }});
    setWorld(mo,keep); setWorld(mc,lf.tris);
    A.trompe_cartilagineuse=lf.mid(.45); A.ostium_pharyngien=OST.clone();
    res.trompe={a0:+e0.a.toFixed(2),b0:+e0.b.toFixed(2),loop:loop.length,loops:Ls.length,OST:OST.toArray().map(x=>+x.toFixed(1)),d0:d0.toArray().map(x=>+x.toFixed(2)),len:+OST.distanceTo(C0).toFixed(1),bend:+THREE.MathUtils.radToDeg(d0.angleTo(dir)).toFixed(0)};
  }catch(e){ console.error('trompe',e); }
  return res;
}

/* Corde du tympan : le modèle OpenEar a été recalé sur les osselets, mais son origine restait ~2,5 mm en arrière
   de la 3e portion du facial. On ramène progressivement son extrémité inférieure dans le nerf, sans toucher
   à son trajet dans la caisse (déformation lissée sur ~7 mm). */
export function fixCorde({meshes}){
  const c=meshes.corde_tympan, n=meshes.nerf_facial_3_mastoidien; if(!c||!n) return;
  c.updateMatrixWorld(true); n.updateMatrixWorld(true);
  const P=c.geometry.attributes.position, M=c.matrixWorld, Mi=new THREE.Matrix4().copy(M).invert();
  const W=[]; for(let i=0;i<P.count;i++) W.push(new THREE.Vector3().fromBufferAttribute(P,i).applyMatrix4(M));
  const NP=n.geometry.attributes.position, NV=[]; for(let i=0;i<NP.count;i++) NV.push(new THREE.Vector3().fromBufferAttribute(NP,i).applyMatrix4(n.matrixWorld));
  // axe de la 3e portion : centroïdes par tranches de 1 mm en hauteur
  const ys=NV.map(p=>p.y), y0=Math.min(...ys), y1=Math.max(...ys); const cl=[];
  for(let y=y0;y<y1;y+=1){ const s=NV.filter(p=>p.y>=y&&p.y<y+1); if(s.length>3) cl.push(s.reduce((a,p)=>a.add(p),new THREE.Vector3()).multiplyScalar(1/s.length)); }
  const axisAt=y=>{ for(let i=0;i<cl.length-1;i++){ const a=cl[i],b=cl[i+1]; if(y>=a.y&&y<=b.y) return a.clone().lerp(b,(y-a.y)/((b.y-a.y)||1)); } return (y<cl[0].y?cl[0]:cl[cl.length-1]).clone(); };
  // origine de la corde : extrémité la plus éloignée de son extrémité antérieure (fissure de Glaser)
  const ant=W.reduce((b,p)=>p.z<b.z?p:b,W[0]); const tip=W.reduce((b,p)=>p.distanceToSquared(ant)>b.distanceToSquared(ant)?p:b,W[0]);
  const endV=W.filter(p=>p.distanceTo(tip)<1.2); const E=endV.reduce((a,p)=>a.add(p),new THREE.Vector3()).multiplyScalar(1/endV.length);
  const T=axisAt(E.y-.6), d=T.clone().sub(E), L=7;
  const out=new Float32Array(P.count*3), q=new THREE.Vector3();
  W.forEach((p,i)=>{ const s=p.distanceTo(E); const t=Math.min(1,Math.max(0,(s-1)/(L-1))); const w=1-t*t*(3-2*t);
    q.copy(p).addScaledVector(d,w).applyMatrix4(Mi); out[3*i]=q.x; out[3*i+1]=q.y; out[3*i+2]=q.z; });
  c.geometry.setAttribute('position',new THREE.Float32BufferAttribute(out,3)); c.geometry.computeVertexNormals(); c.geometry.computeBoundingBox(); c.geometry.computeBoundingSphere();
  return {moved:+d.length().toFixed(2)};
}
