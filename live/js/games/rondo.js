// Short pass (called rondo in the code only): one touch, five of you around, three of them inside, and the ball never stops. While it travels you choose where it
// goes next; when it arrives you have a moment, shorter every time, before they take it. The three rivals share out every pass
// you have: the teammates beside you first, then the ones across, so playing it round the circle is cut out. The only gaps are
// the ones they leave while they move. No finish line: the score is how many passes you string together.
// Its average is the share of your simple passes that arrive tonight.
{ const CX=180,CY=335,R=136,N=5, LESSON=6, TAKE=21, ORDER=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]; let CUT=22, COVER=28, PACE=5, NEAR=.25, READ=.6, FULL=18;
// passes -> score, out of FULL in a row
const worth=n=>n<=0?4:n===1?14:Math.round(100-92*Math.pow(1-Math.min(n,FULL)/FULL,1.6));
const lane=(q,a,b)=>{ const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy||1,u=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/l)); return {d:Math.hypot(q.x-a.x-dx*u,q.y-a.y-dy*u),u} };
Drills.rondo={ reps:3, quick:.12, info:{ name:()=>T('Short pass','Pase corto'), short:()=>T('One touch, keep it alive','A un toque, que no la saquen'),
  steps:()=>[T('One touch. While the ball travels, tap the teammate who gets it next.','A un toque. Mientras viaja la pelota, tocá al que la recibe después.'),T('You can change your mind until it arrives. Then you have a moment, shorter every time.','Podés cambiar hasta que llega. Ahí tenés un instante, cada vez más corto.'),T('Three rivals close your passes. Look for the gap they leave as they move. You can give it straight back, but do it twice and they read it.','Tres rivales te cierran los pases. Buscá el hueco que dejan al moverse. Podés devolverla, pero si lo hacés dos veces te leen.')],
  icon:'<circle cx="20" cy="6" r="3.500"/><circle cx="34" cy="17" r="3.500"/><circle cx="29" cy="33" r="3.500"/><circle cx="11" cy="33" r="3.500"/><circle cx="6" cy="17" r="3.500"/><path d="M17 20h6M20 17v6" stroke-width="4"/>' },
ready(rt){ return rt.sit===1&&rt.first?T('Squeezed on the wing. One touch, find the gap.','Apretados en la banda. A un toque, buscá el hueco.'):rt.sit===2&&rt.first?T('Everybody moves. One touch, keep it alive.','Todos se mueven. A un toque, que no la saquen.'):!rt.first?T('Quicker from the start now.','Ahora arranca más rápido.'):T('One touch! Choose the next one while it travels.','¡A un toque! Elegí al próximo mientras viaja.') },
cue(rt){ return this.next>=0?T('Good, now the next','Bien, ahora el próximo'):this.open(this.best())>30?T('Tap him now','Tocalo ya'):T('Find the gap','Buscá el hueco') },
bot(rt){ const since=rt.t-this.sent; if(this.next>=0||this.fly&&since<this.fly.T*.8||!this.fly&&this.n===0&&rt.t<.35)return; const p=this.at(this.best()); rt.press(p.x,p.y); rt.release(p.x,p.y) },

// how hard it is right now: grows with every pass, with the attempt and with your level
heat(){ return this.n+this.h0 },
hold(){ return Math.max(.3,1.05-.045*this.heat()) },                                  // seconds he may keep it before it is lost
at(k){ return this.pos[k] },
place(){ for(let k=0;k<N;k++){ const a=this.a0+this.turn+k*Math.PI*2/N+.2*Math.sin(this.time*(.7+.13*k)+k*2.1)*Math.min(1,this.heat()/8); this.pos[k]={x:CX+Math.cos(a)*R*this.wx,y:CY+Math.sin(a)*R*this.wy} } },
holder(){ return this.fly?this.fly.to:this.has }, giver(){ return this.fly?this.fly.from:this.from },   // who will play next, and who gave it to him
open(k){ const a=this.at(this.holder()),b=this.at(k); return Math.min(...this.D.map(d=>{ const l=lane(d,a,b); return l.d-l.u*9 })) },
ways(){ const h=this.holder(),l=[]; for(let k=0;k<N;k++)if(k!==h)l.push([Math.min(this.open(k),55)+Math.min(...this.D.map(d=>Math.hypot(d.x-this.at(k).x,d.y-this.at(k).y)))*.12,k]); return l.sort((a,b)=>b[0]-a[0]).map(x=>x[1]) },
best(){ const w=this.ways(),g=this.giver(); return this.backs&&w[0]===g?w[1]:w[0] },      // the advice in the lessons: never back twice running
side(a,b){ const s=(b-a+N)%N; return s===1||s===N-1 },
// they read you as well: every pass in a row to the man beside, or straight back, makes whoever has the next one like it quicker
// Four teammates, three rivals: they take the three most open passes. If you have just played one back they expect the next
// one too, and that pass is covered whatever it looks like. Of all the ways to share them out they take the one where the last to arrive arrives soonest
duties(){ const g=this.giver(),w=this.ways(),o=g<0||!this.backs?w.slice(0,3):[g,...w.filter(k=>k!==g).slice(0,2)], c=this.at(this.holder()), spot=(d,k)=>{ const q=this.at(k),u=Math.max(NEAR,Math.min(.68,lane(d,c,q).u)); return {x:c.x+(q.x-c.x)*u,y:c.y+(q.y-c.y)*u} };
  let top=1e9,pick=null; for(const w of ORDER){ let worst=0,sum=0; const s=w.map((n,j)=>{ const t=spot(this.D[j],o[n]),l=Math.hypot(t.x-this.D[j].x,t.y-this.D[j].y); t.k=o[n]; worst=Math.max(worst,l); sum+=l; return t }); if(worst+sum*.2<top){ top=worst+sum*.2; pick=s } } return pick },

// a circle, squeezed along the wing, and one that turns quicker
start(rt,i){ this.i=i; [this.wx,this.wy,this.go]=[[1,1,1],[.8,1.2,1],[1.06,.94,2]][rt.sit]; this.h0=i*1.1+rt.level*3; this.a0=-Math.PI/2+rt.rand(-.3,.3); this.turn=0; this.time=rt.rand(0,9); this.spin=Math.random()<.5?-1:1; this.pos=[]; this.n=0; this.from=-1; this.next=-1; this.fly=null; this.got=0; this.sent=0; this.habit=0; this.lost=null; this.backs=0;
  this.has=Math.floor(rt.rand(0,N)); this.place(); { const c=this.at(this.has),t=Math.atan2(c.y-CY,c.x-CX); this.D=[0,1.7,-1.7].map((d,j)=>({x:CX+Math.cos(t+d)*(j?52:18),y:CY+Math.sin(t+d)*(j?52:18),step:0})) } this.b={...this.at(this.has)} },
down(rt,p){ let k=-1,s=52; for(let j=0;j<N;j++){ const q=this.at(j),d=Math.hypot(p.x-q.x,p.y-q.y); if(j!==this.holder()&&d<s){s=d;k=j} } if(k<0)return;
  this.next=k; if(!this.fly)this.kick(rt) },
kick(rt){ this.backs=this.next===this.from?Math.min(4,this.backs+1):0; this.habit=this.side(this.has,this.next)?Math.min(4,this.habit+1):0; const a=this.at(this.has),b=this.at(this.next); this.fly={from:this.has,to:this.next,a:{...a},t:rt.t,T:Math.hypot(b.x-a.x,b.y-a.y)/(400+7*this.heat())}; this.next=-1; this.sent=rt.t; rt.Sound.kick() },
update(rt,dt){ this.time+=dt; const H=this.heat(); this.turn+=this.spin*this.go*Math.min(.62/this.go,.05+.028*H)*dt; this.place();
  const f=this.fly;
  if(f){ const u=Math.min(1,(rt.t-f.t)/f.T),b=this.at(f.to); this.b={x:f.a.x+(b.x-f.a.x)*u,y:f.a.y+(b.y-f.a.y)*u};
    if(u>=1){ this.fly=null; this.n++; this.from=f.from; this.has=f.to; this.got=rt.t; rt.Sound.tone(400+Math.min(this.n,24)*24,.07,'triangle',.1); if(this.n%6===0)this.spin*=-1;

      if(this.n>=(rt.mode==='real'?FULL:LESSON)){ rt.burst(CX,CY,24); return rt.end(rt.mode==='real'?100:92,T('Never lost it','No la perdieron'),CX,CY-20) }
      if(this.next>=0)this.kick(rt) } }
  else { this.b={...this.at(this.has)}; if(rt.t-this.got>this.hold()+(this.n?0:.9))this.lost='slow' }
  // each goes for the nearest point of the pass he was given; the gaps are the ones they have not reached yet
  const spots=this.duties(), W=Math.min(COVER+PACE*H,330)*(rt.mode==='real'?1:.35); this.D.forEach((d,j)=>{
    const dx=spots[j].x-d.x,dy=spots[j].y-d.y,l=Math.hypot(dx,dy)||1,s=Math.min(l,W*(1+(this.side(this.holder(),spots[j].k)?READ*this.habit:0)+(spots[j].k===this.giver()?READ*this.backs:0))*dt); d.x+=dx/l*s;d.y+=dy/l*s;d.a=Math.atan2(this.b.y-d.y,this.b.x-d.x);d.step+=s*.12;
    if(!this.lost&&Math.hypot(d.x-this.b.x,d.y-this.b.y)<(this.fly?CUT:TAKE)&&(!this.fly||rt.t-this.fly.t>.05))this.lost=this.fly?'cut':'late' });
  if(this.lost)rt.end(worth(this.n),this.lost==='cut'?T('They cut it out','La cortaron'):this.lost==='slow'?T('One touch! Too slow','¡A un toque! Tarde'):T('They got to you','Te la sacaron'),this.b.x,this.b.y) },

draw(rt,c){ const V=rt.V,D=rt.Draw,live=rt.state==='live'; D.grass(c,V.x0,V.y0,V.x1,V.y1); c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=4;c.beginPath();c.ellipse(CX,CY,R*this.wx,R*this.wy,0,0,7);c.stroke();
  const h=this.holder(); if(live&&rt.mode!=='real'){ const a=this.at(h),b=this.at(this.best()); c.strokeStyle='rgba(255,215,94,.6)';c.lineWidth=9;c.setLineDash([4,14]);c.lineCap='round';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();c.setLineDash([]) }
  if(this.next>=0){ const a=this.at(h),b=this.at(this.next); c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=4;c.lineCap='round';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke() }   // chosen, not played yet
  for(let k=0;k<N;k++){ const p=this.at(k); if(k===h){ c.strokeStyle='rgba(14,42,61,.35)';c.lineWidth=6;c.beginPath();c.arc(p.x,p.y,28,0,7);c.stroke();
      const left=this.fly||!live?1:Math.max(0,1-(rt.t-this.got)/(this.hold()+(this.n?0:.9))); c.strokeStyle=left<.4?'#ff8f78':'#ffd75e';c.lineWidth=6;c.lineCap='butt';c.beginPath();c.arc(p.x,p.y,28,-Math.PI/2,-Math.PI/2+Math.PI*2*left);c.stroke() }
    if(k===this.next){ c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.arc(p.x,p.y,28,0,7);c.stroke() }
    D.man(c,p.x,p.y,Math.atan2(CY-p.y,CX-p.x),rt.kit.c1,rt.kit.c2,this.time*3+k) }
  for(const d of this.D)D.man(c,d.x,d.y,d.a||0,rt.rival.c1,rt.rival.c2,d.step);
  const p=this.at(this.has),q=this.fly?this.b:{x:p.x+(CX-p.x)*.15,y:p.y+(CY-p.y)*.15}; D.ball(c,q.x,q.y,9,rt.t*8);
  D.text(c,String(this.n),CX,CY+R+82,52,'#ffd75e'); D.text(c,this.n===1?T('pass','pase'):T('passes','pases'),CX,CY+R+114,18) } } }
