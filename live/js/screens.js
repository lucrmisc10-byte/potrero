// The four big screens: first five minutes, squad status, my player, match report.
// Each one paints into the element it is given and keeps no career data of its own.
{
const esc=U.esc, $=U.$, $$=U.$$, clamp=U.clamp;
const pair=p=>Array.isArray(p)?T(p[0],p[1]):p==null?'':String(p);
const loc=s=>T(s,String(s).replace(/(\d)\.(\d)/g,'$1,$2'));                     // the same comma inside text made elsewhere
const dec=(x,d=1)=>T((+x).toFixed(d),(+x).toFixed(d).replace('.',','));      // 7.4 in English, 7,4 in Spanish
const sdec=(x,d=1)=>(x>0?'+':x<0?'−':'')+dec(Math.abs(x),d);
// Reasons for a role: {t,d} if Player signs them itself; until then the sign is read from its known sentences.
const AGAINST=/is short for|will lose|not your thing|push you around|cost you|tire you|only for standing|low ceiling|es poco para|vas a perder|no es lo tuyo|te van a mover|te cuesta girar|te cansan|solo para apoyar|techo bajo/, EVEN=/^Nothing for it|^Nada a favor/;
const reason=w=>{ if(w&&w.t!=null)return [String(w.t),w.d]; const s=pair(w); return [s,EVEN.test(s)?0:AGAINST.test(s)?-1:1] };
const plural=(n,one,many)=>n+' '+(n===1?one:many);
const roleName=r=>pair(ROLES[r].name), roleShort=r=>pair(ROLES[r].short), skillName=k=>pair(SKILLS[k]);
const nav=()=>window.Engine?.Sound;                                            // sound is a bonus: screens work without the engine
let uid=0;

// ---------- small pieces ----------
const BUILD={slim:()=>T('Slim','Flaco'),athletic:()=>T('Athletic','Atlético'),stocky:()=>T('Stocky','Macizo'),powerful:()=>T('Powerful','Potente')};
const footName=f=>f==='L'?T('Left','Zurda'):T('Right','Derecha');
const footWho=f=>f==='L'?T('Left-footed','Zurdo'):T('Right-footed','Derecho');
const WEAK=()=>['',T('Only for standing on','Solo para apoyarse'),T('Clumsy','Torpe'),T('Gets by','Zafa'),T('Good','Buena'),T('As good as the other','Igual que la otra')];
const pips=(n,max=5)=>`<span class="sc-pips" aria-hidden="true">${Array.from({length:max},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</span>`;
const DRILLS={run:['Run','Desmarque'],control:['Touch','Control'],finish:['Finish','Definición'],header:['Header','Cabezazo'],pass:['Pass','Pase'],dribble:['Dribble','Gambeta'],cross:['Cross','Centro'],tackle:['Tackle','Quite'],intercept:['Intercept','Anticipo'],saves:['Saves','Atajadas'],claim:['Claim','Salida']};
const drillName=id=>{ try{ return window.Drills?.[id]?.info?.name?.()||pair(DRILLS[id]) }catch{ return pair(DRILLS[id]) } };

const STAR='M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.2L12 18l-6.3 3.5L7 14.3l-5.2-5 7.1-.9Z';
function stars(n) {
  n=clamp(Math.round(n*2)/2,0,5);
  const one=i=>{ const f=clamp(n-i,0,1), id='st'+(++uid);
    return `<svg viewBox="0 0 24 24">${f===.5?`<clipPath id="${id}"><rect width="12" height="24"/></clipPath>`:''}<path d="${STAR}" class="off"/>${f?`<path d="${STAR}" class="on" ${f===.5?`clip-path="url(#${id})"`:''}/>`:''}</svg>` };
  return `<span class="sc-stars" role="img" aria-label="${dec(n,n%1?1:0)} ${T('of 5 stars','de 5 estrellas')}">${[0,1,2,3,4].map(one).join('')}</span>`;
}

// ---------- the body, seen from behind ----------
// Drawn in centimetres with the feet at y=0, so a 195 cm player is 195 units tall next to the ruler.
const BUILDS={ // half-widths as a share of height: shoulders, waist, arm, thigh, calf
  slim:[.113,.069,.0185,.040,.027], athletic:[.130,.077,.0235,.047,.032], stocky:[.134,.101,.027,.056,.037], powerful:[.150,.093,.0315,.059,.038]};
function figure(body, club, name='', num='', opt={}) {
  const H=body.h, heavy=Math.pow(clamp(body.w/(H/100)**2/23.5,.78,1.3),.55), c=typeof club==='string'?CLUB[club]:club;
  const [sh,wa,arm,thigh,calf]=(BUILDS[body.build]||BUILDS.athletic).map(x=>x*H*heavy), Y=p=>-H*p, id='f'+(++uid);
  const skin='#b9764c', dark='#8f5634', line='#0e2a3d', shorts=c.pat==='plain'&&c.c1!=='#ffffff'?c.c2:'#17212b';
  const headH=11.6+(H-180)*.02, headW=headH*.8, neck=headW*.5+arm*.5;
  const kx=Math.max(thigh*.92+1.6,wa*.52), fx=kx+1.6, ox=sh+arm*2.1+1;
  // a filled shape with the shaded right-hand side the stadium player has
  const solid=(d,fill,shade,from,stroke=1.1)=>{ const k=id+(++uid); return `<clipPath id="${k}"><path d="${d}"/></clipPath><path d="${d}" fill="${fill}"/><rect x="${from}" y="${-H}" width="60" height="${H+4}" fill="${shade}" clip-path="url(#${k})"/>${stroke?`<path d="${d}" fill="none" stroke="${line}" stroke-width="${stroke}" stroke-linejoin="round"/>`:''}` };
  const leg=s=>{ const x=v=>s*v, d=`M${x(kx-thigh*.8)} ${Y(.33)}L${x(kx-thigh*.6)} ${Y(.262)}Q${x(kx-calf*1.5)} ${Y(.2)} ${x(fx-calf*.55)} ${Y(.035)}H${x(fx+calf*.55)}Q${x(kx+calf*1.75)} ${Y(.2)} ${x(kx+thigh*.62)} ${Y(.262)}L${x(kx+thigh*.85)} ${Y(.33)}Z`, k=id+'l'+(s>0?'r':'l');
    const strong=(s<0?'L':'R')===body.foot, w=calf*.82+1.4, bh=H*.047, boot=`M${x(fx)-w*.82} ${-bh}Q${x(fx)} ${-bh-2.2} ${x(fx)+w*.82} ${-bh}L${x(fx)+w*1.12} -1.6Q${x(fx)+w*1.1} 0 ${x(fx)+w*.8} 0H${x(fx)-w*.8}Q${x(fx)-w*1.1} 0 ${x(fx)-w*1.12} -1.6Z`;
    return `<clipPath id="${k}"><path d="${d}"/></clipPath><g clip-path="url(#${k})"><rect x="-60" y="${-H}" width="120" height="${H}" fill="${skin}"/><rect x="-60" y="${Y(.225)}" width="120" height="${H}" fill="${c.c1}"/><rect x="-60" y="${Y(.225)}" width="120" height="${H*.02}" fill="${c.c2}"/><rect x="${x(kx)+calf*.35}" y="${-H}" width="${thigh*2}" height="${H}" fill="#04121d" opacity=".22"/></g><path d="${d}" fill="none" stroke="${line}" stroke-width="1"/>
     <path class="${strong?'sc-strong':''}" d="${boot}" fill="${strong&&!opt.plainBoots?'#f6b40e':'#17212b'}" stroke="${line}" stroke-width="1.2"/><path d="M${x(fx)} ${-bh-.6}V-3" stroke="${strong&&!opt.plainBoots?'#0e2a3d':'#5b7488'}" stroke-width="1"/>` };
  const limb=s=>{ const x=v=>s*v; return `<g stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M${x(sh+arm*.6)} ${Y(.75)}L${x(sh+arm*1.15+.8)} ${Y(.625)}" stroke="${s>0?dark:skin}" stroke-width="${arm*1.95}"/><path d="M${x(sh+arm*1.15+.8)} ${Y(.625)}L${x(sh+arm*1.2+2.2)} ${Y(.5)}" stroke="${s>0?dark:skin}" stroke-width="${arm*1.55}"/></g><ellipse cx="${x(sh+arm*1.2+2.2)}" cy="${Y(.475)}" rx="${arm*.72+.7}" ry="${H*.024}" fill="${s>0?dark:skin}"/>` };
  const half=s=>[[neck,.866],[sh*.7,.84],[sh+arm*.55,.822],[sh+arm*1.35,.768],[ox,.69],[sh+arm*.05,.672],[sh-arm*.95,.745],[sh-arm*1.05,.66],[wa*1.02,.62],[wa,.56],[wa*1.05+.8,.468]].map(([x,y])=>[s*x,Y(y)].map(v=>v.toFixed(2)).join(' '));
  const r=half(1), l=half(-1);
  const shirt=`M0 ${Y(.848)}Q${neck*.7} ${Y(.848)} ${r[0]}L${r[1]}Q${r[2]} ${r[3]}L${r[4]}L${r[5]}L${r[6]}C${r[7]} ${r[8]} ${r[9]}L${r[10]}Q0 ${Y(.456)} ${l[10]}L${l[9]}C${l[8]} ${l[7]} ${l[6]}L${l[5]}L${l[4]}L${l[3]}Q${l[2]} ${l[1]}L${l[0]}Q${-neck*.7} ${Y(.848)} 0 ${Y(.848)}Z`;
  const b=c.c2, pat={plain:`<path d="M0 60 30 30 12 24-10 60ZM100 60 70 30 88 24l22 36Z" fill="${b}" opacity="0"/>`,stripes:[12,30,48,66,84].map(x=>`<rect x="${x-3}" width="9" height="100" fill="${b}"/>`).join(''),hoop:`<rect y="40" width="100" height="22" fill="${b}"/>`,sash:`<path d="M20 0H36L82 86V100H72Z" fill="${b}"/>`,halves:`<rect x="50" width="50" height="100" fill="${b}"/>`,vee:`<path d="M20 10 50 54 80 10 90 18 50 76 10 18Z" fill="${b}"/>`}[c.pat];
  const top=Y(.866), tall=H*.41, trim=c.pat==='plain'?`<path d="M${l[4]}L${l[5]}M${r[4]}L${r[5]}M${l[0]}Q${-neck*.7} ${Y(.848)} 0 ${Y(.848)}Q${neck*.7} ${Y(.848)} ${r[0]}" fill="none" stroke="${b}" stroke-width="5"/>`:'';
  const room=2*(sh-arm), nameSize=Math.min(8.4,room/Math.max(4,String(name).length)*1.75), numSize=Math.min(H*.2,wa*1.75);
  const text=num===''&&name===''?'':`<g class="sc-ink" font-family="Archivo,sans-serif" font-weight="800" font-stretch="75%" text-anchor="middle" fill="#fff" stroke="${line}" paint-order="stroke" stroke-linejoin="round"><text y="${Y(.772)}" font-size="${nameSize}" stroke-width="2">${esc(String(name).toUpperCase())}</text><text y="${Y(.755)+numSize*.88}" font-size="${numSize}" stroke-width="4">${esc(num)}</text></g>`;
  const player=`<g class="sc-man"><ellipse cx="4" cy="1" rx="${kx+thigh*2+8}" ry="4.5" fill="#08281a" opacity=".4"/>${limb(-1)}${limb(1)}${leg(-1)}${leg(1)}
   ${solid(`M${-wa*1.04} ${Y(.5)}H${wa*1.04}L${kx+thigh+2.4} ${Y(.292)}Q${kx} ${Y(.28)} 1.6 ${Y(.292)}L0 ${Y(.345)}L-1.6 ${Y(.292)}Q${-kx} ${Y(.28)} ${-kx-thigh-2.4} ${Y(.292)}Z`,shorts,'#04121d33',wa*.45)}
   <rect x="${-neck*.72}" y="${-H+headH*1.5}" width="${neck*1.44}" height="${H*.09}" fill="#a2653f"/>
   <clipPath id="${id}"><path d="${shirt}"/></clipPath><g clip-path="url(#${id})"><rect x="-60" y="${-H}" width="120" height="${H}" fill="${c.c1}"/><g transform="translate(${-ox} ${top}) scale(${2*ox/100} ${tall/100})">${pat}<path d="M64 0h40v100H70Q80 50 64 0Z" fill="#04121d" opacity=".16"/></g>${trim}</g><path d="${shirt}" fill="none" stroke="${line}" stroke-width="1.5" stroke-linejoin="round"/>${text}
   <g transform="translate(0 ${-H+headH}) scale(${headW/22} ${headH/27})"><ellipse rx="22" ry="27" fill="${skin}"/><ellipse cx="-22" cy="4" rx="4" ry="6" fill="${skin}"/><ellipse cx="22" cy="4" rx="4" ry="6" fill="${dark}"/><path d="M-23 6Q-28-27 0-27T23 6q-2 14-9 17-14 6-28 0-7-4-9-17Z" fill="#2a1a12"/><path d="M14-23q12 10 9 29-2 14-9 17 6-24 0-46Z" fill="#160c07"/></g></g>`;
  if(!opt.ruler) return `<svg class="sc-figure" viewBox="${-ox-6} ${-H-4} ${2*ox+12} ${H+11}" role="img" aria-label="${esc(bodyLine(body))}">${player}</svg>`;
  // against the wall: a line every 10 cm, the player's own height in yellow
  let wall=''; for(let h=0;h<=210;h+=10){ const big=h>=150; wall+=`<path d="M-400 ${-h}H400" stroke="#fff" stroke-width="${big?1:.5}" opacity="${big?.8:.35}"/>`; if(big&&h<=200&&(H<h-2||H>h+12))wall+=`<text x="-74" y="${-h-2}" class="sc-tick">${h}</text>` }
  const fromFoot=body.foot==='L'?-1:1, bx=fromFoot*(fx+calf+3);
  return `<svg class="sc-figure sc-wall" viewBox="-76 -211 152 226" role="img" aria-label="${esc(bodyLine(body))}">${wall}<rect x="-400" y="-3" width="800" height="60" fill="#1d4c2f"/><rect x="-400" y="5" width="800" height="60" fill="#1a4329"/>${player}
   <g class="sc-mark"><path d="M-400 ${-H}H400" stroke="#f6b40e" stroke-width="2"/><g transform="translate(76 ${-H})"><rect x="-46" y="-9" width="46" height="18" rx="3" fill="#f6b40e"/><text x="-23" y="5" text-anchor="middle" class="sc-tick sc-tall">${H} cm</text></g></g>
   <g class="sc-footmark"><path d="M${bx} -5h${fromFoot*7}" stroke="#0e2a3d" stroke-width="1.6"/><text x="${bx+fromFoot*9}" y="0" text-anchor="${fromFoot<0?'end':'start'}">${body.foot==='L'?T('Left','Zurda'):T('Right','Derecha')}</text></g></svg>`;
}
const bodyLine=b=>`${b.h} cm, ${b.w} kg, ${(BUILD[b.build]||(()=>b.build))()}, ${footWho(b.foot)}`;


// ---------- 1. the first five minutes ----------
// What has been typed survives a language change or a reroll, both of which repaint everything.
const memo={key:'',step:0,name:'',num:'',fav:'',role:'',shown:'',rolled:false};
function onboarding(el,opts) {
  let draft=opts.draft, canReroll=!!opts.canReroll, timers=[]; const clubs=opts.clubs||CLUBS;
  const keyOf=d=>JSON.stringify(d.body)+d.attrs.pace; if(memo.key!==keyOf(draft))Object.assign(memo,{key:keyOf(draft),step:0,role:'',shown:'',rolled:false});
  if(!memo.fav)memo.fav=clubs.some(c=>c.id==='RAC')?'RAC':clubs[0].id;
  const fits=()=>Player.fit(draft), best=f=>Object.keys(ROLES).sort((a,b)=>f[b].stars-f[a].stars||f[b].top-f[a].top)[0];
  const stop=()=>{timers.forEach(clearTimeout);timers=[]}, later=(f,ms)=>timers.push(setTimeout(()=>{ if(el.contains(root))f() },ms));
  let root;
  const go=n=>{ stop(); memo.step=clamp(n,0,4); paint(); el.scrollTop=0; const h=$('h1',root); if(h){h.tabIndex=-1;h.focus({preventScroll:true})} };
  const shell=(body,foot,pic)=>{
    el.innerHTML=`<div class="sc-ob ${pic?'photo':''}">${pic?Art.photo(pic):''}<header><button type="button" class="sc-back" ${memo.step?'':'hidden'}>${T('Back','Volver')}</button><div class="sc-steps" role="img" aria-label="${T('Step','Paso')} ${memo.step+1} ${T('of','de')} 5">${[0,1,2,3,4].map(i=>`<i class="${i<=memo.step?'on':''}"></i>`).join('')}</div><button type="button" class="lang sc-lang">${T('Español','English')}</button></header><div class="sc-body">${body}</div><footer>${foot}</footer></div>`;
    root=el.firstElementChild; $('.sc-back',root).onclick=()=>go(memo.step-1);
    $('.sc-lang',root).onclick=()=>{ opts.onLang?opts.onLang():Lang.set(Lang.code==='es'?'en':'es'); stop(); paint() };
  };
  const next=t=>`<button type="button" class="go sc-next">${t}</button>`;
  const paint=()=>[hello,you,draw,place,day][memo.step]();

  function hello() {
    const row=(h,p)=>`<li><h2>${h}</h2><p>${p}</p></li>`;
    shell(`<div class="pad stack"><h1>${T('From the potrero to legend','Del potrero a leyenda')}</h1><ol class="sc-beats">${row(T('Train by day','Entrená de día'),T('Three short drills with your thumb.','Tres ejercicios cortos con el pulgar.'))}${row(T('Match at nine','Partido a las nueve'),T('Watch it live and tell your player what to do.','Miralo en vivo y dale órdenes a tu jugador.'))}${row(T('Grow to legend','Crecé hasta ser leyenda'),T('Win your place, change clubs, lift titles.','Ganate el puesto, cambiá de club, levantá copas.'))}</ol></div>`,next(T('Start my career','Empezar mi carrera'))+(opts.onCoach?`<button type="button" class="plain sc-coach">${T('Or be the coach','O ser el técnico')}</button>`:''),'potrero');
    $('.sc-next',root).onclick=()=>go(1); const co=$('.sc-coach',root); if(co)co.onclick=opts.onCoach;
  }

  function you() {
    shell(`<div class="sc-shirt">${Art.photo('alone')}<div id="scShirt"></div></div><form class="pad stack" id="scForm"><h1>${T('Who are you?','¿Quién sos?')}</h1><div class="two"><label>${T('Name on the shirt','Nombre en la camiseta')}<input id="scName" maxlength="12" autocomplete="off" autocapitalize="words" placeholder="Pibe"></label><label>${T('Number','Número')}<input id="scNum" inputmode="numeric" maxlength="2" placeholder="10"></label></div>
     <label>${T('The club you support','El club del que sos hincha')}<select id="scFav">${clubs.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
     <p class="sub">${T('You will start at a smaller club. Sign for yours one day and legend points count for more.','Vas a arrancar en un club más chico. Si un día firmás para el tuyo, los puntos de leyenda valen más.')}</p><button hidden></button></form>`,next(T('Next: draw my body','Sigue: sortear mi cuerpo')));
    const n=$('#scName',root), u=$('#scNum',root), f=$('#scFav',root); n.value=memo.name; u.value=memo.num; f.value=memo.fav;
    const show=()=>{ u.value=u.value.replace(/\D/g,''); memo.name=n.value.trim(); memo.num=u.value.replace(/^0+/,''); memo.fav=f.value; $('#scShirt',root).innerHTML=`<b>${esc(memo.name||'Pibe')}</b><span class="num">${esc(memo.num||'10')}</span>` };
    show(); $('#scForm',root).oninput=show; $('#scForm',root).onsubmit=e=>{e.preventDefault();show();go(2)}; $('.sc-next',root).onclick=()=>{show();go(2)};
  }

  function draw() {
    const b=draft.body, gift=Player.gifts?.[b.gift], seen=memo.shown===memo.key, club=CLUB[memo.fav], name=memo.name||'Pibe', num=memo.num||'10';
    const fact=(k,v,x='')=>`<div><span>${k}</span><strong class="num">${v}</strong>${x}</div>`;
    const facts=`<div class="sc-facts">${fact(T('Height','Altura'),`${b.h} <small>cm</small>`)}${fact(T('Weight','Peso'),`${b.w} <small>kg</small>`)}${fact(T('Build','Físico'),BUILD[b.build]())}
      ${fact(T('Strong foot','Pierna hábil'),footName(b.foot),`<em>${T('The yellow boot','El botín amarillo')}</em>`)}<div class="sc-w2"><span>${T('Weak foot','Pierna mala')} (${footName(b.foot==='L'?'R':'L').toLowerCase()})</span>${pips(b.weak)}<em>${WEAK()[b.weak]}</em></div></div>
      ${gift?`<div class="sc-gift"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR}"/></svg><div><span>${T('Your natural gift','Tu don natural')}</span><h2>${esc(pair(gift.name))}</h2><p>${esc(pair(gift.text))}</p></div></div>`:''}
      <p class="sc-final">${T('This body is yours for the whole career.','Este cuerpo es tuyo toda la carrera.')} ${opts.free?T('Test version: draw as many times as you like.','Versión de prueba: sorteá todas las veces que quieras.'):canReroll?T('You may draw again once a day, and the new one replaces it.','Podés sortear de nuevo una vez por día, y el nuevo lo reemplaza.'):''}</p>
      <button type="button" class="plain sc-reroll" ${canReroll?'':'disabled'}>${canReroll?T('Draw again','Sortear de nuevo'):T('No redraws left today','Hoy no quedan sorteos')}</button>${canReroll?'':`<p class="sub sc-why">${esc(memo.rolled||!opts.rerollText?T('You already drew again today. A new chance tomorrow.','Hoy ya sorteaste de nuevo. Mañana tenés otra chance.'):opts.rerollText)}</p>`}`;
    const stage=(body,cls='')=>`<div class="sc-stage ${cls}">${figure(body,club,name,num,{ruler:true})}</div>`;
    if(!seen){ // the moment: a shadow against the wall until you ask for it
      shell(`<div class="pad sc-tight"><h1>${T('What did you get?','¿Qué te tocó?')}</h1></div>${stage({h:180,w:75,build:'athletic',foot:'R'},'sil')}<div class="pad stack sc-tight" aria-live="polite" id="scFacts"><p>${T('Nobody chooses their body. Tall or short, slim or strong, left or right foot: it is drawn once, and it shapes what comes easily to you.','Nadie elige su cuerpo. Alto o bajo, flaco o fuerte, zurdo o derecho: se sortea una vez, y marca qué te sale fácil.')}</p></div>`,next(T('Draw my body','Sortear mi cuerpo')));
      $('.sc-next',root).onclick=()=>{ nav()?.on(); $('.sc-next',root).disabled=true;
        const land=()=>{ memo.shown=memo.key; nav()?.tone(520,.12,'triangle',.12); if(!U.calm)later(()=>nav()?.crowd(),90); draw(); root.classList.add('sc-landed'); el.scrollTop=0 };
        if(U.calm)return land();
        const r=U.rng(U.hash(memo.key)), names=Object.keys(BUILDS); let i=0, wait=70;
        const flick=()=>{ if(i++>=11)return land(); const h=r.int(163,198), k=r.pick(names); $('.sc-stage',root).innerHTML=figure({h,w:Math.round((h/100)**2*({slim:20.5,athletic:23,stocky:26,powerful:27})[k]),build:k,foot:'R'},club,name,num,{ruler:true}); nav()?.tone(200+i*22,.04,'triangle',.05); wait*=1.16; later(flick,wait) };
        flick() };
      return;
    }
    shell(`${stage(b)}<div class="pad stack" id="scFacts"><h1>${b.h} cm, ${footWho(b.foot).toLowerCase()}</h1>${facts}</div>`,next(T('Next: choose my position','Sigue: elegir mi puesto')));
    $('.sc-next',root).onclick=()=>go(3);
    let sure=false; $('.sc-reroll',root).onclick=e=>{ if(!canReroll)return;
      if(!sure){ sure=true; e.target.textContent=T('Tap again: this body is gone for good','Tocá de nuevo: este cuerpo se pierde'); return }
      const d=opts.onReroll?.(); canReroll=!!opts.free; memo.rolled=!opts.free; if(d){ draft=d; memo.key=keyOf(d); memo.shown=''; memo.role=''; opts.draft=d; opts.canReroll=canReroll; draw(); el.scrollTop=0; $('.sc-next',root).click() } else draw() };
  }

  // A sideways pitch (we attack to the right, as in the match), so it and the chosen card fit on one phone screen.
  const SPOT={GK:[[9,50]],CB:[[29,50]],FB:[[32,17],[32,83]],MF:[[52,50]],WG:[[73,17],[73,83]],ST:[[90,50]]};
  function place() {
    const f=fits(), top=best(f), order=Object.keys(ROLES).sort((a,b)=>f[b].stars-f[a].stars||f[b].top-f[a].top); if(!memo.role)memo.role=top; let all=false;
    const side=r=>r==='FB'||r==='WG'?' '+(draft.body.foot==='L'?T('You play on the left.','Jugás por izquierda.'):T('You play on the right.','Jugás por derecha.')):'';
    const card=r=>`<button type="button" class="sc-role" data-r="${r}"><span class="sc-rh"><b>${roleName(r)}</b>${r===top?`<em>${T('Best fit','Mejor opción')}</em>`:''}</span><span class="sc-rs">${stars(f[r].stars)}<span>${T('Now','Hoy')} <b>${Math.round(f[r].now)}</b></span><span>${T('could reach','podés llegar a')} <b>${Math.round(f[r].top)}</b></span></span>
      <span class="sc-why2">${(f[r].why||[]).slice(0,3).map(reason).map(([t,d])=>`<span class="${d>0?'sc-plus':d<0?'sc-minus':''}">${esc(t)}</span>`).join('')}</span><span class="sc-train"><b>${T('You train:','Entrenás:')}</b> ${ROLES[r].core.map(drillName).join(', ')}, ${ROLES[r].alt.map(drillName).join(T(' or ',' o '))}.${side(r)}</span></button>`;
    shell(`<div class="pad sc-place"><h1>${T('Where do you play?','¿De qué jugás?')}</h1><div class="sc-hint"><p>${T('A bad fit is harder, not impossible.','Si no te queda bien es más difícil, no imposible.')}</p><button type="button" class="lang sc-all"></button></div>
      <div class="sc-pitch"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path fill="none" stroke="#fff" stroke-width="2" opacity=".7" vector-effect="non-scaling-stroke" d="M2 4H98V96H2ZM50 4V96M2 24H15V76H2M98 24H85V76H98"/></svg>${Object.entries(SPOT).flatMap(([r,ps])=>ps.map(([x,y])=>`<button type="button" data-r="${r}" class="${r===top?'best':''}" style="left:${x}%;top:${y}%" aria-label="${roleName(r)}">${roleShort(r)}</button>`)).join('')}</div>
      <div class="sc-roles"></div></div>`,next(''));
    // one card under the pitch; "See all six" opens the list, and choosing there comes back to this view
    const show=()=>{ const r=memo.role, more=$('.sc-all',root); more.textContent=all?T('See one','Ver uno'):T('See all six','Ver los seis'); more.setAttribute('aria-expanded',all);
      $('.sc-place',root).classList.toggle('all',all); $('.sc-roles',root).innerHTML=(all?order:[r]).map(card).join(''); $('.sc-next',root).textContent=T('Play as ','Jugar de ')+roleName(r).toLowerCase();
      $$('[data-r]',root).forEach(b=>{ b.setAttribute('aria-pressed',b.dataset.r===r); b.onclick=()=>{ memo.role=b.dataset.r; all=false; show(); el.scrollTop=0 } }) };
    $('.sc-all',root).onclick=()=>{ all=!all; show() }; $('.sc-next',root).onclick=()=>go(4); show();
  }

  function day() {
    const R=ROLES[memo.role], li=(h,t,p)=>`<li><strong class="num">${h}</strong><div><h2>${t}</h2><p>${p}</p></div></li>`;
    shell(`<div class="pad stack sc-dayp"><h1>${T('How a day works','Cómo es un día')}</h1><ol class="sc-day">
      ${li(T('Day','Día'),T('Train','Entrená'),T('Choose 3 skills, three attempts each. They decide your plays tonight, and physical training covers the rest. We show you how first.','Elegí 3 habilidades, tres intentos cada una. Deciden tus jugadas de la noche y el físico cubre el resto. Antes te mostramos cómo.'))}
      ${li('21:00',T('Kick-off','Arranca el partido'),T('Ten minutes, live. Watch and give your player orders. Good training makes you sharper.','Diez minutos en vivo. Mirás y le das órdenes a tu jugador. Si entrenaste bien, rendís más.'))}
      ${li('90’',T('Growth','Crecimiento'),T('You get a rating, and your skills go up or down.','Te ponen un puntaje, y tus habilidades suben o bajan.'))}</ol>
      <p class="sub"><b>${T('Your place is not safe.','El puesto no está asegurado.')}</b> ${T('Skip training and you get worse, and someone else starts.','Si no entrenás, empeorás y juega otro.')}</p></div>`,next(T('Into the game','A la cancha')),'lights');
    $('.sc-next',root).onclick=()=>{ const d={name:memo.name||'Pibe',num:memo.num||'10',fav:memo.fav,role:memo.role,draft}; Object.assign(memo,{key:'',step:0,role:'',shown:''}); opts.onDone(d) };
  }
  paint();
}

// ---------- shared by the career screens ----------
const tour=(half,y)=>(half?'Clausura ':'Apertura ')+y;
const PLAYOFF=i=>[T('Round of 16','Octavos'),T('Quarter-final','Cuartos'),T('Semi-final','Semifinal'),'Final'][i]||'Playoffs';
const dayName=d=>d<Sim.MATCHDAYS?T('Matchday ','Fecha ')+(d+1):PLAYOFF(d-Sim.MATCHDAYS); // hist.day counts from 0 and runs on into the playoffs
const when=h=>`${tour(h.half,h.y)}, ${dayName(h.day).toLowerCase()}`;
const change=(x,d=1)=>`<span class="sc-d ${x>.04?'up':x<-.04?'dn':''}">${Math.abs(x)<=.04?'=':sdec(x,d)}</span>`;

// Overall over time with the match ratings right below, on the same horizontal scale. Two panels, never two scales in one.
function chart(box,all) {
  if(!all.length){ box.innerHTML=`<p class="note">${T('Nothing to draw yet. Play your first match and your line starts here.','Todavía no hay nada para mostrar. Jugá tu primer partido y acá empieza tu línea.')}</p>`; return }
  const RANGES=()=>[[15,T('Last 15','Últimos 15')],[60,T('Last 60','Últimos 60')],[0,T('All','Todo')]].filter(([n])=>n?all.length>n:true);
  let range=all.length>15?15:0;
  const paint=()=>{
    const P=range?all.slice(-range):all, n=P.length, W=Math.max(280,box.clientWidth), L=34, R=W-46, top=14, mid=134, r0=188, r1=264, H=292;
    const X=i=>n===1?(L+R)/2:L+8+i*(R-L-8)/(n-1), vals=P.map(p=>p.ovr);
    let lo=Math.floor(Math.min(...vals)-.5), hi=Math.ceil(Math.max(...vals)+.5); while(hi-lo<4){ hi++; if(hi-lo<4)lo-- }
    const stepY=[1,2,5,10,20].find(s=>(hi-lo)/s<=4), Y=v=>mid-(v-lo)/(hi-lo)*(mid-top), Z=v=>r1-(clamp(v,2,10)-2)/8*(r1-r0);
    let grid=''; for(let v=Math.ceil(lo/stepY)*stepY;v<=hi;v+=stepY)grid+=`<path d="M${L} ${Y(v)}H${R}" class="gr"/><text x="${L-7}" y="${Y(v)+5}" text-anchor="end">${v}</text>`;
    for(const v of [2,6,10])grid+=`<path d="M${L} ${Z(v)}H${R}" class="gr"/><text x="${L-7}" y="${Z(v)+5}" text-anchor="end">${v}</text>`;
    // too many matches for one dot each: every dot becomes the average of a few, and the title says so
    const per=Math.max(1,Math.ceil(n/((R-L)/9))), dots=[]; let missed=false;
    for(let e=n;e>0;e-=per){ const s=Math.max(0,e-per), rs=P.slice(s,e).map(p=>p.r).filter(r=>r!=null), x=(X(s)+X(e-1))/2;
      if(rs.length)dots.push(`<circle cx="${x.toFixed(1)}" cy="${Z(U.avg(rs)).toFixed(1)}" r="${n>25?4:5}" class="dot"/>`); else if(per===1){ missed=true; dots.push(`<path d="M${x-4} ${r1}h8" class="none"/>`) } }
    // time labels: matchdays inside one tournament, tournaments after that
    const starts=P.map((p,i)=>i===0||p.y!==P[i-1].y||p.half!==P[i-1].half?i:-1).filter(i=>i>=0); let ticks='',last=-99;
    const tick=(x,s,a='middle')=>ticks+=`<text x="${x}" y="${H-6}" text-anchor="${a}">${s}</text>`;
    if(starts.length<2){ tick(n===1?X(0):L,dayName(P[0].day),n===1?'middle':'start'); if(n>1)tick(R,n>3?dayName(P[n-1].day):P[n-1].day+1,'end') }
    else for(const i of starts){ const x=X(i); if(x-last<58||x>R-18||(i===0&&X(starts[1])-x<58))continue; last=x; ticks+=`<path d="M${x} ${top}V${r1}" class="gr"/>`; tick(x,`${P[i].half?'Cl.':'Ap.'} ${String(P[i].y).slice(2)}`,i?'middle':'start') }
    const opts=RANGES();
    box.innerHTML=`${opts.length>1?`<div class="seg sc-seg" role="group" aria-label="${T('Range','Período')}" style="grid-template-columns:repeat(${opts.length},1fr)">${opts.map(([v,t])=>`<button type="button" data-n="${v}" aria-pressed="${v===range}">${t}</button>`).join('')}</div>`:''}
     <div class="sc-read"></div><svg class="sc-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="slider" tabindex="0" aria-label="${T('Overall and match ratings over time','Media y puntajes en el tiempo')}" aria-valuemin="1" aria-valuemax="${n}">
      ${grid}${ticks}<text x="${L}" y="${r0-16}" class="ti">${T('Match rating','Puntaje del partido')}${per>1?T(`, average of every ${per}`,`, promedio cada ${per}`):''}</text>
      <path d="${P.map((p,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(p.ovr).toFixed(1)).join('')}" class="ln"/><circle cx="${X(n-1)}" cy="${Y(vals[n-1])}" r="5" class="end"/><text x="${X(n-1)+10}" y="${Y(vals[n-1])+7}" class="big">${Math.round(vals[n-1])}</text>
      ${dots.join('')}<g class="cur"><path d="M0 ${top}V${r1}"/><circle r="6"/></g></svg>${missed?`<p class="sub"><i class="sc-dash"></i> ${T('You did not come on','No entraste')}</p>`:''}`;
    const svg=$('svg',box), cur=$('.cur',box), read=$('.sc-read',box); let at=n-1;
    const cell=(v,k)=>`<div><strong class="num">${v}</strong><span>${k}</span></div>`;
    const show=(i,mark)=>{ at=clamp(i,0,n-1); const p=P[at], rated=p.r!=null;
      read.innerHTML=`<p><b>${when(p)}</b>${rated?`, ${Math.round(p.min??90)}’`:''}</p>${cell(dec(p.ovr),T('Overall','Media'))}${cell(rated?dec(p.r):'–',rated?T('Rating','Puntaje'):T('Did not play','No jugaste'))}${cell(p.t==null?'–':Math.round(p.t),p.t==null?T('Untrained','Sin entrenar'):T('Training','Entrenaste'))}`;
      svg.setAttribute('aria-valuenow',at+1); svg.setAttribute('aria-valuetext',`${when(p)}: ${T('overall','media')} ${dec(p.ovr)}, ${T('rating','puntaje')} ${rated?dec(p.r):'–'}`);
      cur.style.display=mark?'':'none'; $('path',cur).setAttribute('transform',`translate(${X(at)} 0)`); $('circle',cur).setAttribute('cx',X(at)); $('circle',cur).setAttribute('cy',Y(p.ovr)) };
    const point=e=>{ const b=svg.getBoundingClientRect(), x=(e.clientX-b.left)*W/b.width; show(n===1?0:Math.round((x-L-8)/(R-L-8)*(n-1)),true) };
    svg.onpointerdown=point; svg.onpointermove=point; svg.onpointerleave=e=>{ if(e.pointerType==='mouse')show(n-1,false) };
    svg.onkeydown=e=>{ const d={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key]; if(d){ e.preventDefault(); show(at+d,true) } };
    $$('[data-n]',box).forEach(b=>b.onclick=()=>{ range=+b.dataset.n; paint(); $(`[data-n="${range}"]`,box).focus({preventScroll:true}) }); show(n-1,false);
  };
  paint();
}

// ---------- 2. squad status ----------
const LINE={ // upright pitch, we attack upwards
  GK:[[50,88]],CB:[[35,72],[65,72]],FB:[[13,64],[87,64]],MF:[[22,42],[50,49],[78,42]],WG:[[17,20],[83,20]],ST:[[50,11]]};
const statusName=s=>pair(Sim.LABELS?.[s]||s);
const surname=n=>String(n).replace(/^\S\.\s+/,'');            // "A. Rodríguez" is "Rodríguez" on a small pitch
const pts=n=>n+' '+(n===1?T('point','punto'):T('points','puntos'));

function squad(el,ctx) {
  const {S,rows,selection:sel}=ctx, club=CLUB[S.club], me=rows.find(r=>r.me);
  el.innerHTML=`${Art.head('back',{cls:'short',title:T('Squad','Plantel'),sub:esc(club.name)})}<div class="pad stack">${sel?standing(S,sel,rows,me):`<p class="note">${T('The tournament is over. Places are fought for again when the next one starts.','Terminó el torneo. Los puestos se pelean de nuevo cuando empiece el próximo.')}</p>`}
   <h2>${sel?T('Likely eleven tonight','Probable equipo de hoy'):T('Last eleven','Último equipo')}</h2>${eleven(rows)}<h2>${T('Everyone','Todos')}</h2>${everyone(rows)}</div>`;
}
// Where I stand, why, and the one thing that would change it.
function standing(S,sel,rows,me) {
  const left=Sim.drillsToday(S).filter(d=>S.train[d]==null).length, who=sel.rival?sel.rival.name:'', guess=!!sel.expected; // expected: Sim counts the drills still to do at my usual level
  const how=sel.start&&!left?T('Training is done, so tonight is settled. Good ratings keep it that way.','Ya entrenaste, así que hoy está definido. Con buenos puntajes lo mantenés.')
    :sel.start?T("Today's training decides it. Skip it and you could lose the place.",'Lo define el entrenamiento de hoy. Si lo salteás, podés perder el puesto.')
    :sel.need==null?T(`Not even perfect training is enough today. Close the gap with good ratings and a higher overall.`,`Hoy no alcanza ni entrenando perfecto. Achicá la diferencia con buenos puntajes y mejor media.`)
    :left?T("Today's training decides it. Good ratings lower the bar for the next days.",'Lo define el entrenamiento de hoy. Con buenos puntajes, los próximos días te va a costar menos.')
    :T('You can fight for it again tomorrow. Good ratings and a higher overall lower the training you need.','Mañana lo peleás de nuevo. Con buenos puntajes y mejor media necesitás menos entrenamiento.');
  const order=['prospect','bench','rotation','starter','star'], at=order.indexOf(sel.status);
  const card=`<div class="sc-stand ${sel.start?'in':''}"><span>${guess?(sel.start?T('If you train as usual, you start tonight','Si entrenás como siempre, hoy sos titular'):T('As things stand, you are on the bench','Por ahora arrancás en el banco')):sel.start?T('You start tonight','Hoy sos titular'):T('You are on the bench tonight','Hoy arrancás en el banco')}</span><strong class="num">${statusName(sel.status)}</strong>
    <div class="sc-rungs" role="img" aria-label="${at+1} ${T('of','de')} 5">${order.map((o,i)=>`<i class="${i<=at?'on':''}"></i>`).join('')}</div><p>${esc(loc(sel.why))}</p></div><div class="note"><b>${T('What changes it.','Qué lo cambia.')}</b> ${how}</div>`;
  if(!sel.rival)return card;
  const r=rows.find(x=>x.id===sel.rival.id)||{}, m=sel.score.me, one=x=>Math.round(x*10)/10,
    // his number is mine minus the gap Sim talks about, so text and table can never disagree; on the wings the gap also counts playing on the wrong side
    mine=one(m.total), his=mine-one(sel.gap), wing=Math.abs(m.total-sel.gap-sel.score.rival)>.15, avg=x=>x==null?'–':dec(x);
  const line=(k,a,b,better)=>`<tr><td class="${better>0?'win':''}">${a}</td><th scope="row">${k}</th><td class="${better<0?'win':''}">${b}</td></tr>`, cmp=(a,b)=>a==null||b==null?0:a-b;
  return card+`<div class="sc-duel"><h2>${T('You against ','Vos contra ')}${esc(who)}</h2>${sel.rival.friend?`<p class="sc-tag">${T('Your friend wants the same place','Tu amigo quiere el mismo puesto')}</p>`:''}
   <div class="sc-vs"><div><svg viewBox="0 0 100 100" aria-hidden="true">${Art.shirt(CLUB[S.club],S.name,S.num)}</svg><b>${esc(S.name)}</b></div><div><svg viewBox="0 0 100 100" aria-hidden="true">${Art.shirt(CLUB[S.club],surname(who),r.num??'')}</svg><b>${esc(who)}</b></div></div>
   <table><caption class="sc-hide">${T('Comparison with the rival for your place','Comparación con el rival por tu puesto')}</caption><tbody>
   ${line(T("Coach's score",'Nota del técnico'),`<strong class="num">${dec(mine)}</strong>`,`<strong class="num">${dec(his)}</strong>`,sel.gap||.1)}
   ${line(T('Overall','Media'),Math.round(m.ovr),sel.rival.ovr,cmp(Math.round(m.ovr),sel.rival.ovr))}${line(T('Average rating','Puntaje promedio'),avg(me?.avg),avg(r.avg),cmp(me?.avg,r.avg))}${line(T('Matches','Partidos'),me?.apps??0,r.apps??0,0)}${line(T('Goals','Goles'),me?.goals??0,r.goals??0,cmp(me?.goals,r.goals))}${line(T('Assists','Asistencias'),me?.assists??0,r.assists??0,cmp(me?.assists,r.assists))}</tbody></table>
   <p class="sub">${T(`Your score: overall ${dec(m.ovr)}, form ${sdec(m.form)}, ${guess?'training as usual':"today's training"} ${sdec(m.sharp)}.`,`Tu nota: media ${dec(m.ovr)}, momento ${sdec(m.form)}, ${guess?'entrenando como siempre':'entrenamiento de hoy'} ${sdec(m.sharp)}.`)}${wing?T(' Playing on the wrong side costs a few points.',' Jugar por la otra banda cuesta unos puntos.'):''}</p></div>`;
}
function eleven(rows) {
  const used={}, dots=rows.filter(r=>r.start).map(r=>{ const l=LINE[r.role], i=r.role==='FB'||r.role==='WG'?(r.side==='L'?0:1):(used[r.role]=(used[r.role]??-1)+1), [x,y]=l[i]||l[0];
    return `<div class="${r.me?'me':r.friend?'friend':''}" style="left:${x}%;top:${y}%"><i>${esc(r.num)}</i><span>${esc(surname(r.name))}</span></div>` }).join('');
  return `<div class="sc-xi"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" fill="none" stroke="#fff" stroke-width="2" opacity=".6" d="M2 2H98V98H2ZM2 50H98M26 2V15H74V2M26 98V85H74V98"/></svg>${dots}</div>${rows.some(r=>r.friend&&r.start)?`<p class="sub sc-key"><i class="me"></i>${T('You','Vos')} <i class="friend"></i>${T('Your friends','Tus amigos')}</p>`:''}`;
}
function everyone(rows) {
  const row=r=>{ const t=[[r.goals,T('goal','gol'),T('goals','goles')],[r.assists,T('assist','asist.'),T('assists','asist.')]].filter(x=>x[0]).map(([n,a,b])=>plural(n,a,b));
    return `<li class="${r.me?'me':''}"><i class="${r.start?'on':''}">${esc(r.num)}</i><div><b>${esc(r.name)}${r.friend?` <em>${T('Friend','Amigo')}</em>`:''}</b><span>${[r.foot==='L'?T('Left foot','Zurdo'):T('Right foot','Derecho'),r.age+' '+T('years','años')].join(', ')}</span><span>${[r.apps?plural(r.apps,T('match','partido'),T('matches','partidos')):T('No matches yet','Sin partidos'),...t].join(', ')}</span></div><span class="num">${r.avg==null?'–':dec(r.avg)}</span><strong class="num">${r.ovr}</strong></li>` };
  return `<p class="sub sc-key"><i class="on"></i>${T('Starts','Titular')} <i></i>${T('Bench','Suplente')}</p>`+Object.keys(ROLES).map(role=>{ const l=rows.filter(r=>r.role===role); return l.length?`<section class="sc-group"><header><h3>${roleName(role)}</h3><span>${T('Rating','Puntaje')}</span><span>${T('Overall','Media')}</span></header><ul>${l.map(row).join('')}</ul></section>`:'' }).join('');
}

// ---------- 3. my player ----------
function player(el,ctx) {
  const {S,past,fit}=ctx, c=S.career, b=S.body, R=ROLES[S.role], hist=S.hist||[], ovr=Player.overall(S.attrs,S.role), top=Math.max(Math.round(ovr),Math.round(fit?.[S.role]?.top??Player.overall(S.caps,S.role)));
  const back=hist.length>1?hist[Math.max(0,hist.length-6)]:null, moved=back?hist.at(-1).ovr-back.ovr:0, span=Math.min(5,hist.length-1);
  const k=Sim.rank(S), K=Sim.RANKS, nx=K[k+1], gift=Player.gifts?.[b.gift], moves=ctx.extras?.moves||S.moves||null; // moves: [{skill:delta}] of the last matches, newest first
  const lately=s=>(moves||[]).slice(0,5).reduce((t,m)=>t+(m[s]||0),0);
  const skill=s=>{ const v=S.attrs[s], cap=Math.max(S.caps[s],v), d=lately(s); return `<div class="sc-skill"><b>${skillName(s)}</b><div class="sc-bar" role="img" aria-label="${skillName(s)} ${Math.round(v)}, ${T('ceiling','techo')} ${Math.round(cap)}"><u style="width:${cap}%"></u><i style="width:${v}%"></i></div><strong class="num">${Math.round(v)}</strong><span>${T('of','de')} ${Math.round(cap)}</span>${moves?change(d):''}</div>` };
  const main=Object.keys(R.w).sort((x,y)=>R.w[y]-R.w[x]), rest=Player.KEYS.filter(s=>!R.w[s]&&(s!=='keep'||S.role==='GK')).sort((x,y)=>S.attrs[y]-S.attrs[x]);
  let ahead=null; try{ if(S.phase!=='retired'&&(S.form||[]).length>2)ahead=Sim.projection(S) }catch{}
  const fact=(v,n)=>`<div><span class="num">${v}</span>${n}</div>`;
  el.innerHTML=`${Art.head('alone',{l:esc(CLUB[S.club].name),r:T('Number ','Número ')+esc(S.num),html:`<div class="sc-who"><div><h1>${esc(S.name)}</h1><p>${roleName(S.role)}, ${S.age} ${T('years old','años')}</p></div><div><strong class="num">${Math.round(ovr)}</strong><p>${T('Overall','Media')}</p></div></div>`})}
   <div class="pad stack"><p class="sc-lead">${!hist.length?T('No matches yet. This is where you start.','Todavía sin partidos. Este es tu punto de partida.'):!back?T('One match played. The line starts here.','Un partido jugado. La línea empieza acá.'):`${change(moved)} ${span===1?T('in your last match','en tu último partido'):T(`over your last ${span} matches`,`en tus últimos ${span} partidos`)}.`} ${T('Your ceiling is around ','Tu techo ronda los ')}<b>${top}</b>.</p>
   <section><h2>${T('Overall, match by match','Tu media, partido a partido')}</h2><div id="scChart"></div></section>
   ${ahead?`<p class="note">${T(`Keep training like this (average ${ahead.train}) and you peak around <b>${ahead.peak.ovr}</b> at ${ahead.peak.age}.`,`Si seguís entrenando así (promedio ${ahead.train}), tu mejor nivel sería <b>${ahead.peak.ovr}</b> a los ${ahead.peak.age}.`)}</p>`:''}
   <section class="sc-skills"><h2>${T('What counts for a ','Lo que pesa en un ')}${roleName(S.role).toLowerCase()}</h2><p class="sub sc-key"><i class="on"></i>${T('Now','Hoy')} <i class="cap"></i>${T('Ceiling','Techo')}${moves?`, ${T('change over the last matches','cambio en los últimos partidos')}`:''}</p>${main.map(skill).join('')}<details><summary>${T('Other skills','Otras habilidades')}</summary>${rest.map(skill).join('')}</details></section>
   <div class="note sc-rules"><p><b class="up">${T('Up:','Suben:')}</b> ${T('train a skill and play well. The closer to its ceiling, the slower.','si la entrenás y jugás bien. Cerca del techo, más lento.')}</p><p><b class="dn">${T('Down:','Bajan:')}</b> ${T('skip a drill, train badly, or pass 30.','si salteás un ejercicio, entrenás mal o pasás los 30.')}</p></div>
   <section class="sc-body-card"><div class="sc-mini">${figure(b,CLUB[S.club],S.name,S.num)}</div><div><h2>${b.h} cm, ${b.w} kg</h2><p>${BUILD[b.build]()}, ${footWho(b.foot).toLowerCase()}</p><p class="sub">${T('Weak foot: ','Pierna mala: ')}${WEAK()[b.weak].toLowerCase()}</p>${pips(b.weak)}${gift?`<h3>${esc(pair(gift.name))}</h3><p class="sub">${esc(pair(gift.text))}</p>`:''}</div></section>
   <section><h2>${T('Last matches','Últimos partidos')}</h2>${formList(S)}</section>
   <section><h2>${T('Career','Carrera')}</h2><div class="facts ${['GK','CB','FB'].includes(S.role)?'sc-three':''}">${fact(c.apps,T('Matches','Partidos'))}${fact(c.goals,T('Goals','Goles'))}${fact(c.assists||0,T('Assists','Asist.'))}${fact(c.titles.length,T('Titles','Títulos'))}${S.role==='GK'?fact(c.saves||0,T('Saves','Atajadas')):''}${['GK','CB','FB'].includes(S.role)?fact(c.clean||0,T('Clean sheets','Vallas invictas')):''}</div>
    ${c.titles.length?`<ul class="sc-titles">${c.titles.slice().reverse().map(([h,y,id])=>`<li>${Art.kit(id)}<b>${tour(h,y)}</b><span>${esc(CLUB[id].name)}</span></li>`).join('')}</ul>`:''}</section>
   <section><h2>${T('The road to legend','El camino a leyenda')}</h2><p class="sub">${c.legend} ${T('points','puntos')}${nx?T(`. Next: ${nx[1].toLowerCase()}, ${nx[0]-c.legend} to go.`,`. Sigue: ${nx[2].toLowerCase()}, te faltan ${nx[0]-c.legend}.`):'.'}${past?.careers?` ${T('With past careers: ','Con carreras anteriores: ')}${past.legend+c.legend}.`:''}</p>
    <ol class="sc-ranks">${K.map((r,i)=>{ const f=i<k?1:i>k?0:nx?(c.legend-r[0])/(nx[0]-r[0]):1; return `<li class="${i===k?'me':i<k?'done':''}"><i><u style="height:${Math.round(f*100)}%"></u></i><b>${T(r[1],r[2])}</b><span>${r[0]}</span></li>` }).reverse().join('')}</ol></section>
   ${c.log.length?`<section><h2>${T('History','Historial')}</h2><ul class="sc-log">${c.log.map(l=>`<li>${Art.kit(l.club)}<div><b>${esc(CLUB[l.club].name)}</b><span>${tour(l.half,l.year)}</span><span>${[plural(l.apps,T('match','partido'),T('matches','partidos')),plural(l.goals,T('goal','gol'),T('goals','goles')),l.assists?plural(l.assists,T('assist','asist.'),T('assists','asist.')):''].filter(Boolean).join(', ')}</span></div><div><strong class="num">${l.apps?dec(l.avg):'–'}</strong><span>${l.mine?`<em>${T('Champion','Campeón')}</em>`:T('Place ','Puesto ')+l.pos}</span></div></li>`).join('')}</ul></section>`:''}</div>`;
  chart($('#scChart',el),hist);
}
function formList(S) {
  const h=S.hist||[]; if(!(S.form||[]).length)return `<p class="note">${T('Your ratings will show up here after each match.','Acá vas a ver tus puntajes después de cada partido.')}</p>`;
  return `<ul class="sc-form">${S.form.map((f,i)=>{ const x=h[h.length-1-i], got=[f.g?plural(f.g,T('goal','gol'),T('goals','goles')):'',f.a?plural(f.a,T('assist','asistencia'),T('assists','asistencias')):''].filter(Boolean);
    return `<li><strong class="num ${f.r==null?'':f.r>=7.5?'hi':f.r<6?'lo':''}">${f.r==null?'–':dec(f.r)}</strong><div><b>${x?when(x):T('Before','Antes')}</b><span>${f.r==null?T('Did not come on','No entró'):[Math.round(f.min)+'’',...got].join(', ')}</span></div><span>${f.t==null?T('Untrained','Sin entrenar'):T('Trained ','Entrenó ')+f.t}</span></li>` }).join('')}</ul>`;
}

// ---------- 4. after the match ----------
// the nights that make the front page: a title, the debut, the first goal, three goals
function bigDay(S,r,m,my,their,won) {
  const c=S.career, n=esc(S.name), club=esc(CLUB[S.club].name), foe=esc(CLUB[S.club===r.home?r.away:r.home].name), line=`${club} ${my}, ${foe} ${their}.`, g=m?.goals||0; let o=null;
  if(r.title)o={pic:'smoke',title:T(`${club}, champions`,`${club} campeón`),text:T(`${n} lifts the trophy at ${S.age}. The whole city is awake tonight.`,`${n} levanta la copa a los ${S.age}. Esta noche no duerme nadie.`),nums:[[c.titles.length,c.titles.length===1?T('title','título'):T('titles','títulos')],[c.goals,T('career goals','goles en total')],[Math.round(c.legend),T('legend points','puntos de leyenda')]]};
  else if(!m)return;
  else if(c.apps===1)o={pic:g?'arms':'bowl',title:g?T(`${n} scores on debut`,`${n} debutó con un gol`):T(`The debut of ${n}`,`Debutó ${n}`),text:`${line} ${T(`The first of many nights, ${m.started?'from the start':'off the bench'}.`,`La primera de muchas noches, ${m.started?'de titular':'desde el banco'}.`)}`};
  else if(g>=3)o={pic:'arms',title:T(`${g===3?'Three':g} for ${n}`,`${g===3?'Tres':g} de ${n}`),text:`${line} ${T('The match ball goes home too.','Y la pelota se va a casa.')}`};
  else if(g&&c.goals===g)o={pic:'arms',title:T(`The first goal of ${n}`,`El primer gol de ${n}`),text:`${line} ${T(`It took ${c.apps} matches. Nobody forgets the first one.`,`Tardó ${c.apps} partidos. El primero no se olvida.`)}`};
  if(o)Art.cover({key:`${S.year}${S.half}${c.apps}${o.title}`,l:tour(S.half,S.year),r:`${my}-${their}`,nums:[[dec(m?.rating||0),T('rating','puntaje')],[g,g===1?T('goal','gol'):T('goals','goles')],[m?.min||0,T('minutes','minutos')]],btn:T('See the match report','Ver el resumen'),...o});
}
function report(el,ctx) {
  const {S,report:r,friends=[]}=ctx, m=r.me, L=r.label, us=r.home===S.club||r.away!==S.club?0:1, my=r.score[us], their=r.score[1-us], won=r.pens?r.won:my>their, res=won?T('You won','Ganamos'):my<their||r.pens?T('You lost','Perdimos'):T('A draw','Empatamos');
  const word=x=>x>=8.5?T('Unforgettable','Inolvidable'):x>=7.5?T('Great match','Partidazo'):x>=6.7?T('Good match','Buen partido'):x>=6?T('Just enough','Cumpliste'):x>=5?T('Not enough','No alcanzó'):T('A night to forget','Noche para el olvido');
  const pct=m&&m.passes?Math.round(m.passOk/m.passes*100):null, conceded=their;
  // what earned the rating, best things first, and what cost it
  const say=[]; if(m){ const add=(ok,s)=>ok&&say.push(s);
    add(m.goals,plural(m.goals,T('goal','gol'),T('goals','goles'))); add(m.assists,plural(m.assists,T('assist','asistencia'),T('assists','asistencias'))); add(m.clean,T('clean sheet','valla invicta')); add(m.saves,plural(m.saves,T('save','atajada'),T('saves','atajadas')));
    add(m.tackles>=2,plural(m.tackles,'',T('tackles won','quites'))); add(m.intercepts>=2,plural(m.intercepts,'',T('interceptions','anticipos'))); add(m.aerials>=2,plural(m.aerials,'',T('headers won','duelos aéreos ganados'))); add(pct>=80&&m.passes>=8,T(`${pct}% passing`,`${pct}% de pases bien`));
    }
  const cost=[]; if(m&&m.rating<7){ const mine=r.duels||[], gone=mine.filter(d=>!d.won).length; if(mine.length&&gone>mine.length/2)cost.push(gone===mine.length&&gone>1?T(`you lost all ${gone} of your plays`,`perdiste tus ${gone} jugadas`):T(`you lost ${gone} of your ${mine.length} plays`,`perdiste ${gone} de tus ${mine.length} jugadas`)); const lost=m.passes-m.passOk, off=(m.shots||0)-(m.goals||0);
    if(['GK','CB','FB'].includes(S.role)&&conceded&&m.min>=60)cost.push(plural(conceded,T('goal conceded','gol recibido'),T('goals conceded','goles recibidos'))); if(lost>=5)cost.push(plural(lost,'',T('passes astray','pases errados'))); if(off>=3)cost.push(plural(off,'',T('shots without a goal','remates sin gol')));
    if(!cost.length&&!say.length)m.passes<8?cost.push(T('you hardly touched the ball','casi no la tocaste')):say.push(T('a quiet match, no mistakes','un partido tranquilo, sin errores')) }
  const list=a=>{ a=a.slice(0,4); const s=a.length>1?a.slice(0,-1).join(', ')+T(' and ',' y ')+a.at(-1):a[0]; return s.charAt(0).toUpperCase()+s.slice(1)+'.' };
  // where the rating comes from, in the order a person would tell it
  const made=m?.why?[[T('Everybody starts with','Todos arrancan con'),m.why.start,1],[T('Your plays, won and lost','Tus jugadas, ganadas y perdidas'),m.why.plays],[T('Your simple passes','Tus pases simples'),m.why.passes],[T('Goals, saves, fouls and the rest','Goles, atajadas, faltas y lo demás'),m.why.rest]]:[];
  const tile={goals:()=>[m.goals||0,T('Goals','Goles')],assists:()=>[m.assists||0,T('Assists','Asistencias')],shots:()=>[`${m.onTarget||0}/${m.shots||0}`,T('Shots on target','Remates al arco')],pass:()=>[pct==null?'–':pct+'%',T('Passes completed','Pases bien')],made:()=>[m.passes||0,T('Passes tried','Pases intentados')],tackles:()=>[m.tackles||0,T('Tackles won','Quites')],cuts:()=>[m.intercepts||0,T('Balls cut out','Anticipos')],air:()=>[m.aerials||0,T('Headers won','De cabeza')],saves:()=>[m.saves||0,T('Saves','Atajadas')],against:()=>[conceded,T('Goals against','Goles recibidos')]};
  const KEYS={GK:['saves','against','pass'],CB:['tackles','cuts','air','against','pass','goals'],FB:['tackles','cuts','pass','assists','against','made'],MF:['pass','made','cuts','tackles','assists','goals'],WG:['shots','goals','assists','pass','made','tackles'],ST:['goals','shots','assists','air','pass','made']}[S.role];
  // growth: one row per skill, every reason beside it
  // report.growth entries carry parts:[{t,d}], their signed causes; without them its sentence stands alone, unsigned
  const by={}; for(const p of r.growth||r.parts||[]){ const x=by[p.skill]=by[p.skill]||{d:0,why:{},signed:false}, inner=p.parts?.length?p.parts:null; x.d+=p.delta; if(inner)x.signed=true; for(const q of inner||[{t:p.why,d:p.delta}])x.why[q.t]=(x.why[q.t]||0)+q.d }
  const cause=(x,w,d)=>{ const t=esc(loc(w)); return x.signed?`<span class="sc-cause"><b class="${Math.abs(d)<.05?'':d<0?'dn':'up'}">${Math.abs(d)<.05?dec(0):sdec(d)}</b> ${t}</span>`:t };
  const all=Object.entries(by).map(([s,x])=>({s,...x})).sort((x,y)=>Math.abs(y.d)-Math.abs(x.d)), big=all.filter(x=>Math.abs(x.d)>=.05), small=all.length-big.length;
  const grew=x=>`<li><strong class="num ${x.d>=0?'up':'dn'}">${sdec(x.d)}</strong><div><b>${skillName(x.s)}</b><span>${Object.entries(x.why).sort((p,q)=>Math.abs(q[1])-Math.abs(p[1])).filter(([,d],i)=>!i||!x.signed||Math.abs(d)>=.05).map(([w,d])=>cause(x,w,d)).join(x.signed?'':', ')}</span></div><span class="num">${Math.round(r.after[x.s])}</span></li>`;
  const dv=r.ovrAfter-r.ovrBefore, lo=Math.floor(Math.min(r.ovrBefore,r.ovrAfter)), inBar=v=>clamp((v-lo)*50,0,100);
  const sel=r.next?Sim.selection(S,friends):null, was=r.status, place=sel&&(()=>{ const who=esc((sel.rival?.name||'').replace(' ','\u00a0')); const t=S.form[0]?.t, up=!m?.started;
    if(sel.need!=null&&t!=null&&t>=sel.need)return (up?T('You are moving up. ','Estás subiendo. '):T('Still yours. ','Sigue siendo tuyo. '))+T(`Train like today (${t}) and you start tomorrow. You need ${sel.need}.`,`Entrená como hoy (${t}) y mañana sos titular. Necesitás ${sel.need}.`);
    const risk=m?.started?T('In danger. ','En peligro. '):'';
    return risk+(sel.need===0?T('Do your three drills tomorrow and you start.','Hacé los tres ejercicios mañana y sos titular.'):sel.need!=null?T(`Average ${sel.need} in training tomorrow and you start ahead of ${who}.`,`Con promedio de ${sel.need} en el entrenamiento de mañana, arrancás vos y no ${who}.`):T(`${who} is out of reach tomorrow, even with perfect training.`,`Mañana ${who} está fuera de alcance, aun entrenando perfecto.`)) })();
  const legend=Math.round(S.career.legend), rk=Sim.rank(S), nx=Sim.RANKS[rk+1], opp=r.next&&(r.next.home===S.club?r.next.away:r.next.home);
  const stage=L=>L.phase==='friendly'?T('Friendly','Amistoso'):L.phase==='playoff'?PLAYOFF(L.stage):T('Matchday ','Fecha ')+(L.day+1);
  // duels: one row per kind of play, most frequent first, and friends met tonight
  const kinds={}, met={}; for(const d of r.duels||[]){ const v=MatchView.verdict(d,'me'), k=kinds[v.title]=kinds[v.title]||{n:0,w:0,sum:0,luck:true,drill:v.drill}; k.n++; if(v.won)k.w++; k.sum+=v.me.total; k.his=(k.his||0)+v.foe.total; if(v.card.n)k.luck=false; if(v.card.phys)k.phys=true;
    for(const f of d.foes)if(f.friend){ const g=met[f.id]=met[f.id]||{name:f.name,w:0,l:0}; d.won?g.w++:g.l++ } }
  const rows=Object.entries(kinds).sort((x,y)=>y[1].n-x[1].n), wins=(r.duels||[]).filter(d=>d.won).length;
  // simple passes are not plays: one line says how many arrived and which score decided it
  const acc=m?.acc, easy=acc&&m.passes?`<li><strong class="num ${m.passOk*4>=m.passes*3?'up':'dn'}">${m.passOk}/${m.passes}</strong><div><b>${T('Simple passes','Pases simples')}</b><span>${acc.from==='rondo'?T(`From your rondo: ${acc.raw}`,`De tu rondo: ${acc.raw}`):acc.from?T(`No rondo today, from your physical: 75% of ${acc.raw}`,`Hoy sin rondo, de tu físico: 75% de ${acc.raw}`):T('No rondo and no physical training','Sin rondo ni físico')}${acc.pct===50?T(", the minimum is 50%",", el mínimo es 50%"):''}</span></div><span class="num">${acc.pct}%</span></li>`:'';
  const log=(r.duels||[]).map(d=>{ const v=MatchView.verdict(d,'me'); return `<li class="${v.won?'won':'lost'}"><b class="num">${d.min}'</b>${MatchView.chip(v.drill)}<div><b>${v.title} <em>${v.word}</em></b><span>${MatchView.sum(v)}</span></div><span class="num"><strong>${v.me.total}</strong> v ${v.foe.total}</span></li>` }).join('');
  const plays=log?`<section><h2>${T('Every play of yours','Todas tus jugadas')}</h2><ol class="sc-plays">${log}</ol></section>`:'';
  const duels=rows.length||easy?`<section><h2>${T('Your plays by skill','Tus jugadas por habilidad')}</h2>${rows.length?`<p>${T(`You won ${wins} of ${r.duels.length}.`,`Ganaste ${wins} de ${r.duels.length}.`)}</p>`:''}${Object.values(met).map(g=>`<p class="sc-tag">${T(`You ${g.w}, ${esc(g.name)} ${g.l}`,`Vos ${g.w}, ${esc(g.name)} ${g.l}`)}</p>`).join('')}<ul class="sc-grow">${easy}${rows.map(([t,k])=>`<li><strong class="num ${k.w*2>=k.n?'up':'dn'}">${k.w}/${k.n}</strong><div><b>${t}</b><span>${k.luck?T('Not trained, cards by luck','Sin entrenar, cartas al azar'):k.phys?T('From your physical training','De tu físico'):T('From your training','De tu entrenamiento')}</span></div><span class="num">${Math.round(k.sum/k.n)} v ${Math.round(k.his/k.n)}</span></li>`).join('')}</ul>${rows.length?`<p class="sub">${T('On the right, your average total against theirs.','A la derecha, tu total promedio contra el de ellos.')}</p>`:''}</section>`:'';
  bigDay(S,r,m,my,their,won);
  const winner=(r.pens?r.pens[0]>r.pens[1]:r.score[0]>r.score[1])?r.home:r.away, loser=winner===r.home?r.away:r.home, nm=id=>esc(CLUB[id].name), level=!r.pens&&my===their;
  el.innerHTML=`<div class="sc-report">${Art.head(r.title?'smoke':won?'joy':level?'mist':'lights',{cls:'sc-board',l:stage(L),r:T('Full time','Final'),html:`<div class="sc-score ${r.score[0]+r.score[1]>18||r.score.some(x=>x>9)?'wide':''}">${Art.kit(r.home)}<div class="num">${r.score[0]}-${r.score[1]}</div>${Art.kit(r.away)}</div><h2>${level?T(`${nm(r.home)} and ${nm(r.away)} share the points`,`${nm(r.home)} y ${nm(r.away)} se reparten los puntos`):T(`${nm(winner)} beat ${nm(loser)}`,`${nm(winner)} le ganó a ${nm(loser)}`)}</h2><p class="res">${res}${r.pens?`, ${r.pens[0]}-${r.pens[1]} ${T('on penalties','en penales')}`:''}</p>`})}
   <div class="pad stack">${m?`<div class="sc-rate"><strong class="num ${m.rating>=7.5?'hi':m.rating<6?'lo':''}">${dec(m.rating)}</strong><div><h1>${word(m.rating)}</h1>${say.length?`<p class="sc-plus">${list(say)}</p>`:''}${cost.length?`<p class="sc-minus">${list(cost)}</p>`:''}<p class="sub">${m.min} ${T('minutes','minutos')}, ${m.started?T('from the start','de titular'):T('off the bench','desde el banco')}</p></div></div>
    ${made.length?`<dl class="sc-made">${made.map(([n,v,first])=>`<div><dt>${n}</dt><dd class="num ${first||Math.abs(v)<.05?'':v>0?'up':'dn'}">${first?dec(v):Math.abs(v)<.05?dec(0):sdec(v)}</dd></div>`).join('')}</dl>`:''}<div class="sc-tiles">${KEYS.map(k=>tile[k]()).map(([v,n])=>`<div><strong class="num">${v}</strong><span>${n}</span></div>`).join('')}</div>`
    :`<div class="sc-rate none"><strong class="num">–</strong><div><h1>${T('You did not come on','No entraste')}</h1><p>${T('No rating tonight, and nothing learned from playing.','Hoy no hay puntaje, y no aprendiste nada jugando.')}</p></div></div>`}
    ${r.best&&r.best.id!=='me'?`<p class="sub">${T('Best on the pitch: ','La figura: ')}<b>${esc(r.best.name)}</b> (${esc(CLUB[r.best.club].name)}), ${dec(r.best.rating)}</p>`:r.best?`<p class="sc-tag">${T('You were the best player on the pitch','Fuiste la figura de la cancha')}</p>`:''}
    ${duels}${plays}
    <section><h2>${dv>=.005?T('You grew','Creciste'):dv<=-.005?T('You went backwards','Retrocediste'):T('You stayed the same','Quedaste igual')}</h2><div class="sc-ovr"><div><strong class="num">${dec(r.ovrBefore)}</strong><span>${T('Before','Antes')}</span></div><div class="sc-track"><i class="${dv<0?'dn':''}" style="left:${Math.min(inBar(r.ovrBefore),inBar(r.ovrAfter))}%;width:${Math.max(1.5,Math.abs(inBar(r.ovrAfter)-inBar(r.ovrBefore)))}%"></i><em>${lo}</em><em>${lo+2}</em></div><div><strong class="num">${dec(r.ovrAfter)}</strong><span>${T('Overall now','Media ahora')}</span></div></div>
     ${big.length?`<ul class="sc-grow">${big.map(grew).join('')}</ul>`:''}${small?`<p class="sub">${big.length?T(`${small} more moved by less than 0.1.`,`Otras ${small} se movieron menos de 0,1.`):T('No skill moved by even 0.1 today.','Hoy ninguna habilidad se movió ni 0,1.')}</p>`:''}</section>
    <section><h2>${T('Legend points','Puntos de leyenda')}</h2>${r.legend?`<ul class="sc-grow">${r.legendParts.map(p=>`<li><strong class="num up">+${p.n}</strong><div><b>${esc(loc(p.why))}</b></div></li>`).join('')}${r.fav?`<li><strong class="num up">×1${T('.',',')}5</strong><div><b>${T('For the club you support','En el club del que sos hincha')}</b></div></li>`:''}</ul>`:''}<p>${r.legend?`<b>+${r.legend}</b> ${T('tonight','esta noche')}. `:T('None tonight. ','Ninguno esta noche. ')}${T(`${legend} in all.`,`${legend} en total.`)}${nx?T(` Next rank: ${nx[1].toLowerCase()}, at ${nx[0]}.`,` Próximo rango: ${nx[2].toLowerCase()}, con ${nx[0]}.`):''}</p></section>
    ${place?`<section><h2>${T('Your place','Tu puesto')}</h2><p>${T('Tonight: ','Hoy: ')}<b>${statusName(was).toLowerCase()}</b>. ${place}</p></section>`:''}
    ${r.next?`<section><h2>${T('Next match','Próximo partido')}</h2><div class="offer sc-nextm">${Art.kit(opp)}<div><h3>${esc(CLUB[opp].name)}</h3><span class="sub">${stage(r.next.label)}, ${r.next.label.phase==='playoff'&&r.next.label.stage>1?T('neutral ground','cancha neutral'):r.next.home===S.club?T('at home','de local'):T('away','de visitante')}</span></div></div></section>`:`<p class="note">${r.phase==='retired'?T('That was the last match of your career.','Ese fue el último partido de tu carrera.'):T('The tournament is over for your club. The transfer window opens.','Se terminó el torneo para tu club. Se abre el mercado de pases.')}</p>`}</div>
   <footer><button type="button" class="go sc-done">${r.next?T('Next day','Día siguiente'):r.phase==='retired'?T('End of career','Fin de la carrera'):T('End of tournament','Fin del torneo')}</button></footer></div>`;
  $('.sc-done',el).onclick=()=>ctx.onNext?.();
}

window.Screens={onboarding,squad,player,report,figure,stars};
}
