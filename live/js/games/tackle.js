// One against one, seen from above: your player follows the thumb sideways, a flick up pokes the ball.
// The attacker's run is a list of beats. tight: ball stays on the boot. feint: body swings, ball does not move.
// loose: the ball leaves the boot for about half a second, the only time it can be won.
{ const MY=408, GAP=134, POKE=.08, WIDE=62;   // your y, distance to the attacker, seconds for the leg to arrive, how far off line lets them past
const ease=u=>u*u*(3-2*u), k01=u=>Math.max(0,Math.min(1,u));
Drills.tackle={ reps:3, hold:true, info:{ name:()=>T('Tackle','Quite'), short:()=>T('Wait, then win it','Aguantá y robala'),
  steps:()=>[T('Put your thumb down and drag sideways. Stay in front of the attacker.','Apoyá el dedo y arrastrá de costado. Quedate frente al delantero.'),T('Wait until the ball leaves their foot. It lights up yellow.','Esperá a que la pelota se le vaya del pie. Se pone amarilla.'),T('Then flick up to poke it away. Flick on a feint and they are gone.','Ahí deslizá rápido para arriba y robala. Si comprás el amague, se te va.')],
  icon:'<circle cx="28" cy="10" r="5" fill="#fff"/><path d="M6 33c8 1 12-3 17-14"/><path d="m16 21 7-3 3 7"/><path d="M4 38h32" stroke-dasharray="4 5"/>' },
ready(rt){ return this.wide&&rt.first?T('A quick winger. Move with them, then poke.','Un wing rápido. Movete con él y punteala.'):this.beats.some(b=>b.kind==='feint')?T('Careful, this one feints. Wait for the ball to leave the foot.','Ojo, este amaga. Esperá a que suelte la pelota.'):T('Thumb down. You are at the bottom, stay in front.','Apoyá el dedo. Sos el de abajo, quedate enfrente.') },
cue(rt){ if(this.lunge||this.gone)return ''; const a=this.at(rt.t); if(a.loose&&a.age<.4)return T('Flick up now!','¡Deslizá para arriba ya!');
  return Math.abs(a.bx-this.me.x)>34?T('Drag to get in front','Arrastrá y ponete enfrente'):a.kind==='feint'?T('A feint. Hold on','Es un amague. Aguantá'):T('Stay in front and wait','Quedate enfrente y esperá') },
bot(rt){ if(this.lunge||this.gone)return; if(!rt.ghost.d){ rt.press(this.me.x,505); return }
  const a=this.at(rt.t), x=this.at(rt.t+.1).bx;
  if(this.poke==null&&a.loose&&a.age>.02&&a.age<.3)this.poke=rt.t;
  rt.drag(x,this.poke==null?505:505-90*k01((rt.t-this.poke)/.09)) },

start(rt,i){ const r=rt.rand,L=rt.level; this.i=i; this.me={x:180}; this.thumb=null; this.trail=[]; this.lunge=null; this.gone=null; this.won=null; this.poke=null; this.off=0; this.near=0; this.all=0;
  const wide=rt.sit===1, trick=rt.sit===2; this.wide=wide;
  const plan=(wide?[['tight','loose','tight','loose','tight','loose'],['tight','tight','loose','tight','loose','loose'],['tight','loose','feint','tight','tight','loose'],['tight','tight','feint','loose','tight','loose'],['feint','tight','tight','loose','feint','tight','loose']]
    :trick?[['tight','feint','loose','tight','feint','loose'],['feint','tight','loose','feint','loose'],['feint','loose','feint','feint','loose'],['tight','feint','feint','loose','feint','loose'],['feint','feint','loose','feint','tight','feint','loose']]
    :[['tight','loose','tight','loose','tight','loose'],['tight','feint','loose','tight','loose'],['loose','feint','tight','loose','feint','loose'],['feint','tight','loose','feint','feint','loose'],['tight','feint','feint','loose','tight','feint','loose']])[i];
  const W=.68-.025*i-.08*L, far=i*4+L*12+(wide?22:trick?-12:0); let t=.6,x=180+r(-15,15),dir=Math.random()<.5?-1:1; this.beats=[];
  for(const kind of plan){ if(x+dir*80>306||x+dir*80<54)dir=-dir; const D=kind==='loose'?W:kind==='feint'?.46-.04*L:.5-.04*L, go=kind==='feint'?0:kind==='loose'?r(34,50)+far*.5:r(72,90)+far*.6, x1=rt.clamp(x+dir*go,54,306);
    this.beats.push({kind,t0:t,D,x0:x,x1,lean:kind==='feint'?-dir:0}); t+=D; x=x1; if(kind!=='feint')dir=Math.random()<.7?-dir:dir }
  this.endAt=t },
// where attacker and ball are at time t. f: how far the ball is ahead of them
at(t){ const B=this.beats; let b=B[0]; for(const q of B)if(t>=q.t0)b=q; const u=k01((t-b.t0)/b.D), y=MY-GAP-120*(1-ease(k01(t/.6)));
  let x=b.x0+(b.x1-b.x0)*ease(u), bx=x, f=22, sway=0, out=0;
  if(t<b.t0){ f=22+6*Math.abs(Math.sin(t*9)) }
  else if(b.kind==='loose'){ out=u<.14?u/.14:u<.76?1:1-(u-.76)/.24; f=22+48*out; bx=b.x0+(b.x1-b.x0)*ease(k01(u/.55)) }
  else if(b.kind==='tight')f=22+8*Math.sin(Math.PI*u);
  else sway=b.lean*Math.sin(Math.PI*u)*17;
  const next=B.find(q=>q.t0>t), wind=next&&next.kind!=='tight'?k01(1-(next.t0-t)/.18):0;   // the leg goes back before a push and before a feint alike
  return {x:x+sway,y,bx,by:y+f,kind:t<b.t0?'tight':b.kind,loose:out>.5,age:t-b.t0,out,sway,wind,u,b} },
down(rt,p){ this.thumb=p; this.trail=[p] },
move(rt,p){ if(!this.thumb)return; this.thumb=p; this.flick(rt,p) },
up(rt,p){ if(this.thumb)this.flick(rt,p); this.thumb=null },
// an upward burst inside the last 0.13 s, whatever the thumb was doing sideways before it
flick(rt,p){ const a=this.trail; a.push(p); while(a.length>2&&p.t-a[0].t>.13)a.shift(); const dx=p.x-a[0].x,dy=p.y-a[0].y;
  if(!this.lunge&&!this.gone&&rt.t>.25&&dy<-38&&Math.abs(dx)<-dy*1.1){ this.lunge={t:rt.t}; rt.Sound.noise(.18,.12,1600); rt.Sound.buzz(12) } },
update(rt,dt){ const m=this.me, a=this.at(rt.t), V=300;
  if(!this.lunge&&!this.gone&&this.thumb)m.x+=rt.clamp((rt.clamp(this.thumb.x,34,326)-m.x)*13,-V,V)*dt;
  if(this.gone){ if(rt.t-this.gone.t>.28)rt.end(this.gone.s,this.gone.label,this.gone.x,MY); return }
  if(this.lunge){ if(rt.t-this.lunge.t>=POKE)this.judge(rt,a); return }
  const d=Math.abs(a.bx-m.x); if(rt.t>.6){ this.all+=dt; if(d<36)this.near+=dt; this.off=d>WIDE?this.off+dt:Math.max(0,this.off-dt*1.5) }
  if(this.off>.2)return this.past(rt,a,6+22*k01(rt.t/this.endAt)*(this.near/this.all),T('You left the door open','Le dejaste el lado libre'));
  if(rt.t>this.endAt)rt.end(8+32*(this.near/this.all)**2,T('Held up, but not robbed','Aguantaste sin robarla'),a.x,a.y) },
judge(rt,a){ const off=Math.abs(a.bx-this.me.x), side=a.bx<this.me.x; this.lunge.done=true;
  if(a.loose&&off<=44){ const late=Math.max(0,a.age-.2), s=100-Math.max(0,off-6)*2.6-late*200; this.won={t:rt.t,x:a.bx,y:a.by,vx:(a.bx-this.me.x)*5+(side?-60:60),clean:s>=50}; rt.Sound.kick(); rt.burst(a.bx,a.by,8,['#d9f2c9','#fff']);
    return rt.end(Math.max(18,s),s>=85?T('Clean as a whistle','Quite limpio'):s>=50?T('Got it','La robaste'):late>.1?T('Only just, too late','Con lo justo, tarde'):T('Only a toe on it','Apenas la punteaste'),a.bx,a.by) }
  const b=a.b,next=this.beats.find(q=>q.t0>rt.t), prev=this.beats[this.beats.indexOf(b)-1];
  if(a.loose)return this.past(rt,a,15,side?T('Ball was to your left','Estaba a tu izquierda'):T('Ball was to your right','Estaba a tu derecha'));
  if(a.kind==='feint')return this.past(rt,a,8,T('You bought the feint','Compraste el amague'));
  if(a.kind==='loose'||prev?.kind==='loose'&&a.age<.22)return a.age<.12&&a.kind==='loose'?this.past(rt,a,15,T('A touch too early','Un toque antes')):this.past(rt,a,15,T('Too late','Muy tarde'));
  this.past(rt,a,next?.kind==='loose'&&next.t0-rt.t<.25?18:10,T('Too early, wait for it','Muy pronto, esperá')) },
past(rt,a,s,label){ this.gone={t:rt.t,s,label,x:a.x,y:a.y,dir:a.bx<this.me.x?-1:1}; rt.Sound.noise(.25,.1,500) },
after(rt,dt){ this.late=(this.late||0)+dt },
draw(rt,c){ const V=rt.V,D=rt.Draw,m=this.me,t=rt.t,a=this.at(Math.min(t,this.endAt)); if(rt.state!=='after')this.late=0;
  const scroll=t*64, late=this.late||0; c.save();c.translate(0,-(scroll%120));D.grass(c,V.x0,V.y0,V.x1,V.y1+120);c.restore();
  // the edge of the box comes up behind you: when it arrives the attacker shoots
  const box=MY+56+(this.endAt-t)*64; c.fillStyle='rgba(255,255,255,.1)';c.fillRect(V.x0,box,V.x1-V.x0,Math.max(0,V.y1-box));c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=4;c.beginPath();c.moveTo(V.x0,box);c.lineTo(V.x1,box);c.stroke();c.beginPath();c.arc(180,box+46,78,Math.PI*1.2,Math.PI*1.8);c.stroke();
  // your reach: only a loose ball comes inside the arc
  const live=!this.lunge&&!this.gone, hot=live&&a.loose&&Math.abs(a.bx-m.x)<30; c.save();c.beginPath();c.moveTo(m.x,MY);c.arc(m.x,MY,88,-Math.PI/2-.42,-Math.PI/2+.42);c.closePath();c.fillStyle=hot?'rgba(246,180,14,.42)':'rgba(255,255,255,.16)';if(live)c.fill();c.restore();
  // attacker, running past once you are beaten
  let ax=a.x,ay=a.y,bx=a.bx,by=a.by,face=Math.PI/2-a.sway*.035; if(this.gone){ const g=t-this.gone.t+late,q=k01(g/.3); ax=this.gone.x+(m.x+this.gone.dir*56-this.gone.x)*q; ay=this.gone.y+g*330; bx=ax;by=ay+26;face=Math.PI/2 }
  if(this.won){ const g=late; bx=this.won.x+this.won.vx*g*(1-g*.25); by=this.won.y-(this.won.clean?210:120)*g; ay-=Math.min(18,g*40) }
  D.man(c,ax,ay,face,rt.rival.c1,rt.rival.c2,t*13);
  if(!this.gone&&!this.won){ // the kicking boot tells the story: back, through the ball, or over it
    const bo=a.kind==='feint'&&a.age>=0?{x:a.bx+a.sway*1.5,y:a.y+22-Math.sin(Math.PI*a.u)*4}:a.wind?{x:a.x+8,y:a.y+14-20*a.wind}:a.kind==='loose'&&a.u<.3?{x:a.x+5,y:a.y+30}:null;
    if(bo){c.fillStyle='#17212b';c.strokeStyle='#fff';c.lineWidth=1.5;c.beginPath();c.ellipse(bo.x,bo.y,5,9,a.kind==='feint'?a.sway*.06:0,0,7);c.fill();c.stroke()} }
  if(live&&a.loose&&rt.state==='live'){ const g=1-rt.level*.45-Math.min(.35,this.i*.08); c.globalAlpha=g;c.strokeStyle='#ffd75e';c.lineWidth=5;c.beginPath();c.arc(bx,by,19,0,7);c.stroke();c.globalAlpha=1 }
  // you
  const lk=this.lunge?k01((t-this.lunge.t+late)/POKE):0; if(lk){ const ty=MY-GAP+70; c.strokeStyle='#17212b';c.lineWidth=10;c.lineCap='round';c.beginPath();c.moveTo(m.x+4,MY-22);c.lineTo(m.x+4,MY-22-(MY-22-ty)*lk);c.stroke();c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.moveTo(m.x+4,MY-30);c.lineTo(m.x+4,MY-30-20*lk);c.stroke() }
  c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.arc(m.x,MY-lk*22,25,0,7);c.stroke();
  D.man(c,m.x,MY-lk*22,-Math.PI/2,rt.kit.c1,rt.kit.c2,lk?0:t*10);
  D.ball(c,bx,by,9.5,t*9);
  if(this.thumb&&live){c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=3;c.beginPath();c.arc(this.thumb.x,Math.max(this.thumb.y,MY+62),20,0,7);c.stroke()} } } }
