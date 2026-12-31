// Ties everything together: the save file, the daily flow, and the simpler screens.
{
const {$,$$,esc}=U, {crest}=Art, view=$('#view'), nav=$('#nav');
const KEY='potrero-v2', OLD='potrero-striker-v1', LIVE=window.LIVE||null; // LIVE: the shared league (live.js), where the server keeps everything
let S=null, past={legend:0,careers:0}, meta={}, stamp=0, tab='today', busy=false, by='form', closeMatch=null;
// K: the coach's career, {n: careers started, C}. One life at a time: becoming a coach retires the player for good, so S and
// K.C are never both there, except in saves from before that rule, which are asked once (see choose).
// mode: 'coach' while coaching, or while reading the page that offers it
let K=null, mode='player'; try{ localStorage.removeItem('potrero-mode') }catch{}
// meta: draft = the body you were dealt, reroll = the day you used your reroll, seen = drills you have been taught

// While we try things out anyone may draw bodies without limit. Set to false for the real rule: one redraw a day.
const TESTING=!LIVE;

// ---------- save file ----------
const upgrade=s=>{ try{ return s&&s.v===1?Sim.migrate(s):s&&s.v===2?Sim.tidy(s):null }catch(e){ console.error(e); return null } };
function coachOf(d) { const k=d?.coach; return k&&k.n>0&&(!k.C||k.C.v===1&&Array.isArray(k.C.squad))?(k.C&&Coach.mend(k.C),k):null }
if(LIVE)meta=LIVE.kept.meta||{};
else try{
  const d=JSON.parse(localStorage.getItem(KEY)||localStorage.getItem(OLD)||'null');
  if(d){ S=upgrade(d.S); past=d.past||past; meta=d.meta||{}; K=coachOf(d); stamp=d.t||0; if(d.lang)Lang.set(d.lang) }
}catch{}
const blob=()=>({S,past,meta,...(K?{coach:K}:{})}), farK=k=>k?k.n*1e5+Coach.far(k.C):0;
function adoptCoach(d) { const k=coachOf(d); if(farK(k)<=farK(K)+1e-6)return false; if(mode==='coach')CoachUI.stop(); K=k; if(mode==='coach'){ if(!K.C)mode='player'; local(); render(); top_() } return true }
// How far a career has come. Between two copies the one further on wins, whatever the clocks say, so an old tab
// or a phone left open can never undo days played elsewhere.
const far=(s,p)=>(p?.careers||0)*1e6+(s?1+s.year*200+(s.half?100:0)+(s.phase==='retired'?90:s.phase==='window'?80:s.day+(s.phase==='playoff'?20+s.stage:0))+Math.min(.44,Object.values(s.cards||{}).reduce((n,h)=>n+(h?.length||1),0)/50)+(s.again?.01:0)+(s.live?.5:0):0);
let stopDrill=null;
function adopt(d,t) { // take over a copy that is further on; returns true when it did
  adoptCoach(d);
  const s=upgrade(d?.S), mine=far(S,past), theirs=far(s,d?.past); if(!d||d.S&&!s||theirs<mine||theirs===mine&&(!(t>stamp)||busy))return false;
  if(theirs===mine&&JSON.stringify({S:s,past:d.past,meta:d.meta})===JSON.stringify({S,past,meta}))return false;
  closeMatch?.close(); closeMatch=null; stopDrill?.stop(); stopDrill=null; if(mode==='player')view.classList.remove('full'); busy=false;
  S=s; past=d.past||past; meta=d.meta||{}; stamp=+t||Date.now(); tab='today'; local(); if(mode==='player'){ render(); top_() } return true;
}
const stored=()=>{ if(LIVE)return null; try{ return JSON.parse(localStorage.getItem(KEY)||'null') }catch{ return null } };
addEventListener('storage',e=>{ if(e.key===KEY&&e.newValue){ const d=stored(); d&&adopt(d,d.t) } });
const local=()=>{ if(LIVE)return LIVE.keep({meta,lang:Lang.code,pend:S?.pend?{...S.pend,night:LIVE.state?.W.night,uid:Group.id}:null}); try{ localStorage.setItem(KEY,JSON.stringify({...blob(),lang:Lang.code,t:stamp})) }catch{} };
const sync=()=>Group.sync(S,past,{t:stamp,json:JSON.stringify(blob())},K?.C);
const save=()=>{ if(LIVE)return local(); const d=stored(); if(d)adoptCoach(d); if(d&&far(d.S,d.past)>far(S,past)+1e-6&&adopt(d,d.t))return; stamp=Date.now(); local(); sync() };
const mates=()=>Group.joined?Group.friends().filter(f=>f.attrs):[]; // friends who can really appear in matches
const today_=()=>{ const d=new Date(); return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate() };

// ---------- small shared bits ----------
const half=h=>h?'Clausura':'Apertura';
const STAGE=()=>[T('Round of 16','Octavos'),T('Quarter-final','Cuartos'),T('Semi-final','Semifinal'),'Final'];
const T0=()=>{ const n=new Date(),d=new Date(n); d.setUTCHours(24,0,0,0); const s=Math.floor((LIVE?LIVE.left():d-n)/1000),p=x=>String(x).padStart(2,'0'); return p(Math.floor(s/3600))+':'+p(Math.floor(s/60)%60)+':'+p(s%60) }; // 21:00 in Buenos Aires = 00:00 UTC
setInterval(()=>{const e=$('#cd'); if(e)e.textContent=T0()},1000);
const dec=x=>{ const s=(+x).toFixed(1); return Lang.code==='es'?s.replace('.',','):s };
const top_=()=>{view.scrollTop=0};
const names=a=>a.map(f=>esc(f.name)).join(', ');
const ready=a=>a.map(f=>`${esc(f.name)} (${f.trained?T('has played','ya jugó'):T('has not played yet','todavía no jugó')})`).join(', ');
const here=club=>{ const f=Group.joined?Group.at(club):[]; return f.length?`, ${T('with','con')} ${names(f)}`:'' };
const icon=(d,w=38,c='#fff')=>`<svg viewBox="0 0 40 40" width="${w}" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${Drills[d].info.icon}</svg>`;

// where a drill decides plays in the match
const USED={run:['your runs in behind','tus piques'],control:['balls you receive with a rival on you','las que recibís marcado'],finish:['your shots','tus remates'],pass:['your key passes','tus pases clave'],cross:['your crosses','tus centros'],dribble:['your dribbles','tus gambetas'],header:['your headers','tus cabezazos'],tackle:['your tackles','tus quites'],intercept:['passes you try to cut out','los pases que intentás cortar'],saves:['shots at your goal','los remates a tu arco'],claim:['high balls in your box','las pelotas altas en tu área'],block:['shots and crosses you block','los remates y centros que tapás'],mark:['runs you track','los piques que seguís'],rondo:['how many of your simple passes arrive','cuántos de tus pases simples llegan'],physical:['every situation you did not play today, at three quarters of the score','todas las situaciones que hoy no jugaste, a tres cuartos del puntaje']};
const cards=h=>h&&h.length?`<span class="hand">${h.map(x=>`<b class="num ${x==null?'':x>=75?'hi':x<40?'lo':''}">${x??'?'}</b>`).join('')}</span>`:'';
const trains=d=>(TRAINS[d]||[]).map(k=>T(...SKILLS[k])).join(', ');
const sit=(d,i)=>{ const s=SITS[d][i]; return {n:T(s[0],s[1]),t:T(s[2],s[3])} };

// a button that asks once before doing it, and forgets the question after a few seconds
const twice=(b,ask,go)=>{ const was=b.textContent; let t=0; const reset=()=>{clearTimeout(t);t=0;b.textContent=was}; b.onclick=()=>{ if(t){reset();return go()} b.textContent=ask; t=setTimeout(reset,5000) } };
// a hurried double tap must not press the next screen's button, which sits in the same place
let tap={t:-1e9,x:0,y:0}; document.addEventListener('click',e=>{ if(!e.detail)return; const n=performance.now(), same=n-tap.t<380&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<30; tap={t:n,x:e.clientX,y:e.clientY}; if(same&&!e.target.closest('input,select,label')){e.stopPropagation();e.preventDefault()} },true);

// ---------- screens ----------
function render() {
  if(LIVE&&!busy&&!CoachUI.busy&&LIVE.cover())return;
  if(K?.C){ if(S?.phase==='retired'){ K.C.played=hangUp(); save() } if(S)return choose(); mode='coach' }
  if(mode==='coach')return CoachUI.show(desk);
  document.documentElement.lang=Lang.code; nav.hidden=!S||busy; if(busy)return;
  if(!S)return onboarding();
  if(S.live)return matchDay(true);
  nav.innerHTML=[['today',T('Today','Hoy')],['squad',T('Squad','Plantel')],['table',S.phase==='playoff'?'Playoffs':T('Table','Tabla')],['group',LIVE?T('People','Gente'):T('Friends','Amigos')],['me',T('Me','Yo')]].map(([k,n])=>`<button type="button" data-t="${k}" ${tab===k?'aria-current="page"':''}>${n}</button>`).join('');
  $$('button',nav).forEach(b=>b.onclick=()=>{tab=b.dataset.t;top_();render()});
  ({today:S.phase==='window'?market:S.phase==='retired'?retired:today,squad,table,group:LIVE?()=>LIVE.league(view):group,me})[tab]();
}
const setLang=()=>{ Lang.set(Lang.code==='es'?'en':'es'); save(); };
function setMode(m) { mode=m; view.classList.remove('full'); tab='today'; render(); top_() }
// The player's last act: his points stay in the all-time count, and the coach remembers who he was.
function hangUp() { if(!S)return null; const c=S.career, p={age:S.age,year:S.year,num:S.num,club:S.club,apps:c.apps,goals:c.goals,titles:c.titles.length}; past={legend:past.legend+c.legend,careers:past.careers+1}; delete meta.draft; S=null; return p }
// Same person, same day: neither his age nor the year changes, because everybody in the league lives in the same year.
function hire({name,fav}) { if(LIVE)return LIVE.act('hire',{name,fav}); const p=hangUp(); K={n:(K?.n||0)+1,C:Coach.create({name,fav,year:p?.year,played:p})}; mode='coach'; save(); render(); top_() }
function quitCoach() { if(LIVE){ mode='player'; return LIVE.act('quit') } K={n:K.n+1,C:null}; mode='player'; save(); render(); top_() }
// saves from when both careers could go on side by side
function choose() {
  mode='player'; nav.hidden=true; const C=K.C, c=S.career;
  view.innerHTML=`<div class="pad stack"><h1>${T('Player or coach?','¿Jugador o técnico?')}</h1><p>${T('You can no longer be both. Once you coach, your playing days are over. Choose which career goes on; the other one ends.','Ya no se puede ser las dos cosas. Cuando dirigís, se termina tu carrera de jugador. Elegí cuál sigue; la otra se termina.')}</p>
  <div class="note stack"><h2>${T('Player','Jugador')}</h2><p>${esc(S.name)}, ${S.age} ${T('years old','años')}, ${esc(CLUB[S.club].name)}. ${c.apps} ${T('matches','partidos')}, ${c.goals} ${T('goals','goles')}.</p><button type="button" class="go" id="kp">${T('Keep playing','Seguir jugando')}</button></div>
  <div class="note stack"><h2>${T('Coach','Técnico')}</h2><p>${esc(C.name)}${C.club?', '+esc(CLUB[C.club].name):''}. ${T('Rating','Puntaje')} ${C.rating}, ${C.career.games} ${T('matches','partidos')}, ${C.career.titles.length} ${T('titles','títulos')}.</p><button type="button" class="go" id="kc">${T('Keep coaching','Seguir dirigiendo')}</button></div></div>`;
  twice($('#kp'),T('Tap again. The coach’s career ends.','Tocá de nuevo. Termina la de técnico.'),quitCoach); twice($('#kc'),T('Tap again. The player retires.','Tocá de nuevo. El jugador se retira.'),()=>{ C.played=hangUp(); mode='coach'; save(); render(); top_() });
}
const desk={paper:()=>paperCard(),paperOn:()=>paperOn(),read:go=>read(go),get view(){return view},get nav(){return nav},get store(){return K},hire,quit(){CoachUI.stop();quitCoach()},get group(){return Group},get me(){return S},live:LIVE,clock:T0,save(){ LIVE?LIVE.flush(K.C):save() },quiet(){local()},lang(){setLang()},leave(){CoachUI.stop();setMode('player')},tableHTML,stage:i=>STAGE()[i],mute(m){meta.muted=m;save()}};

function onboarding() {
  if(LIVE){ const P=LIVE.state.me, day=()=>new Date(LIVE.now()-108e5).toISOString().slice(0,10), draw=n=>Player.draw(U.rng(U.hash(P.uid,'body',n))); let n=P.draft?.n||0;
    Screens.onboarding(view,{draft:draw(n),clubs:CLUBS,canReroll:P.draft?.day!==day(),free:false,young:!!P.early,wait:P.left===LIVE.state.W.night,rerollText:T('You already used today\'s reroll. A new one tomorrow.','Ya usaste el cambio de hoy. Mañana tenés otro.'),onLang:setLang,onCoach:()=>setMode('coach'),
      onReroll(){ LIVE.act('reroll',{},true); return draw(++n) },onDone(x){ tab='today'; LIVE.act('sign',x) }}); return top_() }
  if(!meta.draft){ meta.draft=Player.draw(U.rng((Math.random()*2**32)>>>0)); local() }
  Screens.onboarding(view,{ draft:meta.draft, clubs:CLUBS, canReroll:TESTING||meta.reroll!==today_(), free:TESTING,
    rerollText:T('You already used today\'s reroll. A new one tomorrow.','Ya usaste el cambio de hoy. Mañana tenés otro.'),
    onReroll(){ if(!TESTING&&meta.reroll===today_())return null; meta.reroll=today_(); meta.draft=Player.draw(U.rng((Math.random()*2**32)>>>0)); save(); return meta.draft },
    onLang:setLang, onCoach:()=>setMode('coach'),
    onDone({name,num,fav,role,age}){ S=Sim.newCareer({name:name||'Pibe',num:num||'9',fav,draft:meta.draft,role,age}); tab='today'; save(); render(); top_() } });
  top_();
}
// Dropping a career keeps the same body: otherwise quitting would be a free reroll. Retiring earns a new draw.
function endCareer(finished) { if(LIVE){ tab='today'; return LIVE.act('quit') } past={legend:past.legend+S.career.legend,careers:past.careers+1}; if(finished||TESTING)delete meta.draft; S=null; tab='today'; save(); render(); top_() }

function today() {
  const [h,a]=Sim.nextMatch(S), opp=h===S.club?a:h, all=Sim.slots(S), left=all.filter(s=>s.score==null).length, done=all.length-left, phys=S.cards?.physical, again=!S.again;
  const sel=Sim.selection(S,mates()), foes=mates().filter(f=>f.club===opp), pals=mates().filter(f=>f.club===S.club);
  const boss=LIVE?.boss(S.club); if(boss)Object.assign(sel,{start:false,headline:T(`${boss.name} is your coach`,`${boss.name} es tu técnico`),why:T('A real person picks the eleven here. Play your situations and the match well to convince them.','Acá los once los elige una persona. Jugá bien tus situaciones y el partido para convencerla.')});
  const D=ROLES[S.role].day, chip=s=>`<b class="num ${s.score==null?'todo':s.score>=75?'hi':s.score<40?'lo':''}">${s.score??'–'}</b>`;
  const row=d=>{ const l=all.filter(s=>s.d===d), n=l.filter(s=>s.score!=null).length; return `<button class="drill slim" type="button" data-d="${d}"><i style="background:${TINT[d]}">${icon(d,28)}</i><div><b>${Drills[d].info.name()}</b><span>${l.map(s=>sit(d,s.sit).n).join(', ')}</span></div><span class="hand">${n&&S.cards?.[d]?.length>l.length?S.cards[d].map(x=>chip({score:x||0})).join(''):l.map(chip).join('')}</span></button>` };
  const two=Object.keys(D).filter(d=>D[d]>1), one=Object.keys(D).filter(d=>D[d]===1);
  const ran=runs().length, physRow=`<button class="drill physical" type="button" data-d="physical"><i style="background:${TINT.physical}">${icon('physical')}</i><div><b>${Drills.physical.info.name()}</b><span>${phys?(ran>1?cards(runs()):'')+(ran<RUNS?T(` Not happy? Run again, it averages. ${RUNS-ran} left.`,` ¿No te gusta? Otra vuelta y se promedia. ${RUNS-ran===1?'Queda 1':`Quedan ${RUNS-ran}`}.`):''):T('The only training. Covers every situation you do not play, at 75%. No growth.','El único entrenamiento. Cubre todas las situaciones que no juegues, al 75%. No suma nivel.')}</span></div><strong class="num ${phys?'':'play'}">${phys?mean(phys):T('Train','Entrenar')}</strong></button>`;
  const amist=LIVE&&S.phase==='playoff'&&!S.bracket.includes(S.club), when=amist?T('Friendly','Amistoso'):S.phase==='playoff'?STAGE()[S.stage]:T('Matchday ','Fecha ')+(S.day+1)+T(' of ',' de ')+Sim.MATCHDAYS;
  const chance=!done?'':again?`<p class="note chance"><b>${T('You have one second chance today.','Hoy tenés una segunda oportunidad.')}</b> ${T('Tap a situation you have played to do it again. The new score replaces the old one, even if it is worse.','Tocá una situación ya jugada para repetirla. El puntaje nuevo reemplaza al viejo, aunque sea peor.')}</p>`
    :`<p class="note chance"><b>${T('Second chance used.','Segunda oportunidad usada.')}</b> ${Drills[S.again.d].info.name()}: ${T('from','de')} ${S.again.was??0} ${T('to','a')} ${S.cards?.[S.again.d]?.[S.again.k]??0}.</p>`;
  const main=left?['pd',done?T(`Go on with your day (${left} left)`,`Seguir el día (${left===1?'falta 1':'faltan '+left})`):T('Play the day','Jugar el día')]:!phys?['nx',T('Physical: cover the rest','Físico: cubrí el resto')]:LIVE?null:['go',T('Play the match','Jugar el partido')];
  view.innerHTML=`<div class="hero short">${S.phase==='playoff'&&S.stage>1&&!amist?Art.photo('cup'):Art.home(h)}<div class="top"><span>${half(S.half)} ${S.year}<br>${when}<br>${S.age} ${T('years old','años')}</span></div>${Art.card(S.club,S.name,S.num,esc(CLUB[S.club].name),S.body)}</div>
  <div class="fix">${crest(opp)}<div><h2>${esc(CLUB[opp].name)}</h2><p>${S.phase==='playoff'&&S.stage>1&&!amist?T('Neutral ground','Cancha neutral'):h===S.club?T('At home','De local'):T('Away','De visitante')}</p></div><div class="r"><span class="num" id="cd">${T0()}</span><p>${T('to 21:00, Buenos Aires','para las 21, Buenos Aires')}</p></div></div>
  ${foes.length||pals.length?`<div class="duel">${foes.length?`<b>${T('Against ','Contra ')}${ready(foes)}.</b> `:''}${pals.length?`${T('On your side: ','De tu lado: ')}${ready(pals)}.`:''}</div>`:''}
  <div class="pad stack">${paperCard()}<button class="pick ${sel.start?'in':'out'}" id="pk" type="button"><b>${esc(sel.headline)}</b><span>${esc(sel.why||'')}</span></button>
  <h2>${!left&&phys?T('All done. Ready for tonight.','Todo hecho. Listo para la noche.'):!left?T('All your situations are played','Ya jugaste todas tus situaciones'):done?T(`Your day: ${done} of ${all.length}`,`Tu día: ${done} de ${all.length}`):T(`Your day: ${all.length} situations`,`Tu día: ${all.length} situaciones`)}</h2>
  ${done?'':`<p>${T('One after the other, one attempt each. You can stop and go on later.','Una atrás de la otra, un intento cada una. Podés parar y seguir más tarde.')}</p>`}
  ${chance}${!left?physRow:''}
  <h3>${T('Recommended, two different ones','Recomendadas, dos distintas')}</h3>${two.map(row).join('')}
  <h3>${T('The rest, one each','El resto, una de cada una')}</h3>${one.map(row).join('')}
  ${left?`<h3>${T('Training, for everything else','Entrenamiento, para todo lo demás')}</h3>${physRow}`:''}
  ${!left&&phys||LIVE?'':`<button class="plain" id="go">${!left?T('Kick off without physical training','Ir al partido sin el físico'):done||phys?T('Kick off without finishing these','Ir al partido sin terminar'):T('Kick off without preparing','Ir al partido sin prepararte')}</button>`}
  <details class="more"><summary>${T('How it counts tonight','Cómo cuenta esta noche')}</summary><p>${T('Each score is a card for tonight: your first shot uses your first finishing score, the second uses the second. After that, one of them at random. What you do not play uses your physical score, at three quarters, and without it 0 to 50 by luck. The short pass is different: its score is how many of your simple passes arrive. In the match your level and the situation are added to the card, so a total can go over 100.','Cada puntaje es una carta para esta noche: tu primer remate usa tu primer puntaje de definición, el segundo usa el segundo. Después, uno de los dos al azar. Lo que no juegues usa tu puntaje físico, a tres cuartos y, sin él, es 0 a 50 al azar. El pase corto es distinto: su puntaje es cuántos de tus pases simples llegan. En el partido, a la carta se le suman tu nivel y la situación, por eso un total puede pasar de 100.')}</p></details>
  <p class="sub">${LIVE?T('The match starts at 21:00, Buenos Aires time, for everybody at once. Be here to give instructions. If you are not, your player plays anyway.','El partido empieza a las 21, hora de Buenos Aires, para todos a la vez. Si estás, le das instrucciones. Si no, tu jugador juega igual.'):T('Prototype: the match does not wait for 21:00. It lasts about 10 minutes, or speed it up.','Prototipo: el partido no espera a las 21. Dura unos 10 minutos, o aceleralo.')}</p></div>
  <div class="next">${main?`<button class="go" id="${main[0]}">${main[1]}</button>`:`<p class="lv-ready">${T('All set. See you at 21:00.','Todo listo. Nos vemos a las 21.')}</p>`}</div>`;
  paperOn(); const nx=$('#nx'), pd=$('#pd'), go=$('#go'); if(nx)nx.onclick=()=>brief('physical'); if(pd)pd.onclick=nextOne;
  $$('[data-d]').forEach(b=>b.onclick=()=>{ const d=b.dataset.d, l=all.filter(s=>s.d===d), s=l.find(s=>s.score==null); s?brief(d,s):l.length?played(d):brief(d) }); $('#pk').onclick=()=>{tab='squad';render();top_()};
  if(go)go.onclick=()=>{ const o=stored(); if(o&&far(o.S,o.past)>far(S,past)+1e-6&&adopt(o,o.t))return; Sim.kickoff(S,mates()); S.live.startedAt=Date.now(); S.live.log=S.live.log||[]; save(); matchDay(false) };
}

// ---------- a scored attempt ----------
const mean=reps=>Math.round(U.avg(reps.map(x=>x||0)));
// The physical is one number: a single run is enough, up to two more are allowed, and it is the average of the runs made.
const RUNS=3, runs=()=>!S.cards?.physical?[]:S.tries?.length?S.tries:S.cards.physical.map(x=>x||0);
// o: {k: which attempt of the day at d, again: the second chance}. The physical has none: reps are all its runs so far.
function bank(d,reps,o={}) {
  delete S.pend; if(d==='physical'){ if(reps.length<=runs().length)return false; S.tries=reps=reps.map(x=>x||0).slice(0,RUNS); S.cards={...(S.cards||{}),physical:[mean(reps)]} }
  else if(!Sim.score(S,d,o.k||0,reps[0]||0,!!o.again))return false;
  S.deck={at:Date.now(),c:Sim.cardsOf(S)}; if(LIVE){ local(); LIVE.act('train',d==='physical'?{d,reps}:{d,k:o.k||0,again:!!o.again,reps:[reps[0]||0]},true) } return true;
}
// closed after an attempt was over and before it was written down
function late(p) { if(p&&Drills[p.d]&&p.s?.length)bank(p.d,p.s,{k:p.k??S.cards?.[p.d]?.length??0,again:p.again}); if(S)delete S.pend; local() }
const home=()=>{ nextOne.warm=false; busy=false; render(); top_() };
// "Play the day": the next one that is missing, straight away, until there are none
function nextOne() { const s=Sim.slots(S).find(s=>s.score==null); s?brief(s.d,s,true):home() }

const teams=()=>{ const [h,a]=Sim.nextMatch(S), my=CLUB[S.club], opp=CLUB[h===S.club?a:h]; return {h,my,opp:opp.c1===my.c1?{c1:'#17212b',c2:'#f6b40e'}:opp} };
const levelAt=d=>TRAINS[d]?S.attrs[TRAINS[d][0]]:Sim.overall(S);
const paint=(d,title,html,big)=>{ busy=true; nav.hidden=true; const phys=d==='physical'; view.innerHTML=phys?`<div class="shot">${Art.photo(d)}</div><div class="pad stack briefing">${html}</div>`
  :`<div class="hero sit ${big?'':'short'}">${Art.stand(teams().h)}${Art.jersey(S.club,S.name,S.num,440)}<div class="sit-name"><small>${Drills[d].info.name()}</small><h1>${title}</h1></div></div><div class="pad stack briefing">${html}</div>`; top_() };

// a situation I have already played: use the second chance on it, or just practise
function played(d) {
  const l=Sim.slots(S).filter(s=>s.d===d), can=!S.again&&S.cards?.[d]?.length<=l.length;
  paint(d,can?T('Second chance','Segunda oportunidad'):T('Practice','Práctica'),`<h2>${can?T('Do you want your second chance here?','¿Usás acá tu segunda oportunidad?'):T('Already played today','Hoy ya la jugaste')}</h2><p>${can?T('There is one a day. The new score replaces the old one, even if it is worse.','Hay una sola por día. El puntaje nuevo reemplaza al viejo, aunque sea peor.'):T('Your scores for tonight stay as they are. You can practise, with no score.','Tus puntajes para esta noche quedan como están. Podés practicar, sin puntaje.')}</p>
  ${can?l.map(s=>`<button class="go" type="button" data-again="${s.k}">${sit(d,s.sit).n} <span class="had num">${s.score}</span></button>`).join(''):''}<button class="plain" id="pr">${T('Practise, no score','Practicar, sin puntaje')}</button><button class="plain" id="b">${T('Back','Volver')}</button>`);
  $$("[data-again]").forEach(b=>b.onclick=()=>brief(d,{...l[b.dataset.again],again:true},false,true)); $('#pr').onclick=()=>brief(d,l[0],false,false,true); $('#b').onclick=home;
}

// ---------- drills: brief, demo, guided try, then the one that counts ----------
// s: one of Sim.slots (none for the physical). chain: "play the day", no stops in between except for a game he does not know yet.
// now: straight to the attempt. drill: straight to practice.
function brief(d,s,chain,now,drill) {
  const f=Drills[d].info, core=!!s, phys=!core, again=!!s?.again, had=phys&&runs().length<RUNS?runs():[], seen=meta.seen?.[d], si=core?sit(d,s.sit):{n:f.name()}, k=s?.k;
  let official=core?again||s.score==null:runs().length<RUNS; // false from the moment it has counted
  busy=true; nav.hidden=true;
  const {my,opp}=teams(), mine=levelAt(d), level=U.clamp((mine-45)/50,0,1), quick=Math.round((Engine.faster(d,level)-1)*100), own=d==='rondo'||phys; // the better you are at it, the quicker everything moves
  const card=(html,big)=>paint(d,si.n,html,big);
  const play=(mode,onDone,prev=[])=>{ const all=core?Sim.slots(S):null, at=core?all.findIndex(x=>x.d===d&&x.k===k):0, first=!chain||!nextOne.warm; let over=null; if(mode==='real')nextOne.warm=true;
    stopDrill=Engine.play(d,{mode,prev,sit:core?s.sit:0,level,foot:S.body.foot,kit:my,rival:opp,...(core?{title:mode==='real'?[`${f.name()}${chain?`, ${at+1} ${T('of','de')} ${all.length}`:''}`,si.n]:null,row:mode==='real'?{scores:all.map((x,i)=>i===at?null:x.score),at}:null,step:mode==='real'?s.step:null,wait:first?3:2.2}:{}),
      onRep:l=>{ if(official&&mode==='real'){ over=l; S.pend=core?{d,k,again,s:l}:{d,s:[...prev,...l]}; local() } },
      onQuit:st=>{ if(mode==='demo')return onDone(); if(mode!=='real')return seen||mode==='practice'?back():brief(d,s,chain);
        if(over)return onDone(0,over,true); if(phys){ const got=Engine.rt.g.leave?.(); return got==null?brief(d):onDone(got,[got]) }
        st==='live'?onDone(0,[0],true):back() },onDone}) };
  const back=home;
  // practice: the same situation at the same speed, as often as I like, and nobody writes it down
  const practice=()=>play('practice',(avg,reps)=>{ const good=(reps||[]).filter(x=>x>=50).length; card(`<h2>${phys||!reps?T('That was practice','Eso fue práctica'):T(`${good} of ${reps.length} came off`,`Te ${good===1?'salió':'salieron'} ${good} de ${reps.length}`)}</h2><p>${T('Practice: no score and nothing counted. Do it as often as you like.','Práctica: sin puntaje y sin que cuente. Hacelo las veces que quieras.')}</p>${official&&(phys||s.score==null)?`<button class="go" id="s">${T('Now play it for real','Ahora jugala en serio')}</button>`:''}<button class="${official?'plain':'go'}" id="pr">${T('Practise again','Practicar de nuevo')}</button><button class="plain" id="b">${T('Back','Volver')}</button>`); const go=$('#s'); if(go)go.onclick=real; $('#pr').onclick=practice; $('#b').onclick=back });
  const real=()=>{ if(!official)return practice(); const prev=phys?runs():[]; play('real',(avg,reps,left)=>{ if(phys){ const all=[...prev,...reps]; return ran(mean(all),all) } scored(reps[0]||0,left) },prev) };
  const scored=(x,left)=>{ const was=again?S.cards?.[d]?.[k]:null; official=false; bank(d,[x],{k,again}); save(); if(chain&&!left)return nextOne();
    const rest=Sim.slots(S).filter(q=>q.score==null).length, l=S.cards?.[d]||[];
    card(`<h2>${again?T('Second chance','Segunda oportunidad'):f.name()}</h2><div class="num big">${again?`<small>${was}</small> ${x}`:x}</div><p>${left&&!x?T('You left halfway, so this one is a 0.','Saliste a mitad de camino, así que esta vale 0.')+(S.again?'':' '+T('You can still use your second chance on it.','Todavía podés usar tu segunda oportunidad acá.'))+' ':''}${d==='rondo'?T(`${Math.max(50,x)}% of your simple passes will arrive tonight`,`Esta noche llega el ${Math.max(50,x)}% de tus pases simples`)+(x<50?T(' (50% is the minimum)',' (50% es el mínimo)'):'')+'.':T(`Tonight it is ${l.length>1?'one of your cards':'your card'} for `,`Esta noche es ${l.length>1?'una de tus cartas':'tu carta'} para `)+T(...USED[d])+'.'} ${T('It also improves ','También mejora ')}${trains(d).toLowerCase()}.</p>
    <button class="go" id="n">${rest&&!again?T(`Go on with your day (${rest} left)`,`Seguir el día (${rest===1?'falta 1':'faltan '+rest})`):T('Done','Listo')}</button>${rest&&!again?`<button class="plain" id="b">${T('Enough for now','Por ahora, listo')}</button>`:''}`);
    $('#n').onclick=rest&&!again?nextOne:back; const b=$('#b'); if(b)b.onclick=back };
  const ran=(avg,reps)=>{ const counts=official; if(counts){ bank(d,reps); save() } const more=counts?RUNS-reps.length:0;
    card(`<h2>${f.name()}</h2><div class="num big">${avg}</div>${reps.length<2?'':`<div class="odds" style="grid-template-columns:repeat(${reps.length},1fr)">${reps.map(r=>`<div><span class="num">${r??'?'}</span></div>`).join('')}</div>`}<p>${reps.length>1?T(`The average of your ${reps.length} runs. `,`El promedio de tus ${reps.length} vueltas. `):''}${T(`Tonight, every situation you did not play starts from ${Math.round(avg*.75)}, three quarters of this score.`,`Esta noche, cada situación que no jugaste arranca con ${Math.round(avg*.75)}, tres cuartos de este puntaje.`)}</p><button class="go" id="n">${T('Done','Listo')}</button><button class="plain" id="p">${more>0?T(`Run again and average it (${more} left)`,`Otra vuelta y se promedia (${more===1?'queda 1':`quedan ${more}`})`):T('Practise it, no score','Practicar, sin puntaje')}</button>`);
    $('#n').onclick=back; $('#p').onclick=more>0?real:practice; if(more<=0)official=false };
  const gate=()=>{ meta.seen={...meta.seen,[d]:1}; save(); // after learning, a clear stop before the one that counts
    card(`<h2>${official?T('Now the real one','Ahora va en serio'):T('Your turn','Te toca')}</h2><p>${!official?T('Practice, no score.','Práctica, sin puntaje.'):phys?T('One run at full speed. It counts for tonight. If you leave halfway, it counts as far as you got.','Una vuelta a velocidad normal. Cuenta para esta noche. Si salís antes, cuenta hasta donde llegaste.'):T('One attempt at full speed, and it counts for tonight. If you leave halfway, it is a 0.','Un intento a velocidad normal, y cuenta para esta noche. Si salís a la mitad, vale 0.')} ${T('A 3-2-1 countdown starts it.','Arranca con una cuenta 3-2-1.')}</p><button class="go" id="s">${phys||!official?T('Start','Empezar'):T('Play it, it counts','Jugala, cuenta')}</button>${official?`<button class="plain" id="pr">${T('Practise first, no score','Practicar antes, sin puntaje')}</button>`:''}<button class="plain" id="t">${T('One more slow try','Otra prueba lenta')}</button><button class="plain" id="b">${T('Back','Volver')}</button>`);
    nextOne.warm=false; $('#s').onclick=real; const pr=$('#pr'); if(pr)pr.onclick=practice; $('#t').onclick=()=>play('try',gate); $('#b').onclick=back };
  if(drill)return practice(); if(now||chain&&seen)return real();
  const steps=`<ol class="steps">${f.steps().map(s=>`<li>${s}</li>`).join('')}</ol>`, learn=()=>play('demo',()=>play('try',gate));
  card(`${phys?`<h1>${f.name()}</h1>`:`<p class="sit-story">${si.t}</p>`}<p${phys?'':' class="sub"'}>${T('Decides ','Define ')}${T(...USED[d])}.${core?T(' Improves ',' Mejora ')+trains(d).toLowerCase()+'.':''}</p>${seen&&!phys?'':steps}<p class="sub last">${had.length?T(`You have ${mean(had)}. Run again and your score is the average of all your runs. ${RUNS-had.length} left today.`,`Tenés ${mean(had)}. Si corrés de nuevo, tu puntaje es el promedio de todas tus vueltas. Te ${RUNS-had.length===1?'queda 1':`quedan ${RUNS-had.length}`} hoy.`):!official?T('Already played today, so this is practice: no score.','Hoy ya la jugaste, así que esto es práctica: sin puntaje.'):phys?T('One run is enough. If you are not happy with it, you can do up to two more, and your score is the average.','Con una vuelta alcanza. Si no te gusta, podés hacer hasta dos más y tu puntaje es el promedio.'):T('One attempt, and it counts.','Un intento, y cuenta.')}${quick>4?' '+T(`Your level here is ${Math.round(mine)}, so ${own?'it starts faster and the rivals or obstacles come sooner':`everything moves ${quick}% quicker`}. It gets harder as you improve.`,`Tu nivel acá es ${Math.round(mine)}: ${own?'arranca más rápido y todo se te viene antes':`todo se mueve ${quick}% más rápido`}. Se pone más difícil a medida que mejorás.`):''}</p>
    ${seen?`<button class="go" id="s">${phys?T('Start','Empezar'):official?T('Play it, it counts','Jugala, cuenta'):T('Practise, no score','Practicar, sin puntaje')}</button>${official?`<button class="plain" id="pr">${T('Practise first, no score','Practicar antes, sin puntaje')}</button>`:''}<button class="plain" id="l">${T('Show me again','Mostrame de nuevo')}</button>`:`<button class="go" id="l">${T('Show me how','Mostrame cómo')}</button><button class="plain" id="s">${T('Skip, start now','Saltar y empezar')}</button>`}<button class="plain" id="b">${T('Back','Volver')}</button>`,true);
  if(!phys)view.querySelector('.briefing').append(view.querySelector('.last')); // the small print goes under the buttons
  const pr=$('#pr'); if(pr)pr.onclick=practice; $('#s').onclick=seen?real:gate; $('#l').onclick=learn; $('#b').onclick=back;
}

// ---------- the newspaper of the last matchday ----------
const news=()=>LIVE?LIVE.news():(mode==='coach'?K?.C:S)?.paper;
function read(go) { const N=news(); if(LIVE)return LIVE.read(); if(!window.Paper||!Paper.ready(N))return go(); busy=true; nav.hidden=true; Paper.open(view,{N,me:'me',onNext(){ busy=false; go() }}); top_() }
const paperCard=()=>window.Paper?Paper.card(news()):'', paperOn=()=>{ const b=$('#pp'); if(b)b.onclick=()=>read(()=>{ busy=false; render(); top_() }) };

// ---------- match ----------
function matchDay(resumed) {
  busy=true; nav.hidden=true; const L=S.live, me=L.me||L.setup.home.players.concat(L.setup.home.bench,L.setup.away.players,L.setup.away.bench).find(p=>p.human)?.id;
  const benched=!L.setup.home.players.concat(L.setup.away.players).some(p=>p.id===me);
  // after a reload the match has gone on without you, at normal speed
  // and never goes back before what was already shown
  const startT=resumed?Math.max(L.seen||0,Math.min(Match.LENGTH,Math.max(0,(Date.now()-(L.startedAt||Date.now()))/1000*3))):0;
  view.innerHTML=''; view.classList.add('full'); top_();
  closeMatch=MatchView.open({ el:view, setup:L.setup, log:L.log||[], me, benched, startT, speeds:[1,2,4,'skip'],
    onOrder(e){ L.log.push(e); L.seen=Math.max(L.seen||0,e.t||0); save() },
    onDone(result){ closeMatch=null; view.classList.remove('full'); const report=Sim.fullTime(S,result); S.live=null; save(); view.innerHTML='';
      Screens.report(view,{S,report,friends:mates(),onNext(){ read(()=>{busy=false;tab='today';render();top_()}) }}); top_() } });
}

const mark=()=>{ const t=closeMatch?.peek?.().m?.t; if(S?.live&&t>(S.live.seen||0)+1){ S.live.seen=Math.floor(t*10)/10; local() } };
setInterval(mark,2000); addEventListener('pagehide',mark); addEventListener('visibilitychange',mark);

function squad() { const f=mates(); Screens.squad(view,{S,rows:Sim.squad(S,f),selection:S.phase==='window'||S.phase==='retired'?null:Sim.selection(S,f),friends:f}) }
function me() {
  Screens.player(view,{S,past,fit:Player.fit({body:S.body,attrs:S.attrs,caps:S.caps})});
  const box=document.createElement('div'); box.className='pad stack'; box.innerHTML=`${LIVE?LIVE.letterButton():''}<button class="${LIVE?'plain':'go alt'}" id="cm" type="button">${T('Become a coach','Hacerme técnico')}</button><button class="plain" id="sd" type="button"></button><button class="plain" id="lg" type="button">${T('Español','English')}</button><button class="plain" id="rs" type="button">${T('Drop this career and start again','Dejar esta carrera y empezar otra')}</button>${LIVE?`<button class="plain" id="lo" type="button">${T('Log out','Cerrar sesión')}</button>`:''}`; view.append(box); if(LIVE){ $('#lo').onclick=()=>LIVE.leave(); $('#fb').onclick=LIVE.letter }
  const snd=()=>{ const b=$('#sd'); if(b)b.textContent=Engine.Sound.muted?T('Turn sound on','Activar sonido'):T('Turn sound off','Silenciar') }; snd(); $('#sd').onclick=()=>{Engine.Sound.muted=meta.muted=!Engine.Sound.muted;save();snd()};
  $('#cm').onclick=()=>setMode('coach'); $('#lg').onclick=()=>{setLang();render()};
  twice($('#rs'),TESTING?T('Tap again. You will draw a new body.','Tocá de nuevo. Vas a sortear otro cuerpo.'):LIVE&&S.from?T('Tap again. Same body, starting at 17, from tomorrow.','Tocá de nuevo. Mismo cuerpo, desde los 17 y a partir de mañana.'):T('Tap again. You keep the same body.','Tocá de nuevo. Te queda el mismo cuerpo.'),()=>endCareer(false));
}
function market() {
  const s=S.summary, c=S.club;
  view.innerHTML=`<div class="hero short">${s.mine?Art.photo('title'):Art.home(s.champ)}<div class="top"><span>${half(S.half)} ${S.year}</span></div>${s.mine?Art.card(s.champ,S.name,S.num,esc(CLUB[s.champ].name),S.body):''}</div><div class="fix">${crest(s.champ)}<div><h2>${s.mine?T('Champions!','¡Campeones!'):esc(CLUB[s.champ].name)+T(' are champions',' campeón')}</h2><p>${T('You finished the table in place ','Terminaste la tabla en el puesto ')+s.pos}</p></div></div>
  <div class="pad stack"><div class="facts">${[[s.apps,T('Matches','Partidos')],[s.goals+' / '+(s.assists??0),T('Goals, assists','Goles, asist.')],[dec(s.avg||0),T('Avg rating','Promedio')],[dec(Sim.value(S))+'M',T('Value, US$','Valor, US$')]].map(([v,n])=>`<div><span class="num">${v}</span>${n}</div>`).join('')}</div>
  <h2>${S.sold?T('Your club is selling you','Tu club te vende'):T('Transfer window','Mercado de pases')}</h2><p>${S.sold==='idle'?T('You hardly showed up or played, so they are letting you go. Pick where you go.','Casi no apareciste ni jugaste, así que te dejan ir. Elegí adónde vas.'):S.sold?T('Poor ratings all tournament. Pick where you go.','Bajos puntajes todo el torneo. Elegí adónde vas.'):T('These clubs want you for the next tournament. A bigger club means a harder fight for your place.','Estos clubes te quieren para el próximo torneo. En un club más grande cuesta más ser titular.')}</p>
  ${S.offers.map(o=>`<div class="offer"><div class="shot">${Art.home(o.id)}${Art.kit(o.id)}</div>${crest(o.id)}<div><h3>${esc(CLUB[o.id].name)}</h3><span class="sub">US$ ${dec(o.fee)}M${o.id===S.fav?T(', your club',', tu club'):''}${here(o.id)}<br>${{starter:T("You would start","Serías titular"),rotation:T("You would fight for a place","Pelearías el puesto"),bench:T("Mostly on the bench at first","Al principio, casi siempre al banco")}[o.place]||""}</span></div><button type="button" data-c="${o.id}">${T('Sign','Firmar')}</button></div>`).join('')}
  ${LIVE?`<p class="sub">${T('Choose before 21:00. If you do not, you ','Elegí antes de las 21. Si no, ')}${S.sold?T('go to the first one.','vas al primero.'):T('stay where you are.','te quedás donde estás.')}</p>`:''}${S.sold?'':`<button class="plain" data-c="${c}">${T('Stay at ','Quedarme en ')+esc(CLUB[c].name)}${here(c)}</button>`}</div>`;
  $$('[data-c]').forEach(b=>b.onclick=()=>{ if(LIVE)return LIVE.act('club',{club:b.dataset.c}); Sim.transfer(S,b.dataset.c);save();render();top_()});
}
function table() { view.innerHTML=tableHTML(S); if(S.phase==='playoff')return; const mine=$('tr.me'); if(mine)view.scrollTop=Math.max(0,mine.offsetTop-view.clientHeight/2) }
function tableHTML(S) { // of either career
  if(S.phase==='playoff'){ const t=[]; for(let i=0;i<S.bracket.length;i+=2)t.push([S.bracket[i],S.bracket[i+1]]);
    return `<div class="pad stack"><h1>${STAGE()[S.stage]}</h1><p class="sub">${T('One match. Level after 90 goes to penalties.','Partido único. Si empatan, penales.')}</p><div class="ties">${t.map(p=>`<div class="tie ${p.includes(S.club)?'me':''}"><span>${crest(p[0])}${S.seed[p[0]]}. ${esc(CLUB[p[0]].name)}</span><em>v</em><span>${esc(CLUB[p[1]].name)} (${S.seed[p[1]]})${crest(p[1])}</span></div>`).join('')}</div></div>` }
  return `<div class="pad stack"><h1>${half(S.half)} ${S.year}</h1><p class="sub">${T('Top 16 go to the playoffs.','Los 16 primeros van a los playoffs.')}</p><table><thead><tr><th></th><th>${T('Club','Equipo')}</th><th>${T('P','PJ')}</th><th>${T('GD','DG')}</th><th>Pts</th></tr></thead><tbody>${Sim.standings(S).map((r,i)=>`<tr class="${r.id===S.club?'me':''} ${i===16?'cut':''}"><td>${i+1}</td><td><span>${crest(r.id)}${esc(CLUB[r.id].name)}</span></td><td>${r.pj}</td><td>${r.gf-r.gc}</td><td><b>${r.pts}</b></td></tr>`).join('')}</tbody></table></div>`;
}
function retired() {
  const c=S.career,k=Sim.rank(S),R=Sim.RANKS,top=k===R.length-1;
  view.innerHTML=`<div class="hero">${Art.home(S.club)}${Art.card(S.club,S.name,S.num,`${S.age} ${T('years old','años')}`,S.body)}</div><div class="pad stack"><h1>${top?T('You retire a legend','Te retirás como leyenda'):T('You hang up your boots','Colgás los botines')}</h1><p>${T('Final rank: ','Rango final: ')}<b>${T(R[k][1],R[k][2])}</b></p><div class="facts">${[[c.apps,T('Matches','Partidos')],[c.goals,T('Goals','Goles')],[c.titles.length,T('Titles','Títulos')],[c.legend,T('Points','Puntos')]].map(([v,n])=>`<div><span class="num">${v}</span>${n}</div>`).join('')}</div><button class="go" id="bc">${T('Become a coach','Hacerme técnico')}</button><button class="plain" id="ag">${T('Draw a new body and start over','Sortear otro cuerpo y empezar')}</button></div>`; $('#bc').onclick=()=>setMode('coach');
  $('#ag').onclick=()=>endCareer(true);
}

// ---------- friends ----------
function group() {
  view.innerHTML=`<div class="shot team">${Art.photo("potrero")}</div><div class="pad stack"><div><h1 id="gn"></h1><p class="sub">${T('Clubs come and go. This table stays with you through every transfer and every new career.','Los clubes van y vienen. Esta tabla te sigue en cada pase y en cada carrera nueva.')}</p></div>
  <div id="gs"></div><div class="seg" role="group">${[['form',T('Form','Momento')],['all',T('All time','Histórico')]].map(([k,n])=>`<button type="button" data-b="${k}">${n}</button>`).join('')}</div><p class="sub" id="gh"></p><div class="ranks" id="gr"></div>
  <div class="stack" id="gi"><h2>${T('Bring your friends','Sumá a tus amigos')}</h2><p>${T('Open Share on this page and invite each friend by email as an Editor. They need a Claude account. Editors can save their results here, and can also change the game itself, so invite people you trust.','Abrí Compartir en esta página e invitá a cada amigo por mail como Editor. Necesitan una cuenta de Claude. Los editores guardan sus resultados acá y también pueden modificar el juego, así que invitá a gente de confianza.')}</p>
  <form id="gf" hidden><label>${T('Group name','Nombre del grupo')}<span class="two"><input id="gname" maxlength="24" autocomplete="off"><button class="plain">${T('Save','Guardar')}</button></span></label></form>
  <button class="lang" id="gl" type="button" hidden>${T('Leave the group','Salir del grupo')}</button></div></div>`;
  $('#gname').value=Group.name; $$('[data-b]').forEach(b=>b.onclick=()=>{by=b.dataset.b;ranks()});
  $('#gf').onsubmit=e=>{e.preventDefault();Group.rename($('#gname').value)};
  twice($('#gl'),T('Tap again to remove your row','Tocá de nuevo para borrar tu fila'),()=>Group.leave());
  ranks();
}
function ranks() { // repaints only the live parts, never the name field
  if(!$('#gr'))return; const g=Group, ok=g.state==='ready'; $('#gn').textContent=g.name||T('Your group','Tu grupo');
  $$('[data-b]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.b===by));
  $('#gi').hidden=!ok; $('.seg').hidden=!ok&&!g.rows.length; $('#gf').hidden=!g.canEdit; $('#gl').hidden=!g.joined; const box=$('#gs');
  if(ok&&!g.joined&&g.canWrite!==false){ if(!$('#gj')){ box.innerHTML=`<div class="stack note"><p>${T('Join to appear in the ranking and meet your friends in the league, as teammates, rivals or competition for your place. Everyone with access to this page will see your shirt name, club, skills and results.','Sumate para aparecer en la tabla y cruzarte con tus amigos en la liga, como compañeros, rivales o competencia por el puesto. Todos los que tengan acceso a esta página van a ver tu nombre, club, habilidades y resultados.')}</p><button class="go" id="gj" type="button">${T('Join the group','Sumarme al grupo')}</button></div>`; $('#gj').onclick=()=>{Group.join(S,past);ranks()} } }
  else { const m=g.state==='loading'?T('Loading the group…','Cargando el grupo…'):g.state==='late'?T('Cannot reach the group yet. Still trying.','Todavía no se puede cargar el grupo. Seguimos intentando.'):g.state==='off'?T('This is the test version, for you alone. In the live league you play with your friends, with one table for everybody.','Esta es la versión de prueba, para vos solo. En la liga en vivo jugás con tus amigos, con una tabla para todos.'):g.canWrite===false||g.error==='readonly'?T('You can play, but your results are not saved to the group yet. Ask the owner to invite you as an Editor.','Podés jugar, pero tus resultados todavía no se guardan en el grupo. Pedile al dueño que te invite como Editor.'):g.error?T('Your last result did not save. It will retry after your next match.','No se guardó tu último resultado. Se reintenta después del próximo partido.'):''; box.innerHTML=m?`<p class="note">${m}</p>`:'' }
  const list=ok||g.rows.length?g.ranking(by):[]; $('#gh').textContent=!list.length?'':by==='form'?T('Average rating over the last 15 matches.','Puntaje promedio de los últimos 15 partidos.'):T('Legend points across all careers.','Puntos de leyenda de todas las carreras.');
  $('#gr').innerHTML=list.map((r,i)=>{ const mine=r.id===g.id, day=mine?0:Sim.meets(S,r.club), same=r.club===S.club, rel=mine?T('You','Vos'):same?(r.role===S.role?T('Fighting you for the same place','Pelea tu mismo puesto'):T('Teammate','Compañero de equipo')):day?T('Rival, you meet on matchday ','Rival, se cruzan en la fecha ')+day:'', vs=!mine&&S.versus?.[r.id], duels=vs?T(`Duels against you: you ${vs.w}, ${esc(r.name)} ${vs.l}`,`Duelos entre ustedes: vos ${vs.w}, ${esc(r.name)} ${vs.l}`):'';
    return `<div class="rank ${mine?'me':''}"><strong class="num">${i+1}</strong>${Art.jersey(r.club,r.name,r.num,150)}<div><h3>${esc(r.name)}</h3><span>${r.role?T(...ROLES[r.role].name)+', ':''}${esc(CLUB[r.club].name)}${rel?`<br>${rel}`:''}${duels?`<br>${duels}`:''}</span></div><div class="r"><strong class="num">${by==='form'?(r.form.length?dec(r.score):'–'):r.score}</strong><span>${by==='form'?r.fgoals+' '+T('goals','goles'):r.titles+' '+T('titles','títulos')}</span></div></div>` }).join('');
}
let crowd=''; // friends arriving or changing club can change who starts tonight
Group.onChange=()=>{ const now=JSON.stringify(mates().map(f=>[f.id,f.club,f.role,f.attrs,f.sharp,f.trained])), moved=now!==crowd; crowd=now;
  if(mode==='coach'||busy||!S||S.live)return; if(tab==='group')ranks(); else if(moved&&(tab==='today'&&S.phase!=='window'&&S.phase!=='retired'||tab==='squad')){ const y=view.scrollTop; render(); view.scrollTop=y } };
Group.onCloud=c=>{ let d=null; try{ d=c&&JSON.parse(c.json) }catch{} // first answer, and every later change from any device
  if(!(d&&adopt(d,+c.t))&&(!d||far(S,past)>far(d.S,d.past)||farK(K)>farK(coachOf(d))||stamp>+c.t))sync() };
if(S?.pend)late(S.pend);
Engine.Sound.muted=!!meta.muted;
// ---------- the shared league: a new state from the server ----------
function put(r,soft) {
  if(!r){ S=K=null; mode='player'; busy=false; tab='today'; Group.rows=[]; CoachUI.stop(); return render() }
  const {W,me:P}=r, W1=Object.fromEntries(['world','year','half','day','phase','stage','fixture','table','bracket','seed','friendly','drift','mates','usual','opens','gone','away'].map(k=>[k,W[k]])), had=K?.C;
  Group.rows=r.people; Group.id=P.uid; past=P.past||past; S=K=null;
  if(P.S){ const {window:w,retired:x,...me}=P.S; S={...W1,...me,shared:true,v:2,phase:x?'retired':w?'window':W.phase} }
  if(P.C){ const {step,...c}=P.C; K={n:1,C:{...W1,...c,shared:true,v:1,phase:step||W.phase,others:r.others||{},real:r.real||[],live:null}}; mode='coach' } else if(had)mode='player';
  const p=LIVE.kept.pend; if(p&&p.uid===P.uid&&p.night===W.night&&S&&!busy&&W.state==='open')late(p);
  if(r.match&&W.state==='live')halt(); if(busy||CoachUI.busy||soft&&(!r.match&&!P.report))return; render();
}
function halt() { stopDrill?.stop(); stopDrill=null; $('#stage').hidden=true; busy=false; CoachUI.stop() }
if(LIVE)window.addEventListener('DOMContentLoaded',()=>LIVE.start());
window.Game={put,halt,lang(){ setLang(); render() },coachReport:(rep,next)=>CoachUI.report(desk,rep,next),get busy(){return busy},get S(){return S},get K(){return K},get mode(){return mode},setMode,get meta(){return meta},render,save};
if(!LIVE)render();
Group.start();
}
