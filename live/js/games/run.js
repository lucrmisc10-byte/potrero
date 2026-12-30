// Run in behind: thumb-stick your striker, stay level with the line until the pass is hit, then beat the marker to it.
Drills.run={ reps:3, hold:true, info:{ name:()=>T('Run','Desmarque'), short:()=>T('Beat the offside line','Ganale a la línea'),
  steps:()=>[T('Put your thumb anywhere and drag to steer your player.','Apoyá el dedo en cualquier lado y arrastrá para moverte.'),T('Stay behind the yellow line until the yellow ring closes. If the ring vanishes, it was a fake.','Quedate detrás de la línea amarilla hasta que se cierre el anillo amarillo. Si desaparece, era un amague.'),T('Then sprint to the yellow circle before the defender.','Después picá al círculo amarillo antes que el defensor.')],
  icon:'<path d="M4 32c8-2 10-10 18-12" stroke-dasharray="3 5"/><path d="M16 6h20"/><path d="m18 25 5-6-7-3"/><circle cx="31" cy="13" r="3.5" fill="#fff"/>' },
ready(rt){ return rt.sit===1?T('The pass comes from the wing, to the far side.','El pase viene de la banda, al otro lado.'):rt.sit===2?T('Counter! They play high, there is a lot of grass behind.','¡Contra! Juegan adelantados, hay mucho campo atrás.'):T('Thumb down. You are the player with the white ring.','Apoyá el dedo. Sos el del anillo blanco.') },
cue(rt){ if(this.hit)return T('Go! Get to the ball','¡Dale! Llegá a la pelota'); return this.me.y<this.line+4?T('Too far, get back behind the line','Muy adelantado, volvé'):this.kick-rt.t<.5?T('Pass coming…','Ahí viene el pase…'):T('Drag to stay just behind the line','Arrastrá y quedate detrás de la línea') },
bot(rt){ const m=this.me; let x=0,y; if(!rt.ghost.d)rt.press(180,480); if(!this.hit)y=U.clamp((this.line+(rt.mode==="demo"?28:16)-m.y)*3,-46,46); else{const dx=this.spot.x-m.x,dy=this.spot.y-m.y,l=Math.hypot(dx,dy)||1;x=l>10?dx/l*46:0;y=l>10?dy/l*46:0} const o=this.stick.o; rt.drag(o.x+x,o.y+y) },

start(rt,i){ const r=rt.rand,L=rt.level; this.me={x:180+r(-60,60),y:430,vx:0,vy:0}; this.base=r(300,345); this.amp=12+i*4+L*10; this.ph=r(0,6); this.w=1.5+i*.25+L*.6; this.pull=0;
  this.xs=[52,137,223,308].map(x=>x+r(-10,10)); this.kick=r(1.7,3)+i*.2; this.fake=i>=1&&(i>1||L>.3)?r(.7,this.kick-1):-9; this.trap=i>=3||(i>1&&L>.5);
  this.spot={x:r(60,300),y:r(118,178)}; this.from={x:180,y:566}; this.fly=.95;
  // from the wing, to the far side
  if(rt.sit===1){ const s=Math.random()<.5?-1:1; this.from={x:180+s*142,y:540}; this.spot={x:180-s*r(20,112),y:r(120,172)}; this.me.x=180-s*r(10,70) }
  // counter: a high line and a lot of grass behind it
  if(rt.sit===2){ this.base=r(372,398); this.me.y=486; this.spot.y=r(176,212); this.fly=1.2; this.kick+=.2; this.fake=-9 } this.b={...this.from}; this.hit=null; this.stick=null; this.def=null; this.now=0 },
get line(){ return this.base+Math.sin(this.now*this.w+this.ph)*this.amp+this.pull },
down(rt,p){ this.stick={o:p,q:p} }, move(rt,p){ if(this.stick){const s=this.stick;s.q=p;const dx=p.x-s.o.x,dy=p.y-s.o.y,l=Math.hypot(dx,dy);if(l>46)s.o={x:p.x-dx/l*46,y:p.y-dy/l*46}} }, up(){ this.stick=null },
update(rt,dt){ this.now=rt.t; const m=this.me,s=this.stick; let ax=0,ay=0; if(s){ax=(s.q.x-s.o.x)/38;ay=(s.q.y-s.o.y)/38;const l=Math.hypot(ax,ay);if(l>1){ax/=l;ay/=l}}
  const tx=ax*198,ty=ay*198,dx=tx-m.vx,dy=ty-m.vy,l=Math.hypot(dx,dy),a=560*dt; m.vx+=l>a?dx/l*a:dx; m.vy+=l>a?dy/l*a:dy; m.x=rt.clamp(m.x+m.vx*dt,16,344); m.y=rt.clamp(m.y+m.vy*dt,80,540); this.step=(this.step||0)+Math.hypot(m.vx,m.vy)*dt*.09;
  if(!this.hit){ if(this.trap&&rt.t>this.kick-.55)this.pull=Math.min(34,this.pull+110*dt);
    if(rt.t>=this.kick){ rt.Sound.kick(); this.hit={t:rt.t,line:this.line,gap:m.y-this.line}; let k=0;this.xs.forEach((x,i)=>{if(Math.abs(x-this.spot.x)<Math.abs(this.xs[k]-this.spot.x))k=i}); this.def={k,x:this.xs[k],y:this.line}; if(m.y<this.line-5)return rt.end(0,T('Offside','Posición adelantada'),m.x,m.y) } return }
  const t=rt.t-this.hit.t,k=Math.min(1,t/this.fly),d=this.def; this.b={x:this.from.x+(this.spot.x-this.from.x)*k,y:this.from.y+(this.spot.y-this.from.y)*k,z:Math.sin(k*Math.PI)*70};
  if(t>.32){const ex=this.spot.x-d.x,ey=this.spot.y-d.y,q=Math.hypot(ex,ey),v=(140+rt.level*18)*dt;if(q>v){d.x+=ex/q*v;d.y+=ey/q*v}else{d.x=this.spot.x;d.y=this.spot.y}}
  if(k<1)return; const mine=Math.hypot(m.x-this.spot.x,m.y-this.spot.y)<27, left=Math.hypot(d.x-this.spot.x,d.y-this.spot.y);
  if(mine){ const lead=left/(140+rt.level*18), s=52+48*rt.clamp(lead/.52,0,1); return rt.end(s,s>=85?T('Clean through','Mano a mano'):T('Got there first','Llegaste primero'),m.x,m.y) }
  if(left<14)rt.end(Math.max(5,30-Math.hypot(m.x-this.spot.x,m.y-this.spot.y)/5),T('Beaten to it','Te ganaron la posición'),d.x,d.y) },
draw(rt,c){ const V=rt.V,D=rt.Draw,m=this.me; if(rt.state==='ready')this.now=0; D.grass(c,V.x0,V.y0,V.x1,V.y1);
  c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=4;c.strokeRect(60,64,240,120);c.strokeRect(120,64,120,46);c.beginPath();c.moveTo(V.x0,64);c.lineTo(V.x1,64);c.stroke();c.fillStyle='#fff';c.fillRect(140,54,80,10);
  const y=this.hit?this.hit.line:this.line; c.fillStyle=this.hit?'rgba(255,255,255,.05)':'rgba(228,87,61,.2)';c.fillRect(V.x0,V.y0,V.x1-V.x0,y-V.y0);c.strokeStyle=this.hit?'rgba(255,255,255,.35)':'#ffd75e';c.lineWidth=3;c.setLineDash([10,8]);c.beginPath();c.moveTo(V.x0,y);c.lineTo(V.x1,y);c.stroke();c.setLineDash([]);
  if(this.hit){c.strokeStyle='#ffd75e';c.lineWidth=4;c.beginPath();c.arc(this.spot.x,this.spot.y,26,0,7);c.stroke()}
  this.xs.forEach((x,i)=>{const d=this.def?.k===i?this.def:{x,y}; D.man(c,d.x,d.y,this.def?.k===i?Math.atan2(this.spot.y-d.y,this.spot.x-d.x):Math.PI/2,rt.rival.c1,rt.rival.c2,this.def?.k===i?rt.t*14:0)});
  // passer: the ring closing is the tell, a ring that vanishes is a fake
  const f=this.from,left=this.kick-rt.t,fk=rt.t-this.fake; let ring=null; if(!this.hit){ if(left<.5)ring=left/.5; else if(fk>0&&fk<.28)ring=1-fk/.5 }
  D.man(c,f.x-4,f.y+22,Math.atan2(this.spot.y-f.y,this.spot.x-f.x),rt.kit.c1,rt.kit.c2,ring!=null?3:0); if(ring!=null){c.strokeStyle='#ffd75e';c.lineWidth=5;c.beginPath();c.arc(f.x,f.y+8,24+ring*34,0,7);c.stroke()}
  const a=Math.hypot(m.vx,m.vy)>20?Math.atan2(m.vy,m.vx):-Math.PI/2; c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.arc(m.x,m.y,25,0,7);c.stroke(); D.man(c,m.x,m.y,a,rt.kit.c1,rt.kit.c2,this.step||0);
  if(ring!=null){c.strokeStyle='#ffd75e';c.lineWidth=5;c.beginPath();c.arc(m.x,m.y,25+ring*34,0,7);c.stroke()} // the same ring on you: the thumb may be over the passer
  D.ball(c,this.b.x,this.b.y,9,rt.t*8,this.b.z||0);
  if(this.stick){const s=this.stick;c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=3;c.beginPath();c.arc(s.o.x,s.o.y,46,0,7);c.stroke();c.fillStyle='rgba(255,255,255,.6)';c.beginPath();c.arc(s.q.x,s.q.y,18,0,7);c.fill()} } };
