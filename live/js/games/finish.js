// Finishing: swipe the ball. Direction aims, speed is power AND height, a curved swipe bends it.
{ const GL=50,GR=310,BAR=128,GND=236;
Drills.finish={ late:true, reps:3, info:{ name:()=>T('Finish','Definición'), short:()=>T('Pick your corner','Elegí el palo'),
  steps:()=>[T('Put your finger on the ball and swipe towards a corner of the goal.','Poné el dedo en la pelota y deslizá hacia un palo.'),T('A faster swipe is harder and higher. Too fast goes over the bar.','Más rápido sale más fuerte y más alto. Si te pasás, se va por arriba.'),T('Curve your swipe to bend the shot. It bends more towards the natural side of your strong foot.','Curvá el dedo para darle comba. Tu pie hábil curva mejor hacia su lado natural.')],
  icon:'<path d="M5 26V8h30v18"/><path d="M12 8v18M20 8v18M28 8v18M5 17h30" stroke-width="1"/><circle cx="29" cy="13" r="4" fill="#fff"/>' },
ready(rt){ return this.pen?T('Penalty. The keeper dances: go where they are not.','Penal. El arquero baila: pateá donde no está.'):this.free?T('Free kick. Go round the wall, or over it.','Tiro libre. Por al lado de la barrera, o por arriba.'):this.roll?T('The ball will roll across. Strike it as it passes.','La pelota viene rodando. Pegale cuando pasa.'):T('Swipe from the ball, away from the keeper.','Deslizá desde la pelota, lejos del arquero.') },
cue(rt){ return this.shot?'':this.path?T('Swipe to the corner','Deslizá al palo'):T('Finger on the ball','Dedo en la pelota') },
bot(rt){ if(this.shot)return; if(!rt.ghost.d){ const open=Math.abs(this.kx-180)>14, late=this.lim-.55; if(rt.t>.7&&(open||rt.t>late)){ let s=this.kx>180?-1:1; const x0=this.b.x, cross=a=>this.wall&&Math.abs(x0+(a-x0)*(474-this.wall.y)/(474-GND)-this.wall.x)<34+(this.wall.n-1)*17; if(cross(180+s*106)&&!cross(180-s*106))s=-s; this.o={x:x0,y:this.b.y,a:180+s*106,t:rt.t}; rt.press(this.b.x,this.b.y) } return }
  const o=this.o,H=175,dx=(o.a-o.x)/(o.y-GND)*H,k=(rt.t-o.t)/.125; if(k<1)rt.drag(o.x+dx*k,o.y-H*k); else rt.release(o.x+dx,o.y-H) },

start(rt,i){ const r=rt.rand,side=Math.random()<.5?-1:1; this.free=rt.sit===1; this.pen=rt.sit===2; this.roll=!rt.sit&&i>=2; this.v=this.roll?-side*(62+i*9+rt.level*30):0; this.b={x:this.roll?180+side*130:180+r(-70,70)*(i?1:.3),y:474,z:0};
  this.kx=180; this.ph=r(0,6); this.lim=(this.roll?3.1:2.9)-i*.12-rt.level*.5; this.path=null; this.shot=null; this.dive=0; this.wall=!rt.sit&&i>=3?{x:180+r(-34,34),y:372,n:1}:null; this.kc=180; this.amp=26+i*5;
    // free kick: three in the wall cover one side and the keeper minds the other. Penalty: from the spot, he dances along the whole line
    if(this.free){ this.b.x=180+side*r(20,46); this.wall={x:this.b.x-side*r(38,50),y:380,n:3}; this.kc=180-side*(12-i*3); this.amp=12+i*3; this.lim+=.7 }
    if(this.pen){ this.b.x=180; this.amp=40+i*6; this.lim+=.3 } },
down(rt,p){ if(this.shot)return; if(Math.hypot(p.x-this.b.x,p.y-this.b.y)<62)this.path=[p]; else this.miss=rt.t },
move(rt,p){ if(this.path&&!this.shot)this.path.push(p) },
up(rt,p){ if(!this.path||this.shot)return; const a=this.path; this.path=null; a.push(p); const s=a[0],dx=p.x-s.x,dy=p.y-s.y,l=Math.hypot(dx,dy); if(dy>-28)return;
  let bend=0; for(const q of a){const o=((q.x-s.x)*dy-(q.y-s.y)*dx)/l; if(Math.abs(o)>Math.abs(bend))bend=o} bend=rt.clamp(-bend/l,-.38,.38); bend*=rt.bend(-bend); if(Math.abs(bend)<.035)bend=0;
  const dur=Math.max(.03,p.t-s.t), pw=Math.min(1.25,Math.max(0,(l/dur-150)/2100)**.75);
  this.fire(rt,this.b.x+dx/-dy*(this.b.y-GND),pw,bend) },
// aim: x where it crosses the line, pw 0-1.25, bend -0.38..0.38: + when the finger bowed to the right, and the ball takes the same path
fire(rt,aim,pw,bend){ this.shot={t:rt.t,x0:this.b.x,y0:this.b.y,aim,pw,bulge:bend*300,h:8+pw*108,T:.86-.4*Math.min(1,pw)}; rt.Sound.kick(); rt.Sound.buzz(18) },
at(u){ const s=this.shot; return {x:s.x0+(s.aim-s.x0)*u+Math.sin(u*Math.PI)*s.bulge, y:s.y0+(GND-s.y0)*u, z:s.h*Math.sin(u*Math.PI/2)} },
update(rt,dt){ const s=this.shot,L=rt.level;
  if(!s){ this.kx=this.kc+Math.sin(rt.t*(1.7+L)+this.ph)*this.amp; this.b.x+=this.v*dt; if(rt.t>this.lim)rt.end(0,T('Closed down','Te taparon'),this.b.x,this.b.y-60); return }
  const u=Math.min(1,(rt.t-s.t)/s.T), p=this.at(u); this.b=p;
  if(this.wall&&!s.past&&p.y<=this.wall.y){ s.past=true; if(Math.abs(p.x-this.wall.x)<22+(this.wall.n-1)*17&&p.z<62){ rt.end(8,this.free?T('Into the wall','En la barrera'):T('Blocked','Rebotó en el defensor'),p.x,p.y); return } }
  const see=.26-.02*L; if(rt.t-s.t>see){ // the keeper reads the first direction, so bend sends them the wrong way
    const read=s.aim+s.bulge*2.1*(1-u)**1.2, v=(214+16*L)*dt, d=rt.clamp(read,GL+18,GR-18)-this.kx; this.kx+=rt.clamp(d,-v,v); this.dive=rt.clamp(this.dive+Math.sign(d)*dt*(Math.abs(d)>8?6:0),-1,1) }
  if(u>=1){ const x=p.x,h=p.z,dx=Math.abs(x-this.kx);
    if((x>GL-7&&x<GL+5||x>GR-5&&x<GR+7)&&h<108||x>GL&&x<GR&&h>=101&&h<108){ rt.Sound.tone(900,.4,'triangle',.2); return rt.end(38,T('Off the post','Palo'),x,220) }
    if(x<GL||x>GR)return rt.end(Math.max(0,18-Math.min(Math.abs(x-GL),Math.abs(x-GR))/4),T('Wide','Afuera'),x,220);
    if(h>=108)return rt.end(8,T('Over the bar','A la tribuna'),x,150);
    if(dx<(h<76?33:17))return rt.end(16,T('Saved','Atajó el arquero'),x,220);
    s.goal=true; const corner=rt.clamp((Math.abs(x-180)-35)/72,0,1); rt.end(50+42*corner+10*h/100,corner>.85&&h>62?T('Top corner','Al ángulo'):T('Goal','Gol'),x,220) } },
after(rt,dt){ if(this.shot?.goal)this.b={...this.b,z:Math.max(0,this.b.z-160*dt)} },
draw(rt,c){ const V=rt.V,D=rt.Draw;
  const g=c.createLinearGradient(0,V.y0,0,GND);g.addColorStop(0,'#2d5f8f');g.addColorStop(1,'#7cc3ee');c.fillStyle=g;c.fillRect(V.x0,V.y0,V.x1-V.x0,GND-V.y0);
  D.crowd(c,V.x0,V.y0,V.x1,212,rt.kit,rt.hype); D.boards(c,V.x0,V.x1,212,24,rt);
  D.grass(c,V.x0,GND,V.x1,V.y1,44); c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=4;c.beginPath();c.moveTo(V.x0,GND);c.lineTo(V.x1,GND);c.moveTo(20,GND);c.lineTo(-14,300);c.lineTo(374,300);c.lineTo(340,GND);c.stroke();
  c.fillStyle='rgba(255,255,255,.12)';c.fillRect(GL,BAR,GR-GL,GND-BAR);c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=1;c.beginPath();for(let x=GL;x<=GR;x+=13){c.moveTo(x,BAR);c.lineTo(x,GND)}for(let y=BAR;y<=GND;y+=12){c.moveTo(GL,y);c.lineTo(GR,y)}c.stroke();
  const inNet=this.shot&&(rt.state==='after')&&this.shot.goal; if(inNet)this.ballAt(rt,c);
  // keeper
  c.save();c.translate(this.kx,GND);c.fillStyle='rgba(8,40,20,.35)';c.beginPath();c.ellipse(0,2,26,5,0,0,7);c.fill();c.rotate(this.dive*.95);
  c.fillStyle='#17212b';c.fillRect(-9,-24,7,24);c.fillRect(2,-24,7,24);c.fillStyle='#f6b40e';c.beginPath();c.roundRect(-13,-56,26,34,7);c.fill();c.fillStyle='#d99400';c.fillRect(5,-54,8,30);c.strokeStyle='#f6b40e';c.lineWidth=8;c.lineCap='round';const up=Math.abs(this.dive);c.beginPath();c.moveTo(-10,-50);c.lineTo(-27+up*12,-48-up*28);c.moveTo(10,-50);c.lineTo(27-up*12,-48-up*28);c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(-28+up*12,-49-up*29,5.5,0,7);c.arc(28-up*12,-49-up*29,5.5,0,7);c.fill();c.fillStyle='#b9764c';c.beginPath();c.arc(0,-65,9,0,7);c.fill();c.fillStyle='#2a1a12';c.beginPath();c.arc(0,-68,9,Math.PI,0);c.fill();c.restore();
  c.strokeStyle='#fff';c.lineWidth=8;c.lineCap='butt';c.lineJoin='miter';c.beginPath();c.moveTo(GL,GND+2);c.lineTo(GL,BAR);c.lineTo(GR,BAR);c.lineTo(GR,GND+2);c.stroke();c.strokeStyle='rgba(20,50,80,.25)';c.lineWidth=2;c.beginPath();c.moveTo(GL+3,GND);c.lineTo(GL+3,BAR+3);c.lineTo(GR+3,BAR+3);c.stroke();
  const behind=this.b.y<(this.wall?.y??0); if(behind&&!inNet)this.ballAt(rt,c);
  if(this.wall)for(let j=0;j<this.wall.n;j++){const w={x:this.wall.x+(j-(this.wall.n-1)/2)*34,y:this.wall.y};c.fillStyle='rgba(8,40,20,.35)';c.beginPath();c.ellipse(w.x+5,w.y+2,22,6,0,0,7);c.fill();c.fillStyle='#17212b';c.fillRect(w.x-10,w.y-30,8,30);c.fillRect(w.x+2,w.y-30,8,30);c.fillStyle=rt.rival.c1;c.beginPath();c.roundRect(w.x-17,w.y-74,34,46,8);c.fill();c.fillStyle=rt.rival.c2;c.fillRect(w.x-4,w.y-74,8,46);c.strokeStyle='#17212b';c.lineWidth=1.5;c.beginPath();c.roundRect(w.x-17,w.y-74,34,46,8);c.stroke();c.fillStyle='#b9764c';c.beginPath();c.arc(w.x,w.y-84,11,0,7);c.fill();c.fillStyle='#2a1a12';c.beginPath();c.arc(w.x,w.y-87,11,Math.PI,0);c.fill()}
  if(this.path){c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=7;c.lineCap='round';c.lineJoin='round';c.beginPath();this.path.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke()}
  if(!behind&&!inNet)this.ballAt(rt,c);
  if(!this.shot&&rt.state==='live'){const k=Math.max(0,1-rt.t/this.lim);c.fillStyle='rgba(14,42,61,.55)';c.beginPath();c.roundRect(90,548,180,12,6);c.fill();c.fillStyle=k<.3?'#ff8f78':'#fff';c.beginPath();c.roundRect(90,548,180*k,12,6);c.fill();D.text(c,T('Time','Tiempo'),180,578,16); if(this.miss&&rt.t-this.miss<.4)D.text(c,T('Swipe from the ball','Arrancá desde la pelota'),180,420,20)}
  else if(this.shot){ // power meter: past the red mark it goes over
    c.fillStyle="rgba(14,42,61,.55)";c.beginPath();c.roundRect(90,548,180,12,6);c.fill();c.fillStyle="#e4573d";c.fillRect(257,548,13,12);c.fillStyle="#ffd75e";c.fillRect(90+Math.min(1,this.shot.pw)*174,543,6,22);D.text(c,T("Power","Potencia"),180,578,16)} },
ballAt(rt,c){ const b=this.b,u=(474-b.y)/(474-GND); rt.Draw.ball(c,b.x,b.y,18-u*9.5,(this.shot?rt.t*20:b.x*.06),b.z) } } }
