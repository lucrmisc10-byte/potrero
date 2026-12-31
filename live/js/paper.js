// The morning after: a sports paper that covers the tournament, the same one for everybody. It reports: no jokes, and no notes about
// each person. Whoever plays the game is in it when they are news, like any footballer. Every sentence comes from what happened.
//   Paper.facts({S,night,label,games,was,first,bosses,prev}) -> N, plain data. Runs on the server (shared league) or in the page.
//        S: the world, table already booked. games: [{h,a,score,pens,friendly,setup,result}]. was: the order of the table before.
//        first: ids of people who played their first match. bosses: [{id,n,c}] people who coach.
//        prev: the paper of the night before, from which the form of every club and the list of scorers go on.
//   Paper.next(S) -> tomorrow's pairs      Paper.order(table) -> ids, best first
//   Paper.open(el,{N,me,button,onNext})    Paper.card(N) -> the button that opens it      (page only; words in paper-es.js, paper-en.js)
// Nothing here changes the game. The scorers of matches between computers, which are only a score, are made up here from their squads.
{
const {hash,rng,clamp}=U, BIG=['BOC','RIV','RAC','IND','SLO'], r1=x=>Math.round(x*10)/10;
const derby=(a,b)=>DERBIES.some(d=>d.includes(a)&&d.includes(b)), BACK={GK:1,CB:1,FB:1};
const order=table=>Sim.standings({table}).map(q=>q.id);
function next(S) { if(S.phase==='league')return S.day<Sim.MATCHDAYS&&S.fixture?S.fixture[S.half*Sim.MATCHDAYS+S.day].map(p=>[p[0],p[1]]):[];
  const l=[]; if(S.phase==='playoff')for(let i=0;i+1<S.bracket.length;i+=2)l.push([S.bracket[i],S.bracket[i+1]]); return l }
// a night added to the form and to the scorers
function run(res,base={form:{},gol:[]}) { const form={...base.form}, by=new Map(base.gol.map(q=>[q[0]+'|'+q[1]+'|'+q[3],[...q]]));
  for(const g of res){ if(g.f)continue; [g.h,g.a].forEach((c,k)=>form[c]=((form[c]||'')+(g.s[k]>g.s[1-k]?'W':g.s[k]<g.s[1-k]?'L':'D')).slice(-19));
    for(const [k,n,,id,own] of g.g){ if(own)continue; const c=k?g.a:g.h, q=n+'|'+c+'|'+id, x=by.get(q); if(x)x[2]++; else by.set(q,[n,c,1,id]) } }
  return {form,gol:[...by.values()].sort((a,b)=>b[2]-a[2]||(a[0]<b[0]?-1:1))} }
const WHO={ST:5,WG:3,MF:1.6,CB:.7,FB:.4,GK:0}, SHAPE={GK:1,FB:2,CB:2,MF:3,WG:2,ST:1};
function facts({S,night,label,games,was=null,first=[],bosses=[],prev=null}) {
  const men=[], all=[], person=id=>id==='me'?'me':String(id).startsWith('f-')?id.slice(2):0;
  const res=games.map(g=>{
    const goals=[], clubs=[g.h,g.a], s=g.score, r=rng(hash(S.world,S.year,S.half,night,g.h,g.a,'goals')), win=t=>g.pens?Math.sign(g.pens[t]-g.pens[1-t]):Math.sign(s[t]-s[1-t]);
    if(g.result) { const spec=new Map(); [g.setup.home,g.setup.away].forEach((t,k)=>[...t.players,...t.bench].forEach(p=>spec.set(p.id,{p,k,st:t.players.includes(p)})));
      for(const e of g.result.events)if(e.type==='goal'){ const w=spec.get(e.player); goals.push([e.team,w?w.p.name:'',e.min,w&&!e.own?person(e.player):0,e.own?1:0]) }
      for(const [id,{p,k,st}] of spec){ const x=g.result.players[id]||{}, me=person(id), min=Math.round(x.min||0); if(!me&&!min)continue; const c=clubs[k], rt=min?r1(x.rating):null;
        if(min>=60)all.push({n:p.name,c,role:p.role,r:rt,id:me});
        if(me)men.push({id:me,n:p.name,num:p.num,c,role:p.role,s:[s[k],s[1-k]],w:win(k),st:st?1:0,min,r:rt,g:x.goals||0,a:x.assists||0,sv:x.saves||0,cs:!s[1-k]&&min>=60?1:0,bw:(x.tackles||0)+(x.intercepts||0),...(first.includes(me)?{first:1}:{})}) } }
    else clubs.forEach((c,k)=>{ const squad=Squads.of(S,c), xi=Object.keys(SHAPE).flatMap(q=>squad.filter(p=>p.role===q).sort((a,b)=>b.ovr-a.ovr).slice(0,SHAPE[q])), sum=xi.reduce((n,p)=>n+WHO[p.role],0), got=new Map();
      for(let i=0;i<s[k];i++){ let x=r()*sum, p=xi.find(p=>(x-=WHO[p.role])<0)||xi.at(-1); got.set(p,(got.get(p)||0)+1); goals.push([k,p.name,r.int(2,90),0,0]) }
      for(const p of xi)all.push({n:p.name,c,role:p.role,r:r1(clamp(6+r()*1.1+(got.get(p)||0)*.95+clamp(s[k]-s[1-k],-3,3)*.13+(s[1-k]||!BACK[p.role]?0:.45),4,9.6)),id:0}) });
    goals.sort((x,y)=>x[2]-y[2]); const best=all.filter(p=>p.c===g.h||p.c===g.a).sort((x,y)=>y.r-x.r||!!y.id-!!x.id)[0];
    return {h:g.h,a:g.a,s:[...s],p:g.pens||0,f:g.friendly?1:0,g:goals,b:best?[best.n,clubs.indexOf(best.c),best.r]:0} });
  // the eleven of the matchday. When it is close, a real person gets in before a computer player
  const xi=Object.keys(SHAPE).flatMap(q=>all.filter(p=>p.role===q).sort((a,b)=>b.r+(b.id&&b.r>=7?.6:0)-a.r-(a.id&&a.r>=7?.6:0)).slice(0,SHAPE[q]));
  const tab=label.phase==='league'?Sim.standings(S).map(q=>[q.id,q.pts,q.gf-q.gc,q.pj,was?was.indexOf(q.id)+1:0]):null;
  // the season so far: how every club did, oldest first, and who scored. It only goes on from the night before
  const start=label.phase==='league'&&label.day===0, old=!start&&prev&&prev.label.year===label.year&&prev.label.half===label.half&&prev.night===night-1?prev:null, opening=old&&!old.form&&old.label.phase==='league'&&old.label.day===0;
  const base=start?{form:{},gol:[]}:old?.form?old:opening?run(old.res):null, {form,gol}=base?run(res,base):{form:null,gol:null};
  return {v:1,form,gol,seed:hash(S.world,'paper'),night,label:{year:label.year,half:label.half,day:label.day,phase:label.phase,stage:label.stage},res,men:men.sort((a,b)=>(b.r||0)-(a.r||0)).slice(0,60),bosses,xi,tab,next:[]};
}

// ---------- the newsroom: from facts to words ----------
const lang=()=>Lang.code==='es', bank=()=>lang()?window.PAPER_ES:window.PAPER_EN, dec=x=>{ const s=(+x).toFixed(1); return lang()?s.replace('.',','):s };
const and=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+T(' and ',/^h?i/i.test(l.at(-1))?' e ':' y ')+l.at(-1), many=(n,en,es)=>n+' '+(lang()?es[n===1?0:1]:en[n===1?0:1]), points=n=>many(n,['point','points'],['punto','puntos']);
const place=n=>lang()?['primero','segundo','tercero','cuarto','quinto','sexto','séptimo','octavo','noveno','décimo'][n-1]||'en el puesto '+n:['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth'][n-1]||n+(['th','st','nd','rd'][n%100>10&&n%100<14?0:n%10]||'th');
const STAGE=()=>[T('Round of 16','Octavos de final'),T('Quarter-finals','Cuartos de final'),T('Semi-finals','Semifinales'),T('The final','Final')], INTO=()=>[T('the round of 16','los octavos de final'),T('the quarter-finals','los cuartos de final'),T('the semi-finals','las semifinales'),T('the final','la final')];
const when=L=>L.phase==='playoff'||L.phase==='friendly'?STAGE()[L.stage]:T(`Matchday ${L.day+1}`,`Fecha ${L.day+1}`), cup=L=>L.half?'Clausura':'Apertura';
const fine=t=>t.replace(/\ba los 1 minutos\b/g,'al minuto de juego').replace(/\ba los 1\b/g,'en el minuto 1').replace(/\b1 minutes\b/g,'1 minute').replace(/,\s*,/g,',').replace(/,\./g,'.').replace(/\.\.(?!\.)/g,'.').replace(/\bde el /g,'del ').replace(/\ba el /g,'al ').replace(/(^|[.!?]\s+)([¡¿"“(]*)(\p{Ll})/gu,(m,a,b,c)=>a+b+c.toUpperCase());
const word=n=>T(['','one','two','three','four','five','six','seven','eight','nine'],['','uno','dos','tres','cuatro','cinco','seis','siete','ocho','nueve'])[n];
const FULL={GME:'Gimnasia de Mendoza',GLP:'Gimnasia de La Plata',MAD:'Deportivo Madryn',RIE:'Deportivo Riestra',ATU:'Atlético Tucumán',IRV:'Independiente Rivadavia'}, name=c=>FULL[c]||CLUB[c].name;   // no abbreviations in a sentence
function compose(N) {
  const B=bank(), L=N.label, ko=L.phase==='playoff', last=ko&&L.stage===3, used=new Map(), {form,gol}=N.form?N:L.phase==='league'&&L.day===0?run(N.res):{form:null,gol:null};
  const pos=new Map((N.tab||[]).map((q,i)=>[q[0],{i:i+1,pts:q[1],was:q[4]}])), top=N.tab?.[0], big=c=>BIG.includes(c), nick=c=>B.clubs[c][0], ground=c=>B.clubs[c][1], cl=(a,b)=>B.derbies[[a,b].sort().join('-')];
  // the same sentence comes back only when every other one of its kind has been used in this issue
  const say=(key,salt,v={})=>{ const l=B.t[key], u=used.get(key)||used.set(key,l.map(()=>0)).get(key), low=Math.min(...u), start=(hash(N.seed,key,salt)+N.night)%l.length; let i=start; while(u[i]>low)i=(i+1)%l.length; u[i]++; return fine(l[i].replace(/\{(\w+)\}/g,(m,k)=>(k==='n'||k==='d')&&word(v[k])||(v[k]??m))) };
  // every match from both sides, with how it went
  const sides=N.res.flatMap((g,i)=>[0,1].map(k=>{
    const c=k?g.a:g.h, o=k?g.h:g.a, s=[g.s[k],g.s[1-k]], d=s[0]-s[1], w=g.p?Math.sign(g.p[k]-g.p[1-k]):Math.sign(d); let me=0, he=0, down=0, up=0, key=null, level=null;
    for(const q of g.g){ q[0]===k?me++:he++; if(me>he)up=1; if(he>me)down=1; if(me===he)level=q; if(me-he===1&&q[0]===k&&d>0)key=q; if(he-me===1&&q[0]!==k&&d<0)key=q }
    const by=new Map(); for(const q of g.g)if(!q[4])by.set(q[0]+q[1],[q[1],(by.get(q[0]+q[1])?.[1]||0)+1,q[0]]); const best=[...by.values()].filter(q=>q[2]===k).sort((a,b)=>b[1]-a[1])[0];
    // the goal that decided it: the last one that broke a tie. Late: from the 80th minute, in a match won by one
    return {i,k,g,c,o,s,d,w,back:d>0&&down,lost:d<0&&up,late:Math.abs(d)===1&&key&&key[2]>=80,saved:!d&&level&&level[2]>=80&&level[0]===k,key,best,home:!k} })), at=c=>sides.find(x=>x.c===c);
  // surnames are enough, unless two in the match share one
  const short=(g,n)=>{ const m=/^\p{Lu}\. (.+)$/u.exec(n); return m&&!g.g.some(q=>q[1]!==n&&q[1].endsWith(' '+m[1]))?m[1]:n };
  const vars=(x,more={})=>({C:name(x.c),R:name(x.o),N:nick(x.c),RN:nick(x.o),S:[...x.s].sort((a,b)=>b-a).join('-'),Q:x.g.p?[...x.g.p].sort((a,b)=>b-a).join('-'):'',E:ground(x.g.h),CL:cl(x.c,x.o)||'',T:cup(L),pts:pos.has(x.c)?points(pos.get(x.c).pts):'',pl:pos.has(x.c)?place(pos.get(x.c).i):'',K:INTO()[Math.min(3,L.stage+1)],P:x.key?short(x.g,x.key[1]):'',M:x.key?.[2]??'',...more});
  const star=x=>x.best&&x.best[1]>=2&&x.d>0?x.best:null;
  const title=x=>{ if(x.d<0&&!ko&&!x.g.f&&cl(x.c,x.o))x=at(x.o); const v=vars(x), g=star(x), n=g&&{...v,P:short(x.g,g[0]),n:g[1]};   // a derby is told from the side that won it if(x.g.f)return say('f_any',x.i,v); if(ko)return say(last?'k_final':x.g.p?'k_pens':'k_win',x.i,v);
    if(cl(x.c,x.o))return x.d?say('c_win',x.i,v):say('c_draw',x.i,v);
    if(!x.d)return say(!x.s[0]?'d_zero':x.saved?'d_late':x.s[0]>1?'d_goals':'d_draw',x.i,v);
    if(x.d>0)return say(g&&g[1]>=3?'h_hat':x.d>=3?'h_rout':g?'h_two':x.back?'h_back':x.late&&!x.key[4]?'h_late':x.s[0]===1&&!x.key[4]?'h_one':x.home?'h_home':'h_away',x.i,g?n:v);
    return say(x.d<=-3?'l_rout':x.lost?'l_back':x.late?'l_late':x.home?'l_home':'l_away',x.i,v) };
  const open=x=>{ if(x.d<0&&!ko&&!x.g.f&&cl(x.c,x.o))x=at(x.o); const v=vars(x), h=x.home; if(x.g.f)return say('o_friendly',x.i,v); if(ko)return say(last?(x.g.p?'o_finalpens':'o_final'):x.g.p?'o_pens':'o_ko',x.i,v); if(cl(x.c,x.o))return say(x.d?'o_derby':'o_derbydraw',x.i,v);
    return say(!x.d?(x.s[0]?'o_draw':'o_zero'):x.d>=3?'o_rout':x.back?'o_back':x.d>0?(h?'o_win_h':'o_win_a'):h?'o_loss_h':'o_loss_a',x.i,v) };
  // the goals one after another, two to a sentence, with a stop at half-time
  const tale=(g,brief)=>{ const l=g.g, one=(q,key,nth)=>{ const b=g.g[g.g.indexOf(q)-1], same=b&&b[1]===q[1]&&b[0]===q[0]&&!q[4]&&!b[4], n=short(g,q[1]); return say(key,g.h+q[2]+q[1],{P:same?T(n+', again,','el mismo '+n):n+(q[4]?T(', with an own goal,',', en contra,'):''),C:name(q[0]?g.a:g.h),M:q[2],nth:T(['','first','second','third','fourth','fifth','sixth'],['','primero','segundo','tercero','cuarto','quinto','sexto'])[nth]||T('last','último')}) }; if(!l.length)return ''; if(l.length===1)return one(l[0],'g_only');
    const s=[0,0], win=Math.sign(g.s[0]-g.s[1]), bits=l.map((q,i)=>{ const a=s[q[0]]++, b=s[1-q[0]], ends=i===l.length-1&&i>1&&q[2]>=75&&a>b&&(q[0]?-1:1)===win; return {q,t:one(q,!i?(q[2]>45?'g_second':q[2]<=12?'g_early':'g_first'):a+1===b?'g_level':a===b?'g_ahead':a<b?'g_less':ends?'g_last':l[i-1][0]===q[0]?'g_more':'g_again',a+1)} });
    const out=[], half=bits.findIndex(b=>b.q[2]>45), put=part=>{ for(let i=0;i<part.length;i+=2){ const a=part[i], b=part[i+1]; out.push(a.t+(b?(a.q[0]===b.q[0]?T(' and ',' y '):T(', but ',', pero '))+b.t.replace(/^(El|The) /,m=>m.toLowerCase()):'')+'.') } };
    if(half>0){ put(bits.slice(0,half)); if(!brief)out.push(say('g_half',g.h)); put(bits.slice(half)) } else put(bits); return fine(out.join(' ')) };
  // someone who stood out and is not in the story yet: a goalkeeper, two assists, or the best on the pitch
  const extra=x=>{ const told=n=>x.g.g.some(q=>q[1]===n), m=N.men.find(m=>[x.c,x.o].includes(m.c)&&m.min&&m.r>=7&&(m.a>=2||m.role==='GK'&&m.sv>=5)); if(m)return say(m.a>=2?'x_assists':'x_saves',m.id,{P:m.n,C:name(m.c),n:m.a>=2?m.a:m.sv});
    const b=x.g.b; return b&&b[2]>=8&&!told(b[0])?say('x_best',x.i,{P:short(x.g,b[0]),C:name(b[1]?x.g.a:x.g.h)}):'' };
  const means=c=>{ const x=at(c), v=vars(x), p=pos.get(c); if(!p||x.g.f)return ''; if(L.day===0)return say(x.d>0?'m_firstwin':x.d<0?'m_firstloss':'m_firstdraw',c,v); return say(p.i===1?(x.d>0||p.was!==1?'m_top':'m_topstill'):x.d>0?'m_win':x.d<0?'m_loss':'m_draw',c,v) };
  const streak=c=>{ const f=form?.[c]; if(!f||L.day<2||ko)return ''; const tail=re=>re.exec(f)[0].length, w=tail(/W*$/), l=tail(/L*$/), u=tail(/[WD]*$/), n=tail(/[LD]*$/), v=k=>({n:k,T:cup(L)});
    return w>=3?say('s_wins',c,v(w)):l>=3?say('s_losses',c,v(l)):f.endsWith('W')&&!/W/.test(f.slice(0,-1))?say('s_onlywin',c,v(0)):f.endsWith('L')&&!/L/.test(f.slice(0,-1))&&f.length>3?say('s_onlyloss',c,v(0)):u>=5?say('s_unbeaten',c,v(u)):n>=4?say('s_winless',c,v(n)):'' };
  const coming=c=>{ const p=N.next.find(p=>p.includes(c)); if(!p)return ''; const h=p[0]===c, r=h?p[1]:p[0]; return L.phase==='league'&&L.day<Sim.MATCHDAYS-1?say(h?'n_home':'n_away',c,{R:name(r),E:ground(p[0])}):say('n_ko',c,{C:name(c),R:name(r),K:INTO()[ko?L.stage+1:0]}) };
  // a full report, in paragraphs. Both clubs when both matter
  const report=(x,both)=>({x,h:title(x),p:[[open(x),extra(x)],[tale(x.g)],...(last?[]:[x.c,...(both?[x.o]:[])].map(c=>ko&&at(c).w<0?[]:[means(c),streak(c),coming(c)]))].map(l=>l.filter(Boolean).join(' ')).filter(Boolean)});
  const brief=x=>({x,h:title(x),p:[[open(x),x.g.f?'':tale(x.g,true)].filter(Boolean).join(' ')]});

  // ----- what is news: the clubs with the most people behind them, the top of the table, clear results -----
  const lead=[], add=(w,k,x)=>lead.push({w:w+hash(N.seed,N.night,x.c)%5,k,x}), contender=c=>L.day>=3&&pos.get(c)?.i<=3;
  for(const x of sides){ if(x.g.f)continue; const h=big(x.c), n={BOC:7,RIV:7,RAC:4,IND:4,SLO:3}[x.c]||0, both=h&&big(x.o), d=cl(x.c,x.o), p=pos.get(x.c), great=N.men.some(m=>m.c===x.c&&m.min&&(m.g>=2||m.r>=8.5))?12:0;
    if(last){ if(x.w>0)add(999,'top_champ',x); continue }
    if(ko){ if(x.w>0)add((h?60:28)+n+great+L.stage*5+(d||both?20:0),x.g.p?'top_pens':'top_through',x); else if(h&&!big(x.o))add(72+n,'top_out',x); continue }
    if(d&&(h||big(x.o)||contender(x.c))){ if(x.d>0||!x.d&&x.home)add((both?92:58)+n+great,x.d?(d===cl('BOC','RIV')?'top_super':'top_derby'):'top_derbydraw',x); continue }
    if(p?.i===1&&p.was>1&&L.day>=2&&x.d>0)add(66+L.day+n+great,'top_leader',x);
    else if(p?.i===1&&L.day>=2&&x.d>0)add((h?70:44)+L.day+n+great,p.was===1?'top_stay':'top_lead',x);
    else if(h||contender(x.c)||x.d>=3||great){ const v=h?34:contender(x.c)?24:8; add(v+n+great+(x.d>=3?30:x.back||x.late&&x.d>0?22:x.d>0?14:x.d<=-3?34:x.d<0?(x.home?22:15):x.home?8:4),x.d>=3?'top_rout':x.back?'top_back':x.d>0&&x.late?'top_late':x.d>0?'top_win':!x.d?'top_draw':x.d<=-3?'top_lossrout':x.lost?'top_lossback':x.late?'top_losslate':'top_loss',x) } }
  lead.sort((a,b)=>b.w-a.w); if(!lead.length){ const x=sides.find(x=>!x.g.f)||sides[0]; lead.push({w:0,k:x.d>0?'top_win':x.d<0?'top_loss':'top_draw',x}) }
  const front=lead[0], done=new Set([front.x.i]), others=lead.filter(l=>!done.has(l.x.i)&&done.add(l.x.i)).slice(0,3);
  // the front page speaks first, so its sentences are its own
  const cover={x:front.x,h:say(front.k,front.x.c,vars(front.x)),p:[open(front.x),star(front.x)?say('x_two',front.x.i,{P:short(front.x.g,front.x.best[0]),n:front.x.best[1],C:name(front.x.c)}):'',means(front.x.c),ko?front.x.g.g.length<4?tale(front.x.g,true):'':streak(front.x.c)].filter(Boolean).slice(0,3).join(' '),kick:front.x.g.f?when(L):cl(front.x.c,front.x.o)&&!ko?fine(cl(front.x.c,front.x.o)):`${cup(L)}, ${when(L).toLowerCase()}`};
  const seen=new Set(), side=x=>!x.d&&!ko?x:ko?(x.w>0?x:sides.find(q=>q.i===x.i&&q.c!==x.c)):x, own=l=>l.filter(x=>x&&!seen.has(x.i)&&seen.add(x.i));
  const win=x=>big(x.c)&&big(x.o)&&x.w<0?at(x.o):x, giants=own([front.x,...lead.map(l=>l.x),...sides].filter(x=>!x.g.f&&(big(x.c)||last))).map(x=>report(side(win(x)),big(x.c)&&big(x.o)||L.day>1&&pos.get(x.o)?.was<=3));
  // ----- the race -----
  const said=[]; if(last){ const x=sides.find(x=>!x.g.f&&x.w>0); said.push([say('r_champ','r',vars(x))]) }
  else if(ko)said.push([say('r_ko','r',{X:and(sides.filter(x=>!x.g.f&&x.w>0).map(x=>name(x.c)))})]);
  else if(top){ const v=c=>({C:name(c),pts:points(pos.get(c).pts),pl:place(pos.get(c).i),T:cup(L)}), P=top[1], same=N.tab.filter(q=>q[1]===P&&q[0]!==top[0]), nextTo=N.tab.filter(q=>q[1]===N.tab[1][1]&&q[0]!==top[0]), group=l=>l.length>4?T(`${l.length} other clubs`,`otros ${l.length} equipos`):and(l.map(q=>name(q[0]))), a=[];
    const giant=BIG.filter(c=>pos.has(c)).sort((x,y)=>pos.get(x).i-pos.get(y).i), left=Sim.MATCHDAYS-L.day-1; let fell=null;
    if(L.day===0){ const n=same.length+1; a.push(say('r_first','r',{...v(top[0]),A:T(`${n} clubs are`,n===1?'un solo equipo quedó':`${n} equipos quedaron`)})) } else if(!left)a.push(say('r_end','r',v(top[0]))); else if(pos.get(top[0]).was>1&&L.day>=2)a.push(say('r_new','r',v(top[0]))), fell=N.tab.find(q=>q[4]===1)?.[0];
    if(left||same.length)a.push(same.length?say('r_tied','r',{...v(top[0]),X:group(same)}):say('r_alone','r',{...v(top[0]),d:P-N.tab[1][1],X:group(nextTo)}));
    if(fell)a.push(say('r_fallen','r',v(fell))); const b=[]; if(giant[0]!==top[0])b.push(say('r_big','r',v(giant[0]))); b.push(say('r_low','r',v(giant.at(-1)))); const c=[]; if(L.day>=4&&left)c.push(say('r_cut','r',{...v(N.tab[15][0]),R:name(N.tab[16][0])})); if(left)c.push(left===1?say('r_leftone','r'):say('r_left','r',{n:left})); said.push(a,b,c) }
  const race=said.map(l=>l.join(' ')).filter(Boolean), chase=ko||L.day<2?[]:own(N.tab.slice(0,3).map(q=>at(q[0]))).map(x=>report(x));
  const rest=own(sides.filter(x=>x.w>0||!x.w&&x.home).sort((a,b)=>a.g.f-b.g.f||(pos.get(a.c)?.i||0)-(pos.get(b.c)?.i||0))).map(x=>brief(x));
  // ----- numbers -----
  const real=N.res.filter(g=>!g.f), all=real.reduce((n,g)=>n+g.s[0]+g.s[1],0), wide=real.slice().sort((a,b)=>Math.abs(b.s[0]-b.s[1])-Math.abs(a.s[0]-a.s[1])||b.s[0]+b.s[1]-a.s[0]-a.s[1])[0], figures=ko?[]:[[all,T('goals','goles')],[dec(all/real.length),T('goals per match','goles por partido')],[real.filter(g=>g.s[0]>g.s[1]).length,T('home wins','triunfos locales')],[real.filter(g=>g.s[0]===g.s[1]).length,T('draws','empates')],[real.filter(g=>g.s[0]<g.s[1]).length,T('away wins','triunfos visitantes')],[[...wide.s].sort((a,b)=>b-a).join('-'),T('biggest win, ','mayor diferencia, ')+name(wide.s[0]>wide.s[1]?wide.h:wide.a)]];
  const pairs=N.next.map(([h,a])=>{ const p=pos.get(h), q=pos.get(a), d=cl(h,a), w=(d?6:0)+(big(h)+big(a))*4+(p&&q&&L.day>=2?Math.max(0,12-p.i-q.i):0); return {h,a,w,d,t:p&&q?say(d?'q_derby':'q_any',h,{C:name(h),R:name(a),CL:d,pts:points(p.pts),pl:place(p.i),pts2:points(q.pts),pl2:place(q.i)}):''} }).sort((a,b)=>b.w-a.w);
  return {B,L,ko,last,cover,others:others.map(l=>({x:l.x,h:say(l.k,l.x.c,vars(l.x))})),giants,race,chase,rest,figures,pairs,gol,pos};
}

// ---------- the printed page ----------
const esc=U.esc, keep=t=>esc(t).replace(/\d+-\d+/g,'<span class="pp-nb">$&</span>'), size=(t,w,max)=>Math.floor(Math.min(max,w/(Math.max(...t.split(/\s+/).map(x=>x.length))*.47)));   // the longest word decides how big a headline can be
let last={}; const cached=N=>{ const k=N.seed+'|'+N.night+'|'+Lang.code; return last.k===k?last.p:(last={k,p:compose(N)}).p };
const ready=N=>!!(N&&N.v===1&&N.res?.length&&bank());
function card(N) { if(!ready(N))return ''; const p=cached(N); return `<button type="button" class="pp-card" id="pp"><i>${esc(p.B.name)}</i><span><b>${esc(p.cover.h)}</b><small>${when(p.L)}. ${T('Read the paper','Leer el diario')}</small></span></button>` }
function open(el,{N,button,onNext}) {
  const p=cached(N), {B,L}=p, w=Math.min(480,innerWidth||390), lab=B.label, club=id=>esc(CLUB[id].name), sec=(k,html)=>html?`<section><h2 class="pp-sec">${esc(k)}</h2>${html}</section>`:'';
  const score=g=>`<div class="pp-score"><span>${club(g.h)}${Art.crest(g.h)}</span><b class="num">${g.s[0]}-${g.s[1]}</b><span>${Art.crest(g.a)}${club(g.a)}</span></div>${g.p?`<p class="pp-pens">${T('Penalties','Penales')}: ${g.p[0]}-${g.p[1]}</p>`:''}`;
  // the small print under a report: goals, best player, and the coach when a person coaches
  const facts=g=>{ const goals=[0,1].map(k=>{ const by=new Map(); for(const [t,n,min,,own] of g.g)if(t===k){ const q=n+(own?T(' (own goal)',' (e.c.)'):''); by.set(q,[...(by.get(q)||[]),min]) } return by.size&&`${club(k?g.a:g.h)}: ${[...by].map(([n,l])=>esc(n)+' '+l.map(m=>m+'’').join(' '+T('and','y')+' ')).join(', ')}` }).filter(Boolean);
    const l=[goals.length&&[T('Goals','Goles'),goals.join('. ')],g.b&&!g.f&&[T('Best player','Figura'),`${esc(g.b[0])}, ${club(g.b[1]?g.a:g.h)} (${dec(g.b[2])})`],...N.bosses.filter(b=>b.c===g.h||b.c===g.a).map(b=>[T('Coach of ','DT de ')+club(b.c),esc(b.n)])].filter(Boolean); return l.length?`<dl class="pp-facts">${l.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`:'' };
  const story=q=>`<article class="pp-story"><h3>${esc(q.h)}</h3>${score(q.x.g)}${q.p.map(t=>`<p>${keep(t)}</p>`).join('')}${facts(q.x.g)}</article>`;
  const rows=(l,from=0)=>l.map((q,i)=>{ const n=from+i+1, d=q[4]?q[4]-n:0; return `<tr class="${n===17?'cut':''}"><td>${n}</td><td><span>${Art.crest(q[0])}${club(q[0])}</span></td><td class="${d>0?'up':d<0?'dn':''}">${d?`<i aria-label="${d>0?T('up','sube'):T('down','baja')}">${d>0?'▲':'▼'}</i>${Math.abs(d)}`:''}</td><td>${q[3]}</td><td>${q[2]>0?'+':''}${q[2]}</td><td><b>${q[1]}</b></td></tr>` }).join('');
  const table=N.tab&&`<table class="pp-tab"><thead><tr><th></th><th>${T('Club','Equipo')}</th><th></th><th>${T('P','PJ')}</th><th>${T('GD','DG')}</th><th>Pts</th></tr></thead><tbody>${rows(N.tab.slice(0,10))}</tbody></table><details class="pp-more"><summary>${T('The whole table','Ver la tabla completa')}</summary><table class="pp-tab"><tbody>${rows(N.tab.slice(10),10)}</tbody></table></details>`;
  const pool=[...N.xi], out=q=>{ const i=pool.findIndex(x=>x.role===q); return i<0?null:pool.splice(i,1)[0] };
  const pitch=N.xi.length&&N.res.filter(g=>!g.f).length>=4&&`<div class="pp-xi">${[['WG','ST','WG'],['MF','MF','MF'],['FB','CB','CB','FB'],['GK']].map(l=>`<div>${l.map(out).filter(Boolean).map(x=>`<span>${Art.crest(x.c)}<b>${esc(x.n)}</b><small class="num">${dec(x.r)}</small></span>`).join('')}</div>`).join('')}</div>`;
  const gol=(p.gol||[]).filter(q=>q[2]>1).slice(0,8), few=p.pairs.filter(q=>q.w>0).slice(0,p.ko?8:5), more=p.pairs.filter(q=>!few.includes(q)), H=p.cover.h, hs=size(H,w-34,H.length<=14?104:84);
  el.innerHTML=`<div class="pp"><header class="pp-top"><h1>${esc(B.name)}</h1><p><span>${esc(B.sub)}</span><span>${cup(L)} ${L.year}</span><span>${when(L)}</span></p></header>
  <section class="pp-cover">${Art.stand(p.cover.x.c)}<div class="pp-shade"></div><div class="pp-big"><p class="pp-kick">${esc(p.cover.kick)}</p><h2 style="font-size:${hs}px">${esc(H)}</h2></div></section>
  <div class="pp-lead">${score(p.cover.x.g)}<p>${keep(p.cover.p)}</p></div>
  ${p.others.length?`<section class="pp-also">${p.others.map(q=>`<article>${Art.crest(q.x.c)}<div><h3>${esc(q.h)}</h3><p>${club(q.x.g.h)} ${q.x.g.s[0]}-${q.x.g.s[1]} ${club(q.x.g.a)}${q.x.g.p?` (${q.x.g.p[0]}-${q.x.g.p[1]} ${T('pens','pen.')})`:''}</p></div></article>`).join('')}</section>`:''}
  <div class="pp-body">
  ${sec(p.last?lab.champ:lab.big,p.giants.map(story).join(''))}
  ${sec(p.last?'':p.ko?lab.ko:lab.race,p.last?'':`<div class="pp-text">${p.race.map(t=>`<p>${esc(t)}</p>`).join('')}</div>${p.chase.map(story).join('')}`)}
  ${table?sec(lab.table,table):''}
  ${sec(lab.rest,p.rest.map(story).join(''))}
  ${gol.length?sec(lab.scorers,`<table class="pp-tab pp-gol"><tbody>${gol.map(q=>`<tr><td><span>${Art.crest(q[1])}${esc(q[0])}</span></td><td>${club(q[1])}</td><td><b>${q[2]}</b></td></tr>`).join('')}</tbody></table>`):''}
  ${pitch?sec(lab.xi,pitch):''}
  ${p.figures.length?sec(lab.figures,`<div class="pp-num">${p.figures.map(([n,t])=>`<div><b class="num">${n}</b><span>${esc(t)}</span></div>`).join('')}</div>`):''}
  ${p.pairs.length?sec(p.pairs[0].t?lab.next:lab.nextko,`<ul class="pp-next">${few.map(q=>`<li><b>${Art.crest(q.h)}${club(q.h)} ${T('v','vs.')} ${club(q.a)}${Art.crest(q.a)}</b>${q.t?`<p>${esc(q.t)}</p>`:''}</li>`).join('')}</ul>${more.length?`<p class="pp-fix">${more.map(q=>`<span>${club(q.h)} ${T('v','vs.')} ${club(q.a)}</span>`).join('')}</p>`:''}`):''}
  </div><footer class="pp-end"><button type="button" class="go" id="ppn">${button||T('Continue','Seguir')}</button></footer></div>`;
  el.querySelector('#ppn').onclick=onNext; el.scrollTop=0;
}
window.Paper={facts,next,order,compose,ready,card,open};
}
