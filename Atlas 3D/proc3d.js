/* Pièces 3D construites dans le navigateur (pas issues du scanner) :
   - maquette de l'os temporal en trois parties (fig. 1 à 4 de l'EMC « Anatomie de l'oreille moyenne ») ;
   - ligaments, tendons et articulations des osselets (fig. 17), calés sur les osselets du modèle ;
   - relief du rétrotympanum (fig. 13), maquette agrandie ;
   - nerf tympanique (de Jacobson) sur le promontoire.
   Repère du modèle : +X latéral (oreille droite), +Y haut, +Z postérieur, unités ≈ mm. */
import * as THREE from 'three';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sstep=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };

/* ---------- géométrie : tube à section elliptique variable ---------- */
function frames(pts,up){
  const n=pts.length,T=[],N=[],B=[]; let prev=null;
  for(let i=0;i<n;i++){ const a=pts[Math.max(0,i-1)], b=pts[Math.min(n-1,i+1)]; T.push(b.clone().sub(a).normalize()); }
  for(let i=0;i<n;i++){
    const u=up.clone(); let nn=u.sub(T[i].clone().multiplyScalar(up.dot(T[i])));
    if(nn.lengthSq()<1e-6) nn=prev?prev.clone():V(1,0,0).cross(T[i]);
    nn.normalize(); N.push(nn); B.push(T[i].clone().cross(nn).normalize()); prev=nn;
  }
  return {N,B};
}
/* r(t) → nombre, [rN,rB] ou {u,d,f,b} (rayons asymétriques : haut/bas selon N, +B/−B) ; p = exposant de superellipse */
export function sweep(ctrl,{seg=40,rad=20,r=1,up=V(0,1,0),caps=true,p=2}={}){
  const curve=ctrl.length>2?new THREE.CatmullRomCurve3(ctrl,false,'centripetal'):new THREE.LineCurve3(ctrl[0],ctrl[1]);
  const pts=curve.getSpacedPoints(seg); const {N,B}=frames(pts,up);
  const pos=[],idx=[];
  for(let i=0;i<=seg;i++){
    const t=i/seg; let rr=typeof r==='function'?r(t):r;
    if(typeof rr==='number') rr={u:rr,d:rr,f:rr,b:rr}; else if(Array.isArray(rr)) rr={u:rr[0],d:rr[0],f:rr[1],b:rr[1]};
    for(let j=0;j<rad;j++){
      const a=j/rad*Math.PI*2; let c=Math.cos(a), s=Math.sin(a);
      if(p!==2){ c=Math.sign(c)*Math.pow(Math.abs(c),2/p); s=Math.sign(s)*Math.pow(Math.abs(s),2/p); }
      const q=pts[i].clone().addScaledVector(N[i],c*(c>0?rr.u:rr.d)).addScaledVector(B[i],s*(s>0?rr.f:rr.b));
      pos.push(q.x,q.y,q.z);
    }
  }
  for(let i=0;i<seg;i++) for(let j=0;j<rad;j++){ const a=i*rad+j,b=i*rad+(j+1)%rad; idx.push(a,a+rad,b, b,a+rad,b+rad); }
  if(caps) for(const i of [0,seg]){ const ci=pos.length/3, q=pts[i]; pos.push(q.x,q.y,q.z); for(let j=0;j<rad;j++) idx.push(ci,i*rad+j,i*rad+(j+1)%rad); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* éventail (ligament étalé) : sommet → arc de points */
function fan(apex,arc,{thick=.12}={}){
  const pos=[],idx=[]; const n=arc.length;
  const nrm=arc[n-1].clone().sub(arc[0]).cross(arc[Math.floor(n/2)].clone().sub(apex)).normalize().multiplyScalar(thick/2);
  for(const side of [1,-1]){ const o=pos.length/3; pos.push(apex.x+nrm.x*side,apex.y+nrm.y*side,apex.z+nrm.z*side);
    arc.forEach(q=>pos.push(q.x+nrm.x*side,q.y+nrm.y*side,q.z+nrm.z*side));
    for(let i=0;i<n-1;i++) idx.push(o,o+1+i,o+2+i); }
  const k=n+1; for(let i=0;i<n-1;i++){ idx.push(1+i,2+i,k+1+i, 2+i,k+2+i,k+1+i); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* Manchon capsulaire moulé sur deux os en contact : il s'insère au pourtour des surfaces articulaires
   et recouvre l'interligne (« ligament capsulaire inséré à leur pourtour », EMC).
   X, Y : sommets (monde) des deux os ; delta : distance définissant les surfaces en contact ;
   ext : débord de l'insertion sur chaque os ; axis : axe imposé (sinon normale du plan articulaire). */
function capsule(X,Y,{delta=.5,ext=.45,th=.16,axis=null,NT=56,NU=12}={}){
  const cell=delta, key=(x,y,z)=>x+','+y+','+z;
  const hash=(arr)=>{ const h=new Map(); arr.forEach(p=>{ const k=key(Math.floor(p.x/cell),Math.floor(p.y/cell),Math.floor(p.z/cell)); (h.get(k)||h.set(k,[]).get(k)).push(p); }); return h; };
  const near=(h,p)=>{ const cx=Math.floor(p.x/cell),cy=Math.floor(p.y/cell),cz=Math.floor(p.z/cell);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){ const L=h.get(key(cx+a,cy+b,cz+c)); if(L) for(const q of L) if(q.distanceToSquared(p)<delta*delta) return true; } return false; };
  const hX=hash(X), hY=hash(Y);
  const pX=X.filter(p=>near(hY,p)), pY=Y.filter(p=>near(hX,p)), P=pX.concat(pY);
  const C=P.reduce((a,p)=>a.add(p),V(0,0,0)).multiplyScalar(1/P.length);
  let n;
  if(axis) n=axis.clone().normalize();
  else { // normale du plan articulaire : plus petite variance (itération inverse sur la covariance)
    const M=[[0,0,0],[0,0,0],[0,0,0]]; for(const p of P){ const d=[p.x-C.x,p.y-C.y,p.z-C.z]; for(let i=0;i<3;i++)for(let j=0;j<3;j++) M[i][j]+=d[i]*d[j]; }
    const m=new THREE.Matrix3().set(...M[0],...M[1],...M[2]).invert(); n=V(1,1,1);
    for(let k=0;k<60;k++) n.applyMatrix3(m).normalize();
    const ox=X.reduce((a,p)=>a.add(p),V(0,0,0)).multiplyScalar(1/X.length);
    if(n.dot(C.clone().sub(ox))<0) n.negate(); }
  const u=Math.abs(n.y)<.9?V(0,1,0).cross(n).normalize():V(1,0,0).cross(n).normalize(), v=n.clone().cross(u);
  const loc=p=>{ const d=p.clone().sub(C); const x=d.dot(u),y=d.dot(v); return {s:d.dot(n),r:Math.hypot(x,y),a:Math.atan2(y,x)}; };
  const bin=a=>((Math.floor((a+Math.PI)/(2*Math.PI)*NT))%NT+NT)%NT;
  // pourtour des surfaces articulaires : rayon et hauteur par secteur angulaire
  const rim=new Float32Array(NT), a0=new Float32Array(NT).fill(1e9), a1=new Float32Array(NT).fill(-1e9);
  const LP=P.map(loc); LP.forEach(q=>{ const k=bin(q.a); if(q.r>rim[k]) rim[k]=q.r; });
  LP.forEach(q=>{ const k=bin(q.a); if(q.r>.8*rim[k]){ a0[k]=Math.min(a0[k],q.s); a1[k]=Math.max(a1[k],q.s); } });
  const fill=(arr,bad)=>{ for(let k=0;k<NT;k++) if(bad(arr[k])){ let i=1; while(i<NT&&bad(arr[(k+i)%NT])&&bad(arr[(k-i+NT)%NT])) i++;
      const a=arr[(k+i)%NT], b=arr[(k-i+NT)%NT]; arr[k]=bad(a)?b:bad(b)?a:(a+b)/2; } };
  fill(rim,x=>x<=0); fill(a0,x=>x>1e8); fill(a1,x=>x<-1e8);
  const smooth=(arr,w=2,it=2)=>{ for(let t=0;t<it;t++){ const c=arr.slice(); for(let k=0;k<NT;k++){ let s=0; for(let i=-w;i<=w;i++) s+=c[(k+i+NT)%NT]; arr[k]=s/(2*w+1); } } };
  smooth(rim); smooth(a0); smooth(a1);
  // section des deux os de part et d'autre de l'interligne, limitée au pourtour articulaire
  const LA=X.concat(Y).map(loc);
  const R=[]; for(let k=0;k<NT;k++){ const row=[]; for(let j=0;j<NU;j++){ const s=a0[k]-ext+(a1[k]-a0[k]+2*ext)*j/(NU-1); let best=0;
      for(const q of LA){ if(Math.abs(q.s-s)>.22||q.r>rim[k]+.5) continue; let da=Math.abs(q.a-(k+.5)/NT*2*Math.PI+Math.PI); if(da>Math.PI) da=2*Math.PI-da; if(da>2.2*Math.PI/NT) continue; if(q.r>best) best=q.r; }
      row.push(best>0?best:rim[k]); } R.push(row); }
  for(let t=0;t<3;t++){ const c=R.map(r=>r.slice()); for(let k=0;k<NT;k++) for(let j=0;j<NU;j++){ let s=0,w=0;
      for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++){ const jj=j+b; if(jj<0||jj>=NU) continue; s+=c[(k+a+NT)%NT][jj]; w++; } R[k][j]=Math.max(c[k][j],s/w); } }
  // coque fermée : face externe (bombée sur l'interligne) + face interne, bords effilés sur l'os
  const pos=[],idx=[]; const pt=(k,j,off)=>{ const a=(k+.5)/NT*2*Math.PI-Math.PI, s=a0[k]-ext+(a1[k]-a0[k]+2*ext)*j/(NU-1);
    const tj=j/(NU-1), bulge=Math.sin(Math.PI*tj); const r=R[k][j]+off*(.35+.65*bulge);
    return C.clone().addScaledVector(n,s).addScaledVector(u,Math.cos(a)*r).addScaledVector(v,Math.sin(a)*r); };
  for(const off of [th,-.04]) for(let k=0;k<NT;k++) for(let j=0;j<NU;j++){ const q=pt(k,j,off); pos.push(q.x,q.y,q.z); }
  const id=(l,k,j)=>l*NT*NU+((k+NT)%NT)*NU+j;
  for(let k=0;k<NT;k++) for(let j=0;j<NU-1;j++){
    idx.push(id(0,k,j),id(0,k+1,j),id(0,k,j+1), id(0,k+1,j),id(0,k+1,j+1),id(0,k,j+1));
    idx.push(id(1,k,j),id(1,k,j+1),id(1,k+1,j), id(1,k+1,j),id(1,k,j+1),id(1,k+1,j+1)); }
  for(let k=0;k<NT;k++) for(const j of [0,NU-1]){ const f=j===0;
    if(f) idx.push(id(0,k,j),id(1,k,j),id(0,k+1,j), id(0,k+1,j),id(1,k,j),id(1,k+1,j));
    else  idx.push(id(0,k,j),id(0,k+1,j),id(1,k,j), id(0,k+1,j),id(1,k+1,j),id(1,k,j)); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx);
  // orientation : normales vers l'extérieur
  g.computeVertexNormals(); const q0=pt(0,NU>>1,th), nn=new THREE.Vector3().fromBufferAttribute(g.attributes.normal,NU>>1);
  if(nn.dot(q0.clone().sub(C).addScaledVector(n,-q0.clone().sub(C).dot(n)))<0){ const ix=g.index.array; for(let i=0;i<ix.length;i+=3){ const t=ix[i+1]; ix[i+1]=ix[i+2]; ix[i+2]=t; } g.computeVertexNormals(); }
  // point de légende : sommet de la face externe le plus haut au milieu de l'interligne
  let top=null; for(let k=0;k<NT;k++){ const q=pt(k,NU>>1,th); if(!top||q.y>top.y) top=q; }
  return {geo:g,C,n,top,rim,pt:(k,j)=>pt(k,j,th),NT,NU};
}
function ellipsoid(c,rx,ry,rz,rot){ const g=new THREE.SphereGeometry(1,28,18); g.scale(rx,ry,rz); if(rot) g.applyMatrix4(rot); g.translate(c.x,c.y,c.z); return g; }

/* ========================================================================= */
export function buildProc({A,worldVerts}){
  const items={}, anchors={}, extra={};
  const add=(id,n,c,geo,extra={})=>{ items[id]={n,c,geo,...extra}; };

  /* ---------------- 1. Os temporal ---------------- */
  {
    const mv=worldVerts('mae_osseux'); const xmax=Math.max(...mv.map(p=>p.x));
    const lat=mv.filter(p=>p.x>xmax-1.6); const P0=lat.reduce((a,p)=>a.add(p),V(0,0,0)).multiplyScalar(1/lat.length);
    const rM=lat.reduce((a,p)=>a+Math.hypot(p.y-P0.y,p.z-P0.z),0)/lat.length;
    const TM=V(...A._tm_center.toArray());
    const ax=P0.clone().sub(TM).normalize();
    anchors['@t_porus']=P0.clone().add(V(.5,-rM*.2,0));
    // surface latérale du crâne (légèrement bombée)
    const SX=(a,b)=>P0.x+.6-.0042*Math.max(0,b)**2-.0032*a*a-.0018*Math.max(0,-b)**2;
    // --- partie squameuse : lame verticale autour du pore
    const rp=rM+1.1, sh=new THREE.Shape();
    sh.moveTo(-31,6);
    sh.splineThru([V(-33,13),V(-30,24),V(-22,34.5),V(-10,41.5),V(3,42.5),V(14,36.5),V(21.5,26),V(25,15),V(24.5,8)].map(q=>new THREE.Vector2(q.x,q.y)));
    sh.splineThru([V(19,4.2),V(12,2.2),V(rp*Math.cos(-.3)+.6,rp*Math.sin(-.3))].map(q=>new THREE.Vector2(q.x,q.y)));
    for(let k=0;k<=14;k++){ const th=THREE.MathUtils.degToRad(-17+k*(117/14)); sh.lineTo(Math.cos(th)*rp,Math.sin(th)*rp); }
    [[-9,rp+.7],[-15,5.6],[-23,5.4]].forEach(q=>sh.lineTo(...q)); sh.closePath();
    let sq=new THREE.ExtrudeGeometry(sh,{depth:2.2,bevelEnabled:true,bevelThickness:.7,bevelSize:.7,bevelSegments:2,curveSegments:20,steps:1});
    sq.deleteAttribute('uv'); sq.deleteAttribute('normal'); sq=new TessellateModifier(1.6,9).modify(sq);
    { const p=sq.attributes.position; for(let i=0;i<p.count;i++){ const a=p.getX(i),b=p.getY(i),c=p.getZ(i); p.setXYZ(i,SX(a,b)-c,P0.y+b,P0.z+a); } }
    sq=mergeVertices(sq,1e-3); sq.computeVertexNormals();
    // ligne temporale (crête sur l'écaille) et épine supraméatique
    const onS=(a,b,h=.5)=>V(SX(a,b)+h,P0.y+b,P0.z+a);
    const linea=sweep([onS(-12,7.2),onS(-2,7.6),onS(8,8.5),onS(16,11.5),onS(22,17)],{r:t=>.55*(1-.5*t)+.15,seg:30,rad:10});
    const spina=sweep([onS(rp*.35,rp*.9+.2,-.2),onS(rp*.45,rp*.75,1.3)],{r:t=>.75*(1-t)+.08,seg:4,rad:10});
    const cribs=[]; for(const [a,b] of [[6.5,4],[8,5.5],[7.5,2.5],[9.2,3.8],[9.6,6.4],[8.4,7.6],[10.5,5]]) cribs.push(ellipsoid(onS(a,b,.15),.34,.34,.34));
    anchors['@t_spina']=onS(rp*.45,rp*.75,1.3); anchors['@t_crib']=onS(8.5,5,.3);
    anchors['@t_linea']=onS(10,9.3,.6); anchors['@t_squama']=onS(-6,26,.3);
    anchors['@t_fpsq']=onS(19.5,4.6,.3);
    // processus zygomatique + fosse mandibulaire + tubercule articulaire
    const zy=sweep([onS(-9,6.8,-1),onS(-17,6.6,.6),onS(-27,5.6,1.8),onS(-36,4.6,2.6),onS(-44,4.2,3.2)],{r:t=>[2.9-1.1*t,1.6-.4*t],seg:40,rad:18});
    anchors['@t_zygo']=onS(-36,4.6,4);
    const fx=P0.x-5, fz=P0.z-12.5, ty0=P0.y+5.2;
    const fh=(x,z)=>ty0+3.4*Math.exp(-((x-fx)**2/22+(z-fz)**2/24))-2.6*Math.exp(-((x-fx+.5)**2/26+(z-fz+8.5)**2/7));
    const fmP=[],fmI=[]; const NX=26,NZ=34, x0=P0.x-15,x1=P0.x+1.2,z0=P0.z-27,z1=P0.z-5.5;
    for(const lay of [0,1]) for(let i=0;i<=NX;i++) for(let j=0;j<=NZ;j++){ const x=x0+(x1-x0)*i/NX, z=z0+(z1-z0)*j/NZ; fmP.push(x,fh(x,z)+lay*1.8,z); }
    const fI=(l,i,j)=>l*(NX+1)*(NZ+1)+i*(NZ+1)+j;
    for(const l of [0,1]) for(let i=0;i<NX;i++) for(let j=0;j<NZ;j++) fmI.push(fI(l,i,j),fI(l,i+1,j),fI(l,i,j+1), fI(l,i,j+1),fI(l,i+1,j),fI(l,i+1,j+1));
    for(let i=0;i<NX;i++) for(const j of [0,NZ]) fmI.push(fI(0,i,j),fI(0,i+1,j),fI(1,i,j), fI(1,i,j),fI(0,i+1,j),fI(1,i+1,j));
    for(let j=0;j<NZ;j++) for(const i of [0,NX]) fmI.push(fI(0,i,j),fI(0,i,j+1),fI(1,i,j), fI(1,i,j),fI(0,i,j+1),fI(1,i,j+1));
    const fm=new THREE.BufferGeometry(); fm.setAttribute('position',new THREE.Float32BufferAttribute(fmP,3)); fm.setIndex(fmI); fm.computeVertexNormals();
    anchors['@t_fosse']=V(P0.x-3,P0.y+6,P0.z-12.5);
    add('t_squama','Os temporal : partie squameuse (écaille)','#e9d8ae',THREE_merge([sq,linea,spina,zy,fm]),{g:'tb'});
    add('t_crib','Zone criblée rétroméatique','#8b7a5c',THREE_merge(cribs),{g:'tb'});

    // --- partie tympanique : gouttière ouverte en haut (parois antérieure, inférieure, postéro-inférieure du MAE)
    const e1=V(0,0,1).sub(ax.clone().multiplyScalar(ax.z)).normalize(); const e2=ax.clone().cross(e1).normalize(); // e1 ≈ postérieur, e2 ≈ haut
    if(e2.y<0) e2.negate();
    const tyPos=[],tyIdx=[]; const NS=26, NA=40, th0=THREE.MathUtils.degToRad(102), th1=THREE.MathUtils.degToRad(300);
    const ring=(t,th,outer)=>{ const base=TM.clone().lerp(P0,t).addScaledVector(ax,t>.98?.6:0);
      const lip=sstep(.82,1,t)*1.1, flange=Math.max(0,Math.cos(th-THREE.MathUtils.degToRad(205)))**2*(2.6*sstep(.15,.75,t));
      const r=rM+.35+(outer?1.5+lip+flange:0);
      return base.addScaledVector(e1,Math.cos(th)*r).addScaledVector(e2,Math.sin(th)*r); };
    for(let s=0;s<=NS;s++) for(let k=0;k<=NA;k++) for(const o of [0,1]){ const q=ring(.08+.92*s/NS,th0+(th1-th0)*k/NA,o); tyPos.push(q.x,q.y,q.z); }
    const I=(s,k,o)=>(s*(NA+1)+k)*2+o;
    for(let s=0;s<NS;s++) for(let k=0;k<NA;k++) for(const o of [0,1]) tyIdx.push(I(s,k,o),I(s+1,k,o),I(s,k+1,o), I(s,k+1,o),I(s+1,k,o),I(s+1,k+1,o));
    for(let s=0;s<NS;s++) for(const k of [0,NA]) tyIdx.push(I(s,k,0),I(s+1,k,0),I(s,k,1), I(s,k,1),I(s+1,k,0),I(s+1,k,1));
    for(const s of [0,NS]) for(let k=0;k<NA;k++) tyIdx.push(I(s,k,0),I(s,k+1,0),I(s,k,1), I(s,k,1),I(s,k+1,0),I(s,k+1,1));
    const ty=new THREE.BufferGeometry(); ty.setAttribute('position',new THREE.Float32BufferAttribute(tyPos,3)); ty.setIndex(tyIdx); ty.computeVertexNormals();
    // crête vaginale (lame sous le MAE qui engaine la base du styloïde)
    const vagC=TM.clone().lerp(P0,.62).addScaledVector(e2,-(rM+2.6)).addScaledVector(e1,.8);
    const vag=sweep([vagC.clone().addScaledVector(e1,-3.2),vagC.clone().add(V(0,-1.6,0)),vagC.clone().addScaledVector(e1,3.4).add(V(0,-.6,0))],{r:t=>[1.9-.6*Math.abs(t-.5),.7],seg:16,rad:14,up:V(0,1,0)});
    add('t_tympanique','Os temporal : partie tympanique (os tympanal)','#ee9d8f',THREE_merge([ty,vag]),{g:'tb'});
    anchors['@t_tymp']=ring(.75,THREE.MathUtils.degToRad(215),1); anchors['@t_vag']=vagC.clone().add(V(.6,-2.2,0));
    // processus styloïde
    const stB=vagC.clone().add(V(-1.2,-1.2,0)), stT=stB.clone().add(V(-9,-23,-8));
    add('t_styloide','Processus styloïde','#d9cfb6',sweep([stB,stB.clone().lerp(stT,.5).add(V(.6,0,.4)),stT],{r:t=>1.25*(1-t)+.25,seg:30,rad:12}),{g:'tb'});
    anchors['@t_stylo']=stB.clone().lerp(stT,.55);

    // --- partie pétreuse : pyramide quadrangulaire (base postérolatérale = région mastoïdienne, apex antéromédial)
    const Bc=V(P0.x-9,P0.y+.5,P0.z+11), Ap=V(P0.x-48,P0.y-5,P0.z-28);
    const axP=Ap.clone().sub(Bc).normalize();
    const pPath=[Bc.clone().addScaledVector(axP,-5),Bc,Bc.clone().lerp(Ap,.33).add(V(0,1.5,0)),Bc.clone().lerp(Ap,.7),Ap];
    const prof=t=>{ const e=Math.sqrt(sstep(0,.09,t)); const k=1-t;
      return {u:(4+12.5*k)*e, d:(3+7.5*k)*e, f:(3+7.5*k)*e, b:(3.5+9.5*k)*e}; };
    const pyr=sweep(pPath,{r:prof,seg:60,rad:36,p:1.35});
    // processus mastoïde
    const mT=V(P0.x-2.5,P0.y-21,P0.z+10.5);
    const mas=sweep([V(P0.x-6.5,P0.y+9,P0.z+15),V(P0.x-5.5,P0.y-2,P0.z+14),V(P0.x-4.2,P0.y-12,P0.z+12.5),mT],
      {r:t=>{ const e=Math.sqrt(sstep(0,.14,t)); const k=t<.35?1:1-(t-.35)/.65*.78; return [7.2*k*e+.3,11*k*e+.3]; },seg:40,rad:28,up:V(1,0,0)});
    add('t_petreuse','Os temporal : partie pétreuse (rocher)','#b94c43',THREE_merge([pyr,mas]),{g:'tb'});
    anchors['@t_mastoide']=mT.clone().add(V(3,4,0)); anchors['@t_apex']=Ap.clone().addScaledVector(axP,-2).add(V(0,3.5,0));
    anchors['@t_petr']=Bc.clone().lerp(Ap,.42).add(V(0,13,0));
    anchors['@t_bord_sup']=Bc.clone().lerp(Ap,.55).add(V(0,9.5,0));
    // fissure pétrotympanosquameuse (Glaser) : en arrière de la fosse mandibulaire
    const gl=sweep([V(P0.x-1.6,P0.y-1.4,P0.z-7.6),V(P0.x-7,P0.y-1.6,P0.z-9.6),V(P0.x-12.5,P0.y-2.4,P0.z-11.8)],{r:.32,seg:20,rad:8});
    add('t_glaser','Fissure pétrotympanosquameuse (de Glaser)','#3a2a20',gl,{g:'tb'});
    anchors['@t_glaser']=V(P0.x-4,P0.y-1.6,P0.z-8.6);
    // tegmen (toit de la caisse et de l'antre)
    anchors['@t_tegmen']=V(A.epitympan.x,A.epitympan.y+5.5,A.epitympan.z);
    anchors['@t_caisse']=A.mesotympan.clone(); anchors['@t_P0']=P0.clone();
  }

  /* ---------------- 2. Ligaments, tendons, articulations (fig. 17) ---------------- */
  {
    const mv=worldVerts('marteau'), iv=worldVerts('enclume'), sv=worldVerts('etrier');
    const arg=(arr,f)=>arr.reduce((b,p)=>f(p)>f(b)?p:b,arr[0]);
    const near=(arr,q)=>arr.reduce((b,p)=>p.distanceToSquared(q)<b.distanceToSquared(q)?p:b,arr[0]);
    const epi=worldVerts('epitympan'); const roofY=Math.max(...epi.map(p=>p.y))+.2;
    const topM=arg(mv,p=>p.y), topI=arg(iv,p=>p.y);
    const lig=(a,b,r)=>sweep([a,b],{r,seg:8,rad:12});
    // ligament supérieur du malleus / de l'incus → paroi supérieure (crête pétrosquameuse)
    add('lig_sup_malleus','Ligament supérieur du malleus','#2f86d9',lig(topM.clone().add(V(0,-.4,0)),V(topM.x-.3,roofY,topM.z+.2),.34),{g:'lig'});
    add('lig_sup_incus','Ligament supérieur de l\'incus (inconstant)','#7f63d8',lig(topI.clone().add(V(0,-.3,0)),V(topI.x-.2,roofY,topI.z+.7),.2),{g:'lig'});
    anchors['@lig_sup_m']=V(topM.x-.3,(topM.y+roofY)/2+.3,topM.z+.2); anchors['@lig_sup_i']=V(topI.x-.2,(topI.y+roofY)/2+.3,topI.z+.6);
    // col du malleus
    const neckC=A.tete_marteau.clone().lerp(A.processus_lateral,.55);
    const neckLat=near(mv,neckC.clone().add(V(2,0,0))), neckMed=near(mv,neckC.clone().add(V(-2,0,0)));
    // ligament latéral du malleus : éventail col → incisure tympanique (latéral)
    const arcL=[]; for(let k=0;k<=8;k++){ const s=-1+2*k/8; arcL.push(neckLat.clone().add(V(2.1,.9+.35*(1-s*s),s*1.5))); }
    add('lig_lat_malleus','Ligament latéral du malleus','#4fb6e6',fan(neckLat,arcL,{thick:.16}),{g:'lig'});
    anchors['@lig_lat_m']=neckLat.clone().add(V(1.6,1.1,0));
    // processus antérieur → fissure pétrotympanosquameuse
    // partie antérieure et moyenne du col : bande étroite entre la tête et le processus latéral
    const neckY=A.processus_lateral.y+.42*(A.tete_marteau.y-A.processus_lateral.y);
    const band=mv.filter(p=>Math.abs(p.y-neckY)<.45); const pAnt=arg(band,p=>-p.z);
    const antEnd=pAnt.clone().add(V(.7,.2,-4.6));
    // processus antérieur : épine osseuse grêle née de la partie antérieure et moyenne du col,
    // prolongée par le ligament antérieur vers la fissure pétrotympanosquameuse (EMC, fig. 14 et 17)
    const paDir=antEnd.clone().sub(pAnt).normalize(), paTip=pAnt.clone().addScaledVector(paDir,1.5);
    extra.marteau=sweep([pAnt.clone().addScaledVector(paDir,-.4),pAnt.clone().addScaledVector(paDir,.5),paTip],{r:t=>.24-.15*t,seg:14,rad:12});
    anchors.processus_anterieur=pAnt.clone().addScaledVector(paDir,.9);
    add('lig_ant_malleus','Ligament antérieur du malleus','#1f5fb0',lig(paTip.clone().addScaledVector(paDir,-.25),antEnd,.3),{g:'lig'});
    anchors['@lig_ant_m']=paTip.clone().lerp(antEnd,.6);
    // ligament postérieur de l'incus : branche courte → fossa incudis
    const tipI=arg(iv,p=>p.z);
    const arcP=[]; for(let k=0;k<=8;k++){ const s=-1+2*k/8; arcP.push(tipI.clone().add(V(s*.9,.15+.5*(1-s*s)-.2,1.5))); }
    add('lig_post_incus','Ligament postérieur de l\'incus','#a98ae8',fan(tipI.clone().add(V(0,0,-.3)),arcP,{thick:.18}),{g:'lig'});
    anchors['@lig_post_i']=tipI.clone().add(V(0,.4,1.3));
    // tendon du muscle tenseur du tympan : processus cochléariforme → bord médial du col
    // le tendon quitte le canal au processus cochléariforme et se coude à angle droit : trajet transversal (en dehors),
    // quasi horizontal, jusqu'au bord médial du col (EMC, fig. 17). Il suit la portion terminale du muscle du scanner.
    const coch=A['@cochleariforme'];
    const tv=worldVerts('muscle_tenseur_tympan'); const xMax=Math.max(...tv.map(p=>p.x));
    const latEnd=tv.filter(p=>p.x>xMax-.6).reduce((a,p)=>a.add(p),V(0,0,0)); latEnd.multiplyScalar(1/tv.filter(p=>p.x>xMax-.6).length);
    const tenEnd=near(mv,latEnd);
    const tenMid=coch.clone().lerp(tenEnd,.5); tenMid.y=(coch.y+tenEnd.y)/2;
    add('tendon_tenseur','Tendon du muscle tenseur du tympan','#ff5c7a',sweep([coch.clone().addScaledVector(tenEnd.clone().sub(coch).normalize(),-.3),tenMid,tenEnd],{r:.3,seg:16,rad:12}),{g:'lig'});
    anchors['@ten_tens']=tenMid.clone().add(V(0,.35,0));
    // tendon du muscle stapédien : éminence pyramidale → col de l'étrier
    const pyr=A['@pyramidale']; const neckS=near(sv,A.tete_etrier.clone().lerp(A.platine_etrier,.12).add(V(0,0,.8)));
    const stStart=pyr.distanceTo(neckS)<1?pyr.clone().add(V(-.3,-.4,1.4)):pyr.clone();
    add('tendon_stapedien','Tendon du muscle du stapes','#ff8fb0',sweep([stStart,neckS],{r:.2,seg:10,rad:12}),{g:'lig'});
    anchors['@ten_stap']=stStart.clone().lerp(neckS,.45);
    anchors['@eminence_pyr']=stStart.clone();
    // articulation incudomalléaire : versant postérieur de la tête du malleus / face antérieure du corps de l'incus ;
    // capsule insérée au pourtour des surfaces articulaires (manchon moulé sur les deux os)
    const capIM=capsule(mv,iv,{delta:.3,ext:.3,th:.15});
    add('art_incudomalleaire','Articulation incudomalléaire (capsule)','#29c7b0',capIM.geo,{g:'lig'});
    anchors['@art_im']=capIM.top;
    // articulation incudostapédienne : processus lenticulaire dans la cavité glénoïde de la tête du stapes ; manchon fibreux
    const iL=iv.filter(p=>p.distanceTo(A.processus_lenticulaire)<2.2), sH=sv.filter(p=>p.distanceTo(A.tete_etrier)<2.2);
    const capIS=capsule(iL,sH,{delta:.45,ext:.4,th:.12});
    add('art_incudostapedienne','Articulation incudostapédienne','#29c7b0',capIS.geo,{g:'lig'});
    anchors['@art_is']=capIS.top;
    // ligament annulaire (syndesmose tympanostapédienne) : bande plate qui comble l'espace entre le pourtour de la platine
    // et le cadre de la fenêtre vestibulaire, plus large (plus lâche) en avant
    const sAx=A.platine_etrier.clone().sub(A.tete_etrier).normalize();
    const plate=sv.filter(p=>Math.abs(p.clone().sub(A.platine_etrier).dot(sAx))<.55);
    const pc=plate.reduce((a,p)=>a.add(p),V(0,0,0)).multiplyScalar(1/Math.max(1,plate.length));
    const pu=V(0,0,1).sub(sAx.clone().multiplyScalar(sAx.z)).normalize(), pv=sAx.clone().cross(pu);
    const NA=72, rP=new Float32Array(NA), hP0=new Float32Array(NA).fill(1e9), hP1=new Float32Array(NA).fill(-1e9);
    for(const p of plate){ const d=p.clone().sub(pc); const x=d.dot(pu),y=d.dot(pv); const k=((Math.floor((Math.atan2(y,x)+Math.PI)/(2*Math.PI)*NA))%NA+NA)%NA;
      const r=Math.hypot(x,y); if(r>rP[k]) rP[k]=r; }
    for(const p of plate){ const d=p.clone().sub(pc); const x=d.dot(pu),y=d.dot(pv),h=d.dot(sAx); const k=((Math.floor((Math.atan2(y,x)+Math.PI)/(2*Math.PI)*NA))%NA+NA)%NA;
      if(Math.hypot(x,y)>rP[k]-.35){ hP0[k]=Math.min(hP0[k],h); hP1[k]=Math.max(hP1[k],h); } }
    for(const arr of [rP,hP0,hP1]){ for(let k=0;k<NA;k++) if(!isFinite(arr[k])||Math.abs(arr[k])>1e8||(arr===rP&&!arr[k])){ let i=1; while(i<NA&&(Math.abs(arr[(k+i)%NA])>1e8||(arr===rP&&!arr[(k+i)%NA]))) i++; arr[k]=arr[(k+i)%NA]; }
      for(let t=0;t<3;t++){ const c=arr.slice(); for(let k=0;k<NA;k++) arr[k]=(c[(k+NA-2)%NA]+c[(k+NA-1)%NA]+c[k]+c[(k+1)%NA]+c[(k+2)%NA])/5; } }
    const apos=[],aidx=[];
    for(let k=0;k<NA;k++){ const a=(k+.5)/NA*2*Math.PI-Math.PI, dir=pu.clone().multiplyScalar(Math.cos(a)).addScaledVector(pv,Math.sin(a));
      const ant=Math.max(0,-dir.z), w=.22+.22*ant, h0=Math.min(hP0[k],-.12), h1=Math.max(hP1[k],.12), r0=rP[k]-.02;
      for(const [r,h] of [[r0,h0],[r0+w,h0+.05],[r0+w,h1-.05],[r0,h1]]){ const q=pc.clone().addScaledVector(dir,r).addScaledVector(sAx,h); apos.push(q.x,q.y,q.z); } }
    for(let k=0;k<NA;k++){ const a=k*4,b=((k+1)%NA)*4; for(let e=0;e<4;e++){ const e2=(e+1)%4; aidx.push(a+e,b+e,a+e2, b+e,b+e2,a+e2); } }
    const ag=new THREE.BufferGeometry(); ag.setAttribute('position',new THREE.Float32BufferAttribute(apos,3)); ag.setIndex(aidx);
    { const g2=ag.toNonIndexed(); g2.computeVertexNormals(); const nn=new THREE.Vector3().fromBufferAttribute(g2.attributes.normal,0), q=new THREE.Vector3().fromBufferAttribute(g2.attributes.position,0);
      // la face 0 est la face « plateau » côté h0 : sa normale doit s'écarter du centre de la bande
      const mid=pc.clone().addScaledVector(q.clone().sub(pc).sub(sAx.clone().multiplyScalar(q.clone().sub(pc).dot(sAx))).normalize(),rP[0]+.15);
      if(nn.dot(q.clone().sub(mid))<0){ for(let i=0;i<aidx.length;i+=3){ const t=aidx[i+1]; aidx[i+1]=aidx[i+2]; aidx[i+2]=t; } ag.setIndex(aidx); } }
    ag.computeVertexNormals();
    add('lig_annulaire','Ligament annulaire du stapes','#18a98f',ag,{g:'lig'});
    let kA=0; for(let k=0;k<NA;k++){ const a=(k+.5)/NA*2*Math.PI-Math.PI; if(-(pu.z*Math.cos(a)+pv.z*Math.sin(a))>-(pu.z*Math.cos((kA+.5)/NA*2*Math.PI-Math.PI)+pv.z*Math.sin((kA+.5)/NA*2*Math.PI-Math.PI))) kA=k; }
    { const a=(kA+.5)/NA*2*Math.PI-Math.PI; anchors['@lig_ann']=pc.clone().addScaledVector(pu,Math.cos(a)*(rP[kA]+.35)).addScaledVector(pv,Math.sin(a)*(rP[kA]+.35)); }
    // paroi supérieure (repère d'insertion des ligaments supérieurs)
    const tg=new THREE.BoxGeometry(7.5,.35,9); tg.translate(topM.x-.6,roofY+.18,(topM.z+topI.z)/2-.6);
    add('tegmen_plaque','Paroi supérieure de la caisse (tegmen)','#c9c1b2',tg,{g:'lig'});
    anchors['@tegmen_pl']=V(topM.x+2.2,roofY+.3,topM.z-3.5);
  }

  /* ---------------- 3. Nerf tympanique (Jacobson) ---------------- */
  {
    const lab=worldVerts('labyrinthe'); const near=q=>lab.reduce((b,p)=>p.distanceToSquared(q)<b.distanceToSquared(q)?p:b,lab[0]);
    const cav=A.mesotympan;
    const onWall=q=>{ const p=near(q); return p.clone().add(cav.clone().sub(p).normalize().multiplyScalar(.35)); };
    const prom=A['@promontoire'], fr=A.fenetre_ronde||null;
    const start=V(A.hypotympan.x-.5,A.hypotympan.y-1.5,A.hypotympan.z+1.5);
    const p1=onWall(prom.clone().add(V(0,-3.2,-1))), p2=onWall(prom.clone().add(V(0,-.8,-.6))), p3=onWall(prom.clone().add(V(0,1.6,-.8)));
    const top=onWall(prom.clone().add(V(0,3.8,-2.2)));
    const trunk=sweep([start,p1,p2,p3,top],{r:.28,seg:40,rad:10});
    const br=(a,b,r=.18)=>sweep([a,onWall(a.clone().lerp(b,.5)),b],{r,seg:14,rad:8});
    const toOW=onWall(A.platine_etrier.clone().add(V(0,-.8,-.6))), toRW=onWall(A.platine_etrier.clone().add(V(0,-3.3,.4)));
    const toTube=onWall(A.protympan.clone().add(V(-1,1,1))), toCar=onWall(prom.clone().add(V(0,-1.5,-4.2)));
    const toGP=top.clone().add(V(-.4,1.6,-1.8)), toPP=top.clone().add(V(.2,2.0,-.6));
    add('nerf_jacobson','Nerf tympanique (de Jacobson, IX)','#f4c430',THREE_merge([trunk,br(p3,toOW),br(p2,toRW),br(p2,toTube),br(p1,toCar),br(top,toGP,.15),br(top,toPP,.15)]),{g:'nerf'});
    anchors['@jac']=p2.clone(); anchors['@jac_in']=start.clone(); anchors['@jac_pp']=toPP.clone(); anchors['@jac_tube']=toTube.clone(); anchors['@jac_car']=toCar.clone();
  }

  /* ---------------- 4. Rétrotympanum (fig. 13) : maquette en relief ---------------- */
  {
    const C=A.retrotympan.clone().add(V(0,0,2)), R=15;
    // repère local (u vers la droite de l'image = médial, v vers le haut, h vers l'observateur placé dans la caisse)
    const W=(u,v,h)=>V(C.x-u*R,C.y+v*R,C.z-h*R);
    const segD=(u,v,a,b)=>{ const dx=b[0]-a[0],dy=b[1]-a[1]; const t=clamp(((u-a[0])*dx+(v-a[1])*dy)/(dx*dx+dy*dy),0,1); return Math.hypot(u-a[0]-t*dx,v-a[1]-t*dy); };
    // fossettes : cuvettes délimitées par les crêtes (polygones en coordonnées de la figure)
    const REG=[
      {c:'#f0a03a',d:.17,poly:[[-.64,.27],[-.86,.13],[-.97,.30],[-.93,.62],[-.74,.70],[-.62,.40]]},              // récessus facial
      {c:'#9b6ee0',d:.20,poly:[[-.58,.30],[-.27,.30],[-.25,.44],[-.36,.52],[-.50,.47]]},                         // sinus tympani posterior
      {c:'#3f9fe0',d:.20,poly:[[-.66,.19],[-.53,-.30],[-.70,-.34],[-.94,-.06],[-.87,.07]]},                      // fossette de Grivot
      {c:'#e0506e',d:.34,poly:[[-.58,.19],[-.27,.20],[-.16,.03],[-.15,-.07],[-.43,-.35],[-.52,-.28]]},           // sinus tympani
      {c:'#4cb87a',d:.22,poly:[[-.43,-.46],[-.12,-.11],[.04,-.19],[.12,-.33],[.14,-.58],[-.15,-.64],[-.40,-.56]]}, // sinus subtympani
      {c:'#6d7ad8',d:.12,poly:[[.20,-.36],[.62,-.24],[.84,-.52],[.55,-.86],[.24,-.84]]}                          // hypotympanum
    ];
    const inPoly=(u,v,P)=>{ let c=false; for(let i=0,j=P.length-1;i<P.length;j=i++){ const [xi,yi]=P[i],[xj,yj]=P[j]; if(((yi>v)!==(yj>v))&&(u<(xj-xi)*(v-yi)/(yj-yi)+xi)) c=!c; } return c; };
    const sdPoly=(u,v,P)=>{ let d=1e9; for(let i=0,j=P.length-1;i<P.length;j=i++) d=Math.min(d,segD(u,v,P[j],P[i])); return inPoly(u,v,P)?d:-d; };
    const PITS=[
      {u:-.02,v:-.09,s:.07,d:.30,c:'#16b3c0'},  // fenêtre ronde
      {u:-.17,v:.55,s:.08,d:.18,c:null},        // fossette de la fenêtre vestibulaire
      {u:-.03,v:-.43,s:.022,d:.22,c:'#28323a'}, // canalicule sous-cochléaire
      ...[[-.2,-.18],[-.25,-.27],[-.14,-.33],[-.3,-.17],[.35,-.48],[.52,-.6],[.42,-.66],[.58,-.45],[.3,-.62]].map(([u,v])=>({u,v,s:.024,d:.07,c:'#8a4f47'})) // aires concamerata, cellules
    ];
    const RIDGES=[
      {a:[-.80,1.05],b:[-.53,.34],w:.085,h:.24,c:'#f2cf5b'}, // canal facial
      {a:[-.63,.24],b:[-.88,.10],w:.034,h:.13},               // crête cordale
      {a:[-.63,.24],b:[-.46,-.39],w:.034,h:.12},              // crête pyramidale
      {a:[-.63,.24],b:[-.24,.25],w:.032,h:.14},               // ponticulus
      {a:[-.46,-.41],b:[-.11,-.05],w:.03,h:.12},              // subiculum
      {a:[.09,-.14],b:[.21,-.80],w:.03,h:.12},                // funiculus
      {a:[-.38,-.47],b:[-.11,-.27],w:.028,h:.07},             // os fustis
      {a:[-.09,.03],b:[.07,.0],w:.025,h:.06}                  // tegmen de la fenêtre ronde
    ];
    const BUMPS=[ {u:-.63,v:.24,s:.06,h:.30}, {u:-.88,v:.10,s:.055,h:.19}, {u:-.46,v:-.42,s:.08,h:.21}, {u:.28,v:.12,s:.36,h:.34},
      {u:-.11,v:-.05,s:.03,h:.06}, {u:.09,v:-.13,s:.03,h:.06} ];
    const H=(u,v)=>{ let h=0;
      for(const b of BUMPS) h+=b.h*Math.exp(-((u-b.u)**2+(v-b.v)**2)/(b.s*b.s));
      for(const r of RIDGES){ const d=segD(u,v,r.a,r.b); h+=r.h*Math.exp(-(d*d)/(r.w*r.w)); }
      for(const p of PITS) h-=p.d*Math.exp(-((u-p.u)**2+(v-p.v)**2)/(p.s*p.s));
      for(const r of REG){ const sd=sdPoly(u,v,r.poly); if(sd>-.05) h-=r.d*sstep(-.05,.13,sd); }
      return h; };
    const BASE=new THREE.Color('#efc1ad'), IVORY=new THREE.Color('#fbf3e6'), tmp=new THREE.Color();
    const colAt=(u,v)=>{ const c=BASE.clone();
      // promontoire légèrement plus clair
      c.lerp(new THREE.Color('#f6d3c3'),sstep(.4,.9,Math.exp(-((u-.28)**2+(v-.12)**2)/.1)));
      for(const r of REG){ const sd=sdPoly(u,v,r.poly); if(sd>-.03) c.lerp(tmp.set(r.c),sstep(-.03,.03,sd)*.9); }
      for(const p of PITS){ if(!p.c) continue; const w=Math.exp(-((u-p.u)**2+(v-p.v)**2)/(p.s*p.s)); c.lerp(tmp.set(p.c),sstep(.22,.62,w)*.95); }
      for(const r of RIDGES){ const d=segD(u,v,r.a,r.b); const w=Math.exp(-(d*d)/(r.w*r.w)); c.lerp(tmp.set(r.c||'#fbf3e6'),sstep(.3,.85,w)*(r.c?.95:.85)); }
      for(const b of BUMPS.slice(0,3)){ const w=Math.exp(-((u-b.u)**2+(v-b.v)**2)/(b.s*b.s)); c.lerp(IVORY,sstep(.3,.8,w)*.9); }
      return c; };
    const NR=120, NT=240, pos=[], col=[], idx=[];
    pos.push(...W(0,0,H(0,0)).toArray()); col.push(...colAt(0,0).toArray());
    for(let i=1;i<=NR;i++){ const r=i/NR; for(let j=0;j<NT;j++){ const a=j/NT*Math.PI*2, u=r*Math.cos(a), v=r*Math.sin(a);
      pos.push(...W(u,v,H(u,v)).toArray()); col.push(...colAt(u,v).toArray()); } }
    const id=(i,j)=>i===0?0:1+(i-1)*NT+(j%NT);
    for(let j=0;j<NT;j++) idx.push(0,id(1,j),id(1,j+1));
    for(let i=1;i<NR;i++) for(let j=0;j<NT;j++) idx.push(id(i,j),id(i+1,j),id(i,j+1), id(i,j+1),id(i+1,j),id(i+1,j+1));
    // bord du disque (épaisseur) et dos
    const rimTop=1+(NR-1)*NT, b0=pos.length/3, edge=new THREE.Color('#b98b78');
    for(let j=0;j<NT;j++){ const a=j/NT*Math.PI*2; pos.push(...W(Math.cos(a),Math.sin(a),-.55).toArray()); col.push(...edge.toArray()); }
    for(let j=0;j<NT;j++) idx.push(rimTop+j,b0+j,rimTop+(j+1)%NT, rimTop+(j+1)%NT,b0+j,b0+(j+1)%NT);
    const bc=pos.length/3; pos.push(...W(0,0,-.55).toArray()); col.push(...edge.toArray()); for(let j=0;j<NT;j++) idx.push(bc,b0+(j+1)%NT,b0+j);
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); g.setIndex(idx); g.computeVertexNormals();
    add('rt_relief','Rétrotympanum (maquette du relief)','#ffffff',g,{g:'rt',vc:true,rough:.75});
    const S=(u,v,dh=.03)=>W(u,v,H(u,v)+dh);
    // osselets et tendon dans la maquette
    const head=S(-.19,.60,.24), fpA=S(-.25,.52,.02), fpB=S(-.10,.53,.02);
    const stap=THREE_merge([sweep([head,head.clone().lerp(fpA,.5).add(V(0,R*.05,0)),fpA],{r:.032*R,seg:12,rad:10}),sweep([head,head.clone().lerp(fpB,.5).add(V(0,R*.05,0)),fpB],{r:.032*R,seg:12,rad:10}),
      ellipsoid(head,.05*R,.05*R,.05*R),sweep([fpA.clone().add(V(R*.02,0,0)),fpB.clone().add(V(-R*.02,0,0))],{r:[.035*R,.02*R],seg:6,rad:12,up:V(0,0,1)})]);
    add('rt_stapes','Stapes (étrier)','#c4644a',stap,{g:'rt'});
    const inc=sweep([W(-.02,1.08,.5),W(-.08,.85,.42),W(-.17,.66,.3)],{r:t=>.05*R*(1-.35*t),seg:16,rad:12});
    add('rt_incus','Incus : branche longue','#d98b47',inc,{g:'rt'});
    const tA=W(-.63,.24,H(-.63,.24)), ten=sweep([tA,W(-.42,.45,.32),head.clone().add(V(R*.04,-R*.02,0))],{r:.022*R,seg:20,rad:10});
    add('rt_tendon','Tendon du muscle du stapes','#e0708a',ten,{g:'rt'});
    const P={
      pyr:S(-.63,.26,.02), cord:S(-.89,.12), stylo:S(-.46,-.44), ccord:S(-.77,.16), cpyr:S(-.55,-.10), ponti:S(-.42,.255), facial:S(-.70,.80),
      stapes:head.clone(), tendon:W(-.45,.42,.33), prom:S(.3,.2), subic:S(-.3,-.24), funic:S(.17,-.55), fr:S(-.02,-.10,-.05),
      recfac:S(-.82,.42), stp:S(-.40,.40), grivot:S(-.76,-.10), st:S(-.38,.02), subt:S(-.12,-.42), hypo:S(.52,-.56),
      pp:S(-.11,-.05), pa:S(.10,-.13), tfr:S(0,.02), fustis:S(-.25,-.37), conc:S(-.2,-.2), canal:S(-.03,-.43,-.02), incus:W(-.06,.9,.46)
    };
    for(const k in P) anchors['@rt_'+k]=P[k];
    anchors['@rt_fitA']=W(-1,1,0); anchors['@rt_fitB']=W(1,-1,0); anchors['@rt_fwA']=W(-.42,.12,0); anchors['@rt_fwB']=W(.3,-.68,0);
  }

  return {items,anchors,extra};
}

/* fusion de géométries indexées (positions + normales + couleurs éventuelles) */
function THREE_merge(geos){
  let n=0,m=0; for(const g of geos){ n+=g.attributes.position.count; m+=(g.index?g.index.count:g.attributes.position.count); }
  const pos=new Float32Array(n*3), nor=new Float32Array(n*3), idx=new Uint32Array(m); let o=0,io=0;
  for(const g of geos){ const gi=g.index?g.toNonIndexed&&g:g; if(!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array,o*3); nor.set(g.attributes.normal.array,o*3);
    if(g.index){ for(let i=0;i<g.index.count;i++) idx[io++]=g.index.array[i]+o; } else { for(let i=0;i<g.attributes.position.count;i++) idx[io++]=o+i; }
    o+=g.attributes.position.count; void gi; }
  const r=new THREE.BufferGeometry(); r.setAttribute('position',new THREE.BufferAttribute(pos,3)); r.setAttribute('normal',new THREE.BufferAttribute(nor,3)); r.setIndex(new THREE.BufferAttribute(idx,1)); return r;
}
