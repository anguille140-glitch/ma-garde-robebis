"use strict";
{
/* ================= Données de référence ================= */
const CATS=[["chapeau","Chapeau / casquette"],["veste","Veste / manteau"],["haut","Haut"],["body","Body"],["robe","Robe / combi"],["bas","Bas"],["chaussures","Chaussures"],["sac","Sac"],["bijou","Bijou"],["accessoire","Autre accessoire"],["sousvet","Sous-vêtement"]];
// Pièces ajoutées en finition à une tenue (pas la base)
const EXTRA=["chapeau","sac","bijou","accessoire","sousvet"];
const isCore=p=>!EXTRA.includes(p.cat)&&p.cat!=="chaussures";
const CATN=Object.fromEntries(CATS);
const CATP={chapeau:"Chapeaux & casquettes",veste:"Vestes & manteaux",haut:"Hauts",body:"Bodys",robe:"Robes & combis",bas:"Bas",chaussures:"Chaussures",sac:"Sacs",bijou:"Bijoux",accessoire:"Autres accessoires",sousvet:"Sous-vêtements"};
const ORDER=CATS.map(c=>c[0]);
// Sous-types des hauts et des bas : [clé, libellé, style, chaleur, coupe (-1 ajusté, 0 neutre, 1 ample)]
const SUB={
  haut:[["tshirt","T-shirt",2,2,0],["debardeur","Débardeur",2,1,-1],["chemise","Chemise",3,2,0],["pull","Pull / sweat",2,3,1]],
  bas:[["jean","Jean",2,2,0],["droit","Pantalon droit",3,2,0],["large","Pantalon large",3,2,1],["legging","Legging",1,2,-1],["jogging","Jogging",1,2,1],["short","Short",2,1,0],["jupe","Jupe",3,2,0]]};
const SUBI=Object.fromEntries(Object.values(SUB).flat().map(x=>[x[0],x]));
const subLabel=k=>SUBI[k]?.[1]||"";
const fitOf=p=>SUBI[p.sub]?.[4]||0;
function applySub(it,k){if(!SUBI[k]||!SUB[it.cat]?.some(x=>x[0]===k)){delete it.sub;return}it.sub=k;it.level=SUBI[k][2];it.warm=SUBI[k][3]}
const LEVELS=[[1,"Sport"],[2,"Décontracté"],[3,"Intermédiaire"],[4,"Habillé"]];
const WARM=[[1,"Léger"],[2,"Moyen"],[3,"Chaud"]];
const MOTIFS=[["uni","Uni"],["motif","À motif"]];
// occasion: [nom, niveau min, niveau max]
const OCC=[["Quotidien",2,3],["Travail",3,4],["Soirée",3,4],["Rendez-vous",2,4],["Week-end détente",1,2],["Sport",1,1],["Événement chic",4,4]];
// couleurs nommées : [nom, hex, neutre]
const PALETTE=[
["noir","#1b1b1b",1],["anthracite","#3d3d40",1],["gris","#8b8b8e",1],["gris clair","#c9c9cb",1],["blanc","#f4f4f2",1],["écru","#ebe3d1",1],
["beige","#d6c2a0",1],["camel","#b5824c",1],["marron","#5f3b24",1],["marine","#1f2a46",1],["denim","#4a6587",1],["kaki","#6b6b3b",1],
["bleu","#2f5fd0",0],["bleu ciel","#91b9e6",0],["turquoise","#26a5a0",0],["vert","#2f8f4e",0],["vert sapin","#1f4a35",0],["jaune","#efc91b",0],
["moutarde","#c99a1f",0],["orange","#e8732a",0],["rouge","#c62828",0],["bordeaux","#6c1b2b",0],["rose","#f1a0b8",0],["rose vif","#e0407a",0],
["violet","#6b3fa0",0],["lavande","#b8a6dc",0]];

/* ================= Outils ================= */
const $=i=>document.getElementById(i);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rgb=h=>{h=h.replace("#","");if(h.length===3)h=[...h].map(c=>c+c).join("");const n=parseInt(h,16);return[n>>16&255,n>>8&255,n&255]};
const hex=([r,g,b])=>"#"+[r,g,b].map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,"0")).join("");
const dist=(a,b)=>{const rm=(a[0]+b[0])/2,dr=a[0]-b[0],dg=a[1]-b[1],db=a[2]-b[2];return Math.sqrt((2+rm/256)*dr*dr+4*dg*dg+(2+(255-rm)/256)*db*db)};
const PAL=PALETTE.map(([n,h,neu])=>({n,c:rgb(h),neu:!!neu}));
const nameOf=h=>{const c=rgb(h);let best=PAL[0],bd=1e9;for(const p of PAL){const d=dist(c,p.c);if(d<bd){bd=d;best=p}}return best};
const hueOf=h=>{const[r,g,b]=rgb(h).map(v=>v/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;if(!d)return 0;let x=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;return(x*60+360)%360};
const uid=()=>(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const say=t=>{$("msg").textContent=t||""};

/* ================= Stockage (IndexedDB) ================= */
const dbp=new Promise((ok,ko)=>{const r=indexedDB.open("garderobe",1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore("items",{keyPath:"id"});d.createObjectStore("favs",{keyPath:"id"})};r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const tx=async(store,mode,fn)=>{const d=await dbp;return new Promise((ok,ko)=>{const t=d.transaction(store,mode),r=fn(t.objectStore(store));t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>ko(t.error)})};
const getAll=s=>tx(s,"readonly",o=>o.getAll());
const put=(s,v)=>tx(s,"readwrite",o=>o.put(v));
const del=(s,id)=>tx(s,"readwrite",o=>o.delete(id));
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});

let items=[],favs=[],looks=[],filter="tout",anchor=null;
const urls=new Map();
const src=it=>{if(!urls.has(it.id))urls.set(it.id,URL.createObjectURL(it.photo));return urls.get(it.id)};

/* ================= Photos et couleurs ================= */
function loadImg(file){return new Promise((ok,ko)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{ok(i);URL.revokeObjectURL(u)};i.onerror=()=>{ko(new Error("image illisible"));URL.revokeObjectURL(u)};i.src=u})}
async function prepare(file){
  const im=await loadImg(file);
  const s=Math.min(1,1000/Math.max(im.naturalWidth,im.naturalHeight));
  const c=document.createElement("canvas");c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);
  const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
  const photo=await new Promise(r=>c.toBlob(r,"image/jpeg",.82));
  return {photo,...extract(im)};
}
// Couleurs dominantes : on estime le fond à partir des bords, on l'écarte, puis k-moyennes.
function extract(im){
  const sc=96/Math.max(im.naturalWidth,im.naturalHeight),W=Math.max(8,Math.round(im.naturalWidth*sc)),H=Math.max(8,Math.round(im.naturalHeight*sc));
  const c=document.createElement("canvas");c.width=W;c.height=H;
  const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(im,0,0,W,H);
  const d=x.getImageData(0,0,W,H).data,border=[];
  for(let y=0;y<H;y++)for(let i=0;i<W;i++)if(i<3||y<3||i>=W-3||y>=H-3){const k=(y*W+i)*4;border.push([d[k],d[k+1],d[k+2]])}
  const med=ch=>{const v=border.map(p=>p[ch]).sort((a,b)=>a-b);return v[v.length>>1]??255};
  const bg=[med(0),med(1),med(2)];
  // seuil adapté au bruit du fond
  const bd=border.map(p=>dist(p,bg)).sort((a,b)=>a-b),th=Math.max(28,Math.min(70,(bd[Math.floor(bd.length*.95)]||20)*1.6));
  let mask=new Uint8Array(W*H);const inner=[],all=[];let pts=[];
  for(let y=0;y<H;y++)for(let i=0;i<W;i++){const k=(y*W+i)*4,p=[d[k],d[k+1],d[k+2]];all.push(p);
    if(dist(p,bg)>th)mask[y*W+i]=1;
    if(i>W*.1&&y>H*.1&&i<W*.9&&y<H*.9)inner.push(p)}
  // Fond chargé (rideau, parquet, objets autour) : on garde plutôt les couleurs du centre, rares sur les bords.
  const seg=segment(all,W,H);if(seg)mask=seg;
  for(let k=0;k<W*H;k++)if(mask[k])pts.push(all[k]);
  const g=guessCat(mask,W,H);
  if(pts.length<W*H*.005)pts=inner;
  const K=4;let cent=[];for(let j=0;j<K;j++)cent.push(pts[Math.floor((j+.5)*pts.length/K)]||[128,128,128]);
  let lab=new Array(pts.length).fill(0);
  for(let it=0;it<10;it++){
    const sum=cent.map(()=>[0,0,0,0]);
    pts.forEach((p,n)=>{let b=0,bd=1e9;cent.forEach((q,j)=>{const dd=dist(p,q);if(dd<bd){bd=dd;b=j}});lab[n]=b;const s=sum[b];s[0]+=p[0];s[1]+=p[1];s[2]+=p[2];s[3]++});
    cent=cent.map((q,j)=>sum[j][3]?[sum[j][0]/sum[j][3],sum[j][1]/sum[j][3],sum[j][2]/sum[j][3]]:q);
  }
  const cnt=cent.map((_,j)=>lab.filter(l=>l===j).length);
  const out=[];
  cent.map((q,j)=>({q,n:cnt[j]})).sort((a,b)=>b.n-a.n).forEach(({q,n})=>{
    if(n<pts.length*.14||out.length>=3)return;
    if(out.some(o=>nameOf(o).n===nameOf(hex(q)).n||dist(rgb(o),q)<90))return;
    out.push(hex(q));
  });
  return {colors:out.length?out:["#888888"],cat:g.cat,shape:g.f};
}
function segment(P,W,H){
  const K=5,N=P.length,lum=p=>.3*p[0]+.59*p[1]+.11*p[2];
  const order=P.map((p,i)=>[lum(p),i]).sort((a,b)=>a[0]-b[0]);
  let C=[];for(let j=0;j<K;j++)C.push(P[order[Math.floor((j+.5)*N/K)][1]].slice());
  const lab=new Uint8Array(N);
  for(let it=0;it<12;it++){
    const sum=C.map(()=>[0,0,0,0]);
    for(let n=0;n<N;n++){let b=0,bd=1e9;for(let j=0;j<K;j++){const dd=dist(P[n],C[j]);if(dd<bd){bd=dd;b=j}}lab[n]=b;const q=sum[b];q[0]+=P[n][0];q[1]+=P[n][1];q[2]+=P[n][2];q[3]++}
    C=C.map((c,j)=>sum[j][3]?[sum[j][0]/sum[j][3],sum[j][1]/sum[j][3],sum[j][2]/sum[j][3]]:c);
  }
  const cs=new Array(K).fill(0),bs=new Array(K).fill(0);let cn=0,bn=0;
  const isC=(x,y)=>Math.abs(x-W/2)<W*.2&&Math.abs(y-H/2)<H*.2,isB=(x,y)=>x<3||y<3||x>=W-3||y>=H-3;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const l=lab[y*W+x];if(isC(x,y)){cs[l]++;cn++}if(isB(x,y)){bs[l]++;bn++}}
  const keep=cs.map((c,j)=>c/cn>.08&&bs[j]/bn<c/cn*.6);
  if(!keep.some(Boolean))return null;
  let fg=new Uint8Array(N);for(let n=0;n<N;n++)fg[n]=keep[lab[n]]?1:0;
  const sm=new Uint8Array(N);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let c=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<W&&Y<H)c+=fg[Y*W+X]}sm[y*W+x]=c>=5?1:0}
  // on ne garde que la partie reliée au centre de la photo
  const out=new Uint8Array(N),q=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(sm[y*W+x]&&isC(x,y)){out[y*W+x]=1;q.push(y*W+x)}
  while(q.length){const k=q.pop(),x=k%W,y=(k-x)/W;for(const [dx,dy] of[[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=W||Y>=H)continue;const kk=Y*W+X;if(sm[kk]&&!out[kk]){out[kk]=1;q.push(kk)}}}
  let n=0;for(let k=0;k<N;k++)n+=out[k];
  return n>N*.03?out:null;
}
// Devine le type de vêtement d'après sa silhouette sur le fond.
function guessCat(m,W,H){
  let x0=W,x1=-1,y0=H,y1=-1,n=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(m[y*W+x]){n++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  if(n<W*H*.005)return {cat:"haut",f:null};
  const w=x1-x0+1,h=y1-y0+1,ar=h/w;
  const row=r=>Math.min(y1,Math.round(y0+r*(h-1)));
  const width=r=>{const y=row(r);let a=-1,b=-1;for(let x=x0;x<=x1;x++)if(m[y*W+x]){if(a<0)a=x;b=x}return a<0?0:(b-a+1)/w};
  const runs=r=>{const y=row(r),g=Math.max(1.5,w*.045);let k=0,on=false,gap=g;for(let x=x0;x<=x1;x++){if(m[y*W+x]){if(!on&&gap>=g)k++;on=true;gap=0}else{on=false;gap++}}return k};
  let legs=0;for(const r of[.6,.67,.74,.81,.88,.95])if(runs(r)===2)legs++;
  const topSplit=runs(.08)>=2&&runs(.3)>=2;
  const top=Math.max(width(.15),width(.25)),mid=width(.6),low=width(.92);
  // ceinture droite (≈1) pour un bas ; épaules en pente et col (<0,85) pour un haut
  const shoulder=width(.03)/Math.max(.01,width(.2));
  // évasement (bas plus large que les hanches) et resserrement aux chevilles
  const flare=low/Math.max(.01,top),cuff=width(.97)/Math.max(.01,width(.8));
  const sleeveless=width(.04)/Math.max(.01,mid),longSleeve=runs(.6)>=3?1:0;
  const f=[Math.log(ar),top,mid,low,legs/6,n/(w*h),Math.min(1.5,shoulder),topSplit?1:0,Math.min(1.5,sleeveless),Math.min(2,flare),Math.min(1.5,cuff),longSleeve];
  return {cat:rule(),f};
  function rule(){
  if(ar<.8||(topSplit&&legs>=3&&ar<1.6))return "chaussures";
  if(n<W*H*.1)return "bijou";
  if(legs>=3&&ar>.8&&runs(.1)===1&&shoulder>.8)return "bas";
  if(top>mid*1.25)return ar>1.22?"veste":"haut";
  if(ar>1.3&&shoulder>.85&&low<=width(.3)*1.15)return "bas";
  if(ar>1.25&&low>width(.3)*1.15)return "robe";
  if(ar>1.6)return legs>=2||shoulder>.85?"bas":ar>2.2?"robe":"haut";
  return "haut";
  }
}
// Apprentissage : on compare la silhouette aux vêtements déjà classés (et corrigés) de la garde-robe.
const F_LEN=12;
// Sous-type : règles de forme et de couleur, puis ce que la garde-robe a appris.
function guessSub(cat,f,hex){
  if(!SUB[cat])return undefined;
  if(!f)return SUB[cat][0][0];
  const [lar,top,mid,low,legs,,,, sleeveless,flare,cuff,longSleeve]=f;
  if(cat==="haut"){
    if(sleeveless<.85&&top<=mid*1.1)return "debardeur";
    if(longSleeve)return "pull";
    return "tshirt";
  }
  if(lar<.14)return "short";
  if(legs<.3&&flare>1.25&&lar<.45)return "jupe";
  if(flare>1.2)return "large";
  if(flare<.75)return "legging";
  if(cuff<.88)return "jogging";
  const c=rgb(hex||"#888"),hue=hueOf(hex||"#888"),mx=Math.max(...c),mn=Math.min(...c),sat=mx?(mx-mn)/mx:0;
  if(hue>=195&&hue<=235&&sat>.15&&sat<.65&&mx<190)return "jean";
  return "droit";
}
function predictSub(cat,f,hex,guess){
  if(!SUB[cat]||!f)return guess;
  const v=[...f,...rgb(hex||"#888").map(x=>x/255*.6)];
  const known=items.filter(i=>i.cat===cat&&i.sub&&Array.isArray(i.shape)&&i.shape.length===f.length);
  if(known.length<1)return guess;
  const d=known.map(i=>({c:i.sub,d:Math.hypot(...v.map((x,k)=>x-(k<f.length?i.shape[k]:rgb(i.colors[0])[k-f.length]/255*.6)))})).sort((a,b)=>a.d-b.d);
  const votes={};for(const x of d.slice(0,3))if(x.d<.4)votes[x.c]=(votes[x.c]||0)+1/(x.d+.05);
  const best=Object.entries(votes).sort((a,b)=>b[1]-a[1])[0];
  return best?best[0]:guess;
}
function predict(f,guess){
  if(!f)return guess;
  const known=items.filter(i=>Array.isArray(i.shape)&&i.shape.length===f.length);
  if(known.length<2)return guess;
  const d=known.map(i=>({c:i.cat,d:Math.hypot(...f.map((v,k)=>v-i.shape[k]))})).sort((a,b)=>a.d-b.d);
  const votes={};for(const x of d.slice(0,3))if(x.d<.45)votes[x.c]=(votes[x.c]||0)+1/(x.d+.05);
  const best=Object.entries(votes).sort((a,b)=>b[1]-a[1])[0];
  return best?best[0]:guess;
}

/* ================= IA gratuite sur le téléphone ================= */
const AI_ON="gr-ai-on";
const aiOn=()=>{try{return localStorage.getItem(AI_ON)==="1"}catch(e){return false}};
let worker=null,aiState="off",aiLabels=null,loadP=null,reqN=0;const pend=new Map(),prog={};
function aiWorker(){
  if(worker)return worker;
  worker=new Worker("ai-worker.js",{type:"module"});
  worker.onmessage=e=>{const m=e.data;
    if(m.type==="progress"){if(m.p.file&&m.p.total){prog[m.p.file]=[m.p.loaded||0,m.p.total]}aiUI()}
    else if(m.type==="ready"){aiState="ready";pend.get("load")?.ok();pend.delete("load");aiUI()}
    else if(m.type==="emb"){pend.get(m.id)?.ok(m.emb);pend.delete(m.id)}
    else if(m.type==="error"){const k=m.id??"load";pend.get(k)?.ko(new Error(m.msg));pend.delete(k);if(k==="load"){aiState="error";aiUI()}}};
  worker.onerror=()=>{aiState="error";for(const [,p] of pend)p.ko(new Error("IA indisponible"));pend.clear();worker=null;loadP=null;aiUI()};
  return worker;
}
function aiLoad(){
  if(aiState==="ready")return Promise.resolve();
  if(loadP)return loadP;
  aiState="loading";aiUI();
  loadP=Promise.all([
    aiLabels?null:fetch("ai-labels.json").then(r=>r.json()).then(j=>{aiLabels=j}),
    new Promise((ok,ko)=>{pend.set("load",{ok,ko});aiWorker().postMessage({type:"load"})})
  ]).catch(e=>{loadP=null;aiState="error";aiUI();throw e});
  return loadP;
}
async function aiEmbed(blob){await aiLoad();const id=++reqN;return new Promise((ok,ko)=>{pend.set(id,{ok,ko});worker.postMessage({type:"embed",id,blob})})}
const dotp=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s};
// Classe une empreinte : d'abord les vêtements que tu as corrigés (apprentissage), sinon les descriptions.
function aiClassify(emb,selfId){
  const near=items.filter(i=>i.manual&&Array.isArray(i.emb)&&i.id!==selfId).map(i=>({i,c:dotp(emb,i.emb)})).sort((a,b)=>b.c-a.c)[0];
  const sc=aiLabels.classes.map(c=>({c,s:dotp(emb,c.e)})).sort((a,b)=>b.s-a.s);
  let cat=sc[0].c.cat,sub=sc[0].c.sub;
  if(near&&near.c>=.9){cat=near.i.cat;sub=near.i.sub}
  const at={};
  for(const [k,l] of Object.entries(aiLabels.attrs)){const r=l.map(x=>({v:x.v,s:dotp(emb,x.e)})).sort((a,b)=>b.s-a.s);if(r[0].s-r[1].s>.004)at[k]=r[0].v}
  return {cat,sub,at};
}
async function aiAnalyse(it){
  const emb=await aiEmbed(it.photo);
  it.emb=emb.map(x=>Math.round(x*1e4)/1e4);
  if(it.manual)return;
  const auto=!it.nom||it.nom===autoName(it);
  const r=aiClassify(it.emb,it.id);
  it.cat=r.cat;it.level=2;it.warm=it.cat==="veste"?3:2;applySub(it,r.sub);
  if(r.at.level&&!it.sub)it.level=r.at.level;
  if(r.at.warm&&(!it.sub||it.cat==="haut"))it.warm=r.at.warm;
  if(r.at.motif)it.motif=r.at.motif;
  it.ai=1;if(auto)it.nom=autoName(it);
}
function aiUI(){
  const st=$("aiState"),btn=$("aiBtn"),re=$("aiRe"),bar=$("aiProg"),msg=$("aiMsg");if(!st)return;
  const files=Object.values(prog),tot=files.reduce((a,f)=>a+f[1],0),got=files.reduce((a,f)=>a+f[0],0);
  st.textContent=aiOn()?(aiState==="ready"?"· activée":aiState==="loading"?"· chargement…":aiState==="error"?"· erreur":"· activée"):"· désactivée";
  btn.hidden=aiOn()&&aiState!=="error";btn.textContent=aiState==="error"?"Réessayer":"Activer l'IA gratuite";
  re.hidden=!(aiOn()&&aiState==="ready")||!items.length;
  $("aiOff").hidden=!aiOn();
  bar.hidden=aiState!=="loading";if(tot)bar.firstElementChild.style.width=Math.round(got/tot*100)+"%";
  if(aiState==="loading")msg.textContent=tot?`Téléchargement : ${Math.round(got/1e6)} / ${Math.round(tot/1e6)} Mo`:"Préparation…";
  else if(aiState==="error")msg.textContent="Le chargement a échoué (connexion ?). Réessaie, de préférence en Wi-Fi.";
  else if(aiState==="ready")msg.textContent="L'IA reconnaît tes vêtements directement sur le téléphone, gratuitement, même hors ligne.";
  else msg.textContent="";
}
async function aiEnable(){
  try{localStorage.setItem(AI_ON,"1")}catch(e){}
  try{await aiLoad();say("IA activée : tes prochaines photos seront reconnues par l'IA.")}catch(e){say("Le téléchargement de l'IA a échoué. Réessaie, de préférence en Wi-Fi.")}
}
async function aiReanalyse(){
  const todo=items.filter(i=>i.photo);$("aiRe").disabled=true;let n=0,changed=0;
  for(const it of todo){
    $("aiMsg").textContent=`Analyse ${++n} / ${todo.length}…`;
    const before=it.cat+"/"+(it.sub||"");
    try{await aiAnalyse(it);await put("items",it);if(before!==it.cat+"/"+(it.sub||""))changed++}catch(e){$("aiMsg").textContent="Analyse interrompue : "+e.message;break}
  }
  $("aiRe").disabled=false;render();aiUI();
  say(`Garde-robe réanalysée : ${changed} vêtement${changed>1?"s":""} reclassé${changed>1?"s":""}. Ceux que tu avais corrigés n'ont pas été touchés.`);
}

/* ================= Fiche vêtement (ajout / modification) ================= */
let queue=[],editing=null,draft=null;
function chips(el,list,val,multi){
  el.innerHTML=list.map(([k,l])=>`<button type="button" class="chip" data-v="${esc(k)}" aria-pressed="${multi?val.includes(k):String(val)===String(k)}">${esc(l)}</button>`).join("");
}
function drawSheet(){
  chips($("dCat"),CATS,draft.cat);
  $("dSubF").hidden=!SUB[draft.cat];if(SUB[draft.cat])chips($("dSub"),SUB[draft.cat],draft.sub||"");
  chips($("dMotif"),MOTIFS,draft.motif);
  chips($("dLevel"),LEVELS,draft.level);
  chips($("dWarm"),WARM,draft.warm);
  $("dColors").innerHTML=draft.colors.map((h,i)=>`<label class="chip sw"><i style="background:${esc(h)}"></i>${esc(nameOf(h).n)}<input type="color" value="${esc(h)}" data-i="${i}" aria-label="Corriger la couleur"></label>${draft.colors.length>1?`<button type="button" class="chip" data-rm="${i}" aria-label="Retirer cette couleur">×</button>`:""}`).join("")+(draft.colors.length<3?`<label class="chip sw">+ couleur<input type="color" value="#888888" data-i="${draft.colors.length}" aria-label="Ajouter une couleur"></label>`:"");
  $("dSave").disabled=!draft.cat;
  $("dName").placeholder=autoName(draft)||"Rempli automatiquement";
}
function autoName(d){return d.cat?`${d.sub?subLabel(d.sub).split(" /")[0]:d.cat==="accessoire"?"Accessoire":CATN[d.cat].split(" /")[0]} ${nameOf(d.colors[0]).n}${d.motif==="motif"?" à motif":""}`:""}
function openSheet(d,isNew){
  draft=d;editing=isNew?null:d.id;
  $("dImg").src=d._url;$("dName").value=d.nom&&d.nom!==autoName(d)?d.nom:"";
  $("dDel").hidden=$("dLook").hidden=isNew;$("dSkip").hidden=!isNew;
  $("dQueue").textContent=isNew?(queue.length?`Encore ${queue.length} photo${queue.length>1?"s":""} après celle-ci`:"Nouveau vêtement"):"";
  drawSheet();if(!$("dlg").open)$("dlg").showModal();
}
$("dlg").addEventListener("click",e=>{
  const b=e.target.closest("button.chip");if(!b||!draft)return;
  const grp=b.parentElement.id;
  if(b.dataset.rm!==undefined){draft.colors.splice(+b.dataset.rm,1)}
  else if(grp==="dCat"){draft.cat=b.dataset.v;applySub(draft,SUB[draft.cat]?(SUB[draft.cat].some(x=>x[0]===draft.sub)?draft.sub:guessSub(draft.cat,draft.shape,draft.colors[0])):null)}
  else if(grp==="dSub")applySub(draft,b.dataset.v);
  else if(grp==="dMotif")draft.motif=b.dataset.v;
  else if(grp==="dLevel")draft.level=+b.dataset.v;
  else if(grp==="dWarm")draft.warm=+b.dataset.v;
  drawSheet();
});
$("dlg").addEventListener("change",e=>{const i=e.target.dataset.i;if(i===undefined||!draft)return;draft.colors[+i]=e.target.value;drawSheet()});
let newly=[],analysing=false;
async function addFiles(list){
  const fs=[...list].filter(f=>f.type.startsWith("image/")||/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name));
  if(!fs.length)return;
  say(fs.length>1?`Ajout de ${fs.length} vêtements…`:"Ajout du vêtement…");
  const added=[];
  for(const f of fs){
    try{
      const {photo,colors,cat:guess,shape}=await prepare(f);
      const cat=predict(shape,guess);
      const it={id:uid(),photo,colors,cat,shape,motif:colors.length>2?"motif":"uni",level:2,warm:cat==="veste"?3:2,added:Date.now()};
      applySub(it,predictSub(cat,shape,colors[0],guessSub(cat,shape,colors[0])));
      it.nom=autoName(it);await put("items",it);items.unshift(it);added.push(it);
    }catch(e){}
  }
  say(added.length<fs.length?"Une photo n'a pas pu être lue. Essaie avec une photo JPEG ou PNG.":"");
  if(!added.length)return;
  newly=added;anchor=added.length===1?added[0].id:null;$("anchorNote").hidden=true;
  render();tab("looks");scrollTo({top:0});
  if(aiOn()){
    analysing=true;renderNew();$("looks").innerHTML="";
    for(const it of added){try{await aiAnalyse(it);await put("items",it)}catch(e){say("L'IA n'a pas pu analyser la photo ("+e.message+") : type deviné d'après la forme.");break}}
    analysing=false;render();
  }
  renderNew();generate();
}
function renderNew(){
  const box=$("newBox");
  if(!newly.length){box.hidden=true;return}
  box.hidden=false;
  if(analysing){box.innerHTML=`<p class="newT">L'IA reconnaît ${newly.length>1?"tes vêtements":"ton vêtement"}…</p>`+newly.map(it=>`<div class="newI"><img src="${src(it)}" alt=""><div class="meta">${aiState==="ready"?"Analyse en cours…":"Chargement de l'IA…"}</div></div>`).join("");return}
  const invite=!aiOn()?`<div class="invite"><b>Pour une reconnaissance bien plus fiable</b><span class="meta">Active l'IA gratuite : elle tourne sur ton téléphone, sans compte. Environ 90 Mo à télécharger une seule fois, de préférence en Wi-Fi.</span><button type="button" class="btn" id="aiInvite">Activer l'IA gratuite</button></div>`:"";
  box.innerHTML=invite+`<p class="newT">${newly.length>1?newly.length+" vêtements ajoutés":"Ajouté à ta garde-robe"}${anchor?" · tenues avec cette pièce":""}</p>`+newly.map(it=>`<div class="newI"><img src="${src(it)}" alt=""><div><b>${esc(it.nom)}</b><div class="meta">Pas le bon type ? Touche le bon :</div><div class="chips">${CATS.map(([k,l])=>`<button type="button" class="chip sm" data-nid="${esc(it.id)}" data-nc="${k}" aria-pressed="${it.cat===k}">${esc(l.split(" /")[0])}</button>`).join("")}</div>${SUB[it.cat]?`<div class="meta" style="margin-top:8px">Plus précisément :</div><div class="chips">${SUB[it.cat].map(([k,l])=>`<button type="button" class="chip sm" data-nid="${esc(it.id)}" data-nsub="${k}" aria-pressed="${it.sub===k}">${esc(l)}</button>`).join("")}</div>`:""}</div></div>`).join("")+(anchor?`<button type="button" class="chip" id="allLooks">Tenues avec toute ma garde-robe</button>`:"");
}
$("newBox").addEventListener("click",async e=>{
  if(e.target.id==="allLooks"){anchor=null;newly=[];renderNew();generate();return}
  if(e.target.id==="aiInvite"){e.target.disabled=true;e.target.textContent="Téléchargement…";tab("closet");$("aiBox").open=true;$("aiBox").scrollIntoView({block:"center"});await aiEnable();return}
  const b=e.target.closest("[data-nc],[data-nsub]");if(!b)return;
  const it=items.find(i=>i.id===b.dataset.nid);if(!it)return;
  const auto=it.nom===autoName(it);
  it.manual=1;
  if(b.dataset.nsub){applySub(it,b.dataset.nsub)}
  else{it.cat=b.dataset.nc;it.warm=it.cat==="veste"?3:2;it.level=2;applySub(it,SUB[it.cat]?predictSub(it.cat,it.shape,it.colors[0],guessSub(it.cat,it.shape,it.colors[0])):null)}
  if(auto)it.nom=autoName(it);
  newly=newly.map(x=>x.id===it.id?it:x);
  render();renderNew();generate();put("items",it).catch(()=>say("Modification non enregistrée."));
});
async function nextInQueue(){
  if(!queue.length){if($("dlg").open)$("dlg").close();return}
  const f=queue.shift();
  try{
    const {photo,colors}=await prepare(f);
    openSheet({id:uid(),photo,colors,cat:"",motif:colors.length>2?"motif":"uni",level:2,warm:2,added:Date.now(),_url:URL.createObjectURL(photo)},true);
  }catch(e){say("Une photo n'a pas pu être lue. Essaie avec une photo JPEG ou PNG.");nextInQueue()}
}

$("dlgForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!draft||!draft.cat)return;
  const {_url,...it}=draft;it.nom=$("dName").value.trim().slice(0,60)||autoName(draft);
  const old=items.find(x=>x.id===it.id);if(old&&(old.cat!==it.cat||old.sub!==it.sub))it.manual=1;
  try{await put("items",it)}catch(err){say("Impossible d'enregistrer : la mémoire du téléphone est peut-être pleine.");return}
  const i=items.findIndex(x=>x.id===it.id);if(i>=0)items[i]=it;else items.unshift(it);
  if(_url){urls.set(it.id,_url)}
  render();
  if(editing){$("dlg").close();draft=null}else nextInQueue();
});
$("dSkip").onclick=()=>{if(draft&&draft._url)URL.revokeObjectURL(draft._url);nextInQueue()};
$("dDel").onclick=async()=>{
  const id=editing;$("dlg").close();if(!id)return;
  items=items.filter(x=>x.id!==id);if(urls.has(id)){URL.revokeObjectURL(urls.get(id));urls.delete(id)}
  render();renderLooks();try{await del("items",id)}catch(e){}
};
$("dLook").onclick=()=>{
  const it=items.find(x=>x.id===editing);$("dlg").close();if(!it)return;
  anchor=it.id;const n=$("anchorNote");n.hidden=false;n.textContent="Tenues autour de : "+it.nom+" ";
  const x=document.createElement("button");x.className="chip";x.type="button";x.textContent="Retirer";
  x.onclick=()=>{anchor=null;n.hidden=true};n.append(x);
  tab("looks");generate();
};
$("dlg").addEventListener("close",()=>{if(!editing&&queue.length===0)draft=null;queue.length&&!$("dlg").open&&(queue=[])});

/* ================= Moteur de tenues ================= */
const colorInfo=it=>{const h=it.colors[0]||"#888",p=nameOf(h);return{n:p.n,neu:p.neu,hue:hueOf(h),hex:h}};
function harmony(pieces){
  const main=pieces.filter(p=>!EXTRA.includes(p.cat));
  const ci=main.map(colorInfo);
  const fam=[...new Map(ci.filter(c=>!c.neu).map(c=>[c.n,c])).values()];
  if(fam.length===0){
    const ns=new Set(ci.map(c=>c.n));
    return ns.size===1?{s:2,t:`Total look ${[...ns][0]}`,w:`Une seule couleur de la tête aux pieds : simple, net et très efficace.`}
      :{s:2.5,t:"Base neutre",w:`Que des couleurs neutres (${[...ns].join(", ")}) : une tenue intemporelle qui ne rate jamais.`};
  }
  if(fam.length===1){
    const n=fam[0].n,k=ci.filter(c=>c.n===n).length;
    return k>1?{s:2.5,t:`Camaïeu de ${n}`,w:`Le ${n} est repris sur plusieurs pièces et les neutres l'équilibrent : c'est cohérent et réfléchi.`}
      :{s:3,t:`Touche de ${n}`,w:`Une base neutre avec une seule pièce ${n} qui attire le regard : la règle d'or pour avoir du style sans en faire trop.`};
  }
  if(fam.length===2){
    let d=Math.abs(fam[0].hue-fam[1].hue);d=Math.min(d,360-d);
    if(d<=40)return{s:2,t:`${fam[0].n} et ${fam[1].n}`,w:`Deux couleurs voisines (${fam[0].n} et ${fam[1].n}) : un accord doux et harmonieux.`};
    if(d>=150)return{s:1.5,t:`Contraste ${fam[0].n} / ${fam[1].n}`,w:`Deux couleurs complémentaires : un contraste assumé, à porter avec assurance.`};
    return{s:-2.5,t:"",w:""};
  }
  return{s:-5,t:"",w:""};
}
function score(pieces,occ,meteo){
  let s=0;const why=[];
  const h=harmony(pieces);s+=h.s;if(h.w)why.push(h.w);
  const motifs=pieces.filter(p=>p.motif==="motif"&&isCore(p)).length;
  if(motifs>=2)s-=6;else if(motifs===1){s+=.4;why.push("Une seule pièce à motif, le reste reste calme.")}
  const lv=pieces.filter(p=>!EXTRA.includes(p.cat)).map(p=>p.level),spread=Math.max(...lv)-Math.min(...lv);
  if(spread>=2)s-=4;else if(spread===0)s+=.8;
  for(const p of pieces){const d=p.level<occ[1]?occ[1]-p.level:p.level>occ[2]?p.level-occ[2]:0;s-=d*2.2}
  for(const p of pieces){
    if(!isCore(p))continue;
    if(meteo==="chaud"&&p.warm===3)s-=4;
    if(meteo==="chaud"&&p.cat==="veste")s-=2;
    if((meteo==="froid")&&p.warm===1&&p.cat!=="veste")s-=1.2;
  }
  {const t=pieces.find(p=>p.cat==="haut"||p.cat==="body"),b=pieces.find(p=>p.cat==="bas"),hasV=pieces.some(p=>p.cat==="veste");
   if(t&&b){const ft=fitOf(t),fb=fitOf(b);
     if(ft===1&&fb===1)s-=1.2;
     if(ft*fb===-1){s+=.6;why.push(fb===1?`${subLabel(b.sub)} avec un haut près du corps : la silhouette est équilibrée.`:`Haut ample sur un bas ajusté : la silhouette est équilibrée.`)}
     if((b.sub==="jogging"||b.sub==="legging")&&t.sub==="chemise")s-=2.5;
     if(b.sub==="legging"&&t.sub==="debardeur"&&occ[0]!=="Sport")s-=1;
     if(b.sub==="jean"&&t.sub==="chemise")s+=.4;}
   for(const p of pieces){
     if(meteo==="froid"&&p.sub==="short")s-=3;
     if(meteo==="froid"&&p.sub==="debardeur"&&!hasV)s-=2.5;
     if(meteo==="chaud"&&p.sub==="pull")s-=2;
   }}
  const top=pieces.find(p=>p.cat==="haut"||p.cat==="body"),bot=pieces.find(p=>p.cat==="bas");
  if(top&&bot){const a=rgb(top.colors[0]),b=rgb(bot.colors[0]);const l=c=>.3*c[0]+.59*c[1]+.11*c[2];
    const dl=Math.abs(l(a)-l(b));if(dl<18&&colorInfo(top).n!==colorInfo(bot).n)s-=1.2;}
  return{s,why,title:h.t};
}
// Finitions : on ajoute à une tenue le meilleur chapeau, sac, bijou, accessoire et sous-vêtement, seulement s'ils l'améliorent.
const lum=h=>{const c=rgb(h);return .3*c[0]+.59*c[1]+.11*c[2]};
function extraScore(it,ps,occ,meteo,usedX){
  const d=it.cat==="sousvet"?0:it.level<occ[1]?occ[1]-it.level:it.level>occ[2]?it.level-occ[2]:0;if(d>1)return -9;
  let s=-d*(it.cat==="chapeau"?2.2:.4)-(usedX.get(it.id)||0)*.6;
  const c=colorInfo(it),body=ps.filter(p=>!EXTRA.includes(p.cat)),names=body.map(p=>colorInfo(p).n),pops=body.map(colorInfo).filter(x=>!x.neu);
  if(it.cat==="sousvet"){
    const top=ps.find(p=>p.cat==="robe")||ps.find(p=>p.cat==="body")||ps.find(p=>p.cat==="haut");
    if(top&&lum(top.colors[0])>170){s+=["beige","écru","camel"].includes(c.n)?2.5:c.n==="blanc"?1:c.n==="noir"?-4:-2.5}
    else s+=c.n==="noir"||names.includes(c.n)?1.5:c.neu?.8:0;
    return s;
  }
  if(c.neu||names.includes(c.n))s+=1;else if(!pops.length)s+=.6;else s-=1.5;
  if(it.motif==="motif"&&body.some(p=>p.motif==="motif"))s-=3;
  if(it.cat==="chapeau"&&meteo==="pluie")s-=.5;
  return s+Math.random()*.5;
}
function addExtras(ps,occ,meteo,usedX){
  const out=[...ps];
  for(const cat of EXTRA){
    let best=null,bs=.6;
    if(anchor){const a=items.find(i=>i.id===anchor);if(a&&a.cat===cat){out.push(a);continue}}
    for(const it of items)if(it.cat===cat){const v=extraScore(it,out,occ,meteo,usedX);if(v>bs){bs=v;best=it}}
    if(best){out.push(best);usedX.set(best.id,(usedX.get(best.id)||0)+1)}
  }
  return out;
}
const SUBTIPS={jean:"Un jean brut ou foncé fait plus soigné qu'un jean délavé.",large:"Avec un pantalon large, rentre le haut pour marquer la taille.",legging:"Avec un legging, un haut un peu long qui couvre les hanches est plus élégant.",jogging:"Un jogging se porte avec des baskets propres : c'est ce qui le rend stylé.",droit:"Le pantalon droit doit tomber juste sur la chaussure.",chemise:"Ouvre le dernier bouton du col et retrousse les manches pour un côté plus naturel.",debardeur:"Un débardeur se porte bien avec une chemise ouverte par-dessus.",short:"Avec un short, garde des chaussures simples et légères.",jupe:"Accorde la longueur de la jupe avec la hauteur des chaussures."};
const TIPS={
  base:["Vérifie que tout est bien repassé : une tenue simple devient élégante quand elle est impeccable.","Accorde la couleur de ta ceinture à celle de tes chaussures."],
  hautbas:["Rentre légèrement le haut devant (le « french tuck ») pour marquer la taille.","Retrousse un peu les manches : ça donne tout de suite un côté plus naturel.","Si le bas est ample, garde un haut près du corps, et inversement."],
  robe:["Marque la taille avec une ceinture pour structurer la silhouette.","Des bijoux discrets suffisent : la robe fait déjà la tenue."],
  veste:["Porte la veste ouverte pour allonger la silhouette.","Pose la veste sur les épaules pour un effet plus soigné."],
  chaussures:["Des chaussures propres changent tout : un petit coup de chiffon avant de sortir.","Un ourlet qui tombe juste sur la chaussure, ou un léger revers, et c'est parfait."],
};
function tipFor(ps){const t=[...TIPS.base];for(const p of ps)if(SUBTIPS[p.sub])t.push(SUBTIPS[p.sub],SUBTIPS[p.sub]);
  if(ps.some(p=>p.cat==="body"))t.push("Le body reste parfaitement rentré : idéal avec un bas taille haute.","Avec un body, la taille est nette : tu peux ajouter une ceinture sans plis.");
  if(ps.some(p=>p.cat==="sousvet"))t.push("Sous un haut clair, un sous-vêtement couleur chair reste invisible, bien plus que du blanc.");
  if(ps.some(p=>p.cat==="bijou"))t.push("Un seul bijou visible suffit souvent : laisse-le respirer.");
  if(ps.some(p=>p.cat==="sac"))t.push("Le sac reprend une couleur de la tenue : c'est ce qui la rend cohérente.");
  if(ps.some(p=>p.cat==="chapeau"))t.push("Le chapeau ou la casquette termine la silhouette : garde le reste simple.");if(ps.some(p=>p.cat==="robe"))t.push(...TIPS.robe,...TIPS.robe);if(ps.some(p=>p.cat==="haut")&&ps.some(p=>p.cat==="bas"))t.push(...TIPS.hautbas,...TIPS.hautbas);if(ps.some(p=>p.cat==="veste"))t.push(...TIPS.veste);if(ps.some(p=>p.cat==="chaussures"))t.push(...TIPS.chaussures);return pick(t)}
const TITLES={"Quotidien":"au quotidien","Travail":"pour le bureau","Soirée":"pour la soirée","Rendez-vous":"pour un rendez-vous","Week-end détente":"du week-end","Sport":"sport","Événement chic":"chic"};

function generate(){
  const occ=OCC.find(o=>o[0]===$("occ").value)||OCC[0],meteo=$("meteo").value,n=+$("count").value;
  const by=c=>items.filter(i=>i.cat===c);
  const near=list=>list.filter(p=>(p.level>=occ[1]-1&&p.level<=occ[2]+1));
  const byTop=()=>[...by("haut"),...by("body")];
  let tops=near(byTop()),bots=near(by("bas")),robes=near(by("robe")),shoes=near(by("chaussures")),vestes=near(by("veste"));
  if(!((tops.length&&bots.length)||robes.length)){
    tops=byTop();bots=by("bas");robes=by("robe");
    if(!((tops.length&&bots.length)||robes.length)){const miss=!tops.length&&!bots.length?"un haut et un bas":!tops.length?"un haut":"un bas";$("looks").innerHTML=`<div class="empty"><h2>Encore une photo !</h2><p>Pour créer une tenue, il manque ${miss} (ou une robe). Prends-le en photo et les tenues apparaîtront ici.</p></div>`;return}
  }
  if(!shoes.length)shoes=by("chaussures");
  if(!vestes.length)vestes=by("veste");
  if(meteo==="chaud")vestes=[];
  const needVeste=(meteo==="froid"||meteo==="pluie")&&vestes.length>0;
  const vOpts=needVeste?vestes:[null,...vestes];
  const sOpts=shoes.length?shoes:[null];
  const bases=[...tops.flatMap(t=>bots.map(b=>[t,b])),...robes.map(r=>[r])];
  let combos=[];
  for(const b of bases)for(const s of sOpts)for(const v of vOpts){combos.push([...b,s,v].filter(Boolean))}
  const anc=items.find(i=>i.id===anchor);
  if(anc&&!EXTRA.includes(anc.cat))combos=combos.filter(c=>c.some(p=>p.id===anchor));
  if(combos.length>40000){for(let i=combos.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[combos[i],combos[j]]=[combos[j],combos[i]]}combos.length=40000}
  const scored=combos.map(ps=>{const r=score(ps,occ,meteo);return{ps,...r,k:r.s+Math.random()*1.3}}).sort((a,b)=>b.k-a.k);
  const chosen=[],used=new Map();
  for(const c of scored){
    if(chosen.length>=n)break;
    if(c.s<-1.5)break;
    const core=c.ps.filter(isCore);
    const free=core.filter(p=>p.id!==anchor);
    if(chosen.some(o=>free.filter(p=>o.ps.includes(p)).length>=Math.max(1,Math.min(2,free.length))))continue;
    if(core.some(p=>(used.get(p.id)||0)>=(anchor===p.id?99:2)))continue;
    chosen.push(c);core.forEach(p=>used.set(p.id,(used.get(p.id)||0)+1));
  }
  const usedX=new Map();for(const c of chosen)c.ps=addExtras(c.ps,occ,meteo,usedX);
  const seen={},ALT=["Neutre et efficace","Sobre et soigné","Intemporel","Simple et juste","Classique revisité"];
  const ttl=t=>{t=t||"Tenue";seen[t]=(seen[t]||0)+1;return seen[t]===1?t:t==="Base neutre"?ALT[(seen[t]-2)%ALT.length]:t+" · version "+seen[t]};
  looks=chosen.map(c=>({id:uid(),pieces:c.ps.map(p=>p.id),titre:ttl(c.title)+" "+TITLES[occ[0]],pourquoi:c.why.slice(0,2).join(" "),astuce:tipFor(c.ps),occ:occ[0]}));
  say("");
  if(!looks.length){$("looks").innerHTML=`<div class="empty"><h2>Pas de tenue réussie possible</h2><p>Avec tes pièces actuelles, rien ne colle assez bien pour cette occasion. Ajoute des basiques neutres (jean, t-shirt blanc, pull gris, baskets blanches) ou change d'occasion.</p></div>`;return}
  if(looks.length<n&&!anchor)say(`Seulement ${looks.length} tenue${looks.length>1?"s":""} vraiment réussie${looks.length>1?"s":""} avec tes pièces actuelles. Des basiques neutres (jean, t-shirt blanc, pull gris, baskets blanches) en débloqueraient d'autres.`);
  renderLooks();$("genBtn").textContent="Créer d'autres tenues";
}

/* ================= Affichage ================= */
function card(it){
  return `<button class="item" data-id="${esc(it.id)}"><img src="${src(it)}" alt="${esc(it.nom)}" loading="lazy"><div class="cap"><b>${esc(it.nom)}</b><span>${esc(CATN[it.cat])}${it.sub?" · "+esc(subLabel(it.sub)):""}</span><div class="dots">${it.colors.map(c=>`<i style="background:${esc(c)}"></i>`).join("")}</div></div></button>`;
}
function render(){
  $("nItems").textContent=items.length?"· "+items.length:"";
  $("nFavs").textContent=favs.length?"· "+favs.length:"";
  const cnt={};items.forEach(i=>cnt[i.cat]=(cnt[i.cat]||0)+1);
  if(filter!=="tout"&&!cnt[filter])filter="tout";
  $("filters").innerHTML=items.length?[["tout","Tout"],...CATS.filter(c=>cnt[c[0]]).map(([k])=>[k,CATP[k]])].map(([k,l])=>`<button class="chip" data-f="${k}" aria-pressed="${filter===k}">${l}${k!=="tout"?" "+cnt[k]:""}</button>`).join(""):"";
  $("grid").innerHTML=items.filter(i=>filter==="tout"||i.cat===filter).sort((a,b)=>ORDER.indexOf(a.cat)-ORDER.indexOf(b.cat)||b.added-a.added).map(card).join("");
  $("empty").hidden=items.length>0;
  aiUI();
  renderFavs();
}
const key=l=>[...l.pieces].sort().join("|");
function lookHTML(l,isFav){
  const ps=l.pieces.map(id=>items.find(i=>i.id===id)).filter(Boolean).sort((a,b)=>ORDER.indexOf(a.cat)-ORDER.indexOf(b.cat));
  const saved=favs.some(f=>f.key===key(l));
  return `<article class="look"><div class="board">${ps.map(p=>`<figure><img src="${src(p)}" alt="${esc(p.nom)}"><figcaption>${esc(p.nom)}</figcaption></figure>`).join("")||'<p class="note">Les pièces de cette tenue ont été supprimées.</p>'}</div>
  <h3>${esc(l.titre)}</h3><p>${esc(l.pourquoi)}</p>${l.astuce?`<p class="tip">${esc(l.astuce)}</p>`:""}
  <div class="row">${isFav?`<button class="btn ghost danger" data-unfav="${esc(l.id)}">Retirer</button>`:`<button class="btn${saved?" ghost":""}" data-fav="${esc(l.id)}"${saved?" disabled":""}>${saved?"Gardée":"Garder"}</button>`}</div></article>`;
}
function renderLooks(){$("looks").innerHTML=looks.map(l=>lookHTML(l,false)).join("")}
function renderFavs(){$("favs").innerHTML=favs.slice().sort((a,b)=>b.saved-a.saved).map(l=>lookHTML(l,true)).join("");$("favEmpty").hidden=favs.length>0}

function tab(name){
  for(const t of["closet","looks","favs"]){$("t-"+t).setAttribute("aria-selected",t===name);$("s-"+t).hidden=t!==name}
  try{localStorage.setItem("gr-tab",name)}catch(e){}
}
for(const t of["closet","looks","favs"])$("t-"+t).onclick=()=>tab(t);

/* ================= Événements ================= */
$("occ").innerHTML=OCC.map(o=>`<option>${o[0]}</option>`).join("");
{const m=new Date().getMonth();$("meteo").value=m<=1||m===11?"froid":m>=5&&m<=7?"chaud":"doux";
 try{const o=JSON.parse(localStorage.getItem("gr-opts")||"{}");for(const k of["occ","meteo","count"])if(o[k])$(k).value=o[k]}catch(e){}
 for(const k of["occ","meteo","count"])$(k).addEventListener("change",()=>{try{localStorage.setItem("gr-opts",JSON.stringify({occ:$("occ").value,meteo:$("meteo").value,count:$("count").value}))}catch(e){}})}
for(const i of["cam","file"])$(i).onchange=e=>{addFiles(e.target.files);e.target.value=""};
document.addEventListener("dragover",e=>e.preventDefault());
document.addEventListener("drop",e=>{e.preventDefault();addFiles(e.dataTransfer.files)});
$("filters").onclick=e=>{const b=e.target.closest("[data-f]");if(b){filter=b.dataset.f;render()}};
$("grid").onclick=e=>{
  const b=e.target.closest(".item");if(!b)return;const it=items.find(i=>i.id===b.dataset.id);if(!it)return;
  openSheet({...it,colors:[...it.colors],_url:src(it)},false);
};
$("genForm").onsubmit=e=>{e.preventDefault();generate()};
document.addEventListener("click",async e=>{
  const f=e.target.closest("[data-fav]"),u=e.target.closest("[data-unfav]");
  if(f){const l=looks.find(x=>x.id===f.dataset.fav);if(!l)return;const fav={...l,key:key(l),saved:Date.now()};favs.push(fav);render();renderLooks();put("favs",fav).catch(()=>say("Favori non enregistré."))}
  if(u){const id=u.dataset.unfav;favs=favs.filter(x=>x.id!==id);render();renderLooks();del("favs",id).catch(()=>{})}
});

/* ---- Sauvegarde ---- */
const b64=blob=>new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(blob)});
$("exportBtn").onclick=async()=>{
  $("exportBtn").disabled=true;
  try{
    const data={app:"garde-robe",version:1,date:new Date().toISOString(),items:await Promise.all(items.map(async i=>({...i,photo:await b64(i.photo)}))),favs};
    const blob=new Blob([JSON.stringify(data)],{type:"application/json"}),a=document.createElement("a");
    const d=new Date();a.href=URL.createObjectURL(blob);a.download=`garde-robe-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}.json`;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    say("Sauvegarde téléchargée. Garde ce fichier en lieu sûr (Drive, e-mail…).");
  }catch(e){say("La sauvegarde a échoué.")}
  $("exportBtn").disabled=false;
};
$("importFile").onchange=async e=>{
  const f=e.target.files[0];e.target.value="";if(!f)return;
  try{
    const data=JSON.parse(await f.text());if(data.app!=="garde-robe")throw new Error();
    let n=0;
    for(const i of data.items||[]){
      if(!i.id||!i.photo||!ORDER.includes(i.cat))continue;
      const bin=atob(String(i.photo).split(",")[1]||""),arr=new Uint8Array(bin.length);for(let k=0;k<bin.length;k++)arr[k]=bin.charCodeAt(k);
      const it={...i,photo:new Blob([arr],{type:"image/jpeg"}),colors:(i.colors||[]).filter(c=>/^#[0-9a-f]{6}$/i.test(c))};
      if(!it.colors.length)it.colors=["#888888"];
      await put("items",it);n++;
    }
    for(const l of data.favs||[])if(l.id&&Array.isArray(l.pieces))await put("favs",l);
    await load();say(`${n} vêtement${n>1?"s":""} restauré${n>1?"s":""}.`);
  }catch(err){say("Ce fichier n'est pas une sauvegarde de Ma garde-robe.")}
};

/* ================= Démarrage ================= */
async function load(){
  try{items=await getAll("items");favs=await getAll("favs")}catch(e){say("Le stockage n'est pas disponible dans ce navigateur (navigation privée ?) : rien ne sera gardé.")}
  render();
  // silhouettes des vêtements ajoutés avant l'apprentissage
  for(const it of items.filter(i=>(!i.shape||i.shape.length!==F_LEN)&&i.photo)){
    try{const im=await loadImg(it.photo);const g=extract(im);it.shape=g.shape||[];if(SUB[it.cat]&&!it.sub)it.sub=guessSub(it.cat,g.shape,it.colors[0]);await put("items",it)}catch(e){}
  }
}
try{const t=localStorage.getItem("gr-tab");if(t)tab(t)}catch(e){}
$("aiBtn").onclick=aiEnable;$("aiRe").onclick=aiReanalyse;
$("aiOff").onclick=()=>{try{localStorage.removeItem(AI_ON)}catch(e){}if(worker){worker.terminate();worker=null}aiState="off";loadP=null;aiUI();say("IA désactivée : l'appli devine d'après la forme.")};
aiUI();if(aiOn())aiLoad().catch(()=>{});
// Ancienne version avec IA : on efface la clé API restée sur le téléphone.
try{localStorage.removeItem("gr-claude-key")}catch(e){}
load();
if("serviceWorker" in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
}
