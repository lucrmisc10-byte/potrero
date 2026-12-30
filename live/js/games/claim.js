// High ball into the box: drag to get under it, lift the thumb to jump and catch, flick up to jump and punch.
// The gloves are highest .3 s after take-off, so the jump has to start before the ball is there.
{ const GND=506, UP=.3, HOP=90, TOP=GND-122, CATCH=TOP-HOP, HEAD=CATCH+56;   // TOP: gloves standing. CATCH: gloves at the top of the jump. HEAD: where a rival heads it
const GAIN=1.3, k01=u=>Math.max(0,Math.min(1,u));
Drills.claim={ reps:3, hold:true, info:{ name:()=>T('Claim','Centros'), short:()=>T('Rule the high ball','Dueño del área'),
  steps:()=>[T('A cross comes in. Drag sideways to get under where it drops.','Viene un centro. Arrastrá de costado para quedar donde cae.'),T('Lift your thumb to jump, just before it arrives, and catch it at the top.','Soltá el dedo para saltar, justo antes de que llegue, y agarrala bien arriba.'),T('Rivals all around you? Flick up instead and punch it clear.','¿Estás rodeado? Deslizá para arriba y sacala con los puños.')],
  icon:'<circle cx="20" cy="8" r="5" fill="#fff"/><path d="M13 34V22l-3-7M27 34V22l3-7M13 24h14"/><path d="M4 38h32"/>' },
ready(){ return this.sky?T('A long ball falls out of the sky. Judge the drop.','Un pelotazo cae del cielo. Calculá dónde.'):this.crowd?T('Crowded box! Get under it, then flick up to punch.','¡Área llena! Ponete abajo y deslizá para arriba: puños.'):this.wind?T('It is windy, the ball will drift. Lift to catch.','Hay viento, la pelota se va a mover. Soltá para agarrarla.'):T('Get under the cross, then lift your thumb to jump.','Ponete abajo del centro y soltá el dedo para saltar.') },
cue(rt){ if(this.jump)return ''; const l=this.arr-rt.t; if(l<UP+.1)return this.crowd?T('Flick up now!','¡Deslizá para arriba ya!'):T('Lift your thumb now!','¡Soltá el dedo ya!'); return !this.thumb?T('Put your thumb down','Apoyá el dedo'):Math.abs(this.x-this.goal)>16?T('Drag to get under it','Arrastrá y ponete abajo'):T('Good. Keep your thumb down','Bien. No sueltes todavía') },
bot(rt){ if(this.jump)return; if(!rt.ghost.d){ if(rt.t>.15)rt.press(180,545); return }
  if(!this.bo){ this.bo={x:rt.ghost.x,y:rt.ghost.y}; this.bx=this.x; this.bt=rt.t } const o=this.bo, x=o.x+(this.goal-this.bx)/GAIN*k01((rt.t-this.bt-.3)/.45);
  if(rt.t>=this.arr-UP-(this.crowd?.045:0)){ if(!this.crowd){ rt.release(x,o.y); return } this.fl??=rt.t; rt.drag(x,o.y-80*k01((rt.t-this.fl)/.07)); return } rt.drag(x,o.y) },

start(rt,i){ const r=rt.rand,L=rt.level,side=Math.random()<.5?-1:1; this.i=i; this.side=side; this.x=180+r(-30,30); this.wait=.5; this.fly=2-.09*i-.22*L; this.arr=this.wait+this.fly;
  let g; do g=r(70,290); while(Math.abs(g-this.x)<48+i*6); this.goal=g; this.x0=side<0?-34:394; this.sky=rt.sit===2; if(this.sky)this.x0=180+side*r(20,70); this.crowd=rt.sit===1?i>=1:!this.sky&&(i===2||i===4||i===3&&Math.random()<.35); this.wind=this.sky?(Math.random()<.5?-1:1)*r(20,34+i*6):i>=3?(Math.random()<.5?-1:1)*r(45,70+25*L):0; if(this.crowd&&i===3)this.wind*=.7;
  this.high=this.sky?r(168,184):r(136,152); this.bo=null; this.fl=null; this.thumb=null; this.trail=[]; this.jump=null; this.min=null; this.res=null; this.late=0; this.soon=-9; this.shout=false; this.b=this.at(0);
  // rivals and one team mate. In a crowd two of them end up right beside the drop
  const near=this.crowd?[-27,29]:[side*-64], far=[g>180?r(30,g-95):r(g+95,330)]; this.men=[...near.map((o,k)=>({x:g+o+r(60,100)*(o<0?-1:1),to:g+o,us:false,lag:.05+k*.05,near:true})),...far.map(x=>({x,to:x+r(-20,20),us:true,lag:0}))] },
// u=1 is the moment it passes the top of a perfect jump. Wind bends the path but it still ends at goal
at(t){ const u=(t-this.wait)/this.fly, y0=300,h=(y0+CATCH)/2-this.high; const v=Math.max(0,u); return {x:this.x0+(this.goal-this.x0)*v+this.wind*(v*v*v-v)*1.5, y:y0+(CATCH-y0)*v-4*h*v*(1-v), u} },
handY(t){ if(!this.jump)return TOP; const q=(t-this.jump.t)/UP; return q>2?TOP:TOP-HOP*(1-(q-1)**2) },
down(rt,p){ if(this.jump)return; this.thumb={p,x:this.x}; this.q=p; this.trail=[p] },
move(rt,p){ if(!this.thumb||this.jump)return; this.q=p; const a=this.trail; a.push(p); while(a.length>2&&p.t-a[0].t>.12)a.shift(); if(p.y-a[0].y<-34&&Math.abs(p.x-a[0].x)<a[0].y-p.y)this.leap(rt,'punch') },
up(rt,p){ if(!this.thumb||this.jump)return; this.move(rt,p); if(!this.jump)this.leap(rt,'catch') },
// far too early is forgiven: the thumb can go back down
leap(rt,how){ if(this.arr-rt.t>.85){ this.soon=rt.t; if(how==='catch')this.thumb=null; else this.trail=[this.q]; return } this.jump={t:rt.t,how}; this.thumb=null; rt.Sound.tone(240,.14,'triangle',.12,420); rt.Sound.buzz(12) },
update(rt,dt){ const V=270; if(this.thumb&&!this.jump){ const w=rt.clamp(this.thumb.x+(this.q.x-this.thumb.p.x)*GAIN,28,332); this.step=(this.step||0)+Math.abs(w-this.x)*.02; this.x+=rt.clamp((w-this.x)*14,-V,V)*dt }
  for(const m of this.men)m.x+=rt.clamp(m.to-m.x,-80,80)*Math.min(1,dt*2.6);
  if(!this.shout&&rt.t>=this.wait){ this.shout=true; rt.Sound.kick() } const b=this.b=this.at(rt.t), hy=this.handY(rt.t), d=Math.hypot(b.x-this.x,b.y-hy);
  if(this.jump){ if(this.min==null||d<this.min.d)this.min={d,x:b.x,y:b.y,hy}; else if(this.min.d<40&&d>this.min.d+1.5)return this.meet(rt) }
  if(b.y>=HEAD)this.meet(rt,true) },
meet(rt,past){ const m=this.min,j=this.jump,end=(s,l,res)=>{this.res=res;this.rx=this.b.x;this.ry=this.b.y;rt.end(s,l,this.x,this.b.y-20)};
  if(j&&m.d<40){ rt.Sound.kick(); const d=m.d, low=Math.max(0,m.hy-CATCH-4);
    if(j.how==='catch'){ if(this.crowd)return d<9?end(96-low,T('Brave catch','La agarraste entre todos'),'hold'):end(Math.max(12,46-(d-9)*1.1),T('Too crowded, punch it','Mucha gente, usá puños'),'spill');
      const s=100-Math.max(0,d-4)*(3.8+rt.level)-low*.5; return d<=19?end(s,s>=85?T('Yours, at full stretch','Tuya, bien arriba'):T('Caught it','La agarraste'),'hold'):end(U.clamp(s,12,42),T('Spilled it','Se te escapó'),'spill') }
    const s=100-Math.max(0,d-4)*(3.5+rt.level)-low*.5; if(!this.crowd)return end(U.clamp(s,14,64),d<19?T('Safe, but catch those','Esa era para agarrarla'):T('Weak punch','Puño débil'),'punch'); return end(Math.max(14,s),s>=85?T('Punched miles away','Tremendo puñetazo'):s>=50?T('Punched clear','Despejaste de puños'):T('Weak punch','Puño débil'),'punch') }
  if(!j)return end(Math.max(4,18-Math.abs(this.x-this.goal)*.2),T('You never jumped','No saltaste'),'goal');
  const off=Math.abs(this.x-this.goal), dt=j.t+UP-this.arr, s=Math.max(8,15-(m.d-40)*.2); if(off>30)return end(s,this.x<this.goal?T('It dropped to your right','Cayó a tu derecha'):T('It dropped to your left','Cayó a tu izquierda'),'goal');
  end(s,dt<0?T('Jumped too early','Saltaste antes'):T('Jumped too late','Saltaste tarde'),'goal') },
after(rt,dt){ this.late+=dt },
draw(rt,c){ const V=rt.V,D=rt.Draw,t=rt.t+this.late,b=this.b;
  const sky=c.createLinearGradient(0,V.y0,0,330);sky.addColorStop(0,'#2d6fa5');sky.addColorStop(1,'#a9dbf6');c.fillStyle=sky;c.fillRect(V.x0,V.y0,V.x1-V.x0,360-V.y0);
  D.crowd(c,V.x0,V.y0,V.x1,72,rt.kit,rt.hype); D.crowd(c,V.x0,84,V.x1,424,rt.kit,rt.hype,.42); c.fillStyle='#dfeaf2';c.fillRect(V.x0,72,V.x1-V.x0,12); D.boards(c,V.x0,V.x1,424,18,rt); D.grass(c,V.x0,440,V.x1,V.y1,34);
  // the goal behind you
  c.fillStyle='rgba(255,255,255,.1)';c.fillRect(46,346,268,112);c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=1;c.beginPath();for(let x=46;x<=314;x+=14){c.moveTo(x,346);c.lineTo(x,458)}for(let y=346;y<=458;y+=14){c.moveTo(46,y);c.lineTo(314,y)}c.stroke();c.strokeStyle='#fff';c.lineWidth=7;c.lineCap='butt';c.lineJoin='miter';c.beginPath();c.moveTo(46,460);c.lineTo(46,346);c.lineTo(314,346);c.lineTo(314,460);c.stroke();c.lineWidth=4;c.beginPath();c.moveTo(V.x0,459);c.lineTo(V.x1,459);c.stroke();
  if(this.wind){ const s=Math.sign(this.wind); c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=3;c.lineCap='round';for(let n=0;n<6;n++){const x=((n*83+t*150*s)%440+440)%440-40,y=190+n*24;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+20*s,y-6,x+40*s,y);c.stroke()} }
  // where it drops: drawn for you at first, then only the shadow helps
  const guide=this.i===0?1:this.i===1?k01((b.u-.45)*4):0, live=!this.res; if(guide&&live&&rt.t>this.wait*.6){ c.globalAlpha=guide;c.fillStyle='rgba(246,180,14,.4)';c.strokeStyle='#ffd75e';c.lineWidth=4;c.beginPath();c.ellipse(this.goal,GND+3,32,9,0,0,7);c.fill();c.stroke();c.setLineDash([3,9]);c.lineWidth=3;c.beginPath();c.moveTo(this.goal,GND-8);c.lineTo(this.goal,CATCH+22);c.stroke();c.setLineDash([]);c.beginPath();c.arc(this.goal,CATCH,20,0,7);c.stroke();c.globalAlpha=1 }
  if(live&&b.u>0){ const h=k01((GND-b.y)/380);c.fillStyle='rgba(8,40,20,.5)';c.beginPath();c.ellipse(b.x,GND+3,20-h*8,6-h*2,0,0,7);c.fill() }
  const over=t-this.arr, hop=lag=>{const q=(over+.2-lag)/.26;return q>0&&q<2?52*(1-(q-1)**2):0};
  for(const m of this.men){ const y=m.near?hop(m.lag):0; D.stand(c,m.x,GND-6-y,1.04,m.us?rt.kit.c1:rt.rival.c1,m.us?rt.kit.c2:rt.rival.c2) }
  this.keeper(rt,c,t);
  let x=b.x,y=b.y; const s=this.x<this.goal?1:-1,l=this.late; const air=this.jump&&t-this.jump.t<UP*2; if(this.res==='hold'){x=this.x;y=air?this.handY(t)-4:GND-62}else if(this.res==='punch'){x=this.rx+s*l*190;y=this.ry-l*420+l*l*330}else if(this.res==='spill'){x=this.rx+s*l*70;y=Math.min(GND-6,this.ry+l*l*520)}else if(this.res==='goal'){x=this.rx+(180-this.rx)*k01(l*2.2);y=this.ry+(420-this.ry)*k01(l*2.2)}
  D.ball(c,x,y,11.5,t*9,0); if(this.res==='hold')this.gloves(c,this.x,y+4,air?7:11);
  if(live&&b.u>.05&&b.u<.9){ c.strokeStyle='rgba(255,255,255,.4)';c.lineWidth=5;c.lineCap='round';c.beginPath();for(let n=1;n<7;n++){const q=this.at(rt.t-n*.03);n>1?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y)}c.stroke() }
  if(this.crowd&&live)D.text(c,T('Crowded: flick up','Área llena: puños'),180,556,22,'#ff8f78');
  if(rt.t-this.soon<.6&&!this.thumb)D.text(c,T('Not yet, thumb down','Todavía no, apoyá'),180,250,22);
  if(this.thumb&&live){c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=3;c.beginPath();c.arc(this.q.x,this.q.y,20,0,7);c.stroke()} },
gloves(c,x,y,w){ for(const s of [-1,1]){c.fillStyle='#fff';c.strokeStyle='#17212b';c.lineWidth=1.5;c.beginPath();c.roundRect(x+s*w-6.5,y-9,13,17,6);c.fill();c.stroke();c.fillStyle='#e4573d';c.fillRect(x+s*w-5.5,y+4,11,3.5)} },
keeper(rt,c,t){ const x=this.x, hy=this.handY(t), up=TOP-hy, y=GND-up, on=!!this.jump&&t-this.jump.t<UP*2, punch=this.jump?.how==='punch', k=on?1:.0, run=this.thumb?Math.sin(this.step*9)*5:0;
  c.fillStyle='rgba(8,40,20,.4)';c.beginPath();c.ellipse(x+4,GND+3,24-up*.08,7,0,0,7);c.fill(); c.strokeStyle='#fff';c.lineWidth=3;if(!on){c.beginPath();c.ellipse(x,GND+3,30,9,0,0,7);c.stroke()}
  const limb=(x0,y0,x1,y1,w,col)=>{for(const [lw,cl] of [[w+3,'#17212b'],[w,col]]){c.strokeStyle=cl;c.lineWidth=lw;c.lineCap='round';c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke()}};
  limb(x-6,y-34,x-9,y-5-Math.max(0,run),8,'#24567c');limb(x+6,y-34,x+(on?12:9),y-(on?16:5)-Math.max(0,-run),8,'#24567c');
  const held=this.res==='hold'&&!on, hx=on?(punch?5:9):held?11:25, ay=on?hy+(punch?2:0):y-60; limb(x-14,y-72,x-hx-(on?2:0),ay+8,8,'#f6b40e');limb(x+14,y-72,x+hx+(on?2:0),ay+8,8,'#f6b40e');
  c.fillStyle='#f6b40e';c.strokeStyle='#17212b';c.lineWidth=1.5;c.beginPath();c.roundRect(x-18,y-80,36,48,9);c.fill();c.stroke();c.fillStyle='#d99400';c.fillRect(x+7,y-78,9,44);
  c.fillStyle='#b9764c';c.beginPath();c.arc(x,y-91,11.5,0,7);c.fill();c.fillStyle='#2a1a12';c.beginPath();c.arc(x,y-94,11.5,Math.PI,0);c.fill(); this.gloves(c,x,ay,hx) } } }
