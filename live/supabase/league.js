// The shared league on the server (a Supabase edge function). The game's rules are the same files the page uses.
import './shim.js';
import '../js/util.js';
import '../js/data.js';
import '../js/player.js';
import '../js/squads.js';
import '../js/sim.js';
import '../js/match.js';
import '../js/coach.js';
import '../js/paper.js';
import '../js/server.js';

const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Max-Age':'86400'};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{...CORS,'Content-Type':'application/json'}});

export function league({url,secret,fetch:go=fetch,later=p=>p}) {
  const H={apikey:secret,'Content-Type':'application/json',...(secret.startsWith('sb_')?{}:{Authorization:'Bearer '+secret})};
  const rest=async(path,o={})=>{ const r=await go(`${url}/rest/v1/${path}`,{...o,headers:{...H,...o.headers}}); if(!r.ok)throw new Error(`database ${r.status} ${await r.text()}`); return r.status===204||r.status===201?null:r.json() };
  const q=encodeURIComponent, db={
    load:ids=>rest(`docs?select=id,v,data&id=in.(${ids.map(i=>q(`"${i}"`)).join()})`),
    list:p=>rest(`docs?select=id,v,data&id=like.${q(p+'*')}&order=id`),
    commit:w=>rest('rpc/commit_docs',{method:'POST',body:JSON.stringify({w})}),
    orders:async m=>(await rest(`orders?select=n,q,who&match=eq.${q(m)}&order=n`)).map(o=>({...o.q,by:o.who,n:o.n})),
    addOrder:(match,o,who)=>rest('orders',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({match,q:o,who})}),
    async feedback(x,now) { const l=await rest(`feedback?select=n&who=eq.${q(x.who)}&at=gt.${q(new Date(now-864e5).toISOString())}&limit=20`); if(l.length>=20)return false; await rest('feedback',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify(x)}); return true } };
  // a new account. At most 60 an hour, so that nobody can flood the league with invented ones
  async function signup({email,password}) {
    email=String(email||'').trim().toLowerCase(); password=String(password||''); if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||email.length>200)return {error:'email'}; if(password.length<8||password.length>72)return {error:'password'};
    const hour=Math.floor(Date.now()/36e5), [d]=await db.load(['signups']), n=d?.data.hour===hour?d.data.n:0; if(n>=60||!await db.commit([{id:'signups',v:d?.v||0,data:{hour,n:n+1}}]))return {error:'many'};
    const r=await go(`${url}/auth/v1/admin/users`,{method:'POST',headers:H,body:JSON.stringify({email,password,email_confirm:true})}); if(r.ok)return {ok:true};
    const e=await r.json().catch(()=>({})), code=e.error_code||e.code||''; if(code==='email_exists'||code==='user_already_exists')return {error:'exists'}; if(code==='weak_password')return {error:'password'}; if(code==='email_address_invalid'||code==='validation_failed')return {error:'email'}; console.error('signup',r.status,code); return {error:'server'};
  }
  async function who(req) { const t=(req.headers.get('authorization')||'').replace(/^Bearer /i,''); if(t.split('.').length!==3)return null; const r=await go(`${url}/auth/v1/user`,{headers:{apikey:secret,Authorization:'Bearer '+t}}); if(r.status>=500)throw new Error('auth '+r.status); return r.ok?(await r.json()).id||null:null }
  return async req=>{
    if(req.method==='OPTIONS')return new Response(null,{headers:CORS}); if(req.method!=='POST')return json({error:'bad'},405);
    try{
      const text=await req.text(); if(text.length>2e4)return json({error:'bad'},413); let b; try{ b=JSON.parse(text) }catch{ return json({error:'bad'},400) } const action=String(b.action||''), args=b.args||{};
      if(action==='signup')return json(await signup(args));
      if(action==='tick'){ const r=await window.Server.handle(db,null,'tick',{},Date.now()), left=Math.min(80,+args.chain||0);
        // the nightly call goes on by itself, one match per request, until everything is written down
        if(r.again&&left>0)later(go(`${url}/functions/v1/league`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'tick',args:{chain:left-1}})}).then(x=>x.body?.cancel()).catch(e=>console.error(e))); return json(r) }
      const uid=await who(req); if(!uid)return json({error:'out'},401);
      return json(await window.Server.handle(db,uid,action,args,Date.now()));
    }catch(e){ console.error(e); return json({error:'server'},500) }
  };
}
export function serve(Deno) {
  let secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'); if(!secret)try{ secret=Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}'))[0] }catch{}
  Deno.serve(league({url:Deno.env.get('SUPABASE_URL'),secret,later:p=>globalThis.EdgeRuntime?.waitUntil(p)}));
}
