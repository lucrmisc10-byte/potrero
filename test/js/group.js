// The friends group. It belongs to the people, not to a club: transfers and new careers never remove you from it.
//   members/<id>          one public row per friend, written only by that friend
//   group/main            the group's name
//   data/users/<id>/save  your private career, so phone and PC share it
{
const has=(o,k)=>typeof k==="string"&&Object.prototype.hasOwnProperty.call(o,k);
const num=(x,d=0)=>Number.isFinite(+x)?+x:d, avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const int=(x,max=99999,d=0)=>Math.round(U.clamp(num(x,d),0,max));
const G={state:'loading',id:null,name:'',rows:[],joined:false,canWrite:null,canEdit:false,error:'',onChange(){},onCloud(){}};
let db=null, cloudOk=false;
// one write at a time per document, only when it changed
const lanes={};
function put(path,data) {
  const l=lanes[path]=lanes[path]||{last:'',next:null,busy:false}, j=JSON.stringify(data); if((l.next?JSON.stringify(l.next):l.last)===j)return; l.next=data; if(l.busy)return; l.busy=true;
  (async()=>{ let tries=0; while(l.next){ const d=l.next; l.next=null; try{ await db.doc(path).set(d); l.last=JSON.stringify(d); tries=0; if(G.error){G.error='';G.onChange()} }catch(e){ if(e?.code==='unavailable'&&tries++<2){ l.next=l.next||d; await new Promise(r=>setTimeout(r,800+Math.random()*900)); continue } G.error=e?.code==='invalid_argument'?'readonly':'failed'; G.onChange() } } l.busy=false })();
}
// role, body and skills let a friend play inside other people's matches. Rows from the first version have none.
function skills(d) {
  if(!has(ROLES,d.role)||!d.attrs||!d.body)return {}; const b=d.body;
  const attrs=Object.fromEntries(Object.keys(SKILLS).map(k=>[k,U.clamp(num(d.attrs[k],40),1,97)]));
  // no honest career gets past this, so an edited row cannot wreck everyone else's matches
  const o=Player.overall(attrs,d.role); if(o>88)for(const k in attrs)attrs[k]=Math.round(attrs[k]*88/o);
  return {role:d.role,side:["L","C","R"].includes(d.side)?d.side:"C",sharp:U.clamp(num(d.sharp,1),.7,1.1),body:{h:U.clamp(num(b.h,178),160,205),w:U.clamp(num(b.w,74),50,110),build:["slim","athletic","stocky","powerful"].includes(b.build)?b.build:"athletic",foot:b.foot==="L"?"L":"R",weak:U.clamp(Math.round(num(b.weak,3)),1,5),gift:String(b.gift||"").slice(0,20)},attrs};
}
// The scores a friend trained last: their cards in our duels. After a day and a half without training they go stale,
// and that friend plays on luck (0-50) until the next session.
const FRESH=36*3600e3;
function hand(d) {
  const at=num(d.cardsAt), age=Date.now()-at, out={}; if(!d.cards||typeof d.cards!=='object'||age>FRESH||age<-3600e3)return {cards:{},trained:false};
  for(const k of [...Object.keys(TRAINS),'physical'])if(has(d.cards,k)&&Array.isArray(d.cards[k])){ const l=d.cards[k].slice(0,5).map(x=>x===null?null:int(x,100)); if(l.length)out[k]=l } // null: an attempt left undone
  return {cards:out,trained:Object.keys(out).length>0};
}
// other people's rows are untrusted: keep only known fields in known ranges
function clean(id,d={}) {
  if(!d||!has(CLUB,d.club))return null;
  return {id,name:String(d.name||'?').slice(0,12),num:String(d.num??'').replace(/\D/g,'').slice(0,2)||'9',club:d.club,age:int(d.age,60,17),apps:int(d.apps),goals:int(d.goals),titles:int(d.titles,999),legend:int(d.legend,999999),careers:int(d.careers,999),
    form:(Array.isArray(d.form)?d.form:[]).filter(x=>x!=null).slice(0,15).map(x=>U.clamp(num(x),0,10)),fgoals:int(d.fgoals,200),...hand(d),...skills(d)};
}
function row(S,past) { const f=S.form||[]; return {cards:S.deck?.c||{},cardsAt:S.deck?.at||0,name:S.name,num:String(S.num),club:S.club,age:S.age,apps:S.career.apps,goals:S.career.goals,titles:S.career.titles.length,legend:past.legend+S.career.legend,careers:past.careers+1,form:f.filter(x=>x.r!=null).map(x=>x.r),fgoals:f.reduce((s,x)=>s+x.g,0),role:S.role,side:S.side,body:S.body,attrs:Object.fromEntries(Object.entries(S.attrs).map(([k,v])=>[k,Math.round(v)])),sharp:Player.sharp(f[0]?.t??null)} }
G.friends=()=>G.rows.filter(r=>r.id!==G.id);
G.at=club=>G.friends().filter(r=>r.club===club);
G.ranking=by=>[...G.rows].map(r=>({...r,score:by==='form'?avg(r.form):r.legend})).sort((a,b)=>b.score-a.score||b.goals-a.goals);
// A coach keeps his place in the all-time table, but without skills his row can no longer play in anybody's match.
function former(C,past) { const p=C.played; return {name:C.name,num:String(p.num),club:p.club,age:p.age,apps:p.apps,goals:p.goals,titles:p.titles,legend:past.legend,careers:past.careers,form:[],fgoals:0} }
G.sync=(S,past,blob,C)=>{ if(!db||!G.id)return; if(cloudOk)put(`data/users/${G.id}/save`,blob); if(!G.joined)return; if(S)put('members/'+G.id,row(S,past)); else if(C?.played)put('members/'+G.id,former(C,past)) };
G.join=(S,past)=>{ G.joined=true; put('members/'+G.id,row(S,past)) };
G.leave=async()=>{ G.joined=false; delete lanes['members/'+G.id]; try{ await db.doc('members/'+G.id).delete() }catch{ G.joined=true; G.error='failed'; G.onChange() } };
G.rename=n=>{ const name=String(n).trim().slice(0,24); if(name!==G.name){ delete lanes['group/main']; put('group/main',{name}) } };
G.start=async()=>{
  const off=()=>{G.state='off';G.onChange()}; if(!window.claude?.use)return off();
  const late=setTimeout(()=>{if(G.state==='loading'){G.state='late';G.onChange()}},10000);
  const [d,u]=await Promise.all([claude.use('db'),claude.use('user')]).catch(()=>[]); if(!d||!u){clearTimeout(late);return off()}
  const id=await u.id().catch(()=>null); if(!id){clearTimeout(late);return off()} db=d; G.id=id; G.canEdit=!!(await u.canEdit()); G.canWrite=await u.can('data.write');
  const dead=()=>{clearTimeout(late);off()};
  // the private save stays watched, so progress made on another device arrives here at once
  db.doc(`data/users/${id}/save`).onSnapshot(s=>{ if(s.metadata.fromCache)return; cloudOk=true; G.onCloud(s.exists?s.data():null) },()=>{});
  db.doc('group/main').onSnapshot(s=>{G.name=s.exists?String(s.data().name||'').slice(0,24):'';G.onChange()},()=>{});
  db.collection('members').onSnapshot(s=>{ G.rows=s.docs.map(x=>clean(x.id,x.data())).filter(Boolean); if(!s.metadata.fromCache){clearTimeout(late);G.state='ready';G.joined=s.docs.some(x=>x.id===id)||!!lanes['members/'+id]?.busy} G.onChange() },dead);
};
window.Group=G;
}
