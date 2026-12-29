// Clubs in the 2027 Primera. Strengths are placeholder guesses to tune, not real ratings.
// id, name, strength, main colour, second colour, shirt pattern
{
const rows = [
['ARG','Argentinos',74,'#d3202b','#ffffff','plain'],['ATU','Atl. Tucumán',68,'#74b8e6','#ffffff','stripes'],
['BAN','Banfield',67,'#0d7a43','#ffffff','stripes'],['BAR','Barracas Central',67,'#d3202b','#ffffff','stripes'],
['BEL','Belgrano',71,'#5fb4e5','#10161c','plain'],['BOC','Boca',81,'#0b3a82','#f7c600','hoop'],
['CCO','Central Córdoba',68,'#16181b','#ffffff','stripes'],['DYJ','Defensa y Justicia',69,'#f5d000','#0d7a43','plain'],
['MAD','Dep. Madryn',61,'#f2c500','#16181b','stripes'],['RIE','Dep. Riestra',68,'#16181b','#ffffff','plain'],
['EST','Estudiantes',77,'#d3202b','#ffffff','stripes'],['GLP','Gimnasia LP',67,'#ffffff','#16305f','hoop'],
['GME','Gimnasia Mza.',63,'#ffffff','#16181b','stripes'],['GOD','Godoy Cruz',65,'#1c4fa3','#ffffff','plain'],
['HUR','Huracán',72,'#ffffff','#d3202b','plain'],['IND','Independiente',74,'#cf1b26','#ffffff','plain'],
['IRV','Ind. Rivadavia',71,'#17427f','#ffffff','plain'],['INS','Instituto',67,'#d3202b','#ffffff','stripes'],
['LAN','Lanús',76,'#7a1f35','#ffffff','plain'],['NOB',"Newell's",68,'#d3202b','#16181b','halves'],
['PLA','Platense',70,'#ffffff','#6b3f23','hoop'],['RAC','Racing',79,'#74b8e6','#ffffff','stripes'],
['RIV','River',82,'#ffffff','#d8202c','sash'],['CEN','Rosario Central',78,'#123f8c','#f7c600','stripes'],
['SLO','San Lorenzo',72,'#17346e','#c81f2d','stripes'],['SAR','Sarmiento',64,'#0f7d45','#ffffff','plain'],
['TAL','Talleres',74,'#14264d','#ffffff','stripes'],['TIG','Tigre',71,'#1b438f','#d3202b','hoop'],
['UNI','Unión',69,'#d3202b','#ffffff','stripes'],['VEL','Vélez',75,'#ffffff','#1b438f','vee']];
window.CLUBS = rows.map(([id,name,str,c1,c2,pat]) => ({id,name,str,c1,c2,pat}));
window.CLUB = Object.fromEntries(CLUBS.map(c => [c.id,c]));
// The extra "clásicos" matchday. The last few pairs have no classic rival in the division.
window.DERBIES = 'BOC-RIV RAC-IND HUR-SLO EST-GLP CEN-NOB BEL-TAL LAN-BAN GOD-IRV TIG-PLA VEL-ARG ATU-CCO BAR-RIE INS-UNI SAR-DYJ MAD-GME'.split(' ').map(p => p.split('-'));
// The eleven skills, 1-99. [English, Spanish]
window.SKILLS={pace:['Pace','Velocidad'],strength:['Strength','Fuerza'],stamina:['Stamina','Resistencia'],aerial:['Heading','Cabezazo'],touch:['Touch','Control'],dribble:['Dribbling','Gambeta'],pass:['Passing','Pase'],shoot:['Shooting','Remate'],move:['Movement','Movimiento'],tackle:['Tackling','Quite'],keep:['Goalkeeping','Arquero']};
// Roles. w: how much each skill counts towards the overall in that role (sums to 1).
// core drills come every day; the third takes turns through alt.
window.ROLES={
GK:{name:['Goalkeeper','Arquero'],short:['GK','ARQ'],slots:1,core:['saves','claim'],alt:['rondo','control'],w:{keep:.66,aerial:.1,strength:.06,pace:.06,pass:.06,touch:.06}},
CB:{name:['Centre-back','Marcador central'],short:['CB','CEN'],slots:2,core:['tackle','header'],alt:['intercept','block','mark','rondo'],w:{tackle:.32,aerial:.2,strength:.17,move:.1,pace:.09,pass:.07,stamina:.05}},
FB:{name:['Full-back','Lateral'],short:['FB','LAT'],slots:2,core:['tackle','cross'],alt:['mark','dribble','intercept','block'],w:{tackle:.24,pace:.2,stamina:.17,pass:.15,dribble:.09,move:.08,strength:.07}},
MF:{name:['Midfielder','Volante'],short:['MF','VOL'],slots:3,core:['rondo','control'],alt:['pass','intercept','dribble','tackle','finish'],w:{pass:.28,touch:.18,stamina:.14,move:.12,tackle:.12,dribble:.08,shoot:.08}},
WG:{name:['Winger','Extremo'],short:['WG','EXT'],slots:2,core:['dribble','cross'],alt:['run','finish','control'],w:{dribble:.26,pace:.24,pass:.14,shoot:.13,move:.12,touch:.11}},
ST:{name:['Striker','Delantero'],short:['ST','DEL'],slots:1,core:['finish','run'],alt:['control','header','dribble'],w:{shoot:.32,move:.2,touch:.13,pace:.12,aerial:.12,strength:.11}}};
// What each drill trains: main skill first (full gain), then side skills (partial gain).
// The skills of each position in three groups: recommended, less common, rare. The number is about how many of those plays he
// meets a night (measured with dev/totals.html). The rondo has none: it decides his simple passes, which are not plays.
// Any of them can be chosen to train; the first three are the suggestion for a new player.
{ const P={
  GK:[{saves:9,claim:7,rondo:0},{pass:0,control:0},{}],
  CB:[{header:3,tackle:2,intercept:1,rondo:0},{mark:1,block:1},{pass:0,control:0,dribble:0,cross:0,run:0,finish:0}],
  FB:[{tackle:4,cross:2,mark:1,rondo:0},{header:2,intercept:1,dribble:1,pass:1,block:0},{control:0,run:0,finish:0}],
  MF:[{rondo:0,tackle:6,intercept:3,pass:2},{header:2,dribble:1,control:0,cross:1,run:1,finish:0},{mark:1,block:0}],
  WG:[{dribble:5,cross:5,pass:5,rondo:0},{finish:2,header:2,run:1,control:1},{tackle:3,intercept:2,mark:0,block:0}],
  ST:[{finish:5,dribble:6,header:4,rondo:0},{control:2,run:1,pass:1},{tackle:2,intercept:1,mark:0,cross:0,block:0}]};
  for(const r in P){ ROLES[r].groups=P[r].map(g=>Object.keys(g)); ROLES[r].plays=Object.assign({},...P[r]) } }
window.TRAINS={run:['move','pace'],control:['touch','strength'],finish:['shoot'],header:['aerial','strength'],pass:['pass'],rondo:['pass','touch'],dribble:['dribble','pace'],cross:['pass','stamina'],tackle:['tackle','strength'],intercept:['move','tackle','stamina'],saves:['keep','pace'],claim:['aerial','keep'],block:['tackle','strength'],mark:['move','tackle','stamina']};
}
// Each skill's colour, the same in training, in the match and in the report.
window.TINT={run:'#2678ae',control:'#a86d00',finish:'#c93f27',pass:'#1f6f8b',cross:'#7a4fa3',dribble:'#b0552a',header:'#355c9a',tackle:'#8a3324',intercept:'#4d6a2d',saves:'#0e2a3d',claim:'#5d4a8a',block:'#6b3f2a',mark:'#2f6b57',rondo:'#2b7a4b',physical:'#0e2a3d'};
