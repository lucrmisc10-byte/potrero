"use strict"; // keeps the functions in the block below off window
// The match itself: 22 players and a ball, one step every 0.1 s of simulated time. No drawing, no clock, no DOM.
// Same setup and same instructions at the same t give the same match on every phone. For that reason this file uses
// only + - * / and Math.sqrt on its numbers: browsers may round sin, exp or pow differently, and one different
// last digit would grow into a different result.
//
// Two coordinate systems. "Pitch": x 0-105, y 0-68, home attacks x=105. "Own" (names starting with a, or X()/Y()):
// as each team sees it, always attacking 105, with its left wing at y=0. Tactics are written in own coordinates.
{
const DT=.1, LENGTH=1800, HALF=900, W=105, H=68, POST=3.66, BAR=2.44, G=9.81;
const ROLL=.28, GRASS=.6, AIR=.06;                     // how rolling and flying balls slow down
// How much one point of each skill matters to the player who has it. It has to be a lot: you should see your own training.
// But eleven players a little better, all at once, would then win 5-0 every night. So the average gap between the two
// teams is shrunk to GAP of its size before kick-off, while each player keeps his full distance from his own teammates.
const SCALE0={gap:.4,edge:3,past:.25}, SPREAD={strength:.45,stamina:.6,aerial:.4,touch:.8,dribble:.7,pass:1,shoot:1,move:.8,tackle:.75,keep:.85};
const {clamp,lerp}=U, sqrt=Math.sqrt, abs=Math.abs, min=Math.min, max=Math.max;
const len=(x,y)=>sqrt(x*x+y*y), gap=(a,b)=>len(a.x-b.x,a.y-b.y);
const sig=x=>.5+.5*x/sqrt(4+x*x);                      // smooth step 0-1, slope 1/4 in the middle

const ORDERS=[
 {id:'balanced',name:['Balanced','Equilibrado'],text:['Read the game and decide for yourself.','Leé el partido y decidí vos.']},
 {id:'shoot',name:['Shoot more','Rematá más'],text:['Shoot from further out. More shots, which use your finishing cards, but harder ones.','Probá de más lejos. Más remates, con tus cartas de definición, pero más difíciles.'],roles:['FB','MF','WG','ST']},
 {id:'dribble',name:['Dribble more','Gambeteá más'],text:['Take your man on. More dribbles, so your dribbling cards decide more, and more balls lost if they are bad.','Encará. Más gambetas: tus cartas de gambeta pesan más, y perdés más pelotas si son malas.'],roles:['FB','MF','WG','ST']},
 {id:'simple',name:['Play simple','Jugá simple'],text:['Short, safe passes and no dribbling. You lose fewer balls and create less. Your short pass score decides how many arrive.','Pases cortos y seguros, sin gambetas. Perdés menos y creás menos. Tu puntaje de pase corto decide cuántos llegan.']},
 {id:'risky',name:['Risky passes','Pases de riesgo'],text:['Look for through balls and crosses. More chances for the team, and more balls given away. Uses your passing and crossing cards.','Buscá el pase filtrado y el centro. Más ocasiones y más pelotas regaladas. Usa tus cartas de pase y centro.']},
 {id:'tackle',name:['Hard tackling','Marcá fuerte'],text:['Go and win it. More tackles, which use your tackling cards, more fouls, and you tire sooner.','Salí a ganarla. Más quites, con tus cartas de quite, más faltas y te cansás antes.'],roles:['CB','FB','MF','WG','ST']},
 /* old: no longer offered, but matches saved with them still play the same */
 {id:'forward',old:true,name:['Get forward','Andá al ataque'],text:['Play higher and run behind. You leave space at your back and you tire sooner.','Jugá más arriba y picá al espacio. Dejás huecos atrás y te cansás antes.'],roles:['CB','FB','MF','WG','ST']},
 {id:'hold',old:true,name:['Hold position','Cuidá tu lugar'],text:['Stay behind the ball. Safer at the back and it saves energy, but you help less in attack.','Quedate detrás de la pelota. Más seguridad y menos desgaste, pero ayudás menos arriba.'],roles:['CB','FB','MF','WG','ST']},
 {id:'press',old:true,name:['Press hard','Presioná fuerte'],text:['Chase the ball from further away. You win more balls, give away more fouls and tire fast.','Salí a buscar la pelota desde más lejos. Recuperás más, hacés más faltas y te cansás rápido.'],roles:['CB','FB','MF','WG','ST']},

 {id:'line',name:['Stay on your line','Quedate en la línea'],text:['More time to react to shots. Strikers who run through reach the ball before you.','Más tiempo para reaccionar a los remates. Los que pican al vacío llegan antes que vos.'],roles:['GK']},
 {id:'sweep',name:['Sweep up','Salí a cortar'],text:['Come out to cut balls behind your defence. Long shots catch you far from goal.','Salí a cortar pelotas a la espalda de tu defensa. Los remates lejanos te agarran adelantado.'],roles:['GK']}];

// The formations. y is the player's lane in own coordinates (left wing = 0). att/def: metres ahead of the back line with and
// without the ball. In all of them 0 is the goalkeeper, 3 and 4 the full-backs, 5 and 6 midfielders and 10 the striker who
// kicks off, because the restarts count on it. hold: a midfielder who stays behind the attack. drop: how far a second
// striker plays off the last man. k: where he stands at a kick-off. ca, cd: his place at corners for and against, up: he
// stays out of the marking there. A match without a formation is a 4-3-3.
const SLOTS=[
 {role:'GK',side:'C',y:34,att:0,def:0},
 {role:'CB',side:'L',y:25,att:0,def:0},{role:'CB',side:'R',y:43,att:0,def:0},
 {role:'FB',side:'L',y:8,att:8,def:.6},{role:'FB',side:'R',y:60,att:8,def:.6},
 {role:'MF',side:'C',y:34,att:12,def:8},{role:'MF',side:'L',y:22,att:22,def:11},{role:'MF',side:'R',y:46,att:22,def:11},
 {role:'WG',side:'L',y:7,att:34,def:18},{role:'WG',side:'R',y:61,att:34,def:18},
 {role:'ST',side:'C',y:34,att:40,def:28}];
const KICK=[4,27,27,31,31,38,44,44,50,50,43];
const CORNER_ATT=[[8,34],[95.5,30],[95,40],[62,22],[58,44],[82,27],[86,37],[93,34],[96,45],[90,46],[99,35]];
const CORNER_DEF=[[1.2,34],[6,31],[6.5,38],[4.5,28.5],[8,43],[11,35],[9.5,30],[14,40],[17,28],[18,44],[42,34]];
const shapeOf=(over={},out=[10,8,9])=>Object.assign(SLOTS.map((s,i)=>({k:[KICK[i],i===8?14:i===9?54:(over[i]||s).y??s.y],ca:CORNER_ATT[i],cd:CORNER_DEF[i],up:i>8,hold:i===5,drop:0,...s,...over[i]})),{out});
const SHAPES={
 '433':shapeOf(),
 '4231':shapeOf({5:{side:'L',y:27,att:12,def:8,k:[36,27]},6:{side:'R',y:41,att:17,def:9,k:[38,41]},7:{side:'C',y:34,att:29,def:17,k:[42.5,34]},8:{y:8,att:32,def:13},9:{y:60,att:32,def:13}}),
 '442':shapeOf({5:{side:'L',y:28,att:12,def:9,k:[38,28]},6:{side:'R',y:41,att:20,def:10},7:{role:'ST',side:'L',y:27,att:34,def:22,drop:4,k:[42,24]},8:{y:9,att:27,def:11},9:{y:59,att:27,def:11},10:{side:'R',y:40}},[10,8,7]),
 '352':shapeOf({1:{y:17,wide:1.1},2:{y:51,wide:1.1},3:{y:6,att:19,def:1.5,wing:.45},4:{y:62,att:19,def:1.5,wing:.45},8:{role:'CB',side:'C',y:34,att:-3,def:-1,k:[25,34],cd:[8,34.5]},9:{role:'ST',side:'L',y:27,att:36,def:20,drop:2.5,k:[42,24]},10:{side:'R',y:41}},[10,9,10])};
SHAPES['352'].plus=.009; SHAPES['442'].plus=.005;                // the engine plays a little better with wingers up front: even the formations out
// A coach's way of playing. Each beats one of the others, and each asks for different footballers: keys are the skills it
// leans on. usual is what an ordinary eleven has in those skills compared with its overall, so that 0 means neither suited nor not.
const STYLES={
 short:{name:['Short passing','Toque corto'],beats:'direct',more:1.3,keys:['pass','touch'],calm:.5,usual:-3.5},
 press:{name:['High press','Presión alta'],beats:'short',keys:['stamina','tackle'],calm:0,usual:-4},
 direct:{name:['Direct','Juego directo'],beats:'press',keys:['pace','aerial'],calm:-.6,usual:-6.4}};
const SUITS=.004, SUBS=5;                                       // skill for the whole side, for each point the eleven suits its style
// how well eleven footballers suit a style, in points: about -3 to 3
function suits(list,id){ const st=STYLES[id]; let s=0,n=0; for(const p of list){ if((p.at||p.role)==='GK')continue; n++; for(const k of st.keys)s+=p.attrs[k]/st.keys.length; const w=ROLES[p.role].w; for(const k in w)s-=p.attrs[k]*w[k] } return n?s/n-st.usual:0 }
function tune(m){ const COUNTER=m.counter; for(const tm of m.teams){ if(!tm.style){tm.edge=0;continue} const a=tm.style,b=tm.opp.style; tm.calm=STYLES[a].calm;
  tm.edge=(b?STYLES[a].beats===b?COUNTER*(STYLES[a].more||1)/2:STYLES[b].beats===a?-COUNTER*(STYLES[b].more||1)/2:0:0)+(tm.S.plus||0)+clamp(suits(tm.list.map(p=>p.spec),a),-4,4)*SUITS } }

/* ---------- duels ---------- */
// The simulation makes the situations, the higher total wins them. A total has three parts, all shown on screen:
//   card       one attempt of a drill, 0-100. The first header of the night uses the first header card, the second the
//              second; once the hand is used up, one of its cards at random. Plays he did not train use his physical cards
//              at three quarters. Neither: a person gets luck 0-50, an AI player luck 0-100, both weighted by his level.
//   level      his skill in that play, 0-20
//   situation  what the moment is worth (distance, angle, pressure, who got there first), to whichever side it helps
// It is measured so that with two lucky cards the attacker wins exactly as often as the situation deserves.
const CARD={dribble:'dribble',tackle:'tackle',header:'aerial',claim:'keep',finish:'shoot',saves:'keep',block:'tackle',run:'move',mark:'move',pass:'pass',intercept:'move',cross:'pass',control:'touch'};
const GENERIC='physical', SHARE=.75;
// minor: a scuffle far from goal, where little is at stake. It borrows a random card and does not use one up.
function card(m,p,drill,minor){
  const all=p.spec.real&&p.spec.cards||null, from=!all?null:all[drill]&&all[drill].length?drill:all[GENERIC]&&all[GENERIC].length?GENERIC:null;
  if(from){ const hand=all[from],n=hand.length,used=p.used[from]||0,k=!minor&&used<n?used:Math.floor(m.rng()*n); if(!minor)p.used[from]=used+1;
    if(hand[k]!=null){ const c={id:p.id,drill,score:Math.round(hand[k]*(from===GENERIC?SHARE:1))}; if(!minor||p.spec.real){c.k=k;c.n=n} if(from===GENERIC){c.phys=true;c.raw=hand[k]} return c } } // an attempt he never made is luck
  return {id:p.id,drill,score:Math.round(min(100,m.rng()*(p.spec.real?50:100)*(.35+.9*p.a[CARD[drill]]/100)))};
}
// A person's simple passes are not duels. The average of his rondo is the share of them that arrive tonight;
// without it, his physical training at three quarters. Never under PASS_MIN, which is also what no training at all gives.
const PASS_MIN=50;
function accuracy(spec){ const h=spec.real&&spec.cards||{}, from=h.rondo&&h.rondo.length?'rondo':h[GENERIC]&&h[GENERIC].length?GENERIC:null; let s=0; if(from)for(const x of h[from])s+=x||0;
  const raw=from?Math.round(s/h[from].length):0; return {from,raw,pct:min(100,max(PASS_MIN,Math.round(raw*(from===GENERIC?SHARE:1))))} }
// Evenly spread, so that 90 means nine of every ten and not a run of bad luck.
function arrives(m,p){ if(p.even==null)p.even=m.rng(); p.even+=p.acc.pct/100; if(p.even>=1){ p.even-=1; return true } return false }
// Where the pass goes, and who may touch it first. A bad one goes to the rival best placed for it.
function simple(m,p,x,y){ const ok=arrives(m,p); if(!ok){ const l=m.teams[1-p.team].list,o=nearest(l,x,y,l[0]); x=lerp(x,o.x+o.vx*.4,.8); y=lerp(y,o.y+o.vy*.4,.8) } return {ok,x,y} }
function sent(m,p,g){ const k=m.kick; if(k&&k.p===p){ k.first=g.ok?p.team:1-p.team; k.simple=true; if(g.ok)k.off=[] } }
// what a side brings: the best card, and a second man closes part of what is missing to 100
function side(m,cards){ let c=cards[0],b=0; for(let i=1;i<cards.length;i++){ if(cards[i].score>c.score){b=c.score;c=cards[i]}else b=max(b,cards[i].score) }
  return {id:c.id,card:c.score,help:Math.round(.6*b*max(0,1-c.score/100)),level:Math.round(clamp(m.byId.get(c.id).a[CARD[c.drill]],0,99)/5),situation:0,total:0} }
// a chance p of winning, in points: how far ahead the attacker starts
const points=p=>{ p=clamp(p,.01,.99); return Math.round(p>.5?98*(1-sqrt(2*(1-p))):-98*(1-sqrt(2*p))) };
function judge(m,kind,team,att,def,p,x,y){
  const a=side(m,att),d=side(m,def),e=points(p)-(a.level-d.level); a.situation=max(0,e); d.situation=max(0,-e);
  for(const s of [a,d])s.total=s.card+s.help+s.level+s.situation;
  const q=duel(m,kind,team,att,def,a.total>d.total,x,y); q.sides=[a,d]; q.odds=clamp(p,.01,.99); return q;
}
// after a duel the ball is played for one side: until somebody of that side touches it, nobody else can
const barred=(m,q)=>{ const k=m.kick; return !!k&&!k.done&&(k.skip===q||k.first!=null&&q.team!==k.first&&m.t-k.t<4) };
const wild=c=>c?1.42-.84*c.score/100:1;                  // a good card also means a cleaner strike
function duel(m,kind,team,att,def,win,x,y){ const d={t:m.t,min:min(90,Math.floor(clock(m))+1),kind,team,att,def,win,x:Math.round(x*10)/10,y:Math.round(y*10)/10}; m.duels.push(d); return d }

/* ---------- set up ---------- */
function create(setup){
  const m={t:0,score:[0,0],phase:'dead',ball:{x:52.5,y:34,z:0,vx:0,vy:0,vz:0,owner:null},players:[],events:[],duels:[],
    // working state
    n:0,rng:U.rng(setup.seed),own:null,kick:null,shot:null,feed:null,last:0,re:null,on:[],teams:[],poss:[0,0],shots:[0,0],xg:[0,0],
    path:[],pathN:0,pathAt:0,subs:(setup.subs||[]).map((s,i)=>({...s,i})).sort((a,b)=>a.at-b.at||a.i-b.i),react:[...(setup.react||[])],byId:new Map(),halfDone:false,since:0,wait:0,looseT:0};
  for(const [i,side] of [setup.home,setup.away].entries()){
    const list=side.players.map(s=>player(m,s,i,true)); (side.bench||[]).forEach(s=>player(m,s,i,false));
    const S=SHAPES[side.shape]||SHAPES['433']; m.teams.push({i,S,style:STYLES[side.style]?side.style:null,edge:0,dir:i?-1:1,list:slots(list,S,!!side.placed),att:.5,line:30,off:70,calm:0,has:false,press:null,cover:null});
  }
  const {gap:GAP,edge:EDGE,past:PAST,counter=0,tire=0}=setup.scale||SCALE0; m.counter=counter; m.tire=tire;     // tire: how fast a man fades under 70% energy. counter: skill for the whole side whose style beats the other
  m.teams[0].opp=m.teams[1]; m.teams[1].opp=m.teams[0];
  const level=t=>{ let s=0; for(const p of m.teams[t].list){ const w=ROLES[p.role].w; for(const k in w)s+=p.a[k]*w[k]/11 } return s }, cut=(level(0)-level(1))*(1-GAP)/2;
  for(const tm of m.teams)tm.calm=clamp(m.rng.range(-.8,.8)+(tm.i?-cut:cut)*.05,-1,1);
  // Far above the level of the match a skill counts for less: pace, dribbling and shooting multiply each other, and one
  // star (or one edited friend) would otherwise score at will.
  const mid=(level(0)+level(1))/2, soft=v=>v>mid+EDGE?mid+EDGE+(v-mid-EDGE)*PAST:v;
  for(const p of m.players){ for(const k in p.a){ const v=clamp(p.a[k]-(p.team?-cut:cut),1,99); p.a[k]=k==='keep'?v:soft(v) } p.top=6+clamp((p.a.pace-30)/69,0,1)*2.6; p.tm=m.teams[p.team] }
  tune(m);
  lineup(m); restart(m,'kickoff',m.rng()<.5?0:1,52.5,34); m.firstKick=m.re.team;
  for(const p of m.on){ kickoffSpot(m,p); p.x=p.tx; p.y=p.ty }
  m.re.min=2; emit(m,'kickoff',m.re.team,null,null,52.5,34);
  return m;
}
function player(m,spec,team,on){
  const a={...spec.attrs}, p={id:spec.id,team,x:team?W:0,y:34,vx:0,vy:0,on,spec,energy:100,rating:6.4,order:'balanced',
    stats:{goals:0,assists:0,shots:0,onTarget:0,passes:0,passOk:0,tackles:0,intercepts:0,aerials:0,saves:0,dist:0},
    a,used:{},acc:accuracy(spec),slot:0,role:spec.role,top:7,fit:1,wear:1,pts:0,from:on?0:-1,to:-1,
    tx:0,ty:0,effort:.5,fx:team?-1:1,fy:0,cd:0,stun:0,next:0,held:0,hands:false,run:0,home:{x:0,y:0},mark:null,was:null,ix:0,iy:0,eta:9,chase:false,ox:0,oy:0,urgent:false,late:0,lead:0};
  m.players.push(p); m.byId.set(p.id,p); return p;
}
// Give every player a place in the formation: exact place first, then same role, then whatever is left.
// placed: a coach has already put them in order.
function slots(list,SLOTS,placed){
  const out=Array(11).fill(null), left=new Set(list);
  if(placed){ list.forEach((p,i)=>{ p.slot=i; p.role=SLOTS[i].role }); return [...list] }
  const fill=ok=>SLOTS.forEach((s,i)=>{ if(!out[i]) for(const p of left) if(ok(p,s)){ out[i]=p; left.delete(p); break } });
  fill((p,s)=>p.spec.role===s.role&&p.spec.side===s.side); fill((p,s)=>p.spec.role===s.role);
  if(!out[0]){ const k=[...left].sort((a,b)=>b.a.keep-a.a.keep)[0]; if(k){ out[0]=k; left.delete(k) } }
  fill(()=>true);
  out.forEach((p,i)=>{ p.slot=i; p.role=SLOTS[i].role });
  return out;
}
function lineup(m){ m.on=[...m.teams[0].list,...m.teams[1].list] }

/* ---------- small helpers ---------- */
const clock=m=>m.phase==='half'?45:min(90,m.t/20), done=m=>m.phase==='end';
const X=(tm,x)=>tm.dir>0?x:W-x, Y=(tm,y)=>tm.dir>0?y:H-y;       // pitch <-> own, the same both ways
const skill=(p,k)=>(.64+(p.a[k]/100-.68)*SPREAD[k])*p.fit/.95+(p.team?0:.01)+p.tm.edge;   // about 0-1, tonight and now: tired players are worse; a small home edge
const top=p=>p.top*p.wear;
const rate=(p,v)=>{ p.pts+=v };
// Rating points for winning the ball: it is the job of some and a bonus for others.
const WON={tackle:{GK:.1,CB:.15,FB:.13,MF:.09,WG:.04,ST:.04},intercept:{GK:.05,CB:.11,FB:.08,MF:.04,WG:.015,ST:.015},aerial:{GK:.08,CB:.09,FB:.045,MF:.03,WG:.01,ST:.04}};
function emit(m,type,team,p,other,x,y,more){ const c=clock(m); const e={t:m.t,min:type==='kickoff'&&!m.n?0:type==='half'?45:min(90,Math.floor(c)+1),type,team,player:p?p.id:null,other:other?other.id:null,x:Math.round(x*10)/10,y:Math.round(y*10)/10}; if(more)Object.assign(e,more); m.events.push(e); return e }
function nearest(list,x,y,skip){ let b=null,bd=1e9; for(const p of list){ if(p===skip)continue; const d=(p.x-x)*(p.x-x)+(p.y-y)*(p.y-y); if(d<bd){bd=d;b=p} } return b }
function room(list,x,y){ let bd=1e9; for(const p of list){ const d=(p.x-x)*(p.x-x)+(p.y-y)*(p.y-y); if(d<bd)bd=d } return sqrt(bd) }
const hard=p=>p.order==='press'||p.order==='tackle';     // goes looking for the ball
const inBox=(ax,ay)=>ax>88.5&&ay>13.85&&ay<54.15;
// Worth of having the ball at a place, roughly the chance that the attack ends in a goal.
function worth(ax,ay){ const dx=W-ax,dy=ay-34,d2=dx*dx+dy*dy,d=sqrt(d2)+.5,u=min(ax,76)/W; return .003+.012*u+.022*u*u+(ax>72&&abs(dy)>12?min((ax-72)*.0016,.022):0)+.27/(1+d2/115)*(.35+.65*dx/d) }
// Chance of scoring with a clean strike from here.
function chance(ax,ay){ const dx=W-ax,dy=ay-34,d2=dx*dx+dy*dy,d=sqrt(d2)+.01,q=d2/225; return .62/(1+d2/85+q*q)*(.2+.8*dx/d) }
// How much a team fears losing the ball: little right after winning it (counter attack), then normally, then less and less.
// calm is the style of the team tonight: patient or direct.
const daring=m=>{ const t=m.t-m.since,c=m.teams[m.last].calm; return t<6?.35+.2*c:max(.12+.1*c,.55+.35*c-.04*(t-6)) };
// Which foot strikes a ball sent to x,y? One hit across the body comes off the far foot; straight ahead, the player picks.
function footing(p,x,y){ const dx=x-p.x,dy=y-p.y,d=len(dx,dy)||1,c=(p.fx*dy-p.fy*dx)/d; if(abs(c)<.22)return 1; const foot=c>0?'L':'R'; return p.spec.foot===foot?1:.5+.095*p.spec.weak }

/* ---------- restarts ---------- */
const PAUSE={throw:2.2,goalkick:3.4,corner:6.5,free:3.4,penalty:7,kickoff:2.5};
function restart(m,kind,team,x,y){
  const tm=m.teams[team], b=m.ball;
  m.phase='dead'; m.own=null; b.owner=null; b.vx=b.vy=b.vz=0; m.kick=m.shot=m.feed=null; m.last=team;
  for(const p of m.on){ p.hands=false; p.run=0; p.chase=false; p.stun=0; p.cd=0 }
  for(const t of m.teams) t.has=t.i===team;
  m.re={kind,team,x,y,t:0,min:PAUSE[kind],taker:null};
  substitute(m); m.re.taker=taker(m,tm,kind,x,y);
}
function taker(m,tm,kind,x,y){
  if(kind==='goalkick')return tm.list[0];
  if(kind==='kickoff')return tm.list[10];
  let best=null,bs=-1e9;
  for(let i=1;i<11;i++){ const p=tm.list[i],d=len(p.x-x,p.y-y); let s;
    if(kind==='throw')s=-d+(p.role==='FB'?9:0)-(p.role==='ST'||p.role==='CB'?8:0);
    else if(kind==='penalty')s=p.a.shoot-d*.1;
    else if(kind==='corner')s=p.a.pass*.5-d*.6+(p.role==='WG'?12:0)+(p.spec.real&&(p.role==='FB'||p.role==='WG'||p.role==='MF')?26:0)-(p.role==='CB'||p.role==='ST'?60:0);
    else { const near=len(W-X(tm,x),34-Y(tm,y))<30; s=(near?p.a.shoot*.6+p.a.pass*.4:p.a.pass*.4)-d*(near?.7:1.2) }
    if(s>bs){bs=s;best=p} }
  return best;
}
function substitute(m){
  while(m.subs.length&&m.subs[0].at<=m.t/20){
    const s=m.subs.shift(),off=m.byId.get(s.off),on=m.byId.get(s.on);
    if(!off||!on||!off.on||on.on||on.from>=0||off.team!==on.team)continue;    // already changed: skip it
    const tm=m.teams[off.team]; off.on=false; off.to=m.t; on.on=true; on.from=m.t; on.slot=off.slot; on.role=off.role; tm.list[off.slot]=on; if(tm.style)tune(m);
    on.x=52.5-tm.dir*3; on.y=.5; on.vx=on.vy=0; off.vx=off.vy=0; lineup(m); emit(m,'sub',off.team,on,off,on.x,on.y);
  }
}
function kickoffSpot(m,p){
  const tm=m.teams[p.team], s=tm.S[p.slot], mine=m.re.team===p.team;
  let ax=mine&&p.slot===10?51.6:s.k[0], ay=mine&&p.slot===10?34:s.k[1];
  if(mine&&p.slot===6){ax=47;ay=28} p.tx=X(tm,ax); p.ty=Y(tm,ay); p.effort=.75; p.urgent=false;
}

function deadThink(m,p){
  const r=m.re,tm=m.teams[p.team],mine=r.team===p.team; p.urgent=false;
  if(p===r.taker&&r.kind!=='kickoff'){ const off=r.kind==='throw'?.3:.9; const gx=X(tm,105)-r.x; p.tx=r.x-(gx>0?off:-off)*(r.kind==='throw'?0:1); p.ty=r.y+(r.kind==='throw'?(r.y<34?-.4:.4):0); p.effort=.85; p.urgent=true; return }
  if(r.kind==='kickoff'){ kickoffSpot(m,p); return }
  if(r.kind==='corner'){
    const s=tm.S[p.slot]; let c=mine?s.ca:s.cd, ax=c[0], ay=c[1]; const low=Y(tm,r.y)<34;
    if(!low)ay=H-ay;                                                    // near post is where the ball is
    p.tx=X(tm,ax); p.ty=Y(tm,ay);
    if(!mine&&p.slot&&!s.up&&p.mark){ const o=p.mark,g=X(tm,0); p.tx=lerp(p.tx,o.x+(g-o.x)*.12,.6); p.ty=lerp(p.ty,o.y+(34-o.y)*.12,.6) }
    p.effort=p.role==="CB"&&mine?.95:.75; return }
  if(r.kind==='penalty'){
    if(!p.slot&&!mine){ p.tx=X(tm,.4); p.ty=34; p.effort=.7; return }
    if(!p.slot){ p.tx=X(tm,14); p.ty=34; p.effort=.5; return }
    const back=mine?p.role==='CB'||p.role==='FB':p.role==='WG'||p.role==='ST', ax=mine?(back?58:84.5):(back?48:20), i=p.slot%5; p.tx=X(tm,ax); p.ty=16+i*8+(mine?0:3.5); p.effort=.6; return }
  if(!p.slot){ keeper(m,p,tm); return }
  p.tx=p.home.x; p.ty=p.home.y; p.effort=clamp(.35+len(p.tx-p.x,p.ty-p.y)*.03,.35,.85);
  if(!mine){ // stand off the ball
    const far=r.kind==='throw'?4:r.kind==='free'?9.5:0;
    if(r.kind==='goalkick'){ const ax=X(tm,p.tx); if(ax>84){ p.tx=X(tm,84) } }
    const dx=p.tx-r.x,dy=p.ty-r.y,d=len(dx,dy)||1; if(d<far){ p.tx=r.x+dx/d*far; p.ty=r.y+dy/d*far }
    if(r.wall&&r.wall.includes(p)){ const k=r.wall.indexOf(p)-1,gx=X(tm,0)-r.x,gy=34-r.y,g=len(gx,gy); p.tx=r.x+gx/g*9.2-gy/g*k*1.2; p.ty=r.y+gy/g*9.2+gx/g*k*1.2; p.effort=.8 }
  }
}
function release(m){
  const r=m.re,p=r.taker,tm=m.teams[r.team]; m.phase='play'; m.re=null; m.own=p; m.ball.owner=p.id; m.ball.z=0; p.held=0; p.next=m.t+.3; m.kick=null; m.feed=null;
  for(const q of m.on)q.next=max(q.next,m.t); tm.has=true; tm.opp.has=false;
  if(r.kind==='kickoff'){ const q=tm.list[6].x!==p.x?tm.list[5]:tm.list[6]; pass(m,p,q,'pass'); return }
  if(r.kind==='penalty'){ shoot(m,p,'penalty'); return }
  if(r.kind==='corner'){ corner(m,p); return }
  if(r.kind==='free'){ const ax=X(tm,p.x),ay=Y(tm,p.y); if(chance(ax,ay)>.036&&m.rng()<.7){ shoot(m,p,'free'); return } }
  const o=options(m,p,r.kind); if(o)doPass(m,p,o,r.kind);
}
function corner(m,p){
  const tm=m.teams[p.team], g=X(tm,W); let best=null,bs=-1;
  for(let i=1;i<11;i++){ const q=tm.list[i]; if(q===p||tm.S[i].ca[0]<90)continue; const s=(q.a.aerial*.6+q.spec.h*.3)*m.rng.range(.5,1); if(s>bs&&abs(q.x-g)<22){bs=s;best=q} }
  if(!best)best=tm.list[10];
  best.run=1.2; loft(m,p,best.x+(g-best.x)*.22,best.y+(34-best.y)*.15,1.95,'cross',best);
}

/* ---------- kicking ---------- */
function strike(m,p,kind,to){
  const b=m.ball,tm=m.teams[p.team]; m.own=null; b.owner=null; p.hands=false; p.cd=.45; m.last=p.team; m.looseT=0;
  // who is offside at this moment
  const off=[]; if(kind!=='throw'&&kind!=='goalkick'&&!(m.kick===null&&kind==='cross'&&(b.x<1||b.x>104)))
    for(const q of tm.list) if(q!==p){ const ax=X(tm,q.x); if(ax>tm.off+.15&&ax>X(tm,b.x)&&ax>52.5)off.push(q) }
  m.kick={p,team:p.team,kind,to,t:m.t,off,ax:X(tm,b.x)}; m.shot=null;
}
// Turn a direction by a small sideways error (as a fraction of the distance).
function aim(p,x,y,err){ const b=p; let dx=x-b.x,dy=y-b.y,d=len(dx,dy)||1; dx/=d;dy/=d; const ex=dx-dy*err,ey=dy+dx*err,e=len(ex,ey); return [ex/e,ey/e,d] }
function squeeze(m,p){ const d=room(m.teams[1-p.team].list,p.x,p.y); return d<1.2?1:d<4?(4-d)/2.8:0 }        // 0 free, 1 smothered
function ground(m,p,x,y,v0,kind,to,own){
  const s=skill(p,'pass'), f=v0>14?footing(p,x,y):1, e=m.rng.norm(0,(own?1.6-1.2*own.score/100:1)*(.035+.16*(1-s)*(1-s)+.11*(1-s))*(1+squeeze(m,p)*.6)/f), [ux,uy]=aim(m.ball,x,y,e);
  strike(m,p,kind,to); const v=v0*(1+m.rng.norm(0,.09*(1.15-s))),b=m.ball; b.vx=ux*v;b.vy=uy*v;b.z=0;b.vz=0; flight(m);
}
function loft(m,p,x,y,zt,kind,to,speed=16.5,own){
  // a cross is a duel with the defender close in front, who can get a leg to it, or else with the keeper who may come for it
  let foe=null,D=null; const g=m.teams[1-p.team].list[0]; if(kind==='cross'&&m.phase==='play'){ const n=len(x-m.ball.x,y-m.ball.y)||1,cx=m.ball.x+(x-m.ball.x)/n*1.2,cy=m.ball.y+(y-m.ball.y)/n*1.2,o=nearest(m.teams[1-p.team].list,cx,cy);
    if(len(o.x-cx,o.y-cy)<2&&o.stun<=0){ foe=o; own=card(m,p,'cross'); D=judge(m,'cross',p.team,[own],[card(m,o,'block')],.5,m.ball.x,m.ball.y) }
    else { own=card(m,p,'cross'); D=judge(m,'cross',p.team,[own],[card(m,g,'claim')],clamp(.45+.4*skill(p,'pass'),.4,.85),m.ball.x,m.ball.y); if(!D.win){ x=lerp(x,g.x,.65);y=lerp(y,g.y,.65) } } }
  const s=skill(p,'pass'),f=footing(p,x,y),b=m.ball, sd=wild(own)*(.03+.16*(1-s))*(1+squeeze(m,p)*.5)/f, [ux,uy,d]=aim(b,x,y,m.rng.norm(0,sd)); 
  strike(m,p,kind,to); const dd=max(4,d*(1+m.rng.norm(0,sd*.8))), T=clamp(dd/speed,.7,3.2), v=dd/T*(1+AIR*T/2); if(kind==='throw')b.z=1.9;
  b.vx=ux*v;b.vy=uy*v;b.vz=(zt-b.z+G*T*T/2)/T;
  if(foe){ const o=foe; if(!D.win){
      const gx=X(m.teams[p.team],W)>b.x?1:-1; b.vx=gx*m.rng.range(3,11);b.vy=(b.y>34?1:-1)*m.rng.range(-3,5);b.vz=m.rng.range(0,3); m.last=o.team; o.cd=.6; emit(m,"block",o.team,o,p,b.x,b.y); rate(o,.06); m.kick.done=true; m.kick={p:o,team:o.team,kind:"loose",to:null,t:m.t,off:[],done:true,ax:0} } }
  else if(D){ if(D.win)m.kick.skip=g; else m.kick.first=g.team }
  flight(m);
}
function clear(m,p,head){
  const tm=m.teams[p.team],ax=X(tm,p.x),ay=Y(tm,p.y), tx=min(ax+(head?15:38)+m.rng.range(-5,8),96), ty=clamp(ay+(ay<34?-1:1)*m.rng.range(-6,16),2,66);
  if(head&&ax<11&&m.rng()<.3){ rate(p,.03); loft(m,p,X(tm,-2),Y(tm,ay<34?min(ay,28)-4:max(ay,40)+4),0,"clear",null,11); return }   // only able to put it behind
  rate(p,ax<35?.05:.01); loft(m,p,X(tm,tx),Y(tm,ty),0,'clear',null,head?13:19);
}
const SCORE=4.1, NOD=1.7;                                         // tunes how many goals a night has
// Where the free ball will be, tenth by tenth, until something touches it.
function flight(m){
  const b=m.ball,q=m.path; let {x,y,z,vx,vy,vz}=b; m.pathAt=m.n; m.pathN=45;
  const o={x,y,z,vx,vy,vz}; for(let i=0;i<45;i++){ roll(o); const e=q[i]||(q[i]={x:0,y:0,z:0,v:0}); e.x=o.x;e.y=o.y;e.z=o.z;e.v=abs(o.vx)+abs(o.vy); if(o.x<-.3||o.x>W+.3||o.y<-.3||o.y>H+.3){m.pathN=i+1;break} }
  for(const p of m.on)p.late=m.n+Math.round((1.12-skill(p,"move"))*(m.kick&&m.kick.to===p?5:9));     // good readers of the game set off first
  assign(m,true);
}
function roll(o){
  if(o.z>0||o.vz>0){ o.x+=o.vx*DT;o.y+=o.vy*DT;o.z+=o.vz*DT-G*DT*DT/2;o.vz-=G*DT;const k=1-AIR*DT;o.vx*=k;o.vy*=k;
    if(o.z<=0){ o.z=0; if(o.vz<-2.2){o.vz*=-.5;o.vx*=.74;o.vy*=.74}else o.vz=0 } return }
  o.x+=o.vx*DT;o.y+=o.vy*DT; const v=len(o.vx,o.vy); if(v>0){ const k=max(0,v-(ROLL*v+GRASS)*DT)/v; o.vx*=k;o.vy*=k }
}

/* ---------- the player on the ball ---------- */
// Launch speed so a rolling ball arrives with speed va after d metres.
const launch=(d,va)=>min(23,va+d*.335);
const rollTime=(d,v0)=>{ const v1=max(2.5,v0-.335*d); return 2*d/(v0+v1) };
// Chance that a ground ball gets through to x,y.
function lane(m,b,x,y,v0,opps,extra){
  const dx=x-b.x,dy=y-b.y,d=len(dx,dy)||1,ux=dx/d,uy=dy/d; let p=1;
  for(const o of opps){
    const ox=o.x+o.vx*.25-b.x,oy=o.y+o.vy*.25-b.y; let s=ox*ux+oy*uy; if(s<.6)continue; const end=s>d-1.5; if(s>d)s=d;
    const hx=ox-ux*s,hy=oy-uy*s,h=len(hx,hy), late=max(0,h-.8)/(o.top*.8)+.5-rollTime(s,v0)+(end?extra:0);
    if(late<.45)p*=late<-.45?.15:.15+.85*(late+.45)/.9; if(p<.03)return p }
  return p;
}
// Best pass on offer: {q,x,y,u,how:'ground'|'loft'|'through'|'cross',v}. how much it is worth includes the risk of losing the ball.
function options(m,p,kind){
  const tm=m.teams[p.team],opps=tm.opp.list,b=m.ball,ps=skill(p,'pass'),rng=m.rng,simple=p.order==='simple',risky=p.order==='risky';
  const bax=X(tm,b.x), free=kind==='throw'||kind==='goalkick'; let best=null;
  const wide=abs(b.y-34)>14&&bax>76, press=squeeze(m,p), nerve=daring(m);
  const offer=(q,x,y,pr,how,v,bonus)=>{
    const ax=X(tm,x),ay=Y(tm,y),sp=min(8,room(opps,x,y)),good=how==="cross"?bonus:worth(ax,ay)*(how==="through"||how==="over"?1.05:.7+.05*sp)+.006, bad=(worth(W-ax,H-ay)+.006)*nerve;
    let u=pr*good-(1-pr)*bad; u+=rng.norm(0,.0014+.004*(1-ps)); if(simple)u+=pr>.85&&len(x-b.x,y-b.y)<20?.007:-.007; else if(risky)u+=how==='cross'?.018:how==='through'||how==='over'?.011:pr<.72&&ax>bax+4?.008:-.003;
    if(pr>.85&&how==="ground")u+=.004*tm.calm; else if(tm.style==='direct'&&(how==='through'||how==='over'||how==='loft'))u+=.0025;
    if(q.role==="CB"&&bax<62)u+=.0035; else if(ax<bax-4)u-=.002*(1-press);                                       // no need to go back if nobody is on you
    if(m.kick&&m.kick.p===q&&how==="ground")u-=.0015;                    // do not play one-twos on the spot for ever
    if(!best||u>best.u)best={q,x,y,u,how,v,pr};
  };
  for(const q of tm.list){ if(q===p)continue;
    const ax=X(tm,q.x), late=!free&&ax>tm.off+.1&&ax>bax&&ax>52.5; if(late&&rng()>.05+.16*(1-ps))continue;
    if(!q.slot&&(bax>50||kind==='goalkick'))continue;
    const d0=len(q.x-b.x,q.y-b.y); if(d0<3.5||d0>58||kind==='throw'&&d0>24)continue;
    if(kind==='throw'){ const x=q.x+q.vx*.6,y=q.y+q.vy*.6,sp=room(opps,x,y); offer(q,x,y,clamp(.5+sp*.12,.3,.97)*(1-d0*.008),'loft',12); continue }
    // to feet
    if(d0<34){ let v=launch(d0,8.5),t=rollTime(d0,v),x=q.x+q.vx*t*.75,y=q.y+q.vy*t*.75; x=clamp(x,1,W-1);y=clamp(y,1.5,H-1.5); const d=len(x-b.x,y-b.y); v=launch(d,8.5);
      let pr=lane(m,b,x,y,v,opps,.42)*(.995-d*.0042*(1.75-ps*1.3))*(1-press*.07); offer(q,x,y,pr,'ground',v) }
    // over the top, to a teammate far away
    if(d0>17){ const T=clamp(d0/16.5,.7,3.2),x=clamp(q.x+q.vx*T*.6,2,W-2),y=clamp(q.y+q.vy*T*.6,2,H-2),f=footing(p,x,y); let h=1e9; for(const o of opps){ const k=(len(o.x-x,o.y-y)-.8)/(o.top*.8)+.2; if(k<h)h=k }
      const pr=clamp(.36+.24*(h-.3),.12,.92)*(.62+.45*ps)*(.55+.45*f)*(1-press*.12)*(1.04-d0*.004)*(X(tm,x)>72?.8:1), x2=X(tm,x),y2=Y(tm,y);
      if(wide&&ax>86&&abs(y2-34)<17){ // cross it a few metres in front of him, so that he attacks the ball
        const cx=min(x2+4,98),cy=y2+(34-y2)*.25,good=.03+chance(cx,cy)*(.45+.55*skill(q,"aerial")); offer(q,X(tm,cx),Y(tm,cy),clamp(.3+.22*(ps-.6)+.035*min(4,room(opps,q.x,q.y)),.15,.6)*(.5+.5*f)*(1-press*.12),"cross",0,good) } else offer(q,x,y,pr,'loft',16.5) }
    // into the space in front of a runner
    const going=q.run>0||X(tm,q.x+q.vx)-ax>3.2;
    if(q.role!=="CB"&&q.slot&&ax>40&&(going||q.role!=="FB"&&tm.off-ax<7)){ const gx=X(tm,W-6);
      for(let L=6;L<=18;L+=6){ let ux=gx-q.x,uy=(34-q.y)*(ax>75?.7:.35); const n=len(ux,uy)||1; const x=q.x+ux/n*L,y=q.y+uy/n*L; if(X(tm,x)>W-5)break;
        const tr=L/(q.top*.95)+(going?.15:.5),d=len(x-b.x,y-b.y); if(d>38)break; const v=clamp(d/tr+.168*d,8,21),tb=rollTime(d,v),t=max(tr,tb); let h=1e9;
        for(const o of opps){ const k=(len(o.x+o.vx*.3-x,o.y+o.vy*.3-y)-.8)/(o.top*.9)+.2+(!o.slot?-.15:o.vx*ux+o.vy*uy<n*1.5?.28:0); if(k<h)h=k }
        const pr=clamp(.6+(h-t)*.55,.03,.95)*lane(m,b,x,y,v,opps,.7)*(.72+.3*ps)*(1-press*.12); offer(q,x,y,pr*(simple?.8:1),"through",v);
        // the same run, found over the top
        if(d>16){ const T=clamp(d/16.5,.7,3.2),f=footing(p,x,y),late=max(tr,T+.15); offer(q,x,y,clamp(.5+(h-late)*.5,.03,.88)*(.5+.42*ps)*(.6+.4*f)*(1-press*.15)*(simple?.7:1),"over",0) } } }
  }
  return best;
}
function doPass(m,p,o,kind){
  const k=kind==='throw'||kind==='goalkick'?kind:'pass';
  if(k==='throw'){ loft(m,p,o.x,o.y,.4,'throw',o.q,12); return }
  // A person's numbers count his simple passes: crosses and key passes are plays of their own.
  if(!p.spec.real)p.stats.passes++; if(o.how==='cross'){ loft(m,p,o.x,o.y,1.9,'cross',o.q,17.5); return }
  // A pass that opens up a defence is a duel with the man who may read it, and a run is one with the man who marks the runner.
  let own=null,won=null; const b=m.ball,opps=m.teams[1-p.team].list,behind=o.how==='through'||o.how==='over';
  const minor=!behind&&X(m.teams[p.team],b.x)<45, key=k==='pass'&&(behind||o.pr<.72&&(o.x-b.x)*m.teams[p.team].dir>4);
  let easy=null; if(p.spec.real&&(!key||minor)){ p.stats.passes++; easy=simple(m,p,o.x,o.y); if(!easy.ok)o={...o,x:easy.x,y:easy.y,v:launch(len(easy.x-b.x,easy.y-b.y),7)} }
  else if(key){
    let marker=null,reader=null,md=9,rd=4.5; const dx=o.x-b.x,dy=o.y-b.y,d=len(dx,dy)||1;
    if(behind)for(let i=1;i<11;i++){ const q=opps[i],g=gap(q,o.q); if(q.stun<=0&&g<md){md=g;marker=q} }
    for(let i=1;i<11;i++){ const q=opps[i]; if(q===marker||q.stun>0)continue; const s=((q.x-b.x)*dx+(q.y-b.y)*dy)/d; if(s<1)continue; const c=min(s,d),h=len(q.x-b.x-dx/d*c,q.y-b.y-dy/d*c); if(h<rd){rd=h;reader=q} }
    const pr=clamp(o.pr,.12,.92), each=reader&&marker?sqrt(pr):pr;
    if(reader){ own=card(m,p,'pass',minor); const D=judge(m,'pass',p.team,[own],[card(m,reader,'intercept',minor)],each,b.x,b.y); D.minor=minor&&(D.win||!reader.spec.real); won=D.win; if(won)reader.stun=max(reader.stun,.5);
      else if(reader.spec.real){ reader.stats.intercepts++; rate(reader,WON.intercept[reader.role]); emit(m,'intercept',reader.team,reader,p,reader.x,reader.y); o={...o,x:lerp(o.x,reader.x+reader.vx*.4,.85),y:lerp(o.y,reader.y+reader.vy*.4,.85)} } }   // he read it: the ball goes to him
    // only a pass that gets through lets the runner race his marker
    if(marker&&won!==false){ won=judge(m,'run',p.team,[card(m,o.q,'run')],[card(m,marker,'mark')],each,o.q.x,o.q.y).win; const l=won?marker:o.q; l.stun=max(l.stun,.6) }
  }
  if(o.how==="loft"||o.how==="over")loft(m,p,o.x,o.y,.2,k,o.q,undefined,own); else ground(m,p,o.x,o.y,o.v,k,o.q,own);
  if(easy)sent(m,p,easy); else if(won!==null&&m.kick&&m.kick.p===p){ m.kick.first=won?p.team:1-p.team; if(won)m.kick.off=[] }
}
function pass(m,p,q){ const d=gap(m.ball,q); if(!p.spec.real)p.stats.passes++; ground(m,p,q.x,q.y,launch(d,7),'pass',q) }

function shotValue(m,p,hope){                                  // hope: how players see it, they believe the ball will find a way through
  const tm=m.teams[p.team],ax=X(tm,p.x),ay=Y(tm,p.y); if(ax<68)return 0;
  let c=chance(ax,ay); const gx=X(tm,W),dx=gx-p.x,dy=34-p.y,d=len(dx,dy)||1; if(d>34)return 0;
  for(let i=1;i<11;i++){ const o=tm.opp.list[i],s=((o.x-p.x)*dx+(o.y-p.y)*dy)/d; if(s<.3||s>d)continue; const h=abs((o.x-p.x)*dy-(o.y-p.y)*dx)/d, w=.7+1.6*s/d; if(h<w)c*=hope?.88:s<6?.62:.8 }
  return c*(1-.28*squeeze(m,p));
}
const LONG=22, FAIR=.1;
function shoot(m,p,how,own){                                   // how: undefined | 'head' | 'penalty' | 'free'. own: the header card that won the ball
  const tm=m.teams[p.team],b=m.ball,rng=m.rng,gx=X(tm,W),k=tm.opp.list[0],head=how==='head';
  const ax=X(tm,b.x),ay=Y(tm,b.y),d=len(gx-b.x,34-b.y), s0=head?skill(p,'aerial'):skill(p,'shoot'), press=how==='penalty'||how==='free'?0:squeeze(m,p);
  const xg=how==="penalty"?.76:min(.85,1.72*(how==="free"?chance(ax,ay)*.7:head?chance(ax,ay)*.5:shotValue(m,p)));   // 1.72 makes the sum agree with the goals actually scored
  if(xg>=.33)emit(m,'bigchance',p.team,p,null,b.x,b.y);
  p.stats.shots++; m.shots[p.team]++; m.xg[p.team]+=xg;
  // the duel: my finish against the keeper, and against a defender too if one stands in the way
  own=own||card(m,p,head?'header':'finish'); let wallman=null,wd=8; if(!how)for(let i=1;i<11;i++){ const o=tm.opp.list[i],dx=gx-b.x,dy=34-b.y,s=((o.x-b.x)*dx+(o.y-b.y)*dy)/d; if(s<.3||s>wd||o.stun>0)continue; if(abs((o.x-b.x)*dy-(o.y-b.y)*dx)/d<2.2){wd=s;wallman=o} }
  const kc=card(m,k,'saves'),bc=wallman?card(m,wallman,'block'):null, s=clamp(s0,.05,1.05), kk=skill(k,'keep');
  // Who has scored tonight is watched closer. And a chance is either struck clean, which any goalkeeper fears, or it is not:
  // the two together are worth the same as the chance, but a good card alone does not turn every half chance into a goal.
  let pg=clamp((how==='penalty'?xg:xg*sqrt(xg)*(head?NOD:SCORE)*(1-.25*min(3,p.stats.goals)))*(.3+1.1*s)*(1.55-.8*kk)*(bc?1.3:1)*(k.order==='line'&&d>17?.85:1),.01,.92), clean=false;
  if(pg<.6){ const w=1.1*pg; clean=rng()<w; pg=clean?.7:.23*pg/(1-w) }
  if(p.spec.real)pg=max(pg,d>LONG?.06:FAIR); // what a person did by day has to be able to win, so the moment never puts more than about 50 points against him
  const D=judge(m,head?'headshot':'shot',p.team,[own],bc?[kc,bc]:[kc],pg,b.x,b.y); D.dist=Math.round(d); if(clean)D.clean=true; if(how)D.how=how;
  const feed=m.feed&&m.feed.to===p&&m.t-m.feed.t<9?m.feed.from:null; if(feed)rate(feed,.16);
  // the totals have decided; now play it out. A goal goes to the side with more goal showing. Otherwise it is blocked,
  // saved or off target, and a poor striker of the ball misses the goal more often.
  const way=k.y>34+(b.y-34)*.05?-1:1, f=head?1:footing(p,gx,34+way*3), end=D.win?'goal':bc&&rng()<.6?'block':rng()<clamp(.72-.42*s+(d-16)*.014+(1-f)*.2,.2,.8)*(how==='penalty'?.4:1)?'wide':'save';
  let ty=34+way*(POST-lerp(1.2,.45,s)), tz=rng()<.6?rng.range(.1,.7):rng.range(.7,2);
  if(end==='wide'){ if(rng()<.35)tz=rng.range(2.75,4.6); else ty=34+way*(POST+rng.range(.3,3.2)) }
  else if(end!=='goal'){ const dx=k.x-b.x; ty=abs(dx)<1?k.y:clamp(b.y+(k.y+rng.range(-1.5,1.5)-b.y)*(gx-b.x)/dx,34-POST+.35,34+POST-.35); tz=min(tz,1.7) }
  const v=(head?rng.range(11,15):lerp(15.5,29.5,s)*rng.range(.88,1.06)*(.7+.3*f)*(how==='free'?.93:1));
  const [ux,uy,dd]=aim(b,gx,ty,0), T=dd/v; strike(m,p,'shot',null); if(head)b.z=min(b.z,2.3);
  const zt=tz; b.vx=ux*v*(1+AIR*T/2); b.vy=uy*v*(1+AIR*T/2); b.vz=(zt-b.z+G*T*T/2)/T;
  m.shot={p,d,feed,t:m.t,how,xg,done:false,duel:D,wallman,end,on:end!=='wide',big:xg>=.33}; flight(m);
  const e=emit(m,'shot',p.team,p,feed,b.x,b.y,{xg:Math.round(xg*100)/100}); if(how)e.how=how;
}
function decide(m,p){
  const tm=m.teams[p.team],opps=tm.opp.list,rng=m.rng,ax=X(tm,p.x),ay=Y(tm,p.y),press=squeeze(m,p),dr=skill(p,'dribble'),o=p.order;
  if(p.hands){ // keeper with the ball in his hands: wait for people to spread, then give it
    if(p.held<p.wait){ p.tx=X(tm,min(12,ax+3));p.ty=p.y;p.effort=.35;p.next=m.t+.2;return }
    const q=options(m,p,'hands'); if(q&&q.pr>.6)doPass(m,p,q); else punt(m,p); return }
  const nerve=daring(m), here=worth(ax,ay), tired=max(0,p.held-2.2)*.0025;
  let su=0,best=null,bu=(here*.86+.006)*(1-.3*press)-tired-.001, act="keep"; if(ax>70)bu-=.006;
  // shoot
  const sv=shotValue(m,p,true); if(sv>.012){ const s=skill(p,'shoot'),f=footing(p,X(tm,W),34); su=sv*(.62+.85*s)*(.45+.55*f)*(o==='shoot'?1.75:o==='simple'?.7:1)*1.5+(o==="shoot"?.07:.03)*clamp((sv-.01)*60,0,1)-(o==="shoot"?0:.0022)*max(0,len(W-ax,34-ay)-20)+(p.role==="WG"?.012:p.role==="ST"?.004:.001)+rng.norm(0,.011);
    // a person's best cards are not thrown away from far out: he looks for a better place, unless told to shoot more, and even then not from anywhere
    if(p.spec.real&&len(W-ax,34-ay)>(o==='shoot'?25:LONG))su=-1; if(su>bu){bu=su;act='shoot'} }
  // pass
  const q=options(m,p); if(q){ const u=q.u+(o==='shoot'&&ax>75?-.007:0)+tired*.6; if(u>bu){bu=u;act='pass';best=q} }
  // run with it: seven directions around the way to goal
  if(p.slot){ let gx=W-ax,gy=34-ay; if(ax<80)gy*=p.role==="WG"&&ax>62?.6:.25; const n=len(gx,gy)||1; gx/=n;gy/=n; const sp=top(p)*(.74+.2*dr);
    for(let i=-3;i<=3;i++){ const c=[1,.8,.35,-.35][abs(i)],s=(i<0?-1:1)*sqrt(1-c*c),dx=gx*c-gy*s,dy=gy*c+gx*s,x=ax+dx*6.5,y=ay+dy*6.5; if(x>W-1.5||x<1||y<1.5||y>H-1.5)continue;
      let pr=1; for(const e of opps){ const ex=X(tm,e.x+e.vx*.35)-ax,ey=Y(tm,e.y+e.vy*.35)-ay,along=clamp(ex*dx+ey*dy,0,6.5),h=len(ex-dx*along,ey-dy*along); if(along<=0&&h>1.6)continue;
        const late=(max(0,h-1)/(e.top*.9))-along/sp+.35; if(late<.5)pr*=clamp(.55+.5*late+(dr-.62)*.75,.12,1) }
      const u=pr*(worth(x,y)*.95+.006)-(1-pr)*(worth(W-x,H-y)+.006)*nerve-tired+rng.norm(0,.001)-(o==="simple"?.007:o==="hold"?.003:o==="dribble"?-.012:0)+(p.role==="WG"?.0015:p.role==="CB"?-.003:0);
      if(u>bu){bu=u;act='run';best={x:X(tm,x),y:Y(tm,y)}} } }
  if(act!=='shoot'&&press>.55&&ax<30&&bu<.004){ clear(m,p); return }
  if(act==='shoot'){ shoot(m,p); return }
  if(act==='pass'){ doPass(m,p,best); return }
  if(act==='run'){ p.tx=best.x;p.ty=best.y;p.effort=.74+.2*dr; p.next=m.t+.35; return }
  p.tx=p.x+(X(tm,W)-p.x)*.02; p.ty=p.y; const e=nearest(opps,p.x,p.y); if(e&&gap(e,p)<5){ const d=gap(e,p)||1; p.tx=p.x+(p.x-e.x)/d*3; p.ty=p.y+(p.y-e.y)/d*3 } p.effort=.45; p.next=m.t+.3;
}
function punt(m,p){ const tm=m.teams[p.team],q=tm.list[m.rng()<.5?tm.S.out[0]:m.rng()<.5?tm.S.out[1]:tm.S.out[2]]; p.stats.passes++; if(p.spec.real){ const g=simple(m,p,q.x,q.y); loft(m,p,g.x,g.y,1.8,'pass',q,19); sent(m,p,g) } else loft(m,p,q.x,q.y,1.8,'pass',q,19) }

/* ---------- touching a free ball ---------- */
function control(m,p){                                          // p now has the ball
  const tm=m.teams[p.team],k=m.kick,b=m.ball;
  if(k&&k.team===p.team&&k.p!==p){ m.feed={from:k.p,to:p,t:m.t} }
  else if(m.feed&&(m.feed.to!==p))m.feed=null;
  const steal=!tm.has; tm.has=true; tm.opp.has=false; m.own=p; b.owner=p.id; b.z=0;b.vz=0; m.last=p.team; m.shot=null; m.looseT=0;
  for(const q of m.on)q.chase=false; p.held=0; p.run=0;
  const s=skill(p,'touch'),box=X(tm,p.x)>86; p.next=m.t+(box?.12:.2)+(1-s)*(box?.45:.9)*m.rng.range(.6,1.3);
  if(!p.slot&&inBox(W-X(tm,p.x),34+(p.y-34))&&!(k&&k.team===p.team)){ p.hands=true; p.wait=m.rng.range(1.6,2.8); p.next=m.t+.2; b.vx=b.vy=0 }
  if(steal){ m.since=m.t; for(const q of tm.opp.list)q.run=0 }
}
function settle(m,p){                                          // score the pass that just ended at p. false if play stops
  const k=m.kick; if(!k||k.done)return true; k.done=true; const mate=k.team===p.team;

  if(mate&&k.off.includes(p)){ emit(m,'offside',p.team,p,null,p.x,p.y); rate(p,-.05); restart(m,'free',1-p.team,p.x,p.y); return false }
  if(k.kind==='throw'||k.kind==='clear'||k.kind==='shot')return true;
  if(mate){ if(k.p!==p){ if(k.simple||!k.p.spec.real)k.p.stats.passOk++; const go=X(m.teams[p.team],p.x)-k.ax; rate(k.p,.011+(go>12?.022:0)+(k.kind==='cross'?.05:0)) } }
  else rate(k.p,k.simple?-.03:-.05);
  return true;
}
function cutOut(m,p,v){                                        // reading a pass that is still moving, not just picking up a loose ball
  if(v<9||p.spec.real)return;                                  // a person's interceptions are the plays he won, counted there
  p.stats.intercepts++; rate(p,WON.intercept[p.role]); emit(m,'intercept',p.team,p,m.kick?m.kick.p:null,p.x,p.y) 
}
function spill(m,p,fx,fy,lo,hi){ // ball bounces off p
  const b=m.ball,a=m.rng.range(-1,1),c=m.rng.range(-1,1),d=len(a,c)||1,v=m.rng.range(lo,hi); m.own=null;b.owner=null;b.vx=b.vx*fx+a/d*v;b.vy=b.vy*fy+c/d*v;b.vz=0; m.last=p.team; p.cd=.5; flight(m);
}
function contacts(m,x0,y0,z0){
  const b=m.ball,dx=b.x-x0,dy=b.y-y0,l2=dx*dx+dy*dy, first=m.n&1; let hit=null,ht=2,hd=0;
  for(let i=0;i<22;i++){ const p=m.on[(i+(first?11:0))%22]; if(p.cd>0||p.stun>0)continue; if(m.shot?m.shot.end==='goal':barred(m,p))continue; const ax=p.x-x0,ay=p.y-y0; let s=l2?clamp((ax*dx+ay*dy)/l2,0,1):0; const hx=ax-dx*s,hy=ay-dy*s,h=hx*hx+hy*hy, z=z0+(b.z-z0)*s;
    const sh=m.shot, gk=!p.slot&&p.team!==(m.kick&&m.kick.team)&&inBox(W-X(m.teams[p.team],p.x),p.y);
    let r=gk&&sh?3.4:sh&&p.team!==sh.p.team?(p===sh.wallman&&sh.end==='block'?2.6:.95):z>1.1?1.2:.95; if(sh&&p.team===sh.p.team)continue; if(h>r*r)continue;
    if(z>(gk?2.75:p.spec.h/100+.32+.0035*p.a.aerial))continue;
    if(gk&&sh&&s<=0&&l2)continue; if(gk&&sh&&s>=1&&!(b.x<=0||b.x>=W))continue;        // judge a save when the ball is level with the keeper
    if(s<ht){ht=s;hit=p;hd=sqrt(h)} }
  if(!hit)return; const z=z0+(b.z-z0)*ht,p=hit,cx=x0+dx*ht,cy=y0+dy*ht;
  if(m.shot&&!p.slot){ save(m,p,hd,z,cx,cy); return }
  if(m.shot){ block(m,p,cx,cy); return }
  if(z>1.1){ aerial(m,p,z,cx,cy); return }
  touch(m,p,cx,cy,z);
}
function touch(m,p,cx,cy,z){
  const b=m.ball,k=m.kick,opp=k&&k.team!==p.team&&!k.done&&k.kind!=='clear', v=len(b.vx-p.vx,b.vy-p.vy), press=squeeze(m,p),s=skill(p,'touch');
  if(k&&k.team===p.team&&k.to&&k.to!==p&&!k.done&&v>8&&k.to.on)  // let it run to the teammate it is meant for
    { if(!k.off.includes(p)&&gap(k.to,b)<25){ p.cd=.5; return } }
  if(opp){ const q=clamp(.82+(skill(p,"tackle")*.5+skill(p,'move')*.5-.62)*1.5-max(0,v-9)*.03+(p.slot?0:.3),.12,.97); if(m.rng()>q){ p.cd=.6; return } }
  if(!settle(m,p))return; b.x=cx;b.y=cy;
  let hard=(max(0,v-5)*.014+z*.05+press*.07+.035)*(2.1-1.75*s)*(opp?1.35:1);
  // a hard ball with a man on your back
  let D=null; if(!opp&&p.slot&&press>.6&&v>6&&k&&k.team===p.team){ const o=nearest(m.teams[1-p.team].list,p.x,p.y); if(o.stun<=0){ const minor=X(m.teams[p.team],cx)<62; D=judge(m,'control',p.team,[card(m,p,'control',minor)],[card(m,o,'tackle',minor)],1-min(.6,hard*1.6),cx,cy); D.minor=minor } }
  const good=D?D.win:!p.slot||m.rng()>hard;
  if(good){ if(opp)cutOut(m,p,v); control(m,p) }
  else { if(opp)cutOut(m,p,v); else rate(p,-.05); if(k&&k.team===p.team)m.feed=null; m.kick={p,team:p.team,kind:'loose',to:null,t:m.t,off:[],done:true,ax:0}; spill(m,p,.22,.22,1.5,3.8) }
}
function aerial(m,p,z,cx,cy){
  const b=m.ball,rng=m.rng; let best=null,bs=-1e9; const k=m.kick,up=[[],[]];
  for(const q of m.on){ if(q.cd>0||q.stun>0||barred(m,q))continue; const d=len(q.x-cx,q.y-cy); if(d>1.9||z>q.spec.h/100+.38+.0035*q.a.aerial+(q.slot?0:.5))continue;
    const own=!q.slot&&X(m.teams[q.team],q.x)<13;
    q.leap=skill(q,"move")*22+skill(q,"aerial")*62+(q.spec.h-180)*.75+skill(q,'strength')*20-d*5+(k&&k.to===q?4:0)+(own?14+skill(q,'keep')*14:0); q.held_=own; up[q.team].push(q) }
  // the two best placed of each side go up for it and turn a card
  const contest=up[0].length&&up[1].length, hands=[[],[]]; for(const l of up){ l.sort((a,c)=>c.leap-a.leap||a.slot-c.slot); l.length=min(l.length,2);
    for(const q of l){ if(contest){ q.up=card(m,q,q.held_?'claim':'header'); hands[q.team].push(q.up) } else { q.up=null; const s=q.leap+rng.norm(0,11); if(s>bs){bs=s;best=q} } } }
  if(contest){ const a=k?k.team:p.team, g=(up[a][0].leap-up[1-a][0].leap)/6, D=judge(m,'header',a,hands[a],hands[1-a],sig(g),cx,cy);
    for(const q of up[D.win?a:1-a]){ const s=q.leap+q.up.score*.4; if(s>bs){bs=s;best=q} } }
  if(!best){ best=p; p.up=null }
  for(const q of m.on)if(q!==best&&len(q.x-cx,q.y-cy)<1.9){ q.cd=max(q.cd,.55); if(contest&&q.team!==best.team&&q.slot){ rate(q,-.035) } }
  p=best; if(!settle(m,p))return; b.x=cx;b.y=cy;b.z=z;
  const tm=m.teams[p.team],ax=X(tm,p.x),ay=Y(tm,p.y);
  if(k&&k.team===p.team&&k.p!==p)m.feed={from:k.p,to:p,t:m.t}; else if(k&&k.team!==p.team)m.feed=null;
  if(contest&&p.slot){ p.stats.aerials++; rate(p,WON.aerial[p.role]) }
  if(!p.slot&&ax<17){ rate(p,.09); control(m,p); p.hands=true; p.wait=rng.range(1.6,2.8); return }     // keeper claims it
  if(!contest&&z<1.9&&!(ax>90&&len(W-ax,34-ay)<13)&&rng()<.55+.4*skill(p,'touch')){ control(m,p); p.next+=.2; return } // chest it down
  const wasHas=tm.has; tm.has=true; tm.opp.has=false; m.last=p.team;
  if(len(W-ax,34-ay)<15.5&&ax>89&&abs(ay-34)<13){ p.fx=X(tm,W)>p.x?1:-1;p.fy=0; shoot(m,p,'head',p.up&&p.up.drill==='header'?p.up:undefined); return }
  if(ax<26&&!wasHas){ clear(m,p,true); return }
  // nod it to the best placed teammate nearby, or just forward
  let q=null,qs=-1e9; for(const o of tm.list){ if(o===p||!o.slot)continue; const d=gap(o,p); if(d<3||d>17)continue; const oax=X(tm,o.x); if(oax>tm.off)continue; const s=min(6,room(tm.opp.list,o.x,o.y))*1.2-d*.35+(oax-ax)*.12+rng.range(0,2); if(s>qs){qs=s;q=o} }
  if(!p.spec.real)p.stats.passes++;
  if(q){ const e=rng.norm(0,.09+.3*(1-skill(p,'aerial'))),[ux,uy,d]=aim(b,q.x+q.vx*.5,q.y+q.vy*.5,e),T=clamp(d/11,.45,1.4); strike(m,p,'pass',q); b.vx=ux*d/T;b.vy=uy*d/T;b.vz=(.3-b.z+G*T*T/2)/T; flight(m) }
  else { if(!p.spec.real)p.stats.passes--; clear(m,p,true) }
}
function block(m,p,cx,cy){
  const b=m.ball,s=m.shot; const q=p===s.wallman&&s.end==='block'?1:clamp(.74+(skill(p,"tackle")-.6),.05,.97); if(m.rng()>q){ p.cd=.5; return }
  if(s.wallman!==p&&!s.duel.by)s.duel.by=p.id;
  const v=len(b.vx,b.vy),side=m.rng.range(-1,1); b.x=cx;b.y=cy;b.vx=-b.vx*m.rng.range(-.45,.2)-b.vy*side*.35;b.vy=-b.vy*.15+b.vx*side*.2+m.rng.range(-.22,.22)*v;b.vz=m.rng.range(0,3.5); m.last=p.team; p.cd=.4;
  emit(m,'block',p.team,p,s.p,cx,cy); rate(p,.12); m.shot=null; m.kick={p,team:p.team,kind:'loose',to:null,t:m.t,off:[],done:true,ax:0}; flight(m);
}
function save(m,p,off,z,cx,cy){
  const b=m.ball,s=m.shot,k=skill(p,'keep'),v=len(b.vx,b.vy),tf=m.t-s.t,pen=s.how==='penalty';
  const gx=X(m.teams[p.team],0),far=len(gx-cx,34-cy); // would it have gone in? leave it if clearly wide
  if(!s.on){ if(far<1||abs(cx-gx)<9){ p.cd=.6; return } }
  const reach=(.8+min(1.75+.7*k,max(0,tf-(.36-.2*k))*(3.6+3.2*k))), h=len(off,max(0,z-1.3)*.9)/reach;
  let q=h>1.12?.02:clamp(.9-.6*h*h-(v-18)*.022+(k-.64)*1.15,.03,.98); if(p.order==="line"&&s.d>17)q=min(.98,q+.09); if(pen)q=min(q,.1+k*.25)*(h<1.12?1.6:1); if(s.end!=='wide')q=1;                                 // he has already won the duel
  if(m.rng()>q){ p.cd=1; return }
  b.x=cx;b.y=cy; p.stats.saves++; s.p.stats.onTarget++; s.counted=true; rate(p,.17+s.xg*.42); rate(s.p,.09); emit(m,'save',p.team,p,s.p,cx,cy); m.last=p.team;
  if(m.rng()<clamp(.38-h*.55+(k-.6)*.9-(v-18)*.012,.04,.95)){ m.kick=null; p.x=lerp(p.x,cx,.7);p.y=lerp(p.y,cy,.7); control(m,p); p.hands=true; p.wait=m.rng.range(1.8,3); return }
  // parried: away from the middle, often behind for a corner
  const out=cy>34?1:-1,tm=m.teams[p.team],wide=m.rng()<.55+.3*k; if(wide){ const w=max(.5,abs(gx-cx)); b.vx=-tm.dir*5; b.vy=(34+out*m.rng.range(5.5,11)-cy)/w*5 } else { b.vx=tm.dir*m.rng.range(3,9); b.vy=out*m.rng.range(-3,8) } b.vz=m.rng.range(0,3); p.cd=.8; p.stun=.7; m.shot=null;
  m.kick={p,team:p.team,kind:'loose',to:null,t:m.t,off:[],done:true,ax:0}; flight(m);
}
function miss(m,post){ const s=m.shot; if(!s||s.counted)return; s.counted=true; s.duel.wide=true; emit(m,post?'post':'miss',s.p.team,s.p,null,m.ball.x,m.ball.y); rate(s.p,s.big?-.25:-.06) }

/* ---------- challenges on the carrier ---------- */
function challenge(m){
  const c=m.own; if(!c||c.hands)return; const b=m.ball,opps=m.teams[1-c.team].list;
  for(const p of opps){ if(p.cd>0||p.stun>0)continue; const d=len(p.x-b.x,p.y-b.y); if(d>1.45)continue;
    const pr=hard(p), t=skill(p,'tackle'), keepIt=skill(c,'dribble')*.55+skill(c,'strength')*.25+skill(c,'touch')*.2;
    const behind=(p.x-c.x)*c.fx+(p.y-c.y)*c.fy<-.3;
    // one against one, or two against one when a second defender is right there
    let two=null; for(const q of opps)if(q!==p&&q.slot&&q.cd<=0&&q.stun<=0&&len(q.x-b.x,q.y-b.y)<2.6){two=q;break}
    const minor=X(m.teams[c.team],c.x)<62, mine=card(m,c,'dribble',minor),them=[card(m,p,'tackle',minor)]; if(two)them.push(card(m,two,'tackle',minor));
    // they learn his tricks as the night goes on
    const lose=clamp((minor?.25:.31+.025*min(6,c.beat||0))+(t-keepIt)*1.15+(skill(p,'strength')-skill(c,'strength'))*.25+(c.held<.3?.08:0)-(behind?.14:0)+(p.slot?0:.18)+(pr?.09:p.order==="hold"?.07:0),.05,.85), D=judge(m,'dribble',c.team,[mine],them,1-lose,b.x,b.y); D.minor=minor&&(D.win||!D.def.some(c=>m.byId.get(c.id).spec.real)); if(D.win&&!minor)c.beat=(c.beat||0)+1;
    if(!D.win){ p.stats.tackles++; rate(p,WON.tackle[p.role]); rate(c,-.085); emit(m,'tackle',p.team,p,c,b.x,b.y); c.cd=.7; c.stun=.35; m.feed=null; m.kick=null;
      if(m.rng()<.5+.3*t){ p.cd=0; control(m,p); p.next+=.1 } else { b.vx=c.vx*.4;b.vy=c.vy*.4; m.kick={p,team:p.team,kind:'loose',to:null,t:m.t,off:[],done:true,ax:0}; spill(m,p,1,1,2.5,5.5) } return }
    // beaten: either a foul or left behind for a moment
    const tm=m.teams[c.team],ax=X(tm,c.x),ay=Y(tm,c.y),box=inBox(ax,ay);
    if(m.rng()<(box?.03:.085)*(1.5-t)*(pr?1.5:1)){ rate(p,-.08); rate(c,.06); emit(m,'foul',p.team,p,c,c.x,c.y,box?{penalty:true}:undefined);
      if(box)restart(m,'penalty',c.team,X(tm,94),34); else { restart(m,'free',c.team,c.x,c.y); wall(m) } return }
    if(two){ two.cd=.7; two.stun=.4 }
    p.cd=.9+.6*(1-t); p.stun=.75; rate(p,p.role==="CB"||p.role==="FB"?-.05:-.02); if(m.t-(c.beat||-9)>1.5){ c.beat=m.t; rate(c,.035) } }
}
function wall(m){ const r=m.re,tm=m.teams[r.team],ax=X(tm,r.x),ay=Y(tm,r.y); if(chance(ax,ay)<.036)return; r.min=5; r.wall=tm.opp.list.filter(p=>p!==r.taker&&(p.role==='MF'||p.role==='WG')).sort((a,b)=>len(a.x-r.x,a.y-r.y)-len(b.x-r.x,b.y-r.y)||a.slot-b.slot).slice(0,3) }

/* ---------- team shape and running ---------- */
function shape(m,tm){
  const b=m.ball,bx=clamp(X(tm,b.x),0,W),by=clamp(Y(tm,b.y),0,H),l=tm.list,opps=tm.opp.list,a=tm.att;
  // the offside line I attack: second last opponent, halfway line or ball, whichever is furthest on
  let d1=0,d2=0; for(const o of opps){ const x=X(tm,o.x); if(x>d1){d2=d1;d1=x}else if(x>d2)d2=x } tm.off=max(52.5,bx,d2);
  const la=clamp(bx*.62+2,13,58), ld=min(clamp(bx*.54+2.5+(tm.style==='press'?1.5:tm.style==='direct'?-2:0),6.5,48),max(6,bx-2)); tm.line=lerp(ld,la,a);
  for(let i=1;i<11;i++){ const p=l[i],s=tm.S[i],left=s.y<34,near=s.y===34?1:left===(by<34)?1:0,o=p.order; let x=la+s.att,y=s.y, dx=ld+s.def,dy=34+(s.y-34)*.68+(by-34)*(s.role==='ST'?.4:.42);
    if(s.role==='CB'){ y=34+(s.y-34)*(bx<25?s.wide||1.35:1)+(by-34)*.18 }
    else if(s.role==='FB'){ if(near&&bx>42){ x=min(bx+(p.go?5:-7),94); y=left?5:63 } else if(!near&&bx>42){ y=left?16:52; x=la+s.att+1 } }
    else if(s.role==='MF'){ y+=(by-34)*(i===5?.35:.3); x+=bx*.05; if(!s.hold&&bx>70){ x=min(near?bx-4:bx+7,94); if(!near)y=lerp(y,34,.35) } }
    else if(s.role==='WG'){ const wing=l[left?3:4]; if(bx>68&&!near){ y=left?24:44; x=min(bx+13,98) } else if(near&&wing.go&&bx>48)y=left?17:51; else if(near&&bx>78)y=left?16:52 }
    else { x=max(x,min(tm.off,99)-s.drop); y=s.y+(by-34)*.2; if(bx>84)x=min(98,max(bx,94))-s.drop }
    if(bx>82&&abs(by-34)>12){ // a cross or a cut-back is coming: near post, far post, penalty spot, edge of the box
      const k=by<34?-1:1; if(i===10){x=97;y=34+k*3}else if(s.role==='ST'){x=95;y=34-k*4}else if(s.role==="WG"&&!near){x=97;y=34-k*7}else if(i===5){x=83;y=34+k*2}else if(s.hold){x=80;y=34-k*6}else if(s.role==="MF"&&near){x=bx>90?91:88;y=34+k*7}else if(s.role==="MF"){x=tm.S.out[2]===9?92:86;y=34-k*2} }
    if(s.role==='WG'&&bx<38)dx=ld+min(13,s.def); if(s.role==='ST'&&bx<30)dx=ld+24;
    if(o==="forward"){ x+=s.role==="ST"?3:10; dx+=s.role==="CB"||s.role==="ST"?4:10 } else if(o==='hold'){ x-=s.role==='ST'?9:10; dx-=s.role==='CB'||s.role==='FB'?1:4; if(s.role==='FB')x=min(x,la+6) }
    x=lerp(dx,x,a); y=lerp(dy,y,a); if(x>tm.off-1)x=max(tm.off-1,min(x,bx-1));
    p.home.x=X(tm,clamp(x,3,101)); p.home.y=Y(tm,clamp(y,2.5,H-2.5)) }
}
// Who marks whom, who goes to the ball, who covers behind.
function defend(m,tm){
  const b=m.ball,l=tm.list,opps=tm.opp.list,c=m.own&&m.own.team!==tm.i?m.own:null,px=c?c.x:b.x,py=c?c.y:b.y,bx=X(tm,px);
  let best=null,bs=1e9,sec=null,ss=1e9;
  for(let i=1;i<11;i++){ const p=l[i]; p.mark=null; if(p.stun>.2)continue; const d=len(p.x-px,p.y-py),past=X(tm,p.x)>bx+1.5;
    const s=d+(past?5:0)-(p===tm.press?2:0)-(c&&p.was===c?4:0)-(hard(p)?5:0)+(p.role==="CB"&&bx>50?2:0)+((p.role==="WG"||p.role==="ST")&&bx<45?3:0)+(p.order==="hold"?2:0)+(p.order==="forward"?5:0); if(s<bs){sec=best;ss=bs;bs=s;best=p}else if(s<ss){ss=s;sec=p} }
  tm.press=best; tm.cover=ss<16?sec:null; const used=tm.used||(tm.used=new Set()); used.clear(); used.add(best); if(bx<40&&tm.cover)used.add(tm.cover);
  const list=tm.threat||(tm.threat=[]); list.length=0; for(let i=1;i<11;i++)if(opps[i]!==c)list.push(opps[i]);
  for(const o of list)o.thr=X(tm,o.x)+abs(o.y-34)*.25; list.sort((p,q)=>p.thr-q.thr||p.slot-q.slot);
  for(const o of list){ let k=null,ks=13; for(let i=1;i<11;i++){ const p=l[i]; if(p.role==='ST'||used.has(p))continue; const s=len(p.home.x-o.x,p.home.y-o.y)*.65+gap(p,o)*.45+(p.role==='WG'?4:0)+(o.role==="ST"?(p.role==="CB"?-7:2):0); if(s<ks){ks=s;k=p} } if(k){ k.mark=k.was=o; used.add(k) } }
}
function think(m,p){
  const tm=m.teams[p.team],b=m.ball; p.urgent=false; p.lead=0;
  if(!p.slot){ keeper(m,p,tm); return }
  if(p.chase){ if(m.n<p.late)return; p.tx=p.ix;p.ty=p.iy;p.effort=1;p.urgent=true; return }
  if(tm.has)attack(m,p,tm); else guard(m,p,tm);
}
function guard(m,p,tm){
  const c=m.own&&m.own.team!==p.team?m.own:null,b=m.ball,bx=X(tm,b.x),gx=X(tm,0),mv=skill(p,'move'); let x=p.home.x,y=p.home.y;
  if(c&&!c.hands&&(p===tm.press||p===tm.cover||hard(p)&&gap(p,c)<20)){
    const reachable=hard(p)?105:(p.role==='ST'||p.role==='WG'?82:68)+(tm.style==='press'?3:tm.style==='direct'?-5:0), d=gap(p,c),dx=gx-c.x,dy=34-c.y,n=len(dx,dy)||1;
    if(p===tm.press||hard(p)&&p!==tm.cover){
      if(bx<reachable){ const lead=clamp(d*.09,0,.8),off=d>4?1.2:.3; p.tx=c.x+c.vx*lead+dx/n*off; p.ty=c.y+c.vy*lead+dy/n*off; p.effort=1; p.urgent=true; p.lead=len(c.vx,c.vy)*.9; return }
      // far from our goal: get in the way instead of chasing
      p.tx=lerp(x,c.x+dx/n*7,.6); p.ty=lerp(y,c.y+dy/n*7,.6); p.effort=.6; return }
    if(bx<62){ p.tx=lerp(c.x+dx/n*6,x,.25); p.ty=lerp(c.y+dy/n*6,y,.25); p.effort=.85; return }
  }
  const o=p.mark; if(o){ const ox=o.x+o.vx*.4*mv,oy=o.y+o.vy*.4*mv,oax=X(tm,ox),w=clamp((66-oax)/34,0,1)*(p.role==='WG'?.6:.92)*(p.order==="hold"?1.08:p.order==="forward"?.6:1), dx=gx-ox,dy=34-oy,n=len(dx,dy)||1, loose=1.7+(1-mv)*4+clamp(len(o.x-b.x,o.y-b.y)*.08,0,2.6)-(p.role==="CB"?1.3:0);
    // a clever mover drags his marker to the wrong side and has the way to goal open; a poor one is shut off from it
    const slip=clamp((skill(o,"move")-.62)*13,-1.8,3)*((oy>34)===(dx>0)?1:-1);
    let mx=ox+dx/n*loose-dy/n*slip,my=oy+dy/n*loose+dx/n*slip+(b.y-oy)*.05; const lim=tm.line-(bx<24?3:1.2); if(X(tm,mx)<lim)mx=X(tm,lim); x=lerp(x,mx,w); y=lerp(y,my,w) }
  p.tx=x;p.ty=y; const d=len(x-p.x,y-p.y), behind=X(tm,p.x)>X(tm,x)+4; p.effort=clamp(.24+d*.042+(behind?.18:0)+(bx<35?.12:0),.24,.97)*(p.order==='hold'?.93:1);
}
function attack(m,p,tm){
  const b=m.ball,c=m.own,bx=X(tm,b.x),opps=tm.opp.list,rng=m.rng,ax=X(tm,p.x),mv=skill(p,'move'),o=p.order;
  // a run in behind: go now, and give up if the ball does not come
  if(p.run>0&&m.own&&ax>tm.off+1.2)p.run=0;                      // gone too early: come back onside
  if(p.run>0){ const gx=X(tm,W-7); const dy=(34-p.y)*(ax>78?.6:.22); p.tx=p.x+(gx-p.x>0?1:-1)*min(12,abs(gx-p.x)); p.ty=p.y+dy; p.effort=1; p.urgent=true; return }
  if(p.role!=='CB'&&c&&c!==p&&!c.hands&&o!=='hold'&&bx>36&&p.stun<=0&&m.t>(p.rest||0)){
    const close=tm.off-ax, base=p.role==="ST"?.2:p.role==="WG"?.34:p.role==='MF'?.12:.05, looking=squeeze(m,c)<.5;
    if(looking&&close<7&&close>.2+1.4*(mv-.4)&&ax<96&&gap(p,c)<38&&rng()<base*(bx>68?1.5:1)*(.65+.6*mv)*(o==="forward"?1.45:1)){ p.run=rng.range(1.2,2); p.rest=m.t+rng.range(3,6); if(c.next>m.t+.15)c.next=m.t+.15; c.see=p; attack(m,p,tm); return } }
  if(p.role==='FB'&&rng()<.06)p.go=rng()<(o==='forward'?.95:o==='hold'?0:.25+.4*skill(p,'stamina')+(tm.S[p.slot].wing||0));
  // look for a pocket near the place in the shape
  const near=worth(X(tm,p.home.x),Y(tm,p.home.y)); const hx=p.home.x,hy=p.home.y; let best=-1e9,bxx=hx,byy=hy; const lim=max(tm.off-(p.role==="ST"?1.8:1.4),min(bx-.5,103));
  for(let i=-1;i<5;i++){ let x=i<0?p.ox:hx+[0,5,-5,0,0][i],y=i<0?p.oy:hy+[0,0,0,6,-6][i]; if(i<0&&(len(x-hx,y-hy)>8.5))continue;
    x=clamp(x,1.5,W-1.5);y=clamp(y,2,H-2); if(X(tm,x)>lim)x=X(tm,lim);
    let s=min(7,room(opps,x,y))*1.0-len(x-hx,y-hy)*.22; if(i<0)s+=1.1;
    for(const q of tm.list)if(q!==p){ const d=len(q.x-x,q.y-y); if(d<9)s-=(9-d)*.55 }
    const lx=x-b.x,ly=y-b.y,ld=len(lx,ly)||1; let open=5; for(const e of opps){ const k=((e.x-b.x)*lx+(e.y-b.y)*ly)/ld; if(k<1||k>ld)continue; const h=abs((e.x-b.x)*ly-(e.y-b.y)*lx)/ld; if(h<open)open=h }
    s+=open*.55*(.4+mv); if(bx>50)s+=(worth(X(tm,x),Y(tm,y))-near)*110*(mv-.25);   // good movers find space where it hurts
    s+=rng.norm(0,1.6*(1.1-mv)); if(s>best){best=s;bxx=x;byy=y} }
  p.ox=bxx;p.oy=byy;p.tx=bxx;p.ty=byy; const d=len(bxx-p.x,byy-p.y); p.effort=clamp(.22+d*.036+(bx>60?.08:0),.22,.9)*(o==='hold'?.92:1);
}
function keeper(m,p,tm){
  const b=m.ball,gx=X(tm,0),s=m.shot,o=p.order;
  if(s&&s.p.team!==p.team){ // move across to the shot once he has seen it
    if(m.t-s.t<.36-.2*skill(p,'keep')){ p.tx=p.x;p.ty=p.y;p.effort=.3;return }
    const vx=b.vx||.01,t=(p.x-b.x)/vx; if(t>0){ p.tx=p.x;p.ty=clamp(b.y+b.vy*t,34-POST-.3,34+POST+.3);p.effort=1;p.urgent=true;return } }
  if(p.chase){ p.tx=p.ix;p.ty=p.iy;p.effort=1;p.urgent=true;return }
  const dx=b.x-gx,dy=b.y-34,d=len(dx,dy)||1,c=m.own; let out=clamp(d*.1,1,4.2); if(d>38)out=clamp(4.2+(d-38)*.2,4.2,o==='sweep'?19:o==='line'?6:12); else if(o==='sweep')out*=1.7;
  if(o==='line')out*=.45;
  if(c&&c.team!==p.team&&d<24&&o!=='line'){ let cover=0; for(let i=1;i<11;i++){ const q=tm.list[i]; if(len(q.x-gx,q.y-34)<d-1&&abs((q.x-gx)*dy-(q.y-34)*dx)/d<3)cover++ } if(!cover)out=max(out,min(d*.45,8)) }
  p.tx=gx+dx/d*out;p.ty=34+clamp(dy/d*out,-7,7);p.effort=d<30?.75:.5;p.urgent=d<25;
}
// For a free ball: how soon can p reach it, and where?
function reachTime(m,p){
  const from=m.n-m.pathAt,vm=top(p)*.93,hz=p.slot?2.15:2.5, mv=skill(p,"move"); let lastX=m.ball.x,lastY=m.ball.y;
  for(let i=from;i<m.pathN;i++){ const q=m.path[i]; lastX=q.x;lastY=q.y; if(q.z>hz)continue; if(q.x<0||q.x>W||q.y<0||q.y>H)break;
    const dx=q.x-p.x,dy=q.y-p.y,d2=dx*dx+dy*dy,t=(i-from+1)*DT, can=t*vm+.8; if(d2>can*can)continue;
    const d=sqrt(d2)||.01,need=max(0,d-.7)/vm+.28+(.64-mv)*.9-.26*(p.vx*dx+p.vy*dy)/(d*vm)+(q.z>1.1&&p.slot?.2:0); if(d<.8||need<=t){ p.ix=q.x;p.iy=q.y;return t } }
  p.ix=clamp(lastX,.5,W-.5);p.iy=clamp(lastY,.5,H-.5); return (m.pathN-from)*DT+len(p.ix-p.x,p.iy-p.y)/vm;
}
function assign(m){
  const k=m.kick,best=[null,null],bt=[1e9,1e9];
  for(const p of m.on){ p.chase=false; p.eta=reachTime(m,p)+(p.stun>0?p.stun:0); if(!p.slot)continue; const s=p.eta-(k&&k.to===p&&!k.done?.55:0)+(k&&k.off.includes(p)?1.5:0); if(s<bt[p.team]){bt[p.team]=s;best[p.team]=p} }
  if(m.shot)return;
  for(const t of [0,1]){ const g=m.teams[t].list[0],ax=X(m.teams[t],g.ix),ay=g.iy,o=g.order,lim=o==='sweep'?30:o==='line'?9:18.5,wide=o==='sweep'?22:o==='line'?9:16; best[t].chase=true;
    if(ax<lim&&abs(ay-34)<wide&&g.eta<best[1-t].eta-(o==='sweep'?-.05:.12)&&(g.eta<best[t].eta+.1||k&&k.kind==='cross')&&!(k&&k.team===t&&k.to&&k.to!==g&&!k.done))g.chase=true }
}

/* ---------- movement ---------- */
function move(m,p){
  const dx=p.tx-p.x,dy=p.ty-p.y,d=len(dx,dy); let v=top(p)*p.effort; if(p.stun>0)v*=.3; v=min(v,p.urgent?max(3,d*2.6)+(p.lead||0):d*1.5); if(d<.35)v=0;
  let ax=(d>.01?dx/d*v:0)-p.vx,ay=(d>.01?dy/d*v:0)-p.vy; const a=len(ax,ay),lim=(4.2+p.a.pace*.034)*p.wear*DT*(p===m.own?.85:1); if(a>lim){ax*=lim/a;ay*=lim/a}
  p.vx+=ax;p.vy+=ay; const s2=p.vx*p.vx+p.vy*p.vy,s=sqrt(s2); p.x+=p.vx*DT;p.y+=p.vy*DT; p.stats.dist+=s*DT;
  let wx=p.vx,wy=p.vy; if(s<1.2){ if(p===m.own){wx=dx;wy=dy}else{wx=m.ball.x-p.x;wy=m.ball.y-p.y} } const n=len(wx,wy); if(n>.05){ let fx=p.fx+wx/n*.35,fy=p.fy+wy/n*.35,k=len(fx,fy); if(k<.05){fx=p.fy;fy=-p.fx;k=1} p.fx=fx/k;p.fy=fy/k }
  const live=m.phase==='play'; if(live){ const h=s/8; p.energy=max(5,p.energy-(.0012+h*h*.0102)*(1.62-p.a.stamina/78)*(hard(p)?1.12:p.order==="forward"?1.25:1)*(p.tm.style==='press'?1.14:1)) }
  p.fit=.82+.18*p.energy/100; if(m.tire&&p.energy<70)p.fit-=(70-p.energy)*m.tire; p.wear=.83+.17*p.energy/100;
  const pad=p===m.own?.6:-1.5; if(p.x<pad)p.x=pad;else if(p.x>W-pad)p.x=W-pad; if(p.y<pad)p.y=pad;else if(p.y>H-pad)p.y=H-pad;
  if(p.cd>0)p.cd-=DT; if(p.stun>0)p.stun-=DT; if(p.run>0){p.run-=DT}
}
function spread(m){ // bodies do not overlap, and teammates give each other a little air
  const l=m.on; for(let i=0;i<22;i++){ const p=l[i]; for(let j=i+1;j<22;j++){ const q=l[j],dx=q.x-p.x; if(dx>2.2||dx<-2.2)continue; const dy=q.y-p.y; if(dy>2.2||dy<-2.2)continue;
    const same=p.team===q.team,r=same?2.2:len(p.x-m.ball.x,p.y-m.ball.y)<5?1.25:1.9; let d=len(dx,dy); if(d>=r)continue; let ux=1,uy=0; if(d>.01){ux=dx/d;uy=dy/d} const f=(r-d)*(same?.14:r>1.5?.2:.4); let a=.5; if(!same)a=clamp(.5+(q.a.strength-p.a.strength)*.006,.15,.85); if(p===m.own&&same)a=.1; else if(q===m.own&&same)a=.9;
    p.x-=ux*f*a;p.y-=uy*f*a;q.x+=ux*f*(1-a);q.y+=uy*f*(1-a) } }
}

/* ---------- one step ---------- */
function step(m){
  if(m.phase==='end')return m; m.n++; m.t=m.n/10; const b=m.ball,n=m.n;
  if(m.n>=LENGTH*10){ m.phase='end'; m.own=null; b.owner=null; ratings(m); emit(m,'end',0,null,null,b.x,b.y); return m }
  if(!m.halfDone&&m.t>=HALF){ m.halfDone=true; const team=1-m.firstKick; restart(m,'kickoff',team,52.5,34); m.phase='half'; m.wait=9; emit(m,'half',0,null,null,52.5,34); for(const p of m.on)p.energy=min(100,p.energy+9) }
  if(m.react.length&&m.react[0].at<=m.t/20)react(m);
  for(const tm of m.teams){ tm.att=clamp(tm.att+(tm.has?.045:-.06),0,1); if((n+tm.i*2)%4===0)shape(m,tm); if(!tm.has&&(n+tm.i)%4===1||m.phase==='dead'&&n%8===tm.i)defend(m,tm) }
  if(m.phase==='play')play(m);
  else { // a stoppage
    if(m.phase==='goal'){ m.wait-=DT; b.x+=b.vx*DT;b.y+=b.vy*DT;b.vx*=.75;b.vy*=.75;b.z=max(0,b.z-.25); if(m.wait<=0){ restart(m,'kickoff',m.next,52.5,34); m.phase='dead' } }
    else if(m.phase==='half'){ m.wait-=DT; if(m.wait<=0)m.phase='dead' }
    const r=m.re; for(const p of m.on)if(m.phase==='goal')celebrate(m,p);else if((n+p.slot)%3===0||r.t<DT)deadThink(m,p);
    if(m.phase!=='goal'){ r.t+=DT; if(r.t>.7){ const k=r.t<1.6?.3:1; b.x+=(r.x-b.x)*k;b.y+=(r.y-b.y)*k;b.z*=.5 } if(m.phase==='dead'&&r.t>=r.min&&ready(m,r)){ b.x=r.x;b.y=r.y; release(m) } }
  }
  for(const p of m.on)move(m,p); spread(m);
  if(m.own)carry(m);
  if(n%10===0)ratings(m);
  return m;
}
function ready(m,r){
  if(gap(r.taker,r)>1.6)return false; if(r.kind!=='kickoff'||r.t>14)return true;
  for(const p of m.on)if(X(m.teams[p.team],p.x)>53.5)return false; return true;
}
function carry(m){ // the ball at the feet: a little further ahead when running
  const p=m.own,b=m.ball; if(p.hands){ b.x=p.x+p.fx*.45;b.y=p.y+p.fy*.45;b.z=1; return }
  const s=len(p.vx,p.vy),beat=(m.n%6)/6,out=.6+s*.075*(beat<.5?1+beat:2-beat),x=clamp(p.x+p.fx*out,.15,W-.15),y=clamp(p.y+p.fy*out,.15,H-.15); b.x+=(x-b.x)*.6;b.y+=(y-b.y)*.6;b.z=0;b.vx=p.vx;b.vy=p.vy;
}
function play(m){
  const b=m.ball,n=m.n; m.poss[m.last]++;
  for(const p of m.on)if(p!==m.own&&((n+p.slot*2+p.team)%5===0||p.chase&&n%2===0||p===m.teams[p.team].press&&n%2===0||!p.slot&&m.shot))think(m,p);
  if(m.own){ const p=m.own; p.held+=DT; p.run=0; challenge(m); if(m.own===p&&m.phase==='play'&&m.t>=p.next){ if(p.next&&p.held<.05)p.next=m.t; decide(m,p) } if(m.own)return; if(m.phase!=='play')return }
  // free ball
  m.looseT+=DT; const x0=b.x,y0=b.y,z0=b.z; roll(b);
  if((n-m.pathAt)%3===0){ if(n-m.pathAt>36)flight(m); else assign(m) }
  contacts(m,x0,y0,z0); if(m.own||m.phase!=='play')return;
  if(m.shot&&m.t-m.shot.t>2.5&&len(b.vx,b.vy)<9){ miss(m); m.shot=null }
  if(b.x<=0||b.x>=W)overEnd(m,x0,y0,z0); else if(b.y<=0||b.y>=H){ miss(m); lose(m); restart(m,'throw',1-m.last,clamp(b.x,2,W-2),b.y<=0?.1:H-.1) }
}
function lose(m){ const k=m.kick; if(k&&!k.done&&['pass','cross','goalkick'].includes(k.kind)){k.done=true;rate(k.p,-.04)} }
function overEnd(m,x0,y0,z0){
  const b=m.ball,right=b.x>=W,line=right?W:0,s=clamp((line-x0)/((b.x-x0)||1),0,1),y=y0+(b.y-y0)*s,z=z0+(b.z-z0)*s,att=right?0:1,h=abs(y-34);
  // every goal is a duel somebody won: a shot that lost its own hits the post, and a loose ball is hacked off the line
  if(h<POST-.06&&z<BAR-.06&&m.shot&&m.shot.end==='goal'){ goal(m,att,y,z); return }
  if((h<POST+.09&&z<BAR+.09)){ // off the woodwork
    const shot=m.shot; miss(m,true); b.x=right?W-.3:.3;b.y=y;b.z=z; b.vx*=-.45;b.vy=b.vy*.5+m.rng.range(-3,3);b.vz=m.rng.range(-1,2); m.shot=null; if(shot)m.kick={p:shot.p,team:shot.p.team,kind:'loose',to:null,t:m.t,off:m.kick?m.kick.off:[],done:true,ax:0}; flight(m); return }
  miss(m); lose(m); const tm=m.teams[att];
  if(m.last===att)restart(m,'goalkick',1-att,right?W-5.5:5.5,34+(y>34?5:-5));
  else { emit(m,'corner',att,null,null,line,y); restart(m,'corner',att,right?W-.3:.3,y>34?H-.3:.3) }
}
function goal(m,team,y,z){
  const b=m.ball,s=m.shot; let who=null,help=null,own=false; m.score[team]++;
  if(s&&s.p.team===team){ who=s.p; help=s.feed; if(!s.counted)who.stats.onTarget++; }
  else if(m.kick&&m.kick.team===team&&m.kick.p){ who=m.kick.p; who.stats.shots++; who.stats.onTarget++; m.shots[team]++ }
  else { own=true; who=m.kick?m.kick.p:m.teams[1-team].list[0] }
  if(!own){ who.stats.goals++; rate(who,1.25); if(help){ help.stats.assists++; rate(help,.6) } } else rate(who,-.8);
  for(const p of m.teams[1-team].list)rate(p,p.role==="GK"?-.36:p.role==="CB"||p.role==="FB"?-.24:p.role==="MF"?-.13:-.07); for(const p of m.teams[team].list)rate(p,.06);
  const e=emit(m,'goal',team,who,help,b.x,y); if(own)e.own=true; if(s&&s.how)e.how=s.how;
  m.phase='goal'; m.wait=5; m.next=1-team; m.hero=who; m.heroOwn=own; m.own=null;b.owner=null;m.shot=null;m.kick=null; b.x=b.x>50?W+.9:-.9;b.y=y;b.z=min(z,2);b.vx*=.05;b.vy*=.1; ratings(m);
  for(const p of m.on){p.chase=false;p.run=0;p.stun=0;p.cd=0}
}
function celebrate(m,p){
  const h=m.hero,team=1-m.next,tm=m.teams[p.team],gx=X(m.teams[team],W); p.urgent=false;
  if(p.team!==team){ p.tx=lerp(p.x,p.home.x,.5);p.ty=lerp(p.y,p.home.y,.5);p.effort=.22;return }
  const cx=gx+(gx>50?-7:7),cy=m.ball.y>34?H-6:6; if(p===h){p.tx=cx;p.ty=cy;p.effort=.8;return}
  if(!p.slot||p.slot<3){p.tx=p.home.x;p.ty=p.home.y;p.effort=.35;return}
  const i=p.slot-3,s=i%2?1:-1; p.tx=cx+(gx>50?-1:1)*(2.5+(i>>1)*1.8);p.ty=clamp(cy+s*(1.6+(i>>1)*1.5),1,H-1);p.effort=.72;
}

/* ---------- ratings, orders, results ---------- */
// Everyone starts on 6.4. Points come from events; the scale flattens out so a 9 or 10 stays rare. A quiet game sinks to about 6.2.
const SCALE={GK:1.05,CB:1.1,FB:1.05,MF:1.05,WG:1.05,ST:1};
// A person is judged on his plays as well: how many he won against how many that kind of moment usually gives (odds), over
// the plays he had, so that losing three out of three hurts as much in half an hour as losing twenty out of twenty in a
// match. Losing counts for more than winning, because goals and assists already pay on their own. His simple passes
// count a little too: seven of every ten is ordinary.
function plays(m,p){
  let n=0,s=0; for(const d of m.duels){ if(d.minor||d.odds==null)continue; const at=d.att.some(c=>c.id===p.id); if(!at&&!d.def.some(c=>c.id===p.id))continue; n++; s+=at?(d.win?1:0)-d.odds:d.odds-(d.win?1:0) }
  const q=p.stats, e=n?s/(n+1.5):0, w=q.passes?(q.passOk-.7*q.passes)/(q.passes+6)*2:0; return {plays:e*(e<0?5.5:1.6),passes:w};
}
function ratings(m){ for(const p of m.on){ if(p.spec.real){ personal(m,p); continue } const mins=(m.t-max(0,p.from))/LENGTH, v=p.pts*SCALE[p.role]+clean(m,p)-.2*mins; p.rating=Math.round(clamp(6.4+(v>=0?v/(1+v*.13):v/(1-v*.28)),1,10)*10)/10 } }
function personal(m,p){
  const mins=(m.t-max(0,p.from))/LENGTH, v=p.pts*SCALE[p.role]+clean(m,p)-.2*mins, w=plays(m,p), r=x=>Math.round(x*10)/10;
  p.rating=r(clamp(6.4+(v>=0?v/(1+v*.13):v/(1-v*.28))+w.plays+w.passes,1,10)); const a=r(w.plays), b=r(w.passes); p.why={start:6.4,plays:a,passes:b,rest:r(p.rating-6.4-a-b)};
}
function clean(m,p){ const back=p.role==='GK'?.4:p.role==='CB'||p.role==='FB'?.34:0; return m.score[1-p.team]?0:back*(m.t-max(0,p.from))/LENGTH }
function instruct(m,id,order){
  const p=m.byId.get(id),o=ORDERS.find(x=>x.id===order); if(!p||!o||o.roles&&!o.roles.includes(p.role))return false;
  p.order=order; if(order==='hold')p.run=0; return true;
}
/* ---------- what a coach can change during the match ---------- */
// A change of players waits for the next stoppage. False when the rules do not allow it.
const changes=(m,t)=>m.events.filter(e=>e.type==='sub'&&e.team===t).length+m.subs.filter(s=>s.live&&m.byId.get(s.off).team===t).length;
function sub(m,off,on){
  const a=m.byId.get(off),b=m.byId.get(on); if(!a||!b||a.team!==b.team||!a.on||b.on||b.from>=0||changes(m,a.team)>=SUBS||m.subs.some(s=>s.live&&(s.off===off||s.on===on)))return false;
  let i=0; while(i<m.subs.length&&m.subs[i].at<=m.t/20)i++; m.subs.splice(i,0,{at:m.t/20,off,on,live:true}); return true;
}
function style(m,t,id){ if(!STYLES[id]||m.teams[t].style===id)return false; m.teams[t].style=id; tune(m); emit(m,'style',t,null,null,52.5,34).style=id; return true }
// A computer coach who is losing may turn to the style that beats the other one.
function react(m){ const {team}=m.react.shift(), a=m.teams[team].style, b=m.teams[1-team].style; if(m.score[team]<m.score[1-team]&&STYLES[a].beats!==b&&m.rng()<.55)style(m,team,Object.keys(STYLES).find(k=>STYLES[k].beats===b)) }
// New formation: ids in the order of its places. The goalkeeper and everybody else must be on the pitch.
function reshape(m,t,id,ids){
  const tm=m.teams[t],S=SHAPES[id],l=(ids||[]).map(x=>m.byId.get(x)); if(!S||l.length!==11||new Set(l).size!==11||l.some(p=>!p||!p.on||p.team!==t))return false;
  tm.S=S; tm.list=l; l.forEach((p,i)=>{ p.slot=i; p.role=S[i].role; p.mark=null }); lineup(m); if(m.re&&m.re.team===t&&!l[0].hands&&m.re.kind==='goalkick')m.re.taker=l[0]; tune(m); return true;
}
// One entry of the match log. me: the player whose instructions carry no name.
// boss: a person coaches this side in the shared league. His first change of players cancels the ones his assistant had planned.
function apply(m,q,me){ if(q.on&&q.boss!=null)m.subs=m.subs.filter(s=>s.live||m.byId.get(s.off)?.team!==q.boss); return q.on?sub(m,q.off,q.on):q.shape?reshape(m,q.team,q.shape,q.ids):q.style?style(m,q.team,q.style):instruct(m,q.id||me,q.order) }
function finish(m){ while(m.phase!=='end')step(m); return m }
function result(m){
  const players={}; for(const p of m.players){ const s=p.stats,to=p.on?m.t:p.to; players[p.id]={rating:p.from<0?null:p.rating,min:p.from<0?0:Math.round((to-p.from)/20),...s,dist:Math.round(s.dist)}; if(p.spec.real){ players[p.id].acc=p.acc; if(p.why)players[p.id].why=p.why } }
  const all=(m.poss[0]+m.poss[1])||1,h=Math.round(m.poss[0]/all*100);
  const real=new Set(m.players.filter(p=>p.spec.real).map(p=>p.id));
  return {score:[...m.score],...(m.teams[0].style?{style:m.teams.map(t=>t.style)}:{}),players,duels:m.duels.filter(d=>!d.minor&&d.att.concat(d.def).some(c=>real.has(c.id))).map(d=>({...d,win:!!d.win})),events:m.events.filter(e=>e.type==='goal'||e.type==='sub'||e.type==='style'),poss:[h,100-h],shots:[...m.shots],xg:m.xg.map(x=>Math.round(x*100)/100)};
}
window.Match={DT,LENGTH,ORDERS,SHAPES,STYLES,SUBS,suits,changes,apply,create,step,clock,done,instruct,finish,result};
}
