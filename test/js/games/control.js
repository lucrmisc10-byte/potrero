// First touch: press as the pass arrives, flick it into space away from the marker.
Drills.control={ reps:3, info:{ name:()=>T('Touch','Control'), short:()=>T('Kill the ball into space','Dormila hacia el espacio'),
  steps:()=>[T('A pass comes in and a white ring closes around you.','Viene un pase y un anillo blanco se cierra sobre vos.'),T('Press when the ring touches your player.','Tocá cuando el anillo llega a tu jugador.'),T('Flick straight away to the yellow space. Short flick, soft touch.','Deslizá enseguida hacia el espacio amarillo. Corto es suave.')],
  icon:'<circle cx="20" cy="20" r="14" stroke-dasharray="4 4"/><circle cx="20" cy="20" r="6" fill="#fff"/><path d="m26 14 9-9m0 7V5h-7"/>' },
ready(rt){ return rt.sit===1?T('A long ball drops from behind you. Kill it.','Cae un pelotazo desde atrás. Dormila.'):rt.sit===2?T('A marker is on your back. A short, soft touch.','Tenés la marca encima. Un toque corto y suave.'):T('A pass is coming. Watch the ring.','Viene el pase. Mirá el anillo.') },
cue(rt){ if(this.out)return ''; if(this.touch)return T('Flick to the yellow space','Deslizá al espacio amarillo'); const l=this.arr-rt.t; return l>.22?T('Wait for the ring','Esperá el anillo'):T('Press now!','¡Tocá ya!') },
bot(rt){ const s=this.S,dx=(s.x-180)/1.6,dy=(s.y-370)/1.6; if(!this.touch){ if(rt.t>=this.arr-.012)rt.press(180,370); return } if(this.out)return; const k=Math.min(1,(rt.t-this.touch.t)/.15); rt.drag(180+dx*k,370+dy*k); if(k>=1)rt.release() },

start(rt,i){ const r=rt.rand,L=rt.level; this.P={x:180,y:370}; const long=rt.sit===1, back=rt.sit===2, a=long?r(.5,2.64):r(-2.75,-.4); this.long=long; this.in={x:-Math.cos(a),y:-Math.sin(a)}; this.D=430;
  this.T=1.3-.07*i-.25*L; this.wait=r(.25,.9); this.bend=i>1&&!long?r(-60,60):0; if(long)this.T+=.18;
  const b=a+Math.PI+r(-1.25,1.25), d=back?r(72,104):r(88,145); this.S={x:rt.clamp(180+Math.cos(b)*d,45,315),y:rt.clamp(370+Math.sin(b)*d,150,545)};
  const s=Math.atan2(this.S.y-370,this.S.x-180), m=s+Math.PI+r(-.7,.7); const md=back?92:170; this.M={x:180+Math.cos(m)*md,y:370+Math.sin(m)*md,a:m+Math.PI};
  this.show=Math.min(.62,.05+i*.11+L*.15); this.touch=null; this.out=null; this.lock=0; this.b=this.pos(0) },
pos(u){ const k=this.D*(1-u), s=Math.sin(Math.PI*rtClamp(u))*this.bend; return {x:this.P.x-this.in.x*k-this.in.y*s,y:this.P.y-this.in.y*k+this.in.x*s} },
get arr(){ return this.wait+this.T },
down(rt,p){ if(this.touch||this.out||rt.t<this.lock)return; const e=rt.t-this.arr; if(e<-.26){ this.lock=rt.t+.22; this.early=rt.t; rt.Sound.tone(200,.06,'square',.03); return }
  this.touch={p,q:p,e,t:rt.t}; rt.Sound.kick(); rt.Sound.buzz(12) },
move(rt,p){ if(this.touch&&!this.out)this.touch.q=p },
up(rt,p){ if(this.touch&&!this.out){this.touch.q=p;this.release(rt)} },
release(rt){ const t=this.touch,dx=t.q.x-t.p.x,dy=t.q.y-t.p.y,l=Math.hypot(dx,dy),k=Math.min(l*1.6,230)/(l||1); const late=Math.abs(t.e)<.035?0:t.e-Math.sign(t.e)*.035;
  this.out={t:rt.t,from:{...this.P},to:{x:this.P.x+dx*k+this.in.x*late*330,y:this.P.y+dy*k+this.in.y*late*330},hold:rt.t-t.t,late} },
update(rt,dt){ const u=(rt.t-this.wait)/this.T;
  if(u>this.show){const d=Math.hypot(this.P.x-this.M.x,this.P.y-this.M.y); if(d>44){this.M.x+=(this.P.x-this.M.x)/d*95*dt;this.M.y+=(this.P.y-this.M.y)/d*95*dt}}
  if(!this.touch){ this.b=this.pos(Math.max(0,Math.min(u,1.35))); if(rt.t-this.arr>.17)rt.end(0,T('Missed it','Se te fue'),this.b.x,this.b.y); return }
  if(!this.out){ this.b={x:this.P.x,y:this.P.y-14}; if(rt.t-this.touch.t>.5)this.release(rt); return }
  const o=this.out,k=Math.min(1,(rt.t-o.t)/.34),e=1-(1-k)**2; this.b={x:o.from.x+(o.to.x-o.from.x)*e,y:o.from.y+(o.to.y-o.from.y)*e};
  if(k>=1){ const d=Math.hypot(o.to.x-this.S.x,o.to.y-this.S.y); let s=100*(1-(d-9)/82)-Math.max(0,o.hold-.24)*90; s=Math.min(100,s);
    rt.end(s, s>=85?T('Silk','Una seda'):s>=50?T('Under control','Controlada'):o.late<-.03?T('Too early','Muy temprano'):o.late>.03?T('Too late','Muy tarde'):T('Too loose','Se fue larga'),this.S.x,this.S.y) } },
draw(rt,c){ const V=rt.V,D=rt.Draw,u=(rt.t-this.wait)/this.T; D.grass(c,V.x0,V.y0,V.x1,V.y1);
  c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=4;c.beginPath();c.arc(180,V.y0,110,0,Math.PI);c.stroke();
  if(u>this.show||this.touch){ c.fillStyle='rgba(246,180,14,.35)';c.strokeStyle='#ffd75e';c.lineWidth=4;c.beginPath();c.arc(this.S.x,this.S.y,34,0,7);c.fill();c.stroke();c.fillStyle='#ffd75e';c.beginPath();c.arc(this.S.x,this.S.y,6,0,7);c.fill();
    D.man(c,this.M.x,this.M.y,this.M.a,rt.rival.c1,rt.rival.c2,rt.t*14) }
  const ring=Math.max(0,this.arr-rt.t); if(!this.touch){ c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=3;c.beginPath();c.arc(this.P.x,this.P.y,27,0,7);c.stroke(); if(u>0){c.globalAlpha=1-rt.level*.6;c.strokeStyle=ring<.05?'#ffd75e':'#fff';c.lineWidth=5;c.beginPath();c.arc(this.P.x,this.P.y,27+ring*130,0,7);c.stroke();c.globalAlpha=1} }
  D.man(c,this.P.x,this.P.y,Math.atan2(-this.in.y,-this.in.x),rt.kit.c1,rt.kit.c2,0);
  if(this.touch&&!this.out){const t=this.touch,dx=(t.q.x-t.p.x)*1.6,dy=(t.q.y-t.p.y)*1.6;c.strokeStyle='#fff';c.lineWidth=6;c.lineCap='round';c.setLineDash([2,12]);c.beginPath();c.moveTo(this.P.x,this.P.y);c.lineTo(this.P.x+dx,this.P.y+dy);c.stroke();c.setLineDash([])}
  D.ball(c,this.b.x,this.b.y,10,rt.t*9,this.touch?0:Math.max(0,Math.sin(Math.max(0,Math.min(1,u))*Math.PI))*(this.long?62:16));
  if(this.early&&rt.t-this.early<.35)D.text(c,T('Wait for it','Esperala'),180,455,22) } };
function rtClamp(u){return Math.max(0,Math.min(1,u))}
