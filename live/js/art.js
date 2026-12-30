// Pictures: photographs of Argentine football from img/, the clubs' badges, and real players whose shirt is dyed in the colours of any club.
{
const esc=U.esc, BASE=window.IMG||'img/', W=840, H=1092, FONT='"Big Shoulders Display",Impact,sans-serif', LINE='#0e2a3d';

// ---------- the shirts ----------
// number and its outline, and the trim of neck and sleeves, when they are not simply white and the second colour
const DETAIL={ATU:{ink:'#10161c',out:'#fff'},RAC:{ink:'#10161c',out:'#fff'},BAN:{ink:'#10161c',out:'#fff'},BAR:{ink:'#10161c',out:'#fff'},EST:{ink:'#10161c',out:'#fff'},INS:{ink:'#10161c',out:'#fff'},UNI:{ink:'#10161c',out:'#fff'},BEL:{ink:'#10161c',out:'#5fb4e5'},BOC:{trim:'#f7c600',out:'#0b3a82'},CCO:{ink:'#d3202b',out:'#fff',trim:'#16181b'},DYJ:{ink:'#0d7a43',out:'#f5d000'},MAD:{out:'#16181b',trim:'#16181b'},RIE:{out:'#16181b'},GLP:{out:'#16305f',trim:'#16305f'},GME:{ink:'#d3202b',out:'#fff',trim:'#16181b'},HUR:{ink:'#d3202b',out:'#fff'},NOB:{out:'#16181b',trim:'#16181b'},PLA:{out:'#6b3f23'},RIV:{ink:'#10161c',out:'#fff',trim:'#d8202c'},CEN:{out:'#123f8c',trim:'#123f8c'},SLO:{out:'#17346e',trim:'#17346e'},TAL:{ink:'#d3202b',out:'#fff',trim:'#14264d'},TIG:{out:'#1b438f'},VEL:{ink:'#1b438f',out:'#fff'}};
const poly=(g,a)=>{ g.beginPath(); a.forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](x,y)); };
// ---------- the men ----------
// Real people seen from behind, all at one scale. at: photo points -> picture; cx, y, k, turn: where the back of the shirt is; neck, sl(eeves) and
// cuff in photo points; lean: how the sleeves hang; cm: how much of a body the picture shows, up: cm of hair above the head
const MEN=Object.fromEntries(Object.entries({
  fade:{at:[.888,110,20],cx:413,y:366,k:.94,turn:0,cm:84,neck:[[400,410],[470,428],[540,434],[620,430],[700,414]],sl:[[[140,470],[300,470],[322,820],[250,850],[140,850]],[[860,470],[1010,600],[1010,850],[850,835],[842,800]]],cuff:[[[150,812],[205,832],[262,836]],[[862,832],[930,828],[1003,812]]],lean:[.2,-.16]},
  broad:{at:[.758,-30,60],cx:348,y:434,k:1,turn:.03,cm:73,neck:[[384,606],[450,632],[540,640],[640,652]],sl:[[[30,860],[95,800],[96,1270],[30,1260]],[[770,720],[900,800],[990,1350],[735,1410],[690,1080]]],cuff:[[[36,1212],[66,1244],[98,1264]],[[734,1398],[860,1372],[986,1338]]],lean:[.06,-.18]},
  crop:{at:[.926,130,60],cx:409,y:432,k:.96,turn:0,cm:73,neck:[[440,508],[510,522],[600,520],[700,508]],sl:[[[130,900],[250,600],[312,600],[322,1150],[130,1150]],[[880,600],[960,800],[1060,1190],[832,1190],[832,700]]],cuff:[[[132,1092],[220,1132],[316,1144]],[[834,1182],[940,1176],[1054,1158]]],lean:[.24,-.2]},
  strong:{at:[.895,100,90],cx:470,y:348,k:1.06,turn:.02,cm:86,neck:[[486,470],[590,438],[694,462]],sl:[[[40,900],[240,620],[312,680],[322,1000],[220,1500],[40,1500]],[[920,540],[1060,600],[1060,1500],[930,1300],[930,860]]],cuff:[],lean:[.12,-.5]},
  bun:{at:[.941,45,220],cx:372,y:470,k:.98,turn:.09,cm:75,up:4,neck:[[425,715],[520,735],[650,775]],sl:[[[40,1000],[130,840],[180,860],[175,1400],[40,1400]],[[800,880],[880,900],[940,1400],[740,1400],[745,1080]]],cuff:[],lean:[.06,-.14]}
}).map(([key,m])=>{ const [s,x,y]=m.at, p=l=>l.map(([a,b])=>[(a-x)*s,(b-y)*s]); return [key,{...m,key,neck:p(m.neck),sl:m.sl.map(p),cuff:m.cuff.map(p)}] }));
const LOOKS={slim:['crop','fade'],athletic:['fade','crop'],stocky:['strong','broad'],powerful:['fade','broad','strong']};
// always the same man for the same body
const look=b=>{ const l=LOOKS[b?.build]||LOOKS.athletic; return l[b?U.hash([b.h,b.w,b.foot,b.weak].join())%l.length:0] };
// the design of the shirt seen from behind, flat; the folds of the real cloth come on top
function dye(g,c,name,num,m) {
  const d={ink:'#fff',out:LINE,trim:c.c2,...DETAIL[c.id]}, lift=x=>x==='#16181b'||x==='#10161c'?'#24272c':x, a=lift(c.c1), b=lift(c.c2), back=()=>{ g.save(); g.translate(m.cx,m.y); g.rotate(m.turn); g.scale(m.k,m.k) };
  const bars=(cx,w,n)=>{ for(let i=-n;i<=n;i++)if(i%2)g.fillRect(cx+(i-.5)*w,-900,w,2600) };
  g.fillStyle=a; g.fillRect(0,0,W,H); g.fillStyle=b; back();        // measured from the middle of the neck
  if(c.pat==='stripes') bars(0,66,10);
  if(c.pat==='hoop') g.fillRect(-900,236,1800,176);
  if(c.pat==='halves') g.fillRect(0,-900,900,2600);
  if(c.pat==='sash') { poly(g,[[148,-40],[298,40],[-156,850],[-358,850]]); g.fill(); }
  if(c.pat==='vee') { poly(g,[[-242,20],[-118,-14],[0,280],[118,-14],[242,20],[0,530]]); g.fill(); }
  g.restore();
  if(c.pat!=='halves'&&c.pat!=='hoop')m.sl.forEach((s,i)=>{ g.save(); poly(g,s); g.clip(); g.fillStyle=a; g.fillRect(0,0,W,H); if(c.pat==='stripes'){ g.fillStyle=b; g.translate(...s[1]); g.rotate(m.lean[i]); bars(0,56,8) } g.restore() });
  // neck and sleeve ends
  g.lineCap='butt'; g.lineJoin='round'; g.strokeStyle=lift(d.trim); g.lineWidth=m.key==='strong'?70:26; poly(g,m.neck); g.stroke(); g.lineWidth=28; for(const s of m.cuff){ poly(g,s); g.stroke(); }
  if(num==='')return;
  back(); g.fillStyle=d.ink; g.strokeStyle=lift(d.out); g.textAlign='center'; g.textBaseline='alphabetic';
  const n=String(name).toUpperCase(); let s=88; g.font=`800 ${s}px ${FONT}`; s=Math.min(s,s*400/Math.max(1,g.measureText(n).width)); g.font=`800 ${s}px ${FONT}`; g.lineWidth=14; g.strokeText(n,0,140); g.fillText(n,0,140);
  g.font=`900 360px ${FONT}`; g.lineWidth=24; g.strokeText(num,0,456); g.fillText(num,0,456); g.restore();
}
const pic=n=>new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=BASE+n; });
const got={}; let font=null; const need=k=>got[k]||=Promise.all([pic(`man/${k}.webp`),pic(`man/${k}-shirt.webp`),font||=document.fonts?.load(`900 20px "Big Shoulders Display"`).catch(()=>{})]).catch(()=>{ delete got[k]; return [] });
const BOX=[28,332,784,760];   // the shirt alone, cut from the picture of the first man
async function paint(cv) {
  const m=MEN[cv.dataset.m]||MEN.fade, [man,cut]=await need(m.key); if(!man||!cv.isConnected&&!cv.dataset.free)return; const only=cv.dataset.k==='shirt', box=only?BOX:[0,0,W,H], k=cv.width/box[2];
  const flat=document.createElement('canvas'); flat.width=cv.width; flat.height=cv.height; const f=flat.getContext('2d'), put=(g,i)=>{ g.setTransform(k,0,0,k,-box[0]*k,-box[1]*k); g.drawImage(i,0,0,W,H); };
  f.setTransform(k,0,0,k,-box[0]*k,-box[1]*k); dye(f,CLUB[cv.dataset.c],cv.dataset.n||'',cv.dataset.u||'',m); f.globalCompositeOperation='destination-in'; put(f,cut);
  const g=cv.getContext('2d'); g.setTransform(1,0,0,1,0,0); g.globalCompositeOperation='source-over'; g.clearRect(0,0,cv.width,cv.height); g.drawImage(flat,0,0);
  g.globalCompositeOperation='multiply'; put(g,man); g.globalCompositeOperation='source-over'; if(only){ g.globalCompositeOperation='destination-in'; put(g,cut); g.globalCompositeOperation='source-over'; }
  // nobody's face: whoever wears the shirt stays in the shadow
  if(!only){ const t=document.createElement('canvas'); t.width=cv.width; t.height=cv.height; const q=t.getContext('2d'); put(q,man); q.globalCompositeOperation='destination-out'; put(q,cut); q.setTransform(1,0,0,1,0,0); q.globalCompositeOperation='source-in'; q.fillStyle='#0e2a3d'; q.fillRect(0,0,t.width,t.height); g.setTransform(1,0,0,1,0,0); g.drawImage(t,0,0) }
  cv.dataset.done=1;
}
const canvas=(k,id,name,num,w,m='fade')=>`<canvas class="${k==='man'?'pibe':k}" data-k="${k}" data-m="${m}" data-c="${id}" data-n="${esc(name)}" data-u="${esc(num)}" width="${w}" height="${Math.round(w*(k==='man'?H/W:BOX[3]/BOX[2]))}" aria-hidden="true"></canvas>`;
// the player in the shirt of a club (his body decides which man he is), and the shirt alone with a name and a number
const man=(id,name='',num='',body=null,w=560)=>canvas('man',id,name,num,w,look(body)), jersey=(id,name='',num='',w=240)=>canvas('shirt',id,name,num,w);
new MutationObserver(l=>{ for(const m of l)for(const n of m.addedNodes)if(n.nodeType===1)for(const c of n.matches('canvas[data-k]')?[n]:n.querySelectorAll('canvas[data-k]'))paint(c) }).observe(document,{childList:true,subtree:true});
const kit=id=>`<img class="kit" src="${BASE}kit/${id}.webp" alt="" aria-hidden="true">`, crest=id=>`<img class="kit crest" src="${BASE}logo/${id}.webp" alt="" aria-hidden="true">`;

// ---------- the photographs ----------
// where the subject is, so it stays in view on any screen
const AT={potrero:'50% 0%',title:'50% 40%',champion:'50% 45%',full:'50% 60%','club/BAR':'50% 8%','club/MAD':'50% 40%',physical:'50% 80%',dribble:'50% 90%',intercept:'50% 85%',run:'50% 80%',pass:'50% 80%',tackle:'50% 60%',finish:'50% 80%'}, bg=k=>`background-image:url(${BASE}${k}.webp);background-position:${AT[k]||'50% 50%'}`;
const photo=k=>`<div class="ph" style="${bg(k)}" aria-hidden="true"></div>`, home=id=>photo('club/'+id);
// a full ground: the club's own people when its photo shows them, if not a packed stand
const CROWD='ARG BAN BEL BOC CEN EST GLP GME GOD HUR IND IRV LAN RAC RIV SLO TAL TIG UNI VEL'.split(' '), stand=id=>CROWD.includes(id)?home(id):photo('full').replace('class="ph"','class="ph full"');
// my place in the dressing room: a photograph of a real locker, and the shirt of my club on its hanger, with my name and number
const locker=(id,name,num,w=420)=>`<div class="locker"><div class="peg" style="background-image:url(${BASE}locker.webp)">${jersey(id,name,num,w)}</div>${crest(id)}</div>`;
const card=(id,name,num,foot='')=>`<div class="figu">${locker(id,name,num)}${foot?`<span>${foot}</span>`:''}</div>`;
// the man himself, for the moments nobody can explain: a free photo as it is, and his own words next to it
const chiqui=()=>`<figure class="chiqui"><img src="${BASE}chiqui.webp" alt="Chiqui Tapia"><blockquote lang="es"><p>No trates de entenderla.</p><b>Disfrutala.</b></blockquote><figcaption>Chiqui Tapia</figcaption></figure>`;
window.Art={locker,chiqui,stand,CROWD,man,jersey,kit,crest,photo,home,bg,card,paint,look,MEN};
}
