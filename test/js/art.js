// SVG art: shirts, kits, the stadium hero.
{
const esc=U.esc;
let uid=0;
function shirt(c,name='',num='') {
  const id='k'+(++uid), P='M30 8 42 4Q50 11 58 4L70 8 94 26 82 42 74 36V96H26V36L18 42 6 26Z', b=c.c2;
  const pat={plain:`<path d="M42 4Q50 11 58 4L60 5Q50 16 40 5ZM6 26l12 16 4-3L10 23ZM94 26 82 42l-4-3 12-16Z" fill="${b}"/>`,stripes:[12,30,48,66,84].map(x=>`<rect x="${x-3}" width="9" height="100" fill="${b}"/>`).join(''),hoop:`<rect y="42" width="100" height="21" fill="${b}"/>`,sash:`<path d="M22 6 36 2 80 84V100H72Z" fill="${b}"/>`,halves:`<rect x="50" width="50" height="100" fill="${b}"/>`,vee:`<path d="M24 14 50 58 76 14 86 20 50 78 14 20Z" fill="${b}"/>`}[c.pat];
  return `<clipPath id="${id}"><path d="${P}"/></clipPath><g clip-path="url(#${id})"><rect width="100" height="100" fill="${c.c1}"/>${pat}<path d="M62 0h40v100H66Q76 50 62 0Z" fill="#04121d" opacity=".16"/></g><path d="${P}" fill="none" stroke="#0e2a3d" stroke-width="1.8" stroke-linejoin="round"/>${num!==''?`<g font-family="Big Shoulders Display,Impact,sans-serif" font-weight="900" text-anchor="middle" fill="#fff" stroke="#0e2a3d" paint-order="stroke" stroke-linejoin="round"><text x="50" y="33" font-size="${Math.min(12,74/Math.max(4,name.length)*1.35)}" stroke-width="3">${esc(name.toUpperCase())}</text><text x="50" y="77" font-size="46" stroke-width="6">${esc(num)}</text></g>`:''}`;
}
const kit=id=>`<svg viewBox="0 0 100 100" aria-hidden="true">${shirt(CLUB[id])}</svg>`;
function scene(c,name,num,night) {
  const a=night?['#0b2233','#1f5b86']:['#58aee6','#d3ecfb']; let crowd='';
  for(let r=0;r<7;r++)for(let i=0;i<41;i++)crowd+=`<circle cx="${i*10+(r%2)*5}" cy="${128+r*10}" r="3.6" fill="${[c.c1,c.c2,'#ffffff','#e2b08a','#24567c'][(i*7+r*11+i*r)%5]}"/>`;
  const light=x=>`<path d="M${x-3} 126V84h6v42Z" fill="${night?'#3d6c8f':'#3f7ba5'}"/><rect x="${x-20}" y="66" width="40" height="22" rx="3" fill="#24567c"/>${[0,1,2,3,4,5].map(k=>`<circle cx="${x-13+k%3*13}" cy="${72+(k>2)*10}" r="4" fill="${night?'#fffbe0':'#cfe6f5'}"/>`).join('')}${night?`<path d="M${x-20} 88 ${x-90} 300H${x+90}L${x+20} 88Z" fill="#fff" opacity=".09"/>`:''}`;
  let paper=''; for(let i=0;i<46;i++)paper+=`<rect x="${(i*151+i*i*13)%400}" y="${(i*89+i*i*7)%200}" width="5" height="8" transform="rotate(${i*37} ${(i*151+i*i*13)%400} ${(i*89+i*i*7)%200})" fill="${i%5?'#fff':'#f6b40e'}"/>`;
  return `<svg class="scene" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sk" x2="0" y2="1"><stop stop-color="${a[0]}"/><stop offset="1" stop-color="${a[1]}"/></linearGradient></defs><rect width="400" height="300" fill="url(#sk)"/>${light(48)}${light(352)}<path d="M0 118Q200 104 400 118V204H0Z" fill="#1d4468"/>${crowd}<rect y="196" width="400" height="14" fill="#fff"/><rect y="210" width="400" height="90" fill="${night?'#2e7a3c':'#48a657'}"/><path d="M0 236H400V262H0Z" fill="${night?'#348544':'#54b364'}"/>${paper}
  <ellipse cx="212" cy="296" rx="78" ry="9" fill="#08281a" opacity=".45"/><g transform="translate(118 74)"><path d="M24 62 8 128q-2 12 8 12t10-10l12-56ZM140 62l16 66q2 12-8 12t-10-10l-12-56Z" fill="#b9764c"/><path d="M140 62l16 66q2 12-8 12-4-34-20-60Z" fill="#8f5634"/><path d="M42 160h80l6 70H88l-6-32-6 32H36Z" fill="${c.pat==='plain'&&c.c1!=='#ffffff'?c.c2:'#17212b'}" stroke="#0e2a3d" stroke-width="2"/><rect x="70" y="0" width="24" height="26" fill="#a2653f"/><g transform="translate(0 6) scale(1.64)">${shirt(c,name,num)}</g><ellipse cx="82" cy="-12" rx="22" ry="27" fill="#b9764c"/><path d="M59-6Q54-43 82-43t23 37q-2 14-9 17-14 6-28 0-7-4-9-17Z" fill="#2a1a12"/><path d="M96-38q12 10 9 32-2 14-9 17 6-24 0-49Z" fill="#160c07"/></g></svg>`;
}
window.Art={shirt,kit,scene};
}
