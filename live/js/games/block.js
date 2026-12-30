// Shot block, seen from above: you are between the striker and your goal. Hold one side of the screen to slide that way, let go to stop.
// The only thing that matters is where your body is when the ball gets to you. Go down before the standing foot is planted
// and the striker sees it, takes the ball round you and shoots at the other side.
{ const SY=200, BY=230, MY=384, GY=522, K=(MY-BY)/(GY-BY);   // striker, ball, you, goal line; K: how far along the shot you stand
const RUN=265, CRAWL=95, STOP=26, HALF=36, EARLY=.12;       // slide speed, speed of any second go from the floor, how sharply you stop, half your length on the ground, seconds of guessing allowed
const k01=u=>Math.max(0,Math.min(1,u)), ease=u=>{u=k01(u);return u*u*(3-2*u)};
Drills.block={ reps:3, floor:640, info:{ name:()=>T('Shot block','Bloqueo'), short:()=>T('Stay up, then block it','Aguantá y tapá el tiro'),
  steps:()=>[T('A striker is about to shoot. Stay on your feet and wait.','Un delantero está por patear. Aguantá de pie.'),T('When the path of the shot turns yellow, hold the left or right side of the screen to slide.','Cuando aparece el camino amarillo del tiro, mantené apretado el lado izquierdo o derecho para tirarte.'),T('Let go when your body is on the path. Slide on a dummy and they go round you.','Soltá cuando tu cuerpo está en el camino. Si comprás el amague, te deja en el piso.')],
  icon:'<circle cx="28" cy="7" r="4.5" fill="#fff"/><path d="m24 14-3 5"/><path d="M9 26h22" stroke-width="8"/><path d="M4 37h32" stroke-dasharray="4 5"/>' },
ready(){ const n=this.plan; return n===0?T('Wait for the yellow path, then hold that side.','Esperá el camino amarillo y apretá de ese lado.'):n===1?T('Careful, a dummy first. Watch the standing foot.','Ojo, primero amaga. Mirá el pie de apoyo.'):T('Dummy or shot? Go when the standing foot plants.','¿Amague o tiro? Salí cuando planta el pie de apoyo.') },
cue(rt){ const t=rt.t; if(this.sold)return T('Too early, they saw you','Muy pronto, te vio'); if(t<this.P)return this.act(t).kind==='dummy'?T('A dummy. Stay up','Es un amague. Aguantá'):T('Wait… stay on your feet','Esperá… aguantá de pie');
  const need=(this.cross-this.x)*this.s; if(this.dir)return need>14?T('Keep holding','Seguí apretando'):T('Let go!','¡Soltá!'); if(this.slid)return ''; return this.s<0?T('Hold the left side!','¡Mantené apretada la izquierda!'):T('Hold the right side!','¡Mantené apretada la derecha!') },
bot(rt){ if(rt.ghost.d){ if((this.cross-this.x)*this.s<=Math.abs(this.v)/STOP+3)rt.release(); return } if(!this.slid&&rt.t>=this.P+.07)rt.press(180+this.s*96,Math.min(rt.V.y1-34,GY+84)) },

start(rt,i){ const r=rt.rand,L=rt.level; if(rt.mode==='demo'&&rt.i===1)i=1; this.i=i; this.plan=[0,1,Math.random()<.5?1:0,Math.random()<.5?1:2,Math.random()<.5?1:2][i]; if(i===2&&!this.plan)this.plan=3; const quick=rt.sit===1; if(rt.mode==='real'){ if(quick)this.plan=i>=3?3:0; if(rt.sit===2)this.plan=i>=3?2:1 }
  this.thumb=null; this.dir=0; this.v=0; this.slid=false; this.sold=false; this.off=0; this.lean=0; this.face=0; this.res=null; this.late=0; this.kicked=false; this.go0=null;
  // what the striker does with the ball before the shot: rolls it across, or shapes to shoot and does not
  let t=0,x=180; const acts=this.acts=[], add=(kind,D,x1=x,dir=0)=>{acts.push({kind,t0:t,D,x0:x,x1,dir});t+=D;x=x1}, across=()=>{let q;do q=r(120,240);while(Math.abs(q-x)<26);return q};
  add('set',quick?.55:.35); if(!quick)add('roll',r(.45,.6),across()); if(this.plan===0||this.plan===3)add('roll',r(.4,.7),across()); add('set',r(.12,.5));
  for(let n=this.plan%3;n>0;n--){ const d=Math.random()<.5?-1:1; add('dummy',.52-.04*L,x,d); add('roll',.34,rt.clamp(x-d*r(34,56),112,248)); add('set',r(.14,.4)) }
  const off=r(48,88); this.shoot(rt,t+.15,Math.random()<.5?-1:1,off,x,.83-.03*i-.15*L-(quick?.05:0)); this.x=this.stand(0) },
// P: the standing foot goes down and the shot is decided. off: how far from you it will pass, all: seconds from there until it reaches you
shoot(rt,P,s,off,x,all){ this.P=P; this.s=s; this.S=P+all*.62; this.A=P+all; const push=Math.max(0,off-48); this.b0=x; this.b1=x+s*push; this.cross=x+(180-x)*K+s*off; this.gx=this.b1+(this.cross-this.b1)/K },
act(t){ let a=this.acts[0]; for(const q of this.acts)if(t>=q.t0)a=q; return a },
ballX(t){ if(t>=this.P-.15)return this.b0+(this.b1-this.b0)*ease((t-this.P+.15)/.25); const a=this.act(t); return a.x0+(a.x1-a.x0)*ease((t-a.t0)/a.D) },
// on your feet you shuffle along by yourself, covering the middle of the goal: the corners are your job
stand(t){ const b=this.ballX(Math.min(Math.max(0,t-.1),this.P-.15)); return b+(180-b)*K },
side:p=>p.x<180?-1:1,
down(rt,p){ this.thumb=p; if(this.res)return; this.dir=this.side(p); if(!this.go0)this.go0={t:rt.t,x:this.x,dir:this.dir}; rt.Sound.noise(.2,.12,1100); rt.Sound.buzz(10) },
move(rt,p){ if(this.thumb){ this.thumb=p; if(this.dir&&Math.abs(p.x-180)>14)this.dir=this.side(p) } },
up(){ this.thumb=null; this.dir=0 },
update(rt,dt){ const t=rt.t; if(!this.thumb&&this.dir)this.dir=0;   // the phone took the finger away
  if(!this.go0)this.x=this.stand(t);
  else { const w=this.dir*(this.slid?CRAWL:RUN); this.v+=(w-this.v)*Math.min(1,dt*STOP); this.x=rt.clamp(this.x+this.v*dt,34,326); this.lean+=Math.sign(this.v)*(Math.abs(this.v)>30?1:0)*dt*9; this.lean=rt.clamp(this.lean,-1,1); if(!this.dir)this.slid=true;
    if(!this.sold&&this.go0.t<this.P-EARLY&&Math.abs(this.x-this.go0.x)>9)this.sell(rt) }
  if(!this.kicked&&t>=this.S){ this.kicked=true; rt.Sound.kick() }
  if(t>=this.A)this.judge(rt) },
// you went down too soon: round you, and into the open side
sell(rt){ const t=rt.t,a=this.act(t),x=this.ballX(t),d=this.go0.dir; this.sold=a.kind==='dummy'?'dummy':'early'; this.acts=[{kind:'set',t0:0,D:9,x0:x,x1:x,dir:0}]; this.shoot(rt,t+.3,-d,88,x,.52); this.b1=rt.clamp(x-d*46,90,270); this.gx=180-d*118; this.cross=this.b1+(this.gx-this.b1)*K },
judge(rt){ const need=(this.cross-this.x)*this.s, d=Math.abs(need), end=(s,l,res)=>{this.res=res;this.hitX=this.x;rt.end(s,l,this.x,MY-92)};
  if(d<=HALF){ let s=d<=20?100-Math.max(0,d-4)*(2.6+.6*rt.level):56-9*rt.level-(d-20)*1.6; if(this.sold)s=Math.min(s,40); rt.Sound.kick(); rt.burst(this.cross,MY-8,8,['#d9f2c9','#fff']); return end(s,s>=85?T('Full block!','¡Lo tapaste entero!'):s>=50?T('Got in the way','Se la tapaste'):T('Just a toe on it','Apenas la rozaste'),'hit') }
  if(!this.go0)return end(4,T('You never went for it','No te tiraste'),'by');
  if(this.sold)return end(8,this.sold==='dummy'?T('You bought the dummy','Compraste el amague'):T('Too early, they saw you','Muy pronto, te vio'),'by');
  if(this.go0.dir!==this.s)return end(8,T('Wrong side','Para el otro lado'),'by');
  const s=Math.max(9,24-(d-HALF)*.35); if(need<0)return end(s,T('Slid right past it','Te pasaste de largo'),'by');
  end(s,this.dir||this.go0.t>this.A-.35?T('Too late','Muy tarde'):T('Not far enough','Te quedaste corto'),'by') },
after(rt,dt){ this.late+=dt; this.v*=Math.exp(-dt*STOP); this.x=rt.clamp(this.x+this.v*dt,34,326) },

boot(c,x,y,a){ c.fillStyle='#17212b';c.strokeStyle='#fff';c.lineWidth=1.5;c.beginPath();c.ellipse(x,y,4.6,9,a,0,7);c.fill();c.stroke() },
draw(rt,c){ const V=rt.V,D=rt.Draw,t=rt.t,L=rt.level,live=rt.state==='live',late=this.late,a=this.act(t); D.grass(c,V.x0,V.y0,V.x1,V.y1);
  // the box, your goal behind you and your keeper
  c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=4;c.beginPath();c.moveTo(-4,GY);c.lineTo(-4,166);c.lineTo(364,166);c.lineTo(364,GY);c.moveTo(84,GY);c.lineTo(84,446);c.lineTo(276,446);c.lineTo(276,GY);c.stroke();c.beginPath();c.moveTo(V.x0,GY);c.lineTo(V.x1,GY);c.stroke();
  c.fillStyle='rgba(14,42,61,.3)';c.fillRect(42,GY,276,34);c.strokeStyle='rgba(255,255,255,.4)';c.lineWidth=1;c.beginPath();for(let x=54;x<318;x+=12){c.moveTo(x,GY);c.lineTo(x,GY+34)}for(let y=GY+9;y<GY+34;y+=9){c.moveTo(42,y);c.lineTo(318,y)}c.stroke();c.strokeStyle='#fff';c.lineWidth=6;c.lineJoin='miter';c.beginPath();c.moveTo(42,GY+34);c.lineTo(42,GY);c.lineTo(318,GY);c.lineTo(318,GY+34);c.stroke();
  const shot=t>=this.S, kx=180+(shot?this.s*44*ease((t-this.S+late)/.4):0); D.man(c,kx,GY-16,-Math.PI/2,'#f6b40e','#17212b',shot?1.5:0);
  // which side to hold: two arrows low on the screen
  const py=Math.min(V.y1-34,GY+84); for(const s of [-1,1]){ const on=this.dir===s; c.fillStyle=on?'rgba(255,255,255,.38)':'rgba(14,42,61,.3)';c.beginPath();c.roundRect(180+s*88-78,py-24,156,48,14);c.fill();c.strokeStyle='#fff';c.globalAlpha=on?1:.75;c.lineWidth=5;c.lineCap=c.lineJoin='round';c.beginPath();c.moveTo(180+s*82,py-10);c.lineTo(180+s*94,py);c.lineTo(180+s*82,py+10);c.stroke();c.globalAlpha=1 }
  // the path of the shot, once it is decided. Later on you see less of it and finish the line yourself
  const bx=this.ballX(t), set=t>=this.P, plain=this.i===0||rt.mode!=='real';
  if(set&&!this.res){ const dx=this.gx-this.b1,dy=GY-BY,l=Math.hypot(dx,dy), len=plain?l:Math.max(62,168-this.i*22-L*30), x1=bx+dx/l*len,y1=BY+dy/l*len, g=c.createLinearGradient(bx,BY,x1,y1); g.addColorStop(0,'rgba(255,215,94,.95)');g.addColorStop(1,`rgba(255,215,94,${plain?.6:0})`); c.strokeStyle=g;c.lineWidth=14;c.lineCap='round';c.beginPath();c.moveTo(bx,BY);c.lineTo(x1,y1);c.stroke() }
  // you: a white outline as long as the part of you that stops a ball
  const k=Math.abs(this.lean), dir=Math.sign(this.lean)||1, w=22+(HALF-22)*k, on=set&&!this.res&&plain&&Math.abs(this.cross-this.x)<12;
  c.fillStyle=on?'rgba(246,180,14,.45)':'rgba(255,255,255,.14)';c.strokeStyle=on?'#ffd75e':'#fff';c.lineWidth=3;c.beginPath();c.roundRect(this.x-w,MY-25+k*3,w*2,50-k*6,24);c.fill();c.stroke();
  if(k>.05)for(const o of [-7,7]){ c.strokeStyle='#b9764c';c.lineWidth=8;c.lineCap='round';c.beginPath();c.moveTo(this.x-dir*8*k,MY+o*.7);c.lineTo(this.x+dir*(HALF-12+(o<0?4:-6))*k,MY+o);c.stroke();this.boot(c,this.x+dir*(HALF-7+(o<0?4:-6))*k,MY+o,Math.PI/2) }
  D.man(c,this.x-dir*15*k,MY,-Math.PI/2+dir*k*1.35,rt.kit.c1,rt.kit.c2,k?0:(live&&a.kind==='roll'?t*12:0));
  // the striker. Hips open a moment before the shot, and on a dummy just the same: only the standing foot tells the truth
  const du=a.kind==='dummy'&&t<this.P-.15?k01((t-a.t0)/a.D):null, open=du!=null?a.dir*Math.sin(Math.PI*Math.min(1,du*1.15)):t>this.P-.15?this.s*ease((t-this.P+.15)/.2):0;
  const st=t+late, back=du!=null?Math.sin(Math.PI*k01(du/.72)):set?(shot?0:ease((t-this.P)/.14)):0, sx=bx-open*9, ang=Math.PI/2-open*.55; let hx=bx,hy=BY;
  const kick=()=>{ const f=shot?k01((st-this.S)/.08):0, q=du!=null&&du>.72?(du-.72)/.28:0; this.boot(c,sx+open*(4+back*7)+open*f*8,SY+22-back*41+f*14+q*10,-open*(.5+q*.8)) };
  if(back>.45)kick();
  D.man(c,sx,SY,ang,rt.rival.c1,rt.rival.c2,a.kind==='roll'&&!set?t*13:0);
  if(set){ const px=this.b1-this.s*17, z=st-this.P; if(z<.3&&!U.calm){c.strokeStyle=`rgba(255,255,255,${1-z/.3})`;c.lineWidth=3;c.beginPath();c.arc(px,BY-2,9+z*50,0,7);c.stroke()} this.boot(c,px,BY-2,-open*.4) }
  if(back<=.45&&(back>0||shot||du>.72))kick();
  // ball
  if(shot){ const u=(t-this.S)/(this.A-this.S), at=q=>({x:this.b1+(this.gx-this.b1)*K*q,y:BY+(MY-BY)*q}); let p=at(Math.min(1,u)); if(this.res==='by'){const q=Math.min(1/K+.07,1+late/(this.A-this.S));p=at(q)} else if(this.res==='hit'){ const o=k01(Math.abs(this.cross-this.hitX)/HALF); p={x:this.cross+Math.sign(this.cross-this.hitX||1)*(20+o*190)*late,y:MY-26-(260-150*o)*late*(1-late*.25)} }
    if(!this.res)for(let n=3;n>0;n--){const q=at(Math.max(0,u-n*.09));c.fillStyle=`rgba(255,255,255,${.34-n*.08})`;c.beginPath();c.arc(q.x,q.y,8,0,7);c.fill()} hx=p.x;hy=p.y }
  D.ball(c,hx,hy,9.5,(bx+hy)*.09+late*8) } } }
