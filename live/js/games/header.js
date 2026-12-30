// Header: one gesture, two skills. Press = jump (you hang at the top for a moment), flick = where the ball goes.
// The jump takes UP seconds to reach the top, so you press before the ball arrives, not when it does.
{
const GL=34,GR=326,BAR=126,GND=250, FEET=536, TOP=112;       // goal on screen, where the players stand, head height above the feet
const UP=.28, HANG=.30, LEAP=58, GAIN=2;                  // seconds to the top, half the length of the jump, its height, how much a flick is stretched
const hop=(t,t0)=>Math.max(0,1-((t-t0-UP)/HANG)**2);          // 0 on the ground, 1 at the top

Drills.header={ reps:3, info:{ name:()=>T('Header','Cabezazo'), short:()=>T('Win it in the air','Ganala de arriba'),
  steps:()=>[T('A cross comes in. The dashed circle shows where your head can meet it.','Viene un centro. El círculo punteado marca dónde podés cabecear.'),
    T('Press to jump as the ball passes the yellow mark, just before it reaches you.','Tocá para saltar cuando la pelota pasa la marca amarilla, justo antes de que llegue.'),
    T('Without lifting, flick to aim: away from the keeper, or to your free team-mate.','Sin levantar el dedo, deslizá para apuntar: lejos del arquero, o al compañero libre.')],
  icon:'<circle cx="20" cy="23" r="7"/><path d="M8 38c2-7 22-7 24 0M20 13V9"/><circle cx="29" cy="8" r="4" fill="#fff"/><path d="M5 6c6-3 11-2 15 1" stroke-dasharray="3 4"/>' },

ready(rt){ return this.mate?T('Keeper has the goal covered. Head it to your free team-mate.','El arquero tapa todo. Cabeceala al compañero libre.')
  :this.corner?T('Corner, packed box. Hang above them and pick your side.','Córner, área llena. Quedate arriba y elegí el lado.')
  :rt.i===1?T('A rival jumps early to fool you. Watch the ball, not the rival.','Un rival salta antes para engañarte. Mirá la pelota.')
  :rt.i===3?T('This one hangs in the air. Be patient.','Esta queda colgada en el aire. Paciencia.')
  :rt.i===4?T('Fast and dipping. Jump sooner than you think.','Rápida y cae de golpe. Saltá antes de lo que pensás.')
  :T('Press as the ball passes the yellow mark, then flick to the open side.','Tocá cuando la pelota pasa la marca amarilla y deslizá al lado libre.') },
cue(rt){ if(this.hit)return ''; if(this.jump!=null)return this.mate?T('Flick to your team-mate!','¡Deslizá a tu compañero!'):T('Flick to the open corner!','¡Deslizá al palo libre!'); return rt.t<this.tb-UP-.1?T('Wait for the yellow mark','Esperá la marca amarilla'):T('Press now!','¡Tocá ya!') },
bot(rt){ if(this.hit)return; const C=this.C; if(this.jump==null){ if(rt.t>=this.tb-UP){ const a=this.mate?{x:this.mate.x,y:this.mate.y}:{x:this.kx>180?GL+34:GR-34,y:BAR+44}; this.o={x:(a.x-C.x)/GAIN,y:(a.y-C.y)/GAIN,t:rt.t}; rt.press(180,470) } return }
  if(!rt.ghost.d)return; const k=(rt.t-this.o.t-.05)/.13; if(k<0)return; if(k<1)rt.drag(180+this.o.x*k,470+this.o.y*k); else rt.release(180+this.o.x,470+this.o.y) },

start(rt,i){ const r=rt.rand,L=rt.level; this.from=Math.random()<.5?-1:1; this.C={x:180+r(-16,16),y:FEET-TOP-LEAP+2};
  this.wait=r(.35,1); this.fl=[1.35,1.25,1.25,1.65,1.02][i]-L*.13; this.tb=this.wait+this.fl;
  this.high=[96,110,84,178,74][i]+r(-10,10); this.late=[0,0,0,-.42,.38][i];                      // late < 0 hangs, late > 0 dips at the end
  this.kx=180+(Math.random()<.5?-1:1)*r(26,42); this.k0=this.kx; this.dive=0;
  this.corner=rt.sit===1; if(this.corner){ this.fl+=.12; this.tb=this.wait+this.fl; this.high+=22; this.late*=.6 }
  this.mate=rt.sit===2||!rt.sit&&i===2?{x:this.from>0?r(52,80):r(280,308),y:216}:null; if(this.mate)this.kx=this.k0=180+Math.sign(this.mate.x-180)*-8;
  this.rx=this.C.x+this.from*56; this.rj=this.tb-UP-(i===1?r(.2,.26):r(.09,.15)); this.rh=.94;   // the rival never hangs quite as high at the right moment
  this.jump=null; this.p=this.q=null; this.up_=false; this.hit=null; this.now=0; this.early=null; this.net=false; this.b=this.pos(0) },
// the ball's flight; u=1 at the dashed circle
pos(u){ const C=this.C,x0=180+this.from*225,y0=C.y-10, w=u+this.late*Math.sin(Math.PI*2*u)/(Math.PI*2); return {x:x0+(C.x-x0)*w,y:y0+(C.y-y0)*w-Math.sin(Math.PI*Math.min(1.25,w))*this.high,r:9+Math.min(1,u)*5} },
mark(){ return this.pos((this.tb-UP-this.wait)/this.fl) },

down(rt,p){ if(this.jump!=null||this.hit)return; if(rt.t<this.wait){ this.early=rt.t; return } this.jump=rt.t; this.p=this.q=p; rt.Sound.tone(190,.12,'triangle',.18,330); rt.Sound.buzz(10) },
move(rt,p){ if(this.p&&!this.up_&&!this.hit)this.q=p },
up(rt,p){ if(this.p&&!this.up_&&!this.hit){ this.q=p; this.up_=true } },

update(rt,dt){ const t=this.now=rt.t,C=this.C;
  if(!this.hit){ this.b=this.pos(Math.max(0,(t-this.wait)/this.fl)); this.kx=this.k0+Math.sin(t*2.4)*5;
    const h=this.jump==null?0:hop(this.tb,this.jump), err=this.jump==null?9:this.jump+UP-this.tb;   // err > 0: still rising when it arrives
    if(this.jump==null||h<.3){ if(t>this.tb+.1)rt.end(this.jump==null?0:8,this.jump==null?T('You never jumped','No saltaste'):err<0?T('Jumped too early','Saltaste muy temprano'):T('Jumped too late','Saltaste muy tarde'),C.x,C.y); return }
    if(t<this.tb)return;
    if(rt.i&&h<hop(this.tb,this.rj)*this.rh-.12)return rt.end(16,err<0?T('Too early, rival won it','Muy temprano, te ganó'):T('Too late, rival won it','Muy tarde, te ganó'),C.x,C.y);
    this.b={x:C.x,y:C.y,r:14}; const fx=this.q.x-this.p.x,fy=this.q.y-this.p.y,l=Math.hypot(fx,fy);
    if(!this.up_&&t<this.tb+.13)return;                                                           // a finger still moving gets a last moment to finish the flick
    const q=rt.clamp(1-(Math.abs(err)-.022)/(.1-.022*rt.level),0,1), off=(1-q)*40*(err<0?-1:1);                   // met on the way down it goes high, on the way up it goes low
    this.hit={t,q,err,x0:C.x,y0:C.y,x:C.x+fx*GAIN,y:C.y+fy*GAIN+off,T:.42+.34*(1-q),weak:l<16}; if(this.hit.weak){this.hit.x=C.x;this.hit.y=GND-40}
    this.hit.y=Math.min(this.hit.y,GND+70); rt.Sound.kick(); rt.Sound.buzz(20); return }
  const s=this.hit,u=Math.min(1,(t-s.t)/s.T); this.b={x:s.x0+(s.x-s.x0)*u,y:s.y0+(s.y-s.y0)*u,r:14-6*u};
  if(t-s.t>.17){ const v=(212+60*rt.level)*dt,d=rt.clamp(s.x,GL+16,GR-16)-this.kx; if(!this.mate){ this.kx+=rt.clamp(d,-v,v); this.dive=rt.clamp(this.dive+Math.sign(d)*dt*(Math.abs(d)>6?6:0),-1,1) } }
  if(u<1)return; const x=s.x,y=s.y, slip=s.err<0?T('jumped early','saltaste antes'):T('jumped late','saltaste tarde');
  if(s.weak)return rt.end(20+12*s.q,T('No flick, no aim','Sin dirección'),x,y);
  if(this.mate){ const d=Math.hypot(x-this.mate.x,y-this.mate.y), acc=rt.clamp(1-(d-11)/74,0,1), pts=100*acc*(.45+.55*s.q); this.got=pts>=50;
    return rt.end(Math.max(12,pts),pts>=85?T('Laid on a plate','Servida'):pts>=50?T('It gets there','Le llega'):s.q<.4?T('Weak, ','Débil, ')+slip:T('Missed your team-mate','No le llegó'),x,y) }
  if(y>GND+22)return rt.end(18,T('Too low, aim higher','Muy abajo'),x,GND);
  if(x<GL+4||x>GR-4)return rt.end(rt.clamp(34-Math.min(Math.abs(x-GL),Math.abs(x-GR))*.5,8,34),T('Wide','Afuera'),x,y);
  if(y<BAR+6)return rt.end(rt.clamp(32-(BAR-y)*.5,8,32),s.q<.6&&s.err<0?T('Over, jumped early','Alta, saltaste antes'):T('Over the bar','Por arriba'),x,y);
  const gap=Math.abs(x-this.kx)-27; if(gap<0)return rt.end(24+14*s.q,s.q<.5?T('Weak, saved','Débil, la atajó'):T('Saved, aim wider','Atajada, más al palo'),x,y);
  this.net=true; const pts=43+33*s.q+24*rt.clamp(gap/72,0,1); rt.end(pts,pts>=88?T('Bullet header','Cabezazo goleador'):s.q<.6?T('In, but ','Gol, pero ')+slip:T('Goal','Gol'),x,y) },
after(rt,dt){ this.now+=dt; if(this.net)this.b.y=Math.min(GND-6,this.b.y+170*dt); else if(!this.hit){ this.b=this.pos(Math.min(1.25,(this.now-this.wait)/this.fl)) } },

draw(rt,c){ const V=rt.V,D=rt.Draw,t=this.now,W=V.x1-V.x0,C=this.C;
  const g=c.createLinearGradient(0,V.y0,0,GND);g.addColorStop(0,'#2d5f8f');g.addColorStop(1,'#7cc3ee');c.fillStyle=g;c.fillRect(V.x0,V.y0,W,GND-V.y0);
  D.crowd(c,V.x0,V.y0,V.x1,224,rt.kit,rt.hype,.36); D.boards(c,V.x0,V.x1,224,GND-224,rt); D.grass(c,V.x0,GND,V.x1,V.y1,58);
  c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=4;c.beginPath();c.moveTo(V.x0,GND);c.lineTo(V.x1,GND);c.moveTo(0,GND);c.lineTo(-70,372);c.lineTo(430,372);c.lineTo(360,GND);c.stroke();
  c.fillStyle='rgba(255,255,255,.14)';c.fillRect(GL,BAR,GR-GL,GND-BAR);c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=1;c.beginPath();for(let x=GL;x<=GR;x+=14.6){c.moveTo(x,BAR);c.lineTo(x,GND)}for(let y=BAR;y<=GND;y+=13){c.moveTo(GL,y);c.lineTo(GR,y)}c.stroke();
  const inside=this.net&&rt.state==='after'; if(inside)this.ball(rt,c);
  this.keeper(c);
  c.strokeStyle='#fff';c.lineWidth=9;c.lineCap='butt';c.lineJoin='miter';c.beginPath();c.moveTo(GL,GND+2);c.lineTo(GL,BAR);c.lineTo(GR,BAR);c.lineTo(GR,GND+2);c.stroke();
  if(this.mate){ const m=this.mate; this.man(c,m.x,GND+42,.92,rt.kit,this.got&&rt.state==='after'?8:0,false,0); c.strokeStyle='#ffd75e';c.lineWidth=5;c.beginPath();c.arc(m.x,m.y,25+Math.sin(performance.now()/160)*2,0,7);c.stroke() }
  const over=this.hit&&!inside; if(over)this.ball(rt,c);
  // the meeting point and, while learning, the spot on the ball's path where you should press
  if(!this.hit&&rt.state!=='after'){ const learn=rt.mode!=='real'||(rt.i<2&&rt.level<.6); c.strokeStyle='#fff';c.lineWidth=3.5;c.setLineDash([7,6]);c.beginPath();c.arc(C.x,C.y,21,0,7);c.stroke();c.setLineDash([]);
    if(learn){ const m=this.mark(),on=t>this.tb-UP-.06&&this.jump==null; c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=3;c.setLineDash([2,9]);c.lineCap='round';c.beginPath();for(let u=0;u<=1;u+=.04){const p=this.pos(u);c.lineTo(p.x,p.y)}c.stroke();c.setLineDash([]);
      c.strokeStyle='#ffd75e';c.lineWidth=on?7:5;c.beginPath();c.arc(m.x,m.y,on?23:19,0,7);c.stroke() } }
  const jump=this.jump==null?0:hop(t,this.jump)*LEAP, rj=hop(t,this.rj)*LEAP*this.rh, sw=this.hit?Math.max(0,1-(t-this.hit.t)/.25):0;
  if(this.corner)for(const [dx,k,o] of [[-118,1.02,.1],[104,1,-.06]]){ const x=C.x+this.from*dx; this.man(c,x,FEET-26,k,dx<0?rt.kit:rt.rival,hop(t,this.tb-UP+o)*LEAP*.7,true,0) }
  this.man(c,this.rx,FEET-3,1.2,rt.rival,rj,true,0); this.man(c,C.x,FEET,1.24,rt.kit,jump,true,sw*Math.sign((this.hit?.x??C.x)-C.x));
  if(this.jump==null&&rt.state!=='after'){ c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.ellipse(C.x,FEET+2,34,11,0,0,7);c.stroke() }
  // the flick being drawn, as the line the ball will take
  if(this.p&&!this.hit&&rt.state==='live'){ const x=(this.q.x-this.p.x)*GAIN,y=(this.q.y-this.p.y)*GAIN; if(Math.hypot(x,y)>20){ c.strokeStyle='#fff';c.lineWidth=5;c.lineCap='round';c.setLineDash([2,11]);c.beginPath();c.moveTo(C.x,C.y);c.lineTo(C.x+x,C.y+y);c.stroke();c.setLineDash([]);c.lineWidth=4;c.beginPath();c.arc(C.x+x,C.y+y,11,0,7);c.stroke() } }
  if(!over&&!inside)this.ball(rt,c);
  if(this.early!=null&&t-this.early<.45)D.text(c,T('Wait for the cross','Esperá el centro'),180,330,22) },

// spin lines show what the ball will do: they trail up when it hangs, and down when it dips
ball(rt,c){ const b=this.b,air=!this.hit&&rt.state==='live'&&this.now>this.wait; if(air&&this.late){ c.strokeStyle=this.late<0?'rgba(255,255,255,.75)':'rgba(255,215,94,.95)';c.lineWidth=3;c.lineCap='round';for(const k of [-8,0,8]){c.beginPath();c.moveTo(b.x+k,b.y-b.r-5);c.lineTo(b.x+k+this.from*(this.late<0?0:8),b.y-b.r-(this.late<0?12:19));c.stroke()} }
  rt.Draw.ball(c,b.x,b.y,b.r,this.now*(this.late>0?24:this.late<0?3:9)) },
// seen from behind, feet at x,y; lift raises him off his shadow, tip nods the head
man(c,x,y,k,kit,lift,arms,tip){ c.save();c.translate(x,y);c.scale(k,k);const h=lift/k,j=Math.min(1,h/30); c.fillStyle=`rgba(8,40,20,${.38-.18*j})`;c.beginPath();c.ellipse(4,3,24-6*j,7-2*j,0,0,7);c.fill();c.translate(0,-h);c.lineCap=c.lineJoin='round';
  c.strokeStyle='#17212b';c.lineWidth=9;c.beginPath();c.moveTo(-7,-32);c.lineTo(-8-3*j,-18+4*j);c.lineTo(-7+4*j,-4+3*j);c.moveTo(7,-32);c.lineTo(9+4*j,-18-2*j);c.lineTo(8+2*j,-4+7*j);c.stroke();
  c.strokeStyle='#b9764c';c.lineWidth=7.5;c.beginPath();if(arms){c.moveTo(-15,-67);c.lineTo(-27-3*j,-55-14*j);c.lineTo(-30-4*j,-42-32*j);c.moveTo(15,-67);c.lineTo(27+3*j,-55-14*j);c.lineTo(30+4*j,-42-32*j)}else{c.moveTo(-15,-67);c.lineTo(-24,-44);c.moveTo(15,-67);c.lineTo(24,-44)}c.stroke();
  c.fillStyle=kit.c1;c.beginPath();c.roundRect(-17,-74,34,46,8);c.fill();c.fillStyle=kit.c2;c.fillRect(-4,-74,8,46);c.strokeStyle='#17212b';c.lineWidth=1.5;c.beginPath();c.roundRect(-17,-74,34,46,8);c.stroke();
  const hx=(tip||0)*5;c.fillStyle='#b9764c';c.beginPath();c.arc(hx,-84,11,0,7);c.fill();c.fillStyle='#2a1a12';c.beginPath();c.arc(hx,arms?-86:-87,11,arms?0:Math.PI,arms?7:0);c.fill();c.restore() },
keeper(c){ const a=Math.abs(this.dive);c.save();c.translate(this.kx,GND);c.fillStyle='rgba(8,40,20,.35)';c.beginPath();c.ellipse(0,3,30,6,0,0,7);c.fill();c.rotate(this.dive*.95);c.scale(1.12,1.12);
  c.fillStyle='#17212b';c.fillRect(-10,-26,8,26);c.fillRect(2,-26,8,26);c.strokeStyle='#f6b40e';c.lineWidth=9;c.lineCap='round';c.beginPath();c.moveTo(-11,-54);c.lineTo(-29+a*12,-54-a*28);c.moveTo(11,-54);c.lineTo(29-a*12,-54-a*28);c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(-30+a*12,-55-a*29,6,0,7);c.arc(30-a*12,-55-a*29,6,0,7);c.fill();
  c.fillStyle='#f6b40e';c.beginPath();c.roundRect(-14,-62,28,38,7);c.fill();c.fillStyle='#d99400';c.fillRect(5,-60,8,34);c.fillStyle='#b9764c';c.beginPath();c.arc(0,-71,10,0,7);c.fill();c.fillStyle='#2a1a12';c.beginPath();c.arc(0,-74,10,Math.PI,0);c.fill();c.restore() }
};
}
