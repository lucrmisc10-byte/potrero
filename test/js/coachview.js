// Everything the coach sees outside the match. The rules are in coach.js; this file only draws them and passes on what is tapped.
// CoachUI.show(api): api = {view, nav, get store, hire({name,fav}), quit(), save(), leave(), lang(), tableHTML(C), stage(), me, group}
//   store = {n: coaching careers started, C: the career or null}
{
const {$,$$,esc}=U, {kit}=Art, S4=Match.SHAPES, ST=Match.STYLES, ALL=['433','442','4231','352'];
let api=null, C=null, tab='today', closeMatch=null, busy=false, want={role:'',can:true}, sheetFor=null;
const view=()=>api.view, nav=()=>api.nav, save=()=>api.save(), top_=()=>{ view().scrollTop=0 };

// ---------- words ----------
const loc=s=>Lang.code==='es'?String(s).replace('.',','):String(s), dec=(x,d=1)=>loc((+x).toFixed(d)), usd=x=>`US$ ${dec(x)}M`;
const ord=n=>{ const t=n%100, s=t>10&&t<14?'th':['th','st','nd','rd'][n%10]||'th'; return T(n+s,n+'º') };
const half=h=>h?'Clausura':'Apertura', role=r=>T(...ROLES[r].name), short=r=>T(...ROLES[r].short), club=id=>esc(CLUB[id].name), shape=s=>[...s].join('-'), style=s=>T(...ST[s].name);
const HOW={short:['Keep the ball on the ground. Needs passing and touch.','La pelota al piso. Necesita pase y control.'],press:['Win it back near their goal. Tires everybody. Needs stamina and tackling.','Recuperar cerca del arco rival. Cansa a todos. Necesita resistencia y quite.'],direct:['Forward early, over their heads. Needs pace and heading.','Adelante rápido, por arriba. Necesita velocidad y cabezazo.']};
const ARROW={up:['M12 3l9 10h-6v8H9v-8H3z','Trained well','Entrenó bien'],same:['M21 12L11 3v6H3v6h8v6z','Trained normally','Entrenó normal'],down:['M12 21l9-10h-6V3H9v8H3z','Trained badly','Entrenó mal'],none:['M4 10h16v4H4z','Did not train','No entrenó']};
const arrow=a=>`<i class="ar ${a}" role="img" aria-label="${T(ARROW[a][1],ARROW[a][2])}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ARROW[a][0]}" fill="currentColor"/></svg></i>`;
const today=p=>Coach.arrow(Coach.trained(C,p.id)), last5=p=>`<span class="last5">${Coach.lastFive(C,p.id).reverse().map(arrow).join('')}</span>`;
const left=p=>p.until-Squads.tour(C)+1, years=n=>n<=0?T('Contract over','Contrato vencido'):n===1?T('Last season','Última temporada'):T(`${n} seasons left`,`Le quedan ${n} temporadas`);
const hope=p=>['',T('Room to grow','Puede crecer'),T('Big promise','Gran promesa')][Coach.promise(p)];
const foot=p=>p.foot==='L'?T('left-footed','zurdo'):T('right-footed','derecho');
const playing=()=>C.phase==='league'||C.phase==='playoff', inWindow=()=>C.phase==='window';
// a button that asks once before doing it
const twice=(b,ask,go)=>{ const was=b.innerHTML; let t=0; b.onclick=()=>{ if(t){clearTimeout(t);return go()} b.textContent=ask; t=setTimeout(()=>{t=0;b.innerHTML=was},5000) } };
const page=html=>{ view().innerHTML=html };
const place=(p,i)=>Math.round(Coach.at(p,S4[C.shape][i]));

function show(a) { api=a; C=api.store?.C||null; render() }
function render() {
  C=api.store?.C||null; shut(); document.documentElement.lang=Lang.code; if(busy)return; const n=nav(); n.hidden=!C||!C.club||C.phase==='jobs';
  if(!C)return hello(); if(C.live)return match(true); if(C.phase==='jobs')return jobs();
  n.innerHTML=[['today',inWindow()?T('Season','Temporada'):T('Today','Hoy')],['squad',T('Squad','Plantel')],['market',T('Market','Mercado')],['table',C.phase==='playoff'?'Playoffs':T('Table','Tabla')],...(api.live?[['group',T('People','Gente')]]:[]),['me',T('Coach','DT')]].map(([k,l])=>`<button type="button" data-t="${k}" ${tab===k?'aria-current="page"':''}>${l}</button>`).join('');
  $$('button',n).forEach(b=>b.onclick=()=>{ tab=b.dataset.t; render(); top_() });
  ({today:inWindow()?season:day,squad,market,table,me,group:()=>api.live.league(view())})[tab](); if(tab==='today')hired();
}
const again=()=>{ const y=view().scrollTop; render(); view().scrollTop=y };           // repaint without losing the place

// ---------- first screen ----------
function hello() {
  const p=api.me; page(`${Art.head('board',{r:`<button type="button" class="lang" id="lg">${T('Español','English')}</button>`,title:T('Coach mode','Modo técnico')})}<div class="pad stack co-hello"><ol class="steps"><li>${T('A small club hires you. Every day you pick the eleven, the formation and the style, and you make the changes during the match.','Un club chico te contrata. Cada día elegís los once, la formación y el estilo, y hacés los cambios durante el partido.')}</li><li>${T('You run the squad with the club’s budget: buy, sell and sign contracts of 1 to 5 seasons.','Manejás el plantel con el presupuesto del club: comprás, vendés y firmás contratos de 1 a 5 temporadas.')}</li><li>${T('Finish higher than the board expects and bigger clubs call. Fail twice and you are out.','Terminá más arriba de lo que espera la dirigencia y te llaman clubes más grandes. Fallá dos veces y te echan.')}</li></ol>
  ${p?`<p class="note">${p.phase==='retired'?T(`${esc(p.name)} has retired as a player. Now you coach, at ${p.age}.`,`${esc(p.name)} ya se retiró como jugador. Ahora dirigís, a los ${p.age}.`):T(`${esc(p.name)} stops playing today, at ${p.age}, and starts coaching. You cannot go back to being a player.`,`${esc(p.name)} deja de jugar hoy, a los ${p.age}, y empieza a dirigir. No podés volver a ser jugador.`)}</p>`:''}<label>${T('Your name','Tu nombre')}<input id="cn" maxlength="14" autocomplete="off" value="${esc(p?.name||'')}"></label><label>${T('Your club','Tu club')}<select id="cf">${CLUBS.map(c=>`<option value="${c.id}" ${c.id===(p?.fav||'RAC')?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
  <button type="button" class="go" id="s">${p&&p.phase!=='retired'?T('Stop playing and coach','Dejar de jugar y dirigir'):T('See who wants me','Ver quién me quiere')}</button><button type="button" class="plain" id="b">${p?T('Not yet','Todavía no'):T('Back','Volver')}</button>${p?'':`<p class="sub">${T(`You start at ${Coach.AGE}. A coach cannot become a player.`,`Arrancás a los ${Coach.AGE}. Un técnico no puede pasar a ser jugador.`)}</p>`}</div>`);
  $('#lg').onclick=()=>{api.lang();render()}; $('#b').onclick=api.leave;
  const go=()=>api.hire({name:$('#cn').value.trim()||T('Coach','DT'),fav:$('#cf').value}); if(p&&p.phase!=='retired')twice($('#s'),T('Tap again. No way back.','Tocá de nuevo. No hay vuelta.'),go); else $('#s').onclick=go;
}

// ---------- offers, and the review of the tournament ----------
function jobs() {
  const v=C.review, r=C.rating, stay=C.club&&!C.sacked;
  const card=(id,own)=>`<div class="offer co-offer">${kit(id)}<div><h3>${club(id)}</h3><span class="sub">${T('Budget ','Presupuesto ')}${usd(Coach.budget(C,id))}<br>${T(`They expect ${ord(Coach.target(C,id))} or better`,`Esperan terminar ${ord(Coach.target(C,id))} o más arriba`)}${id===C.fav?T('. Your club!','. ¡Tu club!'):''}</span></div><button type="button" data-c="${id}">${own?T('Stay','Seguir'):T('Sign','Firmar')}</button></div>`;
  page(`${v?Art.head(v.mine?'smoke':v.sacked?'lights':'board',{cls:'co-head',l:`${half(v.half)} ${v.year}`,r:club(v.club),title:v.mine?T('Champions!','¡Campeones!'):v.sacked?T('You are sacked','Te echaron'):v.place<=v.goal?T('Job done','Objetivo cumplido'):T('Below what they expected','Por debajo de lo esperado')}):Art.head('board',{title:T('Three clubs want you','Tres clubes te quieren'),sub:T('Your coach rating is 50. Small clubs take the chance; the big ones wait until you prove yourself.','Tu puntaje de DT es 50. Los clubes chicos se animan; los grandes esperan a que demuestres.')})}
  <div class="pad stack">${v?`<p>${T(`${club(v.club)} finished ${ord(v.place)}. The board expected ${ord(v.goal)} or better.`,`${club(v.club)} terminó ${ord(v.place)}. La dirigencia esperaba ${ord(v.goal)} o más arriba.`)} ${v.mine?'':T(`The champions are ${club(v.champ)}.`,`El campeón es ${club(v.champ)}.`)} ${v.warned?`<b>${T('Another tournament like this and you are out.','Otro torneo así y te echan.')}</b>`:''}</p>
    <div class="facts">${[[`${v.run.w}-${v.run.d}-${v.run.l}`,T('Won, drawn, lost','Ganados, empatados, perdidos')],[ord(v.pos),T('In the table','En la tabla')],[v.now,T('Coach rating','Puntaje de DT')],[(v.now-v.was>=0?'+':'−')+Math.abs(v.now-v.was),T('This tournament','Este torneo')]].map(([a,b])=>`<div><span class="num">${a}</span>${b}</div>`).join('')}</div>
    ${v.best?`<p>${T(`Your best man: ${esc(v.best.name)}, ${dec(v.best.avg)} on average, ${v.best.goals} ${v.best.goals===1?'goal':'goals'}.`,`Tu mejor hombre: ${esc(v.best.name)}, ${dec(v.best.avg)} de promedio, ${v.best.goals} ${v.best.goals===1?'gol':'goles'}.`)}</p>`:''}${v.retired?.length?`<p>${T('Retired: ','Se retiraron: ')}${v.retired.map(esc).join(', ')}.</p>`:''}`:''}
  ${stay?`<h2>${T('Your club','Tu club')}</h2>${card(C.club,true)}<p class="sub">${budgetNote(v)}</p>`:''}
  ${C.offers.length?`<h2>${stay?T('They also want you','También te quieren'):T('Choose your club','Elegí tu club')}</h2>${C.offers.map(id=>card(id)).join('')}`:''}
  <p class="sub">${T('A new club comes with its own players and contracts. Your coach rating decides who calls.','El club nuevo viene con sus jugadores y sus contratos. Tu puntaje de DT decide quién llama.')}</p></div>`);
  $$('[data-c]').forEach(b=>b.onclick=()=>{ if(Coach.take(C,b.dataset.c)){ tab='today'; save(); render(); top_() } });
  if(v&&(v.mine||v.sacked)){ const n=esc(C.name), c=club(v.club); Art.cover({key:`dt${v.year}${v.half}${v.club}`,pic:v.mine?'smoke':'lights',l:`${half(v.half)} ${v.year}`,r:c,title:v.mine?T(`${c}, champions`,`${c} campeón`):T(`${c} sack ${n}`,`${c} echó a ${n}`),text:v.mine?T(`The board wanted ${ord(v.goal)}. ${n} gave them the title.`,`La dirigencia pedía ${ord(v.goal)}. ${n} les dio el título.`):T(`They finished ${ord(v.place)} and the board wanted ${ord(v.goal)}. The bench is empty tonight.`,`Terminó ${ord(v.place)} y pedían ${ord(v.goal)}. El banco queda vacío.`),nums:[[v.run.w,T('won','ganados')],[v.run.d,T('drawn','empatados')],[v.run.l,T('lost','perdidos')],[v.now,T('coach rating','puntaje de DT')]],btn:v.mine?T('See what comes next','Ver qué sigue'):T('Read the offers','Leer las ofertas')}) }
}
// a new bench makes the front page once on this phone
function hired() {
  const m=api.meta, k='dt'+api.store.n+'|'+C.club, was=m?.bench, fresh=!C.career.games; if(!m||was===k)return; m.bench=k; api.quiet(); if(!fresh&&!was?.startsWith('dt'+api.store.n+'|'))return;
  const n=esc(C.name), c=club(C.club); Art.cover({key:k,pic:'board',l:`${half(C.half)} ${C.year}`,r:c,title:T(`${n} takes over ${c}`,`${n}, técnico de ${c}`),text:T(`The board wants ${ord(Coach.target(C))} or better, and there are ${usd(Coach.budget(C))} to build the team.`,`La dirigencia pide ${ord(Coach.target(C))} o más arriba, y hay ${usd(Coach.budget(C))} para armar el equipo.`),nums:[[Coach.age(C),T('years old','años')],[C.rating,T('coach rating','puntaje de DT')],[ord(Coach.target(C)),T('is the goal','es el objetivo')]],btn:T('Meet the squad','Conocer al plantel')});
}
const budgetNote=v=>{ const [a,b]=v.budget; return b>a?T(`The good tournament raised your budget from ${usd(a)} to ${usd(b)}.`,`El buen torneo subió tu presupuesto de ${usd(a)} a ${usd(b)}.`):b<a?T(`Your budget goes from ${usd(a)} down to ${usd(b)}.`,`Tu presupuesto baja de ${usd(a)} a ${usd(b)}.`):T('Your budget stays the same.','Tu presupuesto sigue igual.') };

// ---------- the market is open: money, contracts, start ----------
function purse() {
  const B=Coach.budget(C), x=C.extra||0, s=Coach.spent(C), r=Coach.room(C), d=Coach.debts(C).reduce((a,p)=>a+p.cost,0), w=Math.min(100,s/(B+x)*100);
  return `<div class="purse ${r<0?'over':''}"><div><span>${T('To spend','Para gastar')}<b class="num">${usd(r)}</b></span><span>${T('Players cost','Los jugadores cuestan')}<b class="num">${usd(s)}</b></span><span>${T('Budget','Presupuesto')}<b class="num">${usd(B+x)}</b></span></div><div class="bar"><i style="width:${w}%"></i></div>${x>0||d>0?`<p>${[x>0&&T(`${usd(x)} of it comes from sales and is only for this season.`,`${usd(x)} vienen de ventas y son solo para esta temporada.`),d>0&&T(`You still pay ${usd(d)} for men you sold at a loss.`,`Todavía pagás ${usd(d)} por jugadores vendidos a pérdida.`)].filter(Boolean).join(' ')}</p>`:''}</div>`;
}
const WHY=()=>({ending:T('Decide on every contract that is over.','Resolvé todos los contratos vencidos.'),few:T(`You need ${Coach.SIZE} players.`,`Necesitás ${Coach.SIZE} jugadores.`),keeper:T('You need a goalkeeper.','Necesitás un arquero.'),over:T('You are over the budget. Sell somebody.','Te pasaste del presupuesto. Vendé a alguien.')});
function season() {
  const e=Coach.ending(C), n=Coach.alive(C).length, stop=Coach.missing(C), free=Coach.SIZE-n, lvl=n>=11?Math.round(Coach.strength(C)):null, mean=Math.round(U.avg(CLUBS.map(c=>c.str+(C.drift[c.id]||0))));
  const line=(ok,t,s,btn)=>`<li class="${ok?'ok':''}"><b>${t}</b>${s?`<span>${s}</span>`:''}${btn||''}</li>`;
  page(`${Art.head('board',{l:`${half(C.half)} ${C.year}`,r:club(C.club),title:T('Before the season','Antes de la temporada'),sub:`${T(`They expect ${ord(Coach.target(C))} or better.`,`Esperan terminar ${ord(Coach.target(C))} o más arriba.`)}${lvl?' '+T(`Your level is ${lvl}, the league average ${mean}.`,`Tu nivel es ${lvl}, el promedio de la liga ${mean}.`):''}`})}
  <div class="pad stack">${purse()}
  <ul class="todo">${line(!e.length,e.length?T(`${e.length} ${e.length===1?'contract is':'contracts are'} over`,`${e.length===1?'Venció 1 contrato':`Vencieron ${e.length} contratos`}`):T('Contracts in order','Contratos en orden'),e.length?e.slice(0,6).map(p=>`${esc(p.name)} (${short(p.role)} ${Math.round(p.ovr)})`).join(', '):'',e.length?`<div class="two-b"><button type="button" id="ra">${T('Renew all I can pay','Renovar los que pueda')}</button><button type="button" id="se">${T('One by one','Uno por uno')}</button></div>`:'')}
  ${line(n===Coach.SIZE,free>0?T(`${free} ${free===1?'place':'places'} free in the squad`,`${free===1?'Falta 1 jugador':`Faltan ${free} jugadores`} en el plantel`):T(`${n} players, squad complete`,`${n} jugadores, plantel completo`),free>0?T('Buy in the market, or let your assistant bring free agents and boys from the academy.','Comprá en el mercado o dejá que tu ayudante traiga jugadores libres y juveniles.'):T('To buy somebody, sell somebody first.','Para comprar, primero vendé a alguien.'),`<div class="two-b"><button type="button" id="mk">${T('Go to the market','Ir al mercado')}</button>${free>0&&!e.length?`<button type="button" id="fi">${T('Fill my squad','Completar plantel')}</button>`:''}</div>`)}</ul>
  ${C.news.length?`<h3>${T('Moves','Movimientos')}</h3><ul class="news">${C.news.map(x=>`<li>${x.k==='in'?T(`${esc(x.name)} signs${x.club?' from '+club(x.club):', free agent'}: ${usd(x.m)} a season, ${x.n} ${x.n===1?'season':'seasons'}`,`Firma ${esc(x.name)}${x.club?', de '+club(x.club):', libre'}: ${usd(x.m)} por temporada, ${x.n} ${x.n===1?'temporada':'temporadas'}`):T(`${esc(x.name)} sold to ${club(x.club)} for ${usd(x.m)}`,`${esc(x.name)}, vendido a ${club(x.club)} en ${usd(x.m)}`)}</li>`).join('')}</ul>`:''}</div>
  <div class="next">${stop?`<p class="sub">${WHY()[stop]}</p>`:''}<button type="button" class="go" id="go" ${stop?'disabled':''}>${T('Start the season','Empezar la temporada')}</button>${api.live?`<p class="sub">${T('Before 21:00. If not, your assistant finishes this for you.','Antes de las 21. Si no, tu ayudante lo termina por vos.')}</p>`:''}</div>`);
  const on=(id,f)=>{ const b=$('#'+id); if(b)b.onclick=f }; on('ra',()=>{ Coach.renewAll(C); save(); again() }); on('se',()=>{ tab='squad'; render(); top_() }); on('mk',()=>{ tab='market'; render(); top_() }); on('fi',()=>{ Coach.fill(C); save(); again() });
  on('go',()=>{ if(Coach.start(C)){ save(); render(); top_() } });
}

// ---------- a match day ----------
// where the eleven stand on the board, in percent, with neighbours moved apart until no name covers another
const spots={}; function spotsOf(id) {
  if(spots[id])return spots[id]; const l=S4[id].map((s,i)=>({x:8+s.y/68*84,y:i?75-(s.att+3)/43*66:92}));
  for(let n=0;n<60;n++)for(let i=1;i<11;i++)for(let j=i+1;j<11;j++){ const a=l[i], b=l[j], dx=b.x-a.x, dy=b.y-a.y, ox=21-Math.abs(dx), oy=16-Math.abs(dy); if(ox<=0||oy<=0)continue; if(Math.abs(dx)>4){ const p=ox/4*(dx>0?1:-1); a.x-=p; b.x+=p } else { const p=oy/4*(dy>0?1:-1); a.y-=p; b.y+=p } for(const q of [a,b]){ q.x=U.clamp(q.x,10,90); q.y=U.clamp(q.y,8,75) } }
  return spots[id]=l;
}
function board(xi) {
  return `<div class="co-pitch"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path fill="none" stroke="#fff" stroke-width="2" opacity=".6" vector-effect="non-scaling-stroke" d="M2 2H98V98H2ZM2 50H98M24 2V16H76V2M24 98V84H76V98"/><ellipse cx="50" cy="50" rx="13" ry="10" fill="none" stroke="#fff" stroke-width="2" opacity=".6" vector-effect="non-scaling-stroke"/></svg>
  ${xi.map((p,i)=>{ const s=S4[C.shape][i], {x,y}=spotsOf(C.shape)[i], odd=p.role!==s.role; return `<button type="button" data-i="${i}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%" aria-label="${short(s.role)}: ${esc(p.name)}, ${place(p,i)}, ${T(ARROW[today(p)][1],ARROW[today(p)][2])}"><span class="tok ${odd?'odd':''}"><b class="num">${place(p,i)}</b>${arrow(today(p))}</span><em>${esc(p.name.replace(/^\S+ /,''))}</em></button>` }).join('')}</div>`;
}
function suitWord(v) { return v>1?['yes',T('Suits your eleven','Le va a tus once')]:v<-1?['no',T('Not for your eleven','No es para tus once')]:['',T('Fair for your eleven','Más o menos para tus once')] }
function day() {
  const s=Coach.scout(C), xi=Coach.eleven(C), mine=Math.round(Coach.strength(C,xi)), table=Sim.standings(C), pos=table.findIndex(r=>r.id===C.club)+1;
  const when=C.phase==='playoff'?api.stage(C.stage):T(`Matchday ${C.day+1} of ${Sim.MATCHDAYS}`,`Fecha ${C.day+1} de ${Sim.MATCHDAYS}`);
  const versus=k=>ST[k].beats===s.style?['yes',T('Beats their usual style','Le gana a su estilo habitual')]:ST[s.style].beats===k?['no',T('Loses to their usual style','Pierde con su estilo habitual')]:['',T('Even with their usual style','Parejo con su estilo habitual')];
  page(`${Art.head(C.phase==='playoff'?'smoke':['bowl','lights','mist','smoke'][C.day%4],{l:club(C.club),r:when,title:(api.live?T('Tonight, ','Esta noche, '):T('Next, ','Ahora, '))+club(s.club),sub:`${s.home?T('At home','De local'):T('Away','De visitante')}. ${T(`They usually play ${shape(s.shape)}, ${style(s.style).toLowerCase()}.`,`Suelen jugar ${shape(s.shape)}, ${style(s.style).toLowerCase()}.`)} ${T('Best man: ','Su figura: ')}${esc(s.star.name)} (${short(s.star.role)} ${Math.round(s.star.ovr)}).`})}
  <div class="pad stack"><div class="facts">${[[mine,T('Your level','Tu nivel')],[Math.round(s.ovr),T('Their level','El de ellos')],[C.day?ord(pos):'–',T('In the table','En la tabla')],[ord(C.goal),T('They want','Te piden')]].map(([a,b])=>`<div><span class="num">${a}</span>${b}</div>`).join('')}</div>
  <div class="co-title"><h2>${T('Your eleven','Tus once')}</h2><button type="button" id="au">${T('Pick for me','Elegir por mí')}</button></div>${board(xi)}
  <p class="key">${['up','same','down','none'].map(a=>arrow(a)+T(ARROW[a][1],ARROW[a][2])).join(' ')}</p><p class="sub">${T('Tap a player to change him. The number is how good he is in that place.','Tocá un jugador para cambiarlo. El número es lo bueno que es en ese puesto.')}</p>
  <h3>${T('Formation','Formación')}</h3><div class="co-four">${ALL.map(k=>`<button type="button" data-f="${k}" aria-pressed="${k===C.shape}">${shape(k)}</button>`).join('')}</div>
  <h3>${T('Style tonight','Estilo de esta noche')}</h3><div class="co-styles">${Object.keys(ST).map(k=>{ const a=versus(k), b=suitWord(Coach.suits(C,k,xi)); return `<button type="button" data-s="${k}" aria-pressed="${k===C.style}"><b>${style(k)}</b><span>${T(...HOW[k])}</span><small class="${a[0]}">${a[1]}</small><small class="${b[0]}">${b[1]}</small></button>` }).join('')}</div>
  <p class="sub">${T('High press beats short passing, short passing beats direct, direct beats high press. Rivals keep to their usual style three nights out of four.','La presión alta le gana al toque corto, el toque corto al juego directo y el juego directo a la presión alta. Los rivales mantienen su estilo habitual tres de cada cuatro noches.')}</p></div>
  <div class="next">${api.live?`<p class="lv-ready">${T('Kick-off in ','Empieza en ')}<b class="num" id="cd">${api.clock()}</b>. ${T('Your choices are kept.','Tus decisiones quedan guardadas.')}</p>`:`<button type="button" class="go" id="go">${T('Play the match','Jugar el partido')}</button>`}</div>`);
  $$('[data-i]').forEach(b=>b.onclick=()=>pick(+b.dataset.i)); $('#au').onclick=()=>{ C.xi=Coach.best(C); save(); again() };
  $$('[data-f]').forEach(b=>b.onclick=()=>{ Coach.setShape(C,b.dataset.f); save(); again() }); $$('[data-s]').forEach(b=>b.onclick=()=>{ C.style=b.dataset.s; save(); again() });
  if(!api.live)$('#go').onclick=()=>{ Coach.kickoff(C); C.live.startedAt=Date.now(); save(); match(false) };
}

// ---------- a sheet from below ----------
function sheet(html) { shut(); const d=document.createElement('div'); d.className='co-sheet'; d.innerHTML=`<div role="dialog" aria-modal="true"><button type="button" class="x" aria-label="${T('Close','Cerrar')}">×</button>${html}</div>`; view().parentNode.append(d); d.onclick=e=>{ if(e.target===d||e.target.closest('.x'))shut() }; sheetFor=d; $('.x',d).focus({preventScroll:true}); return d }
function shut() { sheetFor?.remove(); sheetFor=null }
addEventListener('keydown',e=>{ if(e.key==='Escape')shut() });

function pick(i) {
  const xi=Coach.eleven(C), s=S4[C.shape][i], now=xi[i], G={up:1.023,same:.997,down:.97,none:.93}, l=Coach.alive(C).filter(p=>p!==now).sort((a,b)=>Coach.at(b,s)*G[today(b)]-Coach.at(a,s)*G[today(a)]);
  const row=(p,tag)=>`<button type="button" class="man" ${tag?'disabled':`data-m="${esc(p.id)}"`}>${arrow(today(p))}<div><b>${esc(p.name)}</b><span>${role(p.role)}</span>${last5(p)}</div><strong class="num">${place(p,i)}</strong></button>`;
  const d=sheet(`<h2>${role(s.role)}${s.side==='L'?T(', left',', izquierda'):s.side==='R'?T(', right',', derecha'):''}</h2><p class="sub">${T('Small arrows: the last five days, newest on the right.','Flechas chicas: los últimos cinco días, el más nuevo a la derecha.')}</p>${row(now,1)}<h3>${T('From the bench','Del banco')}</h3>${l.filter(p=>!xi.includes(p)).map(p=>row(p)).join('')}<h3>${T('Swap places with','Cambiar de lugar con')}</h3>${l.filter(p=>xi.includes(p)).map(p=>row(p)).join('')}`);
  $$('[data-m]',d).forEach(b=>b.onclick=()=>{ Coach.swap(C,now.id,b.dataset.m); save(); again() });
}

// ---------- squad ----------
function squad() {
  const all=[...C.squad,...(C.real||[]).filter(p=>p.club===C.club)], xi=new Set(playing()?Coach.eleven(C).map(p=>p.id):[]), T0=Squads.tour(C);
  const row=p=>`<button type="button" class="man ${p.until<T0?'end':''}" data-p="${esc(p.id)}">${playing()?arrow(today(p)):`<i class="n num">${p.num}</i>`}<div><b>${esc(p.name)}</b><span>${p.age} ${T('years','años')}${hope(p)?', '+hope(p).toLowerCase():''}${xi.has(p.id)?', '+T('starts','titular'):''}<br>${p.real?T('A real person','Una persona real'):`${usd(p.cost)}, ${years(left(p)).toLowerCase()}`}</span></div>${p.stats.apps?`<em>${dec(p.stats.sum/p.stats.apps)}</em>`:''}<strong class="num">${Math.round(p.ovr)}</strong></button>`;
  page(`${Art.head('back',{cls:'short',title:T('Squad','Plantel'),sub:club(C.club)})}<div class="pad stack">${purse()}<p class="sub">${inWindow()?T('Tap a player to renew or sell him.','Tocá un jugador para renovarle o venderlo.'):T('Contracts and sales open again when the tournament ends.','Los contratos y las ventas se abren cuando termina el torneo.')} ${T('Big number: level.','Número grande: nivel.')}${all.some(p=>p.stats.apps)?T(' Small one: average rating.',' El chico: puntaje promedio.'):''}</p>${Object.keys(ROLES).map(r=>{ const l=all.filter(p=>p.role===r).sort((a,b)=>b.ovr-a.ovr); return `<h3>${role(r)} <small>${l.length}</small></h3>${l.map(row).join('')}` }).join('')}</div>`);
  $$('[data-p]').forEach(b=>b.onclick=()=>man(b.dataset.p));
}
const skills=p=>`<div class="skills">${Object.keys(ROLES[p.role].w).map(k=>`<div class="attr"><span>${T(...SKILLS[k])}</span><div class="bar"><i style="width:${p.attrs[k]}%"></i></div><b class="num">${Math.round(p.attrs[k])}</b></div>`).join('')}</div>`;
const head=(p,x)=>`<h2>${esc(p.name)}</h2><p class="sub">${role(p.role)}${p.side!=='C'?p.side==='L'?T(', left',', izquierda'):T(', right',', derecha'):''}. ${p.age} ${T('years','años')}, ${foot(p)}. ${x||''}</p>`;
const terms=(cost,ok)=>`<div class="terms">${[1,2,3,4,5].map(n=>`<button type="button" data-n="${n}" ${ok(n)?'':'disabled'}><b>${n} ${n===1?T('season','temporada'):T('seasons','temporadas')}</b><span>${usd(cost(n))}</span></button>`).join('')}</div>`;
function man(id) {
  const p=C.squad.find(q=>q.id===id), who=!p&&(C.real||[]).find(q=>q.id===id);
  if(who)return void sheet(`${head(who)}<div class="facts">${[[Math.round(who.ovr),T('Level','Nivel')],[who.today??'–',T('Training today','Entrenó hoy')],[who.stats.apps,T('Matches','Partidos')],[who.stats.apps?dec(who.stats.sum/who.stats.apps):'–',T('Average','Promedio')]].map(([a,b])=>`<div><span class="num">${a}</span>${b}</div>`).join('')}</div>${skills(who)}<p class="note">${T('A real person plays this one. He costs you nothing and chooses his club himself. You decide whether he starts.','A este lo juega una persona. No te cuesta nada y elige solo su club. Vos decidís si es titular.')}</p>`);
  if(!p)return; const over=left(p)<=0, fresh=p.since===Squads.tour(C), b=Coach.bid(C,p), loss=Math.max(0,p.cost-b.pays), rm=Coach.room(C);
  const act=!inWindow()?`<p class="note">${T('You can renew or sell him when the tournament ends.','Podés renovarle o venderlo cuando termine el torneo.')}</p>`:fresh?`<p class="note">${T('He has just signed.','Acaba de firmar.')}</p>`:
    `<h3>${over?T('New contract, or he leaves','Contrato nuevo, o se va'):T('Sign a new contract now','Firmar un contrato nuevo ahora')}</h3><p class="sub">${T('Cost per season. It stays the same until the contract ends, even if he gets better or worse.','Costo por temporada. No cambia hasta que termina el contrato, aunque él mejore o empeore.')}</p>${terms(n=>Coach.wants(C,p,n),n=>Coach.wants(C,p,n)-(over?0:p.cost)<=rm+1e-9&&(!over||!Coach.full(C)))}${over?`<button type="button" class="plain" id="lt">${T('Let him go','Dejarlo ir')}</button>`:
    `<h3>${T('Sell','Vender')}</h3><p class="sub">${T(`${club(b.club)} pay ${usd(b.pays)}. That is what you gain to spend this season.`,`${club(b.club)} paga ${usd(b.pays)}. Es lo que ganás para gastar esta temporada.`)}${loss>.05?' '+T(`He costs more than that, so you go on paying ${usd(loss)} a season until his contract ends.`,`Cuesta más que eso, así que seguís pagando ${usd(loss)} por temporada hasta que termine su contrato.`):''}</p><button type="button" class="plain" id="sl">${T('Sell him','Venderlo')}</button>`}`;
  const d=sheet(`${head(p,hope(p)&&hope(p)+'.')}<div class="facts">${[[Math.round(p.ovr),T('Level','Nivel')],[dec(p.cost),T('Costs, US$M','Cuesta, US$M')],[dec(Coach.price(p)),T('Price today','Precio hoy')],[Math.max(0,left(p)),T('Seasons left','Temporadas')]].map(([a,b])=>`<div><span class="num">${a}</span>${b}</div>`).join('')}</div>${p.stats.apps?`<p>${T(`${p.stats.apps} matches, ${p.stats.goals} goals, ${p.stats.assists} assists, ${dec(p.stats.sum/p.stats.apps)} on average.`,`${p.stats.apps} partidos, ${p.stats.goals} goles, ${p.stats.assists} asistencias, ${dec(p.stats.sum/p.stats.apps)} de promedio.`)}</p>`:''}${skills(p)}${act}`);
  $$('[data-n]',d).forEach(x=>x.onclick=()=>{ if(Coach.renew(C,id,+x.dataset.n)){ save(); again() } }); const s=$('#sl',d); if(s)twice(s,T('Tap again to sell','Tocá de nuevo para vender'),()=>{ if(Coach.sell(C,id)){ save(); again() } });
  const l=$('#lt',d); if(l)l.onclick=()=>{ if(Coach.release(C,id)){ save(); again() } };
}

// ---------- market ----------
function market() {
  const top=Art.head('arms',{cls:'short',title:T('Market','Mercado')}); if(!inWindow()){ page(`${top}<div class="pad stack">${purse()}<p class="note">${T('Closed. It opens when the tournament ends, before the next season.','Cerrado. Abre cuando termina el torneo, antes de la próxima temporada.')}</p></div>`); return }
  const all=Coach.market(C), rm=Coach.room(C), n=Coach.signed(C), cheap=o=>Math.min(...[1,2,3,4,5].map(k=>Coach.fee(C,o.p,o.ask,k))), l=all.filter(o=>o.willing&&(!want.role||o.p.role===want.role)&&(!want.can||cheap(o)<=rm+1e-9)), left=Coach.SIZE-Coach.alive(C).length;
  page(`${top}<div class="pad stack">${purse()}<p class="sub">${left>0?T(`${left} ${left===1?'place':'places'} free. `,`${left===1?'Falta 1 jugador':`Faltan ${left} jugadores`}. `):T('Your squad is full: sell somebody first. ','Tu plantel está completo: primero vendé a alguien. ')}${T(`${Coach.WINDOW-n} of ${Coach.WINDOW} signings left, one per club.`,`Te quedan ${Coach.WINDOW-n} de ${Coach.WINDOW} fichajes, uno por club.`)}</p>
  <div class="chips">${['',...Object.keys(ROLES)].map(r=>`<button type="button" data-r="${r}" aria-pressed="${want.role===r}">${r?short(r):T('All','Todos')}</button>`).join('')}</div><label class="tick"><input type="checkbox" id="can" ${want.can?'checked':''}>${T('Only players I can pay','Solo los que puedo pagar')}</label>
  ${l.slice(0,40).map(o=>`<button type="button" class="man" data-o="${esc(o.p.id)}">${o.club?`<i class="k">${kit(o.club)}</i>`:'<i class="k free">–</i>'}<div><b>${esc(o.p.name)}</b><span>${role(o.p.role)}, ${o.p.age} ${T('years','años')}${hope(o.p)?', '+hope(o.p).toLowerCase():''}<br>${o.club?club(o.club):T('Free agent','Libre')}, ${T('from','desde')} ${usd(cheap(o))}</span></div><strong class="num">${Math.round(o.p.ovr)}</strong></button>`).join('')||`<p class="note">${T('Nobody here fits what you can pay. Sell somebody, or look at another position.','Nadie entra en lo que podés pagar. Vendé a alguien o mirá otro puesto.')}</p>`}</div>`);
  $$('[data-r]').forEach(b=>b.onclick=()=>{ want.role=b.dataset.r; again() }); $('#can').onchange=e=>{ want.can=e.target.checked; again() }; $$('[data-o]').forEach(b=>b.onclick=()=>offer(b.dataset.o));
}
function offer(id) {
  const o=Coach.market(C).find(x=>x.p.id===id); if(!o)return; const p=o.p, st=[1,2,3,4,5].map(n=>Coach.blocked(C,o,n)), no=st.every(Boolean)?st[0]:'', same=Coach.alive(C).filter(q=>q.role===p.role).sort((a,b)=>b.ovr-a.ovr);
  const WHYNOT={limit:T('You have no signings left in this window.','No te quedan fichajes en este mercado.'),full:T('Your squad is full. Sell somebody first.','Tu plantel está completo. Primero vendé a alguien.'),money:T('You cannot pay him. Sell somebody or look for a cheaper one.','No te alcanza. Vendé a alguien o buscá uno más barato.')};
  const d=sheet(`${head(p,`${o.club?club(o.club):T('Free agent','Libre')}. ${hope(p)}`)}<div class="facts">${[[Math.round(p.ovr),T('Level','Nivel')],[dec(Coach.price(p)),T('Worth, US$M','Vale, US$M')],[dec(o.ask),T('They ask','Piden')],[dec(Coach.room(C)),T('You have','Tenés')]].map(([a,b])=>`<div><span class="num">${a}</span>${b}</div>`).join('')}</div>${skills(p)}<p>${T('You have there: ','Ahí tenés a: ')}${same.map(q=>`${esc(q.name)} ${Math.round(q.ovr)}`).join(', ')||T('nobody','nadie')}.</p>
  <h3>${T('Sign him for','Ficharlo por')}</h3><p class="sub">${T('Cost per season, fixed until the contract ends. One season costs 10% more. The young ask more for long contracts, the old ask less.','Costo por temporada, fijo hasta que termina el contrato. Una sola temporada cuesta 10% más. Los jóvenes piden más por contratos largos; los veteranos, menos.')}</p>${no&&WHYNOT[no]?`<p class="note">${WHYNOT[no]}</p>`:''}${terms(n=>Coach.fee(C,p,o.ask,n),n=>!st[n-1])}`);
  $$('[data-n]',d).forEach(x=>x.onclick=()=>{ if(Coach.buy(C,id,+x.dataset.n)){ save(); again() } });
}
function table() { const v=inWindow()&&C.review; page(v?`<div class="pad"><p class="note">${T('The new table starts with the season. This is how the last tournament ended.','La tabla nueva arranca con la temporada. Así terminó el último torneo.')}</p></div>`+api.tableHTML({phase:'league',half:v.half,year:v.year,club:v.club,table:Object.fromEntries(v.table.map(r=>[r.id,r]))}):api.tableHTML(C)); const m=$('tr.me'); if(m)view().scrollTop=Math.max(0,m.offsetTop-view().clientHeight/2) }

// ---------- the coach himself ----------
function me() {
  const c=C.career, f=Coach.fame(C.rating), next=CLUBS.filter(x=>x.id!==C.club&&Coach.need(C,x.id)>C.rating).sort((a,b)=>Coach.need(C,a.id)-Coach.need(C,b.id)).slice(0,3);
  const was=C.played; page(`${Art.head('alone',{l:C.club?club(C.club):'',r:T('Coach','Técnico'),title:`${esc(C.name)}, ${Coach.age(C)}`,sub:was?T(`Played until ${was.age}: ${was.apps} matches, ${was.goals} goals, ${was.titles} ${was.titles===1?'title':'titles'}.`,`Jugó hasta los ${was.age}: ${was.apps} partidos, ${was.goals} goles, ${was.titles} ${was.titles===1?'título':'títulos'}.`):''})}<div class="pad stack"><div class="co-rate"><strong class="num">${C.rating}</strong><div><b>${T(f[1],f[2])}</b><div class="bar"><i style="width:${C.rating}%"></i></div><span class="sub">${next.length?T(`Next to call: ${next.map(x=>`${club(x.id)} (${Coach.need(C,x.id)})`).join(', ')}`,`Los próximos en llamar: ${next.map(x=>`${club(x.id)} (${Coach.need(C,x.id)})`).join(', ')}`):T('Every club wants you.','Todos los clubes te quieren.')}</span></div></div>
  <p class="${C.bad?'note':'sub'}">${C.bad?T('The board is worried. Another tournament 6 or more places below what they expect and you are out.','La dirigencia está preocupada. Otro torneo 6 o más puestos por debajo de lo que esperan y te echan.'):T('Your rating goes up when you finish higher than the board expects, and down when you finish lower.','Tu puntaje sube cuando terminás más arriba de lo que espera la dirigencia y baja cuando terminás más abajo.')}</p>
  <div class="facts">${[[c.games,T('Matches','Partidos')],[c.games?Math.round(c.wins/c.games*100)+'%':'–',T('Won','Ganados')],[c.seasons,T('Tournaments','Torneos')],[c.titles.length,T('Titles','Títulos')]].map(([a,b])=>`<div><span class="num">${a}</span>${b}</div>`).join('')}</div>
  ${c.log.length?`<h2>${T('Past tournaments','Torneos anteriores')}</h2><ul class="news">${c.log.slice(0,20).map(l=>`<li>${half(l.half)} ${l.year}, ${club(l.club)}: <b>${l.mine?T('champions','campeón'):ord(l.place)}</b> ${T(`(expected ${ord(l.goal)}), rating ${l.rating}`,`(esperaban ${ord(l.goal)}), puntaje ${l.rating}`)}</li>`).join('')}</ul>`:''}
  <button type="button" class="plain" id="sd"></button><button type="button" class="plain" id="lg">${T('Español','English')}</button>${api.group?.joined&&!api.live?`<button type="button" class="plain" id="gl">${T('Take me off the friends table','Sacarme de la tabla de amigos')}</button>`:''}${api.live?`<button type="button" class="plain" id="lo">${T('Log out','Cerrar sesión')}</button>`:''}<button type="button" class="plain" id="qt">${T('End this career and start a new person','Terminar esta carrera y empezar con otro')}</button></div>`);
  if(api.live)$('#lo').onclick=()=>api.live.leave(); const gl=$('#gl'); if(gl)twice(gl,T('Tap again to remove your row','Tocá de nuevo para borrar tu fila'),async()=>{ await api.group.leave(); if(tab==='me'&&C&&!busy)again() }); $('#lg').onclick=()=>{api.lang();render()}; const S=window.Engine.Sound, snd=()=>{ $('#sd').textContent=S.muted?T('Turn sound on','Activar sonido'):T('Turn sound off','Silenciar') }; snd(); $('#sd').onclick=()=>{ S.muted=!S.muted; api.mute?.(S.muted); snd() };
  twice($('#qt'),T('Tap again. This career is lost.','Tocá de nuevo. Esta carrera se pierde.'),api.quit);
}

// ---------- match ----------
function match(resumed) {
  busy=true; Art.close(); nav().hidden=true; shut(); const L=C.live, side=L.setup.home.club===C.club?0:1, start=resumed?Math.max(L.seen||0,Math.min(Match.LENGTH,Math.max(0,(Date.now()-(L.startedAt||Date.now()))/1000*3))):0;
  // nobody else is watching this one, so after a reload it goes on from where it was left
  const by=new Map(C.squad.map(p=>[p.id,p])), v=view(); v.innerHTML=''; v.classList.add('full'); top_();
  closeMatch=MatchView.open({el:v,setup:L.setup,log:L.log,startT:Math.min(start,L.seen||0),coach:{side,place:(shape,ids)=>Coach.arrange(ids.map(id=>by.get(id)),shape).map(p=>p.id)},
    onOrder(e){ L.log.push(e); L.seen=Math.max(L.seen||0,Math.min(e.t,closeMatch?.peek().m.t??0)); save() },
    onDone(r){ closeMatch=null; v.classList.remove('full'); const rep=Coach.fullTime(C,r); save(); report(rep); top_() } });
}
const mark=()=>{ const t=closeMatch?.peek().m.t; if(C?.live&&t>(C.live.seen||0)+1){ C.live.seen=Math.floor(t*10)/10; api.quiet() } };
setInterval(mark,2000); addEventListener('pagehide',mark); addEventListener('visibilitychange',mark);

function report(r,next) {
  const mineHome=r.away===r.opp, us=r.score[mineHome?0:1], them=r.score[mineHome?1:0], up=r.rows.filter(x=>x.arrow==='up'&&!x.on), rest=r.rows.filter(x=>x.arrow!=='up'&&!x.on), on=r.rows.filter(x=>x.on);
  const a=style(r.style), b=style(r.foe).toLowerCase(), cards=[];
  cards.push([r.edge,T(`${a} against ${b}. `,`${a} contra ${b}. `)+r.turns.map(t=>t.mine?T(`Minute ${t.min}: you change to ${style(t.style).toLowerCase()}. `,`Minuto ${t.min}: cambiás a ${style(t.style).toLowerCase()}. `):T(`Minute ${t.min}: they change to ${style(t.style).toLowerCase()}. `,`Minuto ${t.min}: ellos cambian a ${style(t.style).toLowerCase()}. `)).join('')+(r.edge>0?T('For most of the night your style beat theirs.','Casi toda la noche tu estilo le ganó al de ellos.'):r.edge<0?T('For most of the night their style beat yours.','Casi toda la noche el estilo de ellos le ganó al tuyo.'):T('Neither style had the upper hand.','Ningún estilo sacó ventaja.')),r.foe!==r.usual?T(`They usually play ${style(r.usual).toLowerCase()}, but not this time.`,`Suelen jugar ${style(r.usual).toLowerCase()}, pero esta vez no.`):'']);
  if(up.length&&rest.length){ const p=U.avg(up.map(x=>x.rating)), q=U.avg(rest.map(x=>x.rating)); cards.push([Math.sign(Math.round((p-q)*10)),T(`The ${up.length} who trained well averaged ${dec(p)}. The rest, ${dec(q)}.`,`Los ${up.length} que entrenaron bien promediaron ${dec(p)}. El resto, ${dec(q)}.`),'']) }
  if(on.length)cards.push([on.some(x=>x.goals||x.assists)?1:0,T('Your changes: ','Tus cambios: ')+on.map(x=>`${esc(x.name)} ${dec(x.rating)}${x.goals?T(`, ${x.goals} goal${x.goals>1?'s':''}`,`, ${x.goals} gol${x.goals>1?'es':''}`):''}${x.assists?T(', assist',', asistencia'):''}`).join('; ')+'.','']);
  page(`${Art.head(r.won?'joy':us===them&&!r.pens?'mist':'lights',{cls:'co-head sc-board',l:r.label.phase==='friendly'?T('Friendly','Amistoso'):r.label.phase==='playoff'?api.stage(r.label.stage):T(`Matchday ${r.label.day+1}`,`Fecha ${r.label.day+1}`),r:T('Full time','Final'),html:`<div class="sc-score">${kit(r.home)}<div class="num">${r.score[0]}-${r.score[1]}</div>${kit(r.away)}</div><h1>${r.won?T('You won','Ganamos'):us===them&&!r.pens?T('A draw','Empatamos'):T('You lost','Perdimos')}</h1><p>${club(r.home)}, ${club(r.away)}${r.pens?`. ${T('Penalties','Penales')} ${r.pens[0]}-${r.pens[1]}`:''}</p>`})}
  <div class="pad stack">${r.pos?`<p>${T(`You are ${ord(r.pos)}. The board wants ${ord(r.goal)} or better.`,`Están ${ord(r.pos)}. La dirigencia pide ${ord(r.goal)} o más arriba.`)}</p>`:''}<h2>${T('Your decisions','Tus decisiones')}</h2>${cards.map(([k,t,x])=>`<p class="dec ${k>0?'yes':k<0?'no':''}">${t} ${x||''}</p>`).join('')}
  <h2>${T('Your men','Tus hombres')}</h2><div class="rates">${r.rows.map(x=>`<div>${arrow(x.arrow)}<b>${esc(x.name)}</b><span>${short(x.role)}${x.on?', '+x.min+"'":''}${x.goals?', '+x.goals+' '+(x.goals>1?T('goals','goles'):T('goal','gol')):''}${x.assists?', '+T('assist','asist.'):''}</span><strong class="num">${dec(x.rating)}</strong></div>`).join('')}</div></div>
  <div class="next"><button type="button" class="go" id="ok">${C.phase==='jobs'?T('See what the board says','Ver qué dice la dirigencia'):T('Continue','Seguir')}</button></div>`);
  $('#ok').onclick=()=>{ busy=false; tab='today'; if(next)return next(); render(); top_() };
}
const stop=()=>{ if(!api)return; tab='today'; closeMatch?.close(); closeMatch=null; busy=false; shut(); view().classList.remove('full') };
window.CoachUI={report(a,r,next){ api=a; C=api.store?.C||null; view().classList.remove('full'); report(r,next) },show,render,stop,get busy(){return busy},peek:()=>closeMatch?.peek()};
}
