// Quiz-Avatare (E221): drei verspielte Stile, prozedural als SVG gezeichnet, keine fremden Figuren.
// D Knuddel-Monster, E Sticker-Tiere, F Snacks mit Gesicht. Erzeugt werden die Dateien mit `node werkzeuge/avatare.mjs`.
const T = '#1d2125';
const BUNT = ['#ff8a3d','#ffc83d','#7ed957','#3ec7b4','#4aa8ff','#8f7bff','#ff6fb1','#ff5a5a','#2fbf71','#ffa94d'];
const HG = [['#fff1c9','#ffd88a'],['#d9f7ef','#9fe6d3'],['#e6e3ff','#c3bbff'],['#ffe1ee','#ffb3d1'],['#dff1ff','#a9d8ff'],['#e9f9d9','#bfe9a0'],['#ffe6d6','#ffbf99']];
function rng(seed){ let s=(seed*2654435761)>>>0||1; const n=()=>{ s^=s<<13; s^=s>>>17; s^=s<<5; return ((s>>>0)%100000)/100000; }; for(let i=0;i<12;i++) n(); return n; }
const W = (r,a)=>a[Math.floor(r()*a.length)];
const hell = (hex,f)=>{ const n=parseInt(hex.slice(1),16); const c=[n>>16,(n>>8)&255,n&255].map(v=>Math.round(v+(f>0?(255-v)*f:v*f))); return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join(''); };
let uid=0;
function verlauf(f){ const id='g'+(uid++); return [id, `<radialGradient id="${id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${hell(f,.35)}"/><stop offset=".6" stop-color="${f}"/><stop offset="1" stop-color="${hell(f,-.18)}"/></radialGradient>`]; }
function hintergrund(r){ const [a,b]=W(r,HG); const id='h'+(uid++); let s=`<defs><radialGradient id="${id}" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><rect width="100" height="100" rx="24" fill="url(#${id})"/>`;
  for(let i=0;i<7;i++){ const x=6+r()*88,y=6+r()*88,c=W(r,BUNT); s+= r()<.5?`<circle cx="${x}" cy="${y}" r="${1.2+r()*1.6}" fill="${c}" opacity=".55"/>`:`<rect x="${x}" y="${y}" width="5" height="2.2" rx="1" fill="${c}" opacity=".55" transform="rotate(${r()*180} ${x} ${y})"/>`; } return s; }
// Gesichter: Augenpaar bei (cx±d, y), Mund bei (cx, my)
function gesicht(r, cx, y, d, my, g=1, nur){
  const art = nur ?? W(r,['froh','froh','zwinker','zunge','staunen','lachen','stern','cool','herz']);
  const ea=(x)=>`<ellipse cx="${x}" cy="${y}" rx="${6.5*g}" ry="${7.5*g}" fill="#fff" stroke="${T}" stroke-width="2.5"/><circle cx="${x+1*g}" cy="${y+1*g}" r="${4*g}" fill="${T}"/><circle cx="${x+2.4*g}" cy="${y-1.2*g}" r="${1.6*g}" fill="#fff"/>`;
  const zu=(x)=>`<path d="M${x-5*g} ${y+1} Q${x} ${y-5*g} ${x+5*g} ${y+1}" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`;
  const stern=(x)=>{ let p=''; for(let i=0;i<10;i++){ const w=-Math.PI/2+i*Math.PI/5, rr=i%2?3.2*g:7.5*g; p+=`${i?'L':'M'}${(x+Math.cos(w)*rr).toFixed(1)} ${(y+Math.sin(w)*rr).toFixed(1)}`;} return `<path d="${p}Z" fill="#ffc83d" stroke="${T}" stroke-width="2" stroke-linejoin="round"/>`; };
  const herz=(x)=>`<path d="M${x} ${y+6*g} C${x-9*g} ${y} ${x-6*g} ${y-7*g} ${x} ${y-3*g} C${x+6*g} ${y-7*g} ${x+9*g} ${y} ${x} ${y+6*g}Z" fill="#ff5a5a" stroke="${T}" stroke-width="2"/>`;
  let s='';
  const L=cx-d, R=cx+d;
  if(art==='zwinker') s+=ea(L)+zu(R); else if(art==='lachen') s+=zu(L)+zu(R); else if(art==='stern') s+=stern(L)+stern(R); else if(art==='herz') s+=herz(L)+herz(R);
  else if(art==='cool') s+=`<path d="M${L-9*g} ${y-5*g} H${R+9*g} L${R+7*g} ${y+5*g} Q${R} ${y+8*g} ${cx+3*g} ${y+2*g} H${cx-3*g} Q${L} ${y+8*g} ${L-7*g} ${y+5*g}Z" fill="${T}"/><path d="M${L-4*g} ${y-2*g} l4 0" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>`;
  else s+=ea(L)+ea(R);
  s+=`<ellipse cx="${L-4*g}" cy="${y+10*g}" rx="${5*g}" ry="${3*g}" fill="#ff6fb1" opacity=".45"/><ellipse cx="${R+4*g}" cy="${y+10*g}" rx="${5*g}" ry="${3*g}" fill="#ff6fb1" opacity=".45"/>`;
  if(art==='staunen') s+=`<ellipse cx="${cx}" cy="${my+1}" rx="${4*g}" ry="${5*g}" fill="${T}"/>`;
  else if(art==='zunge') s+=`<path d="M${cx-8*g} ${my-2} Q${cx} ${my+5*g} ${cx+8*g} ${my-2}" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/><path d="M${cx-1*g} ${my+1.5*g} q${3*g} ${9*g} ${7*g} 0Z" fill="#ff6f8f" stroke="${T}" stroke-width="2"/>`;
  else if(art==='cool') s+=`<path d="M${cx-6*g} ${my} Q${cx+2*g} ${my+5*g} ${cx+8*g} ${my-3*g}" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`;
  else s+=`<path d="M${cx-9*g} ${my-2*g} Q${cx} ${my+10*g} ${cx+9*g} ${my-2*g}Z" fill="${T}"/><path d="M${cx-4.5*g} ${my+3.6*g} Q${cx} ${my+0.5*g} ${cx+4.5*g} ${my+3.6*g} Q${cx} ${my+6.6*g} ${cx-4.5*g} ${my+3.6*g}Z" fill="#ff6f8f"/>`;
  return s;
}
function zubehoer(r, cx, top, breite, nur){
  const art = nur ?? W(r,['party','krone','kopfhoerer','schleife','muetze','blume','keins','keins','cap']);
  const c=W(r,BUNT), c2=W(r,BUNT);
  switch(art){
    case 'party': return `<path d="M${cx-11} ${top+3} L${cx+2} ${top-24} L${cx+13} ${top+1}Z" fill="${c}" stroke="${T}" stroke-width="2.5" stroke-linejoin="round" transform="rotate(12 ${cx} ${top})"/><path d="M${cx-6} ${top-6} l14 3 M${cx-2} ${top-14} l9 2" stroke="#fff" stroke-width="3" transform="rotate(12 ${cx} ${top})"/><circle cx="${cx+8}" cy="${top-23}" r="4" fill="${c2}" stroke="${T}" stroke-width="2"/>`;
    case 'krone': return `<path d="M${cx-14} ${top+2} L${cx-15} ${top-14} L${cx-7} ${top-6} L${cx} ${top-18} L${cx+7} ${top-6} L${cx+15} ${top-14} L${cx+14} ${top+2}Z" fill="#ffc83d" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${cx}" cy="${top-4}" r="2.5" fill="#ff5a5a"/>`;
    case 'kopfhoerer': return `<path d="M${cx-breite} ${top+20} Q${cx-breite} ${top-10} ${cx} ${top-10} Q${cx+breite} ${top-10} ${cx+breite} ${top+20}" fill="none" stroke="${T}" stroke-width="5"/><rect x="${cx-breite-6}" y="${top+14}" width="11" height="17" rx="5" fill="${c}" stroke="${T}" stroke-width="2.5"/><rect x="${cx+breite-5}" y="${top+14}" width="11" height="17" rx="5" fill="${c}" stroke="${T}" stroke-width="2.5"/>`;
    case 'schleife': return `<path d="M${cx+4} ${top+2} l14 -9 v18Z M${cx+4} ${top+2} l-14 -9 v18Z" fill="${c}" stroke="${T}" stroke-width="2.5" stroke-linejoin="round" transform="rotate(-15 ${cx+4} ${top})"/><circle cx="${cx+4}" cy="${top+2}" r="4" fill="${c2}" stroke="${T}" stroke-width="2"/>`;
    case 'muetze': return `<path d="M${cx-16} ${top+4} Q${cx-16} ${top-18} ${cx} ${top-18} Q${cx+16} ${top-18} ${cx+16} ${top+4}Z" fill="${c}" stroke="${T}" stroke-width="2.5"/><rect x="${cx-18}" y="${top}" width="36" height="7" rx="3.5" fill="${hell(c,.4)}" stroke="${T}" stroke-width="2.5"/><circle cx="${cx}" cy="${top-20}" r="5" fill="#fff" stroke="${T}" stroke-width="2"/>`;
    case 'blume': { let s=''; for(let i=0;i<5;i++){ const w=i*Math.PI*2/5; s+=`<circle cx="${cx+12+Math.cos(w)*5}" cy="${top+Math.sin(w)*5}" r="4" fill="${c}" stroke="${T}" stroke-width="1.8"/>`; } return s+`<circle cx="${cx+12}" cy="${top}" r="3.2" fill="#ffc83d" stroke="${T}" stroke-width="1.8"/>`; }
    case 'cap': return `<path d="M${cx-15} ${top+5} Q${cx-15} ${top-14} ${cx} ${top-14} Q${cx+15} ${top-14} ${cx+15} ${top+5}Z" fill="${c}" stroke="${T}" stroke-width="2.5"/><path d="M${cx+8} ${top+5} Q${cx+26} ${top+2} ${cx+30} ${top+7} L${cx+12} ${top+8}Z" fill="${hell(c,-.2)}" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>`;
    default: return '';
  }
}

// D: Knuddel-Monster
export function knuddel(seed){
  const r=rng(seed*13+7); let s=hintergrund(r); const f=W(r,BUNT); const [id,def]=verlauf(f); s+=`<defs>${def}</defs>`;
  const form=Math.floor(r()*4), oben=form===3?30:26;
  const hoerner=Math.floor(r()*4);
  if(hoerner===0) s+=`<path d="M30 ${oben+12} Q22 ${oben-6} 32 ${oben-10} Q32 ${oben} 40 ${oben+6}Z M70 ${oben+12} Q78 ${oben-6} 68 ${oben-10} Q68 ${oben} 60 ${oben+6}Z" fill="#fff4d6" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>`;
  if(hoerner===1) s+=`<path d="M38 ${oben+4} Q34 ${oben-12} 28 ${oben-14} M62 ${oben+4} Q66 ${oben-12} 72 ${oben-14}" fill="none" stroke="${T}" stroke-width="3"/><circle cx="28" cy="${oben-14}" r="5" fill="${W(r,BUNT)}" stroke="${T}" stroke-width="2.5"/><circle cx="72" cy="${oben-14}" r="5" fill="${W(r,BUNT)}" stroke="${T}" stroke-width="2.5"/>`;
  if(hoerner===2) s+=`<ellipse cx="25" cy="${oben+14}" rx="9" ry="12" fill="url(#${id})" stroke="${T}" stroke-width="2.5" transform="rotate(-30 25 ${oben+14})"/><ellipse cx="75" cy="${oben+14}" rx="9" ry="12" fill="url(#${id})" stroke="${T}" stroke-width="2.5" transform="rotate(30 75 ${oben+14})"/>`;
  // Arme
  s+=`<path d="M22 66 Q10 58 12 48" fill="none" stroke="${T}" stroke-width="9" stroke-linecap="round"/><path d="M22 66 Q10 58 12 48" fill="none" stroke="${f}" stroke-width="5" stroke-linecap="round"/>`;
  s+=`<path d="M78 66 Q88 70 90 78" fill="none" stroke="${T}" stroke-width="9" stroke-linecap="round"/><path d="M78 66 Q88 70 90 78" fill="none" stroke="${f}" stroke-width="5" stroke-linecap="round"/>`;
  const k = form===0?`<path d="M20 96 C16 52 30 ${oben} 50 ${oben} C70 ${oben} 84 52 80 96Z"`
   : form===1?`<rect x="20" y="${oben}" width="60" height="74" rx="30"`
   : form===2?`<path d="M18 96 Q18 ${oben+4} 50 ${oben} Q82 ${oben+4} 82 96 L74 90 L66 96 L58 90 L50 96 L42 90 L34 96 L26 90Z"`
   : `<ellipse cx="50" cy="66" rx="33" ry="34"`;
  s+=`${k} fill="url(#${id})" stroke="${T}" stroke-width="2.8" stroke-linejoin="round"/>`;
  s+=`<ellipse cx="50" cy="84" rx="17" ry="11" fill="#fff" opacity=".35"/>`;
  if(r()<.5) s+=`<circle cx="30" cy="${oben+22}" r="2.5" fill="${hell(f,-.3)}" opacity=".5"/><circle cx="70" cy="80" r="3" fill="${hell(f,-.3)}" opacity=".5"/><circle cx="66" cy="${oben+16}" r="2" fill="${hell(f,-.3)}" opacity=".5"/>`;
  const zyk = r()<.18;
  s+= zyk ? `<ellipse cx="50" cy="${oben+22}" rx="11" ry="12" fill="#fff" stroke="${T}" stroke-width="2.5"/><circle cx="51" cy="${oben+24}" r="6" fill="${T}"/><circle cx="53.5" cy="${oben+21}" r="2.2" fill="#fff"/>`+gesicht(r,50,oben+22,0,oben+42,1,'staunen').replace(/<ellipse cx="50" cy="[^"]*" rx="6.5"[^>]*>/g,'')
    : gesicht(r,50,oben+22,11,oben+38);
  if(hoerner===3) s+=zubehoer(r,50,oben+3,32);
  return s;
}

// E: Sticker-Tiere
const TIERE=['katze','fuchs','baer','eule','hase','frosch','panda','pinguin','maus','loewe','koala','tiger'];
export function sticker(seed, art){
  const r=rng(seed*29+11); let s=hintergrund(r); art=art??W(r,TIERE);
  const fid='f'+(uid++);
  s+=`<defs><filter id="${fid}" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="3.2" result="d"/><feFlood flood-color="#fff"/><feComposite in2="d" operator="in" result="w"/><feOffset in="d" dx="1.5" dy="2.5" result="o"/><feFlood flood-color="#1d2125" flood-opacity=".25"/><feComposite in2="o" operator="in" result="sch"/><feMerge><feMergeNode in="sch"/><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  const fell={katze:W(r,['#ffa94d','#b8b8c4','#ffc83d']),fuchs:'#ff8a3d',baer:'#b77a4a',eule:'#c08b5c',hase:'#f1ece4',frosch:'#7ed957',panda:'#ffffff',pinguin:'#36506b',maus:'#b8b8c4',loewe:'#ffc83d',koala:'#a7aab3',tiger:'#ff9a3d'}[art];
  const [id,def]=verlauf(fell); const st=`stroke="${T}" stroke-width="2.6" stroke-linejoin="round"`;
  let t=`<defs>${def}</defs>`; const F=`url(#${id})`;
  const kopf=`<ellipse cx="50" cy="56" rx="29" ry="27" fill="${F}" ${st}/>`;
  switch(art){
    case 'katze': t+=`<path d="M24 46 L27 18 L45 33Z M76 46 L73 18 L55 33Z" fill="${F}" ${st}/><path d="M28 38 L29 25 L38 33Z M72 38 L71 25 L62 33Z" fill="#ffb3d1"/>`+kopf; break;
    case 'tiger': t+=`<circle cx="27" cy="34" r="9" fill="${F}" ${st}/><circle cx="73" cy="34" r="9" fill="${F}" ${st}/>`+kopf+`<path d="M50 29 v8 M42 30 l2 6 M58 30 l-2 6 M21 52 h8 M22 60 h7 M79 52 h-8 M78 60 h-7" stroke="${T}" stroke-width="3" stroke-linecap="round"/><ellipse cx="50" cy="70" rx="13" ry="9" fill="#fff"/>`; break;
    case 'fuchs': t+=`<path d="M22 50 L23 14 L44 33Z M78 50 L77 14 L56 33Z" fill="${F}" ${st}/>`+kopf+`<path d="M22 58 Q36 54 50 66 Q64 54 78 58 Q72 82 50 83 Q28 82 22 58Z" fill="#fff"/>`; break;
    case 'baer': t+=`<circle cx="27" cy="34" r="10" fill="${F}" ${st}/><circle cx="73" cy="34" r="10" fill="${F}" ${st}/><circle cx="27" cy="34" r="5" fill="#f3c9a0"/><circle cx="73" cy="34" r="5" fill="#f3c9a0"/>`+kopf+`<ellipse cx="50" cy="70" rx="12" ry="9" fill="#f3c9a0"/>`; break;
    case 'eule': t+=`<path d="M22 32 L30 22 L36 32 M78 32 L70 22 L64 32" fill="${F}" ${st}/>`+kopf+`<circle cx="39" cy="52" r="12" fill="#fff4d6" ${st}/><circle cx="61" cy="52" r="12" fill="#fff4d6" ${st}/>`; break;
    case 'hase': t+=`<ellipse cx="38" cy="22" rx="8" ry="19" fill="${F}" ${st} transform="rotate(-8 38 22)"/><ellipse cx="62" cy="22" rx="8" ry="19" fill="${F}" ${st} transform="rotate(12 62 22)"/><ellipse cx="38" cy="24" rx="3.5" ry="12" fill="#ffb3d1" transform="rotate(-8 38 22)"/><ellipse cx="62" cy="24" rx="3.5" ry="12" fill="#ffb3d1" transform="rotate(12 62 22)"/>`+kopf; break;
    case 'frosch': t+=`<circle cx="34" cy="36" r="13" fill="${F}" ${st}/><circle cx="66" cy="36" r="13" fill="${F}" ${st}/><ellipse cx="50" cy="60" rx="33" ry="25" fill="${F}" ${st}/>`; break;
    case 'panda': t+=`<circle cx="27" cy="34" r="10" fill="${T}"/><circle cx="73" cy="34" r="10" fill="${T}"/>`+kopf+`<ellipse cx="39" cy="52" rx="9" ry="11" fill="${T}" transform="rotate(-25 39 52)"/><ellipse cx="61" cy="52" rx="9" ry="11" fill="${T}" transform="rotate(25 61 52)"/>`; break;
    case 'pinguin': t+=kopf+`<path d="M28 58 Q30 38 50 45 Q70 38 72 58 Q72 80 50 82 Q28 80 28 58Z" fill="#fff"/>`; break;
    case 'maus': t+=`<circle cx="24" cy="34" r="15" fill="${F}" ${st}/><circle cx="76" cy="34" r="15" fill="${F}" ${st}/><circle cx="24" cy="34" r="8" fill="#ffb3d1"/><circle cx="76" cy="34" r="8" fill="#ffb3d1"/>`+kopf; break;
    case 'loewe': { for(let i=0;i<16;i++){const w=i/16*Math.PI*2; t+=`<circle cx="${50+Math.cos(w)*31}" cy="${56+Math.sin(w)*30}" r="10" fill="#ff8a3d" ${st}/>`;} t+=kopf; break; }
    case 'koala': t+=`<circle cx="22" cy="42" r="15" fill="${F}" ${st}/><circle cx="78" cy="42" r="15" fill="${F}" ${st}/><circle cx="22" cy="42" r="8" fill="#fff"/><circle cx="78" cy="42" r="8" fill="#fff"/>`+kopf; break;
  }
  const augenY = art==='frosch'?36: art==='eule'?52:52, d = art==='frosch'?16:11;
  const nur = art==='panda'? W(r,['froh','zunge','lachen','staunen']) : undefined;
  t+=gesicht(r,50,augenY,d,art==='frosch'?62:66,art==='frosch'?1.1:1,nur);
  if(['katze','fuchs','baer','hase','maus','loewe','koala','tiger','panda'].includes(art)) t+=`<ellipse cx="50" cy="61" rx="3.5" ry="2.6" fill="${T}"/>`;
  if(art==='eule'||art==='pinguin') t+=`<path d="M46 61 L54 61 L50 67Z" fill="#ffa94d" stroke="${T}" stroke-width="2" stroke-linejoin="round"/>`;
  t+=zubehoer(r,50,art==='hase'?30:31,30);
  const dreh=(r()*12-6).toFixed(1);
  s+=`<g filter="url(#${fid})" transform="rotate(${dreh} 50 54) translate(5 5) scale(.9)">${t}</g>`;
  return s;
}

// F: Snacks mit Gesicht
const SNACKS=['avocado','donut','pizza','melone','eis','cupcake','erdbeere','spiegelei','toast','ananas','banane','keks'];
export function snack(seed, art){
  const r=rng(seed*41+3); const bg=hintergrund(r); let s=''; art=art??W(r,SNACKS);
  const st=`stroke="${T}" stroke-width="2.6" stroke-linejoin="round"`;
  let defs=''; const v=(f)=>{ const [id,def]=verlauf(f); defs+=def; return `url(#${id})`; };
  let ax=50, ay=54, d=9, my=66, g=.85, top=24, br=26;
  switch(art){
    case 'avocado': s+=`<path d="M50 12 C66 12 78 40 80 62 C82 84 66 94 50 94 C34 94 18 84 20 62 C22 40 34 12 50 12Z" fill="${v('#6fbf3c')}" ${st}/><path d="M50 22 C62 22 70 44 72 62 C74 80 62 86 50 86 C38 86 26 80 28 62 C30 44 38 22 50 22Z" fill="#e9f5a8"/><circle cx="50" cy="70" r="11" fill="${v('#a0643a')}" ${st}/>`; ay=46; my=56; top=14; break;
    case 'donut': { const gl=W(r,['#ff6fb1','#8f7bff','#4aa8ff','#ffc83d']); s+=`<circle cx="50" cy="56" r="34" fill="${v('#e8a85c')}" ${st}/><path d="M18 52 Q20 24 50 22 Q80 24 82 52 Q78 60 72 56 Q66 66 58 58 Q50 66 44 58 Q36 66 30 56 Q22 62 18 52Z" fill="${gl}" ${st}/><circle cx="50" cy="62" r="7" fill="#fff8" ${st}/>`; for(let i=0;i<9;i++){const x=24+r()*52,y=28+r()*22; s+=`<rect x="${x}" y="${y}" width="6" height="2" rx="1" fill="${W(r,['#fff','#ffc83d','#4aa8ff','#7ed957'])}" transform="rotate(${r()*180} ${x} ${y})"/>`;} ay=40; my=50; d=11; top=22; break; }
    case 'pizza': s+=`<path d="M14 26 Q50 12 86 26 L50 94Z" fill="${v('#ffd36b')}" ${st}/><path d="M14 26 Q50 12 86 26 L82 34 Q50 20 18 34Z" fill="#d9903d" ${st}/>`+[[34,40],[62,42],[48,74],[56,58]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" fill="#ff5a5a" stroke="${T}" stroke-width="2"/>`).join(''); ay=46; my=58; d=8; top=18; break;
    case 'melone': s+=`<path d="M10 36 H90 A40 40 0 0 1 10 36Z" fill="#2fbf71" ${st}/><path d="M16 36 H84 A34 34 0 0 1 16 36Z" fill="${v('#ff6f8f')}"/>`+[[30,58],[50,66],[70,58],[40,48],[60,48]].map(([x,y])=>`<ellipse cx="${x}" cy="${y+8}" rx="1.8" ry="3" fill="${T}"/>`).join(''); ay=46; my=56; d=10; top=34; br=36; break;
    case 'eis': { const k=W(r,['#ff8fc0','#a4e3c8','#fff1c9','#c3bbff']); s+=`<path d="M32 56 L50 96 L68 56Z" fill="${v('#e8b06a')}" ${st}/><path d="M38 64 L62 64 M42 74 L58 74 M40 58 L56 82 M60 58 L44 82" stroke="#b9783b" stroke-width="1.8"/><path d="M26 58 Q22 38 36 32 Q38 16 50 16 Q62 16 64 32 Q78 38 74 58 Q66 64 58 58 Q50 66 42 58 Q34 64 26 58Z" fill="${v(k)}" ${st}/><circle cx="50" cy="14" r="5" fill="#ff5a5a" ${st}/>`; ay=38; my=48; d=9; top=12; break; }
    case 'cupcake': { const k=W(r,['#ff8fc0','#c3bbff','#a9d8ff']); s+=`<path d="M26 58 L32 92 H68 L74 58Z" fill="${v('#4aa8ff')}" ${st}/><path d="M36 60 L39 92 M50 60 V92 M64 60 L61 92" stroke="${T}" stroke-width="1.8" opacity=".35"/><path d="M22 60 Q16 44 30 40 Q30 24 50 24 Q70 24 70 40 Q84 44 78 60Z" fill="${v(k)}" ${st}/><circle cx="50" cy="20" r="6" fill="#ff5a5a" ${st}/>`; ay=44; my=53; d=9; top=20; break; }
    case 'erdbeere': s+=`<path d="M50 94 C24 82 16 52 22 40 C28 28 44 30 50 34 C56 30 72 28 78 40 C84 52 76 82 50 94Z" fill="${v('#ff5a5a')}" ${st}/><path d="M34 32 L40 18 L50 28 L60 18 L66 32 L50 38Z" fill="#2fbf71" ${st}/>`+[[32,50],[68,50],[38,74],[62,74],[50,84],[28,62],[72,62]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="1.4" ry="2.4" fill="#fff4b0"/>`).join(''); ay=54; my=66; d=10; top=22; break;
    case 'spiegelei': s+=`<path d="M18 46 Q14 22 38 22 Q52 10 70 22 Q90 26 86 50 Q94 72 72 82 Q56 94 36 84 Q12 80 18 46Z" fill="#fff" ${st}/><circle cx="52" cy="54" r="20" fill="${v('#ffc83d')}" ${st}/>`; ay=52; my=62; d=8; g=.8; top=20; break;
    case 'toast': s+=`<path d="M22 92 V44 Q12 40 14 28 Q18 14 34 16 Q50 6 66 16 Q82 14 86 28 Q88 40 78 44 V92Z" fill="${v('#c9853f')}" ${st}/><path d="M28 86 V44 Q20 40 22 30 Q26 22 36 24 Q50 14 64 24 Q74 22 78 30 Q80 40 72 44 V86Z" fill="#ffe2a8"/>`; ay=52; my=66; d=11; top=14; break;
    case 'ananas': s+=`<path d="M50 34 L40 6 L50 18 L54 2 L58 18 L68 8 L60 34Z" fill="#2fbf71" ${st}/><ellipse cx="50" cy="64" rx="25" ry="30" fill="${v('#ffc83d')}" ${st}/><path d="M30 46 L64 90 M40 38 L72 76 M70 46 L36 90 M60 38 L28 76" stroke="#c58b00" stroke-width="1.6" opacity=".6"/>`; ay=60; my=74; d=10; top=34; br=22; break;
    case 'banane': s+=`<path d="M22 22 Q20 70 52 86 Q74 94 84 82 Q60 82 46 64 Q32 46 34 20Z" fill="${v('#ffd84d')}" ${st}/><path d="M22 22 L28 12 L34 20Z" fill="#7a5a2a" ${st}/>`; ax=48; ay=58; my=70; d=8; g=.8; top=16; break;
    case 'keks': s+=`<circle cx="50" cy="56" r="34" fill="${v('#e2a45f')}" ${st}/>`+[[30,40],[66,36],[72,64],[30,72],[52,84],[40,30]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4" fill="#6b3f1f"/>`).join(''); ay=52; my=66; d=11; top=22; break;
  }
  s+=gesicht(r,ax,ay,d,my,g);
  if(r()<.5) s+=zubehoer(r,ax,top,br, W(r,['party','krone','schleife','blume','cap']));
  return `<defs>${defs}</defs>${bg}<g transform="translate(8 11) scale(.84)">${s}</g>`; // verkleinert, damit Hüte nicht abgeschnitten werden
}
export const svg=(i)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${i}</svg>`;
