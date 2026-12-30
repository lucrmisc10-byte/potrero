// Pictures: photographs of Argentine football from img/, and a real player whose shirt is dyed in the colours of any club.
{
const esc=U.esc, BASE=window.IMG||'img/', W=840, H=1320, FONT='"Big Shoulders Display",Impact,sans-serif', LINE='#0e2a3d';

// ---------- the shirts ----------
// number and its outline, and the trim of neck and sleeves, when they are not simply white and the second colour
const DETAIL={ATU:{ink:'#10161c',out:'#fff'},RAC:{ink:'#10161c',out:'#fff'},BAN:{ink:'#10161c',out:'#fff'},BAR:{ink:'#10161c',out:'#fff'},EST:{ink:'#10161c',out:'#fff'},INS:{ink:'#10161c',out:'#fff'},UNI:{ink:'#10161c',out:'#fff'},BEL:{ink:'#10161c',out:'#5fb4e5'},BOC:{trim:'#f7c600',out:'#0b3a82'},CCO:{ink:'#d3202b',out:'#fff',trim:'#16181b'},DYJ:{ink:'#0d7a43',out:'#f5d000'},MAD:{out:'#16181b',trim:'#16181b'},RIE:{out:'#16181b'},GLP:{out:'#16305f',trim:'#16305f'},GME:{ink:'#d3202b',out:'#fff',trim:'#16181b'},HUR:{ink:'#d3202b',out:'#fff'},NOB:{out:'#16181b',trim:'#16181b'},PLA:{out:'#6b3f23'},RIV:{ink:'#10161c',out:'#fff',trim:'#d8202c'},CEN:{out:'#123f8c',trim:'#123f8c'},SLO:{out:'#17346e',trim:'#17346e'},TAL:{ink:'#d3202b',out:'#fff',trim:'#14264d'},TIG:{out:'#1b438f'},VEL:{ink:'#1b438f',out:'#fff'}};
const poly=(g,a)=>{ g.beginPath(); a.forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](x,y)); };
const SLEEVE=[[[60,540],[172,560],[150,640],[172,760],[186,900],[0,900],[0,740]],[[770,540],[640,570],[668,650],[660,760],[650,900],[840,900],[840,740]]];
const NECK=[[284,474],[330,478],[380,480],[450,480],[510,477],[548,474]], CUFF=[[[22,836],[60,862],[105,877],[139,880],[186,869]],[[818,838],[792,852],[765,865],[720,878],[682,884],[652,874]]];
// the design of the shirt seen from behind, flat; the folds of the real cloth come on top
function dye(g,c,name,num) {
  const d={ink:'#fff',out:LINE,trim:c.c2,...DETAIL[c.id]}, lift=x=>x==='#16181b'||x==='#10161c'?'#24272c':x, a=lift(c.c1), b=lift(c.c2);
  g.fillStyle=a; g.fillRect(0,0,W,H); g.fillStyle=b;
  if(c.pat==='stripes') {
    const bars=(cx,w,n)=>{ for(let i=-n;i<=n;i++)if(i%2)g.fillRect(cx+(i-.5)*w,-400,w,H+800) };
    bars(418,66,9);
    SLEEVE.forEach((s,i)=>{ g.save(); poly(g,s); g.clip(); g.fillStyle=a; g.fillRect(0,0,W,H); g.fillStyle=b; g.translate(i?708:118,700); g.rotate(i?-.26:.26); bars(0,56,5); g.restore() });
  }
  if(c.pat==='hoop') g.fillRect(0,716,W,176);
  if(c.pat==='halves') g.fillRect(418,0,W,H);
  if(c.pat==='sash') { poly(g,[[566,440],[716,520],[262,1330],[60,1330]]); g.fill(); }
  if(c.pat==='vee') { poly(g,[[176,500],[300,466],[418,760],[536,466],[660,500],[418,1010]]); g.fill(); }
  // seams, neck and sleeve ends
  g.lineCap='butt'; g.lineJoin='round'; g.strokeStyle='rgba(0,0,0,.13)'; g.lineWidth=3; for(const s of [[[166,540],[150,640],[172,760],[184,880]],[[652,560],[668,650],[660,760],[654,880]]]){ poly(g,s); g.stroke(); }
  g.strokeStyle=lift(d.trim); g.lineWidth=26; poly(g,NECK); g.stroke(); g.lineWidth=30; for(const s of CUFF){ poly(g,s); g.stroke(); }
  if(num==='')return;
  g.fillStyle=d.ink; g.strokeStyle=lift(d.out); g.textAlign='center'; g.textBaseline='alphabetic';
  const n=String(name).toUpperCase(); let s=92; g.font=`800 ${s}px ${FONT}`; s=Math.min(s,s*400/Math.max(1,g.measureText(n).width)); g.font=`800 ${s}px ${FONT}`; g.lineWidth=14; g.strokeText(n,418,628); g.fillText(n,418,628);
  g.font=`900 390px ${FONT}`; g.lineWidth=24; g.strokeText(num,418,966); g.fillText(num,418,966);
}
const pic=n=>new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=BASE+n; });
let ready=null; const need=()=>ready||=Promise.all([pic('player.webp'),pic('player-shirt.webp'),document.fonts?.load(`900 20px "Big Shoulders Display"`).catch(()=>{})]).catch(()=>{ ready=null; return [] });
async function paint(cv) {
  const [man,cut]=await need(); if(!man||!cv.isConnected&&!cv.dataset.free)return; const only=cv.dataset.k==='shirt', box=only?[14,440,812,880]:[0,0,W,H], k=cv.width/box[2];
  const flat=document.createElement('canvas'); flat.width=cv.width; flat.height=cv.height; const f=flat.getContext('2d'), put=(g,i)=>{ g.setTransform(k,0,0,k,-box[0]*k,-box[1]*k); g.drawImage(i,0,0,W,H); };
  f.setTransform(k,0,0,k,-box[0]*k,-box[1]*k); dye(f,CLUB[cv.dataset.c],cv.dataset.n||'',cv.dataset.u||''); f.globalCompositeOperation='destination-in'; put(f,cut);
  const g=cv.getContext('2d'); g.setTransform(1,0,0,1,0,0); g.globalCompositeOperation='source-over'; g.clearRect(0,0,cv.width,cv.height); g.drawImage(flat,0,0);
  g.globalCompositeOperation='multiply'; put(g,man); g.globalCompositeOperation='source-over'; if(only){ g.globalCompositeOperation='destination-in'; put(g,cut); g.globalCompositeOperation='source-over'; }
  cv.dataset.done=1;
}
const canvas=(k,id,name,num,w)=>`<canvas class="${k==='man'?'pibe':k}" data-k="${k}" data-c="${id}" data-n="${esc(name)}" data-u="${esc(num)}" width="${w}" height="${Math.round(w*(k==='man'?H/W:880/812))}" aria-hidden="true"></canvas>`;
// the player in the shirt of a club, and the shirt alone with a name and a number
const man=(id,name='',num='',w=560)=>canvas('man',id,name,num,w), jersey=(id,name='',num='',w=240)=>canvas('shirt',id,name,num,w);
new MutationObserver(l=>{ for(const m of l)for(const n of m.addedNodes)if(n.nodeType===1)for(const c of n.matches('canvas[data-k]')?[n]:n.querySelectorAll('canvas[data-k]'))paint(c) }).observe(document,{childList:true,subtree:true});
const kit=id=>`<img class="kit" src="${BASE}kit/${id}.webp" alt="" aria-hidden="true">`;

// ---------- the photographs ----------
// where the subject is, so it stays in view on any screen
const AT={'club/BAR':'50% 8%','club/MAD':'50% 40%',physical:'50% 80%',dribble:'50% 90%',intercept:'50% 85%',run:'50% 80%',pass:'50% 80%',tackle:'50% 60%',finish:'50% 80%'}, bg=k=>`background-image:url(${BASE}${k}.webp);background-position:${AT[k]||'50% 50%'}`;
const photo=k=>`<div class="ph" style="${bg(k)}" aria-hidden="true"></div>`, home=id=>photo('club/'+id);
// my player as a card of the sticker album
const card=(id,name,num,foot='')=>`<div class="figu">${man(id,name,num)}${foot?`<span>${foot}</span>`:''}</div>`;
window.Art={man,jersey,kit,photo,home,bg,card,paint};
}
