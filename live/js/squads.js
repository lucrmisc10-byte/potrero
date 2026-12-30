// The other 540 footballers. Nothing is stored: a squad is rebuilt from the career's world number,
// so the save stays small and the same world always has the same players.
{
const SURNAMES=('Acosta Aguirre Alarcón Almada Altamirano Álvarez Amaya Aranda Arce Arias Ávila Báez Barrios Benítez Blanco Bravo Bustos Cabral Cáceres Campos Cano Cardozo Carrizo Castillo Castro Ceballos Chávez Contreras Córdoba Coria Coronel Correa Cruz Cuello Díaz Domínguez Duarte Escobar Farías Fernández Ferreyra Figueroa Flores Franco Frías Funes Galván García Giménez Godoy Gómez González Guzmán Heredia Herrera Ibáñez Juárez Ledesma Leguizamón Leiva López Lucero Luna Luque Maidana Maldonado Mansilla Martínez Medina Méndez Mendoza Meza Miranda Molina Montenegro Morales Moreno Moyano Muñoz Navarro Núñez Ojeda Olivera Orellana Ortiz Páez Paredes Paz Peralta Pereyra Pérez Ponce Quiroga Ramírez Ramos Reynoso Ríos Rivero Robles Rodríguez Rojas Roldán Romero Ruiz Salinas Sánchez Silva Soria Sosa Soto Suárez Toledo Torres Vargas Vega Vera Villalba Zárate').split(' ');
const INITIALS=[...'ABCDEFGIJLMNPRST'];
const HEIGHT={GK:188,CB:186,FB:176,MF:177,WG:174,ST:182};
// Squad shapes, always 18: goalkeepers 2, full-backs 3, strikers 2, and 11 between centre-backs, midfielders and wingers.
const SHAPES=[[3,4,4],[3,5,3],[4,4,3]];
const NUMBERS={GK:[1,12],CB:[2,6,13,24],FB:[3,4,15],MF:[5,8,10,16,20],WG:[11,7,17,22],ST:[9,18]};
const KEEP_CHANCE=.76; // chance that a player stays from one tournament to the next

const tour=S=>(S.year-2027)*2+S.half;
const cache=new Map();

function slots(world,club) {
  const [cb,mf,wg]=SHAPES[U.hash(world,club,'shape')%3], out=[];
  for (const [role,n] of [['GK',2],['CB',cb],['FB',3],['MF',mf],['WG',wg],['ST',2]])
    for (let i=0;i<n;i++) out.push({role,i,first:i<ROLES[role].slots,num:NUMBERS[role][i],
      side:role==='FB'||role==='WG'?(i===0?'L':i===1?'R':U.hash(world,club,role,i)%2?'L':'R'):'C'});
  return out;
}
// Who holds this place in tournament t: walk through the tournaments, replacing him when he leaves or gets old.
function occupant(world,club,k,t) {
  let since=0, gen=0, age=0; const start=s=>{ const r=U.rng(U.hash(world,club,k,s,'age')); return Math.round(U.clamp(r.norm(s?23.5:25.5,4),18,34)) };
  age=start(0);
  for (let s=1;s<=t;s++) { age++; if (age>36||U.rng(U.hash(world,club,k,s,'stay'))()>KEEP_CHANCE) { since=s; gen++; age=start(s) } }
  return {since,gen,age};
}
// the eleven skills of a footballer with this body whose overall in his role is target
function skills(r,body,role,target) {
  const w=ROLES[role].w, sh=Player.shift(body), up=Player.gifts[body.gift].up, attrs={};
  for (const s of Player.KEYS) attrs[s]=s==='keep'&&role!=='GK'?8+r()*10:target-(w[s]?0:role==='GK'?28:13)+(sh[s]+(up[s]||0))*.6+r.norm(0,4);
  // keep his character, move the whole so that his overall lands on target
  for (let i=0;i<3;i++) { const d=target-Player.overall(attrs,role); for (const s in w) attrs[s]=U.clamp(attrs[s]+d,20,97) }
  for (const s of Player.KEYS) attrs[s]=Math.round(U.clamp(attrs[s],5,97));
  return attrs;
}
// One footballer who belongs to no squad: a free agent, a boy from the academy, the man a club signs to replace another.
function man({id,role,ovr,age,num,side}) {
  const r=U.rng(U.hash(id,'man')), body=Player.drawBody(r,HEIGHT[role],4.5), wide=role==='FB'||role==='WG'; side=!wide?'C':side&&side!=='C'?side:r()<.5?'L':'R';
  if (wide) body.foot=r()<(role==='WG'?.7:.92)?side:side==='L'?'R':'L';
  const attrs=skills(r,body,role,U.clamp(ovr,38,92));
  return {id,name:r.pick(INITIALS)+'. '+r.pick(SURNAMES),num:num??r.pick(NUMBERS[role]),role,side,foot:body.foot,weak:body.weak,h:body.h,w:body.w,age,attrs,ovr:Math.round(Player.overall(attrs,role)*10)/10};
}
function build(world,club,t,str,open) {
  // the pool length is a multiple of 18, so two places in a squad can never land on the same surname
  const pool=SURNAMES.slice(0,SURNAMES.length-SURNAMES.length%18), mix=U.rng(U.hash(world,club,'names')); for (let i=pool.length-1;i>0;i--) { const j=Math.floor(mix()*(i+1)); [pool[i],pool[j]]=[pool[j],pool[i]] }
  const list=slots(world,club).map((s,k) => {
    const o=occupant(world,club,k,t), r=U.rng(U.hash(world,club,k,o.since,'man')), body=Player.drawBody(r,HEIGHT[s.role],4.5);
    // sides need their foot, except the odd winger who cuts inside
    if (s.side!=='C') body.foot=r()<(s.role==='WG'?.7:.92)?s.side:s.side==='L'?'R':'L';
    const curve=o.age<21?-1.5:o.age>32?-1:.3;
    return {...s,o,r,body,want:(s.first?0:-3.5-s.i*.5)+U.clamp(r.norm(0,2),-4,4)+curve,name:r.pick(INITIALS)+'. '+pool[(k+18*o.gen)%pool.length]};
  });
  // The opening that got a new career signed: whoever was there from the start in that place is no better than S.open.ovr.
  // It lasts until those players move on.
  // In the shared league there are several openings (a list), each from the tournament it was made in.
  const gap=(open,p)=>{ if(p.role!==open.role||(open.t!=null?t<open.t||p.o.since>open.t:p.o.since))return 99; const place=open.side==='C'?p.i===ROLES[p.role].slots-1:p.i<2&&p.side===open.side; return place?open.ovr:p.first?99:open.ovr-3.5-p.i*.3 };
  const hole=open?p=>Math.min(...open.map(o=>gap(o,p))):()=>99;
  // the eleven averages exactly the club's strength
  const off=str-U.avg(list.filter(p=>p.first).map(p=>str+p.want));
  return list.map((p,k) => {
    const attrs=skills(p.r,p.body,p.role,Math.min(U.clamp(str+p.want+off,40,95),hole(p)));
    return {id:`${club}-${k}-${p.o.since}`,name:p.name,num:p.num,role:p.role,side:p.side,foot:p.body.foot,weak:p.body.weak,h:p.body.h,w:p.body.w,age:p.o.age,attrs,ovr:Math.round(Player.overall(attrs,p.role)*10)/10};
  });
}
// 18 players, shared from a cache: treat them as read only.
function of(S,club) {
  const str=CLUB[club].str+((S.drift||{})[club]||0), t=U.clamp(tour(S)||0,0,240), all=S.opens?S.opens.filter(o=>o.club===club):S.open&&S.open.club===club?[S.open]:[], open=all.length?all:null, key=[S.world,club,t,str,all.map(o=>o.role+o.side+o.ovr+(o.t??''))].join('|');
  if (!cache.has(key)) { if (cache.size>240) cache.clear(); cache.set(key,build(S.world,club,t,str,open)) }
  return cache.get(key);
}
const spec=(p,mult=1)=>({id:p.id,name:p.name,num:p.num,role:p.role,side:p.side||'C',foot:p.foot,weak:p.weak,h:p.h,attrs:Player.match(p.attrs,mult),...(p.me?{human:true}:{}),...(p.friend?{friend:true}:{}),...(p.me||p.friend?{real:true,cards:p.cards||{}}:{})});
window.Squads={of,spec,man,tour};
}
