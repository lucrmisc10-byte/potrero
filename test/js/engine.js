// Runs any drill, and teaches it. A drill registers itself as Drills.<id> = {
//   info:{ name(), short(), steps():[3 strings], icon:'<svg paths, 40x40>' },
//   reps, hold?,            hold:true means a thumb kept down between attempts still counts as pressed
//   start(rt,i)             set up attempt i
//   update(rt,dt), draw(rt,ctx), after?(rt,dt)
//   down/move/up(rt,p)      p={x,y,t} in a 360x600 space, t = seconds on the hand's own clock: only use differences (swipe speed)
//   cue(rt)                 what to do right now, a few words, or '' (shown big in demo and guided try)
//   ready(rt)               one line shown during the countdown: what is about to happen
//   bot(rt)                 plays well by calling rt.press(x,y) / rt.drag(x,y) / rt.release(x,y); called once a frame while live
// } and ends each attempt with rt.end(points 0-100, label, x, y). Timing, HUD, tutorial and juice live here.
{
const W=360,H=600, calm=U.calm, Drills={}; let ac, muted=false;
const Sound={
  get muted(){return muted}, set muted(v){muted=v},
  on(){ try{ ac=ac||new (window.AudioContext||window.webkitAudioContext)(); if(ac.state==='suspended') ac.resume() }catch{} },
  tone(f,d=.1,type='sine',v=.12,to){ if(!ac||muted)return; const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime; o.type=type;o.frequency.setValueAtTime(f,t); if(to)o.frequency.exponentialRampToValueAtTime(to,t+d); g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start();o.stop(t+d) },
  noise(d=.6,v=.1,f=900){ if(!ac||muted)return; const n=Math.floor(ac.sampleRate*d),b=ac.createBuffer(1,n,ac.sampleRate),a=b.getChannelData(0); for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/n); const s=ac.createBufferSource(),q=ac.createBiquadFilter(),g=ac.createGain(); q.type='bandpass';q.frequency.value=f;q.Q.value=.6;g.gain.value=v;s.buffer=b;s.connect(q).connect(g).connect(ac.destination);s.start() },
  kick(){ this.tone(170,.12,'triangle',.4,50) }, whistle(){ this.tone(2300,.16,'square',.03,2450) }, crowd(){ this.noise(1.6,.35,700) }, buzz(n){ try{navigator.vibrate&&navigator.vibrate(n)}catch{} }
};
let mist=null;
const Draw={
  // the training ground at night behind every drill seen from the side: a photo, with its grass line put on ours
  sky(c,V,y){ if(!mist){mist=new Image();mist.src=(window.IMG||'img/')+'lights.webp'} const w=V.x1-V.x0,h=y-V.y0; c.fillStyle='#1a2224';c.fillRect(V.x0,V.y0,w,h+1);
    if(mist.naturalWidth){ const s=Math.max(w/860,h/860),sw=w/s,sh=h/s; c.drawImage(mist,Math.min(110,860-sw),868-sh,sw,sh,V.x0,V.y0,w,h+1) } },
  // floodlight on the grass: bright in the middle, falling off to the edges
  pool(c,x0,y0,x1,y1){ const x=(x0+x1)/2,y=y0+(y1-y0)*.5,g=c.createRadialGradient(x,y,60,x,y,Math.max(x1-x0,y1-y0)*.62); g.addColorStop(0,'rgba(190,235,200,.13)');g.addColorStop(.45,'rgba(6,16,12,.08)');g.addColorStop(1,'rgba(4,10,9,.62)'); c.fillStyle=g;c.fillRect(x0,y0,x1-x0,y1-y0) },
  grass(c,x0,y0,x1,y1,band=60){ c.fillStyle='#24603a';c.fillRect(x0,y0,x1-x0,y1-y0);c.fillStyle='#296b41'; for(let y=Math.floor(y0/band/2)*band*2;y<y1;y+=band*2)if(y+band>y0)c.fillRect(x0,Math.max(y,y0),x1-x0,Math.min(band,y+band-y0)); this.pool(c,x0,y0,x1,y1) },
  ball(c,x,y,r,spin=0,lift=0){ c.fillStyle='rgba(8,40,20,.35)';c.beginPath();c.ellipse(x+3+lift*.25,y+r*.75+lift*.15,r*.95,r*.5,0,0,7);c.fill(); y-=lift;
    c.save();c.translate(x,y);c.fillStyle='#fff';c.beginPath();c.arc(0,0,r,0,7);c.fill();c.clip();c.rotate(spin);c.fillStyle='#17212b'; for(let i=0;i<5;i++){const a=i*1.2566;c.beginPath();c.arc(Math.cos(a)*r*.92,Math.sin(a)*r*.92,r*.3,0,7);c.fill()} c.beginPath();c.arc(0,0,r*.34,0,7);c.fill();c.restore();
    c.strokeStyle='rgba(10,30,40,.5)';c.lineWidth=1;c.beginPath();c.arc(x,y,r,0,7);c.stroke() },
  // seen from above, facing angle a
  man(c,x,y,a,c1,c2,step=0){ c.save();c.translate(x,y);c.fillStyle='rgba(8,40,20,.3)';c.beginPath();c.ellipse(5,8,19,14,0,0,7);c.fill();c.rotate(a+Math.PI/2);
    const s=Math.sin(step)*8;c.fillStyle='#17212b';c.beginPath();c.ellipse(-6,-2-s,4,8,0,0,7);c.ellipse(6,-2+s,4,8,0,0,7);c.fill();
    c.fillStyle='#b9764c';c.beginPath();c.ellipse(-17,2+s*.6,4,7,.3,0,7);c.ellipse(17,2-s*.6,4,7,-.3,0,7);c.fill();
    c.fillStyle=c1;c.beginPath();c.roundRect(-17,-8,34,17,8);c.fill();c.fillStyle=c2;c.fillRect(-4,-8,8,17);c.strokeStyle='rgba(10,20,30,.55)';c.lineWidth=1.5;c.beginPath();c.roundRect(-17,-8,34,17,8);c.stroke();
    c.fillStyle='#2a1a12';c.beginPath();c.arc(0,-1,8,0,7);c.fill();c.fillStyle='#b9764c';c.beginPath();c.arc(0,-5,5,Math.PI,0);c.fill();c.restore() },
  // standing, seen from the front or behind, feet at x,y; k scales
  stand(c,x,y,k,c1,c2,back=false){ c.save();c.translate(x,y);c.scale(k,k);c.fillStyle='rgba(8,40,20,.35)';c.beginPath();c.ellipse(5,2,22,6,0,0,7);c.fill();c.fillStyle='#17212b';c.fillRect(-10,-30,8,30);c.fillRect(2,-30,8,30);c.fillStyle=c1;c.beginPath();c.roundRect(-17,-74,34,46,8);c.fill();c.fillStyle=c2;c.fillRect(-4,-74,8,46);c.strokeStyle='#17212b';c.lineWidth=1.5;c.beginPath();c.roundRect(-17,-74,34,46,8);c.stroke();c.fillStyle='#b9764c';c.beginPath();c.arc(0,-84,11,0,7);c.fill();c.fillStyle='#2a1a12';c.beginPath();c.arc(0,-87,11,back?0:Math.PI,back?7:0);c.fill();c.restore() },
  text(c,s,x,y,size,fill='#fff',align='center'){ c.font=`800 condensed ${Math.round(size*.88)}px Archivo,system-ui,sans-serif`;c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';c.lineWidth=size*.18;c.strokeStyle='#0b0f10';c.strokeText(s,x,y);c.fillStyle=fill;c.fillText(s,x,y) }
};
let rt=null;
// Everything in a drill moves quicker the better you are at it. level 0-1. The two that already speed up on their own get less.
const faster=(id,level=0)=>1+(Drills[id]?.quick??.45)*U.clamp(level,0,1);
// opt: {mode:'real'|'demo'|'try', level 0-1, foot 'R'|'L', kit, rival, onDone(avg,scores), onQuit()}
// prev: scores of earlier runs today, only to show them beside this one
// demo: the bot plays 2 attempts with a ghost finger, no score kept.  try: slow, prompted, repeats until 50+ (at most 4).  real: 3-2-1, then scored.
function play(id,opt) {
  const mode=opt.mode||'real', cv=document.getElementById('cv'), stage=document.getElementById('stage'), c=cv.getContext('2d'), g=Object.create(Drills[id]);
  // three scored attempts, from plain to tricky: drills know five steps of difficulty, rt.i is the step
  const STEP=[0,1+Math.round(Math.random()),3+Math.round(Math.random())]; let done=0;
  const reps=mode==='demo'?2:mode==='try'?4:g.reps, pace=mode==='real'?faster(id,opt.level):mode==='demo'?.62:.6;
  stage.hidden=false; Sound.on();
  let raf, last=0, state='ready', wait=0, shake=0, bits=[], pop=null, dead=false, V={}, clock=0, ghost={x:180,y:500,d:false,a:0,trail:[]}, tick=0;
  rt={W,H,g,mode,level:mode==='real'?(opt.level||0):0,foot:opt.foot||'R',kit:opt.kit,rival:opt.rival,scores:[],i:0,t:0,Sound,Draw,get state(){return state},
    rand:(a,b)=>a+Math.random()*(b-a), clamp:U.clamp,
    // bend towards the natural side of the strong foot is full, the outside of the boot gives less. dir<0 bends left
    bend:dir=>(rt.foot==='R')===(dir<0)?1:.65,
    press(x,y){ if(state!=='live'||ghost.d)return; ghost.d=true;ghost.x=x;ghost.y=y;ghost.trail=[];g.down?.(rt,{x,y,t:clock}) },
    drag(x,y){ if(state!=='live'||!ghost.d)return; ghost.x=x;ghost.y=y;ghost.trail.push([x,y]);g.move?.(rt,{x,y,t:clock}) },
    release(x=ghost.x,y=ghost.y){ if(!ghost.d)return; ghost.d=false;ghost.x=x;ghost.y=y;if(state==='live')g.up?.(rt,{x,y,t:clock}) },
    get ghost(){return ghost},
    burst(x,y,n=16,cols=['#fff','#f7c948','#dfe6e6']){ if(calm)return; for(let i=0;i<n;i++)bits.push({x,y,vx:(Math.random()-.5)*320,vy:-Math.random()*300-40,l:1,c:cols[i%cols.length],a:Math.random()*6}) },
    shake(n){ if(!calm)shake=n },
    end(pts,label,x=W/2,y=H*.45){ if(state!=='live')return; pts=Math.round(U.clamp(pts,0,100)); rt.scores.push(pts); if(mode==='real')opt.onRep?.([...rt.scores]); state='after'; wait=mode==='real'?1.15:1.5; ghost.d=false; pop={pts,label,x:U.clamp(x,80,W-80),y:U.clamp(y,150,H-150),t:0};
      if(pts>=85){Sound.crowd();Sound.tone(660,.12,'triangle',.15);setTimeout(()=>Sound.tone(990,.2,'triangle',.15),90);rt.burst(x,y,28)} else if(pts>=50)Sound.tone(520,.15,'triangle',.12); else {Sound.tone(150,.25,'sawtooth',.05);rt.shake(7)} Sound.buzz(pts>=85?[20,30,40]:25) }
  };
  const fit=()=>{ const r=cv.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2.5); cv.width=r.width*d;cv.height=r.height*d; const k=Math.min(r.width/W,r.height/H); V={d,k,ox:(r.width-W*k)/2,oy:(r.height-H*k)/2,l:r.left,t:r.top,x0:-(r.width-W*k)/2/k,y0:-(r.height-H*k)/2/k}; V.x1=W-V.x0;V.y1=H-V.y0; rt.V=V };
  const pt=e=>({x:(e.clientX-V.l-V.ox)/V.k,y:(e.clientY-V.t-V.oy)/V.k,t:performance.now()/1000});
  let pid=null, held=null, early=false; const human=mode!=='demo';
  // the phone took the finger away (a call, a system gesture): never let that count as a shot
  const lost=e=>{ if(e.pointerId!==pid)return; pid=null; if(state!=='live')return; if(g.path)g.path=null; else if(g.thumb)g.thumb=null; else g.up?.(rt,held) };
  const on={pointerdown(e){ e.preventDefault(); if(!human||pid!==null)return; pid=e.pointerId; held=pt(e); try{cv.setPointerCapture(pid)}catch{} early=state!=='live'; if(!early)g.down?.(rt,held) },
    pointermove(e){ if(e.pointerId!==pid)return; const from=held; held=pt(e); if(state!=='live')return; if(early){ early=false; if(g.late)g.down(rt,{...from,t:held.t}) } for(const q of (e.getCoalescedEvents?.()||[]).slice(0,-1))g.move?.(rt,{...pt(q),t:held.t}); g.move?.(rt,held) },
    pointerup(e){ if(e.pointerId!==pid)return; pid=null; if(state==='live')g.up?.(rt,pt(e)) }, pointercancel:lost, lostpointercapture:lost};
  for(const k in on)cv.addEventListener(k,on[k]); addEventListener('resize',fit);
  const quit=document.getElementById('quit');
  const stop=()=>{ dead=true;cancelAnimationFrame(raf);for(const k in on)cv.removeEventListener(k,on[k]);removeEventListener('resize',fit);stage.hidden=true;quit.onclick=null };
  quit.onclick=()=>{ stop(); opt.onQuit?.() }; quit.textContent=mode==='demo'?T('Skip','Saltar'):'×'; quit.setAttribute('aria-label',T('Leave','Salir'));
  const begin=()=>{ rt.t=0; g.start(rt,mode==='real'?rt.i:0); state='ready'; ghost.d=false; ghost.trail=[]; wait=mode==='real'?(rt.i?.9:3):mode==='try'?(rt.i?1.2:2.4):1.2; tick=Math.ceil(wait) };
  const finish=()=>{ const s=[...rt.scores],a=Math.round(U.avg(s)); stop(); opt.onDone?.(a,s) };
  const banner=(s,y,size,bg='rgba(8,12,13,.88)',fg='#fff')=>{ if(!s)return; let words=s.split(' '),lines=[''],f=`800 condensed ${Math.round(size*.88)}px Archivo,system-ui,sans-serif`; c.font=f; for(const w of words){const l=lines.at(-1);if(l&&c.measureText(l+' '+w).width>300)lines.push(w);else lines[lines.length-1]=l?l+' '+w:w} const h=lines.length*size*1.12+18,w=Math.max(...lines.map(l=>c.measureText(l).width))+32; c.fillStyle=bg;c.beginPath();c.roundRect(W/2-w/2,y-h/2,w,h,12);c.fill();c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';lines.forEach((l,i)=>c.fillText(l,W/2,y-h/2+9+size*1.12*(i+.5)+1)) };
  const hand=()=>{ const d=ghost.d; ghost.a+=((d?1:.55)-ghost.a)*.3; if(ghost.trail.length>1){c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=9;c.lineCap=c.lineJoin='round';c.beginPath();ghost.trail.slice(-24).forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke()}
    c.save();c.globalAlpha=ghost.a;c.translate(ghost.x,ghost.y);if(d){c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.arc(0,0,24,0,7);c.stroke()} c.scale(d?.92:1.05,d?.92:1.05);c.fillStyle='#fff';c.strokeStyle='#0b0f10';c.lineWidth=2.5;c.beginPath();c.moveTo(-7,2);c.arc(0,0,7.5,Math.PI,0);c.lineTo(8,24);c.lineTo(22,30);c.quadraticCurveTo(28,33,26,42);c.lineTo(22,62);c.lineTo(-6,62);c.lineTo(-20,42);c.quadraticCurveTo(-23,34,-15,34);c.lineTo(-7,40);c.closePath();c.fill();c.stroke();c.restore() };
  function frame(now) {
    if(dead)return; const real=Math.min(.034,(now-last)/1000||0), dt=real*pace; last=now; clock+=dt;
    if(state==='ready'){ wait-=real; if(mode==='real'&&!rt.i&&wait<tick-1&&wait>0){tick--;Sound.tone(440,.08,'triangle',.12)} if(wait<=0){state='live'; Sound.whistle(); if(g.hold&&pid!==null)g.down(rt,held)} }
    else if(state==='live'){ rt.t+=dt; if(!human)g.bot(rt); if(state==='live')g.update(rt,dt) }
    else if(state==='after'){ wait-=real; pop.t+=real; g.after?.(rt,dt); if(wait<=0){ const good=rt.scores.at(-1)>=50; done++; rt.i=mode==='real'?STEP[done]??done:done; pop=null; if(done>=reps||(mode==='try'&&good)){ finish(); return } begin() } }
    c.setTransform(V.d*V.k,0,0,V.d*V.k,V.d*V.ox,V.d*V.oy); if(shake>0){shake=Math.max(0,shake-real*22);c.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake)}
    c.save(); g.draw(rt,c); c.restore();
    bits=bits.filter(b=>(b.l-=real*.9)>0); for(const b of bits){b.x+=b.vx*real;b.y+=b.vy*real;b.vy+=520*real;b.a+=real*8;c.save();c.translate(b.x,b.y);c.rotate(b.a);c.fillStyle=b.c;c.fillRect(-4,-2.5,8,5);c.restore()}
    const top=V.y0+30;
    if(mode==='real')for(let was=opt.prev||[],N=was.length+g.reps,at=was.length+done,i=0;i<N;i++){const x=W/2+18+(i-(N-1)/2)*42,s=i<was.length?was[i]:rt.scores[i-was.length];c.fillStyle=s==null?(i===at?'#fff':'rgba(120,140,144,.42)'):s>=85?'#f7c948':s>=50?'#dfe6e6':'#e4573d';c.beginPath();c.roundRect(x-18,top-13,36,26,6);c.fill();if(s!=null||i===at){c.fillStyle='#0b0f10';c.font='800 condensed 0px Archivo,system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(s??'•',x,top+1)}}
    else { const s=mode==='demo'?T('Watch how it works','Mirá cómo se hace'):T('Your try, slow motion','Probá vos, cámara lenta'); c.font='800 condensed 0px Archivo,system-ui,sans-serif'; const w=c.measureText(s).width+24, x=Math.max(W/2+6,V.x0+(mode==='demo'?84:62)+w/2); c.fillStyle='#f7c948';c.beginPath();c.roundRect(x-w/2,top-15,w,30,8);c.fill();c.fillStyle='#0b0f10';c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,top+1) }
    if(mode!=='real'&&state==='live')banner(g.cue?.(rt)||'',92,25);
    if(state==='ready'){ banner(g.ready?.(rt)||'',mode==='real'&&rt.i?92:150,23); if(!rt.i&&mode==='real')Draw.text(c,String(Math.max(1,Math.ceil(wait))),W/2,H*.5,120) ; else if(mode==='try'&&!rt.i)Draw.text(c,T('Get ready','Preparate'),W/2,H*.5,54) }
    if(!human&&state!=='after')hand();
    if(pop){const e=Math.min(1,pop.t*7),z=1.4-.4*e; if(mode==='real')Draw.text(c,pop.pts,pop.x,pop.y-22,54*z,pop.pts>=85?'#f7c948':pop.pts>=50?'#fff':'#ff8f78'); Draw.text(c,pop.label,W/2,pop.y+22,mode==='real'?25:34*z); if(mode==='try'&&pop.pts<50&&rt.i<reps-1)Draw.text(c,T('Again','Otra vez'),W/2,pop.y+58,22) }
    raf=requestAnimationFrame(frame);
  }
  fit(); last=performance.now(); begin(); raf=requestAnimationFrame(frame);
  return {stop};
}
window.Drills=Drills; window.Engine={play,faster,Sound,Draw,calm,get rt(){return rt}};
}
