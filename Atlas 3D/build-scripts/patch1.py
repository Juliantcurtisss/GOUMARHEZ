import sys
p=sys.argv[1]; s=open(p).read()
R=[
(".lbl .t{position:absolute;top:-11px;left:10px;",".lbl .t{position:absolute;top:-11px;left:10px;transform:translateY(var(--dy,0px));"),
("view:V.lat, fit:G.AUR, zoom:1.35, legend:[['#e3a684','Auricule']],","view:V.lat, fit:G.AUR, zoom:1.12, legend:[['#e3a684','Auricule']],"),
("view:[.25,.2,1], fit:G.AUR, zoom:1.25,","view:[.25,.2,1], fit:G.AUR, zoom:1.1,"),
("view:V.latP, fit:G.AUR, zoom:1.3,","view:V.latP, fit:G.AUR, zoom:1.1,"),
("view:[.85,.18,.38], fit:G.AUR, zoom:1.3,","view:[.85,.18,.38], fit:G.AUR, zoom:1.1,"),
("ctx:{tete:.1,_aur:.28}, op:{mae_osseux:.85,mae_cartilagineux_a:.85,mae_cartilagineux_b:.85},\n view:[.45,.85,-.3], fit:ex('MAE','aur_cavum'), zoom:1.35,",
 "ctx:{tete:.05,_aur:.1}, op:{mae_osseux:.9,mae_cartilagineux_a:.9,mae_cartilagineux_b:.9},\n view:[.3,1,-.12], fit:ex('MAE','TYM'), zoom:1.15,"),
("ctx:{tete:.1,_aur:.3}, op:{mae_osseux:.85,mae_cartilagineux_a:.9,mae_cartilagineux_b:.9},\n view:[.45,.85,-.3], fit:ex('MAE','aur_cavum'), zoom:1.35,",
 "ctx:{tete:.05,_aur:.12}, op:{mae_osseux:.9,mae_cartilagineux_a:.9,mae_cartilagineux_b:.9},\n view:[.55,.75,-.35], fit:ex('MAE','aur_cavum'), zoom:1.15,"),
("op:{tympan_pars_tensa:.92}, ctx:{tete:.05,mae_osseux:.12,enclume:.6,etrier:.6},\n view:'tm', fit:G.TYM, zoom:1.55,",
 "op:{tympan_pars_tensa:.72,tympan_pars_flaccida:.9}, ctx:{tete:.04,enclume:.6,etrier:.6},\n view:'tm', fit:G.TYM, zoom:1.0,"),
("view:V.lat, fit:G.CAV, zoom:1.45,","view:V.lat, fit:G.CAV, zoom:1.15,"),
("view:[1,.3,.05], fit:ex('labyrinthe','etrier','fenetre_ronde','mesotympan'), zoom:1.5,","view:[1,.3,.05], fit:ex('labyrinthe','etrier','fenetre_ronde','mesotympan'), zoom:1.2,"),
("focus:G.OSS, ctx:{tete:.03,tympan_pars_tensa:.1,mesotympan:.08}, view:[.85,.25,-.45], fit:G.OSS, zoom:1.7,",
 "focus:G.OSS, ctx:{tete:.03,tympan_pars_tensa:.1}, view:[.45,.7,.55], fit:G.OSS, zoom:1.15,"),
("view:[.75,.55,-.3], fit:ex('MUS','OSS'), zoom:1.3,","view:[.75,.55,-.3], fit:ex('MUS','OSS'), zoom:1.05,"),
("view:[.85,.35,-.35], fit:ex('OSS','MUS'), zoom:1.35,","view:[.85,.35,-.35], fit:ex('OSS','MUS'), zoom:1.05,"),
("transparent:true,opacity:0,side:THREE.DoubleSide});","transparent:true,opacity:0,side:id==='tete'?THREE.FrontSide:THREE.DoubleSide});"),
("  boneFade.uCenter.value.copy(A.mesotympan);","""  boneFade.uCenter.value.copy(A.mesotympan);
  { const hv=worldVerts('aur_helix'); const yc=hv.reduce((a,v)=>a+v.y,0)/hv.length; let best=null,bs=-1e9; for(const v of hv){ const sc=v.z-Math.abs(v.y-yc)*1.2+v.x*.3; if(sc>bs){bs=sc;best=v;} } A.aur_helix=best; }"""),
("""  for(const o of labelObjs){ v2.copy(o.position).project(camera); o.element.classList.toggle('left', v2.x>0.35); }""",
"""  const LW=stage.clientWidth, LH=stage.clientHeight, placed=[];
  const its=labelObjs.map(o=>{ v2.copy(o.position).project(camera); const t=o.element.querySelector('.t'); if(!o.userData.w&&t.offsetWidth) o.userData.w=t.offsetWidth; return {o,x:(v2.x+1)/2*LW,y:(1-v2.y)/2*LH,w:o.userData.w||120,left:v2.x>0.3}; }).sort((a,b)=>a.y-b.y);
  for(const it of its){ const x0=it.left?it.x-it.w-12:it.x+10, x1=x0+it.w; let y=it.y;
    for(let pass=0;pass<3;pass++) for(const p of placed){ if(x0<p.x1&&x1>p.x0&&Math.abs(y-p.y)<22) y=p.y+23; }
    it.o.element.style.setProperty('--dy',(y-it.y)+'px'); it.o.element.classList.toggle('left',it.left); placed.push({x0,x1,y}); }"""),
("""  labelRenderer.setSize(r.width,r.height); camera.aspect=r.width/r.height; camera.updateProjectionMatrix();""",
"""  labelRenderer.setSize(r.width,r.height); camera.aspect=r.width/r.height;
  if(document.body.classList.contains('present')&&r.width>900){ const cw=document.getElementById('cap').offsetWidth||460; const sh=Math.min(520,cw+40)/2; camera.setViewOffset(r.width,r.height,-sh,0,r.width,r.height); } else camera.clearViewOffset();
  camera.updateProjectionMatrix();"""),
]
for a,b in R:
    if a not in s: print("MISSING:",a[:70]); continue
    s=s.replace(a,b)
s=s.replace("view:V.lat, fit:G.AUR, zoom:1.35,","view:V.lat, fit:G.AUR, zoom:1.12,")
open(p,"w").write(s); print("patched")
