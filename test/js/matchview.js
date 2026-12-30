"use strict"; // keeps the functions in the block below off window (one is called open)
// The match on screen: pitch, scoreboard, my live strip, instructions, commentary.
// MatchView.open({el, setup, log, me, benched, onOrder, onDone, speeds, startT}) -> {close(), peek()}
//   setup, log   as in SPEC.md. log entries {t,order} (or {t,order,id}) are applied when the match reaches t.
//   me           my player id, or null to just watch the home side
//   speeds       any of 1, 2, 4 and 'skip'. Default [1,2,4,'skip']. Pass [1] when everyone must watch together.
//   startT       simulated seconds already played: runs up to there first
//   onOrder({t,order}) on each new instruction. onDone(Match.result(m)) after the Continue button.
//   coach        {side:0|1, place(shape,ids)->ids}: no player of mine, I run that side: style, formation and changes. They
//                reach onOrder as {t,team,style}, {t,team,shape,ids} and {t,off,on}.
//   live         {now(), send(q)}: everybody watches the same match by the server's clock. now() is the simulated second it
//                is at. Instructions are only sent; they happen when they come back through the returned feed(entries), which
//                says false when one of them came too late to be shown and the match has to be opened again.
// The match itself is all in match.js. This file only reads it, so nothing here can change a result.
{
const DT=.1, RATE=3, MAX_STEPS=16, COL=54, EDGE=17, L=105, B=68, SUN='#f6b40e', DEEP='#0e2a3d';
const FACE='"Big Shoulders Display",Impact,sans-serif';
const esc=U.esc;

// ---- colours ----
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const far=(a,b)=>{ const [p,q]=[rgb(a),rgb(b)], r=(p[0]+q[0])/2; return Math.sqrt((2+r/256)*(p[0]-q[0])**2+4*(p[1]-q[1])**2+(2+(255-r)/256)*(p[2]-q[2])**2) };
const light=h=>{ const [r,g,b]=rgb(h); return (r*.299+g*.587+b*.114)/255 };
const MARKS=[SUN,'#ff2bb3','#00e5ff','#8a2be2'];
const yellow=h=>far(h,SUN)<150;
// Token colours: fill and rim. The away side changes shirt when the two fills look alike.
function strips(home,away) {
  const h=CLUB[home], a=CLUB[away], grass='#43a052', H={fill:h.c1,rim:h.c2};
  const clash=c=>far(c,H.fill)<230, options=[[a.c1,a.c2],[a.c2,a.c1],['#ffffff',a.c1],['#16181b','#ffffff'],['#f58a1f',DEEP]];
  const [fill,rim]=options.find(([c])=>!clash(c)&&(c===a.c1||far(c,grass)>200))||options[2];
  const out=[H,{fill,rim}];
  // my marker: gold where it stands out from both shirts, otherwise whichever bright colour does so best
  const apart=c=>Math.min(...out.map(s=>far(c,s.fill)));
  out.mark=apart(MARKS[0])>=260?MARKS[0]:[...MARKS].sort((x,y)=>apart(y)-apart(x))[0];
  // that colour belongs to me alone, so no rim may come near it, and rim and fill must differ
  for(const s of out)if(yellow(s.rim)||far(s.rim,out.mark)<200||far(s.rim,s.fill)<120)s.rim=light(s.fill)>.6?DEEP:'#ffffff';
  const used=[...out.map(s=>s.fill),out.mark];
  for(const s of out){ s.keeper=['#ff7a1a','#a94fd6','#14b8b0','#ff5fa2','#c8e635'].sort((x,y)=>Math.min(...used.map(u=>far(y,u)))-Math.min(...used.map(u=>far(x,u))))[0]; used.push(s.keeper) }
  return out;
}

// ---- words ----
// Engine event names, tolerant of small naming differences.
const KIND={kickoff:'kick',start:'kick',second:'second',shot:'shot',save:'save',goal:'goal',miss:'miss',wide:'miss',off:'miss',post:'post',bar:'post',block:'block',tackle:'tackle',intercept:'intercept',interception:'intercept',corner:'corner',offside:'offside',foul:'foul',card:'foul',sub:'sub',style:'style',half:'half',halftime:'half',end:'end',full:'end',fulltime:'end'};
// p = the player, o = the other one, c = his club. [English, Spanish]
const LINES={
  kick:[()=>['Here we go.','Arrancó el partido.']],
  second:[()=>['Second half under way.','Arrancó el segundo tiempo.']],
  shot:[(p,o,c)=>[`${p} shoots.`,`Remata ${p}.`],p=>[`${p} tries his luck.`,`Prueba ${p}.`],(p,o,c)=>[`Chance for ${c}: ${p} hits it.`,`Llega ${c}: le pega ${p}.`],p=>[`${p} lets fly.`,`Saca el remate ${p}.`]],
  save:[p=>[`${p} saves it.`,`Tapa ${p}.`],(p,o)=>o?[`${p} keeps out ${o}.`,`${p} le tapa el gol a ${o}.`]:[`Good stop from ${p}.`,`Buena atajada de ${p}.`],p=>[`Strong hands from ${p}.`,`Manos firmes de ${p}.`],p=>[`${p} gets down and stops it.`,`Se tira ${p} y la saca.`]],
  miss:[p=>[`${p} puts it wide.`,`La tira afuera ${p}.`],p=>[`Off target from ${p}.`,`Desviado el tiro de ${p}.`],p=>[`${p} misses. He knows it.`,`Erró ${p}. Se agarra la cabeza.`]],
  post:[p=>[`Off the post! So close for ${p}.`,`¡Al palo! Casi lo grita ${p}.`],p=>[`${p} hits the woodwork.`,`${p} la estrelló en el palo.`]],
  block:[p=>[`${p} gets in the way.`,`Se cruza ${p} y la tapa.`],p=>[`Blocked by ${p}.`,`La bloquea ${p}.`]],
  tackle:[(p,o)=>o?[`${p} takes it off ${o}.`,`${p} se la saca a ${o}.`]:[`Clean tackle from ${p}.`,`Quite limpio de ${p}.`],p=>[`Big tackle from ${p}.`,`Gran quite de ${p}.`],p=>[`${p} wins it back.`,`Recupera ${p}.`]],
  intercept:[p=>[`${p} reads it and cuts it out.`,`${p} la lee y corta.`],p=>[`Cut out by ${p}.`,`Intercepta ${p}.`]],
  corner:[(p,o,c)=>[`Corner for ${c}.`,`Córner para ${c}.`],(p,o,c)=>[`${c} have a corner.`,`Tiro de esquina para ${c}.`]],
  foul:[p=>[`Foul by ${p}.`,`Falta de ${p}.`]],
  offside:[p=>[`${p} is offside.`,`Offside de ${p}.`]],
  penalty:[(p,o,c)=>[`Penalty! Foul by ${p} of ${c}.`,`¡Penal! Falta de ${p}, de ${c}.`]],
  own:[(p,o,c)=>[`Own goal by ${p}. It counts for ${c}.`,`Gol en contra de ${p}. Suma ${c}.`]],
  goal:[(p,o,c)=>[`Goal for ${c}! ${p}.`,`¡Gol de ${c}! ${p}.`],(p,o,c)=>[`${p} scores for ${c}!`,`¡Lo hizo ${p} para ${c}!`]],
  sub:[(p,o,c)=>o?[`${c}: ${p} on, ${o} off.`,`${c}: entra ${p}, sale ${o}.`]:[`${c} bring on ${p}.`,`Entra ${p} en ${c}.`]],
  style:[(p,o,c,s)=>[`${c} change their style: ${s}.`,`${c} cambia la forma de jugar: ${s}.`]],
  half:[()=>['Half-time.','Final del primer tiempo.']],
  end:[()=>['Full time.','Final del partido.']]
};
const MINE={
  shot:[()=>['You shoot.','Le pegás al arco.'],()=>['You have a go.','Probás vos.']],
  save:[(p,o)=>o?[`You stop ${o}.`,`Le tapaste el gol a ${o}.`]:['You save it.','Tapaste vos.'],()=>['Your save. Well done.','Atajada tuya. Bien ahí.']],
  miss:[()=>['Your shot goes wide.','Tu tiro se fue afuera.'],()=>['You miss the target.','Le erraste al arco.']],
  post:[()=>['You hit the post!','¡La pusiste en el palo!']],
  block:[()=>['You block it.','La bloqueaste vos.']],
  tackle:[(p,o)=>o?[`You take it off ${o}.`,`Se la sacaste a ${o}.`]:['You win the tackle.','Ganaste el quite.'],()=>['Your tackle, clean.','Quite tuyo, limpio.']],
  intercept:[()=>['You cut it out.','La cortaste vos.']],
  foul:[()=>['Foul by you.','Falta tuya.']],
  offside:[()=>['You are offside.','Quedaste en offside.']],
  penalty:[()=>['Penalty! Your foul.','¡Penal! La falta fue tuya.']],
  own:[()=>['Own goal, off you.','Gol en contra tuyo.']],
  goal:[()=>['You score!','¡Gol tuyo!']],
  sub:[()=>['You come on.','Entrás a la cancha.']]
};

const ICON={
  follow:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  sound:'<path d="M4 9.500h3.500L12 5.500v13L7.500 14.500H4Z"/><path d="M15.500 9q2 3 0 6M18.500 6.500q4 5.500 0 11"/>',
  mute:'<path d="M4 9.500h3.500L12 5.500v13L7.500 14.500H4Z"/><path d="m16 9.500 5 5M21 9.500l-5 5"/>'};
const PLAYICON='<svg viewBox="0 0 24 24" aria-hidden="true" width="22"><path d="M7 4.5v15l12.500-7.500z" fill="currentColor"/></svg>';
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
// A duel from my side. Attacking it is named after the play, defending after what I did.
// Every play carries the name and picture of the skill that trains it. PLAY is only for test pages without the drills.
const PLAY={dribble:['Dribble','Gambeta'],header:['Header','De cabeza'],shot:['Shot','Remate'],headshot:['Header at goal','Cabezazo al arco'],run:['Run in behind','Pique al vacío'],pass:['Key pass','Pase clave'],cross:['Cross','Centro'],control:['Control under pressure','Control con presión'],
  tackle:['Tackle','Quite'],claim:['High ball','Pelota alta'],saves:['Save','Atajada'],block:['Block','Bloqueo'],mark:['Marking','Marca'],intercept:['Interception','Anticipo']};
const inDuel=(d,id)=>d.att.find(c=>c.id===id)||d.def.find(c=>c.id===id);
function verdict(d,id) { // {won, title, word, mine, foes}
  const mine=d.att.some(c=>c.id===id), card=inDuel(d,id), won=d.win==null?null:mine?d.win:!d.win, shot=d.kind==='shot'||d.kind==='headshot', foes=mine?d.def:d.att;
  const word=won==null?'…':shot?(d.win?T('Goal','Gol'):d.wide?T('Off target','Afuera'):mine?T('Stopped','Atajado'):T('No goal','No fue gol')):won?T('Won','Ganaste'):T('Lost','Perdiste');
  const [me,foe]=mine?d.sides:[d.sides[1],d.sides[0]];
  return {won,mine,card,foes,me,foe,pals:mine?d.att:d.def,word,drill:card.drill,dist:d.dist,title:window.Drills?.[card.drill]?.info.name()||T(...PLAY[mine&&card.drill!=='claim'?d.kind:card.drill])};
}
const chip=(d,w=26)=>window.Drills?.[d]?`<i class="chip" style="background:${window.TINT?.[d]||DEEP}"><svg viewBox="0 0 40 40" width="${w}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${Drills[d].info.icon}</svg></i>`:'';
// where a total comes from, in words: "physical 62 (75% of 83) + level 14 + situation 29"
function sum(v,short) { const c=v.card, own=v.pals.find(x=>x.id===v.me.id)||c, mate=own.id!==c.id, s=v.me;
  const from=mate?T(`teammate’s card ${s.card}`,`carta de tu compañero ${s.card}`):own.phys&&short?T(`Physical ${s.card}`,`Físico ${s.card}`):own.phys?T(`Physical ${s.card} (75% of ${own.raw})`,`Físico ${s.card} (75% de ${own.raw})`):own.n?T(`Your score ${s.card}`,`Tu puntaje ${s.card}`):T(`Luck ${s.card}`,`Azar ${s.card}`);
  return [from,s.help&&T(`help ${s.help}`,`ayuda ${s.help}`),s.level&&T(`level ${s.level}`,`nivel ${s.level}`),s.situation&&T(`situation ${s.situation}`,`situación ${s.situation}`)].filter(Boolean).join(' + ')
    +(!short&&v.foe.situation>=20?`<br>${v.dist?T(`From ${v.dist} m: the situation gave them ${v.foe.situation}`,`Desde ${v.dist} m: la situación les dio ${v.foe.situation}`):T(`The situation gave them ${v.foe.situation}`,`La situación les dio ${v.foe.situation}`)}`:'') }
const level=r=>r>=7.8?'top':r>=6.8?'good':r>=5.8?'ok':'bad';

function open({el,setup,log=[],me=null,benched=false,onOrder,onDone,speeds=[1,2,4,'skip'],startT=0,coach=null,live=null}) {
  const calm=U.calm, Sound=window.Engine?.Sound, snd=(k,...a)=>{ if(!quiet)try{Sound?.[k](...a)}catch{} };
  const m=Match.create(setup), sides=[setup.home,setup.away];
  const inSide=s=>[...s.players,...(s.bench||[])].find(p=>p.id===me);
  const my=me==null?null:inSide(setup.home)||inSide(setup.away)||null, side=coach?coach.side:my&&!inSide(setup.home)?1:0, have=my||coach;   // have: one of the two teams is mine
  const skin=strips(setup.home.club,setup.away.club), mark=skin.mark, onMark=light(mark)>.5?DEEP:'#ffffff', club=t=>CLUB[sides[t].club].name;
  const specs=new Map(sides.flatMap(s=>[...s.players,...(s.bench||[])]).map(p=>[p.id,p]));
  const subs=setup.subs||[], myOn=subs.find(s=>s.on===me), myOff=subs.find(s=>s.off===me);
  let sentT=0, wait0=false; const queue=[...log].sort((a,b)=>a.t-b.t);           // instructions given earlier, waiting for their moment
  let orders=[];                                       // the ones that fit the place I play in, see offer()
  const mine=()=>looks.get(me)?.p||null;

  // the viewer always attacks up: (u,v) = metres across and down the screen. A rotation, never a mirror.
  const toU=side?(x,y)=>B-y:(x,y)=>y, toV=side?x=>x:x=>L-x;

  // ---- page ----
  const nums=speeds.filter(s=>typeof s==='number'&&isFinite(s)&&s>0), canSkip=speeds.some(s=>!nums.includes(s));
  const team=t=>`<div class="mv-team${have&&t===side?' mine':''}"><i class="mv-kit">${Art.crest(sides[t].club)}</i><b>${esc(club(t))}</b><u style="background:${skin[t].fill};border-color:${skin[t].rim}"></u></div>`;
  el.innerHTML=`<div class="mv">
    <header class="mv-top">${team(0)}<div class="mv-mid"><div class="mv-score num"><span data-s="0">0</span><em>-</em><span data-s="1">0</span></div><div class="mv-clock"><span data-clock>0:00</span> <span data-half></span></div></div>${team(1)}</header>
    <div class="mv-field"><div class="mv-view"><canvas></canvas><div class="mv-card" hidden></div><div class="mv-vs" hidden></div></div>
      <div class="mv-tools"><div class="mv-l"><button type="button" data-follow aria-pressed="false">${svg('follow')}<span data-fl></span></button><button type="button" data-sound></button></div>
      <div class="mv-r">${nums.length>1?nums.map(n=>`<button type="button" data-speed="${n}" aria-label="${T('Speed','Velocidad')} ${n}x">${n}x</button>`).join(''):''}${canSkip?`<button type="button" data-skip aria-label="${T('Skip to the end','Ir al final')}">${T('End','Final')}</button>`:''}</div></div></div>
    ${my?'<div class="mv-duel" hidden></div>':''}
    <ol class="mv-feed" aria-live="polite" aria-label="${T('Commentary','Relato')}"></ol>
    ${my?`<section class="mv-me" aria-label="${T('Your match','Tu partido')}"></section><div class="mv-how"><div class="mv-orders" role="group" aria-label="${T('Instructions','Instrucciones')}"></div><button type="button" class="mv-pick" data-pick aria-expanded="false"></button><p class="mv-hint"></p></div>`:''}
    ${coach?`<section class="mv-boss"><div><b data-bs></b><span data-bt></span></div><button type="button" data-boss><b data-bn></b><span>${T('Change','Cambiar')}</span></button></section>`:''}
    <div class="mv-plays" hidden></div>
  </div>`;
  const root=el.firstElementChild, $=s=>root.querySelector(s), cv=$('canvas'), view=$('.mv-view'), field=$('.mv-field'), card=$('.mv-card'), feed=$('.mv-feed');
  const ctx=cv.getContext('2d',{alpha:false});

  // ---- state ----
  let raf=0, last=performance.now(), acc=0, speed=nums[0]||1, follow=false, closed=false, over=false;
  let quiet=startT>0, target=startT, hold=0, onHoldEnd=null, soon=null, seen=0, halfDone=false, sureT=0, phase=m.phase, hudT=0, minorT=0, lastRating=null;
  let W=0, H=0, dpr=1, rails=true, jump=false, whole=4, cam=null, trail=[], paper=[], stand=null, cost=0, pulse=0, push=[0,0];
  const looks=new Map(), said={};                        // drawing notes per player: last two positions, heading, ready-made tokens
  const ball={x:m.ball.x,y:m.ball.y,z:m.ball.z||0,x0:m.ball.x,y0:m.ball.y,z0:m.ball.z||0};
  function remember() {
    for(const p of m.players){ let k=looks.get(p.id); if(!k){ k={p,x:p.x,y:p.y,a:-Math.PI/2,v:0,made:new Map()}; looks.set(p.id,k) }
      k.p=p; k.x0=k.x;k.y0=k.y;k.x=p.x;k.y=p.y; if(Math.abs(k.x-k.x0)+Math.abs(k.y-k.y0)>3){k.x0=k.x;k.y0=k.y} }
    const b=m.ball; ball.x0=ball.x;ball.y0=ball.y;ball.z0=ball.z;ball.x=b.x;ball.y=b.y;ball.z=b.z||0;
    if(Math.abs(ball.x-ball.x0)+Math.abs(ball.y-ball.y0)>7){ ball.x0=ball.x;ball.y0=ball.y;ball.z0=ball.z;trail=[] }
  }

  // ---- my duels: filmed as they happen, so any of them can be watched again ----
  const BEFORE=45, AFTER=24, clips=[], reel=[]; let duelsSeen=0, rep=null, menu=false, pops=[], barKey='';
  function film() {
    const on=m.on, a=new Float32Array(on.length*2+3); for(let i=0;i<on.length;i++){a[i*2]=on[i].x;a[i*2+1]=on[i].y} a.set([m.ball.x,m.ball.y,m.ball.z||0],on.length*2);
    const f={a,on,own:m.ball.owner}; reel.push(f); if(reel.length>BEFORE)reel.shift();
    for(let i=clips.length;i--;){ const c=clips[i]; if(c.closed)break; c.frames.push(f); const n=c.frames.length-c.at; if(n>AFTER&&(c.d.win!=null||n>55)){ c.closed=true; if(c.d.win==null)c.d.win=false } }
    for(;duelsSeen<m.duels.length;duelsSeen++){ const d=m.duels[duelsSeen]; if(d.minor||!inDuel(d,me))continue; clips.push({d,frames:[...reel],at:reel.length-1,closed:false}); if(!quiet)pops.push({d,t:0}) }
  }
  const nameOf=c=>c.id===me?T('You','Vos'):esc(specs.get(c.id)?.name??'');
  const crew=(l,first)=>[...l].sort((a,b)=>(b.id===first)-(a.id===first)).map(nameOf).join(' + ');
  const line=v=>`<b class="num">${v.me.total}</b> ${crew(v.pals,me).replace(/^(You|Vos)$/,T('you','vos'))} <i>v</i> <b class="num">${v.foe.total}</b> ${crew(v.foes,v.foe.id)}`;
  const tone=v=>v.won==null?'':v.won?'won':'lost';
  function bar() {
    const c=clips.at(-1), box=$('.mv-duel'); if(!c||!box)return; const key=clips.length+':'+c.d.win; if(key===barKey)return; const first=!barKey; barKey=key;
    const v=verdict(c.d,me); box.hidden=false; box.className='mv-duel '+tone(v);
    box.innerHTML=`<button type="button" data-replay="${clips.length-1}" aria-label="${T('Watch this play again','Ver esta jugada de nuevo')}">${PLAYICON}</button><div><span>${v.title} <em>${v.word}</em></span><p>${line(v)}</p><small>${sum(v,true)}</small></div><button type="button" data-plays aria-label="${T('All your plays','Todas tus jugadas')}"><b class="num">${clips.length}</b>${clips.length===1?T('play','jugada'):T('plays','jugadas')}</button>`;
    if(first)layout();
  }
  // the sum of both sides: card + level + situation, the higher total wins
  function versus(c) {
    const d=c.d, v=verdict(d,me), of=(s,l)=>l.find(c=>c.id===s.id), A=of(v.me,v.pals), B=of(v.foe,v.foes);
    const from=c=>{ const s=specs.get(c.id), from=c.phys?'physical':c.drill, hand=c.n?s?.cards?.[from]:null, name=window.Drills?.[from]?.info.name()||'';
      return hand?`${name}${c.phys?' 75%':''}<ol>${hand.map((x,i)=>`<li class="num ${i===c.k?'on':''}">${x??'?'}</li>`).join('')}</ol>`:s?.real?T('Not played today, luck','Sin jugar hoy, azar'):T('Computer, luck','Compu, azar') };
    const row=(k,a,b)=>`<tr><td class="num">${a}</td><th scope="row">${k}</th><td class="num">${b}</td></tr>`, plus=x=>x?'+'+x:'0', helper=v.me.help||v.foe.help;
    return `<div class="mv-vsbox ${tone(v)}"><h3>${v.title} <em>${v.word}</em></h3><table><thead><tr><td>${crew(v.pals,v.me.id)}</td><th></th><td>${crew(v.foes,v.foe.id)}</td></tr></thead><tbody>
      ${row(T('Card','Carta'),v.me.card,v.foe.card)}<tr class="from"><td>${from(A)}</td><th></th><td>${from(B)}</td></tr>${helper?row(T('Help','Ayuda'),plus(v.me.help),plus(v.foe.help)):''}${row(T('Level','Nivel'),plus(v.me.level),plus(v.foe.level))}${row(T('Situation','Situación')+(d.dist?`<small>${d.how==='penalty'?T('penalty','penal'):`${T('from','desde')} ${d.dist} m${d.clean?T(', clean strike',', le pegó limpio'):''}`}</small>`:''),plus(v.me.situation),plus(v.foe.situation))}</tbody><tfoot>${row(T('Total','Total'),v.me.total,v.foe.total)}</tfoot></table></div>`;
  }
  function replay(n,back) { const c=clips[n]; if(!c||quiet)return; $('.mv-plays').hidden=true; rep={c,i:0,wait:0,shown:false,back,card:card.hidden}; card.hidden=true; pops=[]; trail=[]; push=[0,0];
    const vs=$('.mv-vs'); vs.hidden=false; vs.innerHTML=`<button type="button" data-stop>${T('Replay','Repetición')} <b>×</b></button><div data-box></div>`; root.classList.add('replaying') }
  function endReplay() { if(!rep)return; const {back,card:was}=rep; rep=null; card.hidden=was; $('.mv-vs').hidden=true; root.classList.remove('replaying'); remember(); remember(); trail=[]; push=[0,0]; last=performance.now(); acc=0; if(back)plays(true) }
  function rerun(real) { // up to the duel, a stop to read the cards, then the outcome in slow motion
    const {c}=rep, end=c.frames.length-1; if(rep.wait>0)rep.wait-=real; else rep.i+=real*(rep.i<c.at?15:10);
    if(!rep.shown&&rep.i>=c.at){ rep.i=c.at; rep.shown=true; rep.wait=2.2; $('[data-box]').innerHTML=versus(c); snd('tone',520,.1,'triangle',.1) }
    if(rep.i>=end){ rep.i=end; rep.rest=(rep.rest||0)+real; if(rep.rest>.9)return endReplay() }
    const n=Math.min(end,Math.floor(rep.i)), f=c.frames[n], g=c.frames[Math.min(end,n+1)]; for(const k of looks.values())k.show=false;
    const near=(a,b)=>Math.abs(a-b)<3; f.on.forEach((p,i)=>{ const k=looks.get(p.id); if(!k)return; const j=g.on===f.on?i:-1; k.show=true; k.x0=f.a[i*2];k.y0=f.a[i*2+1]; k.x=j<0?k.x0:g.a[i*2]; k.y=j<0?k.y0:g.a[i*2+1]; if(!near(k.x,k.x0)||!near(k.y,k.y0)){k.x=k.x0;k.y=k.y0} });
    const o=f.on.length*2, q=g.on.length*2; ball.x0=f.a[o];ball.y0=f.a[o+1];ball.z0=f.a[o+2];ball.x=g.a[q];ball.y=g.a[q+1];ball.z=g.a[q+2]; if(!near(ball.x0,ball.x)||!near(ball.y0,ball.y)){ball.x=ball.x0;ball.y=ball.y0;ball.z=ball.z0;trail=[]}
    rep.own=f.own; rep.f=rep.i-n; draw(rep.f,rep.wait>0?0:real);
  }
  function plays(on) { menu=on; const box=$('.mv-plays'); box.hidden=!on; if(!on){last=performance.now();acc=0;return}
    const won=clips.filter(c=>verdict(c.d,me).won).length;
    box.innerHTML=`<header><h2>${T('Your plays','Tus jugadas')}</h2><p>${clips.length?T(`${won} of ${clips.length} won. Tap one to watch it again.`,`Ganaste ${won} de ${clips.length}. Tocá una para verla de nuevo.`):T('None yet.','Todavía ninguna.')} ${T('Simple passes are not listed.','Los pases simples no aparecen.')}</p><button type="button" data-shut aria-label="${T('Close','Cerrar')}">×</button></header><ol>${clips.map((c,i)=>{ const v=verdict(c.d,me); return `<li><button type="button" data-replay="${i}" data-back class="${tone(v)}"><b>${c.d.min}'</b>${chip(v.drill)}<div><span>${v.title} <em>${v.word}</em></span><p>${line(v)}</p><small>${sum(v)}</small></div>${PLAYICON}</button></li>` }).reverse().join('')}</ol>` }

  // ---- one step of the match ----
  function advance() {
    while(queue.length&&queue[0].t<=m.t+1e-6){ const q=queue.shift(); Match.apply(m,q,me) }
    Match.step(m); remember(); if(my)film();
    for(;seen<m.events.length;seen++)heard(m.events[seen]);
    if(m.phase==='half')atHalf(); else if(phase==='half'){ snd('whistle'); tell({t:m.t,min:46,type:'second',team:0},'second',false,true) }
    phase=m.phase;
    if(entered&&!quiet)onCard();
  }
  let entered=null;
  function onCard() { const e=entered; entered=null; if(e)show('on',`<h2>${T('You are on','Entrás vos')}</h2><p>${e.other?T('In for ','Por ')+esc(specs.get(e.other)?.name):''}</p>`,1.8) }
  const isMe=id=>my&&id===me;
  // A substitute takes the position of the man he replaces, so offer what fits there. The engine accepts an instruction
  // for a player still on the bench and keeps it until he enters, so it goes in the log like any other.
  function offer() {
    const p=mine(), at=!p?.on&&myOn&&looks.get(myOn.off)?.p.role, roles=[p?.role||my.role,...(at?[at]:[])], n=(orders=Match.ORDERS.filter(o=>!o.old&&(!o.roles||roles.every(r=>o.roles.includes(r))))).length, box=$('.mv-orders');
    box.style.setProperty('--all',n); box.style.setProperty('--half',n>4?Math.ceil(n/2):n);
    box.innerHTML=orders.map(o=>`<button type="button" data-order="${esc(o.id)}"><b>${esc(T(...o.name))}</b><small>${esc(T(...o.text))}</small></button>`).join('');
  }
  function sheet(on) { root.classList.toggle('open',on); const b=$('[data-pick]'); if(b)b.ariaExpanded=String(on) }
  function heard(e) {
    let k=KIND[e.type]; if(!k)return; if(k==='foul'&&e.penalty)k='penalty';
    const mineE=isMe(e.player), meOff=k==='sub'&&isMe(e.other);
    if(k==='shot'||k==='post')snd('kick');
    if(k==='save'||k==='post'||k==='miss')snd('noise',.7,.12,800);
    if(k==='kick'||k==='second')snd('whistle');
    // tackles and cuts are news only near the tackler's own goal, fouls and offsides only when they are mine
    const deep=e.team===0?e.x<30:e.x>75, big=k==='goal'||k==='penalty'||k==='sub'||k==='half'||k==='end'||k==='kick'||k==='second'||k==='post'||k==='style'||mineE;
    if((k==='tackle'||k==='intercept')&&!mineE&&!deep||(k==='foul'||k==='offside')&&!mineE){} else if(big||(!quiet&&minorT<=0))tell(e,k,mineE||meOff,big);
    if(k==='goal'){ if(!quiet)soon={t:.5,fn:()=>goalCard(e)} }
    else if(k==='sub'&&mineE&&(!quiet||jump))entered=e;
    else if(k==='half')atHalf();
  }
  function tell(e,k,mineE,big) {
    const goal=k==='goal'; if(goal&&e.own)k='own';
    const set=mineE&&e.player===me&&MINE[k]||LINES[k], key=(set===LINES[k]?'':'me')+k, n=said[key]=(said[key]??(setup.seed%7))+1, name=id=>id==null?'':esc(specs.get(id)?.name??'');
    let text=T(...set[n%set.length](name(e.player)||esc(club(e.team??0)),name(e.other),esc(club(e.team??0)),e.style?T(...Match.STYLES[e.style].name).toLowerCase():''));
    if(goal&&e.other)text+=' '+(isMe(e.other)?T('Your assist.','Asistencia tuya.'):T(`Assist: ${name(e.other)}.`,`Asistió ${name(e.other)}.`));
    if(k==='sub'&&isMe(e.other))text=T(`You go off. ${name(e.player)} comes on.`,`Salís vos. Entra ${name(e.player)}.`);
    if(!big)minorT=1.4;
    const li=document.createElement('li'), teamless=k==='half'||k==='end'||k==='kick'||k==='second';
    li.className=(mineE||isMe(e.other)&&goal?'mine ':'')+(goal?'goal':'');
    li.innerHTML=`<b>${Math.floor(e.min??Match.clock(m))}'</b><i style="${teamless?'visibility:hidden':`background:${skin[e.team].fill};border-color:${skin[e.team].rim}`}"></i><span>${text}</span>`;
    feed.prepend(li); while(feed.children.length>60)feed.lastChild.remove();
  }

  // ---- cards over the pitch ----
  function show(kind,html,secs,then) { (kind==='end'?root:view).append(card); card.className='mv-card '+kind; card.innerHTML=`<div>${html}</div>`; card.hidden=false; hold=secs; onHoldEnd=then||null }
  function hide() { card.hidden=true; hold=0; const f=onHoldEnd; onHoldEnd=null; f?.() }
  const scoreLine=()=>`<div class="mv-big num"><i class="mv-kit">${Art.crest(sides[0].club)}</i>${m.score[0]} - ${m.score[1]}<i class="mv-kit">${Art.crest(sides[1].club)}</i></div>`;
  function goalCard(e) {
    const ours=e.team===side, who=esc(specs.get(e.player)?.name??''), hero=isMe(e.player)&&!e.own, secs=(speed>=4?1.2:2.2)+(hero?.8:0);
    if(ours||!have){ snd('crowd'); snd('noise',2.2,.3,1100); if(!calm)for(let i=0;i<130;i++)paper.push({x:Math.random()*W,y:-Math.random()*H*.6-10,vx:(Math.random()-.5)*50,vy:90+Math.random()*130,a:Math.random()*6,s:3+Math.random()*4,c:['#fff','#fff','#7cc3ee',SUN][i%4]}) } else snd('noise',1,.12,400);
    const head=hero?T('You scored!','¡Gol tuyo!'):ours||!have?T('Goal!','¡Gol!'):T(`Goal for ${esc(club(e.team))}`,`Gol de ${esc(club(e.team))}`);
    show('goal'+(ours||!have?'':' against'),`<h2>${head}</h2><p class="who">${who} <span>${Math.floor(e.min??0)}'</span></p>${e.own?`<p>${T('Own goal','En contra')}</p>`:''}${e.other?`<p>${isMe(e.other)?T('Your assist','Asistencia tuya'):T('Assist: ','Asistencia: ')+esc(specs.get(e.other)?.name??'')}</p>`:''}${scoreLine()}`,secs);
  }
  // shots, possession and me: used at half-time and full time
  function sums() {
    const r=Match.result(m), row=(a,l,b)=>`<div><b>${a}</b><span>${l}</span><b>${b}</b></div>`, p=mine(), s=p?.stats, played=p&&(p.on||r.players[me]?.min>0);
    return `<div class="mv-sums">${row(r.shots[0],T('Shots','Tiros'),r.shots[1])}${row(Math.round(r.poss[0])+'%',T('Possession','Posesión'),Math.round(r.poss[1])+'%')}</div>`+
      (my?`<div class="mv-mine">${played?`<strong class="num ${level(p.rating)}">${p.rating.toFixed(1)}</strong><span>${T('Your rating','Tu puntaje')}<br>${stats(s).map(([n,l])=>`${n} ${l}`).join(', ')}</span>`:`<span>${T('You are on the bench','Estás en el banco')}</span>`}</div>`:'');
  }
  function atHalf() { if(halfDone)return; halfDone=true; if(quiet)return; for(const d of [0,.25])later(d,()=>snd('whistle')); show('half',`<h2>${T('Half-time','Entretiempo')}</h2>${scoreLine()}${sums()}`,3) }
  function atEnd() {
    over=true; setQuiet(false); acc=0; soon=null; hud(true); for(const d of [0,.25,.5])later(d,()=>snd('whistle'));
    const us=m.score[side], them=m.score[1-side], head=!have?T('Full time','Final'):us>them?T('You won','Ganamos'):us<them?T('You lost','Perdimos'):T('A draw','Empatamos');
    const scored=m.events.filter(e=>KIND[e.type]==='goal'), goals=scored.length?[0,1].map(t=>{ const by=new Map(); for(const e of scored)if(e.team===t)by.set(e.player,[...(by.get(e.player)||[]),Math.floor(e.min)+"'"+(e.own?T(' o.g.',' e.c.'):'')]); return `<ul>${[...by].map(([id,at])=>`<li${isMe(id)?' class="mine"':''}>${esc(specs.get(id)?.name??'')} ${at.join(' ')}</li>`).join('')}</ul>` }).join(''):'';
    show('end',`<h2>${head}</h2>${scoreLine()}${goals?`<div class="mv-goals">${goals}</div>`:''}${sums()}${clips.length?`<button type="button" class="mv-again" data-plays>${T(`Watch your plays again (${clips.length})`,`Ver tus jugadas de nuevo (${clips.length})`)}</button>`:''}<button type="button" class="go" data-go>${T('Continue','Seguir')}</button>`,Infinity);
    card.querySelector('[data-go]').onclick=()=>{ const r=Match.result(m); close(); onDone?.(r) };
  }
  // small delays run on the frame clock, so nothing outlives close()
  const timers=[]; const later=(s,fn)=>timers.push({s,fn});
  function setQuiet(q) { quiet=q; feed.setAttribute('aria-live',q?'off':'polite') }

  // ---- strip about me ----
  const stats=s=>{ if(!s)return[]; const pass=[`${s.passOk}/${s.passes}`,T('passes','pases')], n=(v,one,many)=>[v,v===1?T(...one):T(...many)], sh=n(s.shots,['shot','tiro'],['shots','tiros']), go=n(s.goals,['goal','gol'],['goals','goles']), tk=n(s.tackles,['tackle','quite'],['tackles','quites']), cut=n(s.intercepts,['cut','corte'],['cuts','cortes']);
    return my.role==='GK'?[n(s.saves,['save','atajada'],['saves','atajadas']),pass]:my.role==='CB'||my.role==='FB'?[tk,cut,pass]:my.role==='MF'?[pass,tk,sh]:[go,sh,pass] };
  function where() {
    const p=mine(), now=Match.clock(m);
    if(p?.on)return 'on';
    if(myOff&&now>=myOff.at)return 'off';
    if(!benched&&!myOn&&!setup[side?'away':'home'].bench?.some(b=>b.id===me))return 'off';
    return 'bench';
  }
  const put=(n,k,v)=>{ if(n&&n[k]!==v)n[k]=v };          // touch the page only on a real change
  let shape='', chosen=log.length>0;
  function hud(force) {
    for(const t of [0,1])put($(`[data-s="${t}"]`),'textContent',String(m.score[t]));
    const c=Match.clock(m); put($('[data-clock]'),'textContent',`${Math.floor(c)}:${String(Math.floor(c%1*60)).padStart(2,'0')}`);
    put($('[data-half]'),'textContent',over?T('Final','Final'):m.phase==='half'?T('Half-time','Entretiempo'):c<45?T('1st half','1er tiempo'):T('2nd half','2do tiempo'));
    if(coach)bench(); if(!my)return; bar();
    const p=mine(), st=where(), box=$('.mv-me');
    if(shape!==st||force){ shape=st; offer(); if(st==='off'||over)sheet(false); root.dataset.me=st; paint();
      box.innerHTML=st==='bench'?`${myOn?'':`<strong class="mv-rate num bench">${esc(my.num)}</strong>`}<div class="mv-wait"><b>${T('You are on the bench','Estás en el banco')}</b><span data-w></span></div>${myOn&&!live?`<button type="button" class="mv-jump" data-jump>${T('Jump to when I come on','Ir a cuando entro')}</button>`:''}`:
        `<strong class="mv-rate num"></strong><div class="mv-who"><b><i class="mv-dot" style="background:${mark}"></i>${esc(my.name)}</b><div class="mv-en"><div><i></i></div></div><span data-e></span></div><div class="mv-stats"></div>`;
      for(const b of root.querySelectorAll('[data-order],[data-pick]'))b.disabled=st==='off'||st==='bench'&&!myOn||over }
    if(st==='bench'){ const left=myOn?myOn.at-c:0; put(box.querySelector('[data-w]'),'textContent',!myOn?T('The coach does not plan to use you tonight.','El técnico no piensa ponerte hoy.'):left<=5?T('Get ready, you go on any moment.','Preparate, entrás en cualquier momento.'):T(`Expected on around minute ${myOn.at}.`,`Entrarías cerca del minuto ${myOn.at}.`)) }
    else if(p){ const r=box.querySelector('.mv-rate'), txt=p.rating.toFixed(1), e=Math.round(p.energy); put(r,'textContent',txt); put(r,'className','mv-rate num '+level(p.rating));
      if(lastRating!=null&&Math.abs(p.rating-lastRating)>=.15&&!quiet&&!calm){ r.animate([{transform:`translateY(${p.rating>lastRating?5:-5}px) scale(1.12)`},{transform:'none'}],350); lastRating=p.rating } lastRating??=p.rating;
      const bar=box.querySelector('.mv-en i'); put(bar,'className',e>55?'':e>30?'mid':'low'); bar.style.width=e+'%';
      put(box.querySelector('[data-e]'),'textContent',st==='off'?T('Your match is over','Terminó tu partido'):T('Energy ','Energía ')+e+'%');
      put(box.querySelector('.mv-stats'),'innerHTML',stats(p.stats).map(([n,l])=>`<span><b class="num">${n}</b>${l}</span>`).join('')) }
    const cur=orders.find(o=>o.id===p?.order)||orders[0];
    put($('[data-pick]'),'textContent',T(...cur.name));
    for(const b of root.querySelectorAll('[data-order]'))put(b,'ariaPressed',String(st!=='off'&&b.dataset.order===cur?.id));
    put($('.mv-hint'),'textContent',live&&sentT>0&&st!=='off'?T('Sent. Your player hears it in a moment.','Enviado. Tu jugador lo escucha enseguida.'):st==='bench'?(!myOn?'':chosen||p?.order!==orders[0].id?T('You will come on with this instruction.','Vas a entrar con esta instrucción.'):T('Choose now how you will play when you come on.','Elegí desde ahora cómo vas a jugar cuando entres.')):st==='off'?'':cur?T(...cur.text):T('Pick how you want to play.','Elegí cómo querés jugar.'));
  }

  // ---- the coach: style, formation and changes, on a sheet that stops the match ----
  let out=null; const plan=()=>m.subs.filter(s=>s.live&&m.byId.get(s.off).team===side), leftOver=()=>Match.SUBS-Match.changes(m,side), styleName=t=>T(...Match.STYLES[m.teams[t].style].name);
  function bench() {
    const n=leftOver(), p=plan(), tired=m.teams[side].list.slice(1).filter(p=>p.energy<68).sort((a,b)=>a.energy-b.energy).slice(0,2);
    put($('[data-bs]'),'textContent',T('You play: ','Jugamos: ')+styleName(side)+T('. They: ','. Ellos: ')+styleName(1-side)); put($('[data-bn]'),'textContent',n+(n===1?T(' sub',' cambio'):T(' subs',' cambios')));
    put($('[data-bt]'),'textContent',p.length?T('Ready to go on: ','Por entrar: ')+p.map(s=>specs.get(s.on).name).join(', '):tired.length?T('Tired: ','Cansados: ')+tired.map(p=>`${p.spec.name} ${Math.round(p.energy)}%`).join(', '):T('Everybody still has legs.','Todos tienen piernas todavía.')); $('[data-boss]').disabled=over;
  }
  function boss(on) {
    menu=on; const box=$('.mv-plays'); box.hidden=!on; if(!on){ out=null; last=performance.now(); acc=0; bench(); return }
    const S=Match.STYLES, tm=m.teams[side], foe=m.teams[1-side].style, vs=k=>S[k].beats===foe?[1,T('beats theirs','le gana a la de ellos')]:S[foe].beats===k?[-1,T('loses to theirs','pierde con la de ellos')]:[0,T('even','parejo')], waits=plan(), n=leftOver(), y=box.querySelector('.boss')?.scrollTop||0;
    const role=r=>T(...ROLES[r].short), row=(p,k)=>{ const w=waits.find(s=>s.off===p.id||s.on===p.id), used=!p.on&&p.from>=0; return `<button type="button" data-${k}="${esc(p.id)}" aria-pressed="${k==='off'&&out===p.id}" ${w||used||k==='on'&&!out||n<=0?'disabled':''}><b>${role(k==='off'?p.role:p.spec.role)}</b><span>${esc(p.spec.name)}<small>${w?(k==='off'?T('about to go off','por salir'):T('about to go on','por entrar')):used?T('already went off','ya salió'):k==='off'?`<i class="${p.energy>=70?'':p.energy>45?'mid':'low'}" style="width:${Math.round(p.energy*.4)}px"></i>${Math.round(p.energy)}%`:T('level ','nivel ')+Math.round(Player.overall(p.spec.attrs,out?m.byId.get(out).role:p.spec.role))}</small></span>${k==='off'?`<strong class="num">${p.rating.toFixed(1)}</strong>`:''}</button>` };
    box.innerHTML=`<header><h2>${T('Your changes','Tus cambios')}</h2><p>${live?sentT>0?T('Sent to the pitch.','Ya se lo dijeron al equipo.'):T('The match goes on while you decide.','El partido sigue mientras decidís.'):T('The match waits for you.','El partido te espera.')}</p><button type="button" data-shut aria-label="${T('Close','Cerrar')}">×</button></header><div class="boss">
      <h3>${T('Style. They play: ','Estilo. Ellos juegan: ')}${styleName(1-side).toLowerCase()}</h3><div class="three">${Object.keys(S).map(k=>{ const [g,t]=vs(k); return `<button type="button" data-style="${k}" aria-pressed="${tm.style===k}"><b>${T(...S[k].name)}</b><small class="${g>0?'yes':g<0?'no':''}">${t}</small></button>` }).join('')}</div>
      <h3>${T('Formation','Formación')}</h3><div class="four">${["433","442","4231","352"].map(k=>`<button type="button" data-shape="${k}" aria-pressed="${tm.S===Match.SHAPES[k]}"><b>${[...k].join('-')}</b></button>`).join('')}</div>
      <h3>${n>0?T(`Substitutions, ${n} left`,n===1?'Te queda 1 cambio':`Te quedan ${n} cambios`):T('No substitutions left','No te quedan cambios')}</h3><p>${n<=0?'':out?T(`${esc(specs.get(out).name)} goes off. Who goes on?`,`Sale ${esc(specs.get(out).name)}. ¿Quién entra?`):T('Tap who goes off, then who goes on. They change at the next stoppage. Under 70% of energy a man plays worse.','Tocá quién sale y después quién entra. Cambian cuando se para el juego. Con menos de 70% de energía se juega peor.')}</p>
      <div class="two-l"><div>${tm.list.map(p=>row(p,'off')).join('')}</div><div>${m.players.filter(p=>p.team===side&&!p.on).map(p=>row(p,'on')).join('')}</div></div></div>`;
    box.querySelector('.boss').scrollTop=y;
  }
  const order=q=>{ if(live){ live.send(q); sentT=3; snd('tone',520,.08,'triangle',.08); return true } if(Match.apply(m,q)===false)return false; onOrder?.(q); snd('tone',520,.08,'triangle',.08); return true };
  // Left to the assistant when the coach skips to the end: he changes the most tired men from minute 60 on.
  function assistant() {
    let n=leftOver(); const busy=new Set(plan().flatMap(s=>[s.off,s.on])), bench=m.players.filter(p=>p.team===side&&!p.on&&p.from<0&&p.spec.role!=='GK'&&!busy.has(p.id));
    const tired=m.teams[side].list.slice(1).filter(p=>!busy.has(p.id)&&p.energy<100-(m.t>1200?28:0)).sort((a,b)=>a.energy-b.energy); let at=Math.max(m.t,1210);
    for(const p of tired){ if(n<=0||at>1720)break; const i=bench.findIndex(b=>b.spec.role===p.role); if(i<0)continue; const q={t:Math.round(at*10)/10,off:p.id,on:bench.splice(i,1)[0].id}; queue.push(q); onOrder?.(q); at+=130; n-- } queue.sort((a,b)=>a.t-b.t);
  }

  // ---- drawing ----
  function layout() {
    const w=root.clientWidth, h=root.clientHeight; if(!w||!h)return; root.classList.toggle('tall',h>=740); root.classList.toggle('compact',h<740); root.classList.toggle('wide',w>=440);
    const f=field.getBoundingClientRect();
    // One column of controls beside the pitch, or a row under it: whichever leaves the bigger pitch. The canvas never goes
    // under them, so neither does a player or a name. EDGE keeps a man on the touchline whole.
    const fit=(w,h)=>Math.min(h/112,(w-EDGE*2)/B); rails=f.height>=292&&fit(w-COL,f.height)>=fit(w,f.height-54); root.classList.toggle('rails',rails);
    W=view.clientWidth; H=view.clientHeight; dpr=Math.min(devicePixelRatio||1,2.5); cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr);
    whole=fit(W,H); if(!follow||!cam)cam={u:B/2,v:L/2,k:whole}; for(const k of looks.values())k.made.clear();
  }
  function aim(real) {
    let u=B/2,v=L/2,k=whole; const lim=(x,h,p,max)=>h*2>max+p*2?max/2:U.clamp(x,h-p,max+p-h);
    if(rep){ k=whole*1.9; u=lim(toU(ball.x,ball.y),W/2/k,4.5,B); v=toV(ball.x)+H*.2/k }
    else if(follow){ const p=mine(), bu=toU(ball.x,ball.y), bv=toV(ball.x); let du=0,dv=0; u=bu;v=bv; if(p?.on){ const pu=toU(p.x,p.y),pv=toV(p.x); u=(bu+pu)/2;v=(bv+pv)/2;du=Math.abs(bu-pu);dv=Math.abs(bv-pv) }
      k=U.clamp(Math.min((W-70)/(du+6),(H-80)/(dv+10)),whole*1.25,whole*2.1);
      const hw=W/2/k,hh=H/2/k; u=lim(u,hw,4.5,B); v=lim(v,hh,4,L) }
    const s=calm?1:1-Math.exp(-real*4.5), z=calm?1:1-Math.exp(-real*2.4); cam.u+=(u-cam.u)*s;cam.v+=(v-cam.v)*s;cam.k+=(k-cam.k)*z;
    // the glide may lag behind a sprint, but I never leave the picture
    const p=follow&&!rep&&mine(); if(p?.on){ const pu=toU(p.x,p.y), pv=toV(p.x), a=Math.max(0,W/2-28)/cam.k, b=Math.max(0,H/2-46)/cam.k; cam.u=U.clamp(cam.u,pu-a,pu+a); cam.v=U.clamp(cam.v,pv-b,pv+b) }
  }
  // stands and boards, drawn once: 5 px a metre, from (-40,-22) to (108,127)
  function stands() {
    stand=document.createElement('canvas'); stand.width=740; stand.height=745; const c=stand.getContext('2d'), r=U.rng(setup.seed); c.scale(5,5); c.translate(40,22);
    c.fillStyle='#0b2233';c.fillRect(-40,-22,148,149); const hc=CLUB[setup.home.club], cols=[hc.c1,hc.c1,hc.c2,'#ffffff','#e2b08a','#24567c','#24567c'];
    c.globalAlpha=.5; for(let v=-21;v<127;v+=1.7)for(let u=-39;u<108;u+=1.7){ if(u>-7&&u<B+7&&v>-6&&v<L+6)continue; c.fillStyle=r.pick(cols); c.beginPath(); c.arc(u+r()*.6,v+r()*.6,.58,0,7); c.fill() }
    c.globalAlpha=1; c.fillStyle='#12344b'; c.fillRect(-7,-6,B+14,L+12);
    c.fillStyle='#2f8540'; c.fillRect(-4.6,-3.9,B+9.2,L+7.8);
    for(let i=0;i<14;i++){ c.fillStyle=i%2?'#7cc3ee':'#ffffff'; c.fillRect(-5.4,-3.9+i*(L+7.8)/14,.8,(L+7.8)/14); c.fillRect(B+4.6,-3.9+i*(L+7.8)/14,.8,(L+7.8)/14) }
    for(let i=0;i<10;i++){ c.fillStyle=i%2?'#7cc3ee':'#ffffff'; for(const y of [-4.7,L+3.9])c.fillRect(-5.4+i*(B+10.8)/10,y,(B+10.8)/10,.8) }
  }
  function pitch(c,k) {
    for(let i=0;i<14;i++){ c.fillStyle=i%2?'#3a9349':'#42a052'; c.fillRect(-1.5,i*7.5,B+3,7.55) }
    c.fillStyle='#3a9349'; c.fillRect(-1.5,-1.5,B+3,1.5); c.fillRect(-1.5,L,B+3,1.5);
    c.strokeStyle='rgba(255,255,255,.82)'; c.lineWidth=Math.max(.14,1.2/k); c.beginPath();
    c.rect(0,0,B,L); c.moveTo(0,L/2);c.lineTo(B,L/2); c.moveTo(B/2+9.15,L/2);c.arc(B/2,L/2,9.15,0,7);
    for(const f of [0,1]){ const y=d=>f?L-d:d; c.rect(B/2-20.16,Math.min(y(0),y(16.5)),40.32,16.5); c.rect(B/2-9.16,Math.min(y(0),y(5.5)),18.32,5.5);
      const a=Math.acos(5.5/9.15), m0=f?-Math.PI/2:Math.PI/2; c.moveTo(B/2+Math.cos(m0-a)*9.15,y(11)+Math.sin(m0-a)*9.15); c.arc(B/2,y(11),9.15,m0-a,m0+a) }
    for(const [u,v,a] of [[0,0,0],[B,0,1],[B,L,2],[0,L,3]]){ c.moveTo(u+Math.cos(a*Math.PI/2),v+Math.sin(a*Math.PI/2)); c.arc(u,v,1,a*Math.PI/2,(a+1)*Math.PI/2) } c.stroke();
    c.fillStyle='#fff'; for(const v of [11,L/2,L-11]){ c.beginPath(); c.arc(B/2,v,Math.max(.25,1.5/k),0,7); c.fill() }
    for(const f of [0,1]){ const y=f?L:-2.6; c.fillStyle='rgba(255,255,255,.22)'; c.fillRect(B/2-3.66,y,7.32,2.6); c.strokeStyle='rgba(255,255,255,.4)'; c.lineWidth=.8/k; c.beginPath(); for(let i=1;i<8;i++){c.moveTo(B/2-3.66+i*.915,y);c.lineTo(B/2-3.66+i*.915,y+2.6)} for(let i=1;i<3;i++){c.moveTo(B/2-3.66,y+i*.87);c.lineTo(B/2+3.66,y+i*.87)} c.stroke();
      c.strokeStyle='#fff'; c.lineWidth=Math.max(.3,2/k); c.beginPath(); c.moveTo(B/2-3.66,f?L:0); c.lineTo(B/2-3.66,f?L+2.6:-2.6); c.lineTo(B/2+3.66,f?L+2.6:-2.6); c.lineTo(B/2+3.66,f?L:0); c.stroke() }
  }
  // a player token, painted once per size and then stamped
  function token(k,R) {
    const key=Math.round(R*2)/2; let s=k.made.get(key); if(s)return s;
    const p=k.p, t=skin[p.team], who=p.spec, fill=who.role==='GK'?t.keeper:t.fill, rim=who.role==='GK'?DEEP:t.rim, isme=isMe(p.id), pad=4, q=(key+pad)*2;
    s=document.createElement('canvas'); s.width=s.height=Math.ceil(q*dpr); s.q=q; s.R=key; const c=s.getContext('2d'); c.scale(dpr,dpr); c.translate(q/2,q/2);
    const disc=(r,f)=>{ c.fillStyle=f; c.beginPath(); c.arc(0,0,r,0,7); c.fill() };
    c.fillStyle='rgba(5,30,15,.38)'; c.beginPath(); c.arc(1.2,2,key+.6,0,7); c.fill();
    disc(key,DEEP); if(isme){ disc(key-1,mark); disc(key-1-key*.24,DEEP); disc(key-2.2-key*.24,fill) } else { disc(key-1,rim); disc(key-1-Math.max(1.3,key*.14),fill) }
    const f=(isme?1:1.22)*key; c.font=`900 ${f}px ${FACE}`; c.textAlign='center'; c.textBaseline='alphabetic'; c.fillStyle=light(fill)>.58?DEEP:'#fff'; const g=c.measureText(String(who.num)); c.fillText(String(who.num),0,(g.actualBoundingBoxAscent-g.actualBoundingBoxDescent)/2);
    if(k.made.size>12)k.made.clear(); k.made.set(key,s); return s;
  }
  function label(c,text,x,y,R,mineL) {
    const f=mineL?14:12.5; c.font=`800 ${f}px ${FACE}`; const w=c.measureText(text).width+(mineL?12:9), h=f+(mineL?5:3); x=U.clamp(x,w/2+3,W-w/2-3); let top=y-R-h-3; if(top<3)top=y+R+4;
    c.fillStyle=mineL?mark:'rgba(255,255,255,.92)'; c.beginPath(); c.roundRect(x-w/2,top,w,h,4); c.fill(); if(mineL){c.strokeStyle=DEEP;c.lineWidth=1;c.stroke()}
    c.fillStyle=mineL?onMark:DEEP; c.textAlign='center'; c.textBaseline='middle'; c.fillText(text,x,top+h/2+.8);
  }
  function draw(alpha,real) {
    if(!W)return; aim(real); const c=ctx, k=cam.k, X=u=>W/2+(u-cam.u)*k, Y=v=>H/2+(v-cam.v)*k; if(!stand)stands();
    c.setTransform(dpr,0,0,dpr,0,0); c.fillStyle='#0b2233'; c.fillRect(0,0,W,H); c.drawImage(stand,X(-40),Y(-22),148*k,149*k);
    c.setTransform(dpr*k,0,0,dpr*k,dpr*X(0),dpr*Y(0)); pitch(c,k); c.setTransform(dpr,0,0,dpr,0,0);
    const R=U.clamp(k*2.15,7.5,14), RM=R*1.5; pulse+=real; let meAt=null, holder=null; const names=[];
    const turn=1-Math.exp(-real*9);
    const others=[];
    for(const q of looks.values()) {
      const p=q.p; if(rep?!q.show:!p.on)continue; const vx=rep?(q.x-q.x0)/DT:p.vx, vy=rep?(q.y-q.y0)/DT:p.vy, x=U.lerp(q.x0,q.x,alpha), y=U.lerp(q.y0,q.y,alpha), sx=X(toU(x,y)), sy=Y(toV(x)), isme=isMe(p.id);
      const du=toU(vx,vy)-toU(0,0), dv=toV(vx)-toV(0), v=Math.hypot(du,dv); q.v+=(v-q.v)*turn; if(v>.4){ let d=Math.atan2(dv,du)-q.a; d=Math.atan2(Math.sin(d),Math.cos(d)); q.a+=d*turn }
      q.sx=sx;q.sy=sy; if(p.id===(rep?rep.own:m.ball.owner))holder=q; if(isme){ meAt=q; continue }
      others.push(q); if(p.spec.friend||rep&&inDuel(rep.c.d,p.id))names.push(q);
    }
    // friends' names go under the tokens, so they never hide a player
    for(const q of names)label(c,q.p.spec.name,q.sx,q.sy,R,false);
    for(const q of others){ nose(c,q.sx,q.sy,q.a,R,q.v,'rgba(255,255,255,.9)'); const s=token(q,R); c.drawImage(s,q.sx-s.q/2,q.sy-s.q/2,s.q,s.q) }
    if(meAt)meToken(c,meAt,RM,1);
    else if(my&&!rep&&cam.k<whole*1.1&&where()==='bench'){ const q=looks.get(me); if(q){ q.sx=Math.max(X(-3.2),R*1.5+7); q.sy=Y(L/2); q.v=0; meToken(c,q,RM,.95) } }
    drawBall(c,alpha,real,k,X,Y,holder,R,RM);
    // both cards pop up over the two players
    if(!rep){ pops=pops.filter(p=>(p.t+=real)<1.7); for(const p of pops)for(const h of p.d.sides){ const q=looks.get(h.id); if(!q?.p.on||q.sx==null)continue; const att=h===p.d.sides[0], good=p.d.win==null?null:att===p.d.win, r=isMe(h.id)?RM:R, z=calm?1:Math.min(1,p.t*7), x=q.sx+r+13, y=q.sy-r*.6-4;
      c.globalAlpha=Math.min(1,(1.7-p.t)*3); c.fillStyle=good==null?'#fff':good?SUN:'#e4573d'; c.beginPath(); c.roundRect(x-15*z,y-10*z,30*z,20*z,5); c.fill(); c.strokeStyle=DEEP; c.lineWidth=1.5; c.stroke(); c.font=`900 ${16*z}px ${FACE}`; c.textAlign='center'; c.textBaseline='middle'; c.fillStyle=good===false?'#fff':DEEP; c.fillText(h.total,x,y+1); c.globalAlpha=1 } }
    if(paper.length){ paper=paper.filter(b=>b.y<H+10); for(const b of paper){ b.x+=(b.vx+Math.sin(pulse*3+b.a)*30)*real; b.y+=b.vy*real; b.a+=real*5; c.save(); c.translate(b.x,b.y); c.rotate(b.a); c.fillStyle=b.c; c.fillRect(-b.s,-b.s*.6,b.s*2,b.s*1.2); c.restore() } }
  }
  // little pointer on the rim: which way he runs, longer when faster
  function nose(c,x,y,a,r,v,col) { if(v<.8)return; const n=Math.min(1,v/7)*r*.55+1.5; c.fillStyle=col; c.beginPath(); c.moveTo(x+Math.cos(a)*(r+n),y+Math.sin(a)*(r+n)); c.lineTo(x+Math.cos(a+.5)*r,y+Math.sin(a+.5)*r); c.lineTo(x+Math.cos(a-.5)*r,y+Math.sin(a-.5)*r); c.fill() }
  function meToken(c,q,r,op) {
    const w=calm?.5:.5+.5*Math.sin(pulse*4); c.strokeStyle=mark; c.globalAlpha=.7-.35*w; c.lineWidth=2.5; c.beginPath(); c.arc(q.sx,q.sy,r+3+w*4,0,7); c.stroke(); c.globalAlpha=1;
    nose(c,q.sx,q.sy,q.a,r,q.v,mark); const s=token(q,r); c.globalAlpha=op; c.drawImage(s,q.sx-s.q/2,q.sy-s.q/2,s.q,s.q); c.globalAlpha=1; label(c,q.p.spec.name,q.sx,q.sy,r+5,true);
  }
  function drawBall(c,alpha,real,k,X,Y,holder,R,RM) {
    const x=U.lerp(ball.x0,ball.x,alpha), y=U.lerp(ball.y0,ball.y,alpha), z=U.lerp(ball.z0,ball.z,alpha); let gx=X(toU(x,y)), gy=Y(toV(x)), want=[0,0];
    // tokens are bigger than men, so a ball at someone's feet is nudged to the rim, where it can be seen
    if(holder&&z<1){ const r=(isMe(holder.p.id)?RM:R)+2, dx=gx-holder.sx, dy=gy-holder.sy, d=Math.hypot(dx,dy); if(d<r){ const ax=Math.cos(holder.a),ay=Math.sin(holder.a), f=d>1.5; want=[(f?dx/d*.5+ax*.5:ax)*r-dx,(f?dy/d*.5+ay*.5:ay)*r-dy] } }
    const e=1-Math.exp(-real*14); push[0]+=(want[0]-push[0])*e; push[1]+=(want[1]-push[1])*e; gx+=push[0]; gy+=push[1];
    const r=U.clamp(k*1.15,4.3,6.6)*(1+Math.min(z,8)*.09), up=Math.min(z,10)*k*.75, by=gy-up, fast=rep?Math.hypot(ball.x-ball.x0,ball.y-ball.y0)/DT>15&&!rep.own:Math.hypot(m.ball.vx||0,m.ball.vy||0)>15&&!m.ball.owner;
    trail.push({x,y,z,fast}); if(trail.length>16)trail.shift();
    c.lineCap='round'; for(let i=1;i<trail.length;i++){ const a=trail[i-1],b=trail[i]; if(!b.fast)continue; const f=i/trail.length; c.strokeStyle=`rgba(255,255,255,${f*.55})`; c.lineWidth=r*1.5*f; c.beginPath(); c.moveTo(X(toU(a.x,a.y)),Y(toV(a.x))-Math.min(a.z,10)*k*.75); c.lineTo(X(toU(b.x,b.y)),Y(toV(b.x))-Math.min(b.z,10)*k*.75); c.stroke() }
    c.fillStyle='rgba(4,24,12,.45)'; c.beginPath(); c.ellipse(gx+1.5+up*.25,gy+2,r,r*.7,0,0,7); c.fill();
    c.fillStyle='rgba(255,255,255,.34)'; c.beginPath(); c.arc(gx,by,r+3.5,0,7); c.fill();
    c.fillStyle=DEEP; c.beginPath(); c.arc(gx,by,r+1.4,0,7); c.fill(); c.fillStyle='#fff'; c.beginPath(); c.arc(gx,by,r,0,7); c.fill(); c.fillStyle=DEEP; c.beginPath(); c.arc(gx,by,r*.36,0,7); c.fill();
  }

  // ---- clock ----
  // a card stops the match, except in the pauses the match has anyway: people walk back, the ten minutes stay ten
  let bossT=0; const stalled=()=>!live&&hold>0&&m.phase!=='goal'&&m.phase!=='half';
  function frame(now) {
    if(closed)return; raf=requestAnimationFrame(frame);
    const real=Math.min(.1,Math.max(0,(now-last)/1000)); last=now; if(document.hidden)return;
    if(rep)return rerun(real); if(menu&&!live)return draw(1,0);
    if(sentT>0)sentT-=real;
    if(live&&!quiet&&!over){ const n=live.now(); if(n<0){ if(!wait0){ wait0=true; show('wait',`<h2>${T('The teams walk out','Salen los equipos')}</h2>`,60) } } else { if(wait0){ wait0=false; hide() } if(n-m.t>12&&!Match.done(m)){ target=n; setQuiet(true); show('wait',`<h2>${T('Catching up','Poniéndote al día')}</h2>`,0) } } }
    const t0=performance.now();
    for(let i=timers.length;i--;)if((timers[i].s-=real)<=0)timers.splice(i,1)[0].fn();
    minorT-=real; if(sureT>0&&(sureT-=real)<=0)sure(false);
    if(soon&&(soon.t-=real)<=0){ const f=soon.fn; soon=null; f() }
    if(hold>0&&(hold-=real)<=0)hide();
    if(quiet){ // running ahead: as many steps as fit in a slice of the frame, so the phone never freezes
      const stop=performance.now()+11, ahead=()=>!Match.done(m)&&(jump?!mine().on:m.t<target-1e-6); do{ for(let i=0;i<20&&ahead();i++)advance() }while(ahead()&&performance.now()<stop); acc=0;
      if(!Match.done(m)&&!ahead()){ jump=false; setQuiet(false); hide(); hud(true); onCard() } }
    else if(!over&&!stalled()){ if(live)acc=Math.max(0,live.now()-m.t); else acc+=real*RATE*speed; let n=0; while(acc>=DT&&n<MAX_STEPS&&!stalled()&&!Match.done(m)){ advance(); acc-=DT; n++ } if(acc>=DT)acc=acc%DT }
    if(!over&&Match.done(m)&&!hold&&!soon)atEnd();
    draw(over?1:Math.min(1,acc/DT),real);
    if((hudT-=real)<=0){ hudT=.2; hud(); if(live&&menu&&coach&&(bossT=(bossT+1)%6)===0)boss(true) }
    cost+=(performance.now()-t0-cost)*.05;
  }

  // ---- controls ----
  function sure(on) { const b=$('[data-skip]'); if(!b)return; sureT=on?3:0; b.textContent=on?T('Sure?','¿Seguro?'):T('End','Final'); b.classList.toggle('ask',on) }
  function paint() { for(const b of root.querySelectorAll('[data-speed]'))b.ariaPressed=String(+b.dataset.speed===speed); const fo=$('[data-follow]'), withMe=my&&where()==='on'; fo.ariaPressed=String(follow); fo.classList.toggle('two',!withMe); put($('[data-fl]'),'textContent',withMe?T('Follow','Seguir'):T('Follow ball','Seguir pelota'));
    const s=$('[data-sound]'), off=!!Sound?.muted; s.innerHTML=svg(off?'mute':'sound'); s.setAttribute('aria-label',off?T('Turn sound on','Activar sonido'):T('Turn sound off','Silenciar')) }
  function click(e) {
    const b=e.target.closest('button'); if(!b)sheet(false); if(!b||b.disabled)return; Sound?.on(); const d=b.dataset;
    if('stop' in d)return endReplay(); if('shut' in d)return coach?boss(false):plays(false);
    if(coach&&('boss' in d||menu)){ if(quiet||over)return; const t=m.t;
      if(d.off)out=out===d.off?null:d.off; else if(d.on){ if(order({t,off:out,on:d.on}))out=null } else if(d.style)order({t,team:side,style:d.style});
      else if(d.shape&&m.teams[side].S!==Match.SHAPES[d.shape]){ const ids=coach.place(d.shape,m.teams[side].list.map(p=>p.id)); order({t,team:side,shape:d.shape,ids}) }
      return boss(true) }
    if('replay' in d)return replay(+d.replay,'back' in d); if('plays' in d){ if(!quiet)plays(true); return }
    if(rep)return;
    if(d.speed){ speed=+d.speed; paint() }
    else if('follow' in d){ follow=!follow; paint() }
    else if('sound' in d){ if(Sound)Sound.muted=!Sound.muted; paint() }
    else if('skip' in d){ if(over||quiet)return; if(sureT<=0)return sure(true); sure(false); if(coach)assistant(); soon=null; setQuiet(true); target=Infinity; show('wait',`<h2>${T('Playing it out','Jugando lo que queda')}</h2>`,0) }
    else if('pick' in d)sheet(!root.classList.contains('open'));
    else if('jump' in d){ if(over||quiet||where()!=='bench')return; sheet(false); hide(); soon=null; jump=true; setQuiet(true); show('wait',`<h2>${T('On to your minute','Vamos a tu minuto')}</h2>`,0) }
    else if(d.order&&(where()==='on'||where()==='bench'&&myOn)){ const o=d.order; chosen=true; sheet(false); if(mine()?.order===o)return hud(); const t=m.t; if(live){ live.send({order:o}); sentT=3; snd('tone',520,.08,'triangle',.08); return hud() } if(Match.instruct(m,me,o)===false)return; onOrder?.({t,order:o}); snd('tone',520,.08,'triangle',.08); hud() }
  }
  const wake=()=>{ last=performance.now(); acc=0 };
  const watch=new ResizeObserver(layout);
  function close() { if(closed)return; closed=true; cancelAnimationFrame(raf); root.removeEventListener('click',click); document.removeEventListener('visibilitychange',wake); watch.disconnect(); timers.length=0; soon=null; root.remove() }

  remember(); root.addEventListener('click',click); document.addEventListener('visibilitychange',wake); watch.observe(root); watch.observe(field);
  layout(); paint(); hud(true); layout(); Sound?.on();     // twice: the strip about me takes its height only once it is filled
  // tokens carry numbers: repaint them once the web font is in
  document.fonts?.load(`900 12px ${FACE}`).then(()=>{ if(!closed)for(const k of looks.values())k.made.clear() },()=>{});
  if(quiet){ setQuiet(true); show('wait',`<h2>${T('Catching up','Poniéndote al día')}</h2>`,0) }
  raf=requestAnimationFrame(frame);
  const feedLog=l=>{ let ok=true; for(const q of l){ if(q.t<m.t-1e-6)ok=false; else queue.push(q) } queue.sort((a,b)=>a.t-b.t); return ok };
  return {close, feed:feedLog, peek:()=>({m,cost,W,H,k:cam?.k,rails,looks,skin,ball,whole,clips,rep}) };
}
window.MatchView={sum,chip,open,strips,verdict};
}
