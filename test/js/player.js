// The footballer: the body you are dealt, what it suits, and how skills grow. Pure logic, no DOM.
//   draw(rng) -> {body, attrs, caps}           what you are dealt before choosing a role
//   fit(draft) -> {ROLE:{now, top, stars, why:[{t:plain text, d:+1 for | -1 against}]}}
//   create(draft, role) -> {attrs, caps, side}
//   grow({attrs,caps,age,role,train,report,drills}) -> {attrs, parts:[{skill,delta,why,cause,drill,score}]}
//   sharp(avg|null) -> multiplier for tonight, match(attrs,mult) -> tonight's skills
{
const KEYS = Object.keys(SKILLS), clamp = U.clamp;
const zero = () => Object.fromEntries(KEYS.map(k => [k,0]));

// One natural gift each. up: how much it lifts the ceiling of a skill (the starting value gets about 60% of it).
const gifts = {
  springs:{name:['Springs','Resortes'],text:['You hang in the air longer than anyone.','Te quedás en el aire más que nadie.'],up:{aerial:11,pace:2}},
  feet:{name:['Quick feet','Pies rápidos'],text:['The ball is gone before they put a leg in.','La pelota ya no está cuando meten la pierna.'],up:{dribble:10,touch:3}},
  boot:{name:['Thunder boot','Zapatazo'],text:['Goalkeepers hear your shot before they see it.','Los arqueros escuchan tu remate antes de verlo.'],up:{shoot:11}},
  engine:{name:['Engine','Motor'],text:['Minute 90 looks like minute 1.','El minuto 90 te encuentra como el 1.'],up:{stamina:11,move:3}},
  hands:{name:['Safe hands','Manos seguras'],text:['What you catch stays caught.','Lo que agarrás, no se te escapa.'],up:{keep:8,aerial:3}},
  lefty:{name:['Sweet left foot','Zurda mágica'],text:['Your left foot puts it where you look.','Tu zurda la pone donde mirás.'],up:{pass:7,shoot:5,dribble:3},foot:'L'},
  brain:{name:['Street brain','Picardía'],text:['You learned in the potrero to be one move ahead.','En el potrero aprendiste a estar una jugada adelante.'],up:{move:9,pass:5}},
  burst:{name:['Explosive start','Primeros metros'],text:['Nobody beats you over ten metres.','En diez metros no te gana nadie.'],up:{pace:10}},
  ox:{name:['Ox','Toro'],text:['Defenders bounce off you.','Los rivales te rebotan.'],up:{strength:10,aerial:2}},
  glue:{name:['Velvet touch','Pie de seda'],text:['Any ball dies at your feet.','Cualquier pelota se duerme en tu pie.'],up:{touch:10,pass:3}},
  thief:{name:['Pickpocket','Ladrón de pelotas'],text:['You take the ball and they notice later.','Robás la pelota y se enteran después.'],up:{tackle:10,move:2}}
};

// What a body does to the average ceiling. Luck (sd 8 per skill) is added later, so this tilts the odds without deciding.
const NORMAL_BMI = 23;
function shift(b) {
  const tall=(b.h-178)/7, heavy=(b.w/(b.h/100)**2-NORMAL_BMI)/1.3, weak=(b.weak||3)-3, s=zero();
  s.strength=4*tall+4.5*heavy; s.aerial=6.5*tall+1.5*heavy; s.keep=5.5*tall+.5*heavy; s.tackle=1.5*tall+1.5*heavy;
  s.pace=-2.5*tall-3*heavy; s.dribble=-4.5*tall-2*heavy; s.touch=-3*tall-.5*heavy; s.stamina=-2*tall-3.5*heavy;
  s.pass=-1*tall+weak; s.shoot=1*heavy+1.5*weak; s.dribble+=.5*weak;
  return s;
}
const buildOf = (h,w) => { const bmi=w/(h/100)**2; return bmi<22.2?'slim':bmi<23.9?'athletic':h<180?'stocky':'powerful' };
// mean and spread are optional so squads can ask for a tall centre-back
function drawBody(r, mean=178, spread=7) {
  let h; do h=Math.round(r.norm(mean,spread)); while(h<163||h>200);
  const w=Math.round(clamp(r.norm(NORMAL_BMI,1.3),20,27)*(h/100)**2);
  const foot=r()<.25?'L':'R', x=r(), weak=x<.15?1:x<.45?2:x<.77?3:x<.93?4:5;
  return {h,w,build:buildOf(h,w),foot,weak,gift:r.pick(Object.keys(gifts).filter(g=>!gifts[g].foot||gifts[g].foot===foot))};
}

const BASE = {pace:75,strength:75,stamina:76,aerial:74,touch:76,dribble:75,pass:75,shoot:75,move:75,tackle:75,keep:73};
const overall = (a,role) => { let s=0; const w=ROLES[role].w; for(const k in w)s+=a[k]*w[k]; return s };
const GOOD = 81; // the best role always has at least this ceiling
const bmiOf = b => b.w/(b.h/100)**2;
// a gift has to show in the body: nobody light is an ox, nobody short has springs, nobody big is the fastest off the mark
const suits = { ox:b=>bmiOf(b)>=23.2&&(b.w>=76||bmiOf(b)>=24.6), springs:b=>b.h>=174, hands:b=>b.h>=180, burst:b=>bmiOf(b)<=24&&b.h<=188, feet:b=>b.h<=183&&bmiOf(b)<=24.2, engine:b=>bmiOf(b)<=23.8, boot:b=>b.w>=66, thief:b=>b.h>=170||bmiOf(b)>=23.6 };
const giftFits = (g,b) => !!gifts[g]&&(!gifts[g].foot||gifts[g].foot===b.foot)&&(!suits[g]||suits[g](b));
// keeps the gift when it goes with the body, or else gives another one that does, always the same one for the same body
const giftFor = b => { if(giftFits(b.gift,b))return b.gift; const l=Object.keys(gifts).filter(g=>giftFits(g,b)); return l[U.hash([b.h,b.w,b.foot,b.weak,b.gift].join())%l.length] };
// and what a body can never reach, whatever luck says: a light one is not strong, a short one does not win in the air
const most = b => ({strength:64+(b.w-60)*1.2+4*(bmiOf(b)-23), aerial:72+(b.h-170)*1.3, keep:70+(b.h-172)*1.8, pace:97-Math.max(0,bmiOf(b)-24.5)*6, stamina:97-Math.max(0,bmiOf(b)-24.5)*6});

function draw(rng) {
  const r=rng||U.rng(Math.floor(Math.random()*2**32)), body=drawBody(r), s=shift(body), max=most(body), lid=k=>Math.min(97,Math.max(45,max[k]??97)); body.gift=giftFor(body); const up=gifts[body.gift].up, caps={}, attrs={};
  for (const k of KEYS) caps[k]=clamp(BASE[k]+s[k]+r.norm(0,k==='keep'?6.5:8)+(up[k]||0),40,lid(k));
  // Nobody is dealt a useless player: if no role is clearly good, lift the closest one through its main skills.
  // When his body does not allow it there, the next one.
  const order=Object.keys(ROLES).sort((a,b)=>overall(caps,b)-overall(caps,a)), want=GOOD+r()*2;
  for (const best of order.some(x=>overall(caps,x)>=want)?[]:order) for (let i=0;i<30&&!order.some(x=>overall(caps,x)>=want);i++) for (const k in ROLES[best].w) if (ROLES[best].w[k]>=.1) caps[k]=Math.min(lid(k),caps[k]+1);
  for (const k of KEYS) { caps[k]=round1(caps[k]); attrs[k]=round1(clamp(16+caps[k]*.5+r.norm(0,3)+(up[k]||0)*.1,30,72)) }
  return {body,attrs,caps};
}
const round1 = x => Math.round(x*10)/10;

// ---- what suits you ----
function reasons(role, d) {
  // add: speaks for the role, no: speaks against it. size only decides which three are worth showing.
  const b=d.body, c=d.caps, w=ROLES[role].w, out=[], put=d=>(size,en,es)=>out.push([size,()=>({t:T(en,es),d})]), add=put(1), no=put(-1);
  const tall=(b.h-178)/7, cm=b.h+' cm', has=k=>w[k]||0;
  const heavy=b.build==='stocky'||b.build==='powerful';
  // the gift first: it is the most personal reason
  let g=0; for (const k in gifts[b.gift].up) g+=has(k)*gifts[b.gift].up[k];
  if (g>=2) add(1+g,`${gifts[b.gift].name[0]}: made for this role.`,`${gifts[b.gift].name[1]}: ideal para este puesto.`);
  else if (g>=.9) add(1+g,`${gifts[b.gift].name[0]}: helps you here.`,`${gifts[b.gift].name[1]}: acá te ayuda.`);
  if (role==='GK') {
    if (tall>=.8) add(2+tall,`${cm}: you reach the corners.`,`${cm}: llegás a los ángulos.`);
    else if (tall<=-.4) no(2-tall,`${cm} is short for a goalkeeper.`,`${cm} es poco para un arquero.`);
  }
  if (has('aerial')>=.12) {
    if (tall>=.8) add(1+tall,`${cm}: high balls should be yours.`,`${cm}: las de arriba deberían ser tuyas.`);
    else if (tall<=-.8&&c.aerial<76) no(1-tall,`${cm}: you will lose many high balls.`,`${cm}: vas a perder muchas de arriba.`);
  }
  if (c.aerial<66&&b.h>=185&&has('aerial')>=.1) no(3,'Tall, but heading is not your thing.','Alto, pero el cabezazo no es lo tuyo.');
  if (has('strength')>=.11) {
    if (heavy) add(1.6,'Strong build: hard to push off the ball.','Físico fuerte: cuesta moverte.');
    else if (b.build==='slim') no(1.2,'Slim build: strong rivals will push you around.','Físico liviano: los fuertes te van a mover.');
  }
  if (has('dribble')>=.08&&has('pace')+has('touch')>=.18) {
    if (tall<=-.6) add(1-tall,'Low centre of gravity: you turn fast.','Centro de gravedad bajo: girás rápido.');
    else if (tall>=1&&c.dribble<78) no(tall,`At ${cm}, tight turns cost you.`,`Con ${cm}, te cuesta girar en corto.`);
  }
  if (has('stamina')>=.14) {
    if (b.build==='slim') add(1.3,'Light body: you can run all night.','Cuerpo liviano: podés correr toda la noche.');
    else if (heavy) no(1.1,'Heavy body: long runs tire you.','Cuerpo pesado: los piques largos te cansan.');
  }
  if ((role==='FB'||role==='WG')&&b.foot==='L') add(1.5,'Left-footers are scarce on that side.','Zurdos en esa banda hay pocos.');
  if (has('shoot')>=.12||has('pass')>=.25) {
    if (b.weak>=4) add(b.weak-2.6,'You can use both feet.','Le pegás con las dos.');
    else if (b.weak===1) no(1.3,'Your weak foot is only for standing on.','La pierna mala es solo para apoyar.');
  }
  // body and gift do not explain everything: name the skill that luck made special for this role
  const main=Object.keys(w).filter(k=>w[k]>=.1).sort((x,y)=>w[y]-w[x]).slice(0,3), hi=main.filter(k=>c[k]>=84).sort((x,y)=>c[y]-c[x])[0], lo=main.filter(k=>c[k]<68).sort((x,y)=>c[x]-c[y])[0];
  if (hi) add(1.4,`${SKILLS[hi][0]} can become very good.`,`${SKILLS[hi][1]}: puede llegar muy alto.`);
  if (lo) no(1.7,`${SKILLS[lo][0]} has a low ceiling.`,`${SKILLS[lo][1]}: tiene techo bajo.`);
  if (!out.length) put(0)(1,'Nothing for it, nothing against it.','Nada a favor, nada en contra.');
  return out.sort((x,y)=>y[0]-x[0]).slice(0,3).map(x=>x[1]());
}
function fit(d, age) {
  return Object.fromEntries(Object.keys(ROLES).map(role => { const top=overall(d.caps,role);
    // 66 or less is one star, 78 is three and a half, 86 and up is five
    return [role,{now:Math.round(overall(age>17?create(d,role,age).attrs:d.attrs,role)),top:Math.round(top),stars:clamp(Math.round((1+(top-66)*.2)*2)/2,1,5),why:reasons(role,d)}] }));
}
// age: an older start has already lived those years: 17 ordinary days a tournament, a little below what a person who trains gets
function create(d, role, age=17) {
  let attrs={...d.attrs}; const caps={...d.caps};
  // an outfield player never trains in goal, so do not pretend he can keep
  if (role!=='GK') { caps.keep=round1(caps.keep*.35); attrs.keep=round1(attrs.keep*.3) }
  const drills=[...ROLES[role].core,ROLES[role].alt[0]], train=Object.fromEntries(drills.map(k=>[k,{23:50,26:56}[age]||46]));
  for (let a=17;a<age;a++) for (let i=0;i<17;i++) attrs=grow({attrs,caps,age:a,role,drills,train,report:{min:60,rating:6.4}}).attrs;
  if (age>17) for (const k of KEYS) attrs[k]=round1(attrs[k]);
  return {attrs,caps,side:role==='FB'||role==='WG'?d.body.foot:'C'};
}

// ---- growth ----
const DRILL={run:['run drill','desmarque'],control:['control drill','control'],finish:['finishing drill','definición'],header:['heading drill','cabezazo'],pass:['through ball drill','pase filtrado'],rondo:['short pass','pase corto'],dribble:['dribbling drill','gambeta'],cross:['crossing drill','centros'],tackle:['tackling drill','quite'],intercept:['interception drill','anticipo'],saves:['saves drill','atajadas'],claim:['high balls drill','salidas'],block:['blocking drill','bloqueo'],mark:['marking drill','marca']};
const PARTIAL=.4, GAIN=1, FADE=.08, SKIP=.4, PHYSICAL={pace:1,stamina:1,strength:1};
// Some roles' drills cover more of their overall than others. Even that out so every role grows at the same speed.
const pace=Object.fromEntries(Object.entries(ROLES).map(([id,R]) => { const cover=d=>(TRAINS[d]||[]).reduce((s,k,i)=>s+(R.w[k]||0)*(i?PARTIAL:1),0); return [id,.7/(cover(R.core[0])+cover(R.core[1])+R.alt.reduce((s,d)=>s+cover(d),0)/R.alt.length)] }));
// The same for a whole day of situations: measured (dev/day-growth.html) to give what three a day, three times each, used to give.
const DAY={GK:3.6,CB:3.7,FB:4,MF:4.3,WG:4.8,ST:4.8};
const youth=age=>clamp(1.15-(age-17)*.045,.4,1.15);

// train {drill:0-100}; drills: today's list (so skipped ones are known); report {min,rating} or null
// day: the list is a whole day (Sim.drillsToday). Many situations a day move each skill less, so that a day is worth what it always was,
// and one he did not get to costs nothing. Only a day without any makes him rusty.
function grow({attrs,caps,age,role,train={},report,drills,day}) {
  const a={...attrs}, parts=[], R=ROLES[role], y=youth(age);
  const list=drills||[...R.core,R.alt.find(d=>train[d]!=null)||R.alt[0]];
  const put=(skill,delta,why,extra)=>{ const to=clamp(a[skill]+delta,20,99), d=to-a[skill]; a[skill]=to; if(Math.abs(d)>=.005)parts.push({skill,delta:d,why,...extra}) };
  // three drills that hardly touch what the role needs would mean standing still, and three perfect ones racing ahead: even most of it out
  const cover=list.reduce((s,d)=>s+(TRAINS[d]||[]).reduce((t,k,i)=>t+(R.w[k]||0)*(i?PARTIAL:1),0),0), speed=drills?clamp(.7/(cover||.01),.8,1.6):pace[role];
  const part=day?DAY[role]/list.length:1, idle=list.every(d=>train[d]==null);
  for (const d of list) (TRAINS[d]||[]).forEach((k,i) => {
    if (day&&train[d]==null&&!idle) return;
    const t=train[d], share=(i?PARTIAL:1)*part, name=T(...(DRILL[d]||[d,d]));
    // rust slows down as there is less left to lose
    if (t==null) return put(k,-SKIP*share*clamp((attrs[k]-35)/25,0,1),T(name+' skipped','sin hacer: '+name),{cause:'skip',drill:d});
    const top=caps[k]+5*clamp((t-88)/12,0,1);          // only brilliant sessions reach past the ceiling
    const room=clamp((top-attrs[k])/25,0,1.1), good=(t-30)/70;
    const gain=good>0?GAIN*good*room*y*speed:good*.4;
    put(k,(gain-(attrs[k]>caps[k]-20?FADE:0))*share,`${name} ${Math.round(t)}`,{cause:'drill',drill:d,score:t});
  });
  // playing teaches a bit of everything the role uses
  if (report&&report.min>0) { const g=clamp((report.rating-5.4)*.06,0,.16)*Math.min(1,report.min/90);
    for (const k in R.w) put(k,g*clamp((caps[k]+2-attrs[k])/15,0,1)*y,T(`${Math.round(report.min)} minutes played`,`${Math.round(report.min)} minutos jugados`),{cause:'match'}); }
  if (age>=31) for (const k in R.w) put(k,-(age-30)*(PHYSICAL[k]?.045:.018),T('age','edad'),{cause:'age'});
  return {attrs:a,parts};
}

// Tonight's sharpness: no training .72, an ordinary day (60) 1.0, a perfect one 1.08
const sharp=avg=>avg==null?.72:avg<60?.8+.2*Math.max(0,avg)/60:1+.08*(Math.min(100,avg)-60)/40;
const match=(attrs,mult=1)=>Object.fromEntries(KEYS.map(k=>[k,Math.round(clamp((attrs[k]||1)*mult,1,99)*10)/10]));

window.Player={KEYS,gifts,giftFits,giftFor,most,draw,drawBody,shift,buildOf,overall,fit,create,grow,sharp,match,drillName:d=>T(...(DRILL[d]||[d,d]))};
}
