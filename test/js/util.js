// Shared helpers: language, escaping, seeded random.
{
let lang=/^es/i.test(navigator.language)?'es':'en';
window.Lang={get code(){return lang},set(l){lang=l==='es'?'es':'en';document.documentElement.lang=lang}};
window.T=(en,es)=>lang==='es'?es:en;
window.U={
  $:(s,r=document)=>r.querySelector(s), $$:(s,r=document)=>[...r.querySelectorAll(s)],
  esc:s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),
  clamp:(x,a,b)=>Math.max(a,Math.min(b,x)), lerp:(a,b,t)=>a+(b-a)*t, avg:a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0,
  calm:matchMedia('(prefers-reduced-motion: reduce)').matches,
  // seeded generator: same seed, same numbers, on every phone
  rng(seed){ let a=seed>>>0; const r=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
    r.keep=()=>a; r.range=(x,y)=>x+r()*(y-x); r.int=(x,y)=>Math.floor(x+r()*(y-x+1)); r.pick=l=>l[Math.floor(r()*l.length)]; r.norm=(m=0,s=1)=>{let u=0;for(let i=0;i<6;i++)u+=r()-.5;return m+u*s*1.414}; return r },
  hash(...p){ let h=2166136261; for(const c of p.join('|')){h^=c.charCodeAt(0);h=Math.imul(h,16777619)} return h>>>0 }
};
}
