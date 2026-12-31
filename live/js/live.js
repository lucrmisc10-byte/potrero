// The live league, as a phone sees it: account, tonight's clock, the shared match and its instructions. It is loaded before
// app.js, which then keeps nothing by itself: it draws what the server says (Game.put) and sends what people do (LIVE.act).
//
//   LIVE_CONFIG = {url, key}     the Supabase project; key is the public one, safe to publish
//   LIVE_NET                     the tests put a pretend server here: {session, enter(kind,email,pass), leave(), call(action,args), log(match,after)}
{
const {$,$$,esc}=U, view=()=>$('#view'), nav=()=>$('#nav'), KEEP='potrero-live', SES='potrero-live-session', DELAY=3500;
const read=k=>{ try{ return JSON.parse(localStorage.getItem(k)||'null') }catch{ return null } }, write=(k,v)=>{ try{ v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v)) }catch{} };

// ---------- the server ----------
function supabase({url,key}) {
  let ses=read(SES), going=null; const H={apikey:key,'Content-Type':'application/json'};
  const keep=d=>{ ses=d&&d.access_token?{token:d.access_token,again:d.refresh_token,until:Date.now()+(d.expires_in-60)*1000}:null; write(SES,ses) };
  const token=(type,b)=>fetch(`${url}/auth/v1/token?grant_type=${type}`,{method:'POST',headers:H,body:JSON.stringify(b)});
  const fresh=async()=>{ const o=read(SES); if(o&&(!ses||o.until>ses.until))ses=o; if(ses&&Date.now()>ses.until)await (going??=token('refresh_token',{refresh_token:ses.again}).then(async r=>{ if(r.ok)keep(await r.json()); else if(r.status<500)keep(null) }).finally(()=>{going=null})); return ses };
  const fn=async(action,args,who)=>{ const r=await fetch(`${url}/functions/v1/league`,{method:'POST',headers:{...H,Authorization:'Bearer '+(who||key)},body:JSON.stringify({action,args})}); if(r.status===401&&who){ keep(null); return {error:'out'} } if(!r.ok)throw new Error('server '+r.status); return r.json() };
  return {
    get session(){return !!ses},
    async enter(kind,email,password) {
      if(kind==='new'){ const r=await fn('signup',{email,password}); if(r.error)return r }
      const r=await token('password',{email,password}); if(!r.ok)return {error:r.status===429?'many':r.status<500?'wrong':'server'}; keep(await r.json()); return {ok:true} },
    leave(){ if(ses)fetch(`${url}/auth/v1/logout?scope=local`,{method:'POST',headers:{...H,Authorization:'Bearer '+ses.token}}).catch(()=>{}); keep(null) },
    async call(action,args) { const s=await fresh(); if(!s)return {error:'out'}; return fn(action,args,s.token) },
    async log(match,after) { const r=await fetch(`${url}/rest/v1/orders?match=eq.${encodeURIComponent(match)}&n=gt.${after}&order=n&select=n,q`,{headers:{apikey:key}}); return r.ok?(await r.json()).map(x=>({...x.q,n:x.n})):[] } };
}
const NET=window.LIVE_NET||supabase(window.LIVE_CONFIG);

// ---------- state ----------
let s=null, off=0, note='', form='new', busy=0, watching=null, done=null, seenN=0, polls=0, nextTry=0, quietly=false;
const now=()=>Date.now()+off, kept=read(KEEP)||{}; if(kept.lang)Lang.set(kept.lang);
const TELL=()=>({wrong:T('That email and password do not match.','El mail y la contraseña no coinciden.'),exists:T('There is already an account with that email. Log in instead.','Ya hay una cuenta con ese mail. Entrá con ella.'),email:T('Check the email address.','Revisá el mail.'),password:T('The password needs at least 8 characters.','La contraseña necesita al menos 8 caracteres.'),many:T('Too many tries. Wait a few minutes.','Demasiados intentos. Esperá unos minutos.'),
  wait:T('You left your career today. You can start a new one after tonight’s match.','Hoy dejaste tu carrera. Podés empezar otra después del partido de esta noche.'),closed:T('Too late: the match is starting.','Llegaste tarde: ya empieza el partido.'),taken:T('Another person has just taken that club.','Otra persona acaba de tomar ese club.'),gone:T('Somebody else signed him first, or you cannot pay him any more.','Otro lo fichó antes, o ya no te alcanza.'),out:T('Log in again.','Entrá de nuevo.'),no:T('That is not possible right now.','Ahora no se puede.'),server:T('Cannot reach the league. Check your connection and try again.','No se puede llegar a la liga. Revisá tu conexión y probá de nuevo.')});
const tell=e=>TELL()[e]||TELL().server;
function toast(t) { let d=$('.lv-toast'); if(!d){ d=document.createElement('div'); d.className='lv-toast'; d.setAttribute('role','status'); document.body.append(d) } d.textContent=t; d.hidden=false; clearTimeout(toast.t); toast.t=setTimeout(()=>{d.hidden=true},4500) }
async function call(action,args={}) {
  const t0=Date.now(); let r; try{ r=await NET.call(action,{...args,lang:Lang.code}) }catch(e){ console.warn(e); r={error:'server'} }
  if(r.now){ const t1=Date.now(); off=r.now-(t0+t1)/2 } if(r.error==='out'){ s=null; NET.leave() } return r;
}
function take(r,soft) { s=r; Game.put(r,soft) }
// everything a person does goes through here, one after the other
let line=Promise.resolve(), waits=0;
// a score is not lost to a bad moment of the connection: it is sent again. The server knows when it already has it.
const act=(action,args,soft)=>{ waits++; return line=line.then(async()=>{ let r=await call(action,args); if(action==='train')for(const w of [1500,4000,8000]){ if(r.error!=='server')break; await new Promise(ok=>setTimeout(ok,w)); r=await call(action,args) } waits--; if(r.error){ if(action!=='state'||r.error!=='server')toast(tell(r.error)); if(r.error==='out')return Game.render(); const f=action==='state'?null:await call('state'); if(f&&!f.error)take(f); return r } note=''; if(waits)s=r; else take(r,soft); return r }) };

// ---------- screens that come before the game ----------
function cover() {
  const v=view(); if(!NET.session){ door(); return true }
  if(!s){ nav().hidden=true; v.innerHTML=`<div class="pad stack lv-wait"><h1>Potrero</h1><p>${note||T('Entering the league…','Entrando a la liga…')}</p>${note?`<button type="button" class="go" id="rt">${T('Try again','Probar de nuevo')}</button>`:''}</div>`; const b=$('#rt'); if(b)b.onclick=()=>{ note=''; Game.render(); enter() }; return true }
  if(s.match&&done!==s.match.id){ watch(); return true }
  if(s.W.state==='live'&&(done||Game.S||Game.K?.C?.club)&&s.match){ waiting(); return true }
  if(reading){ paper(); return true }
  if(s.me.report){ report(); return true }
  return false;
}
function door() {
  nav().hidden=true; const nw=form==='new', v=view(), was=$('#em')?.value||'';
  v.innerHTML=`<div class="shot tall">${Art.photo('champion')}</div><div class="pad stack lv-door"><button type="button" class="lang" id="lg">${T('Español','English')}</button><h1>Potrero</h1><p>${T('One league for everybody. You are one footballer, or one coach. Play your match situations during the day, and at 21:00 Buenos Aires time every match is played live.','Una sola liga para todos. Sos un jugador, o un técnico. Jugás tus situaciones de partido durante el día y a las 21, hora de Buenos Aires, se juegan todos los partidos en vivo.')}</p>
  <form id="fm" class="stack"><label>${T('Email','Mail')}<input id="em" type="email" autocomplete="email" required value="${esc(was)}"></label><label>${T('Password','Contraseña')}<input id="pw" type="password" autocomplete="${nw?'new-password':'current-password'}" minlength="8" required></label>${nw?`<p class="sub">${T('At least 8 characters. Do not reuse one from another site.','Al menos 8 caracteres. No repitas la de otro sitio.')}</p>`:''}${note?`<p class="note" role="alert">${note}</p>`:''}
  <button class="go" id="in">${nw?T('Sign up','Crear cuenta'):T('Log in','Entrar')}</button></form><button type="button" class="plain" id="sw">${nw?T('I already have an account','Ya tengo cuenta'):T('Create an account','Crear una cuenta')}</button>
  <p class="sub"><a href="../test/">${T('Or play the test version, alone and without an account','O jugá la versión de prueba, sin cuenta y sin esperar a las 21')}</a></p></div>`;
  $('#lg').onclick=()=>{ Game.lang() }; $('#sw').onclick=()=>{ form=nw?'old':'new'; note=''; door() };
  $('#fm').onsubmit=async e=>{ e.preventDefault(); const b=$('#in'), em=$('#em').value.trim(), pw=$('#pw').value; if(b.disabled)return; b.disabled=true; b.textContent=T('One moment…','Un momento…'); let r; try{ r=await NET.enter(form,em,pw) }catch{ r={error:'server'} }
    if(r.error){ note=tell(r.error); if(r.error==='exists')form='old'; door(); $('#em').value=em; return } note=''; Game.render(); enter() };
}
async function enter() { const r=await call('state'); if(r.error){ note=tell(r.error); return Game.render() } note=''; take(r) }

// ---------- nine o'clock ----------
const simNow=()=>(now()-s.match.ko-DELAY)/1000*Server_RATE, Server_RATE=3;
function watch() {
  const M=s.match; reading=0; if(watching?.id===M.id)return; watching?.view.close(); nav().hidden=true; const v=view(); v.innerHTML=''; v.classList.add('full'); v.scrollTop=0;
  const me=s.me.kind==='player'?'f-'+s.me.uid:null, side=M.t, all=[M.setup.home,M.setup.away].flatMap(t=>[...t.players,...t.bench]), by=new Map(all.map(p=>[p.id,p])), at=simNow(), log=M.log||[]; seenN=Math.max(0,...log.map(q=>q.n||0));
  const h=MatchView.open({el:v,setup:M.setup,log,me,benched:me?!M.start:false,startT:Math.max(0,Math.min(Match.LENGTH,at)),speeds:[1],live:{now:simNow,send:q=>call('order',{q}).then(r=>{ if(r.error)toast(tell(r.error)) })},
    coach:me?null:{side,place:(shape,ids)=>Coach.arrange(ids.map(id=>by.get(id)),shape).map(p=>p.id)},onDone(){ watching=null; done=M.id; v.classList.remove('full'); s.later?take(s.later):Game.render() }});
  watching={id:M.id,view:h,M};
}
// an instruction came too late to be shown in its place: open the match again with all of them, at the same moment
function reopen() { const w=watching; watching=null; w.view.close(); watch() }
function waiting() { nav().hidden=true; view().innerHTML=`<div class="pad stack lv-wait"><h1>${T('Full time','Final')}</h1><p>${T('The league is writing down the results of the night. A few seconds.','La liga está anotando los resultados de la noche. Unos segundos.')}</p></div>` }
function report() {
  nav().hidden=true; const r=s.me.report, v=view(), next=()=>{ s.me.report=null; if(ready())readPaper(); act('seen') };
  if(r.kind==='player'){ v.classList.remove('full'); v.innerHTML=''; Screens.report(v,{S:Game.S,report:r.rep,friends:Group.friends().filter(f=>f.attrs),onNext:next}) } else Game.coachReport(r.rep,next); v.scrollTop=0;
}

// the newspaper: after your own report, or whenever you like
let reading=0; const ready=()=>!!window.Paper&&Paper.ready(s?.W.last?.paper);
function readPaper() { if(!ready())return Game.render(); reading=s.W.last.night; view().innerHTML=''; paper() }
function paper() { const v=view(); if(v.querySelector('.pp'))return; if(!ready()){ reading=0; return Game.render() } nav().hidden=true; v.classList.remove('full'); Paper.open(v,{N:s.W.last.paper,me:s.me.uid,onNext(){ reading=0; Game.render(); v.scrollTop=0 }}) }

// once a second: is it time for something?
async function beat() {
  if(!s||s.later||document.hidden)return; const t=now(), W=s.W;
  if(watching&&!busy&&t<s.match.ko+6e5){ if(++polls%2===0){ busy=1; try{ const l=(await NET.log(watching.id,seenN)); if(l.length&&watching){ seenN=Math.max(seenN,...l.map(q=>q.n)); watching.M.log=[...(watching.M.log||[]),...l]; if(!watching.view.feed(l))reopen() } }catch{} busy=0 } }
  const late=W.state==='open'?t-W.next:t-(W.ko+612e3); if(late<0||t<nextTry)return;
  if(W.state==='open'&&Game.busy)Game.halt();
  nextTry=t+(late<6e4?3500:3e4); if(quietly)return; quietly=true; const r=await call('tick'); if(!r.error){ const f=await call('state'); if(!f.error&&(f.W.state!==W.state||f.W.night!==W.night)){ nextTry=0; if(!(watching&&f.W.state==='open'))take(f); else s={...s,later:f} } } quietly=false;
}
setInterval(beat,1000); addEventListener('visibilitychange',()=>{ if(!document.hidden&&s&&!watching&&!Game.busy)act('state') });

// ---------- the friends' table ----------
function league(el) {
  const by=league.by||'form', P=Group.rows, dec=x=>{ const t=(+x).toFixed(1); return Lang.code==='es'?t.replace('.',','):t }, me=s.me.uid, S=Game.S, pl=P.filter(r=>r.kind==='player').map(r=>({...r,score:by==='form'?U.avg(r.form):r.legend})).sort((a,b)=>b.score-a.score||b.goals-a.goals), co=P.filter(r=>r.kind==='coach').sort((a,b)=>b.rating-a.rating), club=id=>id?esc(CLUB[id].name):T('No club yet','Todavía sin club');
  const row=(r,i,big,sub,line)=>`<div class="rank ${r.id===me?'me':''}"><strong class="num">${i+1}</strong>${r.club?Art.jersey(r.club,r.name,r.num,150):'<i class="nokit"></i>'}<div><h3>${esc(r.name)}</h3><span>${line}</span></div><div class="r"><strong class="num">${big}</strong><span>${sub}</span></div></div>`;
  const rel=r=>{ if(r.id===me||!S||!r.club)return r.id===me?T('You','Vos'):''; if(r.club===S.club)return r.role===S.role?T('Fighting you for the same place','Pelea tu mismo puesto'):T('Teammate','Compañero de equipo'); const d=Sim.meets(S,r.club); return d?T('Rival, you meet on matchday ','Rival, se cruzan en la fecha ')+d:'' };
  el.innerHTML=`<div class="shot team">${Art.photo("potrero")}</div><div class="pad stack"><div><h1>${T('Everybody','Todos')}</h1><p class="sub">${T(`${P.length} ${P.length===1?'person plays':'people play'} in this league. The rest are computer players.`,`${P.length===1?'1 persona juega':P.length+' personas juegan'} en esta liga. El resto son jugadores de la compu.`)}</p></div>${letterButton()}
  <div class="seg" role="group">${[['form',T('Form','Momento')],['all',T('All time','Histórico')]].map(([k,n])=>`<button type="button" data-b="${k}" aria-pressed="${k===by}">${n}</button>`).join('')}</div>
  <div class="ranks">${pl.map((r,i)=>{ const v=S?.versus?.[r.id], x=rel(r); return row(r,i,by==='form'?(r.form.length?dec(r.score):'–'):r.score,by==='form'?r.fgoals+' '+T('goals','goles'):r.titles+' '+T('titles','títulos'),`${r.role?T(...ROLES[r.role].name)+', ':''}${club(r.club)}${x?`<br>${x}`:''}${v?`<br>${T(`Duels: you ${v.w}, ${esc(r.name)} ${v.l}`,`Duelos: vos ${v.w}, ${esc(r.name)} ${v.l}`)}`:''}`) }).join('')||`<p class="note">${T('No players yet.','Todavía no hay jugadores.')}</p>`}</div>
  ${co.length?`<h2>${T('Coaches','Técnicos')}</h2><div class="ranks">${co.map((r,i)=>row(r,i,r.rating,T('rating','puntaje'),`${club(r.club)}<br>${T(`${r.wins} wins in ${r.games}`,`${r.wins} ganados de ${r.games}`)}`)).join('')}</div>`:''}
  ${s.W.last?(ready()?Paper.card(s.W.last.paper):'')+nightBox():''}<h2>${T('Bring your friends','Sumá a tus amigos')}</h2><p>${T('Send them this page. They sign up and are in the same league tonight.','Mandales esta página. Se crean una cuenta y esta noche ya están en la misma liga.')}</p><button type="button" class="plain" id="sh">${T('Copy the link','Copiar el link')}</button></div>`;
  $('#fb',el).onclick=letter; if($('#pp',el))$("#pp",el).onclick=readPaper; $$('[data-b]',el).forEach(b=>b.onclick=()=>{ league.by=b.dataset.b; const y=el.scrollTop; league(el); el.scrollTop=y });
  $('#sh').onclick=async()=>{ const u=location.origin+location.pathname; try{ if(navigator.share&&/Mobi/.test(navigator.userAgent))await navigator.share({title:'Potrero',url:u}); else { await navigator.clipboard.writeText(u); toast(T('Link copied.','Link copiado.')) } }catch(e){ if(e.name!=='AbortError')toast(u) } };
}
// ---------- the letterbox: what people would change, and what is broken ----------
const letterButton=()=>`<button type="button" class="go alt" id="fb">${T('Send feedback','Mandar feedback')}</button>`;
let draft={kind:'idea',text:''};
function letter() {
  if($('.lv-letter'))return; const d=document.createElement('dialog'), box=()=>$('#ft',d); d.className='lv-letter'; d.setAttribute('aria-labelledby','fh');
  d.innerHTML=`<form class="stack"><h2 id="fh">${T('What would you change?','¿Qué cambiarías?')}</h2><p class="sub">${T('It goes straight to the people who make the game, with your player’s name.','Les llega directo a los que hacen el juego, con el nombre de tu jugador.')}</p>
  <div class="seg three" role="group">${[['idea',T('Idea','Idea')],['bug',T('Bug','Error')],['other',T('Other','Otra cosa')]].map(([k,n])=>`<button type="button" data-k="${k}" aria-pressed="${k===draft.kind}">${n}</button>`).join('')}</div>
  <label>${T('Your message','Tu mensaje')}<textarea id="ft" rows="6" maxlength="1500" required>${esc(draft.text)}</textarea></label><p class="note" role="alert" hidden></p><button class="go">${T('Send','Mandar')}</button><button type="button" class="plain" id="fc">${T('Close','Cerrar')}</button></form>`;
  const say=t=>{ const p=$('[role=alert]',d); p.textContent=t; p.hidden=!t }; document.body.append(d); d.onclose=()=>{ draft.text=box().value; d.remove() };
  $$('[data-k]',d).forEach(b=>b.onclick=()=>{ draft.kind=b.dataset.k; $$('[data-k]',d).forEach(x=>x.setAttribute('aria-pressed',x===b)) }); $('#fc',d).onclick=()=>d.close();
  $('form',d).onsubmit=async e=>{ e.preventDefault(); const b=$('.go',d), text=box().value.trim(); if(b.disabled)return; if(text.length<3)return say(T('Write a few words first.','Escribí unas palabras primero.')); b.disabled=true; b.textContent=T('Sending…','Mandando…'); say('');
    const r=await call('feedback',{kind:draft.kind,text,screen:`${innerWidth}x${innerHeight}`,phone:navigator.userAgent}); if(!r.error){ draft.text=box().value=''; if(d.open)d.close(); return toast(T('Thank you, it is in.','¡Gracias! Ya llegó.')) }
    b.disabled=false; b.textContent=T('Send','Mandar'); if(r.error==='out'){ d.close(); return Game.render() } say(r.error==='many'?T('That is twenty today. Come back tomorrow.','Ya mandaste veinte hoy. Seguimos mañana.'):tell(r.error)) };
  d.showModal();
}
const nightBox=()=>`<h2>${T('Last night','Anoche')}</h2><ul class="lv-res">${s.W.last.scores.map(([h,a,x,y,p,f])=>`<li><span>${esc(CLUB[h].name)}</span><b class="num">${x}-${y}</b><span>${esc(CLUB[a].name)}${p?` (${p[0]}-${p[1]})`:''}${f?' <small>'+T('friendly','amistoso')+'</small>':''}</span></li>`).join('')}</ul>`;

// The code that asks about friends keeps asking the same questions; here the answers come with every state.
window.Group={state:'ready',joined:true,id:null,name:'',canEdit:false,rows:[],onChange(){},onCloud(){},start(){},sync(){},leave(){},friends(){ return this.rows.filter(r=>r.id!==this.id&&r.club) },at(c){ return this.friends().filter(r=>r.club===c) }};

// ---------- the coach's desk: done here at once, and told to the server ----------
let ops=[];
function wrap() { const C0={...Coach}; for(const op of ['sell','renew','release','renewAll','fill','buy'])Coach[op]=(C,...args)=>{ const r=C0[op](C,...args); if(r)ops.push({op,args}); return r };
  for(const op of ['take','start'])Coach[op]=(C,...args)=>{ flush(C,[{op,args}],true); return false } }
function flush(C,more=[],loud=false) { const l=[...ops,...more]; ops=[]; if(C.club&&!loud)l.push({op:'set',args:[{shape:C.shape,style:C.style,xi:C.xi}]}); if(l.length)act('desk',{ops:l},!loud) }

window.LIVE={cover,act,league,read:readPaper,news:()=>s?.W.last?.paper,letter,letterButton,flush,toast,get state(){return s},now,get kept(){return kept},keep(o){ Object.assign(kept,o); write(KEEP,kept) },
  boss(club){ const id=s?.W.coaches[club]; return id&&id!==s.me.uid?Group.rows.find(r=>r.id===id)||null:null },
  left(){ return s?Math.max(0,s.W.next-now()):0 }, start(){ wrap(); Game.render(); if(NET.session)enter() },
  leave(){ watching?.view.close(); watching=null; NET.leave(); s=null; done=null; form='old'; note=''; Game.put(null) }, watching:()=>watching, beat};
}
