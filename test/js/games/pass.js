// Through ball: seen from above. Swipe from the ball: direction aims, swipe speed is the weight.
// Everything that moves is a function of time, so start() can prove that a lane really opens and the bot can plan.
{
const B={x:180,y:508};                 // where the ball waits
const DRAG=.7, REACH=22, LEAD=12;      // ball slow-down per second, how near a defender cuts it out, how far ahead of the runner is ideal
const LINE=352;                        // height of the defensive line on screen
const GOOD=[380,560];                  // ball speeds that count as well weighted
const rolled=(v,t)=>v*(1-Math.exp(-DRAG*t))/DRAG;
const timeFor=(v,d)=>{ const k=1-DRAG*d/v; return k<=.02?9:-Math.log(k)/DRAG };

Drills.pass={ late:true, reps:3, info:{ name:()=>T('Through ball','Pase filtrado'), short:()=>T('Thread it to the runner','Filtrala al que pica'),
  steps:()=>[T('Your team-mate with the yellow ring is running. Defenders slide across the lane.','Tu compañero del anillo amarillo pica. Los defensores se mueven en el medio.'),
    T('Swipe from the ball through a gap, to the space ahead of the runner.','Deslizá desde la pelota por un hueco, al espacio delante de él.'),
    T('A faster swipe is a firmer pass. Too soft and it falls behind, too hard and it runs away.','Más rápido sale más fuerte. Muy suave y se le queda atrás, muy fuerte y no la controla.')],
  icon:'<circle cx="8" cy="33" r="3.5" fill="#fff"/><path d="M11 29 28 10m0 8v-8h-8"/><circle cx="10" cy="17" r="4"/><circle cx="29" cy="27" r="4"/>' },

ready(rt){ return rt.sit===1&&rt.first?T('From the touchline. Find the gap, inside.','Desde la raya. Buscá el hueco hacia adentro.'):rt.sit===2&&rt.first?T('Counter! Two defenders, one runner, little time.','¡Contra! Dos defensores, uno que pica, poco tiempo.'):this.decoy?T('Two runners. Pass to the one with a raised arm.','Pican dos. Dásela al que levanta el brazo.')
  :rt.i===2?T('The gap is closing. Do not wait too long.','El hueco se cierra. No esperes de más.')
  :rt.i===1?T('No marker now. Judge how far ahead to play it.','Ahora sin marca. Calculá cuánto adelantarla.')
  :T('Swipe from the ball to the yellow spot ahead of your runner.','Deslizá desde la pelota al punto amarillo delante de tu compañero.') },
cue(rt){ if(this.shot)return ''; if(this.path)return T('Through the gap, into space','Por el hueco, delante de él');
  return this.open(rt.t+.2)?T('Now! Swipe to the yellow spot','¡Ahora! Deslizá al punto amarillo'):T('Wait for a gap…','Esperá el hueco…') },
bot(rt){ if(this.shot)return; const o=this.plan0;
  if(!rt.ghost.d){ if(rt.t>this.from-.1&&(this.open(rt.t+.15,33)||rt.t>this.lim-.3)){ const p=this.plan(rt.t+.15,470); this.plan0={x:p.x,y:p.y,t:rt.t}; rt.press(B.x,B.y) } return }
  const d=Math.hypot(o.x-B.x,o.y-B.y),L=170,k=(rt.t-o.t)/.14,x=(o.x-B.x)/d*L,y=(o.y-B.y)/d*L; if(k<1)rt.drag(B.x+x*k,B.y+y*k); else rt.release(B.x+x,B.y+y) },

start(rt,i){ const r=rt.rand,L=rt.level;
  this.decoy=null; this.path=this.shot=this.miss=null; this.now=0; this.b={...B}; this.carry=0; this.cut=-1;
  const counter=rt.sit===2; B.x=rt.sit===1?(Math.random()<.5?72:288):180; this.b={...B};
  for(let n=0;n<400;n++){ // deal again until a lane stays open long enough to see it and use it
    const s=rt.sit===1?(B.x<180?-1:1):Math.random()<.5?1:-1, v=78+i*8+L*15+(counter?20:0);   // from the touchline he comes to meet you
    this.run={x:180-s*150,y:r(228,240),vx:s*v,vy:-r(9,15)}; this.lim=Math.min(3.9,292/v);
    const m=counter?(i?3:2):i?4:3, gap=counter?(i?118:150):i?96:122; this.defs=[...Array(m)].map((_,j)=>180+(j-(m-1)/2)*gap+r(-9,9));
    this.amp=(counter?34:20)+i*4+L*8; this.w=1.25+i*.12+L*.35; this.ph=r(0,6.3); this.squeeze=n<200&&(i===2||i===4)?.3:0; this.mid=r(120,240);
    this.call=i>=3?.5:0; this.decoy=i>=3?{x:180+s*140,y:r(192,204),vx:-s*(v-8),vy:0}:null; this.from=i>=3?.8:.55;
    let best=0,row=0; for(let t=this.from;t<this.lim-.15;t+=.05){ row=this.open(t,30)?row+.05:0; best=Math.max(best,row) } if(best>=(i?.5:.7))break; } },

// --- where things are at time t ---
runner(t,o=this.run){ return {x:o.x+o.vx*t,y:o.y+o.vy*t} },
def(j,t){ const x=this.defs[j]+Math.sin(t*this.w+this.ph)*this.amp, c=this.squeeze*Math.max(0,Math.min(1,(t-.9)/1.6)); return {x:x+(this.mid-x)*c,y:LINE+(j%2)*10} },
// the spot to hit if the ball leaves at t0 with speed v
plan(t0,v){ let tb=.8,p; for(let k=0;k<8;k++){ p=this.runner(t0+tb); p.x+=Math.sign(this.run.vx)*LEAD; tb=timeFor(v,Math.hypot(p.x-B.x,p.y-B.y)) } return {...p,tb} },
// is the lane to that spot clear of every defender?
open(t0,room=28,v=470){ const p=this.plan(t0,v),d=Math.hypot(p.x-B.x,p.y-B.y); if(p.x<22||p.x>338)return false;
  for(let t=.15;t<p.tb;t+=.04){ const s=rolled(v,t)/d,x=B.x+(p.x-B.x)*s,y=B.y+(p.y-B.y)*s; if(Math.abs(y-LINE)<50)for(let j=0;j<this.defs.length;j++){ const q=this.def(j,t0+t); if(Math.hypot(q.x-x,q.y-y)<room)return false } } return true },

down(rt,p){ if(this.shot)return; if(Math.hypot(p.x-B.x,p.y-B.y)<70)this.path=[p]; else this.miss=rt.t },
move(rt,p){ if(this.path&&!this.shot)this.path.push(p) },
up(rt,p){ const a=this.path; this.path=null; if(!a||this.shot)return; const s=a[0],dx=p.x-s.x,dy=p.y-s.y,l=Math.hypot(dx,dy); if(l<26||dy>-12){ this.miss=rt.t; return }
  // weight comes from the swipe itself, not from time spent resting on the ball
  const go=a.find(q=>Math.hypot(q.x-s.x,q.y-s.y)>8)||p, t0=a[Math.max(0,a.indexOf(go)-1)].t, sp=l/Math.max(.03,p.t-t0);
  const pw=rt.clamp((sp-250)/2000,0,1.15)**.8; this.kick(rt,dx/l,dy/l,240+400*pw) },
kick(rt,ux,uy,v){ const r=this.run,n=ux*r.vy-uy*r.vx; let d=n?((r.x-B.x)*r.vy-(r.y-B.y)*r.vx)/n:-1; if(!(d>0&&d<620))d=420; // d: distance to the runner's path
  this.shot={t:rt.t,ux,uy,v,d,tb:timeFor(v,d)}; rt.Sound.kick(); rt.Sound.buzz(14) },

update(rt){ this.now=rt.t; const s=this.shot;
  if(!s){ if(rt.t>this.lim)rt.end(0,T('Too slow, the run is over','Tarde, ya pasó'),this.runner(rt.t).x,240); return }
  const t=rt.t-s.t, d=Math.min(s.d,rolled(s.v,t)); this.b={x:B.x+s.ux*d,y:B.y+s.uy*d};
  for(let j=0;j<this.defs.length;j++){ const q=this.def(j,rt.t); if(Math.hypot(q.x-this.b.x,q.y-this.b.y)<REACH){ this.cut=j; return rt.end(8,T('Cut out, no gap there','Cortada, no había hueco'),this.b.x,this.b.y) } }
  if(d<s.d-.5&&t<2.1)return;
  const p=this.runner(rt.t), side=Math.sign(this.run.vx), off=(this.b.x-p.x)*side-LEAD, hard=Math.max(0,s.v-DRAG*s.d-GOOD[1]+DRAG*310);
  if(d<s.d-.5)return rt.end(10,T('Too soft','Muy suave'),this.b.x,this.b.y);
  if(this.decoy){ const q=this.runner(rt.t,this.decoy); if(Math.abs(q.x-this.b.x)<34&&Math.abs(off)>45)return rt.end(12,T('Wrong runner','Ese no la pidió'),this.b.x,this.b.y) }
  const pts=100-Math.max(0,Math.abs(off)-7)*(off<0?2.15:1.9)*(1+rt.level*.35)-hard*.35; if(pts>=50)this.carry=1;
  rt.end(Math.max(pts,off<0?12:15), pts>=85?T('Right in stride','Justo al pie'):pts>=50?T('Just reached','Llega bien'):off<0?(s.v<GOOD[0]?T('Too soft, it fell behind','Muy suave, se pasó'):T('Behind the run','Le quedó atrás')):Math.abs(off)<40?T('Too hard to control','Muy fuerte'):T('Too far ahead','Muy adelantada'),this.b.x,this.b.y) },
after(rt,dt){ this.now+=dt; if(this.carry){ const p=this.runner(this.now),k=Math.min(1,dt*14); this.b.x+=(p.x+Math.sign(this.run.vx)*16-this.b.x)*k; this.b.y+=(p.y-4-this.b.y)*k } },

draw(rt,c){ const V=rt.V,D=rt.Draw,t=this.now,s=this.shot; D.grass(c,V.x0,V.y0,V.x1,V.y1);
  c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=4;c.strokeRect(60,30,240,112);c.strokeRect(122,30,116,44);c.beginPath();c.moveTo(V.x0,30);c.lineTo(V.x1,30);c.stroke();c.beginPath();c.arc(180,142,40,0,Math.PI);c.stroke();c.fillStyle='#fff';c.fillRect(144,20,72,10);
  const live=!s&&rt.state!=='after', p=this.runner(t), sg=Math.sign(this.run.vx), called=t>=this.call&&!(this.call&&rt.state==='ready');
  // helper spot: always in the lessons, only on the first attempt when it counts
  if(live&&called&&(rt.mode!=='real'||(!rt.i&&rt.level<.6))){ const q=this.plan(t+.2,470); if(q.x>14&&q.x<346){ const ok=this.open(t+.2);
      if(rt.mode!=='real'){ c.strokeStyle=ok?'#ffd75e':'rgba(255,255,255,.4)';c.lineWidth=ok?5:3;c.setLineDash([3,11]);c.lineCap='round';c.beginPath();c.moveTo(B.x,B.y-16);c.lineTo(q.x,q.y);c.stroke();c.setLineDash([]) }
      c.fillStyle='rgba(246,180,14,.4)';c.strokeStyle='#ffd75e';c.lineWidth=4;c.beginPath();c.arc(q.x,q.y,17,0,7);c.fill();c.stroke() } }
  // the path he is running on, so the lead can be judged
  c.strokeStyle='rgba(255,255,255,.4)';c.lineWidth=3;c.lineCap='butt';c.setLineDash([8,8]);c.beginPath();c.moveTo(p.x+sg*26,p.y);const e=this.runner(this.lim+.5);c.lineTo(e.x,e.y);if(live&&called)c.stroke();c.setLineDash([]);
  this.defs.forEach((_,j)=>{ const q=this.def(j,this.cut>=0&&rt.state==='after'?rt.t:t),v=Math.cos(t*this.w+this.ph); D.man(c,q.x,q.y,Math.PI/2+v*.25,rt.rival.c1,rt.rival.c2,rt.state==='ready'?0:t*9) });
  if(this.decoy){ const q=this.runner(t,this.decoy); D.man(c,q.x,q.y,sg>0?Math.PI:0,rt.kit.c1,rt.kit.c2,t*14) }
  if(called){ c.strokeStyle='#ffd75e';c.lineWidth=4;c.beginPath();c.arc(p.x,p.y,25,0,7);c.stroke() }
  D.man(c,p.x,p.y,Math.atan2(this.run.vy,this.run.vx),rt.kit.c1,rt.kit.c2,t*14);
  if(called&&live){ c.strokeStyle='#b9764c';c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(p.x+sg*4,p.y-15);c.lineTo(p.x+sg*15,p.y-31);c.stroke() }
  D.man(c,B.x,B.y+32,-Math.PI/2,rt.kit.c1,rt.kit.c2,s?3:0);
  if(live&&!this.path){ c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=3;c.beginPath();c.arc(B.x,B.y,20+Math.sin(t*6)*2,0,7);c.stroke() }
  if(this.path){ c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=7;c.lineCap=c.lineJoin='round';c.beginPath();this.path.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.stroke() }
  D.ball(c,this.b.x,this.b.y,10,s?rolled(s.v,t-s.t)*.09:0);
  if(live&&this.miss!=null&&t-this.miss<.5)D.text(c,T('Swipe up from the ball','Deslizá desde la pelota'),180,425,22);
  if(s){ // how hard it was: the light band is the right weight
    const x=v=>90+rt.clamp((v-240)/460,0,1)*180; c.fillStyle='rgba(14,42,61,.7)';c.beginPath();c.roundRect(90,562,180,12,6);c.fill();c.fillStyle='#7cc3ee';c.fillRect(x(GOOD[0]),562,x(GOOD[1])-x(GOOD[0]),12);c.fillStyle='#ffd75e';c.fillRect(x(s.v)-3,557,6,22);
    D.text(c,T('Soft','Suave'),58,568,17);D.text(c,T('Hard','Fuerte'),304,568,17) } }
};
}
