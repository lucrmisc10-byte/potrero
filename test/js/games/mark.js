// Marking, seen from above. The attacker wanders, checks and turns, then bursts in behind as a pass is hit over the top.
// The patch on the goal side of them is where a marker belongs. Time spent in it is 45 points, the race to the ball the other 55.
{ const GAIN=1.4, SPEED=216, ACC=1250, OFF=37, GOAL={x:180,y:110}, TOP=132, LEASH=260;   // thumb to player, your pace and grip, how far goal-side the patch is, how far ahead of you the thumb can pull
const k01=u=>Math.max(0,Math.min(1,u)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
Drills.mark={ reps:3, hold:true, info:{ name:()=>T('Marking','Marca'), short:()=>T('Stick to them','Pegate al delantero'),
  steps:()=>[T('Put your thumb anywhere and drag. Your player moves with it.','Apoyá el dedo donde quieras y arrastrá. Tu jugador se mueve con vos.'),T('Stay in the patch, between the attacker and your goal.','Quedate en la marca del piso, entre el delantero y tu arco.'),T('When they sprint for the long ball, go with them and get there first.','Cuando pica a buscar el pelotazo, andá con él y llegá primero.')],
  icon:'<circle cx="14" cy="27" r="5"/><circle cx="21" cy="15" r="5" fill="#fff"/><path d="M20 32c8 0 13-6 13-16"/><path d="m28 20 5-6 4 7"/><path d="M8 4h24"/>' },
ready(rt){ return rt.first&&this.sit===1?T('A target man: comes short, then spins in behind.','Un nueve de área: viene corto y gira a la espalda.'):rt.first&&this.sit===2?T('A quick one. First a step the wrong way.','Uno rápido. Primero un paso en falso.'):[T('Thumb down. Keep between the attacker and the goal.','Apoyá el dedo. Quedate entre el delantero y el arco.'),T('They change pace now. Stay in the patch.','Ahora cambia de ritmo. No salgas de la marca.'),T('They come short, then spin in behind.','Viene a buscarla corta y pica a la espalda.'),T('One step the wrong way first. Do not bite.','Primero un paso en falso. No lo compres.'),T('The best of them. Watch which way they lean.','El más difícil. Mirá para dónde se inclina.')][this.i] },
cue(rt){ if(this.feet)return T('Too far off them','Muy lejos, la recibe'); if(rt.t>=this.B)return T('They are off! Go with them','¡Picó! Andá con él'); if(!this.thumb)return T('Thumb down, then drag','Apoyá el dedo y arrastrá'); return dist(this.me,this.patch(rt.t))>26?T('Drag to get in the patch','Arrastrá hasta la marca'):T('Good. Stay goal-side','Bien. Seguí del lado del arco') },
bot(rt){ if(!rt.ghost.d){ if(rt.t>.08)rt.press(180,500); return } const t=rt.t, w=t<this.B+.1?this.patch(Math.min(t+.12,this.B)):this.guard(), k=.3, g=rt.ghost; let x=g.x+(w.x-this.tgt.x)/GAIN*k,y=g.y+(w.y-this.tgt.y)/GAIN*k; rt.drag(rt.clamp(x,20,340),rt.clamp(y,200,590)) },

start(rt,i){ const r=rt.rand,L=rt.level; if(rt.mode==='demo'&&rt.i===1)i=1; this.i=i; this.thumb=null; this.tgt=null; this.q=0; this.all=0; this.feet=null; this.res=null; this.late=0; this.step=0; this.kicked=false; this.now=0;
  const comes=rt.sit===1||!rt.sit&&(i===2||i===4), false_=rt.sit===2||!rt.sit&&i>=3, checks=rt.sit?i>=1:i===1||i===3||i===4; this.sit=rt.sit;
  // legs of the run: a walk, a jog, a hard yard. The body turns to the next one a moment before the feet do
  let t=0,p={x:180+r(-30,30),y:r(352,376)}; const legs=this.legs=[], slow=()=>r(46,64)+L*8, quick=()=>r(118,140)+i*4+L*18, go=(x,y,v)=>{const a=p;p={x:rt.clamp(x,62,298),y:rt.clamp(y,290,438)};const D=Math.max(.12,dist(a,p)/v);legs.push({t0:t,D,a,b:p});t+=D}, wait=D=>{legs.push({t0:t,D,a:p,b:p});t+=D};
  let s=Math.random()<.5?-1:1; const turn=()=>{ s=p.x>232?-1:p.x<128?1:Math.random()<.65?-s:s }; wait(.45);
  go(p.x+s*r(26,38),p.y-r(0,14),slow()); turn(); go(p.x+s*r(70,96),p.y+r(-18,26),quick()*(i?1:.82)); turn();
  if(checks){ wait(r(.1,.28)); go(p.x+s*r(62,92),p.y+r(-30,30),quick()); turn() }
  if(comes){ go(p.x+s*r(8,34),Math.max(p.y,352)+r(52,72),quick()); turn() } else go(p.x+s*r(14,26),p.y+r(-6,14),slow());
  let e=p.x>210?-1:p.x<150?1:s; if(comes&&!false_&&Math.random()<.5&&p.x>110&&p.x<250)e=-e; if(false_)go(p.x-e*r(24,30),p.y-r(8,16),150); else wait(r(.12,.4));
  // B: the burst. The ball lands on the spot just as they arrive
  this.B=t; this.v=181+i*2.5+L*15; const o=p; let q; for(let n=0;n<60;n++){ q={x:180+e*r(20,118),y:r(154,186)}; const d=dist(o,q); if(d>200&&d<262&&Math.abs(q.x-o.x)>46)break } this.spot=q; this.o=o; this.fly=dist(o,q)/this.v+.1; this.A=this.B+this.fly;
  this.from={x:e<0?312:48,y:544}; const b=this.patch(0); this.me={x:rt.clamp(b.x-e*r(34,52),40,320),y:b.y-r(18,34),vx:0,vy:0,a:Math.PI/2}; this.tgt={x:this.me.x,y:this.me.y} },
raw(t){ if(t>=this.B){ const u=t-this.B, g=Math.min(1,Math.max(0,u<.2?u*u*2.5:u-.1)*this.v/dist(this.o,this.spot)); return {x:this.o.x+(this.spot.x-this.o.x)*g,y:this.o.y+(this.spot.y-this.o.y)*g} }
  let l=this.legs[0]; for(const q of this.legs)if(t>=q.t0)l=q; const u=k01((t-l.t0)/l.D); return {x:l.a.x+(l.b.x-l.a.x)*u,y:l.a.y+(l.b.y-l.a.y)*u} },
at(t){ if(this.feet)t=Math.min(t,this.B+.12); let x=0,y=0; for(const d of [-.06,-.03,0,.03,.06]){const q=this.raw(Math.max(0,t+d));x+=q.x/5;y+=q.y/5} return {x,y} },
goalSide(p,o=OFF){ const dx=GOAL.x-p.x,dy=GOAL.y-p.y,l=Math.hypot(dx,dy)||1; return {x:p.x+dx/l*o,y:p.y+dy/l*o} },
patch(t){ return this.goalSide(this.at(t)) },
guard(){ return this.goalSide(this.spot,14) },
down(rt,p){ this.thumb=p; this.tgt={x:this.me.x,y:this.me.y} },
move(rt,p){ if(!this.thumb)return; const g=this.tgt,m=this.me; g.x+=(p.x-this.thumb.x)*GAIN; g.y+=(p.y-this.thumb.y)*GAIN; this.thumb=p; const dx=g.x-m.x,dy=g.y-m.y,l=Math.hypot(dx,dy); if(l>LEASH){g.x=m.x+dx/l*LEASH;g.y=m.y+dy/l*LEASH} g.x=rt.clamp(g.x,18,342); g.y=rt.clamp(g.y,TOP+6,490) },
up(){ this.thumb=null },
steer(rt,dt){ const m=this.me,g=this.thumb||rt.state==='after'?this.tgt:m; let wx=(g.x-m.x)*11,wy=(g.y-m.y)*11; const l=Math.hypot(wx,wy); if(l>SPEED){wx*=SPEED/l;wy*=SPEED/l} const dx=wx-m.vx,dy=wy-m.vy,q=Math.hypot(dx,dy)||1,a=ACC*dt; m.vx+=q>a?dx/q*a:dx; m.vy+=q>a?dy/q*a:dy; m.x+=m.vx*dt; m.y+=m.vy*dt; this.step+=Math.hypot(m.vx,m.vy)*dt*.09 },
update(rt,dt){ const t=this.now=rt.t,m=this.me,p=this.at(t); this.steer(rt,dt);
  if(t<this.B){ if(t>.6){ this.all+=dt; this.q+=dt*this.close(t) } return }
  if(!this.kicked){ this.kicked=true; rt.Sound.kick(); if(dist(m,p)>104)this.feet={t} }   // nobody near them: the pass goes to feet instead
  if(this.feet){ if(t-this.feet.t>.5){ this.res='lost'; rt.end(Math.min(22,this.stay*45),T('Too far off, easy pass','Muy lejos, la recibió solo'),p.x,p.y-92) } return }
  if(t>=this.A)this.judge(rt) },
close(t){ return 1-k01((dist(this.me,this.patch(t))-16)/50) },
get stay(){ return this.all?k01((this.q/this.all-.2)/.72):0 },   // a little is luck, a little lost at each turn is normal
judge(rt){ const m=this.me,a=this.spot,b=this.goalSide(a,26),dx=b.x-a.x,dy=b.y-a.y,u=k01(((m.x-a.x)*dx+(m.y-a.y)*dy)/(dx*dx+dy*dy)), d=Math.hypot(m.x-a.x-dx*u,m.y-a.y-dy*u);   // anywhere from the ball to the goal side of it will do
  const race=1-k01((d-13)/(62-8*rt.level)), stay=this.stay, s=stay*45+race*55; this.res=race>=.5?'won':'lost'; if(this.res==='won'){ rt.Sound.kick(); rt.burst(a.x,a.y,8,['#d9f2c9','#fff']); this.tgt={x:a.x,y:a.y-10} }
  rt.end(s,s>=85?T('In your pocket','Lo tuviste en el bolsillo'):race>=.5?(stay<.5?T('Saved by your pace','Te salvó el pique'):T('Got there with them','Llegaste con lo justo')):stay>=.6?T('Lost them in the sprint','Se te fue en el pique'):T('You lost them','Lo perdiste'),a.x,a.y+80) },
after(rt,dt){ this.late+=dt; if(this.res==='won')this.steer(rt,dt) },

draw(rt,c){ const V=rt.V,D=rt.Draw,t=rt.t,m=this.me,late=this.late,live=rt.state==='live'; D.grass(c,V.x0,V.y0,V.x1,V.y1);
  c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=4;c.strokeRect(30,TOP,300,158);c.strokeRect(108,TOP,144,58);c.beginPath();c.moveTo(V.x0,TOP);c.lineTo(V.x1,TOP);c.stroke();c.beginPath();c.arc(180,TOP+158,52,0,Math.PI);c.stroke();c.fillStyle='#fff';c.fillRect(134,TOP-12,92,12);
  const off=t>=this.B, a=this.at(t), pt=this.patch(t);
  // the patch, brighter the better you fill it, and a dotted lead to the goal
  const q=this.close(t); if(!off&&!this.res){ c.strokeStyle='rgba(255,255,255,.4)';c.lineWidth=2;c.setLineDash([3,8]);c.beginPath();const g=this.goalSide(a,72);c.moveTo(g.x,g.y);c.lineTo(180,TOP+4);c.stroke();c.setLineDash([]);
    c.fillStyle=`rgba(246,180,14,${.16+.34*q})`;c.strokeStyle=q>.75?'#ffd75e':'rgba(255,255,255,.75)';c.lineWidth=3;c.beginPath();c.arc(pt.x,pt.y,31,0,7);c.fill();c.stroke() }
  if(off&&!this.feet&&!this.res){ const s=this.spot,u=k01((t-this.B)/this.fly); c.fillStyle='rgba(246,180,14,.25)';c.strokeStyle='#ffd75e';c.lineWidth=4;c.beginPath();c.arc(s.x,s.y,20+(1-u)*18,0,7);c.fill();c.stroke() }
  // the passer waits in the corner of the picture
  const f=this.from; D.man(c,f.x,f.y+20,Math.atan2(a.y-f.y,a.x-f.x),rt.rival.c1,rt.rival.c2,off?1.4:0);
  // the attacker looks where they go next about a sixth of a second before they go
  const n=this.raw(Math.max(0,t+.2)),n0=this.raw(Math.max(0,t+.13)),mv=Math.hypot(n.x-n0.x,n.y-n0.y); if(rt.state==='ready'&&!t)this.fa=Math.PI/2; if(live&&mv>.8){ const w=Math.atan2(n.y-n0.y,n.x-n0.x); let e=(w-this.fa)%(Math.PI*2); if(e>Math.PI)e-=Math.PI*2; if(e<-Math.PI)e+=Math.PI*2; this.fa+=e*.32 }
  let ax=a.x,ay=a.y; if(this.res==='lost'&&!this.feet){ const g=this.spot; ax+=(180-g.x)*Math.min(1,late*.9)*.5; ay-=Math.min(38,late*60) }
  const p1=this.at(t-.05), sp=Math.hypot(a.x-p1.x,a.y-p1.y)/.05; this.ap=(this.ap||0)+(live?sp*.0016:0);
  if(live&&off&&!this.feet&&!U.calm){ c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=3;c.lineCap='round';for(const k of [-10,0,10]){const x=ax-Math.cos(this.fa)*24-Math.sin(this.fa)*k,y=ay-Math.sin(this.fa)*24+Math.cos(this.fa)*k;c.beginPath();c.moveTo(x,y);c.lineTo(x-Math.cos(this.fa)*16,y-Math.sin(this.fa)*16);c.stroke()} }
  D.man(c,ax,ay,this.fa??Math.PI/2,rt.rival.c1,rt.rival.c2,sp>20?this.ap*2.4:0);
  // you: eyes on the attacker, and after the burst on the ball
  const v=Math.hypot(m.vx,m.vy), want=off&&!this.feet?Math.atan2(this.spot.y-m.y,this.spot.x-m.x):Math.atan2(a.y-m.y,a.x-m.x); if(!this.res&&dist(m,off?this.spot:a)>12)m.a=want;
  if(this.thumb&&live&&dist(this.tgt,m)>20){c.strokeStyle='rgba(255,255,255,.65)';c.lineWidth=3;c.setLineDash([3,7]);c.lineCap='round';c.beginPath();c.moveTo(m.x,m.y);c.lineTo(this.tgt.x,this.tgt.y);c.stroke();c.setLineDash([]);c.beginPath();c.arc(this.tgt.x,this.tgt.y,6,0,7);c.stroke()}
  c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.arc(m.x,m.y,25,0,7);c.stroke(); D.man(c,m.x,m.y,m.a,rt.kit.c1,rt.kit.c2,v>15?this.step:0);
  // ball: at the passer's feet, over the top, then headed away or taken on to goal
  let b={x:f.x+(a.x<f.x?-7:7),y:f.y-6},z=0; if(off){ const g=this.feet?a:this.spot,u=k01((t-this.B)/(this.feet?.45:this.fly)); z=this.feet?0:Math.sin(Math.PI*u)*66; b={x:b.x+(g.x-b.x)*u,y:b.y+(g.y+(this.feet?20:0)-b.y)*u} }
  if(this.res==='won'){ const s=this.spot.x<180?-1:1; b={x:this.spot.x+s*late*210,y:this.spot.y+late*130}; z=Math.sin(Math.min(1,late)*Math.PI)*50 } else if(this.res==='lost'&&!this.feet)b={x:ax+(180-ax)*Math.min(1,late*1.1),y:Math.max(TOP-6,ay-20-late*90)};
  D.ball(c,b.x,b.y,9,t*8+late*8,z);
  if(this.thumb&&live){c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=3;c.beginPath();c.arc(this.thumb.x,this.thumb.y,22,0,7);c.stroke()} } } }
