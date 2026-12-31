// The coach's career: the club, its money, eighteen contracts, the eleven and the job itself. No page, no clock.
// It shares the league (calendar, table, other results) with the player's career through Sim.league, and nothing else:
// the two careers never touch each other. C is the save. A season is one tournament.
{
const {clamp,avg,hash}=U, {freshSeed,fixture,emptyTable,str,quick,book,nightRng,dayIndex,shootout,label}=Sim.league, {MATCHDAYS,nextMatch,standings}=Sim, tour=Squads.tour;
const SIZE=18, LAST=37, WINDOW=4, YEARS=5, MEAN=avg(CLUBS.map(c=>c.str)), r1=x=>Math.round(x*10)/10;
const IDEAL={GK:2,CB:4,FB:3,MF:4,WG:3,ST:2}, SHAPES=Match.SHAPES, STYLES=Match.STYLES;
const SCALE={gap:.32,edge:6,past:.5,counter:.015,tire:.006}, CLEAR=24;                      // teams differ more than in the player's matches: here the squad is the game

// ---------- footballers ----------
const wide=r=>r==='FB'||r==='WG', sideOf=p=>p.side!=='C'?p.side:p.foot;
const WRONG=3;
// how good a man is in a place of the formation
const at=(p,slot)=>Player.overall(p.attrs,slot.role)-(wide(slot.role)&&sideOf(p)!==slot.side?WRONG:0);
// how far a young man can go. Nobody knows exactly: the screen only says a lot, some or little.
const pot=p=>p.pot??r1(p.ovr+Math.max(0,27-p.age)*U.rng(hash(p.id,'pot')).range(.2,1.4)), promise=p=>{ const g=pot(p)-p.ovr; return g>=6?2:g>=2.5?1:0 };
const PLACE={GK:.9,CB:.95,FB:.9,MF:1,WG:1.1,ST:1.15};
// What he costs a season if he signs today, in millions.
const price=p=>Math.max(.1,r1(.5*Math.pow(p.ovr/57,9)*PLACE[p.role]*(1+.03*Math.max(0,pot(p)-p.ovr-1))));
// Longer contracts keep the price still: dearer for the young, who will be worth more, cheaper for the old, who will not.
const term=(age,n)=>(n===1?1.1:1)+(n-1)*(age<=21?.08:age<=24?.04:age<30?0:-.05);
const fee=(C,p,base,n)=>Math.max(p.kid?0:least(C),r1(base*term(p.age,n)));

// ---------- training: every day each man trains, and the coach sees only an arrow ----------
const TURN=4;
function trained(C,id,d=dayIndex(C)) { // 0-100, or null if he did not train
  const man=C.real?.find(p=>p.id===id); if(man)return d===dayIndex(C)?man.today:man.form?.[dayIndex(C)-d-1]?.t??null; // a real person: what he really did
  const q=(...a)=>U.rng(hash(C.world,C.year,C.half,id,...a)), k=Math.floor(d/TURN), knot=i=>q('knot',i).norm(0,11), r=q(d,'train'); if(r()<.05)return null;
  return Math.round(clamp(q('self').norm(60,6)+U.lerp(knot(k),knot(k+1),d/TURN-k)+r.norm(0,14),5,100));
}
const arrow=t=>t==null?'none':t>=68?'up':t<=45?'down':'same';
const effect=t=>t==null?.93:1+(t-60)*.0012, GUESS={up:1.023,same:.997,down:.97,none:.93}; // what an arrow is worth on average
const lastFive=(C,id)=>{ const d=dayIndex(C), l=[]; for(let i=d-1;i>=0&&l.length<5;i--)l.push(arrow(trained(C,id,i))); return l };

// ---------- who plays ----------
// The best eleven for a formation: start with each place's best man, then swap pairs while it helps.
function arrange(men,shape,mult=()=>1) {
  const S=SHAPES[shape], v=men.map(p=>{ const m=mult(p); return S.map(s=>at(p,s)*m) }), seat=Array(men.length).fill(-1), taken=[];
  const order=[0,...S.map((_,i)=>i).slice(1).sort((a,b)=>men.filter(p=>p.role===S[a].role).length-men.filter(p=>p.role===S[b].role).length)];
  for (const i of order) { let b=-1; men.forEach((p,k)=>{ if(seat[k]<0&&(b<0||v[k][i]>v[b][i]))b=k }); seat[b]=i; taken[i]=b }
  for (let on=true,n=0;on&&n<30;n++) { on=false;
    for (let a=0;a<men.length;a++) for (let b=a+1;b<men.length;b++) { const i=seat[a], j=seat[b]; if(i<0&&j<0)continue; const now=(i<0?0:v[a][i])+(j<0?0:v[b][j]), then=(j<0?0:v[a][j])+(i<0?0:v[b][i]);
      if (then>now+1e-9) { seat[a]=j; seat[b]=i; if(j>=0)taken[j]=a; if(i>=0)taken[i]=b; on=true } } }
  return S.map((_,i)=>men[taken[i]]);
}
const byArrow=C=>p=>GUESS[arrow(trained(C,p.id))];
const best=(C,shape=C.shape)=>arrange(alive(C),shape,byArrow(C)).map(p=>p.id);
// my eleven as it stands: men who are gone leave their place to the best one left
function eleven(C) {
  const by=new Map(alive(C).map(p=>[p.id,p])), xi=SHAPES[C.shape].map((_,i)=>by.get((C.xi||[])[i])), used=new Set(xi.filter(Boolean)), mult=byArrow(C);
  return xi.map((p,i)=>{ if(p)return p; const free=[...by.values()].filter(q=>!used.has(q)).sort((a,b)=>at(b,SHAPES[C.shape][i])*mult(b)-at(a,SHAPES[C.shape][i])*mult(a))[0]; used.add(free); return free });
}
function swap(C,a,b) { const xi=eleven(C).map(p=>p.id), i=xi.indexOf(a), j=xi.indexOf(b); if(i>=0)xi[i]=b; if(j>=0)xi[j]=a; C.xi=xi }
function setShape(C,id) { if(!SHAPES[id]||id===C.shape)return; const xi=eleven(C); C.shape=id; C.xi=arrange(xi,id,byArrow(C)).map(p=>p.id) }
const suits=(C,style,xi=eleven(C))=>Match.suits(xi.map((p,i)=>({role:p.role,at:SHAPES[C.shape][i].role,attrs:p.attrs})),style);

// ---------- the other clubs ----------
// Their men as they are now: the ones I took are replaced by somebody a little worse, the ones I sold play there.
function men(C,club) {
  if (C.others?.[club]) return [...C.others[club],...(C.real||[]).filter(p=>p.club===club)]; // another person coaches there
  const list=Squads.of(C,club).map(p=>C.gone[p.id]?Squads.man({id:p.id+'r',role:p.role,side:p.side,ovr:p.ovr-3,age:23,num:p.num}):p);
  for (const m of C.away[club]||[]) { const w=list.filter(p=>p.role===m.role).sort((a,b)=>a.ovr-b.ovr)[0]; if(w)list[list.indexOf(w)]=m }
  for (const m of (C.real||[]).filter(p=>p.club===club)) { const w=list.filter(p=>p.role===m.role&&!p.real).sort((a,b)=>a.ovr-b.ovr)[0]; if(w)list[list.indexOf(w)]=m }
  return list;
}
// What they usually do, which anyone can know, and what they do tonight.
function habits(C,club) { const r=U.rng(hash(C.world,tour(C),club,'habits')), l=men(C,club), ids=Object.keys(SHAPES);
  const fits=ids.map(id=>({id,v:arrange(l,id).reduce((s,p,i)=>s+at(p,SHAPES[id][i]),0)+r.norm(0,8)})).sort((a,b)=>b.v-a.v)[0].id;
  return {shape:fits,style:r.pick(Object.keys(STYLES))} }
const USUAL=.75;
function rival(C,club) {
  const h=habits(C,club), r=nightRng(C,C.shared?'rival'+club:'rival'), style=r()<USUAL?h.style:r.pick(Object.keys(STYLES).filter(s=>s!==h.style));
  const l=men(C,club), t=new Map(l.map(p=>[p.id,trained(C,p.id)])), xi=arrange(l,h.shape,p=>GUESS[arrow(t.get(p.id))]);
  return {club,...h,style,usual:h.style,xi,men:l,t};
}
function scout(C) { const m=nextMatch(C); if(!m)return null; const club=m[0]===C.club?m[1]:m[0], h=habits(C,club), xi=arrange(men(C,club),h.shape);
  return {club,home:m[0]===C.club,...h,ovr:avg(xi.map((p,i)=>at(p,SHAPES[h.shape][i]))),star:[...xi].sort((a,b)=>b.ovr-a.ovr)[0]} }
const strength=(C,xi=eleven(C))=>avg(xi.map((p,i)=>at(p,SHAPES[C.shape][i])));

// ---------- money ----------
// One number: what eighteen men may cost a season. It follows how strong the club is.
const budget=(C,club=C.club)=>r1(16.5*.5*Math.pow(str(C,club)/57,9)), least=C=>r1(Math.max(.1,budget(C)*.02));
// contracted: the eighteen he pays. alive: everybody he can pick, with the real people of the club, who cost nothing.
const contracted=C=>C.squad.filter(p=>p.until>=tour(C)), alive=C=>C.real?[...contracted(C),...C.real.filter(p=>p.club===C.club)]:contracted(C), ending=C=>C.squad.filter(p=>p.until<tour(C)); // ending: contract over, not renewed yet
const debts=C=>(C.dead||[]).filter(d=>d.until>=tour(C)), spent=C=>r1(contracted(C).reduce((s,p)=>s+p.cost,0)+debts(C).reduce((s,d)=>s+d.cost,0));
const room=C=>r1(budget(C)+(C.extra||0)-spent(C));
// Somebody always wants him. What they pay is mine to spend this season. If he costs more than he is worth, I go on paying the difference.
function bid(C,p) { const r=U.rng(hash(C.world,tour(C),p.id,'bid')), near=CLUBS.filter(c=>c.id!==C.club).map(c=>({id:c.id,d:Math.abs(str(C,c.id)-p.ovr)+r()*5})).sort((a,b)=>a.d-b.d)[0].id; return {club:near,pays:Math.max(.1,r1(price(p)*(.8+.2*r())*(p.age>=32?.7:1)))} }
const open=C=>C.phase==='window';
function sell(C,id) {
  const p=contracted(C).find(q=>q.id===id); if(!open(C)||!p||p.since===tour(C))return null; const b=bid(C,p), d=r1(b.pays-p.cost);
  C.squad=C.squad.filter(q=>q!==p); if(d>0)C.extra=r1((C.extra||0)+d); else if(d<0)C.dead=[...debts(C),{name:p.name,cost:-d,until:p.until}];
  leaves(C,p,b.club); C.news.unshift({k:'out',name:p.name,club:b.club,m:b.pays}); return b;
}
// a man who goes to another club plays for them for a while
function leaves(C,p,club) { const {cost,until,since,stats,last,kid,...m}=p; (C.away[club]=C.away[club]||[]).push({...m,gone:tour(C)+3}) }
const willing=(C,p)=>p.ovr<=str(C,C.club)+6+Math.max(0,C.rating-50)/8;
const market=C=>{ const t=tour(C), l=[];
  for (const c of CLUBS) if (c.id!==C.club&&!C.from.includes(c.id)&&!C.others?.[c.id]) for (const p of men(C,c.id)) { if(p.real)continue; const r=U.rng(hash(C.world,t,p.id,'sale')); if(r()<.35)l.push({p,club:c.id,ask:r1(price(p)*(1+.2*r()))}) }
  ['GK','CB','CB','FB','FB','MF','MF','MF','WG','WG','ST','ST'].forEach((role,i)=>{ const r=U.rng(hash(C.world,t,C.club,i,'free')), p=Squads.man({id:`F-${C.world}-${C.club}-${t}-${i}`,role,ovr:str(C,C.club)-7+r()*8,age:r.int(20,34)}); if(!C.gone[p.id])l.push({p,club:null,ask:price(p)}) });
  return l.map(o=>({...o,willing:willing(C,o.p)})).sort((a,b)=>b.p.ovr-a.p.ovr) };
const full=C=>contracted(C).length>=SIZE, signed=C=>C.squad.filter(p=>p.since===tour(C)&&p.bought).length;
// why a signing is impossible, or ''
function blocked(C,o,n) { return !open(C)?'closed':signed(C)>=WINDOW?'limit':full(C)?'full':!o.willing?'unwilling':fee(C,o.p,o.ask,n)>room(C)+1e-9?'money':'' }
function join(C,p,cost,n,more) { const used=new Set(C.squad.map(q=>q.num)); let num=p.num; if(used.has(num)){ num=19; while(used.has(num))num++ }
  const m={...p,num,attrs:{...p.attrs},pot:pot(p),cost,until:tour(C)+n-1,since:tour(C),stats:zero(),last:[],...more}; C.squad.push(m); return m }
function buy(C,id,n) {
  const o=market(C).find(x=>x.p.id===id); if(!o||!(n>=1&&n<=YEARS)||blocked(C,o,n))return null;
  const m=join(C,o.p,fee(C,o.p,o.ask,n),n,{bought:true}); C.gone[id]=tour(C); if(o.club)C.from.push(o.club); for(const c in C.away)C.away[c]=C.away[c].filter(q=>q.id!==id);
  C.news.unshift({k:'in',name:m.name,club:o.club,m:m.cost,n}); return m;
}
const wants=(C,p,n)=>fee(C,p,price(p),n);
function renew(C,id,n) { // a new contract at today's price, also before the old one ends
  const p=C.squad.find(q=>q.id===id); if(!open(C)||!p||p.since===tour(C)&&!p.free||!(n>=1&&n<=YEARS))return false; const now=p.until>=tour(C), cost=wants(C,p,n);
  if(!now&&full(C)||cost-(now?p.cost:0)>room(C)+1e-9)return false; p.cost=cost; p.until=tour(C)+n-1; return true;
}
function release(C,id) { const p=ending(C).find(q=>q.id===id); if(!p)return false; C.squad=C.squad.filter(q=>q!==p); leaves(C,p,bid(C,p).club); return true }
// Everyone whose contract is over, best first, for two seasons, as long as the money lasts.
function renewAll(C) { let n=0; for(const p of [...ending(C)].sort((a,b)=>b.ovr-a.ovr))if(p.age<=34&&renew(C,p.id,p.age>=32?1:2))n++; return n }
function kid(C,role) { const i=C.kids=(C.kids||0)+1, r=U.rng(hash(C.world,tour(C),C.club,'kid',i)), p=Squads.man({id:`Y-${C.world}-${C.club}-${tour(C)}-${i}`,role,ovr:str(C,C.club)-14+r()*5,age:r.int(17,19)}); p.kid=true; return p }
// Free places go to free agents while there is money and signings left, then to boys from the academy.
function fill(C) {
  let n=0; if(!open(C))return 0; for (let i=0;!full(C)&&i<40;i++) {
    const have=contracted(C), need=Object.keys(IDEAL).sort((a,b)=>have.filter(p=>p.role===a).length/IDEAL[a]-have.filter(p=>p.role===b).length/IDEAL[b])[0], boy=kid(C,need), rest=(SIZE-have.length-1)*price(boy);
    const o=signed(C)<WINDOW&&market(C).find(x=>!x.club&&x.p.role===need&&x.p.ovr>boy.ovr&&fee(C,x.p,x.ask,2)<=room(C)-rest);
    if (o) buy(C,o.p.id,2); else join(C,boy,price(boy),3,{kid:true}); n++ }
  return n;
}
// what stops the season from starting, or ''
const missing=C=>ending(C).length?'ending':contracted(C).length<SIZE?'few':!contracted(C).some(p=>p.role==='GK')?'keeper':room(C)<-1e-9?'over':'';

// ---------- the job ----------
const NAMES=[[0,'Unknown','Desconocido'],[45,'Promising','Prometedor'],[58,'Respected','Respetado'],[70,'Elite','De elite'],[84,'Legend','Leyenda']], fame=x=>[...NAMES].reverse().find(n=>x>=n[0]);
const need=(C,club)=>Math.round(1.5*str(C,club)-50.5-(club===C.fav?8:0));      // the coach rating a club asks for
const target=(C,club=C.club)=>clamp(Math.round(15.5-1*(str(C,club)-MEAN)),1,28); // the place they expect
const zero=()=>({apps:0,goals:0,assists:0,sum:0});
const AGE=35;                                                   // only for someone who never played: a player keeps his own age
// for a few hours the game made every new coach 35; give those players their own age back
function mend(C) { if(C.played&&!C.own&&C.age!=null)C.age-=Math.max(0,AGE-C.played.age); C.own=1 }
const age=C=>C.age??AGE+C.career.seasons;
// played: what he did as a player, or null
function create({name,fav,world,year=2027,played=null}) {
  const C={v:1,name,fav,world:world??freshSeed(),year,age:played?.age??AGE,own:1,played,half:0,day:0,stage:0,phase:'jobs',club:null,drift:{},rating:50,bad:0,squad:[],gone:{},away:{},from:[],dead:[],extra:0,news:[],xi:null,shape:'433',style:'short',
    table:emptyTable(),bracket:null,seed:null,live:null,run:run0(),career:{seasons:0,games:0,wins:0,draws:0,titles:[],log:[]},review:null,sacked:false};
  C.fixture=fixture(U.rng(hash(C.world,C.year,'fixture'))); C.offers=jobs(C); return C;
}
const run0=()=>({w:0,d:0,l:0});
// Clubs that would have me: the biggest ones my rating allows, and one or two safer choices.
function jobs(C) {
  const r=U.rng(hash(C.world,tour(C),'jobs',C.rating)), free=c=>c.id!==C.club&&!C.others?.[c.id], ok=CLUBS.filter(c=>free(c)&&need(C,c.id)<=C.rating).sort((a,b)=>str(C,b.id)-str(C,a.id)), all=ok.length>=3?ok:[...CLUBS].filter(free).sort((a,b)=>str(C,a.id)-str(C,b.id)).slice(0,3);
  const top=all.slice(0,Math.max(3,Math.ceil(all.length*.45))), out=[]; if(ok.some(c=>c.id===C.fav))out.push(C.fav); while(out.length<3){ const c=r.pick(top); if(!out.includes(c.id))out.push(c.id) }
  return out.sort((a,b)=>str(C,b)-str(C,a));
}
// Take a job (or stay). A new club comes with its own men and their contracts.
function take(C,club) {
  if (C.phase!=='jobs'||!(C.offers.includes(club)||club===C.club&&!C.sacked)) return false;
  if (club!==C.club) {
    C.club=club; C.bad=0; C.extra=0; C.dead=[]; C.squad=[]; C.from=[]; C.news=[]; C.xi=null; const t=tour(C), l=men(C.real?{...C,real:null}:C,club), B=budget(C);
    for (const p of l) { const r=U.rng(hash(C.world,t,p.id,'deal')); C.squad.push({...p,attrs:{...p.attrs},pot:pot(p),cost:r1(price(p)*r.range(.8,1.1)),until:t+r.int(0,3),since:t-1,stats:zero(),last:[]}) }
    const nums=new Set(); for(const p of C.squad){ let n=p.num; if(nums.has(n)){ n=19; while(nums.has(n))n++ } nums.add(n); p.num=n }
    const sum=C.squad.reduce((s,p)=>s+p.cost,0); if(sum>B*.95)for(const p of C.squad)p.cost=Math.max(.1,Math.floor(p.cost*B*.95/sum*10)/10);
    const h=habits(C,club); C.shape=h.shape; C.style=h.style; delete C.away[club];
  }
  C.sacked=false; C.offers=null; C.phase='window'; return true;
}
function start(C) { // the market closes, the season begins
  if (!open(C)||missing(C)) return false;
  C.phase='league'; C.day=0; C.stage=0; C.table=emptyTable(); C.bracket=C.seed=null; C.run=run0(); C.goal=target(C); C.xi=best(C); for(const p of C.squad){p.stats=zero();p.last=[]} return true;
}

// ---------- match night ----------
const side=(C,club,xi,rest,shape,style,t)=>{ const S=SHAPES[shape], mult=p=>effect(t(p)); return {club,shape,style,placed:true,
  players:xi.map((p,i)=>({...Squads.spec({...p,side:S[i].side==='C'?p.side:S[i].side},mult(p)),at:S[i].role})), bench:rest.sort((a,b)=>(a.role==='GK')-(b.role==='GK')||!!b.real-!!a.real||b.ovr-a.ovr).slice(0,7).map(p=>Squads.spec(p,mult(p)))} };
function kickoff(C) {
  if (C.live) return C.live.setup;
  const [h,a]=nextMatch(C), opp=h===C.club?a:h, xi=eleven(C), R=rival(C,opp), seed=freshSeed(), r=U.rng(seed), i=h===C.club?1:0;
  const mine=side(C,C.club,xi,alive(C).filter(p=>!xi.includes(p)),C.shape,C.style,p=>trained(C,p.id)), theirs=side(C,opp,R.xi,R.men.filter(p=>!R.xi.includes(p)),R.shape,R.style,p=>R.t.get(p.id));
  // their coach changes his weakest men for others of the same position
  const subs=[], gone=new Set(); let left=r.int(3,5); for(const on of theirs.bench){ if(!left)break; if(on.role==='GK')continue; const off=theirs.players.map((p,k)=>({p,v:R.xi[k].ovr})).filter(x=>x.p.at===on.role&&!gone.has(x.p.id)).sort((p,q)=>p.v-q.v)[0]; if(!off)continue; gone.add(off.p.id); subs.push({at:r.int(54,82),team:i,off:off.p.id,on:on.id}); left-- }
  subs.sort((p,q)=>p.at-q.at); const react=[{at:46,team:i},{at:r.int(60,70),team:i}]; C.xi=xi.map(p=>p.id);
  C.live={setup:{seed,home:i?mine:theirs,away:i?theirs:mine,subs,react,scale:SCALE},log:[],label:label(C),usual:R.usual}; return C.live.setup;
}
// a man after a day: training and minutes make the young grow, and the years weigh on the others
function grow(p,t,min) {
  const d=p.age<29?Math.max(0,p.pot-p.ovr)*.016*(t??0)/60*(min>=60?1.3:min>0?1.1:.8):p.age>=31?-(p.age-30)*.045:0; if(!d)return;
  for(const k in ROLES[p.role].w)p.attrs[k]=clamp(Math.round((p.attrs[k]+d)*100)/100,5,97); p.ovr=Math.round(Player.overall(p.attrs,p.role)*100)/100;
}
function fullTime(C,result) {
  if (!C.live||!result) return null;
  const {setup,usual}=C.live, home=setup.home.club, away=setup.away.club, i=home===C.club?0:1, opp=i?home:away, mine=i?setup.away:setup.home, theirs=i?setup.home:setup.away;
  const [x,y]=result.score, us=i?y:x, them=i?x:y, r=nightRng(C,'night'), lab=label(C); let won=us>them, pens=null;
  if (C.shared) { pens=result.pens||null; if(pens)won=(pens[0]>pens[1])===!i }
  else if (C.phase==='playoff'&&x===y) { pens=shootout(r,clamp((str(C,home)-str(C,away))/400,-.04,.04)); won=(pens[0]>pens[1])===!i }
  const P=result.players||{}, xi=new Set(mine.players.map(p=>p.id)), rows=[];
  for (const p of alive(C)) { if(p.real)p.stats=zero(); const s=P[p.id], t=trained(C,p.id), min=s?.min||0, was=p.ovr; if(min>0){ p.stats.apps++; p.stats.goals+=s.goals||0; p.stats.assists+=s.assists||0; p.stats.sum=r1(p.stats.sum+s.rating); p.last=[s.rating,...p.last].slice(0,5) }
    if(min>0)rows.push({id:p.id,name:p.name,role:p.role,arrow:arrow(t),rating:s.rating,min,goals:s.goals||0,assists:s.assists||0,on:!xi.has(p.id)}); if(!p.real)grow(p,t,min); if(min>0)rows.at(-1).up=p.ovr-was }
  rows.sort((a,b)=>b.rating-a.rating);
  const games=[{h:home,a:away,score:[x,y],pens,setup,result}], was=!C.shared&&C.phase==='league'&&C.day&&window.Paper?Paper.order(C.table):null;
  if (C.shared) {}
  else if (C.phase==='league') { for (const [a,b] of C.fixture[C.half*MATCHDAYS+C.day]) { const own=a===home&&b===away, sc=own?[x,y]:quick(C,a,b,r,CLEAR); if(!own)games.push({h:a,a:b,score:sc}); book(C.table,a,b,...sc) } }
  else { const next=[]; for (let k=0;k<C.bracket.length;k+=2) { const p=C.bracket[k],q=C.bracket[k+1]; if(p===C.club||q===C.club)next.push(won?C.club:opp); else { const [g1,g2]=quick(C,p,q,r,CLEAR), up=g1>g2||(g1===g2&&r()<.5); next.push(up?p:q); games.push({h:p,a:q,score:[g1,g2],pens:g1===g2?up?[4,3]:[3,4]:null}) } } C.bracket=next }
  const c=C.career; c.games++; if(won)c.wins++; else if(us===them)c.draws++; C.run[us>them?'w':us<them?'l':'d']++;
  // which style had the upper hand, minute by minute: either side may have changed during the match
  const now=[mine.style,theirs.style], turns=(result.events||[]).filter(e=>e.type==='style').map(e=>({min:e.min,mine:e.team===i,style:e.style})), foe=theirs.style, style=mine.style; let upper=0,from=0;
  const sway=()=>STYLES[now[0]].beats===now[1]?1:STYLES[now[1]].beats===now[0]?-1:0; for(const e of [...turns,{min:90}]){ upper+=sway()*(e.min-from)/90; from=e.min; if(e.style)now[e.mine?0:1]=e.style }
  const report={home,away,score:[x,y],pens,won,drawn:us===them&&!pens,label:lab,rows,opp,style,foe,usual,shape:mine.shape,edge:upper>.2?1:upper<-.2?-1:0,turns,suits:suits(C,style),shots:result.shots,xg:result.xg,poss:result.poss,pos:null,goal:C.goal};
  C.live=null; if (C.shared) return report;
  C.paper=window.Paper?Paper.facts({S:C,night:c.games,label:lab,games,was,bosses:[{id:'me',n:C.name,c:C.club}],prev:C.paper}):null;
  if (C.phase==='league') { C.day++; report.pos=standings(C).findIndex(q=>q.id===C.club)+1;
    if (C.day>=MATCHDAYS) { const top=standings(C).slice(0,16).map(q=>q.id); C.seed=Object.fromEntries(top.map((id,k)=>[id,k+1])); C.bracket=[1,16,8,9,4,13,5,12,2,15,7,10,3,14,6,11].map(n=>top[n-1]); C.stage=0; if(top.includes(C.club))C.phase='playoff'; else over(C,r) }
  } else { C.stage++; if(!C.bracket.includes(C.club)||C.bracket.length===1)over(C,r) }
  if(C.paper)C.paper.next=Paper.next(C);
  report.phase=C.phase; const nx=nextMatch(C); report.next=nx?{home:nx[0],away:nx[1]}:null; return report;
}
// The tournament is over: what the board thinks, my rating, and the next season's clubs, ages and contracts.
function over(C,r) {
  const reached=C.reached??(C.phase==='playoff'?C.stage:0), table=standings(C), pos=table.findIndex(q=>q.id===C.club)+1;
  while (C.bracket.length>1) { const n=[]; for(let i=0;i<C.bracket.length;i+=2){const p=C.bracket[i],q=C.bracket[i+1]; n.push(r()<1/(1+Math.exp((str(C,q)-str(C,p))/9))?p:q)} C.bracket=n }
  const champ=C.bracket[0], mine=champ===C.club, place=mine?1:reached>=3?Math.min(pos,2):reached>=2?Math.min(pos,4):reached>=1?Math.min(pos,8):pos, goal=C.goal, diff=goal-place, was=C.rating;
  C.rating=Math.round(clamp(C.rating+clamp(diff*.8,-8,8)+(mine?5:0),0,100)); C.bad=diff<=-6?C.bad+1:diff>=0?0:C.bad; C.sacked=C.bad>=2;
  if(mine)C.career.titles.push([C.half,C.year,C.club]); C.career.seasons++; C.career.log.unshift({half:C.half,year:C.year,club:C.club,pos,place,goal,mine,rating:C.rating,...C.run});
  const before=budget(C);
  C.review={half:C.half,year:C.year,club:C.club,champ,mine,pos,place,goal,reached,was,now:C.rating,sacked:C.sacked,warned:C.bad===1,run:C.run,table,best:[...C.squad].filter(p=>p.stats.apps>4).sort((a,b)=>b.stats.sum/b.stats.apps-a.stats.sum/a.stats.apps).slice(0,1).map(p=>({name:p.name,avg:p.stats.sum/p.stats.apps,goals:p.stats.goals}))[0]||null,budget:[before,before]};
  C.age=age(C)+(C.age!=null?1:0);                       // everybody in the league gets a year older with each tournament
  if (C.half===0) C.half=1; else { C.half=0; C.year++; C.fixture=fixture(U.rng(hash(C.world,C.year,'fixture'))) }
  const q=U.rng(hash(C.world,C.year,C.half,'drift')); for (const c of CLUBS) { const d=C.drift[c.id]||0, luck=(q()-.5)*4; C.drift[c.id]=Math.round((c.id===C.club?d*.7+clamp(diff/10+(mine?.5:0),-3,3)*1.6:clamp(d+luck,-7,7))*100)/100 }
  C.review.budget[1]=budget(C); for(const p of C.squad)p.age++; C.review.retired=C.squad.filter(p=>p.age>LAST).map(p=>p.name); C.squad=C.squad.filter(p=>p.age<=LAST); C.extra=0; C.dead=debts(C); C.from=[]; C.news=[]; C.day=0; C.stage=0; C.phase='jobs';
  const t=tour(C); for(const k in C.gone)if(C.gone[k]<t-6)delete C.gone[k]; for(const k in C.away){ C.away[k]=C.away[k].filter(p=>p.gone>=t); if(!C.away[k].length)delete C.away[k] }
  C.offers=jobs(C); if(!C.sacked&&diff<0)C.offers=C.offers.slice(1);
}
window.Coach={shared:{side,rival,over,zero,run0,SCALE,effect,contracted},AGE,age,mend,SIZE,WINDOW,YEARS,IDEAL,create,take,jobs,need,target,fame,start,missing,trained,arrow,lastFive,at,pot,promise,price,wants,fee,term,arrange,best,eleven,swap,setShape,suits,strength,men,habits,scout,budget,least,spent,room,debts,alive,ending,bid,sell,market,blocked,buy,renew,release,renewAll,fill,signed,full,kickoff,fullTime,far:C=>C?1+(C.career.seasons)*100+(C.phase==='jobs'?0:C.phase==='window'?5:10+C.day+(C.phase==='playoff'?C.stage:0))+(C.live?.5:0):0};
}
