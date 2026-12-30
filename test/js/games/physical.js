// Physical training: a circuit run from behind with one thumb. Jump the hurdles, slide under the bars, step round the cones and
// tap through the sprints. It gets quicker with everything you clear; the first hit makes you stumble, the second ends it.
// The score is how far you got. One run is enough, two more are allowed, and their average is the card for every play you did not train today, at three quarters.
{ const HY=170, FY=492, FAR=26, LANE=82, LESSON=6, KINDS=['hurdle','bar','cones','sprint']; let FULL=54, GAP=1.12, CLOSE=.955, LEAST=.36;
const worth=n=>n<=0?4:Math.round(100-94*Math.pow(1-Math.min(n,FULL)/FULL,1.45));
const near=z=>6/(6+Math.max(-4.5,z)), px=(x,z)=>180+x*LANE*near(z), py=z=>HY+(FY-HY)*near(z);
Drills.physical={ reps:1, quick:.12, late:true, info:{ name:()=>T('Physical training','Entrenamiento físico'), short:()=>T('Run the circuit','Corré el circuito'),
  steps:()=>[T('Your player runs alone. Swipe up to jump the hurdles, swipe down to slide under the bars.','Tu jugador corre solo. Deslizá hacia arriba para saltar las vallas y hacia abajo para pasar por debajo de las barras.'),T('Swipe left or right to step round the cones. On the yellow track, tap as fast as you can.','Deslizá a los costados para esquivar los conos. En la pista amarilla, tocá lo más rápido que puedas.'),T('It gets faster and faster. The first hit makes you stumble, the second one ends it.','Va cada vez más rápido. Al primer golpe tropezás, al segundo se termina.')],
  icon:'<path d="M5 34V20h13v14M5 25h13"/><circle cx="29" cy="7" r="3.500"/><path d="m21 17 7-4 5 6-5 5 4 8M28 24l-6 5"/>' },
leave(){ return this.n||this.hits?worth(this.n):null }, // he left in the middle of a run: what he had cleared
ready(){ return T('Swipe to jump, slide and dodge.','Deslizá para saltar, agacharte y esquivar.') },
cue(rt){ if(this.zone(rt.t))return T('Tap, tap, tap!','¡Tocá, tocá, tocá!'); const o=this.nextOne(rt.t); if(!o||o.at-rt.t>1.1)return T('Get ready','Preparate');
  return o.kind==='hurdle'?T('Swipe up to jump','Deslizá hacia arriba'):o.kind==='bar'?T('Swipe down to slide','Deslizá hacia abajo'):o.kind==='sprint'?T('Sprint coming: tap fast','Viene pista: tocá rápido'):o.block.includes(this.lane)?this.free(o)<this.lane?T('Swipe left','Deslizá a la izquierda'):T('Swipe right','Deslizá a la derecha'):T('Good, stay there','Bien, quedate ahí') },
bot(rt){ const g=this.gest; if(g){ g.n++; rt.drag(180+g.x*g.n*14,430+g.y*g.n*14); if(g.n>4){ rt.release(); this.gest=null } return }
  if(this.zone(rt.t)){ if(rt.ghost.d)rt.release(); else if(rt.t-(this.bt||0)>.1){ this.bt=rt.t; rt.press(180,430) } return } if(rt.ghost.d)rt.release();
  const o=this.nextOne(rt.t); if(!o||o.done||o.kind==='sprint')return; const left=o.at-rt.t; let x=0,y=0; if(o.kind==='cones'){ if(!o.block.includes(this.lane)||left>.7)return; x=this.free(o)<this.lane?-1:1 } else { if(left>this.air()*.5+.06)return; y=o.kind==='hurdle'?-1:1 }
  if(o.kind!=='cones')o.done=1; this.gest={x,y,n:0}; rt.press(180,430) },

heat(){ return this.n+this.h0 },
gap(){ return Math.max(LEAST,GAP*Math.pow(CLOSE,this.heat())) },              // seconds between one thing and the next
air(){ return Math.min(.6,.36+this.gap()*.22) },                               // how long a jump or a slide lasts
speed(){ return 9.5/this.gap() },                                              // metres a second: they stay as far apart, you run faster
free(o){ return [0,1,2].map(k=>k-1).filter(k=>!o.block.includes(k)).sort((a,b)=>Math.abs(a-this.lane)-Math.abs(b-this.lane))[0] },
nextOne(t){ return this.L.find(o=>!o.past&&o.at>t-.02) }, zone(t){ return this.L.find(o=>o.kind==='sprint'&&!o.past&&t>=o.at&&t<o.end) },
add(rt){ const last=this.L.at(-1), g=this.gap(), k=rt.mode==='real'?this.bag():['hurdle','cones','bar','sprint','cones','hurdle'][this.made%6], from=last?last.end||last.at:rt.t+(rt.mode==='real'?.9:1.3), at=last?from+g*rt.rand(.88,1.16)+(last.end?.25:0):from;
  const o={kind:k,at,id:this.made++}; if(k==='sprint'){ o.end=at+1.5; o.need=rt.mode==='real'?Math.min(9,6+Math.floor(this.heat()/14)):4; o.taps=0 }
  // the lane I will be in is always blocked, and the way out is always one step
  if(k==='cones'){ const l=this.plan, out=[l-1,l+1].filter(x=>x>=-1&&x<=1), go=out[Math.floor(Math.random()*out.length)]; o.block=[-1,0,1].filter(x=>x===l||x!==go&&Math.random()<.6); o.go=go; this.plan=go }
  this.L.push(o) },
bag(){ if(!this.pool.length)this.pool=['hurdle','hurdle','hurdle','bar','bar','bar','cones','cones','cones','cones','sprint'].sort(()=>Math.random()-.5); return this.pool.pop() },

// every scored run starts at the same pace, so a second one is not harder than the first
start(rt,i){ this.h0=(rt.mode==='real'?2.2:i*1.3)+rt.level*4; this.n=0; this.hits=0; this.lane=0; this.x=0; this.plan=0; this.L=[]; this.made=0; this.pool=[]; this.act=null; this.then=null; this.finger=null; this.gest=null; this.safe=0; this.run=0; this.fell=0; this.bt=0; this.wide=0; while(this.L.length<4)this.add(rt) },
down(rt,p){ this.finger={x:p.x,y:p.y,used:false}; const n=this.nextOne(rt.t), z=this.zone(rt.t)||(n&&n.kind==='sprint'&&n.at-rt.t<.3?n:null); if(z){ z.taps++; /* a tap just before the track counts too */ rt.Sound.tone(300+z.taps*40,.04,'square',.04) } },
move(rt,p){ const f=this.finger; if(!f||f.used)return; const dx=p.x-f.x,dy=p.y-f.y; if(Math.max(Math.abs(dx),Math.abs(dy))<24)return; f.used=true; this.swipe(rt,Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'jump':'slide') },
up(){ this.finger=null },
swipe(rt,k){ const z=this.zone(rt.t); if(z&&z.taps<z.need)return; if(k==='left'||k==='right'){ this.lane=rt.clamp(this.lane+(k==='left'?-1:1),-1,1); rt.Sound.tone(260,.05,'triangle',.08); return }
  // a swipe is never lost. Still over the hurdle this jump is for: the next move waits and starts the moment it is cleared. Otherwise it replaces what I am doing now
  const o=this.nextOne(rt.t), a=this.act; if(a&&o&&a.k===(o.kind==='hurdle'?'jump':o.kind==='bar'?'slide':'')&&a.t+a.T>=o.at){ this.then=k; return }
  this.go(rt,k) },
go(rt,k){ this.then=null; this.act={k,t:rt.t,T:this.air()}; rt.Sound.tone(k==='jump'?420:180,.09,'triangle',.1,k==='jump'?640:120) },
hit(rt,o){ o.bad=true; if(o.block)this.lane=o.go; if(rt.t<this.safe)return; /* he stumbles out to the free side, so what comes next is fair */ this.hits++; this.fell=rt.t; this.safe=rt.t+.9; rt.shake(6); rt.Sound.tone(110,.2,'sawtooth',.08); rt.Sound.buzz(60);
  if(this.hits>1){ const w=worth(this.n); rt.end(rt.mode==='real'?w:20,T(`Down after ${this.n}`,`Te caíste después de ${this.n}`),px(this.x,0),FY-70) } },
update(rt,dt){ const t=rt.t; this.run+=this.speed()*dt; this.x+=(this.lane-this.x)*Math.min(1,dt*17); 
  for(const o of this.L){ if(o.past)continue; if(o.kind==='sprint'){ if(t>=o.end){ o.past=true; if(o.taps<o.need)this.hit(rt,o); else this.pass(rt) } }
    else if(t>=o.at){ o.past=true; const a=this.act, k=a&&a.t+a.T>=o.at&&a.k, ok=o.kind==='cones'?!o.block.some(l=>Math.abs(l-this.x)<.52):o.kind==='hurdle'?k==='jump':k==='slide'; ok?this.pass(rt):this.hit(rt,o); if(o.kind!=='cones'&&rt.state==='live'){ if(this.then)this.go(rt,this.then); else if(a)a.T=Math.min(a.T,t-a.t+.1) } /* cleared: feet on the ground at once */ }
    if(rt.state!=='live')return; if(o.past&&this.n>=(rt.mode==='real'?FULL:LESSON)){ rt.burst(180,300,26); return rt.end(rt.mode==='real'?100:92,T('The whole circuit!','¡Todo el circuito!'),180,300) } }
  if(this.act&&t-this.act.t>this.act.T)this.act=null; if(this.then&&!this.act)this.go(rt,this.then);
  if(rt.mode!=='real'&&this.made>=LESSON+3&&!this.L.some(o=>!o.past))return rt.end(92,T('That is it','Eso es'),180,300);
  this.L=this.L.filter(o=>!o.past||t-(o.end||o.at)<.5); while(this.L.filter(o=>!o.past).length<4)this.add(rt) },
pass(rt){ this.n++; rt.Sound.tone(420+Math.min(this.n,30)*16,.05,'triangle',.07) },

draw(rt,c){ const V=rt.V,D=rt.Draw,t=rt.t,v=this.speed(),z=o=>(o-t)*v; const sky=c.createLinearGradient(0,V.y0,0,HY); sky.addColorStop(0,'#2f7fb8');sky.addColorStop(1,'#a9d8f0'); c.fillStyle=sky;c.fillRect(V.x0,V.y0,V.x1-V.x0,HY-V.y0);
  c.fillStyle='#2c6e3d';for(let i=-1;i<9;i++){c.beginPath();c.arc(i*52+8,HY+4,34,Math.PI,0);c.fill()}
  c.fillStyle='#3f9a4d';c.fillRect(V.x0,HY,V.x1-V.x0,V.y1-HY); const band=(a,b,x0,x1,col)=>{ if(b<-4||a>70)return; a=Math.max(a,-4);b=Math.min(b,70); c.fillStyle=col;c.beginPath();c.moveTo(px(x0,a),py(a));c.lineTo(px(x1,a),py(a));c.lineTo(px(x1,b),py(b));c.lineTo(px(x0,b),py(b));c.closePath();c.fill() };
  for(let k=0,a=-(this.run%8)-4;k<10;k++,a+=8)band(a,a+4,-14,14,'#48a657'); band(-4,70,-1.6,1.6,'#b4583a'); for(const x of [-1.6,-.5,.5,1.6])band(-4,70,x-.02,x+.02,'rgba(255,255,255,.75)');
  for(let k=0,a=-(this.run%4)-4;k<12;k++,a+=4)band(a,a+.25,-1.6,1.6,'rgba(90,30,15,.25)');
  const box=(x0,x1,h0,h1,Z,col)=>{ const s=near(Z); c.fillStyle=col;c.fillRect(px(x0,Z),py(Z)-h1*s,px(x1,Z)-px(x0,Z),(h1-h0)*s) };
  const one=o=>{ if(o.kind==='sprint'){ const a=z(o.at),b=z(o.end); band(a,b,-1.6,1.6,'#f6b40e'); for(let k=0;k<9;k++){ const q=a+(b-a)*k/9; if(q>-4&&q<60){ band(q,q+(b-a)/22,-1.6,1.6,'#0e2a3d') } } if(t<o.at&&a<FAR)D.text(c,T('SPRINT','PIQUE'),180,py(a)-34*near(a),Math.max(12,46*near(a)),'#ffd75e'); return }
    const Z=z(o.at); if(Z>FAR*1.7||Z<-3.4)return; c.globalAlpha=Math.min(1,Math.max(0,(FAR*1.7-Z)/6))*(o.bad?.35:1);
    if(o.kind==='hurdle'){ for(const x of [-1.5,-.5,.5,1.5])box(x-.03,x+.03,0,40,Z,'#fff'); for(let k=0;k<12;k++)box(-1.55+k*.2583,-1.55+(k+1)*.2583,30,46,Z,k%2?'#fff':'#e4432d') }
    else if(o.kind==='bar'){ for(const x of [-1.56,1.5])box(x,x+.07,0,150,Z,'#0e2a3d'); for(let k=0;k<12;k++)box(-1.55+k*.2583,-1.55+(k+1)*.2583,62,118,Z,k%2?'#0e2a3d':'#5fc6ff') }
    else for(const l of o.block)for(const u of [-.24,0,.24]){ const s=near(Z),x=px(l+u,Z),y=py(Z); c.fillStyle='rgba(8,40,20,.35)';c.beginPath();c.ellipse(x,y,17*s,5*s,0,0,7);c.fill(); c.fillStyle='#ff7a1a';c.beginPath();c.moveTo(x-13*s,y);c.lineTo(x-3*s,y-48*s);c.lineTo(x+3*s,y-48*s);c.lineTo(x+13*s,y);c.fill(); c.fillStyle='#fff';c.fillRect(x-8*s,y-26*s,16*s,9*s) }
    c.globalAlpha=1 };
  const L=[...this.L].sort((a,b)=>b.at-a.at); L.filter(o=>o.kind==='sprint'||z(o.at)>=0).forEach(one); this.man(rt,c); L.filter(o=>o.kind!=='sprint'&&z(o.at)<0).forEach(one);
  const zone=this.zone(t); if(zone){ const w=200,k=Math.min(1,zone.taps/zone.need); c.fillStyle='rgba(14,42,61,.8)';c.beginPath();c.roundRect(180-w/2-6,228,w+12,34,10);c.fill(); c.fillStyle=k>=1?'#5fd07a':'#ffd75e';c.beginPath();c.roundRect(180-w/2,234,Math.max(8,w*k),22,6);c.fill(); D.text(c,k>=1?T('Done!','¡Listo!'):T('TAP!','¡TOCÁ!'),180,205,40,'#ffd75e') }
  D.text(c,String(this.n),44,HY-44,46,'#ffd75e'); for(let k=0;k<2;k++){ c.fillStyle=k<2-this.hits?'#e4432d':'rgba(14,42,61,.4)'; const x=292+k*30,y=HY-46; c.beginPath();c.moveTo(x,y+10);c.bezierCurveTo(x-22,y-6,x-8,y-18,x,y-6);c.bezierCurveTo(x+8,y-18,x+22,y-6,x,y+10);c.fill() } },
// seen from behind, in my shirt
man(rt,c){ const t=rt.t,a=this.act,u=a?(t-a.t)/a.T:0,lift=a?.k==='jump'?Math.sin(Math.PI*u)*62:0,slide=a?.k==='slide'?Math.min(1,Math.sin(Math.PI*Math.min(1,Math.max(0,u)))*2.4):0,down=rt.state==='after'&&this.hits>1, trip=this.fell&&t-this.fell<.6?1-(t-this.fell)/.6:0, x=px(this.x,0), s=Math.sin(this.run*1.35);
  if(t<this.safe&&!down&&Math.floor(t*12)%2)c.globalAlpha=.5; c.fillStyle='rgba(40,15,8,.35)';c.beginPath();c.ellipse(x,FY+3,27-lift*.13,8,0,0,7);c.fill();
  c.save();c.translate(x,FY-lift);c.rotate(down?1.45:slide*-.95+(this.lane-this.x)*.35+Math.sin(t*30)*trip*.22); if(slide)c.scale(1,1-.3*slide); c.lineCap='round';
  const leg=(q,k)=>{ const y=lift?-16:-Math.max(0,k)*20; c.strokeStyle='#b9764c';c.lineWidth=9;c.beginPath();c.moveTo(q*8,-34);c.lineTo(q*9,y-6);c.stroke(); c.strokeStyle=rt.kit.c1;c.lineWidth=10;c.beginPath();c.moveTo(q*9,y-16);c.lineTo(q*9,y-6);c.stroke(); c.strokeStyle='#17212b';c.lineWidth=10;c.beginPath();c.moveTo(q*9,y-2);c.lineTo(q*10,y);c.stroke() }; leg(-1,s);leg(1,-s);
  c.fillStyle='#17212b';c.beginPath();c.roundRect(-16,-50,32,20,6);c.fill(); const arm=(q,k)=>{ c.strokeStyle='#b9764c';c.lineWidth=8;c.beginPath();c.moveTo(q*19,-84);c.lineTo(q*27,-68);c.lineTo(q*(22-k*3),-60-k*9);c.stroke() }; arm(-1,-s);arm(1,s);
  c.fillStyle=rt.kit.c1;c.beginPath();c.roundRect(-20,-94,40,48,9);c.fill();c.fillStyle=rt.kit.c2;c.fillRect(-5,-94,10,48);c.strokeStyle='#17212b';c.lineWidth=1.5;c.beginPath();c.roundRect(-20,-94,40,48,9);c.stroke();
  c.fillStyle='#b9764c';c.fillRect(-5,-101,10,9);c.beginPath();c.arc(0,-110,13,0,7);c.fill();c.fillStyle='#2a1a12';c.beginPath();c.arc(0,-112,13,0,7);c.fill();c.restore();c.globalAlpha=1 } } }
