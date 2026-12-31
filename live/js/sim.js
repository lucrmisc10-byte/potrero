// The career: league rules, who plays, what a match does to you, transfers. Pure logic, no DOM.
// Text returned here (why, status text) may contain friends' names: screens must U.esc it.
//
//   newCareer({name,num,fav,draft,role,age}) -> S        migrate(v1save) -> S | null
//   drillsToday(S) -> the situations of my position; slots(S) -> the same one by one, in the order they are played:
//       [{d,k,n,sit,step,score}]: k-th of n attempts at d today, which of its three situations, how tricky (0-4), score or null
//   score(S,d,k,x,again) -> writes one down; again: the one second chance of the day, the new score replaces the old one
//   selection(S,friends) -> {expected, start, at, unused, gap, need, status, label, why, rival:{id,name,ovr,friend}|null, score:{me,rival}, mine, theirs}
//       expected: true while drills are left today; those count as you usually train. kickoff uses what you really did.
//       at: minute you come on when benched. need: training average that wins the place tonight (null = out of reach).
//       mine/theirs: {club, players:[11 PlayerSpec], bench:[7]}, the teams as they stand now.
//   squad(S,friends) -> rows of my club, in shirt order by role
//   kickoff(S,friends) -> setup for Match.create, kept in S.live so a reload plays the same match
//   fullTime(S, Match.result(m)) -> report, S moves to the next day. Without a live match it returns null.
//   projection(S,avg?) -> {train, points:[{age,ovr}], peak:{age,ovr}}
{
const clamp=U.clamp, ME='me', ORDER=['GK','CB','FB','MF','WG','ST'];
const MATCHDAYS=15, START_AGE=17, LAST_AGE=34, STARTS=[17,20,23,26]; // an older start knows more and has fewer tournaments left
const LIFT=4;
// The cards of the day already carry most of what training does on the night, so skills move only about half as much as
// a coach's opinion of you (Player.sharp): no training .85, perfect 1.04.
const tonight=mult=>1+(mult-1)*.55;
const RANKS=[[0,'Youth prospect','Juvenil'],[80,'Promise','Promesa'],[250,'Starter','Titular'],[550,'Star','Figura'],[850,'Idol','Ídolo'],[1300,'Legend','Leyenda']];
const LABELS={star:['Star','Figura'],starter:['Starter','Titular'],rotation:['Rotation','Rotación'],bench:['Bench','Banco'],prospect:['Prospect','Promesa']};

// ---- league ----
const freshSeed=()=>Math.floor(Math.random()*2**32);
const dayIndex=S=>S.phase==='playoff'?MATCHDAYS+S.stage:S.day;
// every random thing that happens on a given night comes from here, so reloading cannot change it
const nightRng=(S,what)=>U.rng(U.hash(S.world,S.year,S.half,dayIndex(S),what));
const poisson=(l,r)=>{ let k=0,p=1; const e=Math.exp(-l); do{k++;p*=r()}while(p>e); return k-1 };

// 29 round-robin matchdays + 1 matchday of derbies = 30, split 15 / 15
function fixture(r) {
  const t=CLUBS.map(c=>c.id), out=[]; for(let i=t.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[t[i],t[j]]=[t[j],t[i]]}
  const n=t.length;
  for (let k=0;k<n-1;k++) { const day=[]; for(let i=0;i<n/2;i++){const a=t[i],b=t[n-1-i]; day.push((k+i)%2?[a,b]:[b,a])} out.push(day); t.splice(1,0,t.pop()) }
  out.splice(7,0,DERBIES.map(([a,b])=>r()<.5?[a,b]:[b,a]));
  return out;
}
const emptyTable=()=>Object.fromEntries(CLUBS.map(c=>[c.id,{pj:0,g:0,gf:0,gc:0,pts:0}]));
const emptyRun=()=>({apps:0,goals:0,assists:0,rating:0,min:0,clean:0,saves:0});
const str=(S,id)=>CLUB[id].str+((S.drift||{})[id]||0);
// close to what the match engine gives: 2.6 goals a night, and 12 points better wins about 70%
const goalsFor=(a,b,home,k)=>.97*Math.exp((a-b)/k)+(home?.3:0);
const quick=(S,h,a,r,k=30)=>[poisson(goalsFor(str(S,h),str(S,a),1,k),r),poisson(goalsFor(str(S,a),str(S,h),0,k),r)];
function book(t,h,a,x,y) {
  const H=t[h],A=t[a]; H.pj++;A.pj++;H.gf+=x;H.gc+=y;A.gf+=y;A.gc+=x;
  if(x>y){H.pts+=3;H.g++}else if(y>x){A.pts+=3;A.g++}else{H.pts++;A.pts++}
}
const standings=S=>CLUBS.map(c=>({id:c.id,...S.table[c.id]})).sort((a,b)=>b.pts-a.pts||(b.gf-b.gc)-(a.gf-a.gc)||b.gf-a.gf||(a.id<b.id?-1:1));
function nextMatch(S) {
  if (S.phase==='league') return S.fixture[S.half*MATCHDAYS+S.day].find(m=>m.includes(S.club));
  if (S.phase==='playoff') { const i=S.bracket.indexOf(S.club); if(i<0)return (S.friendly||[]).find(m=>m.includes(S.club))||null; const a=S.bracket[i&~1], b=S.bracket[i|1]; return S.seed[a]<S.seed[b]?[a,b]:[b,a] }
  return null;
}
// next matchday this tournament against a club, or 0
function meets(S,club) {
  if (S.phase!=='league') return 0;
  for (let d=S.day;d<MATCHDAYS;d++) if (S.fixture[S.half*MATCHDAYS+d].some(m=>m.includes(S.club)&&m.includes(club))) return d+1;
  return 0;
}
const label=S=>({year:S.year,half:S.half,day:S.day,phase:S.friendly&&S.phase==='playoff'&&!S.bracket.includes(S.club)?'friendly':S.phase,stage:S.stage});

// ---- me ----
const rawOverall=S=>Player.overall(S.attrs,S.role), overall=S=>Math.round(rawOverall(S));
const value=S=>Math.max(.1,Math.pow(rawOverall(S)/57,9)*.5*(S.age<24?1.4:S.age>30?.45:1));
const rank=S=>{let i=0;RANKS.forEach((r,k)=>{if(S.career.legend>=r[0])i=k});return i};
// Every day I play all the situations of my position, one attempt each: two different ones of the plays I meet most, one of the
// others. (Until 30 December 2026 one chose three and did each three times. Such a hand stays as it is: it counts as played.)
const drillsToday=S=>{ const l=Object.keys(ROLES[S.role].day); for(const d in S.train||{})if(S.train[d]!=null&&TRAINS[d]&&!l.includes(d))l.push(d); return l };
const usual=S=>Object.keys(ROLES[S.role].day);
const mean=l=>Math.round(U.avg(l.map(x=>x||0)));
// the next day always brings another one, and the second is never the first again
const sitOf=(S,d,k=0)=>((S.day||0)+(S.stage||0)+(S.half||0)*17+S.year+k+(U.hash(d)>>>3))%3;
function slots(S) {
  const D=ROLES[S.role].day, out=[], most=Math.max(...Object.values(D));
  for (let k=0;k<most;k++) for (const d in D) if (k<D[d]) { const n=D[d], h=S.cards?.[d]||(S.train?.[d]!=null?[S.train[d]]:[]), luck=U.hash(S.year,S.half,S.day,S.stage||0,d,k)>>>5;
    out.push({d,k,n,sit:sitOf(S,d,k),step:n===1?1+luck%3:k?3+luck%2:luck%2,score:h.length>n||h.length&&!S.cards?.[d]?mean(h):k<h.length?h[k]||0:null}) }
  return out;
}
function score(S,d,k,x,again) {
  const n=ROLES[S.role].day[d], h=[...(S.cards?.[d]||[])]; if(!n||!(k>=0&&k<n)||(again?S.again||k>=h.length:k!==h.length))return false;
  if(again)S.again={d,k,was:h[k]}; h[k]=x; S.cards={...S.cards,[d]:h}; S.train={...S.train,[d]:mean(h)}; return true;
}
// A day trained before duels existed has averages only: use them as the cards.
const cardsOf=S=>{ const c={...(S.cards||{})}; for(const d in S.train)if(!c[d]&&S.train[d]!=null)c[d]=[S.train[d]]; return c };
// How the day went, 0-100. What I did not play is worth what it is worth on the night: the physical at three quarters, or
// luck, which gives 25 on average. Nothing at all is "no training".
const trainAvg=S=>{ const l=slots(S), p=S.cards?.physical; if(!p&&l.every(s=>s.score==null))return null; const rest=p?.length?mean(p)*.75:25; return U.avg(l.map(s=>s.score??rest)) };
const allDone=S=>slots(S).every(s=>s.score!=null);

function newCareer({name,num,fav,draft,role,world,age}) {
  age=STARTS.includes(+age)?+age:START_AGE; world=world??freshSeed(); const p=Player.create(draft,role,age), r=U.rng(U.hash(world,'start'));
  const S={v:2,name,num:String(num),fav,club:'',role,side:p.side,body:{...draft.body},age,from:age,year:2027,half:0,day:0,phase:'league',attrs:p.attrs,caps:p.caps,train:{},world,drift:{},
    fixture:fixture(U.rng(U.hash(world,2027,'fixture'))),table:emptyTable(),bracket:null,stage:0,seed:null,run:emptyRun(),
    career:{apps:0,goals:0,assists:0,clean:0,saves:0,titles:[],legend:0,log:[]},form:[],moves:[],hist:[],mates:{},live:null,offers:null,sold:false,summary:null};
  // Any of the smaller clubs may sign you. They do it because they have nobody good in your place, so the player there is
  // about your level (S.open, see squads.js). Everywhere else the squad is as strong as the club.
  S.club=r.pick(CLUBS.filter(c=>c.str<=68&&c.id!==fav)).id;
  S.open={club:S.club,role,side:p.side,ovr:Math.round((rawOverall(S)-.5)*10)/10};
  return S;
}
// overall of the starter easiest to replace in my role at a club
const weakest=(S,club)=>Squads.of(S,club).filter(p=>p.role===S.role).sort((a,b)=>b.ovr-a.ovr)[ROLES[S.role].slots-1].ovr;

// What an ordinary night looks like in each role: [usual rating, usual spread]. Strikers swing between 6 and 10,
// centre-backs hardly move, so form, legend points and being sold are judged on how unusual a rating is for the role,
// never on the bare number. These are starting values from real matches (dev/career-real.html); S.usual then follows
// the ratings of everyone else on the pitch, so changes to the match engine do not upset the career.
const NIGHT={GK:[6.7,.55],CB:[6.5,.45],FB:[6.35,.46],MF:[6.5,.45],WG:[6.45,.68],ST:[6.75,.87]};
const vsUsual=(S,role,r)=>{ const [m,sd]=(S.usual||NIGHT)[role]||NIGHT[role]; return (r-m)/sd }, above=(S,r)=>vsUsual(S,S.role,r), SOLD_BELOW=-.6;
function learnUsual(S,role,r) {
  const all=S.usual=S.usual||JSON.parse(JSON.stringify(NIGHT)), [m,sd]=all[role], d=r-m, a=.02;
  all[role]=[Math.round((m+a*d)*1e4)/1e4,Math.round(clamp(Math.sqrt(sd*sd+a*(d*d-sd*sd)),.3,1.2)*1e4)/1e4];
}

// ---- selection ----
const WRONG_SIDE=3;
const sided=role=>role==='FB'||role==='WG';
const friendMult=f=>{ const x=f.sharp; return x==null?Player.sharp(null):x>2?Player.sharp(x):clamp(x,.6,1.1) }; // accepts a multiplier or a 0-100 average
const played=S=>(S.form||[]).filter(f=>f.r!=null&&f.min>=20);
// what a coach looks at: how good you are, how you have been playing, how you trained today
function myScore(S,avg) {
  const f=played(S).slice(0,5).map(x=>x.r), last=f.slice(0,3), bad=last.length===3&&above(S,U.avg(last))<-1.2;
  const s={ovr:rawOverall(S),form:f.length?clamp(above(S,U.avg(f))*1.5,-4,4)*Math.min(1,f.length/3)-(bad?4:0):0,sharp:(Player.sharp(avg)-1)*40,bad};
  s.total=s.ovr+s.form+s.sharp; return s;
}
// Everyone available at a club tonight, with tonight's score and sharpness.
function available(S,club,friends) {
  const mine=club===S.club, list=Squads.of(S,club).map(p => { const day=U.clamp(U.rng(U.hash(S.world,S.year,S.half,dayIndex(S),p.id)).norm(0,1),-2,2), m=(mine||S.shared)&&S.mates[p.id];
    return {...p,mult:1+day*.012,score:p.ovr+day*1.3+(m&&m.apps>1?clamp(vsUsual(S,p.role,m.sum/m.apps),-2.5,2.5):0)} });
  for (const f of friends.filter(f=>f.club===club&&ROLES[f.role])) {
    // a friend takes the shirt of the weakest squad player in that role
    const out=list.filter(p=>p.role===f.role&&!p.friend).sort((a,b)=>a.ovr-b.ovr)[0]; if(out)list.splice(list.indexOf(out),1);
    const b=f.body||{}, ovr=Player.overall(f.attrs,f.role), mult=friendMult(f);
    // friends always start, unless they fight me for the same place: then the better score plays
    list.push({id:'f-'+f.id,name:f.name,num:+f.num||0,role:f.role,side:sided(f.role)?(f.side==='L'||f.side==='R'?f.side:b.foot||'R'):'C',foot:b.foot||'R',weak:b.weak||3,h:b.h||178,w:b.w||74,age:f.age,attrs:f.attrs,ovr,friend:true,cards:f.cards,mult:tonight(mult),
      // in the shared league everybody is judged alike, me included: total is the coach's mark for him, sent by the server
      score:f.total??ovr+(mult-1)*40+(mine&&f.role===S.role?0:100)});
  }
  return list;
}
// Best players for a role. Wide roles need one on each side; playing on the wrong side costs a little.
// must: this player has to be in, whatever it costs.
function choose(list,role,must) {
  const c=list.filter(p=>p.role===role).sort((a,b)=>b.score-a.score), n=ROLES[role].slots;
  if (!sided(role)) { const top=must?[must,...c.filter(p=>p!==must)].slice(0,n):c.slice(0,n); return {total:top.reduce((s,p)=>s+p.score,0),picks:top.map(p=>({p,side:'C'}))} }
  let best={total:-1e9,picks:[]};
  for (const l of c) for (const r of c) if (l!==r&&(!must||l===must||r===must)) { const t=l.score+r.score-(l.side==='L'?0:WRONG_SIDE)-(r.side==='R'?0:WRONG_SIDE); if(t>best.total)best={total:t,picks:[{p:l,side:'L'},{p:r,side:'R'}]} }
  return best;
}
function numbers(list,first) { // no two players of a team share a number: I keep mine, then friends, then the rest
  const used=new Set(); for (const p of [...list].sort((a,b)=>(b===first)-(a===first)||!!b.friend-!!a.friend)) { let n=+p.num||19; if(used.has(n)){n=19;while(used.has(n))n++} used.add(n); p.num=n }
}
function team(S,club,friends,avg,sure) { // sure: I start whatever the scores say
  const list=available(S,club,friends); let me=null, info=null;
  if (club===S.club) {
    const score=myScore(S,avg); me={id:ME,name:S.name,num:S.num,role:S.role,side:S.side,foot:S.body.foot,weak:S.body.weak,h:S.body.h,w:S.body.w,age:S.age,attrs:S.attrs,ovr:score.ovr,me:true,cards:cardsOf(S),mult:tonight(Player.sharp(avg)),score:score.total};
    const without=choose(list,S.role), withMe=choose([...list,me],S.role,me), gap=withMe.total-without.total;
    const rival=without.picks.map(x=>x.p).filter(p=>!withMe.picks.some(x=>x.p===p)).sort((a,b)=>a.score-b.score)[0]||null;
    info={gap,rival,score,start:sure||gap>=0}; list.push(me);
  }
  numbers(list,me);
  const picks=ORDER.flatMap(role=>{ const own=me&&role===S.role; return choose(own&&!info.start?list.filter(p=>p!==me):list,role,own&&info.start?me:null).picks });
  const inXI=new Set(picks.map(x=>x.p)), rest=list.filter(p=>!inXI.has(p)).sort((a,b)=>b.score-a.score), bench=[];
  // bench: me before anyone (kickoff needs me there), a goalkeeper, friends, one of each role, then the best of the rest
  const take=p=>{ if(p&&bench.length<7&&!bench.includes(p))bench.push(p) };
  take(rest.find(p=>p.me)); take(rest.find(p=>p.role==='GK')); rest.filter(p=>p.friend).forEach(take); ORDER.slice(1).forEach(role=>take(rest.find(p=>p.role===role))); rest.filter(p=>p.role!=='GK').forEach(take);
  const toSpec=(p,side)=>Squads.spec({...p,side:side||p.side},p.mult);
  return {club,list,me,info,picks,bench,side:{club,players:picks.map(x=>toSpec(x.p,x.side)),bench:bench.map(p=>toSpec(p))}};
}
// Before training is finished we show tonight as expected: drills still to do count at your recent level.
// kickoff always uses what you really did.
function outlook(S) {
  if(allDone(S))return {avg:trainAvg(S),guess:false};
  const past=(S.form||[]).slice(0,5).map(f=>f.t||0), usual=past.length?U.avg(past):60, avg=U.avg(slots(S).map(s=>s.score??usual));
  return {avg:avg>0?avg:null,guess:true};
}
// The first night of a career. Nobody forgets a debut, so it does not depend on beating anyone.
// Playing most of the day is enough for the coach to put you in from the start.
const DEBUT=6, count=S=>slots(S).filter(s=>s.score!=null).length;
const isDebut=S=>!S.career.apps&&!(S.hist||[]).length&&(S.shared||S.phase==='league'&&S.day===0)&&S.age===(S.from||START_AGE);
// How many good training days (80) until the place is mine, or null if that is more than 15: a count like 42 only discourages.
function daysToPlace(S,gapGood) {
  const R=ROLES[S.role], start=rawOverall(S); let attrs=S.attrs;
  for (let d=1;d<=15;d++) { const drills=usual(S); attrs=Player.grow({attrs,caps:S.caps,age:S.age,role:S.role,drills,day:true,train:Object.fromEntries(drills.map(k=>[k,80])),report:{min:30,rating:6.4}}).attrs;
    if (Player.overall(attrs,S.role)-start+gapGood>=0) return d }
  return null;
}
function mySelection(S,friends,avg,guess=false) {
  const debut=isDebut(S), done=count(S), t=team(S,S.club,friends,avg,debut&&(guess||done>=DEBUT)), {gap,rival,score,start}=t.info, xi=U.avg(t.picks.filter(x=>!x.p.me).map(x=>x.p.ovr));
  // Train decently and you always get on by minute 65. After a skipped or poor day, a coach who sees you far behind
  // leaves you unused or, one night in three, gives you the last quarter of an hour. On a debut you get on early anyway.
  const poor=!start&&!debut&&gap<-9&&(avg==null||avg<60), pity=U.rng(U.hash(S.world,S.year,S.half,dayIndex(S),'pity'))()<.35;
  const unused=poor&&!pity, at=start?0:debut?30-3*done:unused?null:poor?75:Math.round(clamp(54-gap*.9,55,65));
  const withTrain=a=>gap-score.sharp+(Player.sharp(a)-1)*40;
  let need=debut?0:null; for (let a=0;a<=100&&need==null;a+=5) if (withTrain(a)>=0) need=a;
  const days=need==null?daysToPlace(S,withTrain(80)):0;
  const recent=played(S).slice(0,5).map(f=>f.r), status=start?(score.ovr>=xi+4&&(!recent.length||above(S,U.avg(recent))>=-.1)?'star':gap>=2?'starter':'rotation'):gap>-2.5?'rotation':S.age<=20&&score.ovr<rival.ovr?'prospect':'bench';
  // The rival's score is given as seen from my place: it includes what playing on the wrong side would cost.
  // So the two scores shown on screen always differ by exactly the gap we talk about.
  const who=rival?rival.name:'', his=score.total-gap, n=Math.abs(Math.round(score.total)-Math.round(his)), pts=T(n===1?'1 point':n+' points',n===1?'1 punto':n+' puntos');
  const changed=!!(rival&&S.rival&&S.rival.id!==rival.id), news=changed?T(`You are now up against ${who} for the place. `,`Ahora peleás el puesto con ${who}. `):'';
  const on=unused?T('You stay on the bench tonight.','Hoy te quedás en el banco.'):poor?T('You get the last 15 minutes.','Te dan los últimos 15 minutos.'):T(`You come on around minute ${at}.`,`Entrás cerca del minuto ${at}.`);
  const away=need!=null?'':days?T(`About ${days} good ${days===1?'day':'days'} and the place is yours.`,`Con unos ${days} ${days===1?'buen día':'buenos días'} el puesto es tuyo.`)
    :T('Win minutes from the bench, or look for a club where you start in the next window.','Ganate minutos desde el banco o, en el próximo mercado, buscá un club donde seas titular.');
  const why=debut?(guess?T(`Your debut. Play at least ${DEBUT} situations and the coach starts you tonight.`,`Tu debut. Jugá al menos ${DEBUT} situaciones y el técnico te pone de titular.`)
      :start?T('Your debut. The coach gives you a place in the eleven tonight.','Tu debut. El técnico te da un lugar entre los once.'):T(`Your debut. You played fewer than ${DEBUT} situations, so you come on around minute ${at}.`,`Tu debut. Jugaste menos de ${DEBUT} situaciones, así que entrás cerca del minuto ${at}.`))
    :news+(guess?(need==null?days?T(`${who} is ahead of you for now. ${away} Play your situations and you still get minutes in the second half.`,`${who} está por delante, por ahora. ${away} Jugá tus situaciones y sumás minutos en el segundo tiempo.`):T(`${who} is well ahead of you. ${away}`,`${who} te saca bastante ventaja. ${away}`)
        :need===0?T('Play your situations and you start.','Jugá tus situaciones y sos titular.')
        :T(`If you average ${need} or more in your situations, you start ahead of ${who}.`,`Si promediás ${need} o más en tus situaciones, sos titular antes que ${who}.`))
      :status==='star'?T('The team is built around you.','El equipo se arma alrededor tuyo.')
      :start?(n>=2?T(`${who} is ${pts} behind you.`,`${who} está ${pts} abajo.`):T(`Only just: ${who} is right behind you.`,`Por poco: ${who} te pisa los talones.`))
      :avg==null?T(`You played no situations today, so ${who} starts. ${on}`,`Hoy no jugaste tus situaciones, así que arranca ${who}. ${on}`)
      :score.bad?T(`Three poor matches in a row, so ${who} takes your place for now. ${on}`,`Tres partidos flojos seguidos: ${who} te saca el puesto por ahora. ${on}`)
      :(n?T(`${who} is ${pts} ahead of you.`,`${who} te lleva ${pts}.`):T(`${who} is ahead of you by a hair.`,`${who} te gana por un pelo.`))+` ${need!=null?T(`An average of ${need} today would have done it.`,`Hoy alcanzaba con un promedio de ${need}.`):away} ${on}`);
  // before training is finished nothing is decided, so the headline only says how things look
  const headline=guess?(debut?T('Your debut tonight','Esta noche debutás'):start?T('On course to start','En camino a ser titular'):T('On the bench for now','Por ahora, al banco')):start?T('You start tonight','Hoy sos titular'):unused?T('You are left out tonight','Hoy no entrás'):T('You start on the bench tonight','Hoy arrancás en el banco');
  return {t,sel:{expected:guess,debut,headline,start,at,unused,gap,need,days,changed,status,label:T(...LABELS[status]),why,rival:rival&&{id:rival.id,name:rival.name,ovr:Math.round(rival.ovr),friend:!!rival.friend},score:{me:score,rival:rival&&his}}};
}
function selection(S,friends=[]) {
  const m=nextMatch(S); if(!m)return null;
  const o=outlook(S), {t,sel}=mySelection(S,friends,o.avg,o.guess), opp=m[0]===S.club?m[1]:m[0];
  return {...sel,mine:t.side,theirs:team(S,opp,friends).side};
}
function squad(S,friends=[]) {
  const o=outlook(S), {t,sel}=mySelection(S,friends,o.avg,o.guess), xi=new Map(t.picks.map(x=>[x.p,x.side])), last=(S.form||[]);
  return t.list.map(p => { const m=p.me?{apps:S.run.apps,goals:S.run.goals,assists:S.run.assists,sum:S.run.rating}:S.mates[p.id]||{apps:0,goals:0,assists:0,sum:0};
    return {id:p.id,name:p.name,num:p.num,role:p.role,side:xi.get(p)||p.side,foot:p.foot,weak:p.weak,h:p.h,w:p.w,age:p.age,attrs:p.attrs,ovr:Math.round(p.ovr),me:!!p.me,friend:!!p.friend,start:xi.has(p),bench:t.bench.includes(p),
      apps:m.apps,goals:m.goals,assists:m.assists,avg:m.apps?m.sum/m.apps:null,status:p.me?sel.status:null,form:p.me?last.slice(0,5).map(f=>f.r):null} })
    .sort((a,b)=>ORDER.indexOf(a.role)-ORDER.indexOf(b.role)||b.start-a.start||b.ovr-a.ovr);
}

// ---- match night ----
function kickoff(S,friends=[]) {
  if (S.live) return S.live.setup;
  const [h,a]=nextMatch(S), opp=h===S.club?a:h, avg=trainAvg(S), {t,sel}=mySelection(S,friends,avg), foe=team(S,opp,friends);
  const seed=freshSeed(), r=U.rng(seed), sides=h===S.club?[t,foe]:[foe,t], subs=[];
  sides.forEach((x,i) => {
    const used=new Set(), gone=new Set(); let left=r.int(2,4);
    const swap=(off,on,at)=>{ used.add(on);gone.add(off);subs.push({at,team:i,off:off.id,on:on.id}) };
    if (x===t&&!sel.start) { used.add(t.me); if(!sel.unused){ const off=x.picks.find(y=>y.p.id===sel.rival.id)||x.picks.find(y=>y.p.role===S.role); swap(off.p,t.me,sel.at); t.side.bench.find(b=>b.id===ME).side=off.side } }
    for (const on of x.bench) { if(!left)break; if(on.role==='GK'||used.has(on))continue;
      const off=x.picks.map(y=>y.p).filter(p=>p.role===on.role&&!p.me&&!p.friend&&!gone.has(p)).sort((p,q)=>p.score-q.score)[0]; if(!off)continue; swap(off,on,r.int(56,84)); left-- }
  });
  subs.sort((p,q)=>p.at-q.at);
  // good training rubs off: the whole team plays up to LIFT points better on nights you prepared well
  const lift=clamp((avg-40)/50,0,1)*LIFT; if(lift)for(const k of ['players','bench'])t.side[k]=t.side[k].map(p=>p.id===ME?p:{...p,attrs:Object.fromEntries(Object.entries(p.attrs).map(([a,v])=>[a,clamp(v+lift,1,97)]))});
  const setup={seed,home:sides[0].side,away:sides[1].side,subs};
  S.rival=sel.rival&&{id:sel.rival.id,name:sel.rival.name}; // to notice tomorrow that someone else is now in the way
  S.live={setup,log:[],label:label(S),start:sel.start,status:sel.status,why:sel.why};
  return setup;
}
// Legend points. Holding a place in the eleven counts, more at a bigger club. The rest each role earns in its own way:
// a centre-back's goal is worth more than a striker's, and a good or great night is measured against what is usual in
// the role, so that all six reach Legend about equally often.
const LEGEND={win:2,title:80,fav:1.25,goodAt:1,greatAt:2.2,save:.35,
  goal:{GK:10,CB:8,FB:8,MF:7,WG:3,ST:1.5},assist:{GK:6,CB:5,FB:5,MF:5,WG:2,ST:2},clean:{GK:3,CB:4,FB:4,MF:2},good:{GK:3,CB:7,FB:7,MF:9,WG:2,ST:1},great:{GK:2,CB:4,FB:3,MF:4,WG:1,ST:1}};
function shootout(r,edge) { // five each, then sudden death
  let a=0,b=0; const kick=p=>r()<p?1:0; for(let i=0;i<5;i++){a+=kick(.75+edge);b+=kick(.75-edge)} while(a===b){a+=kick(.75+edge);b+=kick(.75-edge)} return [a,b];
}
const signed=x=>{ const s=(x<0?'-':'+')+Math.abs(x).toFixed(1); return T(s,s.replace('.',',')) }, one=x=>T(x.toFixed(1),x.toFixed(1).replace('.',','));
// One entry per skill, biggest change first, with every cause and its own sign: "run drill 84 +0.7, control drill skipped -0.2"
function growthBySkill(parts) {
  const by={}; for (const p of parts) { const g=by[p.skill]=by[p.skill]||{skill:p.skill,delta:0,parts:[]}, same=g.parts.find(x=>x.t===p.why); g.delta+=p.delta; if(same)same.d+=p.delta; else g.parts.push({t:p.why,d:p.delta}) }
  return Object.values(by).map(g=>{ g.parts.sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)); const seen=g.parts.filter((p,i)=>!i||Math.abs(p.d)>=.05); return {...g,why:seen.map(p=>`${p.t} ${signed(p.d)}`).join(', ')} }).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
}
function fullTime(S,result) {
  if (!S.live||!result) return null;
  const {setup,start,status,why}=S.live, home=setup.home.club, away=setup.away.club, atHome=home===S.club, opp=atHome?away:home;
  const [x,y]=result.score, us=atHome?x:y, them=atHome?y:x, r=nightRng(S,'night'), lab=label(S), day=dayIndex(S), drills=drillsToday(S), avg=trainAvg(S);
  let won=us>them, pens=null;
  if (S.shared) { pens=result.pens||null; if(pens)won=(pens[0]>pens[1])===atHome }
  else if (S.phase==='playoff'&&x===y) { pens=shootout(r,clamp((str(S,home)-str(S,away))/400,-.04,.04)); won=(pens[0]>pens[1])===atHome }

  // my numbers and my team-mates'
  const P=result.players||{}, raw=P[ME], me=raw&&raw.min>0?{...raw,started:start,min:Math.round(raw.min),rating:Math.round(raw.rating*10)/10,clean:them===0&&raw.min>=60&&['GK','CB','FB'].includes(S.role)}:null;
  for (const p of [...(atHome?setup.home:setup.away).players,...(atHome?setup.home:setup.away).bench]) { const s=P[p.id]; if(S.shared||!s||!(s.min>0)||p.id===ME)continue;
    const m=S.mates[p.id]=S.mates[p.id]||{apps:0,goals:0,assists:0,sum:0}; m.apps++; m.goals+=s.goals||0; m.assists+=s.assists||0; m.sum=Math.round((m.sum+s.rating)*10)/10 }
  let best=null; for (const p of [setup.home,setup.away].flatMap(t=>[...t.players,...t.bench].map(q=>({...q,club:t.club})))) { const s=P[p.id]; if(!S.shared&&s&&s.min>=75&&p.id!==ME&&NIGHT[p.role])learnUsual(S,p.role,s.rating); if(s&&s.min>=20&&(!best||s.rating>best.rating))best={id:p.id,name:p.name,club:p.club,rating:Math.round(s.rating*10)/10} }

  // the other matches of the night. games: all of them, for the newspaper
  const games=[{h:home,a:away,score:[x,y],pens,setup,result}], was=!S.shared&&S.phase==='league'&&S.day&&window.Paper?Paper.order(S.table):null;
  if (S.shared) {} // the server books the night once for everybody
  else if (S.phase==='league') { for (const [i,j] of S.fixture[S.half*MATCHDAYS+S.day]) { const mine=i===home&&j===away, sc=mine?[x,y]:quick(S,i,j,r); if(!mine)games.push({h:i,a:j,score:sc}); book(S.table,i,j,...sc) } }
  else { const next=[]; for (let i=0;i<S.bracket.length;i+=2) { const p=S.bracket[i],q=S.bracket[i+1];
      if(p===S.club||q===S.club)next.push(won?S.club:opp); else { const [g1,g2]=quick(S,p,q,r), up=g1>g2||(g1===g2&&r()<.5); next.push(up?p:q); games.push({h:p,a:q,score:[g1,g2],pens:g1===g2?up?[4,3]:[3,4]:null}) } } S.bracket=next }

  // legend points: every role has its own way to earn them
  const c=S.career, legendParts=[], pay=(n,en,es)=>{ if(n>0)legendParts.push({n,why:T(en,es)}) };
  if (me) {
    const R=S.role, up=above(S,me.rating);
    const big=clamp(Math.floor((CLUB[S.club].str-60)/6),0,3); if(start)pay(big,'Starting for '+CLUB[S.club].name,'Titular en '+CLUB[S.club].name);
    pay(Math.round((me.goals||0)*LEGEND.goal[R]),'Goals','Goles'); pay((me.assists||0)*LEGEND.assist[R],'Assists','Asistencias'); if(them===0&&me.min>=60&&LEGEND.clean[R])pay(LEGEND.clean[R],'Clean sheet','Valla invicta');
    if(R==='GK')pay(Math.floor((me.saves||0)*LEGEND.save),'Saves','Atajadas');
    if(up>=LEGEND.goodAt)pay(LEGEND.good[R]+(up>=LEGEND.greatAt?LEGEND.great[R]:0),'Rating '+one(me.rating),'Puntaje '+one(me.rating)); if(won)pay(LEGEND.win,'Win','Victoria');
    c.apps++; S.run.apps++; S.run.rating+=me.rating; S.run.min=(S.run.min||0)+me.min;
    for (const k of ['goals','assists','saves']) { S.run[k]=(S.run[k]||0)+(me[k]||0); c[k]=(c[k]||0)+(me[k]||0) } if(me.clean){S.run.clean=(S.run.clean||0)+1;c.clean=(c.clean||0)+1}
  }
  const fav=S.club===S.fav, legend=Math.round(legendParts.reduce((s,p)=>s+p.n,0)*(fav?LEGEND.fav:1)); c.legend+=legend;

  // growth
  const before={...S.attrs}, ovrBefore=rawOverall(S), g=Player.grow({attrs:S.attrs,caps:S.caps,age:S.age,role:S.role,train:S.train,report:me,drills,day:true});
  S.attrs=Object.fromEntries(Object.entries(g.attrs).map(([k,v])=>[k,Math.round(v*1000)/1000])); const ovrAfter=rawOverall(S), t=avg==null?null:Math.round(avg);
  // per-skill changes of the last five matches, newest first
  S.moves=[Object.fromEntries(Object.keys(S.attrs).map(k=>[k,Math.round((S.attrs[k]-before[k])*100)/100]).filter(([,d])=>d)),...(S.moves||[])].slice(0,5);
  S.form=[{r:me?me.rating:null,g:me?.goals||0,a:me?.assists||0,min:me?me.min:0,t},...S.form].slice(0,15);
  S.hist.push({y:S.year,half:S.half,day,ovr:Math.round(ovrAfter*10)/10,r:me?me.rating:null,t,min:me?me.min:0}); if(S.hist.length>400)S.hist=S.hist.slice(-400);
  S.train={}; S.cards={}; delete S.again; delete S.habit; S.live=null;
  // person against person: a running score with each friend you have met in a duel
  const spec=new Map([setup.home,setup.away].flatMap(t=>[...t.players,...t.bench]).map(p=>[p.id,p])), duels=(result.duels||[]).filter(d=>d.att.concat(d.def).some(c=>c.id===ME)).map(d=>{ const mine=d.att.some(q=>q.id===ME); return {...d,mine,won:mine?d.win:!d.win,foes:(mine?d.def:d.att).map(q=>({...q,name:spec.get(q.id)?.name||'',friend:!!spec.get(q.id)?.friend}))} });
  S.versus=S.versus||{}; for(const d of duels)for(const f of d.foes)if(f.friend){ const id=f.id.slice(2), v=S.versus[id]=S.versus[id]||{w:0,l:0,name:f.name}; v.name=f.name; d.won?v.w++:v.l++ }
  const report={duels,home,away,score:[x,y],pens,won,label:lab,me,before,after:{...S.attrs},parts:g.parts,growth:growthBySkill(g.parts),ovrBefore,ovrAfter,legend,legendParts,fav,status,why,best,next:null,phase:null,title:false};

  // move the season on
  if (S.shared) return report;
  S.paper=window.Paper?Paper.facts({S,night:(S.year-2027)*38+S.half*19+day+1,label:lab,games,was,first:c.apps===1&&me?[ME]:[],prev:S.paper}):null;
  if (S.phase==='league') { S.day++;
    if (S.day>=MATCHDAYS) { const top=standings(S).slice(0,16).map(q=>q.id); S.seed=Object.fromEntries(top.map((id,i)=>[id,i+1]));
      S.bracket=[1,16,8,9,4,13,5,12,2,15,7,10,3,14,6,11].map(n=>top[n-1]); S.stage=0;
      if (top.includes(S.club)) S.phase='playoff'; else endTournament(S,r) }
  } else { S.stage++; if(!S.bracket.includes(S.club)||S.bracket.length===1)endTournament(S,r) }
  if(S.paper)S.paper.next=Paper.next(S);
  const nx=nextMatch(S); report.phase=S.phase; report.title=S.phase!=='league'&&S.phase!=='playoff'&&S.summary.mine; report.next=nx?{home:nx[0],away:nx[1],label:label(S)}:null;
  return report;
}
const near=(S,club)=>{ const gap=rawOverall(S)-weakest(S,club); return gap>=0?'starter':gap>-2.5?'rotation':'bench' };
function endTournament(S,r) {
  while (!S.shared&&S.bracket.length>1) { const n=[]; for(let i=0;i<S.bracket.length;i+=2){const p=S.bracket[i],q=S.bracket[i+1]; n.push(r()<1/(1+Math.exp((str(S,q)-str(S,p))/9))?p:q)} S.bracket=n }
  const run=S.run, champ=S.bracket[0], mine=champ===S.club, pos=standings(S).findIndex(q=>q.id===S.club)+1, avg=run.apps?run.rating/run.apps:0;
  if (mine) { S.career.titles.push([S.half,S.year,S.club]); S.career.legend+=Math.round(LEGEND.title*clamp((run.min||0)/(MATCHDAYS*45),0,1)*(S.club===S.fav?LEGEND.fav:1)) }
  S.career.log.unshift({half:S.half,year:S.year,club:S.club,apps:run.apps,goals:run.goals,assists:run.assists||0,avg,pos,mine,ovr:overall(S)});
  S.summary={champ,mine,pos,avg,goals:run.goals,assists:run.assists||0,apps:run.apps};
  if (S.age>=LAST_AGE) { S.phase='retired'; return }
  // Transfer market: clubs near your level bid, young players a bit above it. Play badly for long enough and your club sells you.
  const form=run.apps>=4?clamp(above(S,avg)*1.8,-4,4):-1, target=rawOverall(S)+form+(S.age<=22?1.5:0);
  // nobody is sold after the first tournament. Later: weak nights all along, or neither training nor playing
  const lazy=S.form.length>=6&&U.avg(S.form.map(f=>f.t??0))<30&&(run.min||0)<400;
  S.sold=S.career.log.length>1&&(lazy?'idle':run.apps>=6&&(run.min||0)>=400&&above(S,avg)<SOLD_BELOW&&str(S,S.club)>62);
  const list=CLUBS.filter(c=>c.id!==S.club).map(c=>({id:c.id,gap:Math.abs(str(S,c.id)-target)+r()*5})).sort((a,b)=>a.gap-b.gap).slice(0,3).map(c=>c.id);
  if (S.fav!==S.club&&str(S,S.fav)<=target+3&&!list.includes(S.fav)&&r()<.7) list[2]=S.fav;
  S.offers=list.map(id=>({id,fee:value(S)*(.85+r()*.5),place:near(S,id)}));
  S.phase='window';
}
function transfer(S,id) {
  S.club=id; S.age++; S.run=emptyRun(); S.mates={}; S.train={}; S.cards={}; delete S.again; S.live=null; S.rival=null; S.offers=null; S.sold=false; S.day=0; S.stage=0; S.bracket=null; S.seed=null; S.phase='league'; S.table=emptyTable();
  if (S.half===0) S.half=1; else { S.half=0; S.year++; S.fixture=fixture(U.rng(U.hash(S.world,S.year,'fixture'))) }
  const r=U.rng(U.hash(S.world,S.year,S.half,'drift')); for (const c of CLUBS) S.drift[c.id]=Math.round(clamp((S.drift[c.id]||0)+(r()-.5)*4,-7,7)*100)/100;
}

// Where you are heading if you keep training like this (average of recent days unless given).
function projection(S,train) {
  const recent=(S.form||[]).slice(0,10).map(f=>f.t||0), avg=train??(recent.length?U.avg(recent):60), R=ROLES[S.role], points=[{age:S.age,ovr:overall(S)}]; let attrs=S.attrs;
  for (let age=S.age,left=Math.max(0,MATCHDAYS-dayIndex(S));age<=LAST_AGE;age++,left=MATCHDAYS) {
    for (let d=0;d<left;d++) { const drills=usual(S); attrs=Player.grow({attrs,caps:S.caps,age,role:S.role,drills,day:true,train:avg>0?Object.fromEntries(drills.map(k=>[k,avg])):{},report:avg>0?{min:75,rating:6.7}:null}).attrs }
    points.push({age:age+1,ovr:Math.round(Player.overall(attrs,S.role))});
  }
  return {train:Math.round(avg),points,peak:points.reduce((b,p)=>p.ovr>b.ovr?p:b)};
}

// ---- old saves ----
// v1 knew only strikers with three skills. Keep who they are and where they are; deal a body from their own data.
function migrate(old) {
  if (!old||typeof old!=='object') return null; if (old.v===2) { old.moves=old.moves||[]; return old }
  const num=(x,d)=>x!=null&&Number.isFinite(+x)?+x:d, int=(x,d,a,b)=>clamp(Math.round(num(x,d)),a,b), arr=x=>Array.isArray(x)?x:[];
  const name=String(old.name||'Pibe').slice(0,12), shirt=String(old.num??'9').replace(/\D/g,'').slice(0,2)||'9', world=U.hash(name,shirt,old.fav,'v1');
  const draft=Player.draw(U.rng(world)), S=newCareer({name,num:shirt,fav:CLUB[old.fav]?old.fav:'RAC',draft,role:'ST',world});
  if (CLUB[old.club]) S.club=old.club;
  S.age=int(old.age,START_AGE,START_AGE,LAST_AGE); S.year=int(old.year,2027,2027,2060); S.half=old.half?1:0;
  // the three old skills carry over; the rest follow their level so a veteran does not turn into a boy
  const A=old.attrs||{}, was={move:num(A.run,46),touch:num(A.control,46),shoot:num(A.finish,46)}, level=(was.move+was.touch+was.shoot)/3;
  for (const k of Player.KEYS) if(k!=='keep') { S.attrs[k]=Math.round(clamp(Math.max(S.attrs[k],was[k]??level-6),20,99)*10)/10; S.caps[k]=Math.min(99,Math.max(S.caps[k],S.attrs[k]+2)) }
  const goodFixture=arr(old.fixture).length===30&&old.fixture.every(d=>arr(d).length===15&&new Set(d.flat()).size===30&&d.flat().every(id=>CLUB[id]));
  if (goodFixture) S.fixture=old.fixture; else S.fixture=fixture(U.rng(U.hash(world,S.year,'fixture')));
  for (const c of CLUBS) { S.drift[c.id]=clamp(num(old.drift?.[c.id],0),-7,7); const row=old.table?.[c.id]; if(row)for(const k in S.table[c.id])S.table[c.id][k]=num(row[k],0) }
  const b=arr(old.bracket), seeds=old.seed||{};
  S.day=int(old.day,0,0,MATCHDAYS); S.stage=int(old.stage,0,0,4);
  if (old.phase==='retired') S.phase='retired';
  else if (old.phase==='window'&&arr(old.offers).some(o=>CLUB[o?.id])) { S.phase='window'; S.offers=old.offers.filter(o=>CLUB[o?.id]).map(o=>({id:o.id,fee:num(o.fee,1),place:near(S,o.id)})); S.sold=!!old.sold }
  else if (old.phase==='playoff'&&[2,4,8,16].includes(b.length)&&b.every(id=>CLUB[id]&&num(seeds[id],0)>0)&&b.includes(S.club)) { S.phase='playoff'; S.day=MATCHDAYS; S.bracket=[...b]; S.seed={...seeds}; S.stage=4-Math.log2(b.length) }
  else if (S.day>=MATCHDAYS) { S.day=0; S.table=emptyTable() } // a tournament we cannot resume starts again
  const sm=old.summary; if (S.phase==='window'||S.phase==='retired') S.summary={champ:CLUB[sm?.champ]?sm.champ:S.club,mine:!!sm?.mine,pos:int(sm?.pos,1,1,30),avg:num(sm?.avg,0),goals:num(sm?.goals,0),assists:0,apps:num(sm?.apps,0)};
  const run=old.run||{}, c=old.career||{}; Object.assign(S.run,{apps:num(run.apps,0),goals:num(run.goals,0),rating:num(run.rating,0),min:num(run.apps,0)*90});
  Object.assign(S.career,{apps:num(c.apps,0),goals:num(c.goals,0),legend:num(c.legend,0),titles:arr(c.titles).filter(t=>CLUB[t?.[2]]),
    log:arr(c.log).filter(l=>CLUB[l?.club]).map(l=>({half:l.half?1:0,year:num(l.year,2027),club:l.club,apps:num(l.apps,0),goals:num(l.goals,0),assists:0,avg:num(l.avg,0),pos:num(l.pos,0),mine:!!l.mine,ovr:null}))});
  S.form=arr(old.form).slice(0,15).filter(f=>f&&f.r!=null).map(f=>({r:clamp(num(f.r,6),1,10),g:num(f.g,0),a:0,min:90,t:null}));
  for (const d of Object.keys(TRAINS)) if (old.train?.[d]!=null&&ROLES.ST.day[d]) S.train[d]=int(old.train[d],0,0,100);
  return S;
}
// Until physical training came in, the rondo was the card for everything else. A day saved back then has its scores without
// having trained it, which cannot happen any more: they become the physical card, also in a match that is being played.
function tidy(S) {
  const old=c=>c&&c.rondo&&!c.physical&&S.train?.rondo==null, turn=c=>{ if(old(c)){ c.physical=c.rondo; delete c.rondo } };
  const me=S.live?.setup&&[S.live.setup.home,S.live.setup.away].flatMap(t=>[...(t.players||[]),...(t.list||[]),...(t.bench||[])]).find(p=>p.id===ME);

  if(S.body&&!Player.giftFits(S.body.gift,S.body))S.body.gift=Player.giftFor(S.body); // gifts from before they had to go with the body
  turn(S.cards); if(S.deck)turn(S.deck.c); if(me)turn(me.cards); return S;
}
// for the server of the shared league (server.js)
const shared={team,mySelection,outlook,allDone,played:count,DEBUT,myScore,learnUsual,endTournament,emptyRun,trainAvg,tonight,rawOverall,NIGHT,ME,isDebut,LIFT};
window.Sim={STARTS,seasons:age=>LAST_AGE-age+1,shared,league:{freshSeed,fixture,emptyTable,str,quick,book,nightRng,dayIndex,shootout,label},tidy,MATCHDAYS,RANKS,LABELS,LEGEND,clamp,newCareer,migrate,nextMatch,meets,transfer,standings,overall,value,rank,str,drillsToday,slots,sitOf,score,trainAvg,allDone,selection,squad,kickoff,fullTime,projection,cardsOf};
}
