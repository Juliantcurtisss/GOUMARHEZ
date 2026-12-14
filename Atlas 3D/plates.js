/* Planches 2D (schémas) affichées à la place du modèle 3D sur certaines étapes.
   Repère commun : oreille droite, vue latérale, l'avant (la face) à droite.
   L'oreille est dessinée dans un repère local ~400 × 500, décalé de O dans chaque panneau. */
(function(){

/* ---------- Silhouettes ---------- */
const EAR={
 // contour cutané (avec lobule)
 skin:'M268,214 C298,192 302,150 288,112 C270,60 222,32 172,36 C118,40 82,80 72,140 C62,200 66,262 82,318 C94,362 112,392 128,418 C140,448 150,478 180,486 C210,492 232,470 236,446 C238,428 238,412 242,398 C252,394 264,392 272,382 C284,362 288,320 280,290 C274,262 266,240 268,214 Z',
 // charpente cartilagineuse (sans lobule) : épine de l'hélix en avant, queue de l'hélix en bas
 cart:'M268,214 C280,206 292,204 302,200 L307,193 C301,180 300,150 288,112 C270,60 222,32 172,36 C118,40 82,80 72,140 C62,200 66,262 82,318 C92,352 104,382 116,408 L121,426 C128,414 132,402 135,392 C146,402 160,404 172,398 C190,392 214,394 230,390 C238,388 242,384 246,380 C254,390 264,394 274,388 C286,372 288,330 282,298 C276,266 266,240 268,214 Z',
 scapha:'M248,98 C206,64 160,68 128,88 C100,108 90,150 88,200 C86,260 96,320 112,362 C118,378 122,388 128,398 L146,384 C132,350 120,300 118,240 C116,180 126,130 158,108 C186,92 222,90 248,98 Z',
 fossa:'M172,120 C198,104 236,106 256,126 C264,142 262,158 252,168 C224,160 194,158 166,164 C162,148 164,130 172,120 Z',
 concha:'M162,184 C196,174 234,176 256,190 C266,204 266,218 262,228 C262,262 258,300 262,334 C264,352 256,366 240,374 C220,382 196,382 178,372 C162,356 152,320 150,280 C148,240 150,206 162,184 Z',
 crus:'M268,222 C248,232 224,234 200,226',
 tube:'M250,374 C272,362 316,360 338,374 C350,390 350,414 338,428 C308,442 272,438 252,420 Z'
};
const PAL={
 cart:{base:'#dde3e9',shade:'#bcc6cf',deep:'#a7b3be',hole:'#5d6973',line:'#7e8a95',emin:'#eef2f6'},
 skin:{base:'#f2d4bf',shade:'#e4b99f',deep:'#d6a286',hole:'#8b5a44',line:'#b88a70'}
};
const W=800, H=740, O=[170,110];

/* ---------- Primitives ---------- */
const f=n=>Math.round(n*10)/10;
const T=(x,y)=>[x+O[0],y+O[1]];
function earLateral(p){
  const c=PAL[p], cart=p==='cart';
  return `${cart?`<path d="${EAR.tube}" fill="${c.shade}" stroke="${c.line}" stroke-width="1.4"/>
   <ellipse cx="341" cy="401" rx="7" ry="22" fill="${c.deep}" stroke="${c.line}" stroke-width="1.2"/>
   <path d="M296,366 l6,20 M316,364 l4,22" stroke="${c.line}" stroke-width="1.6" fill="none"/>`:''}
   <path d="${cart?EAR.cart:EAR.skin}" fill="${c.base}" stroke="${c.line}" stroke-width="1.6"/>
   <path d="${EAR.scapha}" fill="${c.shade}"/>
   <path d="${EAR.fossa}" fill="${c.shade}"/>
   <path d="${EAR.concha}" fill="${c.deep}"/>
   <path d="${EAR.crus}" stroke="${c.shade}" stroke-width="15" stroke-linecap="round" fill="none"/>
   <path d="${EAR.crus}" stroke="${c.base}" stroke-width="11" stroke-linecap="round" fill="none"/>
   <ellipse cx="246" cy="304" rx="12" ry="19" fill="${c.hole}"/>`;
}
function earMedial(){
  // face médiale du cartilage : les creux de la face latérale deviennent des éminences (image miroir)
  const c=PAL.cart;
  return `<g transform="translate(400,0) scale(-1,1)">
   <path d="${EAR.tube}" fill="${c.shade}" stroke="${c.line}" stroke-width="1.4"/>
   <path d="${EAR.cart}" fill="${c.base}" stroke="${c.line}" stroke-width="1.6"/>
   <path d="${EAR.scapha}" fill="${c.emin}" stroke="${c.shade}" stroke-width="3"/>
   <path d="${EAR.fossa}" fill="${c.emin}" stroke="${c.shade}" stroke-width="3"/>
   <path d="${EAR.concha}" fill="${c.emin}" stroke="${c.shade}" stroke-width="4"/>
  </g>`;
}
// muscle (fibres roses) ou ligament (bleu-gris) en bande de x1,y1 à x2,y2
// catégories (couleurs reprises dans le texte de l'étape et dans les étiquettes)
const MUS={e:{fill:'#f4a07f',line:'#c4512f',ink:'#b8441f',pat:'pl-ext'},i:{fill:'#8fd0a8',line:'#2e8b57',ink:'#1d7543',pat:'pl-int'},l:{fill:'#bccddb',line:'#6c879c',ink:'#466a85',pat:'pl-lig'}};
function band(x1,y1,x2,y2,w,kind){
  const L=Math.hypot(x2-x1,y2-y1), a=Math.atan2(y2-y1,x2-x1)*180/Math.PI, k=MUS[kind];
  return `<g transform="translate(${f(x1)},${f(y1)}) rotate(${f(a)})"><rect x="0" y="${-w/2}" width="${f(L)}" height="${w}" rx="${f(w*.4)}" fill="url(#${k.pat})" stroke="${k.line}" stroke-width="1.2"/></g>`;
}
// muscle en éventail : base étroite (xb,yb) → bord large (xt,yt)
function fan(xb,yb,wb,xt,yt,wt){
  const k=MUS.e;
  let s=`<path d="M${xb-wb/2},${yb} L${xt-wt/2},${yt} Q${xt},${yt-8} ${xt+wt/2},${yt} L${xb+wb/2},${yb} Z" fill="${k.fill}" stroke="${k.line}" stroke-width="1.2"/>`;
  for(let i=1;i<9;i++){ const t=i/9; s+=`<line x1="${f(xb-wb/2+wb*t)}" y1="${yb}" x2="${f(xt-wt/2+wt*t)}" y2="${yt+2}" stroke="${k.line}" stroke-opacity=".55" stroke-width=".9"/>`; }
  return s;
}
// étiquette : point [px,py] (coordonnées absolues) → texte ancré en (tx,ty) ; '\n' = retour à la ligne
// cat : 'e' | 'i' | 'l' → texte et point de la couleur de la catégorie
function lab([px,py],tx,ty,text,anchor,cat){
  anchor=anchor||(tx<px?'end':'start');
  const lines=text.split('\n'), n=lines.length;
  const dx=anchor==='end'?-6:anchor==='start'?6:0;
  // ligne de base de la 1re ligne : centrée verticalement, ou au-dessus/au-dessous du trait si centré
  const y0=anchor==='middle'?(ty<py?ty-8-(n-1)*19:ty+19):ty+5-(n-1)*9.5;
  const tspans=lines.map((l,i)=>`<tspan x="${tx+dx}" y="${f(y0+i*19)}">${l}</tspan>`).join('');
  const k=cat&&MUS[cat];
  return `<g class="pl-lab"><line x1="${px}" y1="${py}" x2="${tx}" y2="${ty}"${k?` style="stroke:${k.line}"`:''}/><circle cx="${px}" cy="${py}" r="${k?4:2.6}"${k?` style="fill:${k.ink}"`:''}/><text text-anchor="${anchor}"${k?` style="fill:${k.ink}"`:''}>${tspans}</text></g>`;
}
function vessel(d,col,w,dash){
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${dash?` stroke-dasharray="${dash}"`:''}/>`;
}
const DEFS=`<defs>
 <pattern id="pl-ext" patternUnits="userSpaceOnUse" width="10" height="4"><rect width="10" height="4" fill="#f4a07f"/><line x1="0" y1="0.5" x2="10" y2="0.5" stroke="#c4512f" stroke-opacity=".55" stroke-width=".9"/></pattern>
 <pattern id="pl-int" patternUnits="userSpaceOnUse" width="10" height="4"><rect width="10" height="4" fill="#8fd0a8"/><line x1="0" y1="0.5" x2="10" y2="0.5" stroke="#2e8b57" stroke-opacity=".55" stroke-width=".9"/></pattern>
 <pattern id="pl-lig" patternUnits="userSpaceOnUse" width="10" height="4"><rect width="10" height="4" fill="#bccddb"/><line x1="0" y1="0.5" x2="10" y2="0.5" stroke="#8aa2b6" stroke-width=".9"/></pattern>
</defs>`;
const STYLE=`<style>
 .pl-lab line{stroke:var(--muted,#56636f);stroke-width:1.1}
 .pl-lab circle{fill:var(--fg,#17212b)}
 .pl-lab text,.pl-h,.pl-s{font-family:"Instrument Sans",system-ui,sans-serif;fill:var(--fg,#17212b)}
 .pl-lab text{font-size:18px;font-weight:600;paint-order:stroke;stroke:var(--stage-a,#e9eef2);stroke-width:4px;stroke-linejoin:round}
 .pl-on .pl-lab text{fill:#1d2730;stroke:#fbf6ea;stroke-width:5px}
 .pl-on .pl-lab line{stroke:#5b5348}
 .pl-on .pl-lab circle{fill:#1d2730}
 .pl-h{font-size:24px;font-weight:700}
 .pl-s{font-size:15px;fill:var(--muted,#56636f);font-style:italic}
</style>`;
const svg=(body,title)=>`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}" xmlns="http://www.w3.org/2000/svg">${STYLE}${DEFS}${body}</svg>`;
const head=(h,sub)=>`<text class="pl-h" x="24" y="42">${h}</text><text class="pl-s" x="24" y="66">${sub}</text>`;
const R=610; // colonne d'étiquettes de droite

/* ---------- Planche 1 : appareil musculoligamentaire (d'après la fig. 6 de l'EMC) ---------- */
function musclesLat(){
  return svg(head('Face latérale','Cartilage de l’auricule droite (avant à droite)')+
  `<g transform="translate(${O})">${earLateral('cart')}
   ${band(290,334,300,212,11,'i')}
   ${band(304,198,372,150,15,'l')}
   ${band(300,214,392,226,13,'l')}${band(296,250,392,238,13,'l')}
   ${band(298,200,288,120,15,'i')}
   ${band(232,236,268,214,13,'i')}
   ${band(280,330,282,384,16,'i')}
   ${band(150,404,120,372,15,'i')}
  </g>`+[
   lab(T(293,150),R,150,'Grand muscle\nde l’hélix',undefined,'i'),
   lab(T(345,166),R,222,'Lig. auriculaire\nsupérieur',undefined,'l'),
   lab(T(309,194),R,290,'Épine de l’hélix'),
   lab(T(372,232),R,350,'Lig. auriculaire\nantérieur',undefined,'l'),
   lab(T(294,280),R,424,'Muscle pyramidal\n(inconstant)',undefined,'i'),
   lab(T(281,368),R,492,'Muscle du tragus',undefined,'i'),
   lab(T(318,420),R,560,'Cartilage du méat'),
   lab(T(250,225),160,250,'Petit muscle\nde l’hélix',undefined,'i'),
   lab(T(135,388),160,470,'Muscle de\nl’antitragus',undefined,'i'),
   lab(T(118,416),160,566,'Queue de l’hélix'),
  ].join(''),'Appareil musculoligamentaire de l’auricule, face latérale');
}
function musclesMed(){
  return svg(head('Face médiale','Même auricule vue de dedans (avant à gauche, mastoïde à droite)')+
  `<g transform="translate(${O})">${earMedial()}
   ${fan(206,138,26,206,-24,150)}
   ${band(112,214,-40,226,18,'e')}
   ${band(196,146,228,214,22,'i')}
   ${band(262,240,300,224,14,'i')}
   ${band(232,292,420,276,26,'e')}
   ${band(222,334,262,350,22,'l')}
   ${band(284,334,286,374,13,'i')}
  </g>`+[
   lab(T(160,-6),150,118,'Muscle auriculaire\nsupérieur',undefined,'e'),
   lab(T(212,180),150,236,'Muscle oblique',undefined,'i'),
   lab(T(-14,224),150,420,'Muscle auriculaire\nantérieur','middle','e'),
   lab(T(284,232),R,250,'Muscle\ntransverse',undefined,'i'),
   lab(T(400,282),R,372,'Muscle auriculaire\npostérieur',undefined,'e'),
   lab(T(286,366),R,470,'Muscle de l’incisure\nde l’hélix',undefined,'i'),
   lab(T(246,344),R,600,'Lig. auriculaire\npostérieur',undefined,'l'),
   lab(T(190,280),300,660,'Éminence de la conque','middle'),
  ].join(''),'Appareil musculoligamentaire de l’auricule, face médiale');
}

/* ---------- Planche 3 : cloisonnement de l'épitympanum (d'après la fig. 20 de l'EMC « Anatomie de l'oreille moyenne ») ---------- */
function epitymp(){
  const boneD='#d9c79c', MEM='#5f97c4';
  return svg(head('Coupe frontale de la caisse','Oreille droite vue de face : dedans à gauche, conduit (CAE) à droite')+
  `<defs><pattern id="pl-bone" patternUnits="userSpaceOnUse" width="46" height="40"><rect width="46" height="40" fill="#efe3c4"/>
    <ellipse cx="10" cy="10" rx="6" ry="4.5" fill="${boneD}"/><ellipse cx="32" cy="28" rx="7" ry="5" fill="${boneD}"/><circle cx="36" cy="8" r="2.6" fill="${boneD}"/><circle cx="14" cy="30" r="2.2" fill="${boneD}"/></pattern></defs>
   <rect x="40" y="86" width="720" height="636" rx="18" fill="url(#pl-bone)" stroke="#b9a57a" stroke-width="1.5"/>
   <path d="M175,405 L336,364 L380,372 L448,412 L560,650 C470,690 300,690 200,662 C168,600 165,480 175,405 Z" fill="#d7ebf5" stroke="#9fb9c9" stroke-width="1.5"/>
   <path d="M566,300 C620,294 700,294 760,298 L760,610 L560,650 L448,412 L540,378 C552,356 562,330 566,300 Z" fill="#f6cdbf"/>
   <path d="M178,398 C170,300 182,206 226,172 C262,148 330,146 374,150 L374,330 L336,362 Z" fill="#f3a29a" stroke="#c9766e" stroke-width="1.5"/>
   <path d="M388,150 C440,146 492,148 518,154 L534,352 L430,352 L388,330 Z" fill="#f7c88c" stroke="#cf9a55" stroke-width="1.5"/>
   <path d="M518,152 L570,150 L568,298 C564,330 554,356 540,378 L534,352 Z" fill="#e4cf9c" stroke="#a88f5c" stroke-width="2"/>
   <path d="M430,352 L534,352 L540,378 L452,413 Z" fill="#b9a0ee" stroke="#8a6fcf" stroke-width="1.5"/>
   <path d="M352,312 C360,330 370,346 382,360 L438,398 L514,566 L500,573 L420,412 L364,374 C350,352 343,332 343,318 Z" fill="#e6b94b" stroke="#a8812a" stroke-width="2"/>
   <ellipse cx="380" cy="262" rx="62" ry="64" fill="#e6b94b" stroke="#a8812a" stroke-width="2"/>
   <path d="M380,150 L380,200" stroke="${MEM}" stroke-width="7" stroke-linecap="round"/>
   <path d="M352,160 C364,176 372,190 378,200 M408,160 C396,176 388,190 382,200" stroke="${MEM}" stroke-width="3" fill="none"/>
   <path d="M432,352 L533,352" stroke="${MEM}" stroke-width="5" stroke-linecap="round"/>
   <path d="M336,364 C290,372 230,386 178,398" stroke="${MEM}" stroke-width="4" stroke-dasharray="10 6" fill="none"/>
   <path d="M540,378 L450,412" stroke="#f07b3f" stroke-width="6" stroke-linecap="round"/>
   <path d="M450,412 L560,650" stroke="#a99f86" stroke-width="4" stroke-linecap="round"/>
   <text class="pl-h" x="640" y="480" style="font-size:30px;fill:#8b5a44">CAE</text>
   <text class="pl-h" x="248" y="560" style="font-size:28px;fill:#3d6f8c">Atrium</text>
   <text class="pl-h" x="262" y="290" style="font-size:44px;fill:#9b3a33" text-anchor="middle">1</text>
   <text class="pl-h" x="478" y="268" style="font-size:40px;fill:#a4661c" text-anchor="middle">2</text>
   <text class="pl-h" x="474" y="396" style="font-size:26px;fill:#4b2f99" text-anchor="middle">3</text><g class="pl-on">`+[
   lab([262,300],150,250,'1. Attique\ninterne'),
   lab([380,168],150,140,'4. Cloison\ninteratticale'),
   lab([350,262],150,345,'Tête du\nmalleus'),
   lab([250,388],150,445,'Diaphragme\n(plis muqueux)'),
   lab([280,110],R,116,'Tegmen tympani'),
   lab([484,228],R,190,'2. Attique\nexterne'),
   lab([548,250],R,258,'5. Mur de\nla logette'),
   lab([480,372],R,330,'3. Poche de Prussak'),
   lab([494,396],R,400,'6. Pars flaccida\n(Shrapnell)'),
   lab([520,560],R,560,'Pars tensa'),
   lab([466,490],R,620,'Manche du malleus'),
  ].join('')+'</g>','Cloisonnement de l’épitympanum, coupe frontale');
}

/* ---------- Figures de l'EMC (« Anatomie de l'oreille moyenne », 20-015-A-10) ---------- */
// item : [numéro, texte] ou [numéro, texte, couleur] (couleur du modèle 3D : la pastille prend cette couleur)
const inkOn=c=>{ const h=c.replace('#',''); const r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16); return (.299*r+.587*g+.114*b)>165?'#17212b':'#fff'; };
function emcFig(src,title,items,{chips=[],wide=false,key='',size=null,marks=null,mr=17.5}={}){
  // marks : [numéro, x, y] en pixels de l'image → pastille de la couleur de la légende posée sur le numéro imprimé
  const col=n=>{ const it=items.find(i=>i[0]===n); return it&&it[2]; };
  const media=marks&&size?`<svg viewBox="0 0 ${size[0]} ${size[1]}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${title}"><image href="${src}" width="${size[0]}" height="${size[1]}"/>
   ${marks.map(([n,x,y])=>{ const c=col(n)||'#0b7480'; const k=mr/17.5; return `<circle cx="${x}" cy="${y}" r="${mr}" fill="${c}" stroke="#fff" stroke-width="${2.5*k}"/><text x="${x}" y="${y+6.5*k}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="${18*k}" fill="${inkOn(c)}">${n}</text>`; }).join('')}</svg>`
   :`<img src="${src}" alt="${title}" loading="lazy">`;
  return `<figure class="emcfig${wide?' wide':''}"><div class="emcimg">${media}</div>
  <figcaption><b>${title}</b>${chips.length?`<div class="emcchips">${chips.map(([c,n])=>`<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>`:''}
  ${key?`<p class="emcnote">${key}</p>`:''}<ol>${items.map(([n,t,c])=>`<li><span class="num"${c?` style="background:${c};color:${inkOn(c)}"`:''}>${n}</span><span>${t}</span></li>`).join('')}</ol><small>Figure tirée de l’EMC</small></figcaption></figure>`;
}
const FIG1=emcFig('figs/emc_om_fig1.jpg','Figure 1. Vue latérale de l’os temporal droit',[
 [1,'Fissure pétrosquameuse'],[2,'Épine supraméatique et, en arrière, zone criblée rétroméatique'],[3,'Méat acoustique externe'],[4,'Crête vaginale'],
 [5,'Processus styloïde'],[6,'Fissure pétrotympanosquameuse (scissure de Glaser)'],[7,'Prolongement inférieur du tegmen tympani'],[8,'Canal carotidien'],
 [9,'Fosse mandibulaire'],[10,'Processus zygomatique'],[11,'Linea temporalis']],
 {chips:[['#e6d3a6','Partie squameuse'],['#e9a79b','Partie tympanique'],['#c9675e','Partie pétreuse']]});
const FIG2=emcFig('figs/emc_om_fig2.jpg','Figure 2. Vue latérale de l’os temporal droit, partie tympanique retirée',[
 [1,'Partie osseuse de la trompe auditive'],[2,'Canal carotidien'],[3,'Zone de contact entre la partie pétreuse et la partie tympanique'],
 [4,'Canal du muscle tenseur du tympan'],[5,'Caisse du tympan'],[6,'Partie cupulaire de la partie squameuse'],[7,'Grande épine tympanique'],
 [8,'Petite épine tympanique'],[9,'Sillon tympanique']]);
const FIG3=emcFig('figs/emc_om_fig3.jpg','Figure 3. Vue latérale de l’os temporal droit (partie pétreuse), parties tympanique et squameuse retirées',[
 [1,'Zone de contact entre la partie pétreuse et la partie squameuse (région mastoïdienne)'],[2,'Antre mastoïdien'],[3,'Caisse du tympan'],
 [4,'Tegmen tympani (zone de contact entre la partie pétreuse et la partie squameuse)'],
 [5,'Partie osseuse de la trompe auditive – canal musculotubaire :'],[6,'gouttière du muscle tenseur du tympan'],[7,'gouttière du tube auditif'],
 [8,'Zone de contact entre la partie pétreuse et la partie tympanique']]);
const FIG5=emcFig('figs/emc_om_fig5.jpg','Figure 5. Systématisation mastoïdienne : projection externe (A), coupe verticale et frontale (B)',[
 [1,'Cellules intersinusoduremériennes de Trautmann'],[2,'Cellules périantrales'],[3,'Antre'],[4,'Sinus sigmoïde'],[5,'Cellules rétrosinusiennes'],
 [6,'Cellules de la pointe'],[7,'Cellules sous-antrales (superficielles et profondes)'],[8,'Canaux semi-circulaires supérieur et latéral'],
 [9,'Cellules sous-antrales profondes'],[10,'Cellules sous-antrales superficielles'],[11,'Cellules périantrales superficielles'],
 [12,'Cellules de Lenoir'],[13,'Cellules zygomatiques']],{wide:true});

const FIG10=emcFig('figs/emc_om_fig10.jpg','Figure 10. Paroi médiale de la caisse du tympan : schéma (A) et vue endoscopique (B)',[
 [1,'Aditus ad antrum'],[2,'Saillie du canal semi-circulaire latéral'],[3,'Canal facial (deuxième portion)'],[4,'Processus cochléariforme'],
 [5,'Canal du muscle tenseur du tympan'],[6,'Récessus épitympanique'],[7,'Crête osseuse'],[8,'Récessus épitympanique antérieur (fossette sus-tubaire)'],
 [9,'Portion osseuse du tube auditif'],[10,'Canal carotidien'],[11,'Promontoire'],[12,'Nerf tympanique'],[13,'Bulbe de la veine jugulaire'],
 [14,'Fenêtre cochléaire'],[15,'Éminence cordale'],[16,'Fenêtre vestibulaire'],['B','Vue endoscopique : la flèche montre le nerf de Jacobson']],{wide:true});
const FIG17=emcFig('figs/emc_om_fig17.jpg','Figure 17. Articulations des osselets, muscles et ligaments',[
 [1,'Ligament supérieur de l’incus'],[2,'Ligament supérieur du malleus'],[3,'Ligament latéral du malleus'],[4,'Ligament antérieur du malleus'],
 [5,'Tendon du muscle tenseur du tympan'],[6,'Muscle tenseur du tympan à l’intérieur de son canal'],[7,'Articulation incudomalléaire'],
 [8,'Ligament postérieur de l’incus'],[9,'Éminence pyramidale'],[10,'Tendon du muscle du stapes'],[11,'Articulation incudostapédienne']]);

// couleurs des fossettes communes avec l'étape « Systématisation du rétrotympanum »
const RT={recfac:'#f0a03a',stp:'#9b6ee0',grivot:'#3f9fe0',st:'#e0506e',vii:'#d9a800'};
const FIG12=emcFig('figs/emc_om_fig12.jpg','Figure 12. Paroi mastoïdienne ou postérieure de la caisse du tympan (oreille droite)',[
 [1,'Fosse de l’incus'],[2,'Récessus facial',RT.recfac],[3,'Éminence cordale'],[4,'Crête cordale'],
 [5,'Éminence pyramidale'],[6,'Fossette prépyramidale de Grivot',RT.grivot],[7,'Crête pyramidale'],[8,'Sillon tympanique'],
 [9,'Aditus ad antrum'],[10,'Canal semi-circulaire latéral'],[11,'Canal facial',RT.vii],[12,'Étrier dans la fossette de la fenêtre vestibulaire'],
 [13,'Sinus tympani posterior de Proctor',RT.stp],[14,'Ponticulus'],[15,'Sinus tympani',RT.st],[16,'Fenêtre cochléaire'],
 [17,'Subiculum du promontoire'],[18,'Proéminence styloïde']],
 {key:'En haut : aditus ad antrum (9) et fosse de l’incus (1). En bas : le rétrotympanum autour de l’éminence pyramidale (5). Pastilles de couleur : les 4 fossettes et le canal facial (VII).',size:[760,780],mr:19,
  marks:[[1,60,282],[2,60,336],[3,60,403],[4,60,467],[5,60,523],[6,60,581],[7,60,638],[8,60,692],
   [9,713,213],[10,705,285],[11,705,332],[12,705,394],[13,705,444],[14,705,493],[15,705,547],[16,705,590],[17,705,640],[18,705,694]]});

/* photographie annotée : image + pastilles numérotées (repère de l'image, en pixels) et traits de rappel */
function photoFig(src,w,h,title,marks,items,{note='',credit=''}={}){
  const R=34;
  const svg=`<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${title}"><image href="${src}" width="${w}" height="${h}"/>
  ${marks.map(([n,x,y,tx,ty])=>`${tx!=null?`<line x1="${x}" y1="${y}" x2="${tx}" y2="${ty}" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="${tx}" cy="${ty}" r="8" fill="#fff"/>`:''}
   <circle cx="${x}" cy="${y}" r="${R}" fill="#0b7480" stroke="#fff" stroke-width="5"/><text x="${x}" y="${y+12}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="34" fill="#fff">${n}</text>`).join('')}</svg>`;
  return `<figure class="emcfig"><div class="emcimg">${svg}</div>
  <figcaption><b>${title}</b><ol>${items.map(([n,t])=>`<li><span class="num">${n}</span><span>${t}</span></li>`).join('')}</ol>${note?`<p class="emcnote">${note}</p>`:''}<small>${credit}</small></figcaption></figure>`;
}
const ENDO_RT=photoFig('figs/endo_retrotympan_droit.jpg',1399,1184,'Vue endoscopique d’un rétrotympanum droit',[
 [1,636,155],[2,975,222],[3,800,352],[4,1040,330,728,292],[5,275,378],[6,585,418],[7,697,420],[8,358,487],[9,688,562],
 [10,905,655,712,478],[11,318,683,573,588],[12,945,565],[13,697,697],[14,685,828],[15,532,866],[16,815,866],[17,250,975],[18,565,1135]],[
 [1,'Canal du nerf facial'],[2,'Fenêtre vestibulaire (ovale)'],[3,'Sinus tympani posterior (de Proctor)'],[4,'Petit récessus latéral du sinus tympani posterior, sous le canal facial'],
 [5,'Récessus facial'],[6,'Éminence pyramidale'],[7,'Ponticulus'],[8,'Crête cordale'],[9,'Sinus tympani'],[10,'Récessus supérieur du sinus tympani, sous le ponticulus'],
 [11,'Canal facial, saillant dans la moitié latérale du sinus tympani'],[12,'Promontoire'],[13,'Subiculum'],[14,'Pseudo-subiculum'],[15,'Proéminence styloïde'],
 [16,'Niche de la fenêtre cochléaire (ronde)'],[17,'Anneau tympanique'],[18,'Grande cellule hypotympanique']],
 {note:'Sur ce sujet : grand sinus tympani, très profond dans sa moitié médiale ; récessus facial de type III ; crête pyramidale absente ; subiculum peu saillant, si bien que le sinus tympani communique avec la niche de la fenêtre ronde entre subiculum et pseudo-subiculum.',
  credit:'Photographie publiée sur ResearchGate (publication 41623701, fig. 6), légendes traduites selon la terminologie de l’EMC'});

const FIG21B=emcFig('figs/emc_om_fig21b.jpg','Figure 21 B. Récessus antérieur et postérieur de la membrane du tympan',[
 [1,'Ligament supérieur du malleus'],[2,'Pli antérieur du malleus'],[3,'Processus antérieur du malleus et ligament antérieur du malleus'],
 [4,'Ligament tympanomalléaire antérieur'],[5,'Pli malléaire antérieur'],[6,'Récessus antérieur de la membrane du tympan'],[7,'Tendon du muscle tenseur du tympan'],
 [8,'Récessus postérieur de la membrane du tympan'],[9,'Ligament latéral du malleus'],[10,'Récessus supérieur de la membrane du tympan'],
 [11,'Ligament tympanomalléaire postérieur'],[12,'Pli malléaire postérieur'],[13,'Corde du tympan']]);
/* ---------- Figures de l'EMC (« Anatomie et physiologie de l'oreille externe », 20-010-A-10) ---------- */
const ART='#cf3a35', VEI='#2f6fd0';
const FIG7=emcFig('figs/emc_oe_fig7.jpg','Figure 7. Artères et veines de l’auricule',[
 [1,'Artère temporale superficielle',ART],[2,'Artère auriculaire supérieure',ART],[3,'Artère auriculaire moyenne',ART],[4,'Artère auriculaire inférieure',ART],
 [5,'Muscle auriculaire postérieur (repère)','#e8805a'],[6,'Artère auriculaire postérieure',ART],[7,'Veine émissaire mastoïdienne',VEI],[8,'Veine auriculaire postérieure',VEI],
 [9,'Veine jugulaire externe',VEI],[10,'Veine temporale superficielle',VEI],[11,'Veine rétromandibulaire (ou veine carotide externe de Launay, inconstante)',VEI]],
 {key:'Pastilles rouges : artères. Pastilles bleues : veines.',size:[1130,1145],mr:24,
  marks:[[1,415,115],[2,415,172],[3,415,243],[4,415,329],[1,1096,43],[5,624,231],[6,1096,482],[10,757,477],[7,198,730],[11,755,901],[8,198,985],[9,198,1069]]});
// couleurs communes à la figure 9 et au modèle 3D de l'étape « Innervation sensitive »
const NV={v3:'#8f7fc0',po:'#3aa58e',ga:'#e8a33c',vii:'#e0453a',x:'#2c5aa0'};
const FIG9=emcFig('figs/emc_oe_fig9.jpg','Figure 9. Innervation sensitive de l’auricule (d’après Drake et al.)',[
 [1,'Nerf auriculotemporal (V3) : tragus et partie antérosupérieure de l’hélix (zone violette)',NV.v3],
 [2,'Nerf petit occipital (C2)',NV.po],
 [3,'Nerf grand auriculaire (C2, C3), branche postérieure : lobule et face médiale',NV.ga],
 [4,'Nerf facial (VII’, nerf intermédiaire), points rouges : zone de Ramsay Hunt',NV.vii],
 [5,'Nerf vague (X), rameau auriculaire, triangles bleus : conque',NV.x]],
 {key:'Les territoires se chevauchent : la figure montre les points du VII et du X au milieu des territoires cervicaux.',size:[830,610],mr:15,
  marks:[[1,494,68],[2,127,216],[3,468,566],[4,114,593],[5,114,562]]});

// schéma du cloisonnement de l'épitympanum, avec sa légende, proposé en 2e planche de l'étape « étages de la caisse »
const EPI_FIG=`<figure class="emcfig"><div class="emcimg">${epitymp()}</div><figcaption><b>Cloisonnement de l’épitympanum</b><div class="emcchips">${[['#f3a29a','Attique interne'],['#f7c88c','Attique externe'],['#b9a0ee','Poche de Prussak'],['#5f97c4','Cloison, ligaments, plis'],['#f07b3f','Pars flaccida']].map(([c,n])=>`<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>
 <p class="emcnote">Une cloison sagittale (tête du malleus, corps de l’incus, ligaments et plis) sépare l’attique interne, le plus vaste, de l’attique externe ; en bas de celui-ci, la poche de Prussak est fermée en dehors par la pars flaccida.</p><small>Schéma d’après l’EMC</small></figcaption></figure>`;
const ORIG='#9aa5ae';
const FIG22=emcFig('figs/emc_om_fig22.jpg','Figure 22. Vascularisation de l’oreille moyenne',[
 [1,'Artère de la fossa subarcuata','#3aa58e'],[2,'Artère pétreuse superficielle','#f08c2e'],[3,'Artère méningée moyenne (tronc d’origine)',ORIG],
 [4,'Artère tympanique supérieure','#f08c2e'],[5,'Artère de la trompe auditive','#9b59d0'],[6,'Artère mastoïdienne','#3aa58e'],[7,'Artère occipitale (tronc d’origine)',ORIG],
 [8,'Artère auriculaire postérieure (tronc d’origine)',ORIG],[9,'Artère stylomastoïdienne','#f2b632'],[10,'Artère tympanique inférieure','#d6589a'],
 [11,'Artère pharyngienne ascendante (tronc d’origine)',ORIG],[12,'Artère caroticotympanique','#9b59d0'],[13,'Artère carotide interne','#cf3f37'],
 [14,'Artère tympanique antérieure','#e0493c'],[15,'Artère maxillaire (tronc d’origine)',ORIG],[16,'Artère incudostapédienne (branche de la stylomastoïdienne)','#f2b632']],
 {key:'Pastilles de couleur : même couleur que le territoire de l’artère sur le modèle 3D. Pastilles grises : troncs d’origine.',size:[790,795],
  marks:[[1,343,45],[2,742,113],[3,742,163],[4,742,240],[5,742,447],[6,37,620],[7,37,662],[8,37,692],[9,37,735],[10,232,725],[11,232,768],
   [12,737,539],[13,737,587],[14,737,637],[15,738,699],[16,283,342]]});

const PLATES={
 muscles:{panels:[['Face latérale',musclesLat()],['Face médiale',musclesMed()]],
   legend:[['#e8805a','Muscles extrinsèques'],['#4fb57c','Muscles intrinsèques'],['#8aa2b6','Ligaments (extrinsèques)'],['#dde3e9','Cartilage']]},
 vasc:{panels:[['Fig. 7 : artères et veines',FIG7]],legend:[],noAll:true},
 innerv:{panels:[['Fig. 9 : innervation sensitive',FIG9]],legend:[],noAll:true},
 epitymp:{panels:[['Cloisonnement de l’épitympanum',epitymp()]],
   legend:[['#f3a29a','Attique interne'],['#f7c88c','Attique externe'],['#b9a0ee','Poche de Prussak'],['#5f97c4','Cloison, ligaments, plis'],['#f07b3f','Pars flaccida']]},
 temporal:{panels:[['Fig. 1 : vue latérale',FIG1],['Fig. 2 : tympanal retiré',FIG2],['Fig. 3 : partie pétreuse',FIG3]],legend:[],noAll:true,only:true},
 mastoide:{panels:[['Fig. 5 : cellules mastoïdiennes',FIG5]],legend:[],start3d:true},
 paroimed:{panels:[['Fig. 10 : paroi médiale',FIG10]],legend:[],first:true},
 paroipost:{panels:[['Fig. 12 : paroi postérieure',FIG12]],legend:[],first:true},
 osslig:{panels:[['Fig. 17 : articulations, ligaments, muscles',FIG17]],legend:[],start3d:true},
 etages:{panels:[['Fig. 21 B : récessus du tympan',FIG21B],['Cloisonnement de l’épitympanum',EPI_FIG]],legend:[],start3d:true,noAll:true},
 vascom:{panels:[['Fig. 22 : vascularisation',FIG22]],legend:[],start3d:true},
 retroendo:{panels:[['Vue endoscopique',ENDO_RT]],legend:[],start3d:true,btn:'Voir la photo endoscopique'}
};
if(typeof window!=='undefined') window.PLATES=PLATES;
if(typeof module!=='undefined') module.exports=PLATES;
})();
