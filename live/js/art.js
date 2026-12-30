// Pictures: club badges drawn here, photographs from img/ (free licence, see README), and the magazine cover for the big days.
{
const esc=U.esc, FACE='Archivo,system-ui,sans-serif', BASE=window.IMG||'img/';
let uid=0;
// a round badge in the club's colours; with a number on it, it stands for a person of that club
function shirt(c,name='',num='') {
  const id='k'+(++uid), b=c.c2;
  const pat={plain:`<circle cx="50" cy="50" r="42" fill="none" stroke="${b}" stroke-width="13"/>`,stripes:[4,29,54,79].map(x=>`<rect x="${x}" width="13" height="100" fill="${b}"/>`).join(''),hoop:`<rect y="36" width="100" height="28" fill="${b}"/>`,sash:`<path d="M-6 6 14-10 108 94 88 110Z" fill="${b}"/>`,halves:`<rect x="50" width="50" height="100" fill="${b}"/>`,vee:`<path d="M0 8 50 62 100 8V38L50 92 0 38Z" fill="${b}"/>`}[c.pat];
  return `<clipPath id="${id}"><circle cx="50" cy="50" r="48"/></clipPath><g clip-path="url(#${id})"><rect width="100" height="100" fill="${c.c1}"/>${pat}<path d="M0 100V62Q50 84 100 62V100Z" fill="#000" opacity=".14"/></g><circle cx="50" cy="50" r="47.5" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="3"/>${num!==''?`<text x="50" y="${50+15.5}" font-family="${FACE}" font-weight="800" font-stretch="75%" font-size="44" text-anchor="middle" fill="#fff" stroke="#0b0f10" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${esc(num)}</text>`:''}`;
}
const kit=id=>`<svg class="kit" viewBox="0 0 100 100" aria-hidden="true">${shirt(CLUB[id])}</svg>`;

// where the subject of each photo is, so it stays in view on any screen
const AT={bowl:'38% 60%',lights:'70% 60%',potrero:'50% 80%',smoke:'50% 80%',joy:'62% 45%',mist:'35% 30%',arms:'80% 35%',board:'40% 40%',back:'50% 25%',alone:'70% 40%',run:'53% 55%',road:'55% 60%',wall:'50% 100%',pass:'70% 60%'};
const UP=['head','juggle'], bg=(k,small)=>`background-image:url(${BASE}${small?'s-':''}${k}.webp);background-position:${small?UP.includes(k)?'50% 0':'50% 50%':AT[k]||'50% 50%'}`;
// the photo of each skill, the same in training, in the match and in the report
const PIC={run:'run',control:'juggle',finish:'kick',header:'head',pass:'pass',rondo:'potrero',dribble:'feet',cross:'corner',tackle:'tackle',intercept:'duel',saves:'dive',claim:'claim',block:'wall',mark:'back',physical:'road'};
const photo=k=>`<div class="ph" style="${bg(k)}" aria-hidden="true"></div>`;
// the top of a screen: photo, two small labels, and the title over its dark lower edge. Text comes already escaped
const head=(pic,{title='',sub='',l='',r='',cls='',html=''}={})=>`<header class="hero ${cls}">${photo(pic)}${l||r?`<div class="top"><span>${l}</span><span>${r}</span></div>`:''}<div class="ttl">${title?`<h1>${title}</h1>`:''}${sub?`<p>${sub}</p>`:''}${html}</div></header>`;

// the cover of the magazine, over whatever screen is there. It changes nothing: closing it shows that screen
let open=null, told="";
const paper=({pic,l='',r='',title,text='',nums=[]})=>`<div class="cv-top">${photo(pic)}<div class="mast" aria-hidden="true">Potrero</div><div class="dt"><span>${l}</span><span>${r}</span></div></div><div class="cv-in"><h1 class="${title.length>24?'long':''}">${title}</h1>${text?`<p>${text}</p>`:''}${nums.length?`<div class="ln">${nums.map(([a,b])=>`<div><b>${a}</b>${b}</div>`).join('')}</div>`:''}`;
function cover(o) { // key: the same day is told only once, even when its screen is drawn again
  if(o.key&&o.key===told)return; told=o.key||""; close(); const d=document.createElement('div'); d.className='cover'; d.setAttribute('role','dialog'); d.setAttribute('aria-modal','true');
  d.innerHTML=`${paper(o)}<button type="button" class="ink">${o.btn||T('Continue','Seguir')}</button></div>`; document.getElementById('app').append(d); open=d;
  const b=d.querySelector('.ink'); b.onclick=()=>{ b.disabled=true; if(open===d)open=null; d.classList.add('off'); setTimeout(()=>d.remove(),380); o.next?.() }; // it stays a moment as a shield, so a double tap does not press what is below b.focus({preventScroll:true}); return d;
}
function close() { open?.remove(); open=null }
addEventListener('keydown',e=>{ if(open&&e.key==='Escape')open.querySelector('.ink').click() });
window.Art={shirt,kit,photo,bg,PIC,head,cover,paper,close};
}
