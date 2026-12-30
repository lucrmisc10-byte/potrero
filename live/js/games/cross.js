// Cross: we stand on the wing looking across the box, so the goal is side-on at one edge of the screen.
// The ball follows the line your finger draws: lift where it should come down, curve round the near defender.
// World units are metres: X = distance from the goal line, Z = distance from the wing.
{
const HY=112, CAM=5.6, F=885, Z0=11.8, CX=5;         // horizon, camera height, zoom, camera pull-back, how far from the goal line the ball is
const scale=Z=>F/(Z+Z0), yOf=Z=>HY+CAM*scale(Z), BY=yOf(0), ZD=6.2, ZG=19.5;
const zOf=y=>F*CAM/Math.max(40,y-HY)-Z0;

Drills.cross={ late:true, reps:3, info:{ name:()=>T('Cross','Centro'), short:()=>T('Whip it onto the striker','Ponésela en la cabeza'),
  steps:()=>[T('You are on the wing. Your team-mate runs in towards the goal.','Estás en la banda. Tu compañero entra corriendo hacia el arco.'),
    T('Draw a curve from the ball, around the defender, and lift your finger where your team-mate will be.','Dibujá una curva desde la pelota, por al lado del defensor, y soltá donde va a estar tu compañero.'),
    T('Quick swipe: whipped cross. Slow swipe: it floats and the keeper catches it. Your strong foot bends more to its natural side.','Rápido: centro tenso. Lento: flota y la agarra el arquero. Tu pie hábil curva más hacia su lado natural.')],
  icon:'<path d="M33 34C38 20 30 9 14 11m6-6-7 6 7 6"/><path d="M4 5v15" /><circle cx="33" cy="35" r="3.5" fill="#fff"/><circle cx="19" cy="27" r="4"/>' },

ready(rt){ return rt.i===3?T('Other wing now. Your strong foot curls it in towards the goal.','Ahora la otra banda. Tu pie hábil la cierra hacia el arco.')
  :this.turn?T('The striker will change direction. Wait for the turn, then cross.','Va a cambiar el pique. Esperá el cambio y tirá el centro.')
  :rt.i?T('Curve it round the defender, ahead of your runner.','Curvala por al lado del defensor, delante de tu compañero.')
  :T('Draw a curve from the ball to where your runner is going.','Dibujá una curva de la pelota a donde va tu compañero.') },
cue(rt){ return this.shot?'':this.path?T('Curve round the defender, lift at the yellow spot','Curvá y soltá en el punto amarillo'):T('Finger on the ball','Dedo en la pelota') },
bot(rt){ if(this.shot)return; const DUR=.2;
  if(!rt.ghost.d){ if(rt.t>(this.turn||0)+.45){ const g=this.guide(rt.t+DUR+.01); this.o={...g,t:rt.t}; rt.press(this.bx,BY) } return }
  const o=this.o,k=Math.min(1,(rt.t-o.t)/DUR),x=this.bx+(o.x-this.bx)*k+Math.sin(k*Math.PI)*o.bow,y=BY+(o.y-BY)*k; if(k<1)rt.drag(x,y); else rt.release(o.x,o.y) },

start(rt,i){ const r=rt.rand,L=rt.level, natural=rt.foot==='R'?1:-1;
  this.strong=natural; this.side=i>=3?-natural:natural;                                                        // +1: right wing, goal on the right edge
  const v=1.95+i*.14+L*.45, z=r(15,24); this.turn=i===4||(i===2&&L>.5)?r(.55,.75):0;
  this.run={X:r(10.2,10.8),Z:z,v,vz:this.turn?0:(z>19.5?-1:1)*r(.1,.5)*(i?1:0)};
  if(this.turn)this.run.vz2=(z>19.5?-1:1)*r(2.6,3.4);                                    // cuts to the other post
  this.lim=3.1-i*.1-L*.25+(this.turn?.35:0); this.path=this.shot=this.miss=null; this.now=0; this.header=0; this.hold=0;
  this.bx=180; this.b={x:this.bx,y:BY,h:0,s:scale(0)}; this.dx=this.lineX(.9); this.kz=ZG; this.kx=.9 },

// --- world to screen ---
sx(X,Z){ return 180-this.side*(X-CX)*scale(Z) },
runner(t){ const o=this.run,a=this.turn?Math.max(0,t-this.turn):0; return {X:o.X-o.v*t,Z:o.Z+o.vz*t+(o.vz2||0)*Math.min(a,1.6)} },
at(t){ const p=this.runner(t); return {x:this.sx(p.X,p.Z),y:yOf(p.Z)} },
// where a defender must stand to block the straight ball to the runner
lineX(t){ const p=this.at(t+.8),f=(BY-yOf(ZD))/(BY-p.y); return this.bx+(p.x-this.bx)*f },
flight:dur=>U.clamp(.62+dur*1.1,.76,1.4),
// a good cross released at t0: where to lift, and how far to bow the finger (screen pixels, + is right), always to the side where the strong foot bends fully
guide(t0,dur=.2){ const p=this.at(t0+this.flight(dur)); return {x:p.x,y:p.y,bow:this.strong*56} },

down(rt,p){ if(this.shot)return; if(Math.hypot(p.x-this.bx,p.y-BY)<70)this.path=[p]; else this.miss=rt.t },
move(rt,p){ if(this.path&&!this.shot)this.path.push(p) },
up(rt,p){ const a=this.path; this.path=null; if(!a||this.shot)return; a.push(p); const s=a[0]; if(s.y-p.y<50){ this.miss=rt.t; return }
  // bow: how far the finger strayed sideways from the straight line
  let bow=0; for(const q of a){ const f=rt.clamp((s.y-q.y)/(s.y-p.y),0,1),o=q.x-(s.x+(p.x-s.x)*f); if(Math.abs(o)>Math.abs(bow))bow=o }
  const k=a.findIndex(q=>Math.hypot(q.x-s.x,q.y-s.y)>8), t0=a[Math.max(0,k-1)].t, dur=Math.max(.05,p.t-t0);
  bow=rt.clamp(bow*rt.bend(bow>0?-1:1),-95,95);
  const y=rt.clamp(p.y,yOf(34),yOf(8)); this.shot={t:rt.t,x:p.x,y,Z:zOf(y),bow,T:this.flight(dur)}; rt.Sound.kick(); rt.Sound.buzz(16) },

ballAt(u){ const s=this.shot,Z=s.Z*u,y=yOf(Z),f=(BY-y)/(BY-s.y),peak=1.3+(s.T-.76)*4.5; return {x:this.bx+(s.x-this.bx)*f+Math.sin(f*Math.PI)*s.bow,y,h:2*u+4*peak*u*(1-u),s:scale(Z),Z} },
update(rt,dt){ this.now=rt.t; const s=this.shot, want=s?this.dx:this.lineX(rt.t+.2); this.dx+=rt.clamp(want-this.dx,-55*dt,55*dt);
  if(!s){ if(rt.t>this.lim)rt.end(0,T('Too slow, closed down','Tarde, te taparon'),this.dx,BY-90); return }
  const u=Math.min(1,(rt.t-s.t)/s.T), b=this.ballAt(u); this.b=b;
  const landX=CX-this.side*(s.x-180)/scale(s.Z);                                          // where it comes down, in metres from the goal line
  if(u>.3){ this.kz+=rt.clamp(s.Z-this.kz,-2.2*dt,2.2*dt); this.kx+=rt.clamp(Math.min(landX,1.8)-this.kx,-2*dt,2*dt) }
  if(!s.past&&b.Z>=ZD){ s.past=true; if(Math.abs(b.x-this.dx)<29&&b.h<2.9)return rt.end(8,T('Hit the first defender','Rebotó en el defensor'),b.x,b.y-60) }
  if(u<1)return;
  const p=this.at(rt.t), ex=(s.x-p.x)*this.side, ey=s.y-p.y, d=Math.hypot(ex,ey*1.25), head=b.y-2*b.s;   // ex > 0: nearer the goal than he is
  const reach=1.7+Math.max(0,s.T-.95)*5+rt.level*.3; if(d>14&&Math.hypot(landX-this.kx,(s.Z-this.kz)*.8)<reach||landX<.6)
    { this.hold=1; return rt.end(15,landX<.6?T('Over the line','Se fue por la línea'):s.T>1.05?T('Floated, easy catch','Flotó, la agarró'):T('Too close to the keeper','Muy cerca del arquero'),b.x,head) }
  const pts=100-Math.max(0,d-8)*(2.05+rt.level*.5)*(ex<0?1.15:1)-Math.max(0,s.T-.95)*110; if(pts>=50)this.header=1;
  const far=Math.abs(ey)*1.25>Math.abs(ex);
  rt.end(Math.max(10,pts), pts>=85?T('Right on the head','En la cabeza'):pts>=50?T('Just reached','Llega a cabecear'):s.T>1.15&&d<30?T('Floated too much','Muy bombeado'):far?(ey<0?T('Too deep, over the top','Muy larga'):T('Too short','Muy corta')):ex<0?T('Behind the run','Le quedó atrás'):T('Too far ahead','Muy adelantado'),b.x,head) },
after(rt,dt){ this.now+=dt; if(this.header>0){ // he heads it at goal
    this.header+=dt*2.6; const k=Math.min(1,this.header-1),q=this.goal(.9,ZG+(this.kz>ZG?-2:2)),s=this.shot; this.b={x:s.x+(q.x-s.x)*k,y:s.y+(q.y-s.y)*k,h:2-1.2*k,s:scale(s.Z)} }
  else if(!this.hold)this.b={...this.b,h:Math.max(0,this.b.h-7*dt)} },
goal(X,Z){ return {x:this.sx(-X,Z),y:yOf(Z)} },

draw(rt,c){ const V=rt.V,D=rt.Draw,t=this.now,far=yOf(52),W=V.x1-V.x0;
  const g=c.createLinearGradient(0,V.y0,0,far);g.addColorStop(0,'#2d5f8f');g.addColorStop(1,'#7cc3ee');c.fillStyle=g;c.fillRect(V.x0,V.y0,W,far-V.y0);
  c.fillStyle='#1d4468';c.fillRect(V.x0,48,W,far-48); for(let y=57,k=0;y<far-22;y+=13,k++)for(let x=V.x0+(k%2)*7;x<V.x1;x+=14){ const n=Math.abs((x*7+y*13|0)%5); c.fillStyle=[rt.kit.c1,rt.kit.c2,'#dfeefa','#3a6a93','#f6b40e'][n];c.globalAlpha=.55;c.beginPath();c.arc(x,y+(this.header?Math.sin(performance.now()/70+x)*3.5:0),4.2,0,7);c.fill() } c.globalAlpha=1;
  c.fillStyle='#e9f3fa';c.fillRect(V.x0,far-17,W,17);
  // grass mown in bands that run away from us, so depth is easy to read
  c.fillStyle='#48a657';c.fillRect(V.x0,far,W,V.y1-far);c.fillStyle='#3f9a4d'; for(let z=-6;z<52;z+=8){ const a=yOf(Math.max(z,-5.5)),b=yOf(z+4); c.fillRect(V.x0,b,W,a-b) }
  const line=(...p)=>{ c.beginPath();p.forEach(([X,Z],i)=>i?c.lineTo(this.sx(X,Z),yOf(Z)):c.moveTo(this.sx(X,Z),yOf(Z)));c.stroke() };
  c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=3.5;c.lineJoin='round'; line([0,-5],[0,52]); line([0,3.5],[16.5,3.5],[16.5,35.5],[0,35.5]); line([0,10.4],[5.5,10.4],[5.5,28.6],[0,28.6]);
  this.net(c);
  // farthest first
  const p=this.runner(t), live=!this.shot&&rt.state!=='after', list=[
    {Z:this.kz,f:()=>this.keeper(rt,c)},
    {Z:p.Z,f:()=>this.striker(rt,c,p,live)},
    {Z:ZD,f:()=>{ const s=scale(ZD),up=this.shot&&t-this.shot.t<.7?Math.sin(Math.min(1,(t-this.shot.t)/.6)*Math.PI)*16:0; this.man(c,this.dx,yOf(ZD),s*.0215,rt.rival,up,true) }}];
  if(rt.i>=2)list.push({Z:p.Z+.9,f:()=>{ const X=p.X+1.5; D.stand(c,this.sx(X,p.Z+.9),yOf(p.Z+.9),scale(p.Z+.9)*.0215,rt.rival.c1,rt.rival.c2) }}); // his marker, half a step behind
  const bz=this.shot?this.shot.Z*Math.min(1,(t-this.shot.t)/this.shot.T)-.2:-1; list.push({Z:rt.state==='after'?-.5:bz,f:()=>this.ball(rt,c)});
  list.sort((a,b)=>b.Z-a.Z).forEach(o=>o.f());
  // helper: the curve to draw. Always in the lessons, only the spot on the first scored attempt
  if(live&&(rt.mode!=='real'||(!rt.i&&rt.level<.6))&&t>=(this.turn||0)){ const q=this.guide(t+.25);
    c.strokeStyle='#ffd75e';c.lineCap='round'; if(rt.mode!=='real'){ c.lineWidth=5;c.setLineDash([3,11]);c.beginPath();for(let k=.06;k<=.93;k+=.03)c.lineTo(this.bx+(q.x-this.bx)*k+Math.sin(k*Math.PI)*q.bow,BY+(q.y-BY)*k);c.stroke();c.setLineDash([]) }
    c.fillStyle='rgba(246,180,14,.45)';c.lineWidth=4;c.beginPath();c.ellipse(q.x,q.y,20,12,0,0,7);c.fill();c.stroke() }
  if(this.path){ c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=7;c.lineCap=c.lineJoin='round';c.beginPath();this.path.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.stroke() }
  if(live){ if(!this.path){ c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=3;c.beginPath();c.arc(this.bx,BY-4,24+Math.sin(t*6)*2,0,7);c.stroke() }
    const k=Math.max(0,1-t/this.lim);c.fillStyle='rgba(14,42,61,.55)';c.beginPath();c.roundRect(90,568,180,12,6);c.fill();c.fillStyle=k<.3?'#ff8f78':'#fff';c.beginPath();c.roundRect(90,568,180*k,12,6);c.fill();
    if(this.miss!=null&&t-this.miss<.5)D.text(c,T('Swipe up from the ball','Deslizá desde la pelota'),180,455,22) }
  else if(this.shot&&rt.state==='live'){ const s=this.shot; c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.ellipse(s.x,s.y,16,8,0,0,7);c.stroke() } },   // where it will drop

ball(rt,c){ const b=this.b,r=Math.max(6.5,b.s*.16); c.fillStyle='rgba(8,40,20,.4)';c.beginPath();c.ellipse(b.x,b.y+1,r,r*.45,0,0,7);c.fill(); const y=b.y-b.h*b.s-(b.h?0:r*.6); rt.Draw.ball(c,b.x,y,r,this.now*(this.shot?-this.side*17:0)); },
striker(rt,c,p,live){ const x=this.sx(p.X,p.Z),y=yOf(p.Z),s=scale(p.Z),d=this.side, jump=this.shot?Math.max(0,1-Math.abs(this.now-this.shot.t-this.shot.T)/.25)*9:0;
  c.strokeStyle='#ffd75e';c.lineWidth=4;c.beginPath();c.ellipse(x,y,22,9,0,0,7);c.stroke();
  if(live){ const cut=this.turn&&this.now<this.turn, q=this.at(this.now+.45), a=Math.atan2(q.y-y,q.x-x); if(!cut||rt.state==='ready'){ c.save();c.translate(x+Math.cos(a)*34,y+Math.sin(a)*34);c.rotate(a);c.strokeStyle='#ffd75e';c.lineWidth=4;c.lineCap=c.lineJoin='round';for(const k of [0,9]){c.beginPath();c.moveTo(k-4,-6);c.lineTo(k+2,0);c.lineTo(k-4,6);c.stroke()}c.restore() } }
  this.man(c,x,y,s*.0215,rt.kit,jump,false,rt.state==='ready'?0:this.now*13,d) },
// standing figure with arms; step swings the legs, lean tips him into the run
man(c,x,y,k,kit,lift=0,wide=false,step=0,lean=0){ c.save();c.translate(x,y);c.scale(k,k);c.fillStyle='rgba(8,40,20,.35)';c.beginPath();c.ellipse(4,2,22,6,0,0,7);c.fill();c.translate(0,-lift/k);c.rotate(step?lean*.1:0);
  const s=step?Math.sin(step)*11:0;c.strokeStyle='#17212b';c.lineWidth=8;c.lineCap='round';c.beginPath();c.moveTo(-6,-30);c.lineTo(-6+s,-4);c.moveTo(6,-30);c.lineTo(6-s,-4);c.stroke();
  c.strokeStyle='#b9764c';c.lineWidth=7;c.beginPath();if(wide){c.moveTo(-15,-66);c.lineTo(-31,-50);c.moveTo(15,-66);c.lineTo(31,-50)}else{c.moveTo(-15,-66);c.lineTo(-23,-46+s*.7);c.moveTo(15,-66);c.lineTo(23,-46-s*.7)}c.stroke();
  c.fillStyle=kit.c1;c.beginPath();c.roundRect(-17,-74,34,46,8);c.fill();c.fillStyle=kit.c2;c.fillRect(-4,-74,8,46);c.strokeStyle='#17212b';c.lineWidth=1.5;c.beginPath();c.roundRect(-17,-74,34,46,8);c.stroke();
  c.fillStyle='#b9764c';c.beginPath();c.arc(0,-84,11,0,7);c.fill();c.fillStyle='#2a1a12';c.beginPath();c.arc(0,-87,11,Math.PI,0);c.fill();c.restore() },
keeper(rt,c){ const x=this.sx(this.kx,this.kz),y=yOf(this.kz),k=scale(this.kz)*.0215,up=this.hold?1:0; c.save();c.translate(x,y);c.scale(k,k);c.fillStyle='rgba(8,40,20,.35)';c.beginPath();c.ellipse(4,2,22,6,0,0,7);c.fill();c.fillStyle='#17212b';c.fillRect(-10,-30,8,30);c.fillRect(2,-30,8,30);
  c.strokeStyle='#f6b40e';c.lineWidth=9;c.lineCap='round';c.beginPath();c.moveTo(-13,-64);c.lineTo(-27,up?-98:-54);c.moveTo(13,-64);c.lineTo(27,up?-98:-54);c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(-28,up?-101:-52,6,0,7);c.arc(28,up?-101:-52,6,0,7);c.fill();
  c.fillStyle='#f6b40e';c.beginPath();c.roundRect(-16,-74,32,46,8);c.fill();c.strokeStyle='#17212b';c.lineWidth=1.5;c.stroke();c.fillStyle='#b9764c';c.beginPath();c.arc(0,-84,11,0,7);c.fill();c.fillStyle='#2a1a12';c.beginPath();c.arc(0,-87,11,Math.PI,0);c.fill();c.restore() },
// the goal from the side: near post, far post, bar and a net going away from the pitch
net(c){ const P=(X,Z,h=0)=>[this.sx(-X,Z),yOf(Z)-h*scale(Z)], zn=ZG-3.66,zf=ZG+3.66,H=2.6, a=P(0,zn),b=P(0,zn,H),d=P(0,zf,H),e=P(0,zf), a2=P(2,zn),b2=P(1.2,zn,H),d2=P(1.2,zf,H),e2=P(2,zf);
  const poly=(...p)=>{ c.beginPath();p.forEach((q,i)=>i?c.lineTo(...q):c.moveTo(...q));c.closePath() };
  c.fillStyle='rgba(255,255,255,.16)';poly(a2,b2,d2,e2);c.fill();poly(a,b,b2,a2);c.fill();poly(b,d,d2,b2);c.fill();
  c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=1;c.beginPath();for(let k=0;k<=1.001;k+=.1){ const m=(p,q)=>[p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k]; for(const [p,q] of [[m(a2,e2),m(b2,d2)],[m(a2,b2),m(e2,d2)],[m(a,a2),m(b,b2)],[m(a,b),m(a2,b2)],[m(b,d),m(b2,d2)]]){ c.moveTo(...p);c.lineTo(...q) } } c.stroke();
  c.strokeStyle='#fff';c.lineWidth=6;c.lineJoin='round';c.beginPath();c.moveTo(...e);c.lineTo(...d);c.lineTo(...b);c.lineTo(...a);c.stroke() }
};
}
