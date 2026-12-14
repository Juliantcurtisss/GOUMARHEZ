/* Re-segmentation anatomique de l'auricule.
   La segmentation d'origine (polygones dessinés en projection latérale) déborde :
   la scapha recouvre le versant interne de l'hélix, la racine de l'hélix descend dans le cavum,
   des facettes « face médiale » apparaissent dans la conque, et des trous restent non attribués.
   Règle utilisée : les reliefs (hélix, anthélix et ses branches, racine de l'hélix, tragus, antitragus)
   sont convexes ; les dépressions (scapha, fosse triangulaire, cymba, cavum, incisure) sont concaves.
   Chaque facette dont le relief contredit sa région est réattribuée à la région voisine compatible. */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const TYPE={aur_helix:1,aur_helix_antsup:1,aur_anthelix:1,aur_branche_sup_anthelix:1,aur_branche_inf_anthelix:1,aur_racine_helix:1,
  aur_tragus:0,aur_antitragus:1,aur_scapha:-1,aur_fosse_triangulaire:-1,aur_cymba:-1,aur_cavum:-1,aur_incisure_intertragique:-1,
  aur_lobule:0,aur_face_mediale:0,aur_face_mediale_sup:0};

export function fixAuricle({meshes,A}){
  const ids=Object.keys(TYPE).filter(id=>meshes[id]);
  const P=[], N=[], C=[], AR=[], lab=[], src=[];   // par facette
  const va=new THREE.Vector3(), vb=new THREE.Vector3(), vc=new THREE.Vector3(), e1=new THREE.Vector3(), e2=new THREE.Vector3();
  const box=new THREE.Box3();
  function push(m,a,b,c,l,s){
    va.fromBufferAttribute(m.geometry.attributes.position,a).applyMatrix4(m.matrixWorld);
    vb.fromBufferAttribute(m.geometry.attributes.position,b).applyMatrix4(m.matrixWorld);
    vc.fromBufferAttribute(m.geometry.attributes.position,c).applyMatrix4(m.matrixWorld);
    const n=e1.subVectors(vb,va).cross(e2.subVectors(vc,va)); const ar=n.length()/2; if(ar<1e-9) return false;
    P.push(va.x,va.y,va.z,vb.x,vb.y,vb.z,vc.x,vc.y,vc.z); N.push(n.x/(2*ar),n.y/(2*ar),n.z/(2*ar));
    C.push((va.x+vb.x+vc.x)/3,(va.y+vb.y+vc.y)/3,(va.z+vb.z+vc.z)/3); AR.push(ar); lab.push(l); src.push(s); return true;
  }
  const tri=(g,i)=>g.index?[g.index.getX(i*3),g.index.getX(i*3+1),g.index.getX(i*3+2)]:[i*3,i*3+1,i*3+2];
  const ntri=g=>g.index?g.index.count/3:g.attributes.position.count/3;
  ids.forEach((id,li)=>{ const m=meshes[id]; m.updateMatrixWorld(true); const g=m.geometry; for(let i=0;i<ntri(g);i++){ const [a,b,c]=tri(g,i); push(m,a,b,c,li,-1); } });
  const nAur=AR.length;
  for(let i=0;i<nAur;i++) box.expandByPoint(va.set(C[3*i],C[3*i+1],C[3*i+2]));
  box.expandByScalar(4);
  // facettes de la tête autour de l'auricule (contexte du relief + comblement des trous)
  const tete=meshes.tete; const tg=tete.geometry; tete.updateMatrixWorld(true);
  const teteIdx=[];
  for(let i=0;i<ntri(tg);i++){ const [a,b,c]=tri(tg,i);
    va.fromBufferAttribute(tg.attributes.position,a).applyMatrix4(tete.matrixWorld); if(!box.containsPoint(va)) continue;
    if(push(tete,a,b,c,-1,i)) teteIdx.push(AR.length-1); }
  const nF=AR.length;
  // hachage spatial des centroïdes
  const cell=1.5, H=new Map(); const key=(x,y,z)=>x+','+y+','+z;
  for(let i=0;i<nF;i++){ const k=key(Math.floor(C[3*i]/cell),Math.floor(C[3*i+1]/cell),Math.floor(C[3*i+2]/cell)); (H.get(k)||H.set(k,[]).get(k)).push(i); }
  function near(i,r,fn){ const x=C[3*i],y=C[3*i+1],z=C[3*i+2], R=Math.ceil(r/cell), cx=Math.floor(x/cell), cy=Math.floor(y/cell), cz=Math.floor(z/cell), r2=r*r;
    for(let a=-R;a<=R;a++)for(let b=-R;b<=R;b++)for(let c=-R;c<=R;c++){ const L=H.get(key(cx+a,cy+b,cz+c)); if(!L) continue;
      for(const j of L){ const dx=C[3*j]-x,dy=C[3*j+1]-y,dz=C[3*j+2]-z, d2=dx*dx+dy*dy+dz*dz; if(d2<=r2) fn(j,d2,dx,dy,dz); } } }
  const ndot=(i,j)=>N[3*i]*N[3*j]+N[3*i+1]*N[3*j+1]+N[3*i+2]*N[3*j+2];
  // relief : position du centroïde par rapport à la moyenne locale (même versant), le long de la normale moyenne
  function relief(i,R){ let mx=0,my=0,mz=0,nx=0,ny=0,nz=0,w=0;
    near(i,R,(j)=>{ if(ndot(i,j)<0.1) return; const a=AR[j]; mx+=C[3*j]*a;my+=C[3*j+1]*a;mz+=C[3*j+2]*a; nx+=N[3*j]*a;ny+=N[3*j+1]*a;nz+=N[3*j+2]*a; w+=a; });
    if(!w) return 0; const nl=Math.hypot(nx,ny,nz)||1; return ((C[3*i]-mx/w)*nx+(C[3*i+1]-my/w)*ny+(C[3*i+2]-mz/w)*nz)/nl; }
  const rel=new Float32Array(nF); for(let i=0;i<nF;i++) rel[i]=.6*relief(i,2.6)+.4*relief(i,4.2);

  // trous : facettes de la tête entourées de facettes de l'auricule (au moins 7 secteurs angulaires sur 8)
  const L=lab.slice(); const UNK=-2;
  for(const i of teteIdx){ let close=false; near(i,2.2,(j)=>{ if(j<nAur) close=true; }); if(!close) continue;
    const n=va.set(N[3*i],N[3*i+1],N[3*i+2]); const u=e1.set(1,0,0).cross(n); if(u.lengthSq()<1e-4) u.set(0,1,0).cross(n); u.normalize(); const v=e2.crossVectors(n,u);
    const sec=new Set(); near(i,9,(j,d2,dx,dy,dz)=>{ if(j>=nAur||d2<1) return; const a=Math.atan2(dx*v.x+dy*v.y+dz*v.z,dx*u.x+dy*u.y+dz*u.z); sec.add(Math.floor((a+Math.PI)/(Math.PI/4))&7); });
    if(sec.size>=7) L[i]=UNK; }
  // facettes en désaccord avec le relief attendu
  const TAU=.12;
  const tOf=l=>TYPE[ids[l]];
  const iFM=ids.indexOf('aur_face_mediale'), iFMs=ids.indexOf('aur_face_mediale_sup');
  // « face médiale » (face crânienne) : regarde en dedans et en arrière ; une facette tournée en avant ou en dehors appartient à la face latérale
  const notMed=new Uint8Array(nF); for(let i=0;i<nF;i++) notMed[i]=(N[3*i]>.35||N[3*i+2]<-.3)?1:0;
  for(let i=0;i<nAur;i++){ const t=tOf(L[i]);
    if(t && rel[i]*t<-TAU) L[i]=UNK;
    if((L[i]===iFM||L[i]===iFMs) && notMed[i]) L[i]=UNK; }
  // propagation depuis les voisins compatibles
  const adjR=1.3;
  for(let pass=0;pass<400;pass++){ let changed=0, left=0; const upd=[];
    for(let i=0;i<nF;i++){ if(L[i]!==UNK) continue; left++;
      const sc=new Map(), any=new Map(); const sg=Math.sign(rel[i])*(Math.abs(rel[i])>TAU*.5?1:0);
      near(i,adjR,(j)=>{ const l=L[j]; if(l<0||ndot(i,j)<.2||(notMed[i]&&(l===iFM||l===iFMs))) return; const t=tOf(l); any.set(l,(any.get(l)||0)+AR[j]); if(t===0||sg===0||t===sg) sc.set(l,(sc.get(l)||0)+AR[j]); });
      const pick=m=>{ let b=-1,bw=0; m.forEach((w,l)=>{ if(w>bw){bw=w;b=l;} }); return b; };
      let b=pick(sc); if(b<0 && pass>40) b=pick(any); if(b>=0) upd.push([i,b]); }
    for(const [i,b] of upd){ L[i]=b; changed++; }
    if(!left||(!changed&&pass>40)) break; }
  for(let i=0;i<nF;i++) if(L[i]===UNK) L[i]=i<nAur?lab[i]:-1;
  // lissage des contours (vote majoritaire pondéré)
  for(let pass=0;pass<3;pass++){ const nl=L.slice();
    for(let i=0;i<nF;i++){ if(L[i]<0) continue; const m=new Map(); let tot=0;
      near(i,1.1,(j)=>{ if(L[j]<0||ndot(i,j)<.2) return; m.set(L[j],(m.get(L[j])||0)+AR[j]); tot+=AR[j]; });
      let b=L[i],bw=0; m.forEach((w,l)=>{ if(w>bw){bw=w;b=l;} });
      if(b!==L[i] && bw>.6*tot && !(notMed[i]&&(b===iFM||b===iFMs))){ const t=tOf(b); if(!t||rel[i]*t>-TAU) nl[i]=b; } }
    for(let i=0;i<nF;i++) L[i]=nl[i]; }
  // limite cymba / cavum : la racine de l'hélix sépare la conque en cymba (en haut) et cavum (en bas) ;
  // en arrière de sa terminaison, la limite prolonge l'axe de la racine jusqu'à la paroi postérieure de la conque
  const iCav=ids.indexOf('aur_cavum'), iCym=ids.indexOf('aur_cymba'), iRac=ids.indexOf('aur_racine_helix');
  if(iCav>=0&&iCym>=0&&iRac>=0){
    const rac=[]; for(let i=0;i<nAur;i++) if(L[i]===iRac) rac.push(i);
    const zs=rac.map(i=>C[3*i+2]).sort((a,b)=>a-b), zEnd=zs[Math.floor(zs.length*.95)];
    const pts=rac.filter(i=>C[3*i+2]>zEnd-5);
    let sz=0,sy=0,szz=0,szy=0; for(const i of pts){ const z=C[3*i+2], y=C[3*i+1]; sz+=z; sy+=y; szz+=z*z; szy+=z*y; }
    const n=pts.length, b=Math.max(-1.2,Math.min(0,(n*szy-sz*sy)/(n*szz-sz*sz||1))), a=(sy-b*sz)/n;
    for(let i=0;i<nAur;i++) if(L[i]===iCav && C[3*i+2]>zEnd-1.5 && C[3*i+1]>a+b*C[3*i+2]) L[i]=iCym;
    fixAuricle.cut={a,b,zEnd};
  }

  // reconstruction des maillages
  const inv=new THREE.Matrix4();
  ids.forEach((id,li)=>{ const m=meshes[id]; const pos=[];
    for(let i=0;i<nF;i++) if(L[i]===li) for(let k=0;k<9;k++) pos.push(P[9*i+k]);
    let g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.applyMatrix4(inv.copy(m.matrixWorld).invert()); g=mergeVertices(g,1e-6); g.computeVertexNormals();
    m.geometry.dispose(); m.geometry=g;
    // ancre : facette de la nouvelle région la plus proche de l'ancienne ancre
    if(A[id]){ let best=-1,bd=1e9; for(let i=0;i<nF;i++){ if(L[i]!==li) continue; const d=(C[3*i]-A[id].x)**2+(C[3*i+1]-A[id].y)**2+(C[3*i+2]-A[id].z)**2; if(d<bd){bd=d;best=i;} }
      if(best>=0) A[id]=new THREE.Vector3(C[3*best],C[3*best+1],C[3*best+2]); }
    // cymba et cavum (limite redessinée) : ancre au centre de la région
    if(id==='aur_cavum'||id==='aur_cymba'){ let mx=0,my=0,mz=0,w=0; for(let i=0;i<nF;i++) if(L[i]===li){ mx+=C[3*i]*AR[i]; my+=C[3*i+1]*AR[i]; mz+=C[3*i+2]*AR[i]; w+=AR[i]; }
      if(w){ mx/=w; my/=w; mz/=w; let best=-1,bd=1e9; for(let i=0;i<nF;i++){ if(L[i]!==li) continue; const d=(C[3*i+1]-my)**2+(C[3*i+2]-mz)**2+.1*(C[3*i]-mx)**2; if(d<bd){bd=d;best=i;} }
        if(best>=0) A[id]=new THREE.Vector3(C[3*best],C[3*best+1],C[3*best+2]); } } });
  // retirer de la tête les facettes passées dans l'auricule
  const drop=new Set(); for(const i of teteIdx) if(L[i]>=0) drop.add(src[i]);
  if(drop.size){ const idx=[]; for(let i=0;i<ntri(tg);i++){ if(drop.has(i)) continue; idx.push(...tri(tg,i)); } tg.setIndex(idx); }
  return {moved:drop.size};
}
