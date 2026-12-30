// Dribble: every flick is one touch of the ball. Short flick, short touch; long flick, the ball runs away from you.
// A defender winds up (the red ring closes), then lunges at where the ball is. Move it late and he flies past;
// move it early and he reads it. One more defender chases from behind, so standing still is not an answer.
{
let EDGE=[34,326]; const FR=2.6, WALK=40, GAP=182;       // ball friction, pace with the ball at your feet, metres of nothing between defenders (pixels), side lines
const SHOW=.36;                                     // the ring is yellow for this long before he lunges: time to see it, and to move the thumb
const SEE=112, HIT=18, LUNGE=.22;                   // where a defender starts to wind up, how near he must get to the ball, seconds the lunge lasts

Drills.dribble={ late:true, reps:3, info:{ name:()=>T('Dribble','Gambeta'), short:()=>T('Wait, then skip past','Aguantá y pasalo'),
  steps:()=>[T('Each flick is one touch, anywhere on the screen. Short flick, short touch.','Cada deslizada es un toque, en cualquier parte. Corta, toque corto.'),
    T('Near a defender, hold on. A ring closes before each lunge.','Cerca de un defensor, aguantá. Un anillo se cierra antes de que se tire.'),
    T('Flick to the side when it turns yellow. Too early and the defender reads you.','Deslizá al costado cuando se pone amarillo. Si te apurás, te lee.')],
  icon:'<path d="M9 36c0-9 20-8 20-17S15 13 15 5"/><circle cx="15" cy="5" r="3" fill="#fff"/><path d="m8 18 6 6m0-6-6 6M27 28l6 6m0-6-6 6"/>' },

ready(rt){ return this.wing&&rt.first?T('Tight against the touchline. Dodge with a short flick.','Contra la raya, poco lugar. Esquivá con toque corto.'):this.last1&&rt.first?T('Only the last defender. Beat them and you are through.','Solo queda el último. Pasalo y te vas solo.'):this.bluff?T('The last one bluffs: the ring stops once. Do not bite.','El último amaga: su anillo frena una vez. No te apures.')
  :!rt.first?T('Quicker feet now. Short touches near them, dodge late.','Ahora son más rápidos. Toques cortos y esquivá tarde.')
  :T('Flick up to push the ball. Dodge sideways when a ring turns yellow.','Deslizá hacia arriba para avanzar. Al costado cuando un anillo se pone amarillo.') },
cue(rt){ const d=this.next(); if(!d)return T('All clear, flick up to the line!','¡Libre! Deslizá hasta la línea');
  if(d.st==='tell')return d.lock-rt.t<SHOW&&!d.fake?T('Now! Flick sideways','¡Ahora! Al costado'):T('Hold it… wait for the ring','Aguantá… esperá el anillo');
  return d.st==='lunge'?'':T('Flick up, a short touch','Deslizá hacia arriba, cortito') },
bot(rt){ const o=this.g, GEST=.06; if(rt.ghost.d){ const k=Math.min(1,(rt.t-o.t)/GEST); if(k<1)rt.drag(180+o.x*k,470+o.y*k); else rt.release(180+o.x,470+o.y); return }
  if(!this.atFeet||rt.t-this.last<.16)return; const d=this.next(), go=(x,y)=>{ this.g={x,y,t:rt.t}; rt.press(180,470) };
  if(d?.st==='tell'){ if(!d.fake&&d.lock-rt.t<.085+GEST){ const off=this.b.x-d.x, s=Math.abs(off)>9&&this.b.x>EDGE[0]+36&&this.b.x<EDGE[1]-36&&(!this.wing||this.b.x+Math.sign(off)*95>EDGE[0]&&this.b.x+Math.sign(off)*95<EDGE[1])?Math.sign(off):this.b.x>this.mid?-1:1; go(s*62,-26) } return }
  if(d?.st==='lunge')return;
  const room=d?this.b.y-d.y-SEE-6:300, len=U.clamp(room/1.5,0,72); if(len<14&&d&&room<10){ return } go(U.clamp((this.mid-this.b.x)*.3,-20,20),-Math.max(22,len)) },

start(rt,i){ const r=rt.rand,L=rt.level,wing=rt.sit===1,last=rt.sit===2,n=last?(i?2:1):i?3:2; EDGE=wing?[34,268]:[34,326]; const mid=(EDGE[0]+EDGE[1])/2; this.mid=mid; this.wing=wing; this.last1=last; this.me={x:mid,y:0,vx:0,vy:0}; this.b={x:mid,y:-16,vx:0,vy:0}; this.atFeet=true; this.touch=null; this.queue=null; this.last=-9; this.cam=0; this.roll=0; this.step=0;
  this.tell=.58-i*.035-L*.08; this.bluff=last?i>=1:i===3; let s=Math.random()<.5?-1:1;
  this.defs=[...Array(n)].map((_,k)=>{ s=-s; return {x:mid+s*r(8,wing?38:60),y:-(k+1)*GAP-22+r(-8,8),st:'wait',k,q:0,step:0,a:Math.PI/2} });
  if(this.bluff)this.defs[n-1].fakes=1;
  this.end=-(n*GAP+112); this.tail={x:mid+r(-40,40),y:last?160:190,v:(this.bluff?69:80)+i*3+L*8}; this.won=this.now=0; this.puff=null },
next(){ return this.defs.find(d=>d.st!=='down') },

down(rt,p){ this.touch={p,q:p,at:null} },
move(rt,p){ const s=this.touch; if(!s||s.used)return; s.q=p; if(!s.at&&Math.hypot(p.x-s.p.x,p.y-s.p.y)>10)s.at=this.now },
up(rt,p){ const s=this.touch; if(s&&!s.used){ s.q=p; this.flick(rt,s) } this.touch=null },
flick(rt,s){ s.used=true; const dx=s.q.x-s.p.x,dy=s.q.y-s.p.y,l=Math.hypot(dx,dy); if(l<10)return; this.queue={x:dx/l,y:dy/l,d:rt.clamp(l*1.5,36,205),t:this.now} },

update(rt,dt){ const m=this.me,b=this.b,t=this.now=rt.t;
  if(this.touch&&!this.touch.used&&this.touch.at!=null&&t-this.touch.at>.11)this.flick(rt,this.touch);       // a long drag still counts as a flick
  const near=Math.hypot(m.x-b.x,m.y-b.y);
  // a flick made a moment before he reaches the ball is kept until he does
  if(this.queue){ if(near<34){ const q=this.queue; b.vx=q.x*q.d*FR; b.vy=q.y*q.d*FR; this.atFeet=false; this.last=t; this.queue=null; rt.Sound.tone(210,.07,'triangle',.25,90) } else if(t-this.queue.t>.28)this.queue=null }
  if(this.atFeet){ m.vx*=1-Math.min(1,dt*10); m.vy=-WALK; m.x+=m.vx*dt; m.y+=m.vy*dt; const e=Math.min(1,dt*14); b.vx=0;b.vy=-WALK; b.x+=(m.x-b.x)*e; b.y+=(m.y-17-b.y)*e }
  else { const f=Math.exp(-FR*dt); b.x+=b.vx*dt; b.y+=b.vy*dt; b.vx*=f; b.vy*=f; const tx=b.x-m.x,ty=b.y+12-m.y,l=Math.hypot(tx,ty)||1,v=Math.min(205,l*11); const a=Math.min(1,dt*13); m.vx+=(tx/l*v-m.vx)*a; m.vy+=(ty/l*v-m.vy)*a; m.x+=m.vx*dt; m.y+=m.vy*dt;
    if(l<13&&t-this.last>.12&&Math.hypot(b.vx,b.vy)<170)this.atFeet=true }
  this.step+=Math.hypot(m.vx,m.vy)*dt*.09; this.roll+=Math.hypot(b.vx,b.vy)*dt*.08; this.cam+=(Math.min(0,m.y)-this.cam)*Math.min(1,dt*7);
  const lost=(d,s)=>rt.end(this.sum()*.75+4,s,b.x,this.sy(b.y)-30);
  if(b.x<EDGE[0]-6||b.x>EDGE[1]+6)return lost(0,T('Too long, out of play','Se fue afuera, muy larga'));
  for(const d of this.defs){ const dx=b.x-d.x,dy=b.y-d.y,l=Math.hypot(dx,dy);
    if(d.st==='down'){ continue }
    d.a=Math.atan2(dy,dx);
    if(d.st==='wait'){ if(d===this.next()){ const v=(44+rt.level*18)*dt; d.x+=rt.clamp(dx,-v,v); d.step+=dt*6; if(l<SEE&&dy>0){ d.st='tell'; d.lock=t+this.tell; d.t0=t; if(d.fakes){d.fake=true;d.lock=t+this.tell*.5} } } }
    else if(d.st==='tell'){ const loose=near>46&&!this.atFeet, v=(loose?120:24)*dt; if(l>24){d.x+=dx/l*v;d.y+=dy/l*v} d.step+=dt*(loose?14:7);
      if(t>=d.lock){ if(d.fake){ d.fake=false; d.fakes=0; d.t0=t+.14; d.lock=t+.14+this.tell } else { // commit: he only reads a touch he had time to see
          const seen=rt.clamp((t-this.last-.13)/.16,0,1)*(this.atFeet?0:1), g=LUNGE*1.6*seen; let ax=b.x+b.vx*g-d.x,ay=b.y+b.vy*g-d.y; const q=Math.hypot(ax,ay)||1,go=Math.min(q+6,124); d.st='lunge'; d.vx=ax/q*go/LUNGE; d.vy=ay/q*go/LUNGE; d.la=Math.atan2(ay,ax); d.end=t+LUNGE; d.at=t; d.from=Math.sign(d.x-b.x); rt.Sound.noise(.15,.25,500) } }
      else if(dy<-14){ d.st='down'; d.out=1; d.q=.15; this.beat(rt,d,false) } }
    else if(d.st==='lunge'){ d.x+=d.vx*dt; d.y+=d.vy*dt; d.a=d.la; if(t>=d.end){ const late=d.at-this.last; d.st='down'; d.q=rt.clamp(1.25-Math.abs(late-.07)/.19,0,1); this.beat(rt,d,d.q>.7) } }
    if(d.st!=='down'&&Math.hypot(b.x-d.x,b.y-d.y)<HIT)return lost(d, d.st==='lunge'?(this.last>d.at||d.at-this.last>.6?T('Too late, ball lost','Muy tarde, te la sacó'):d.at-this.last>.2?T('Too early, you were read','Muy temprano, te leyó'):Math.sign(b.vx)===d.from?T('Wrong side, tackled','Para el otro lado'):T('Too small a touch','Toque muy corto')):near>46?T('Touch too long','Muy larga, la robó'):T('Ran into the defender','Lo chocaste')) }
  const c=this.tail,cx=m.x-c.x,cy=m.y-c.y,cl=Math.hypot(cx,cy); c.x+=cx/cl*c.v*dt; c.y+=cy/cl*c.v*dt; if(cl<26)return lost(c,T('Too slow, caught','Lento, te alcanzaron'));
  if(b.y<this.end){ this.won=1; const s=this.sum(); rt.end(s,s>=85?T('They never saw it','Ni la vieron'):s>=70?T('Past them all','Los pasaste a todos'):T('Through, but not clean','Pasaste, con lo justo'),b.x,this.sy(b.y)+40) } },
beat(rt,d,clean){ this.puff={x:d.x,y:d.y,t:rt.t,s:clean?T('Skinned!','¡Lo pasaste!'):T('Gone past','Lo pasaste')}; if(clean){ rt.Sound.tone(620,.09,'triangle',.14,820); rt.burst(d.x,this.sy(d.y),8) } },
// each defender beaten is worth the same; a late, clean dodge gives all of it
sum(){ return this.defs.reduce((a,d)=>a+(d.st==='down'?52+48*d.q:0),0)/this.defs.length },
after(rt,dt){ const m=this.me,b=this.b; if(this.won){ b.y+=b.vy*dt*.6; m.x+=(b.x-m.x)*dt*5; m.y+=(b.y+20-m.y)*dt*5; this.step+=dt*14 } },

sy(y){ return 412+y-this.cam },
draw(rt,c){ const V=rt.V,D=rt.Draw,t=rt.t,o=this.sy(0),L=rt.state==='live';
  // grass scrolls with the camera
  c.fillStyle='#3f9a4d';c.fillRect(V.x0,V.y0,V.x1-V.x0,V.y1-V.y0);c.fillStyle='#48a657'; for(let y=V.y0-120+(((o-V.y0)%120)+120)%120;y<V.y1;y+=120)c.fillRect(V.x0,y,V.x1-V.x0,60);
  c.fillStyle='rgba(14,42,61,.28)';c.fillRect(V.x0,V.y0,EDGE[0]-22-V.x0,V.y1-V.y0);c.fillRect(EDGE[1]+22,V.y0,V.x1-EDGE[1]-22,V.y1-V.y0);
  c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=4;c.beginPath();for(const x of [EDGE[0]-22,EDGE[1]+22]){c.moveTo(x,V.y0);c.lineTo(x,V.y1)}c.stroke();
  if(this.wing){ const x=EDGE[1]+32; D.crowd(c,x+14,V.y0,V.x1,V.y1,rt.kit,rt.hype,.1); c.fillStyle='#0e2a3d';c.fillRect(x,V.y0,14,V.y1-V.y0) }   // the touchline, with the stand on top of it
  const e=this.sy(this.end); if(e>V.y0-20){ for(let i=0;i<26;i++)for(let j=0;j<2;j++){c.fillStyle=(i+j)%2?'#fff':'#17212b';const w=(EDGE[1]-EDGE[0]+40)/26;c.fillRect(EDGE[0]-20+i*w,e-10+j*9,w,9)} }
  for(const d of this.defs){ const y=this.sy(d.y); if(y<V.y0-60||y>V.y1+60)continue; const down=d.st==='down'&&!d.out;
    if(d.st==='tell'){ const T0=d.lock-d.t0,k=Math.max(0,Math.min(1,(d.lock-t)/T0)), show=t>=d.t0; c.fillStyle='rgba(228,87,61,.22)';c.beginPath();c.arc(d.x,y,27,0,7);c.fill();c.strokeStyle='#fff';c.lineWidth=2.5;c.beginPath();c.arc(d.x,y,27,0,7);c.stroke(); if(show){c.strokeStyle=d.lock-t<SHOW&&!d.fake?'#ffd75e':'#ff6a4d';c.lineWidth=6;c.beginPath();c.arc(d.x,y,27+(d.fake?.5+k*.5:k)*42,0,7);c.stroke()} }
    if(down)c.globalAlpha=.75; D.man(c,d.x,y,d.st==='down'?(d.la??d.a):d.a,rt.rival.c1,rt.rival.c2,down?1.5:d.step); c.globalAlpha=1;
    if(d.st==='lunge'||down&&t-d.end<.25){ c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=3;c.lineCap='round';for(const k of [-9,0,9]){const a=d.la,x=d.x-Math.cos(a)*24-Math.sin(a)*k,z=y-Math.sin(a)*24+Math.cos(a)*k;c.beginPath();c.moveTo(x,z);c.lineTo(x-Math.cos(a)*20,z-Math.sin(a)*20);c.stroke()} } }
  const q=this.tail,m=this.me,b=this.b; D.man(c,q.x,this.sy(q.y),Math.atan2(m.y-q.y,m.x-q.x),rt.rival.c1,rt.rival.c2,L?t*13:0);
  const my=this.sy(m.y); c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.arc(m.x,my,24,0,7);c.stroke(); D.man(c,m.x,my,Math.hypot(b.x-m.x,b.y-m.y)>22?Math.atan2(b.y-m.y,b.x-m.x):-Math.PI/2,rt.kit.c1,rt.kit.c2,this.step);
  D.ball(c,b.x,this.sy(b.y),9,this.roll);
  const s=this.touch; if(s&&!s.used&&L){ const dx=s.q.x-s.p.x,dy=s.q.y-s.p.y,l=Math.hypot(dx,dy); if(l>10){ const k=rt.clamp(l*1.5,36,205)/l; c.strokeStyle='#fff';c.lineWidth=5;c.lineCap='round';c.setLineDash([2,10]);c.beginPath();c.moveTo(b.x,this.sy(b.y));c.lineTo(b.x+dx*k,this.sy(b.y)+dy*k);c.stroke();c.setLineDash([]) } }
  const p=this.puff; if(p&&L&&t-p.t<.6)D.text(c,p.s,rt.clamp(p.x,90,270),this.sy(p.y)-34-(t-p.t)*30,22,'#ffd75e') }
};
}
