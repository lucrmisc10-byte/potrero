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
// meets a night (measured with dev/totals.html). The short pass (rondo) has none: it decides his simple passes, which are not plays.
// Under day: what he plays every day, one attempt each. The ones he meets most come in two different situations (2), the
// others in one (1), and what is odd in his position is left out.
{ const P={
  GK:[{saves:9,claim:7,rondo:0},{pass:0,control:0},{}],
  CB:[{header:3,tackle:2,intercept:1,rondo:0},{mark:1,block:1},{pass:0,control:0,dribble:0,cross:0,run:0,finish:0}],
  FB:[{tackle:4,cross:2,mark:1,rondo:0},{header:2,intercept:1,dribble:1,pass:1,block:0},{control:0,run:0,finish:0}],
  MF:[{rondo:0,tackle:6,intercept:3,pass:2},{header:2,dribble:1,control:0,cross:1,run:1,finish:0},{mark:1,block:0}],
  WG:[{dribble:5,cross:5,pass:5,rondo:0},{finish:2,header:2,run:1,control:1},{tackle:3,intercept:2,mark:0,block:0}],
  ST:[{finish:5,dribble:6,header:4,rondo:0},{control:2,run:1,pass:1},{tackle:2,intercept:1,mark:0,cross:0,block:0}]};
  const D={
  GK:{saves:3,claim:3,rondo:1},
  CB:{header:2,tackle:2,intercept:2,rondo:1,mark:1,block:1},
  FB:{tackle:2,cross:2,mark:2,rondo:1,header:1,intercept:1,dribble:1,pass:1},
  MF:{tackle:2,intercept:2,pass:2,rondo:1,header:1,dribble:1,cross:1,run:1},
  WG:{dribble:2,cross:2,pass:2,rondo:1,finish:1,header:1,control:1,tackle:1,intercept:1},
  ST:{finish:2,dribble:2,header:2,rondo:1,control:1,run:1,pass:1,tackle:1}};
  for(const r in P){ ROLES[r].day=D[r]; ROLES[r].groups=P[r].map(g=>Object.keys(g)); ROLES[r].plays=Object.assign({},...P[r]) } }
window.TRAINS={run:['move','pace'],control:['touch','strength'],finish:['shoot'],header:['aerial','strength'],pass:['pass'],rondo:['pass','touch'],dribble:['dribble','pace'],cross:['pass','stamina'],tackle:['tackle','strength'],intercept:['move','tackle','stamina'],saves:['keep','pace'],claim:['aerial','keep'],block:['tackle','strength'],mark:['move','tackle','stamina']};
}
// Each skill's colour, the same in training, in the match and in the report.
window.TINT={run:'#2678ae',control:'#a86d00',finish:'#c93f27',pass:'#1f6f8b',cross:'#7a4fa3',dribble:'#b0552a',header:'#355c9a',tackle:'#8a3324',intercept:'#4d6a2d',saves:'#0e2a3d',claim:'#5d4a8a',block:'#6b3f2a',mark:'#2f6b57',rondo:'#2b7a4b',physical:'#0e2a3d'};
// Three match situations for each skill, taking turns from day to day: [name, name in Spanish, what is going on, in Spanish].
window.SITS={
run:[['Through the middle','Por el medio','Your midfielder looks up. Go behind them, not a second before.','Tu volante levanta la cabeza. Andá a la espalda, ni un segundo antes.'],['To the far post','Al segundo palo','The ball is on the wing. The space is on the other side.','La pelota está en la banda. El espacio está del otro lado.'],['Counter-attack','De contra','They all came forward. There is half a pitch behind them.','Se vinieron todos. Hay media cancha a sus espaldas.']],
control:[['Between the lines','Entre líneas','You get it with a turn to make. One touch and you are facing goal.','Te llega para girar. Un toque y quedás de frente al arco.'],['The long ball','El pelotazo','It has been in the air for ever. Bring it down as if it were easy.','Viene del cielo. Bajala como si fuera fácil.'],['Marker on your back','Con la marca encima','You can feel their breath. A soft touch, away from them.','Lo tenés respirándote en la nuca. Un toque suave, lejos.']],
finish:[['Edge of the box','Al borde del área','It falls to you and there is nobody else to ask.','Te queda a vos y no hay a quién pedirle.'],['Free kick','Tiro libre','Everybody is in the wall, and the whole ground holds its breath.','Todos en la barrera y la cancha entera en silencio.'],['Penalty','Penal','You, the keeper and twelve steps. Nobody else wants it.','Vos, el arquero y doce pasos. Nadie más la quiere.']],
pass:[['The killer ball','El pase gol','There is one gap, and it opens for one second.','Hay un solo hueco y se abre un segundo.'],['In from the touchline','Desde la raya','They push you to the wing. Your team-mate comes to meet you.','Te cierran contra la banda. Tu compañero te viene a buscar.'],['Two against two','Dos contra dos','You steal it and off you go. Find the runner before they get back.','La robaste y salieron. Encontralo antes de que vuelvan.']],
cross:[['To the penalty spot','Al punto del penal','You get past on the wing and your striker is arriving.','Desbordaste y tu nueve está llegando.'],['Early cross','Centro de primera','Nobody has got back yet. Put it in now.','Todavía no volvió nadie. Tirala ya.'],['From the other wing','Desde la otra banda','You swapped sides and the striker changes direction to lose the marker.','Cambiaste de banda y el nueve cambia el pique para sacarse la marca.']],
dribble:[['Through the middle','Por el medio','They come at you one after the other.','Te salen de a uno.'],['Against the touchline','Contra la raya','No room at all, and the stand on top of you.','Sin lugar, con la tribuna encima.'],['The last defender','Mano a mano','Beat them and there is only grass ahead. They will bluff.','Lo pasás y queda solo pasto. Te va a amagar.']],
header:[['The cross','El centro','It comes from the wing with your name on it.','Viene de la banda con tu nombre.'],['Corner','Córner','Twenty people in the box, and you have to be the highest.','Veinte en el área, y vos tenés que saltar más.'],['Down for a team-mate','Bajala para el compañero','The keeper has you covered. Somebody else is free.','El arquero te tiene tapado. Hay otro libre.']],
tackle:[['One against one','Uno contra uno','They run at you and there is nobody behind.','Te encara y atrás no hay nadie.'],['The quick winger','El wing rápido','They want to go outside, then inside, then outside again.','Quiere ir por afuera, por adentro y otra vez por afuera.'],['The trickster','El gambeteador','Everything is a feint until the ball leaves the foot.','Todo es amague hasta que suelta la pelota.']],
intercept:[['They play around you','El toque de ellos','Olé, says the stand. Shut them up.','La tribuna canta ole. Callalos.'],['Press the back four','Presión arriba','They are playing out from the back. One mistake and it is a goal.','Salen jugando. Un error y es gol.'],['Midfield on the move','El medio que rota','They pass, move and pass again.','Tocan, se mueven y vuelven a tocar.']],
rondo:[['Keep it','Que no la toquen','You are winning and the clock is on your side.','Van ganando y el reloj juega para ustedes.'],['Squeezed on the wing','Apretados en la banda','They lock you in by the touchline. Play your way out.','Los encierran contra la raya. Salgan jugando.'],['Everybody moves','Todos se mueven','Nobody stands still, them or you.','Nadie se queda quieto, ni ellos ni ustedes.']],
saves:[['Shot from the edge','Remate del borde','They let fly. It is you or the net.','Le pegan con todo. Sos vos o la red.'],['Penalty against','Penal en contra','The whole ground is looking at you.','La cancha entera te mira a vos.'],['Free kick against','Tiro libre en contra','It comes over the wall and you see it late.','Viene por arriba de la barrera y la ves tarde.']],
claim:[['Cross into the box','Centro al área','The box is yours. Let them know.','El área es tuya. Que se enteren.'],['Their corner','Córner en contra','Everybody is on top of you.','Los tenés a todos encima.'],['Out of the sky','Pelotazo al área','It goes up into the lights and comes down on you.','Sube hasta las luces y te cae encima.']],
block:[['Shot in the box','Remate en el área','They roll it across and look for the gap.','La mueve y busca el hueco.'],['First-time shot','De primera','No feint, no time. Get in the way.','Sin amague y sin tiempo. Metete en el medio.'],['The dummy','El amague','They want you on the floor. Stay up.','Te quiere en el piso. Aguantá de pie.']],
mark:[['Your striker','El nueve de ellos','Ninety minutes together. Do not lose them now.','Noventa minutos juntos. No lo pierdas ahora.'],['The target man','El nueve de área','Comes short to drag you out, then spins.','Viene corto para sacarte y gira.'],['The quick one','El rápido','One step the wrong way and they are gone.','Un paso en falso y se te fue.']]};
