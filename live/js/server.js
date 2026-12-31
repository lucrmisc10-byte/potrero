// The shared league: one world for everybody who signs up. It runs on the server (supabase/functions/league) and, in the
// tests, in the page. No clock and no network of its own: Server.handle(db, uid, action, args, now) reads documents, changes
// them and writes them back all at once; if somebody else wrote first, it starts again from the new state.
//
//   db.load(ids) -> [{id,v,data}]    db.list(prefix) -> same    db.commit([{id,v,data|null}]) -> false if a version moved on
//   db.orders(match) -> [q in order]    db.addOrder(match, q, uid)    db.feedback(letter, now) -> false after twenty in a day
//
// Documents:  'world'       calendar, table, computer players' numbers, tonight's times
//             'p:<uid>'     a person: {kind:'player'|'coach'|null, name, lang, S or C (only what is personal), past, draft, report}
//             'm:<n>:<i>'   match i of night n, kept for that night: {h,a,setup,info,result}
//
// Every night: 'open' (people train) until W.next, then 'live' for ten minutes, then the results are booked and it is open again.
{
const {clamp,hash,rng,avg}=U, X=Sim.shared, L=Sim.league, K=Coach.shared, DAYS=Sim.MATCHDAYS;
const RATE=3, WALK=20e3, LASTS=Match.LENGTH/RATE*1000+12e3, DAY=864e5;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k), copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
const fail=code=>{ const e=new Error(code); e.code=code; throw e };
const clean=(s,n,d)=>String(s??'').replace(/[\u0000-\u001f<>&"'`\\]/g,'').trim().slice(0,n)||d;

// ---------- the world ----------
const SHARED=['world','year','half','day','phase','stage','fixture','table','bracket','seed','friendly','drift','mates','usual','opens'];
const COMMON=[...SHARED.filter(k=>k!=='mates'&&k!=='usual'&&k!=='opens'),'opens','gone','away'];
const pick=(o,ks)=>Object.fromEntries(ks.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
const drop=(o,ks)=>Object.fromEntries(Object.entries(o).filter(([k])=>!ks.includes(k)));
// 21:00 in Buenos Aires is 00:00 UTC, all year round
const nextNight=now=>(Math.floor(now/DAY)+1)*DAY;
function newWorld(now,{world,every}={}) {
  const W={v:1,world:world??L.freshSeed(),year:2027,half:0,day:0,phase:'league',stage:0,fixture:null,table:L.emptyTable(),bracket:null,seed:null,friendly:null,drift:{},mates:{},usual:copy(X.NIGHT),opens:[],gone:{},away:{},coaches:{},reached:{},champions:[],night:1,state:'open',every:every||null,next:every?now+every:nextNight(now),ko:0};
  W.fixture=L.fixture(rng(hash(W.world,W.year,'fixture'))); return W;
}
const pairs=W=>{ if(W.phase==='league')return W.fixture[W.half*DAYS+W.day].map(([h,a])=>[h,a]);
  const l=[]; for(let i=0;i<W.bracket.length;i+=2){ const [a,b]=[W.bracket[i],W.bracket[i+1]]; l.push(W.seed[a]<W.seed[b]?[a,b]:[b,a]) } return [...l,...W.friendly.map(([h,a])=>[h,a])] };
// Clubs that are out of the playoffs play a friendly, so that everybody has a match every night.
function friendlies(W) { const out=CLUBS.map(c=>c.id).filter(c=>!W.bracket.includes(c)), r=rng(hash(W.world,W.year,W.half,W.stage,'friendly')); for(let i=out.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[out[i],out[j]]=[out[j],out[i]]} W.friendly=[]; for(let i=0;i+1<out.length;i+=2)W.friendly.push([out[i],out[i+1]]) }

// ---------- people ----------
// What the career code expects: the shared world with one person's things on top.
function career(W,P) { const S={...pick(W,SHARED),...P.S,shared:true,v:2}; if(P.S.retired)S.phase='retired'; else if(P.S.window)S.phase='window'; return S }
const keepS=(P,S)=>{ P.S=drop(S,[...SHARED,'shared','v','live','retired','window','deck']); if(S.phase==='retired')P.S.retired=true; if(S.phase==='window')P.S.window=true };
function bossOf(W,P,all) { const C={...pick(W,COMMON),drift:{...W.drift},...P.C,shared:true,v:1,others:othersFor(W,all,P.uid),real:reals(W,all)}; C.phase=P.C.step||W.phase; return C }
const keepC=(P,C)=>{ const step=C.phase==='jobs'||C.phase==='window'?C.phase:null; P.C=drop(C,[...COMMON,'phase','shared','v','others','real','live','step','reached']); if(step)P.C.step=step };
const playing=P=>P.kind==='player'&&P.S&&!P.S.retired;
const trainedToday=X.allDone;
// until somebody has trained, his mark counts the training he usually does
function mark(S,final) {
  const a=final?X.trainAvg(S):X.outlook(S).avg;
  return {avg:a,total:X.myScore(S,a).total+(X.isDebut(S)&&(!final||X.played(S)>=X.DEBUT)?30:0)};
}
function friend(W,P,final) { const S=career(W,P), m=mark(S,final); return {id:P.uid,name:S.name,num:S.num,club:S.club,role:S.role,side:S.side,body:S.body,age:S.age,attrs:S.attrs,cards:final?Sim.cardsOf(S):undefined,sharp:Player.sharp(m.avg),total:m.total,today:m.avg==null?null:Math.round(m.avg),trained:trainedToday(S)} }
// the same person as a coach sees him
function man(W,P,final) { const f=friend(W,P,final), S=P.S, b=f.body, wide=f.role==='FB'||f.role==='WG', o=Player.overall(f.attrs,f.role);
  return {id:'f-'+f.id,name:f.name,num:+f.num||0,role:f.role,side:wide?(f.side==='L'||f.side==='R'?f.side:b.foot):'C',foot:b.foot,weak:b.weak,h:b.h,w:b.w,age:f.age,attrs:f.attrs,ovr:o,pot:o,club:f.club,friend:true,real:true,cards:f.cards,today:final||f.trained?f.today:null,form:(S.form||[]).slice(0,6).map(x=>({t:x.t})),cost:0,until:9999,since:0,last:[],
    stats:{apps:S.run.apps,goals:S.run.goals,assists:S.run.assists,sum:S.run.rating}} }
const reals=(W,all,final)=>all.filter(playing).map(P=>man(W,P,final));
const coaching=all=>all.filter(P=>P.kind==='coach'&&P.C?.club&&P.C.squad?.length);
const othersFor=(W,all,uid)=>Object.fromEntries(coaching(all).filter(P=>P.uid!==uid&&W.coaches[P.C.club]===P.uid).map(P=>[P.C.club,P.C.squad.filter(p=>p.until>=Squads.tour(W)).map(({stats,last,...p})=>p)]));

const inLang=(P,f)=>{ const was=Lang.code; try{ Lang.set(P.lang||'es'); return f() }finally{ Lang.set(was) } };

// ---------- joining ----------
const body=(uid,n)=>Player.draw(rng(hash(uid,'body',n||0)));
function sign(W,all,P,{name,num,fav,role,age}) {
  if(P.kind&&!(P.kind==='player'&&!P.S))fail('already'); if(!own(ROLES,role))fail('bad'); if(P.left===W.night)fail('wait'); fav=own(CLUB,fav)?fav:'RAC';
  const S=Sim.newCareer({name:clean(name,12,'Pibe'),num:clean(num,2,'9').replace(/\D/g,'')||'9',fav,draft:body(P.uid,P.draft?.n),role,age:P.early?17:age,world:W.world});
  // a small club without a person in charge, and with as few people as possible in the same place
  const crowd=c=>all.filter(q=>q!==P&&playing(q)&&q.S.club===c&&q.S.role===role).length, r=rng(hash(W.world,P.uid,W.night,'club'));
  S.club=CLUBS.filter(c=>c.str<=68&&c.id!==fav&&!W.coaches[c.id]).map(c=>({id:c.id,k:crowd(c.id)*10+r()})).sort((a,b)=>a.k-b.k)[0].id;
  W.opens=[...W.opens.filter(o=>o.t>Squads.tour(W)-6&&o.uid!==P.uid),{uid:P.uid,club:S.club,role,side:S.side,ovr:Math.round((X.rawOverall(S)-.5)*10)/10,t:Squads.tour(W)}];
  delete S.open; delete P.left; S.phase='league'; P.kind='player'; P.name=S.name; P.report=null; P.since=W.night; keepS(P,S);
}
function hire(W,all,P,{name,fav}) {
  let played=null; if(P.kind==='player'&&P.S){ const S=career(W,P), c=S.career; played={age:S.age,year:W.year,num:S.num,club:S.club,apps:c.apps,goals:c.goals,titles:c.titles.length}; walkOut(W,P) }
  else if(P.kind==='coach')fail('already');
  P.kind='coach'; P.name=clean(name,14,'DT'); P.report=null; P.since=W.night;
  P.C=drop(Coach.create({name:P.name,fav:own(CLUB,fav)?fav:'RAC',world:W.world,year:W.year,played}),COMMON); P.C.step='jobs'; const C=bossOf(W,P,all); C.offers=Coach.jobs(C); keepC(P,C);
}
// Leaving a career halfway keeps the same body, and the next one starts at 17 and not before tomorrow: otherwise quitting would be a way to
// wipe a bad day or to be 26 and brand new every night. After a real retirement you choose again. Careers from before the ages may change once.
function walkOut(W,P) { const done=!!P.S.retired; P.early=!done&&!!P.S.from; if(P.early)P.left=W.night; retire(P,done) }
function retire(P,fresh) { const c=P.S.career; P.past={legend:(P.past?.legend||0)+c.legend,careers:(P.past?.careers||0)+1}; if(fresh)P.draft={n:(P.draft?.n||0)+1,day:P.draft?.day}; P.S=null; P.kind=null; P.report=null }
function leaveClub(W,P) { for(const c in W.coaches)if(W.coaches[c]===P.uid)delete W.coaches[c] }

// ---------- the coach's desk ----------
const OPS={take:(C,a)=>Coach.take(C,a[0]),sell:(C,a)=>Coach.sell(C,a[0]),renew:(C,a)=>Coach.renew(C,a[0],+a[1]),release:(C,a)=>Coach.release(C,a[0]),renewAll:C=>{Coach.renewAll(C);return true},fill:C=>{Coach.fill(C);return true},buy:(C,a)=>Coach.buy(C,a[0],+a[1]),start:C=>Coach.start(C),
  set:(C,[q])=>{ if(!q||!C.club)return false; if(own(Match.SHAPES,q.shape))C.shape=q.shape; if(own(Match.STYLES,q.style))C.style=q.style; if(Array.isArray(q.xi))C.xi=q.xi.slice(0,11).map(x=>String(x).slice(0,60)); return true }};
function desk(W,all,P,ops) {
  const C=bossOf(W,P,all); for(const o of ops.slice(0,40)){ if(!own(OPS,o.op))fail('bad'); const from=C.club;
    if(o.op==='take'&&W.coaches[o.args?.[0]]&&W.coaches[o.args[0]]!==P.uid)fail('taken');
    if(!OPS[o.op](C,o.args||[]))fail(o.op==='buy'?'gone':'no'); if(C.club!==from||o.op==='take'){ leaveClub(W,P); W.coaches[C.club]=P.uid } }
  W.gone=C.gone; W.away=C.away; keepC(P,C);
}
// a coach who did nothing before the deadline: his assistant does the minimum
function hurry(W,all,P) {
  if(!P.C.step)return; const C=bossOf(W,P,all);
  if(C.phase==='jobs'){ const free=id=>!W.coaches[id]||W.coaches[id]===P.uid, to=C.club&&!C.sacked?C.club:C.offers.find(free); if(!to||!Coach.take(C,to))return keepC(P,C); leaveClub(W,P); W.coaches[to]=P.uid }
  Coach.renewAll(C); for(const p of [...Coach.ending(C)])Coach.release(C,p.id); Coach.fill(C);
  for(let i=0;i<18&&Coach.missing(C)==='over';i++){ const p=K.contracted(C).filter(p=>p.since<Squads.tour(C)).sort((a,b)=>b.cost-a.cost)[0]; if(!p||!Coach.sell(C,p.id))break; Coach.fill(C) }
  if(!Coach.start(C)){ C.phase='league'; C.goal=Coach.target(C); C.xi=Coach.best(C); C.run=K.run0(); for(const p of C.squad){p.stats=K.zero();p.last=[]} }
  W.gone=C.gone; W.away=C.away; keepC(P,C);
}

// ---------- nine o'clock ----------
function transfer(P,club) { const S=P.S; S.club=club; S.age++; S.run=X.emptyRun(); S.train={}; S.cards={}; delete S.again; S.rival=null; S.offers=null; S.sold=false; delete S.window }
const lined=(P,all,W)=>all.filter(q=>q!==P&&playing(q)).map(q=>friend(W,q,true));
function kickoff(W,all,now) {
  for(const P of all){ if(playing(P)&&P.S.window)transfer(P,P.S.sold?P.S.offers[0].id:P.S.club); if(P.kind==='coach'&&P.C)hurry(W,all,P) }
  const here=all.filter(playing), friends=here.map(P=>friend(W,P,true)), men=reals(W,all,true), out=[], N={...pick(W,SHARED),club:null,shared:true}, boss=c=>coaching(all).find(P=>P.uid===W.coaches[c]);
  pairs(W).forEach(([h,a],i)=>{
    const clubs=[h,a], who=here.filter(P=>clubs.includes(P.S.club)), bosses=clubs.map(boss), doc={h,a,friendly:W.phase==='playoff'&&!W.bracket.includes(h),info:{},result:null,setup:null}; out.push(doc);
    if(!who.length&&!bosses.some(Boolean))return;                                   // only computers: a quick score is enough
    const seed=L.freshSeed(), r=rng(seed), subs=[], react=[], desks=bosses.some(Boolean), sides=clubs.map((club,t)=>{
      if(desks)return bench(W,all,club,bosses[t],men,r,t,subs,react,doc);
      const x=X.team(N,club,friends), used=new Set(), gone=new Set(), swap=(off,on,at)=>{ used.add(on);gone.add(off);subs.push({at,team:t,off:off.id,on:on.id}) };
      const lift=clamp((Math.max(0,...friends.filter(f=>f.club===club).map(f=>f.today||0))-40)/50,0,1)*X.LIFT, inXI=new Set(x.picks.map(y=>y.p.id));
      for(const P of who.filter(P=>P.S.club===club)){
        const id='f-'+P.uid, S=career(W,P), sel=inLang(P,()=>X.mySelection(S,lined(P,all,W),X.trainAvg(S)).sel), start=inXI.has(id); doc.info[P.uid]={start,status:sel.status,why:sel.why,t}; P.S.rival=sel.rival&&{id:sel.rival.id,name:sel.rival.name}; if(start)continue;
        const me=x.bench.find(b=>b.id===id); if(!me)continue; used.add(me); if(sel.unused)continue;
        const off=x.picks.map(y=>y.p).filter(p=>p.role===P.S.role&&!gone.has(p)).sort((p,q)=>p.score-q.score)[0]; if(!off)continue; swap(off,me,sel.start?60:sel.at??60); const spec=x.side.bench.find(b=>b.id===id); spec.side=x.picks.find(y=>y.p===off).side }
      let left=r.int(2,4); for(const on of x.bench){ if(!left)break; if(on.role==='GK'||used.has(on)||on.friend)continue; const off=x.picks.map(y=>y.p).filter(p=>p.role===on.role&&!p.friend&&!gone.has(p)).sort((p,q)=>p.score-q.score)[0]; if(!off)continue; swap(off,on,r.int(56,84)); left-- }
      if(lift)for(const k of ['players','bench'])x.side[k]=x.side[k].map(p=>p.real?p:{...p,attrs:Object.fromEntries(Object.entries(p.attrs).map(([q,v])=>[q,clamp(v+lift,1,97)]))});
      return x.side });
    subs.sort((p,q)=>p.at-q.at); doc.setup={seed,home:sides[0],away:sides[1],subs,...(desks?{react,scale:K.SCALE}:{})};
  });
  W.state='live'; W.ko=(now-W.next<6e4?Math.max(now,W.next):now)+WALK; return out;
}
// one side of a match with a person on the bench: his own team, or the computer's against him
function bench(W,all,club,P,men,r,t,subs,react,doc) {
  const C=P?{...bossOf(W,P,all),real:men}:{...pick(W,COMMON),shared:true,club,real:men,others:othersFor(W,all,null)}; let xi, rest, shape, style;
  if(P){ xi=Coach.eleven(C); rest=Coach.alive(C).filter(p=>!xi.includes(p)); shape=C.shape; style=C.style; P.C.xi=xi.map(p=>p.id); doc.info[P.uid]={t} }
  else { const R=K.rival(C,club); xi=R.xi; rest=R.men.filter(p=>!R.xi.includes(p)); shape=R.shape; style=R.style; react.push({at:46,team:t},{at:r.int(60,70),team:t}); doc.usual={...doc.usual,[t]:R.usual} }
  const side=K.side(C,club,xi,rest,shape,style,p=>Coach.trained(C,p.id)), gone=new Set(), swap=(on,at,any)=>{ const off=side.players.map((p,k)=>({p,v:Coach.at(xi[k],Match.SHAPES[shape][k])})).filter(x=>(x.p.at===on.role||any&&x.p.at!=='GK')&&!gone.has(x.p.id)).sort((p,q)=>(p.p.real?1:0)-(q.p.real?1:0)||p.v-q.v)[0]; if(!off)return false; gone.add(off.p.id); subs.push({at,team:t,off:off.p.id,on:on.id}); return true };
  let left=5; for(const on of side.bench)if(on.real&&left&&swap(on,r.int(58,66),on.role!=='GK'))left--;
  left=Math.min(left,r.int(2,3)); for(const on of side.bench){ if(!left)break; if(on.role==='GK'||on.real)continue; if(swap(on,r.int(62,82)))left-- }
  for(const Q of all.filter(playing))if(Q.S.club===club){ const id='f-'+Q.uid, start=side.players.some(p=>p.id===id); doc.info[Q.uid]={t,start,status:start?'starter':'bench',why:P?inLang(Q,()=>start?T(`${P.name} puts you in the eleven.`,`${P.name} te pone de titular.`):T(`${P.name} leaves you on the bench.`,`${P.name} te deja en el banco.`)):''} }
  return side;
}

// ---------- the final whistle ----------
// exactly what every phone does: an instruction takes effect at the first step that is not before it
// The server may only think for a moment at a time, so a match can stop halfway: {half} is all of it as plain data, and
// giving it back goes on from there, to the same result as in one go.
function run(setup,log,half,until=1/0) {
  const h=half&&thaw(half), m=h?h.m:Match.create(setup), q=[...log].sort((a,b)=>a.t-b.t); let i=h?h.i:0;
  while(!Match.done(m)){ if(m.t>=until)return {half:freeze({m,i})}; while(i<q.length&&q[i].t<=m.t+1e-6)Match.apply(m,q[i++]); Match.step(m) } return {result:Match.result(m)} }
// everything in a match points at everything else: number the things, and write the pointers as numbers. JSON has no
// undefined, infinities, minus zero, maps, sets or dice, so those get a letter.
function freeze(root) {
  const ids=new Map(), out=[], ref=x=>{ if(ids.has(x))return ids.get(x); const n=out.length; ids.set(x,n); out.push(0);
    out[n]=typeof x==='function'?['r',x.keep()]:Array.isArray(x)?['a',x.length,...Object.entries(x).flatMap(([k,v])=>[k,val(v)])]:x instanceof Map?['m',...[...x].flat().map(val)]:x instanceof Set?['s',...[...x].map(val)]:Object.fromEntries(Object.entries(x).map(([k,v])=>[k,val(v)])); return n },
  val=x=>typeof x==='number'?Number.isFinite(x)&&!Object.is(x,-0)?x:[Object.is(x,-0)?'-0':String(x)]:x===undefined?['u']:x===null||typeof x!=='object'&&typeof x!=='function'?x:[ref(x)];
  ref(root); return out;
}
function thaw(list) {
  const made=list.map(x=>!Array.isArray(x)?{}:x[0]==='r'?rng(x[1]):x[0]==='a'?[]:x[0]==='m'?new Map():new Set()), val=x=>!Array.isArray(x)?x:x[0]==='u'?undefined:typeof x[0]==='string'?Number(x[0]):made[x[0]];
  list.forEach((x,n)=>{ const o=made[n]; if(!Array.isArray(x)){ for(const k in x)o[k]=val(x[k]) } else if(x[0]==='a'){ o.length=x[1]; for(let i=2;i<x.length;i+=2)o[x[i]]=val(x[i+1]) } else if(x[0]==='s')for(let i=1;i<x.length;i++)o.add(val(x[i])); else if(x[0]==='m')for(let i=1;i<x.length;i+=2)o.set(val(x[i]),val(x[i+1])) }); return made[0];
}
const asMe=(x,uid)=>JSON.parse(JSON.stringify(x).split(`"f-${uid}"`).join('"me"'));
function settle(W,all,docs,now) {
  const r=L.nightRng(W,'night'), scores=docs.map(d=>{ if(d.result)return d.result.score; return L.quick(W,d.h,d.a,r) }), ko=W.phase==='playoff';
  docs.forEach((d,i)=>{ d.score=scores[i]; if(ko&&!d.friendly&&d.score[0]===d.score[1]){ d.pens=L.shootout(rng(hash(W.world,W.night,i,'pens')),clamp((L.str(W,d.h)-L.str(W,d.a))/400,-.04,.04)); if(d.result)d.result.pens=d.pens } });
  for(const P of all) {
    const d=P.S?docs.find(d=>d.setup&&d.info[P.uid]&&playing(P)):P.C?docs.find(d=>d.setup&&d.info[P.uid]):null; if(!d)continue; const at=d.info[P.uid];
    if(P.kind==='player') { const S=career(W,P); S.live={setup:asMe(d.setup,P.uid),start:at.start,status:at.status,why:at.why}; const rep=inLang(P,()=>Sim.fullTime(S,asMe(d.result,P.uid))); keepS(P,S); P.report={kind:'player',night:W.night,rep} }
    else { const C=bossOf(W,P,all); C.real=reals(W,all,true); C.live={setup:d.setup,log:[],label:L.label(C),usual:d.usual?.[1-at.t]||d.setup[at.t?'home':'away'].style}; const rep=Coach.fullTime(C,copy(d.result)); keepC(P,C); P.report={kind:'coach',night:W.night,rep} }
  }
  for(const d of docs)if(d.result)for(const p of [d.setup.home,d.setup.away].flatMap(t=>[...t.players,...t.bench])){ const s=d.result.players[p.id]; if(p.real||!s||!(s.min>0))continue; const m=W.mates[p.id]=W.mates[p.id]||{apps:0,goals:0,assists:0,sum:0}; m.apps++; m.goals+=s.goals||0; m.assists+=s.assists||0; m.sum=Math.round((m.sum+s.rating)*10)/10; if(s.min>=75)X.learnUsual(W,p.role,s.rating) }
  const top=d=>d.pens?(d.pens[0]>d.pens[1]?d.h:d.a):d.score[0]>d.score[1]?d.h:d.a, was=!ko&&W.day?Paper.order(W.table):null, prev=W.last?.paper||null;
  W.last={night:W.night,label:L.label({...W,friendly:null}),scores:docs.map(d=>[d.h,d.a,...d.score,d.pens||0,d.friendly?1:0])};
  if(!ko)for(const d of docs)L.book(W.table,d.h,d.a,...d.score);
  W.last.paper=press(W,all,docs,W.night,was,prev);
  if(!ko) { W.day++;
    if(W.day>=DAYS){ const t=Sim.standings(W).slice(0,16).map(q=>q.id); W.seed=Object.fromEntries(t.map((id,i)=>[id,i+1])); W.bracket=[1,16,8,9,4,13,5,12,2,15,7,10,3,14,6,11].map(n=>t[n-1]); W.phase='playoff'; W.stage=0; W.reached={}; friendlies(W) } }
  else { W.stage++; const n=W.bracket.length/2; for(const c of W.bracket)W.reached[c]=W.stage; W.bracket=docs.slice(0,n).map(top); if(W.bracket.length===1)rollover(W,all); else friendlies(W) }
  W.last.paper.next=Paper.next(W);
  for(const P of all)if(P.report?.night===W.night) { const rep=P.report.rep;
    if(P.kind==='player'){ const S=career(W,P), nx=Sim.nextMatch(S); rep.phase=S.phase; rep.title=S.phase!=='league'&&S.phase!=='playoff'&&!!S.summary?.mine; rep.next=nx?{home:nx[0],away:nx[1],label:L.label(S)}:null }
    else { rep.phase=P.C.step||W.phase; if(W.phase==='league'&&W.day)rep.pos=Sim.standings(W).findIndex(q=>q.id===P.C.club)+1 } }
  W.night++; W.state='open'; W.next=W.every?now+W.every:nextNight(now);
}
// what the newspaper needs to know about the night; the words are put together on each phone
function press(W,all,docs,night,was,prev=null) { return Paper.facts({S:W,night,label:W.last.label,games:docs,was,prev,first:all.filter(P=>playing(P)&&P.S.career.apps===1).map(P=>P.uid),
  bosses:coaching(all).filter(P=>docs.some(d=>d.setup&&d.info[P.uid])).map(P=>({id:P.uid,n:P.name,c:P.C.club}))}) }
// The tournament is over. The next one starts tomorrow: until then people choose their club, and coaches run the market.
function rollover(W,all) {
  const champ=W.bracket[0], drift={}; W.champions=[[W.half,W.year,champ],...W.champions].slice(0,60);
  for(const P of all) {
    if(playing(P)&&!P.S.window){ const S=career(W,P); X.endTournament(S,rng(hash(W.world,W.year,W.half,P.uid,'end'))); keepS(P,S) }
    else if(P.kind==='coach'&&P.C?.club&&!P.C.step){ const C=bossOf(W,P,all); C.bracket=[champ]; C.gone=copy(W.gone); C.away=copy(W.away); C.reached=W.reached[C.club]||0; K.over(C,rng(hash(W.world,W.year,W.half,P.uid,'end'))); drift[C.club]=C.drift[C.club]; keepC(P,C); if(P.C.sacked)leaveClub(W,P) }
  }
  if(W.half===0)W.half=1; else { W.half=0; W.year++; W.fixture=L.fixture(rng(hash(W.world,W.year,'fixture'))) }
  const q=rng(hash(W.world,W.year,W.half,'drift')); for(const c of CLUBS){ const luck=(q()-.5)*4; W.drift[c.id]=drift[c.id]??Math.round(clamp((W.drift[c.id]||0)+luck,-7,7)*100)/100 }
  const t=Squads.tour(W); for(const k in W.gone)if(W.gone[k]<t-6)delete W.gone[k]; for(const k in W.away){ W.away[k]=W.away[k].filter(p=>p.gone>=t); if(!W.away[k].length)delete W.away[k] }
  Object.assign(W,{phase:'league',day:0,stage:0,table:L.emptyTable(),bracket:null,seed:null,friendly:null,mates:{},reached:{}});
  // clubs that a coach has just lost are free again, so the offers are drawn once everybody's fate is known
  for(const P of all)if(P.kind==='coach'&&P.C.step==='jobs'){ const C=bossOf(W,P,all), keep=C.offers.length; C.offers=Coach.jobs(C).slice(-Math.max(1,keep)); keepC(P,C) }
}

// ---------- what each person may see ----------
function view(W,all,P,docs,log,now) {
  const people=all.filter(q=>q.kind&&(q.S||q.C)).map(q=>{ const past=q.past?.legend||0; if(q.kind==='coach'){ const C=q.C, p=C.played; return {id:q.uid,kind:'coach',name:q.name,club:C.club,age:Coach.age(C),rating:C.rating,games:C.career.games,wins:C.career.wins,ctitles:C.career.titles.length,legend:past,titles:p?.titles||0,num:p?.num||'',form:[],fgoals:0,goals:p?.goals||0} }
    const S=q.S, f=S.form||[]; return {...(S.retired?{id:q.uid,name:S.name,num:S.num,club:S.club,age:S.age,role:S.role}:friend(W,q)),attrs:S.retired?undefined:Object.fromEntries(Object.entries(S.attrs).map(([k,v])=>[k,Math.round(v*10)/10])),kind:'player',apps:S.career.apps,goals:S.career.goals,titles:S.career.titles.length,legend:past+S.career.legend,careers:(q.past?.careers||0)+1,form:f.filter(x=>x.r!=null).map(x=>x.r),fgoals:f.reduce((s,x)=>s+x.g,0)} });
  const i=docs.findIndex(d=>d.setup&&d.info[P.uid]), d=docs[i], coach=P.kind==='coach'&&P.C;
  return {now,W,me:{...P,uid:P.uid},people,others:coach?othersFor(W,all,P.uid):undefined,real:coach?reals(W,all).map(({cards,...p})=>p):undefined,
    match:W.state==='live'&&d?{id:`m:${W.night}:${i}`,setup:d.setup,ko:W.ko,log,t:d.info[P.uid].t,start:d.info[P.uid].start}:null};
}

// ---------- requests ----------
async function once(db,uid,action,a,now) {
  const docs=new Map(), dirty=new Set(), put=(id,data)=>{ const d=docs.get(id); docs.set(id,{id,v:d?.v||0,data}); dirty.add(id) };
  const load=l=>{ for(const d of l)docs.set(d.id,d); return l };
  load(await db.load(['world'])); let W=docs.get('world')?.data; if(!W){ W=newWorld(now,db.options); put('world',W) }
  const all=load(await db.list('p:')).map(d=>Object.assign(d.data,{uid:d.id.slice(2)})); let P=uid&&all.find(p=>p.uid===uid);
  if(uid&&!P){ P={uid,kind:null,name:'',lang:'es',S:null,C:null,past:{legend:0,careers:0},draft:{n:0,day:''},report:null}; all.push(P) }
  if(a?.lang==='es'||a?.lang==='en')if(P&&P.lang!==a.lang){ P.lang=a.lang; put('p:'+uid,P) }
  const tonight=async()=>{ const l=load(await db.list(`m:${W.night}:`)); return l.sort((x,y)=>x.id.split(':')[2]-y.id.split(':')[2]).map(d=>d.data) };
  const mine=()=>put('p:'+uid,P), world=()=>put('world',W), everyone=()=>{ for(const p of all)put('p:'+p.uid,p) }, shut=()=>{ if(W.state!=='open'||now>=W.next)fail('closed') };
  const S=P?.S; let extra=null;
  if(action==='tick') {
    if(W.state==='open'&&now>=W.next){ for(const d of load(await db.list(`m:${W.night-1}:`)))docs.set(d.id,{...d,data:null}),dirty.add(d.id); kickoff(W,all,now).forEach((d,i)=>put(`m:${W.night}:${i}`,d)); everyone(); world() }
    else if(W.state==='live'&&now>=W.ko+LASTS){ const l=await tonight(), i=l.findIndex(d=>d.setup&&!d.result);
      // one match per request: the server gives each request only a moment to think
      if(i>=0){ const d=l[i], r=run(d.setup,await db.orders(`m:${W.night}:${i}`),d.half,d.half?1/0:Match.LENGTH/2); if(r.half)d.half=r.half; else { d.result=r.result; delete d.half } put(`m:${W.night}:${i}`,l[i]); extra={again:true} }
      else { settle(W,all,l,now); everyone(); world(); docs.forEach((d,id)=>{ if(id.startsWith('m:'))dirty.add(id) }) } }
    // a first matchday from before the newspaper kept the form and the scorers: its matches are still there until tonight
    else if(W.last&&!W.last.paper?.form&&W.phase==='league'&&W.last.label.phase==='league'&&W.last.night===W.night-1){ const l=load(await db.list(`m:${W.night-1}:`)).sort((x,y)=>x.id.split(':')[2]-y.id.split(':')[2]).map(d=>d.data);
      if(l.length===W.last.scores.length&&W.day===1){ W.last.paper=press(W,all,l,W.night-1,null); W.last.paper.next=Paper.next(W); world() } }
  }
  else if(action==='sign'){ sign(W,all,P,a); mine(); world() }
  else if(action==='hire'){ shut(); hire(W,all,P,a); mine() }
  else if(action==='reroll'){ const today=new Date(now-108e5).toISOString().slice(0,10); if(P.S||P.kind==='coach'||P.draft?.day===today)fail('no'); P.draft={n:(P.draft?.n||0)+1,day:today}; mine() }
  else if(action==='train'){ shut(); if(!playing(P)||S.window)fail('no'); const d=a.d, phys=d==='physical'; if(!phys&&!own(ROLES[S.role].day,String(d)))fail('no');
    const l=Array.isArray(a.reps)?a.reps:[], reps=l.slice(0,5).map(x=>x==null?null:Math.round(clamp(+x||0,0,100))); if(!reps.length)fail('bad');
    // the physical is one number: the average of one, two or three runs. Each message brings every run of the day, so the earlier ones cannot change
    if(phys){ const t=reps.slice(0,3).map(x=>x||0), had=!S.cards?.physical?[]:S.tries?.length?S.tries:S.cards.physical.map(x=>x||0); if(t.length<=had.length||had.some((x,i)=>x!==t[i]))fail('no');
      S.tries=t; S.cards={...S.cards,physical:[Math.round(avg(t))]}; mine() }
    // a page that is still open from before one attempt was all you get: it sends the three of a skill at once
    else if(a.k==null){ if(S.cards?.[d])fail('no'); S.cards={...S.cards,[d]:reps}; S.train={...S.train,[d]:Math.round(avg(reps.map(x=>x||0)))}; mine() }
    // one attempt. A phone that did not hear the answer sends the same thing twice: that is no second chance and no mistake
    else { const k=+a.k, x=reps[0]||0, was=S.again, same=S.cards?.[d]?.[k]===x&&(a.again?was&&was.d===d&&was.k===k:true); if(!same){ if(!Sim.score(S,d,k,x,!!a.again))fail('no'); mine() } } }
  else if(action==='club'){ shut(); if(!playing(P)||!S.window||!(S.offers.some(o=>o.id===a.club)||a.club===S.club&&!S.sold))fail('no'); transfer(P,a.club); mine() }
  else if(action==='quit'){ shut(); if(P.kind==='player'&&P.S)walkOut(W,P); else if(P.kind==='coach'){ leaveClub(W,P); world(); P.past={...P.past,careers:(P.past?.careers||0)+1}; P.C=null; P.kind=null; P.report=null } mine() }
  else if(action==='desk'){ shut(); if(P?.kind!=='coach')fail('no'); desk(W,all,P,Array.isArray(a.ops)?a.ops:[]); mine(); world() }
  else if(action==='feedback') { if(!P)fail('out'); // the letterbox: anybody in the league may write, up to twenty a day
    const text=String(a.text??'').replace(/[\u0000-\u0009\u000b-\u001f]/g,' ').trim().slice(0,1500); if(text.length<3)fail('empty');
    if(!await db.feedback({who:uid,name:P.name||'',kind:['idea','bug'].includes(a.kind)?a.kind:'other',text,info:{night:W.night,state:W.state,as:P.kind,role:P.S?.role||null,lang:P.lang,screen:String(a.screen??'').slice(0,20),phone:String(a.phone??'').slice(0,160)}},now))fail('many'); return {ok:true};
  }
  else if(action==='seen'){ if(P.report){ P.report=null; mine() } }
  else if(action==='order') {
    if(W.state!=='live'||now>=W.ko+Match.LENGTH/RATE*1000)fail('closed'); const l=await tonight(), i=l.findIndex(d=>d.setup&&d.info[uid]); if(i<0)fail('no');
    const id=`m:${W.night}:${i}`, t=Math.round(Math.max(0,(now-W.ko)/1000*RATE)*10)/10, team=l[i].info[uid].t, q0=a.q||{}, str=x=>String(x??'').slice(0,60); let q;
    if(P.kind==='player'){ if(!Match.ORDERS.some(o=>o.id===q0.order&&!o.old))fail('bad'); q={t,id:'f-'+uid,order:q0.order} }
    else if(own(Match.STYLES,q0.style||''))q={t,team,style:q0.style}; else if(own(Match.SHAPES,q0.shape||'')&&Array.isArray(q0.ids)&&q0.ids.length===11)q={t,team,shape:q0.shape,ids:q0.ids.map(str)};
    else if(q0.on&&q0.off){ const side=team?l[i].setup.away:l[i].setup.home, has=x=>[...side.players,...side.bench].some(p=>p.id===x); q={t,off:str(q0.off),on:str(q0.on),boss:team}; if(!has(q.off)||!has(q.on))fail('bad') } else fail('bad');
    if((await db.orders(id)).filter(x=>x.by===uid).length>=80)fail('many'); await db.addOrder(id,q,uid); return {ok:true};
  }
  else if(action!=='state')fail('bad');
  if(dirty.size){ if(uid&&!docs.get('p:'+uid)&&P&&action!=='state')mine(); const w=[...dirty].map(id=>{ const d=docs.get(id); if(d.data&&id.startsWith('p:')){ const {uid:_,...x}=d.data; return {id,v:d.v,data:x} } return {id,v:d.v,data:d.data} }); if(!await db.commit(w))return null }
  if(!uid)return {ok:true,...extra,state:W.state,next:W.next,ko:W.ko};
  const l=W.state==='live'?await tonight():[], i=l.findIndex(d=>d.setup&&d.info[uid]); return copy(view(W,all,P,l,i>=0?await db.orders(`m:${W.night}:${i}`):[],now));
}
async function handle(db,uid,action,args={},now=Date.now()) {
  try{ for(let i=0;i<8;i++){ const r=await once(db,uid,action,args||{},now); if(r)return r; if(action==='tick')return {ok:true,again:true} } return {error:'busy'} }
  catch(e){ if(e.code)return {error:e.code}; throw e }
}
// when somebody has to call tick next
const due=W=>W.state==='live'?W.ko+LASTS:W.next;
window.Server={handle,due,career,bossOf,body,run,newWorld,RATE,LASTS,WALK};
}
