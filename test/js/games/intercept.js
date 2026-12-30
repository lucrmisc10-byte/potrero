// El loco (rondo): five of them pass around you. Read the hips, then tap the spot where you will cut the pass.
// Before a passer commits they still see you move and change their mind, so a guess never pays.
{ const CX=180,CY=338,R=148, COMMIT=.25;   // COMMIT: seconds before the kick after which the passer cannot change
const k01=u=>Math.max(0,Math.min(1,u)), turn=(a,b,u)=>{let d=(b-a)%(Math.PI*2); if(d>Math.PI)d-=Math.PI*2; if(d<-Math.PI)d+=Math.PI*2; return a+d*k01(u)};
const toLane=(q,a,b)=>{ const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy,u=k01(((q.x-a.x)*dx+(q.y-a.y)*dy)/l); return {d:Math.hypot(q.x-a.x-dx*u,q.y-a.y-dy*u),u} };
Drills.intercept={ reps:3, info:{ name:()=>T('Intercept','Anticipo'), short:()=>T('Read it, cut it out','Leé el pase y cortalo'),
  steps:()=>[T('You are in the middle. They pass the ball around you.','Estás en el medio, en el loco. Se pasan la pelota alrededor tuyo.'),T('Watch the passer. The light in front of them shows where they are looking.','Mirá al que la tiene. La luz de adelante muestra para dónde mira.'),T('When it turns yellow the pass is decided. Tap the path of the ball to cut it out.','Cuando se pone amarilla, el pase está decidido. Tocá el camino de la pelota para cortarlo.')],
  icon:'<circle cx="7" cy="9" r="4"/><circle cx="33" cy="31" r="4"/><path d="m11 12 7 6M23 23l6 5" stroke-dasharray="3 4"/><path d="M12 33 27 13" stroke-width="4"/>' },
ready(rt){ return this.N===4&&rt.first?T('You press their back four alone. Read it and cut it out.','Presionás solo a los cuatro del fondo. Leé y cortá.'):this.spin&&this.i<2?T('They pass and move. Aim where the ball will go.','Tocan y se mueven. Apuntá adonde va a ir la pelota.'):this.i>=3?T('They look one way and pass another. Wait for yellow.','Miran para un lado y dan el pase para otro. Esperá el amarillo.'):this.i>=1?T('Quicker now. Tap the path of the pass.','Ahora más rápido. Tocá el camino del pase.'):T('You are in the middle. Tap where the pass will go.','Estás en el medio. Tocá por donde va a ir el pase.') },
cue(rt){ if(this.run)return this.run.early?T('Too soon, they saw you','Muy pronto, te vieron'):''; if(this.fly)return T('Watch the next passer','Mirá al próximo'); return rt.t>=this.rel-COMMIT?T('Now! Tap the yellow path','¡Ya! Tocá el camino amarillo'):T('Watch where they look…','Mirá para dónde mira…') },
bot(rt){ if(this.run||this.fly||rt.t<this.rel-COMMIT+.02)return; const a=this.spot(this.from,rt.t),b=this.aim; // the best cut: where you have most time in hand over the ball
  let best=null; for(let u=.3;u<=.8;u+=.05){const q={x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u},s=Math.hypot(b.x-a.x,b.y-a.y)*u/this.v-Math.hypot(q.x-this.me.x,q.y-this.me.y)/this.pace; if(!best||s>best.s)best={s,...q}} rt.press(best.x,best.y); rt.release(best.x,best.y) },

start(rt,i){ const r=rt.rand,L=rt.level; this.i=i; this.N=rt.sit===1?4:5; this.arc=Math.PI*2/this.N; this.a0=r(0,6.28); this.spin=rt.sit===2?(Math.random()<.5?-1:1)*(.12+.04*i+.06*L):i>=2?(Math.random()<.5?-1:1)*(.08+.05*(i-2)+.06*L):0; this.me={x:CX,y:CY,a:-Math.PI/2}; this.pass=292+16*i+38*L; this.pace=232;
  this.run=null; this.fly=null; this.done=0; this.min=null; this.ended=null; this.b=null; this.from=Math.floor(r(0,this.N)); this.last=-1; this.turnTo(rt,0,1.15-.05*i) },
spot(k,t){ const a=this.a0+k*this.arc+this.spin*t; return {x:CX+Math.cos(a)*R,y:CY+Math.sin(a)*R} },
// the player on the ball chooses a pass: maybe a look elsewhere first, always an honest last half second
turnTo(rt,t,hold){ const L=rt.level, others=[0,1,2,3,4].filter(k=>k<this.N&&k!==this.from), pick=()=>others[Math.floor(Math.random()*others.length)]; this.t0=t; this.rel=t+hold; this.to=pick(); let d=pick(); while(d===this.to)d=pick();
  this.decoy=this.i>=3||this.i>=1&&Math.random()<.45+.3*L?d:null; this.tell=this.rel-(this.i?.58-.05*L:.8); this.lead(rt) },
// moving targets are led, so the lane is where the ball will really travel
lead(){ const a=this.spot(this.from,this.rel), len=b=>Math.hypot(b.x-a.x,b.y-a.y); let b=this.spot(this.to,this.rel); this.v=this.pass*(len(b)>220?1.3:1);   // long passes go past you, so they are hit harder
  for(let n=0;n<2;n++)b=this.spot(this.to,this.rel+len(b)/this.v); this.aim=b },
look(t){ const a=this.spot(this.from,t), to=k=>{const b=this.spot(k,t);return Math.atan2(b.y-a.y,b.x-a.x)}, mid=Math.atan2(CY-a.y,CX-a.x), was=this.decoy==null?mid:turn(mid,to(this.decoy),(t-this.t0)/.2); return turn(was,to(this.to),(t-this.tell)/.13) },
down(rt,p){ if(this.run)return; const m=this.me, dx=p.x-CX,dy=p.y-CY,l=Math.hypot(dx,dy)||1,k=Math.min(l,R+6)/l; this.run={x:CX+dx*k,y:CY+dy*k,t:rt.t}; m.a=Math.atan2(this.run.y-m.y,this.run.x-m.x); rt.Sound.noise(.12,.1,1200); rt.Sound.buzz(10);
  if(!this.fly&&rt.t<this.rel-COMMIT){ this.run.early=true; const a=this.spot(this.from,rt.t); let far=-1; for(let j=0;j<this.N;j++)if(j!==this.from){const d=toLane(this.run,a,this.spot(j,rt.t)).d;if(d>far){far=d;this.to=j}} this.decoy=null; this.tell=rt.t+.08; this.rel=Math.max(rt.t+.34,Math.min(this.rel,rt.t+.6)); this.lead(rt) }
  else if(this.fly)this.run.chase=true },
update(rt,dt){ const m=this.me,q=this.run; if(q&&rt.t-q.t>.04){ const dx=q.x-m.x,dy=q.y-m.y,l=Math.hypot(dx,dy),s=this.pace*dt; if(l>s){m.x+=dx/l*s;m.y+=dy/l*s;q.step=(q.step||0)+s*.1}else{m.x=q.x;m.y=q.y} }
  if(!this.fly){ if(rt.t<this.rel)return; const a=this.spot(this.from,this.rel),b=this.aim; this.fly={a,b,t:rt.t,T:Math.hypot(b.x-a.x,b.y-a.y)/this.v}; this.min=null; rt.Sound.kick() }
  const f=this.fly,u=Math.min(1,(rt.t-f.t)/f.T); this.b={x:f.a.x+(f.b.x-f.a.x)*u,y:f.a.y+(f.b.y-f.a.y)*u};
  if(q){ const d=Math.hypot(this.b.x-m.x,this.b.y-m.y); if(this.min==null||d<this.min)this.min=d; else if(d>this.min+2&&this.min<=34||d>this.min+60)return this.judge(rt) }
  if(u<1)return; if(q)return this.judge(rt);
  this.done++; this.last=this.from; this.from=this.to; this.fly=null; this.b=null; if(this.done>=3)return rt.end(4,T('They kept the ball','No la tocaste'),CX,CY); this.turnTo(rt,rt.t,.8-.02*this.i-.06*rt.level) },
judge(rt){ const d=this.min,q=this.run,f=this.fly,m=this.me,lane=toLane(q,f.a,f.b), wait=this.done*16;
  if(d<=34){ let s=d<=11?100-Math.max(0,d-1.5)*(5.8+rt.level):38-(d-11)*1.4; s-=wait; this.ended={ball:d<=11,x:this.b.x,y:this.b.y}; rt.Sound.kick(); rt.burst(this.b.x,this.b.y,8,['#d9f2c9','#fff']);
    return rt.end(s,s>=85?T('Read it perfectly','Lo leíste perfecto'):d<=11?T('Cut out','Pase cortado'):T('Only a toe on it','Apenas la rozaste'),m.x,m.y) }
  if(q.early)return rt.end(9,T('Too soon, they saw you','Muy pronto, te vieron'),m.x,m.y);
  if(lane.d>34)return rt.end(Math.max(8,20-(lane.d-34)*.25),lane.d>60?T('Wrong lane','No era por ahí'):T('Just off the path','Cerca del camino'),m.x,m.y);
  rt.end(Math.max(12,30-(d-34)*.5),T('Too late','Muy tarde'),m.x,m.y) },
after(rt,dt){ this.late=(this.late||0)+dt },
draw(rt,c){ const V=rt.V,D=rt.Draw,t=rt.t,m=this.me; if(rt.state!=='after')this.late=0; D.grass(c,V.x0,V.y0,V.x1,V.y1);
  c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=4;c.beginPath();c.arc(CX,CY,R+34,0,7);c.stroke();c.fillStyle='rgba(8,40,20,.1)';c.beginPath();c.arc(CX,CY,R+34,0,7);c.fill();
  const holds=!this.fly&&!(rt.state==='after'), A=this.spot(this.from,t), look=this.look(t), set=t>=this.rel-COMMIT&&!this.run?.early, plain=this.i===0;
  if(holds){ // the light: wide and white while undecided, narrow and yellow once the pass is on. Shorter later, so it says less
    const w=set?.09:t>this.tell?.2:.34, len=(set&&plain)?Math.hypot(this.aim.x-A.x,this.aim.y-A.y):Math.max(64,150-this.i*16-rt.level*26); c.save();c.translate(A.x,A.y);c.rotate(look);const g=c.createLinearGradient(0,0,len,0),col=set?'255,215,94':'255,255,255';g.addColorStop(0,`rgba(${col},${set?.85:.6})`);g.addColorStop(1,`rgba(${col},${set&&plain?.55:0})`);c.fillStyle=g;c.beginPath();c.moveTo(10,0);c.lineTo(len*Math.cos(w),-len*Math.sin(w));c.lineTo(len*Math.cos(w),len*Math.sin(w));c.closePath();c.fill();c.restore() }
  for(let k=0;k<this.N;k++){ const p=this.spot(k,t),on=k===this.from&&holds, ref=this.b||{x:A.x,y:A.y}; D.man(c,p.x,p.y,on?look:Math.atan2(ref.y-p.y,ref.x-p.x)||0,rt.rival.c1,rt.rival.c2,on&&t>this.rel-COMMIT?1.4:0) }
  if(this.run){ const q=this.run;c.strokeStyle=q.early?'#ff8f78':'#fff';c.lineWidth=4;c.beginPath();c.moveTo(q.x-9,q.y-9);c.lineTo(q.x+9,q.y+9);c.moveTo(q.x+9,q.y-9);c.lineTo(q.x-9,q.y+9);c.stroke() }
  c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.arc(m.x,m.y,25,0,7);c.stroke();
  const ball=this.b||{x:A.x+Math.cos(look)*21,y:A.y+Math.sin(look)*21}; if(!this.run&&rt.state!=='after')m.a=Math.atan2(ball.y-m.y,ball.x-m.x);
  D.man(c,m.x,m.y,m.a,rt.kit.c1,rt.kit.c2,this.run?.step||0);
  let b=ball; if(this.ended){const g=Math.min(1,this.late*3);b=this.ended.ball?{x:this.ended.x+(m.x+Math.cos(m.a)*20-this.ended.x)*g,y:this.ended.y+(m.y+Math.sin(m.a)*20-this.ended.y)*g}:{x:this.ended.x+Math.cos(m.a+.8)*this.late*170,y:this.ended.y+Math.sin(m.a+.8)*this.late*170}}
  D.ball(c,b.x,b.y,9.5,t*9) } } }
