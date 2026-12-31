// The morning after: a sports paper about the matchday, the same one for everybody.
//   Paper.facts({S,night,label,games,was,first,bosses}) -> N, plain data. Runs on the server (shared league) or in the page.
//        S: the world, table already booked. games: [{h,a,score,pens,friendly,setup,result}]. was: the order of the table before.
//        first: ids of people who played their first match. bosses: [{id,n,c}] people who coach.
//   Paper.next(S) -> tomorrow's pairs      Paper.order(table) -> ids, best first
//   Paper.open(el,{N,me,button,onNext})    Paper.card(N) -> the button that opens it      (page only; words in paper-es.js, paper-en.js)
// Nothing here changes the game. The scorers of matches between computers, which are only a score, are made up here from their squads.
{
const {hash,rng,clamp}=U, BIG=['BOC','RIV','RAC','IND','SLO'], r1=x=>Math.round(x*10)/10;
const derby=(a,b)=>DERBIES.some(d=>d.includes(a)&&d.includes(b)), BACK={GK:1,CB:1,FB:1};
const order=table=>Sim.standings({table}).map(q=>q.id);
function next(S) { if(S.phase==='league')return S.day<Sim.MATCHDAYS&&S.fixture?S.fixture[S.half*Sim.MATCHDAYS+S.day].map(p=>[p[0],p[1]]):[];
  const l=[]; if(S.phase==='playoff')for(let i=0;i+1<S.bracket.length;i+=2)l.push([S.bracket[i],S.bracket[i+1]]); return l }
const WHO={ST:5,WG:3,MF:1.6,CB:.7,FB:.4,GK:0}, SHAPE={GK:1,FB:2,CB:2,MF:3,WG:2,ST:1};
function facts({S,night,label,games,was=null,first=[],bosses=[]}) {
  const men=[], all=[], person=id=>id==='me'?'me':String(id).startsWith('f-')?id.slice(2):0;
  const res=games.map(g=>{
    const goals=[], clubs=[g.h,g.a], s=g.score, r=rng(hash(S.world,S.year,S.half,night,g.h,g.a,'goals')), win=t=>g.pens?Math.sign(g.pens[t]-g.pens[1-t]):Math.sign(s[t]-s[1-t]);
    if(g.result) { const spec=new Map(); [g.setup.home,g.setup.away].forEach((t,k)=>[...t.players,...t.bench].forEach(p=>spec.set(p.id,{p,k,st:t.players.includes(p)})));
      for(const e of g.result.events)if(e.type==='goal'){ const w=spec.get(e.player); goals.push([e.team,w?w.p.name:'',e.min,w&&!e.own?person(e.player):0,e.own?1:0]) }
      for(const [id,{p,k,st}] of spec){ const x=g.result.players[id]||{}, me=person(id), min=Math.round(x.min||0); if(!me&&!min)continue; const c=clubs[k], rt=min?r1(x.rating):null;
        if(min>=60)all.push({n:p.name,c,role:p.role,r:rt,id:me});
        if(me)men.push({id:me,n:p.name,num:p.num,c,role:p.role,o:clubs[1-k],s:[s[k],s[1-k]],w:win(k),st:st?1:0,min,r:rt,g:x.goals||0,a:x.assists||0,sv:x.saves||0,cs:!s[1-k]&&min>=60?1:0,bw:(x.tackles||0)+(x.intercepts||0),...(first.includes(me)?{first:1}:{})}) } }
    else clubs.forEach((c,k)=>{ const squad=Squads.of(S,c), xi=Object.keys(SHAPE).flatMap(q=>squad.filter(p=>p.role===q).sort((a,b)=>b.ovr-a.ovr).slice(0,SHAPE[q])), sum=xi.reduce((n,p)=>n+WHO[p.role],0), got=new Map();
      for(let i=0;i<s[k];i++){ let x=r()*sum, p=xi.find(p=>(x-=WHO[p.role])<0)||xi.at(-1); got.set(p,(got.get(p)||0)+1); goals.push([k,p.name,r.int(2,90),0,0]) }
      for(const p of xi)all.push({n:p.name,c,role:p.role,r:r1(clamp(6+r()*1.1+(got.get(p)||0)*.95+clamp(s[k]-s[1-k],-3,3)*.13+(s[1-k]||!BACK[p.role]?0:.45),4,9.6)),id:0}) });
    goals.sort((x,y)=>x[2]-y[2]); return {h:g.h,a:g.a,s:[...s],p:g.pens||0,f:g.friendly?1:0,g:goals} });
  // the eleven of the matchday. A real person with a good night gets in before a computer player with a slightly better one
  const xi=Object.keys(SHAPE).flatMap(q=>all.filter(p=>p.role===q).sort((a,b)=>b.r+(b.id&&b.r>=7?1.5:0)-a.r-(a.id&&a.r>=7?1.5:0)).slice(0,SHAPE[q]));
  const tab=label.phase==='league'?Sim.standings(S).map(q=>[q.id,q.pts,q.gf-q.gc,q.pj,was?was.indexOf(q.id)+1:0]):null;
  return {v:1,seed:hash(S.world,'paper'),night,label:{year:label.year,half:label.half,day:label.day,phase:label.phase,stage:label.stage},res,men:men.sort((a,b)=>(b.r||0)-(a.r||0)).slice(0,60),bosses,xi,tab,next:[]};
}

// ---------- the newsroom: from facts to words ----------
const lang=()=>Lang.code==='es', dec=x=>{ const s=(+x).toFixed(1); return lang()?s.replace('.',','):s }, and=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+T(' and ',' y ')+l.at(-1);
const ord=n=>lang()?n+'°':n+(['th','st','nd','rd'][n%100>10&&n%100<14?0:n%10]||'th'), ROUND=()=>[T('the last 16','los octavos'),T('the quarter-finals','los cuartos'),T('the semi-finals','las semifinales'),T('the final','la final')];
const fine=t=>t.replace(/\.\.(?!\.)/g,'.').replace(/\bde el /g,'del ').replace(/\bDe el /g,'Del ').replace(/\ba el /g,'al ').replace(/\bA el /g,'Al ').replace(/(^|[.!?]\s+)([¡¿"“(]*)(\p{Ll})/gu,(m,a,b,c)=>a+b+c.toUpperCase());
const FULL={GME:'Gimnasia de Mendoza',GLP:'Gimnasia de La Plata',MAD:'Madryn',RIE:'Riestra',ATU:'Atlético Tucumán',IRV:'Independiente Rivadavia'};   // in a sentence: no abbreviations
function compose(N) {
  const B=lang()?window.PAPER_ES:window.PAPER_EN, used=new Set(), L=N.label, ko=L.phase==='playoff', cup=ko&&L.stage===3, pos=new Map((N.tab||[]).map((q,i)=>[q[0],{i:i+1,pts:q[1],was:q[4]}])), top=N.tab?.[0];
  const nick=c=>B.clubs[c]?.n||CLUB[c].name, name=c=>FULL[c]||CLUB[c].name, fill=(t,v)=>fine(t.replace(/\{(\w+)\}/g,(m,k)=>v[k]??m));
  // never the same text twice in one issue, and another one tomorrow
  const take=(key,salt,v={})=>{ const l=B[key]; if(!l?.length)return null; let i=(key.startsWith('tapa')?hash(N.seed,key)+N.night*2:hash(N.seed,key,salt)+N.night)%l.length; for(let k=0;k<l.length&&used.has(key+i);k++)i=(i+1)%l.length; used.add(key+i); return Array.isArray(l[i])?l[i].map(t=>fill(t,v)):fill(l[i],v) };
  // every match from both sides
  const sides=N.res.flatMap((g,i)=>[0,1].map(k=>({i,g,c:k?g.a:g.h,o:k?g.h:g.a,s:[g.s[k],g.s[1-k]],d:g.s[k]-g.s[1-k],w:g.p?Math.sign(g.p[k]-g.p[1-k]):Math.sign(g.s[k]-g.s[1-k]),pens:!!g.p}))), at=c=>sides.find(x=>x.c===c);
  // a knock-out decided on penalties: the texts about winners and losers need to say so, except the ones written for it
  const pens=x=>{ const k=x.c===x.g.a?1:0; return T(` (${x.g.p[k]}-${x.g.p[1-k]} on penalties)`,` (${x.g.p[k]}-${x.g.p[1-k]} por penales)`) };
  const vars=(x,shot=true)=>({C:name(x.c),N:nick(x.c),R:name(x.o),RN:nick(x.o),S:x.s.join('-')+(shot&&x.pens?pens(x):''),pos:pos.has(x.c)?ord(pos.get(x.c).i):'',pts:pos.get(x.c)?.pts??'',ko:ROUND()[L.stage]});
  const mv=m=>({P:m.n,C:name(m.c),N:nick(m.c),R:name(m.o),RN:nick(m.o),S:m.s.join('-')+(at(m.c)?.pens?pens(at(m.c)):''),num:m.num,r:m.r==null?'':dec(m.r),g:m.g,a:m.a,sv:m.sv,min:m.min});
  const big=c=>BIG.includes(c), contender=c=>!!pos.get(c)&&L.day>=2&&pos.get(c).i<=3, plain=x=>x.d>=3?'goleada':x.d===2?'win':x.d===1?'win1':x.d===0?(x.s[0]?'draw':'draw0'):x.d===-1?'loss1':x.d===-2?'loss':'goleado';
  const key=x=>x.g.f?'friendly':ko?(x.pens?(x.w>0?'ko_pens':'ko_outpens'):x.w>0?'ko_win':'ko_out'):derby(x.c,x.o)?(x.d?'clasico_win':'clasico_draw'):'club_'+plain(x);
  const good=N.men.filter(m=>m.min&&m.r>=7), star=good[0]||null, champ=cup?sides.find(x=>!x.g.f&&x.w>0):null;
  // ----- what goes on the front page -----
  const lead=[], add=(w,k,x,m)=>lead.push({w,k,x,m});
  if(champ)add(999,'tapa_champ',champ);
  for(const m of good){ const p=6+m.r*2+(big(m.c)||contender(m.c)?14:0)+(m.first?6:0); if(m.g>=3)add(78+p,'tapa_hat',null,m); else if(m.role==='GK'&&m.cs&&m.r>=7.5)add(48+p,'tapa_gk',null,m); else if(m.g===2)add(50+p,'tapa_two',null,m); else if(m.r>=8)add(46+p,'tapa_great',null,m) }
  for(const x of sides){ if(x.g.f)continue; const h=big(x.c), both=h&&big(x.o), n=['BOC','RIV'].includes(x.c)?6:x.c==='RAC'||x.c==='IND'?3:0;
    if(ko){ if(!cup&&h)add(x.w>0?58+n:80+n,x.w>0?'tapa_ko':'tapa_ko_out',x); else if(!cup&&x.w>0)add(20+L.stage*12+CLUB[x.c].str/20,'tapa_ko',x); continue }
    if(derby(x.c,x.o)){ if(x.d>0||!x.d&&x.c<x.o)add((both?88:h||big(x.o)?62:26)+n,x.d?'tapa_clasico_win':'tapa_clasico_draw',x); continue }
    if(!h&&!contender(x.c))continue; const k=plain(x), low=CLUB[x.c].str-CLUB[x.o].str; add(({goleada:70,win:44,win1:40,draw:32,draw0:28,loss1:46,loss:54,goleado:76})[k]+n-(h?0:12)+(x.d<0?clamp(low,0,12):0),'tapa_'+({win1:'win',draw0:'draw',loss1:'loss'}[k]||k),x) }
  if(!ko&&top&&L.day>=2&&pos.get(top[0]).was>1)add(52+L.day+(big(top[0])?14:0),'tapa_leader',at(top[0]));
  lead.sort((a,b)=>b.w-a.w||hash(N.seed,N.night,a.k)-hash(N.seed,N.night,b.k)); const front=lead[0]||{k:'tapa_draw',x:sides.slice().sort((a,b)=>CLUB[b.c].str-CLUB[a.c].str)[0]};
  const cover={club:front.m?front.m.c:front.x.c,man:front.m||null,x:front.x||null,t:take(front.k,front.m?front.m.id:front.x.c,front.m?mv(front.m):vars(front.x))};
  // ----- the notes -----
  const seen=new Set(), scorers=g=>[0,1].map(k=>{ const by=new Map(); for(const [t,n,min,id,own] of g.g)if(t===k){ const q=n+(own?T(' (own goal)',' (en contra)'):''); by.set(q,[...(by.get(q)||[]),min]) } return [...by].map(([n,l])=>`${n} ${l.map(m=>m+"'").join(', ')}`).join(', ') }), note=x=>{ seen.add(x.i); const y=key(x)==='clasico_win'&&x.d<0?sides.find(q=>q.i===x.i&&q.c!==x.c):x, t=take(key(y),y.c,vars(y,false)); return {x:y,t,goals:scorers(y.g)} };
  const giants=BIG.map(at).filter(Boolean).sort((a,b)=>(a.g.f-b.g.f)||Math.abs(b.d)-Math.abs(a.d)).filter(x=>!seen.has(x.i)&&(seen.add(x.i),true)).map(note);
  let race=null, chase=[];
  if(ko&&!cup)race={t:take('race_ko','race',{ko:ROUND()[L.stage]}),alive:sides.filter(x=>!x.g.f&&x.w>0).map(x=>x.c)};
  else if(top) { const tied=N.tab.filter(q=>q[1]===top[1]&&q[0]!==top[0]), second=N.tab.filter(q=>q[1]===N.tab[1][1]&&q[0]!==top[0]), gap=top[1]-N.tab[1][1], k=L.day===0?'race_first':L.day===Sim.MATCHDAYS-1?'race_last':pos.get(top[0]).was>1?'race_new':gap===0?'race_tied':gap===1?'race_one':'race_alone', v={L:name(top[0]),LN:nick(top[0]),pts:top[1],d:gap,X:tied.length>3||!tied.length&&second.length>3?T(`${(tied.length||second.length)} clubs`,`${(tied.length||second.length)} equipos`):and((tied.length?tied:second).map(q=>name(q[0])))};
    race={t:take(k,'race',v),v}; if(L.day>=2)chase=N.tab.slice(0,3).map(q=>at(q[0])).filter(x=>x&&!seen.has(x.i)).slice(0,2).map(note) }
  // ----- the people who play -----
  const kind=m=>!m.min?'p_out':m.g>=3?'p_hat':m.g===2?'p_two':m.first&&m.r>=7?'p_debut':m.g?(m.r>=6?'p_one':'p_goal_bad'):m.role==='GK'&&m.cs&&m.r>=6?'p_gk':m.role==='GK'&&m.sv>=4&&m.r>=6?'p_saves':m.r>=8?'p_great':m.a&&m.r>=6.5?'p_assist':BACK[m.role]&&m.cs&&m.r>=6.5?'p_wall':m.r>=7?'p_good':m.first&&m.r<6?'p_debut_bad':m.min<60&&m.r>=5.5&&!m.st?'p_sub':m.r>=6?'p_ok':m.r>=4.5?'p_bad':'p_awful';
  const men=N.men.map(m=>{ const t=take(kind(m),m.id,mv(m))||['','']; return {m,t:t[0],b:t[1]+(m.min?' '+take(m.w>0?'ctx_win':m.w<0?'ctx_loss':'ctx_draw',m.id,mv(m)):'')} });
  const bosses=N.bosses.map(b=>{ const x=at(b.c); return x&&{b,x,t:take(x.d>=3?'dt_big':x.w>0?'dt_win':x.w<0?'dt_loss':'dt_draw',b.id,{...vars(x),P:b.n})} }).filter(Boolean);
  // ----- the column: whatever the old hand feels like, but a great night always tempts him -----
  const low=N.men.filter(m=>m.min&&m.r<5).at(-1), bad=giants.find(q=>q.x.w<0&&!q.x.g.f)?.x, well=giants.find(q=>q.x.w>0&&!q.x.g.f)?.x, ideas=[];
  if(star&&star.r>=7.5)ideas.push(['col_star',mv(star)],['col_star',mv(star)]); if(bad)ideas.push(['col_giant_bad',vars(bad)]); if(well)ideas.push(['col_giant_good',vars(well)]); if(low)ideas.push(['col_rough',mv(low)]); if(ko)ideas.push(['col_ko',{ko:ROUND()[L.stage]}]); else if(L.day>=2)ideas.push(['col_race',race.v]);
  if(!ideas.length)ideas.push(ko?['col_ko',{ko:ROUND()[L.stage]}]:['col_race',race.v]); const [ck,cx]=star&&star.r>=8.5?ideas[0]:ideas[hash(N.seed,N.night,'col')%ideas.length], column=take(ck,'col',cx);
  // ----- small things -----
  const real=sides.filter(x=>!x.g.f), far=real.slice().sort((a,b)=>b.d-a.d||(big(b.c)-big(a.c))), last=N.men.filter(m=>m.min&&m.r<5.5).at(-1), up=[], down=[];
  if(star)up.push(take('up_person',star.id,mv(star))); if(far[0]?.d>0)up.push(take('up_club',far[0].c,vars(far[0]))); if(far.at(-1)?.d<0)down.push(take('down_club',far.at(-1).c,vars(far.at(-1)))); if(last)down.push(take('down_person',last.id,mv(last)));
  const mine=new Set(N.men.map(m=>m.c)), crowd=(f,k)=>{ const l=real.filter(f).sort((a,b)=>(mine.has(b.c)+big(b.c))-(mine.has(a.c)+big(a.c))||hash(N.night,a.c)-hash(N.night,b.c)); return l[0]&&{c:l[0].c,t:take(k,l[0].c,vars(l[0]))} };
  const fans=[crowd(x=>x.w>0,'fan_win'),crowd(x=>x.w<0,'fan_loss'),crowd(x=>!x.w,'fan_draw')].filter(Boolean);
  const pairs=N.next.map(([h,a])=>{ const t=pos.get(h)?.i<=4&&pos.get(a)?.i<=4&&L.day>=2, d=derby(h,a), b=big(h)||big(a), k=d&&big(h)&&big(a)&&[h,a].includes('BOC')?'next_super':d?'next_clasico':t?'next_top':b?'next_big':null; return {h,a,k,w:k==='next_super'?9:(d&&b?6:0)+(t?5:0)+(big(h)+big(a))*2+(d?1:0)} }).filter(q=>q.k&&!ko).sort((a,b)=>b.w-a.w).slice(0,4).map(q=>({...q,t:take(q.k,q.h,{C:name(q.h),R:name(q.a),N:nick(q.h),RN:nick(q.a)})}));
  const pick=(l,n,s)=>{ const a=[...l].map((t,i)=>[hash(N.seed,s,i),t]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]); return Array.from({length:n},(_,i)=>a[(N.night*n+i)%a.length]) };
  const names=[]; for(const l of lead)if(l.m&&l.m!==cover.man&&!names.includes(l.m))names.push(l.m); for(const m of good)if(m!==cover.man&&!names.includes(m))names.push(m);
  // under the big headline: up to three people who had a good night, and the next story
  const second=lead.find(l=>!l.m&&l!==front&&!(front.x&&l.x.i===front.x.i)), side=second&&{x:second.x,t:take(second.k,second.x.c,vars(second.x))};
  return {B,L,ko,cup,cover,side,names:names.slice(0,3),giants,race,chase,men,bosses,column,up,down,fans,pairs,ads:pick(B.ads,2,'ads'),slogan:pick(B.slogans,1,'slogan')[0],scorers,pos};
}

// ---------- the printed page ----------
const esc=U.esc, when=L=>L.phase==='playoff'||L.phase==='friendly'?[T('Round of 16','Octavos'),T('Quarter-finals','Cuartos'),T('Semi-finals','Semifinales'),T('The final','La final')][L.stage]:T(`Matchday ${L.day+1}`,`Fecha ${L.day+1}`);
// the longest word decides how big a headline can be
const size=(t,w,max)=>Math.floor(Math.min(max,w/(Math.max(...t.split(/\s+/).map(x=>x.length))*.47)));
let last={}; const cached=N=>{ const k=N.seed+'|'+N.night+'|'+Lang.code; return last.k===k?last.p:(last={k,p:compose(N)}).p };
const ready=N=>!!(N&&N.v===1&&N.res?.length&&(lang()?window.PAPER_ES:window.PAPER_EN));
function card(N) { if(!ready(N))return ''; const p=cached(N); return `<button type="button" class="pp-card" id="pp"><i>${esc(p.B.name)}</i><span><b>${esc(p.cover.t[1])}</b><small>${when(p.L)}. ${T('Read today’s paper','Leé el diario de hoy')}</small></span></button>` }
function open(el,{N,me,button,onNext}) {
  const p=cached(N), {B,L}=p, w=Math.min(480,innerWidth||390), c=p.cover, lab=B.labels, sec=(k,html,cls='')=>html?`<section class="${cls}"><h2 class="pp-sec"><span>${esc(k)}</span></h2>${html}</section>`:'', mine=id=>id===me, tag=id=>mine(id)?` <em class="pp-you">${T('You','Vos')}</em>`:'';
  const score=g=>`<div class="pp-score"><span>${esc(CLUB[g.h].name)}${Art.crest(g.h)}</span><b class="num">${g.s[0]}-${g.s[1]}</b><span>${Art.crest(g.a)}${esc(CLUB[g.a].name)}</span></div>${g.p?`<p class="pp-pens">${T('Penalties','Penales')}: ${g.p[0]}-${g.p[1]}</p>`:''}`;
  const goals=q=>{ const l=q.goals.map((t,k)=>t&&`${esc(CLUB[k?q.x.g.a:q.x.g.h].name)}: ${esc(t)}`).filter(Boolean); return l.length?`<p class="pp-goals">${l.join('. ')}.</p>`:'' };
  const story=q=>`<article class="pp-story">${score(q.x.g)}<h3>${esc(q.t[0])}</h3><p>${esc(q.t[1])}</p>${goals(q)}</article>`;
  const stat=m=>[m.g&&`${m.g} ${m.g>1?T('goals','goles'):T('goal','gol')}`,m.a&&`${m.a} ${m.a>1?T('assists','asistencias'):T('assist','asistencia')}`,m.role==='GK'&&m.sv&&`${m.sv} ${m.sv>1?T('saves','atajadas'):T('save','atajada')}`,m.min&&m.min<90&&`${m.min} min`].filter(Boolean).join(', ');
  const tone=r=>r==null?'':r>=7.5?'hi':r<5.5?'lo':'', chip=r=>`<b class="num pp-mark ${tone(r)}">${r==null?'–':dec(r)}</b>`, club=id=>esc(CLUB[id].name);
  const man=q=>{ const m=q.m; return `<article class="pp-man ${mine(m.id)?'me':''}"><div class="pp-kit">${Art.jersey(m.c,m.n,m.num,170)}${chip(m.r)}</div><div><p class="pp-who">${esc(m.n)}, ${club(m.c)}${tag(m.id)}</p><h3>${esc(q.t)}</h3><p>${esc(q.b)}</p>${stat(m)?`<p class="pp-goals">${stat(m)}</p>`:''}</div></article>` };
  const box=m=>`<div class="pp-name ${mine(m.id)?'me':''}">${Art.jersey(m.c,m.n,m.num,120)}<div><b>${esc(m.n)}</b><span>${club(m.c)}</span></div>${chip(m.r)}</div>`;
  const rows=(l,from=0)=>l.map((q,i)=>{ const n=from+i+1, d=q[4]?q[4]-n:0; return `<tr class="${n===17?'cut':''}"><td>${n}</td><td><span>${Art.crest(q[0])}${club(q[0])}</span></td><td class="${d>0?'up':d<0?'dn':''}">${d?`<i aria-label="${d>0?T('up','sube'):T('down','baja')}">${d>0?'▲':'▼'}</i>${Math.abs(d)}`:''}</td><td>${q[3]}</td><td>${q[2]>0?'+':''}${q[2]}</td><td><b>${q[1]}</b></td></tr>` }).join('');
  const table=N.tab&&`<table class="pp-tab"><thead><tr><th></th><th>${T('Club','Equipo')}</th><th></th><th>${T('P','PJ')}</th><th>${T('GD','DG')}</th><th>Pts</th></tr></thead><tbody>${rows(N.tab.slice(0,8))}</tbody></table><details class="pp-more"><summary>${T('The whole table','La tabla completa')}</summary><table class="pp-tab"><tbody>${rows(N.tab.slice(8),8)}</tbody></table></details>`;
  const pool=[...N.xi], out=q=>{ const i=pool.findIndex(x=>x.role===q); return i<0?null:pool.splice(i,1)[0] };
  const pitch=`<div class="pp-xi">${[['WG','ST','WG'],['MF','MF','MF'],['FB','CB','CB','FB'],['GK']].map(l=>`<div>${l.map(out).filter(Boolean).map(x=>`<span class="${x.id?'real':''} ${mine(x.id)?'me':''}">${Art.crest(x.c)}<b>${esc(x.n)}</b><small class="num">${dec(x.r)}</small></span>`).join('')}</div>`).join('')}</div>`;
  const first=p.men.filter(q=>mine(q.m.id)), rest=p.men.filter(q=>!mine(q.m.id)), H=c.t[1], hs=size(H,w-34,H.length<=12?118:96);
  el.innerHTML=`<div class="pp"><header class="pp-top"><div><span>${L.half?'Clausura':'Apertura'} ${L.year}</span><span>${T('No.','N°')} ${N.night}</span></div><h1>${esc(B.name)}</h1><p>${esc(p.slogan)}</p></header>
  <section class="pp-cover ${c.man?'man':''}">${Art.stand(c.club)}<div class="pp-shade"></div>${c.man?`<div class="pp-shirt">${Art.jersey(c.man.c,c.man.n,c.man.num,420)}</div>`:''}<div class="pp-big"><p class="pp-kick">${esc(c.t[0])}</p><h2 style="font-size:${hs}px">${esc(H)}</h2>${c.man&&mine(c.man.id)?`<p class="pp-that">${T('That is you','Sos vos')}</p>`:''}</div></section>
  <div class="pp-lead">${c.x?score(c.x.g):c.man?box(c.man):''}<p>${esc(c.t[2])}</p></div>
  ${p.names.length?`<section class="pp-names"><h2>${T('Also on the front page','También en tapa')}</h2>${p.names.map(box).join('')}</section>`:''}
  ${p.side?`<article class="pp-side"><div class="shot">${Art.stand(p.side.x.c)}</div><div><p class="pp-kick">${esc(p.side.t[0])}</p><h3>${esc(p.side.t[1])}</h3><p>${esc(p.side.t[2])}</p></div></article>`:''}
  <div class="pp-body">
  ${sec(lab.big,p.giants.map(story).join(''))}
  ${sec(lab.ours,[...first,...rest].map(man).join('')+p.bosses.map(q=>`<article class="pp-man ${mine(q.b.id)?'me':''}"><div class="pp-kit">${Art.crest(q.b.c)}</div><div><p class="pp-who">${esc(q.b.n)}, ${T('coach of','DT de')} ${club(q.b.c)}${tag(q.b.id)}</p><h3>${esc(q.t[0])}</h3><p>${esc(q.t[1])}</p></div></article>`).join(''),'ours')}
  ${p.race?sec(lab.race,`<article class="pp-story"><h3>${esc(p.race.t[0])}</h3><p>${esc(p.race.t[1])}</p>${p.race.alive?`<p class="pp-alive">${p.race.alive.map(q=>`<span>${Art.crest(q)}${club(q)}</span>`).join('')}</p>`:''}</article>${p.chase.map(story).join('')}${table||''}`):''}
  ${sec(lab.xi,pitch)}
  ${sec(lab.column,`<article class="pp-col"><h3>${esc(p.column[0])}</h3><p>${esc(p.column[1])}</p><footer><b>${esc(B.writer.name)}</b><span>${esc(B.writer.line)}</span></footer></article>`)}
  ${p.up.length||p.down.length?`<section class="pp-term"><div class="up"><h2>${esc(lab.up)}</h2>${p.up.map(t=>`<p>${esc(t)}</p>`).join('')}</div><div class="dn"><h2>${esc(lab.down)}</h2>${p.down.map(t=>`<p>${esc(t)}</p>`).join('')}</div></section>`:''}
  ${sec(lab.fans,`<ul class="pp-fans">${p.fans.map(f=>`<li>${Art.crest(f.c)}<p>${esc(f.t)}</p></li>`).join('')}</ul>`)}
  ${sec(lab.results,`<ul class="pp-res">${N.res.map(g=>{ const s=p.scorers(g); return `<li>${score(g)}${s[0]||s[1]?`<div><p>${esc(s[0])}</p><p>${esc(s[1])}</p></div>`:''}</li>` }).join('')}</ul>`)}
  ${p.pairs.length?sec(lab.next,`<ul class="pp-next">${p.pairs.map(q=>`<li><b>${Art.crest(q.h)}${club(q.h)} v ${club(q.a)}${Art.crest(q.a)}</b><p>${esc(q.t)}</p></li>`).join('')}</ul>`):''}
  ${sec(lab.ads,`<div class="pp-ads">${p.ads.map(t=>`<p>${esc(t)}</p>`).join('')}</div>`)}
  </div><footer class="pp-end"><button type="button" class="go" id="ppn">${button||T('Continue','Seguir')}</button></footer></div>`;
  el.querySelector('#ppn').onclick=onNext; el.scrollTop=0;
}
window.Paper={facts,next,order,compose,ready,card,open};
}
