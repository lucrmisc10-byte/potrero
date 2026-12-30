// You are the keeper, seen from behind the net. Swipe: the gloves fly the way the finger goes, and as far.
// Keep the finger down and the gloves keep following it, which is what saves a deflected shot.
{ const L0=32,R0=328,BAR=196,GND=470, CH={x:180,y:372}, SX=180,SY=262, REACH=158, GAIN=1.35, HAND=440, AIR=.8;
const k01=u=>Math.max(0,Math.min(1,u)), mix=(a,b,u)=>a+(b-a)*u;
const near=u=>{ const s=1/(1+4.5*(1-u)*.24), s0=1/2.08; return .5*u+.5*(s-s0)/(1-s0) };   // the ball seems to speed up as it comes at you
Drills.saves={ reps:3, hold:true, info:{ name:()=>T('Saves','Atajadas'), short:()=>T('Fly to the ball','Volá a la pelota'),
  steps:()=>[T('You are the keeper. Watch the shooter until they hit the ball.','Sos el arquero. Mirá al que patea hasta que le pega.'),T('Swipe towards the ball. A longer swipe is a longer dive.','Deslizá hacia la pelota. Cuanto más largo, más te estirás.'),T('Gloves right on the ball holds it, near it parries. Keep your finger down to correct.','Guantes justo en la pelota: la agarrás. Cerca: la desviás. Dejá el dedo apoyado para corregir.')],
  icon:'<path d="M5 34V7h30v27"/><path d="M13 24v-8a2 2 0 0 1 4 0v-2a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v3a2 2 0 0 1 3 1v5c0 5-3 8-7 8s-8-3-8-8Z" fill="#fff" stroke-width="2"/>' },
ready(){ return this.pen?T('Penalty! Hold your nerve, then fly.','¡Penal! Aguantá y volá.'):this.wall?T('Free kick over the wall. It comes with a bend.','Tiro libre por arriba de la barrera. Viene con comba.'):[T('Wait for the shot, then swipe to where it is going.','Esperá el remate y deslizá hacia donde va.'),T('Low or high, short or long: match your swipe.','Abajo o arriba, corto o largo: medí el dedo.'),T('Quicker shot. Read the ball, not the run-up.','Remate más rápido. Mirá la pelota, no la carrera.'),T('This one bends. Wait, then go.','Esta viene con comba. Esperá y salí.'),T('It may hit a defender. Keep your finger down and correct.','Puede pegar en un defensor. Dejá el dedo y corregí.')][this.i] },
cue(rt){ if(rt.t<this.hit)return T('Wait for the shot…','Esperá el remate…'); return this.dive?T('Keep it on the ball','Llevalo a la pelota'):T('Swipe to the yellow ring!','¡Deslizá al anillo amarillo!') },
bot(rt){ const t=rt.t-this.hit; if(t<.24)return; if(!this.bo){ this.bt=rt.t; if(rt.ghost.d)this.bo={x:rt.ghost.x,y:rt.ghost.y}; else{ this.bo={x:180,y:510}; rt.press(180,510); return } }
  const g=this.def&&t<this.defAt+.1?this.fake:this.goal, k=k01((rt.t-this.bt)/.1); rt.drag(this.bo.x+(g.x-CH.x)/GAIN*k,this.bo.y+(g.y-CH.y)/GAIN*k) },

// somewhere in the goal that a full stretch can reach, never straight at you
spotFor(rt,side){ const r=rt.rand; for(let n=0;n<40;n++){ const x=180+side*r(35,132),y=r(BAR+22,GND-16),d=Math.hypot(x-CH.x,y-CH.y); if(d>72+this.i*6&&d<REACH-8)return {x,y} } return {x:180+side*95,y:300} },
start(rt,i){ const r=rt.rand,L=rt.level; this.i=i; const side=Math.random()<.5?-1:1; this.hit=r(1.15,1.75); this.goal=this.spotFor(rt,side); this.bulge=i===3||i===4&&L>.5&&Math.random()<.4?-side*r(44,62):0;
  this.pen=rt.sit===1; this.wall=rt.sit===2; if(this.pen){ this.bulge=0; for(let n=0;n<40&&Math.abs(this.goal.x-180)<78;n++)this.goal=this.spotFor(rt,side) } if(this.wall)this.bulge=-side*r(26,40+i*5);
  this.def=!rt.sit&&i===4&&!this.bulge; this.defAt=.3; this.T=(this.pen?.96-.05*i:this.wall?1.12-.05*i:[1,.88,.78,.86,1.06][i])-.1*L; if(this.def){ this.fake=this.goal; for(let n=0;n<60;n++){ this.goal=this.spotFor(rt,Math.random()<.5?-1:1); const d=Math.hypot(this.goal.x-this.fake.x,this.goal.y-this.fake.y); if(d>75&&d<165)break } }   // far enough to matter, near enough to change your mind
  this.h={...CH}; this.dive=null; this.o=null; this.p=null; this.last=null; this.up1=false; this.bo=null; this.trail=[]; this.early=false; this.res=null; this.late=0; this.lead=side },
ballAt(t){ const u=k01(t/this.T),ud=this.defAt/this.T,g=near(u); let x,y;
  if(this.def){ const gd=near(ud),a={x:mix(SX,this.fake.x,gd),y:mix(SY,this.fake.y,gd)}; if(u<=ud){x=mix(SX,this.fake.x,g);y=mix(SY,this.fake.y,g)}else{const k=(g-gd)/(1-gd);x=mix(a.x,this.goal.x,k);y=mix(a.y,this.goal.y,k)} }
  else{ x=mix(SX,this.goal.x,g)+Math.sin(Math.PI*u)*this.bulge; y=mix(SY,this.goal.y,g)-Math.sin(Math.PI*u)*14 }
  return {x,y,r:mix(4.2,16,g),u,g} },
down(rt,p){ if(this.dive&&this.up1)return; this.o=p; this.p=p; this.trail=[p] },
move(rt,p){ if(!this.o)return; this.p=p; if(!this.dive){ const a=this.trail, before=rt.t<this.hit-.04;   // before the shot only a real swipe counts, a thumb settling down does not
    a.push(p); while(a.length>2&&p.t-a[0].t>(before?.1:.3))a.shift(); if(Math.hypot(p.x-a[0].x,p.y-a[0].y)>(before?40:24)){ this.o=a[0]; this.go(rt) } } },
up(rt,p){ if(!this.o)return; this.move(rt,p); this.last=this.want(); this.o=null; if(this.dive)this.up1=true },
go(rt){ this.dive={t:rt.t}; rt.Sound.noise(.22,.14,1300); rt.Sound.buzz(12);
  if(rt.t<this.hit-.04){ this.early=true; const g=this.want(); this.goal={x:U.clamp(180-Math.sign(g.x-180||1)*118,L0+16,R0-16),y:this.goal.y>400?this.goal.y:300}; this.def=false; this.bulge=0; this.lead=-Math.sign(g.x-180||1) } },
// where the finger is sending the gloves
want(){ if(!this.o)return this.last||CH; let dx=(this.p.x-this.o.x)*GAIN,dy=(this.p.y-this.o.y)*GAIN; const l=Math.hypot(dx,dy),k=l>REACH?REACH/l:1; return {x:CH.x+dx*k,y:Math.min(GND-6,CH.y+dy*k)} },
update(rt,dt){ const t=rt.t-this.hit;
  if(t>=0&&!this.kicked){ this.kicked=true; rt.Sound.kick() } if(t<0)this.kicked=false;
  if(this.def&&t>=this.defAt&&!this.bang){ this.bang=true; rt.Sound.tone(260,.08,'square',.08) } if(t<0)this.bang=false;
  if(this.dive){ const air=rt.t-this.dive.t,w=this.want(),h=this.h; if(air<AIR){ const dx=w.x-h.x,dy=w.y-h.y,l=Math.hypot(dx,dy),s=HAND*dt; if(l>s){h.x+=dx/l*s;h.y+=dy/l*s}else{h.x=w.x;h.y=w.y} } else h.y=Math.min(GND-6,h.y+330*dt) }
  if(t<this.T)return; const g=this.goal,h=this.h,d=Math.hypot(g.x-h.x,g.y-h.y),w=this.dive?this.want():CH,aim=Math.hypot(g.x-w.x,g.y-w.y),end=(s,l,res)=>{this.res=res;rt.end(s,l,g.x,g.y-30)};
  if(this.dive&&d<=52){ rt.Sound.kick(); const s=100-Math.max(0,d-6)*(1.8+.5*rt.level); if(d<=17)return end(s,T('Held it','La embolsaste'),'hold'); if(d<=40)return end(s,s>=62?T('Good parry','Buen manotazo'):T('Parried away','La sacaste'),'parry'); return end(Math.min(s,38),T('Fingertips, onto the post','Con las uñas, al palo'),'parry') }
  if(!this.dive)return end(4,T('You never dived','No te tiraste'),'goal');
  if(this.early)return end(9,T('You went too early','Te tiraste antes'),'goal');
  const s=U.clamp(20-(d-52)*.25,5,20); if(aim<=46)return end(s,rt.t-this.dive.t>AIR?T('You landed too soon','Caíste antes'):T('Right way, too late','Bien elegido, pero tarde'),'goal');
  const len=Math.hypot(w.x-CH.x,w.y-CH.y),need=Math.hypot(g.x-CH.x,g.y-CH.y),dot=((w.x-CH.x)*(g.x-CH.x)+(w.y-CH.y)*(g.y-CH.y))/(len*need||1);
  end(s,dot<.45?T('Wrong way','Para el otro lado'):dot>.9?(len<need?T('Not far enough','Te faltó estirarte'):T('Dived past it','Te pasaste')):(w.y>g.y?T('Over your gloves','Te pasó por arriba'):T('Under your gloves','Te pasó por abajo')),'goal') },
after(rt,dt){ this.late+=dt; if(this.dive&&this.late>.12)this.h.y=Math.min(GND-6,this.h.y+260*dt) },
draw(rt,c){ const V=rt.V,D=rt.Draw,t=rt.t-this.hit;
  // far stand, pitch and box lines
  const sky=c.createLinearGradient(0,V.y0,0,170);sky.addColorStop(0,'#2d5f8f');sky.addColorStop(1,'#7cc3ee');c.fillStyle=sky;c.fillRect(V.x0,V.y0,V.x1-V.x0,212-V.y0);
  D.crowd(c,V.x0,V.y0,V.x1,200,rt.kit,rt.hype); D.boards(c,V.x0,V.x1,200,16,rt);
  c.fillStyle='#48a657';c.fillRect(V.x0,216,V.x1-V.x0,V.y1-216);c.fillStyle='#3f9a4d'; for(const [a,b] of [[226,240],[258,282],[312,352],[402,470],[556,680]])c.fillRect(V.x0,a,V.x1-V.x0,b-a);
  c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=3;c.beginPath();c.moveTo(-30,GND);c.lineTo(62,276);c.lineTo(298,276);c.lineTo(390,GND);c.stroke();c.lineWidth=5;c.beginPath();c.moveTo(V.x0,GND);c.lineTo(V.x1,GND);c.stroke();
  // shooter: runs up, then strikes. The hips open a touch towards the real side
  const run=k01(1+t/.75), sx=SX-this.lead*(1-run)*34-this.lead*6, sy=SY-(1-run)*16, sw=t>-.13&&t<.2; c.save();c.translate(sx,sy);c.rotate(this.lead*.07*run*(sw?1.6:1));D.stand(c,0,0,.52,rt.rival.c1,rt.rival.c2);if(sw){c.strokeStyle='#17212b';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(3,-15);c.lineTo(3+this.lead*(t>0?11:-9),t>0?-7:-10);c.stroke()}c.restore();
  if(this.wall)for(const o of [-30,-6,18])D.stand(c,180+this.lead*20+o,304-(t>0&&t<.5?Math.sin(t*2*Math.PI)*12:0),.6,rt.kit.c1,rt.kit.c2);
  if(this.pen){ c.fillStyle='#fff';c.beginPath();c.ellipse(SX,SY+8,4,2,0,0,7);c.fill() }
  if(this.i===4&&!rt.sit){ const b=this.def?this.ballAt(this.defAt):{x:180+this.lead*44,y:300}; D.stand(c,b.x+(this.def?0:14),Math.max(b.y+26,296),.72,rt.kit.c1,rt.kit.c2) }
  const b=t<0?{x:SX,y:SY+2,r:4.6,g:0,u:0}:this.ballAt(t), inHands=this.res==='hold', gone=this.res&&!inHands, far=b.u<.86;
  // a ring where it will cross: always on the first shot, later only at the last moment
  if(t>=0&&!this.res){ const from=this.i===0?0:this.i===1?.2:9; if(b.u>=from&&!(this.def&&t<this.defAt)){const g=this.goal,k=1-b.u;c.fillStyle='rgba(246,180,14,.22)';c.strokeStyle='#ffd75e';c.lineWidth=4;c.beginPath();c.arc(g.x,g.y,18+k*24,0,7);c.fill();c.stroke()} }
  const drawBall=()=>{ let x=b.x,y=b.y,r=b.r; if(this.res==='goal'){y=Math.min(GND+16,y+this.late*this.late*520);r+=Math.min(4,this.late*20)}else if(this.res==='parry'){const s=x<180?-1:1;x+=s*this.late*230;y-=this.late*120-this.late*this.late*330;r=Math.max(9,r-this.late*7)}else if(inHands){x=this.h.x;y=this.h.y-4}
    c.fillStyle='rgba(8,40,20,.3)';c.beginPath();c.ellipse(x,Math.max(y+4,mix(SY+5,GND+6,b.g)),r*.95,r*.3,0,0,7);c.fill(); if(t>0&&!this.res)for(let n=3;n>0;n--){const q=this.ballAt(Math.max(0,t-n*.035));c.fillStyle=`rgba(255,255,255,${.3-n*.07})`;c.beginPath();c.arc(q.x,q.y,q.r*.85,0,7);c.fill()}
    c.save();c.translate(x,y);c.rotate(rt.t*(this.bulge?16:8));c.fillStyle='#fff';c.beginPath();c.arc(0,0,r,0,7);c.fill();c.clip();c.fillStyle='#17212b';for(let i=0;i<5;i++){const a=i*1.2566;c.beginPath();c.arc(Math.cos(a)*r*.92,Math.sin(a)*r*.92,r*.3,0,7);c.fill()}c.beginPath();c.arc(0,0,r*.34,0,7);c.fill();c.restore();c.strokeStyle='rgba(10,30,40,.6)';c.lineWidth=1;c.beginPath();c.arc(x,y,r,0,7);c.stroke() };
  // goal frame
  const frame=()=>{ c.strokeStyle='#fff';c.lineWidth=9;c.lineCap='butt';c.lineJoin='miter';c.beginPath();c.moveTo(L0-5,GND+4);c.lineTo(L0-5,BAR-5);c.lineTo(R0+5,BAR-5);c.lineTo(R0+5,GND+4);c.stroke();c.strokeStyle='rgba(20,50,80,.25)';c.lineWidth=2;c.beginPath();c.moveTo(L0-2,GND+4);c.lineTo(L0-2,BAR-2);c.lineTo(R0+2,BAR-2);c.lineTo(R0+2,GND+4);c.stroke() };
  if(far&&!this.res)drawBall(); frame(); this.keeper(rt,c); if(!far||this.res)drawBall(); if(inHands)this.gloves(c,this.h,.1);
  c.strokeStyle='rgba(255,255,255,.13)';c.lineWidth=1.5;c.beginPath();for(let x=L0+13;x<R0;x+=20){c.moveTo(x,BAR);c.lineTo(x+(x-180)*.14,GND+44)}for(let y=BAR+16;y<GND+44;y+=20){c.moveTo(L0-(y-BAR)*.06,y);c.lineTo(R0+(y-BAR)*.06,y)}c.stroke();
  if(this.o&&rt.state==='live'){ const o=this.o,p=this.p,w=this.want(); if(this.dive){ c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=3;c.setLineDash([4,6]);c.beginPath();c.arc(w.x,w.y,20,0,7);c.stroke();c.setLineDash([]) } c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=8;c.lineCap='round';c.beginPath();c.moveTo(o.x,o.y);c.lineTo(p.x+.1,p.y);c.stroke() }
  if(this.early&&rt.state==='live')D.text(c,T('Too early!','¡Muy pronto!'),180,540,24) },
gloves(c,h,a,which=[-1,1]){ for(const s of which){ c.save();c.translate(h.x+s*8,h.y);c.rotate(a+s*.25);c.fillStyle='#fff';c.strokeStyle='#17212b';c.lineWidth=1.5;c.beginPath();c.roundRect(-7,-10,14,18,6);c.fill();c.stroke();c.fillStyle='#e4573d';c.fillRect(-6,4,12,4);c.restore() } },
// from standing to full stretch, seen from behind. The body trails behind the gloves
keeper(rt,c){ const h=this.h,dx=h.x-CH.x,dy=h.y-CH.y,l=Math.hypot(dx,dy),k=k01(l/70), bob=this.dive?0:Math.sin(rt.t*7)*2, side=dx<0?-1:1;
  const ux=l?dx/l:0, uy=l?Math.min(dy/l,Math.abs(dx/l)*.12):-1, m=Math.hypot(ux,uy)||1, X=ux/m, Y=uy/m;
  const sh={x:mix(180,h.x-X*40,k),y:mix(392+bob,h.y-Y*40+(dy>0?-6:0),k)}, hip={x:mix(180,sh.x-X*42,k),y:mix(430+bob,sh.y-Y*42+7,k)}, foot=s=>({x:mix(180+s*17,hip.x-X*42+s*(Math.abs(Y)*9),k),y:mix(GND,Math.min(GND,hip.y-Y*42+s*side*7+9),k)});
  const limb=(a,b,w,col)=>{c.strokeStyle='#17212b';c.lineWidth=w+3;c.lineCap='round';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()};
  c.fillStyle='rgba(8,40,20,.35)';c.beginPath();c.ellipse((sh.x+hip.x)/2,GND+4,34+k*18,7,0,0,7);c.fill();
  for(const s of [-1,1]){const f=foot(s);limb({x:hip.x+s*6,y:hip.y},f,10,'#24567c');c.fillStyle='#17212b';c.beginPath();c.ellipse(f.x,f.y,8,5,0,0,7);c.fill()}
  const hand=s=>({x:mix(180+s*40,h.x+s*8,k),y:mix(412+bob,h.y,k)}), px=mix(1,-Y,k),py=mix(0,X,k);
  for(const s of [-1,1])limb({x:sh.x+s*14*Math.abs(px),y:sh.y+s*14*py*Math.sign(px||1)},hand(s),10,'#f6b40e');
  limb(sh,hip,31,'#f6b40e'); const a=Math.atan2(hip.y-sh.y,hip.x-sh.x)-Math.PI/2; c.save();c.translate((sh.x+hip.x)/2,(sh.y+hip.y)/2);c.rotate(a);c.fillStyle='#17212b';c.font='900 24px "Big Shoulders Display",Impact,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('1',0,0);c.restore();
  const hd={x:mix(180,sh.x+X*17,k),y:mix(364+bob,sh.y+Y*17-6,k)}; c.fillStyle='#b9764c';c.beginPath();c.arc(hd.x,hd.y,12.5,0,7);c.fill();c.fillStyle='#2a1a12';c.beginPath();c.arc(hd.x,hd.y-2,12.5,0,7);c.fill();
  if(k>.5)this.gloves(c,h,Math.atan2(Y,X)+Math.PI/2);else for(const s of [-1,1]){const q=hand(s);this.gloves(c,{x:q.x-s*8,y:q.y},0,[s])} } } }
