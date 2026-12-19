const SITE=Object.assign({nom:'Mon site VI',sousTitre:'',dons:null,hebergeur:null,hebergement:null},window.SITE||{});

const CURRENT_MONTH = new Date().toISOString().slice(0,7);
let PROV = { fx: null, from: '1er', to: '' };   // moyenne provisoire du mois en cours (cours quotidiens BCE), fixée au chargement
const MONTHS_FR = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const st = { zone:'CANADA (AUTRES VILLES)', mode:'vie', alert:false, fail:false, histYear:'2026', drawer:null, sinceMonth:null, proposals:null, admin:false };
let D = null;

const $ = (s,el=document)=>el.querySelector(s);
const fmtI = n=> n==null?'—':fmt(n,Math.abs(n)<1e4?1:0);   // indice des prix
const fmt = (n,d=2)=> n==null?'—':n.toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d});
const pct = (r,d=2)=> r==null||!isFinite(r)?'—':(r>0?'+':r<0?'−':'')+Math.abs(r*100).toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d})+' %';
const cls = (r,inv=false)=> r==null||!isFinite(r)||Math.abs(r)<1e-9?'':((r>0)!==inv?'up':'down');
// La flèche suit toujours le sens réel (▲ hausse, ▼ baisse) ; la couleur dit si c'est bon (vert) ou mauvais (rouge)
const arrow = (r,inv=false)=> r==null||!isFinite(r)||Math.abs(r)<1e-9?'':(r>0?'▲':'▼');
// Mois : en lettres + numéro à côté du mois (« nov. (11) 2026 ») ; date complète : en chiffres (« 01/10/2026 »)
const mlabel = m=>{const [y,mm]=m.split('-');return MONTHS_FR[+mm-1]+' ('+mm+') '+y};
const d1 = m=>{const [y,mm]=m.split('-');return '01/'+mm+'/'+y};
const provRange = ()=>{ const [y,m,d]=H.prov.to.split('-'); return 'du 01/'+m+' au '+d+'/'+m+'/'+y; };
const toast = t=>{const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),3200)};
const esc = s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const titleCase = z=>z.toLowerCase().replace(/(^|[\s(,-])([^\s(,-])/g,(m,a,b)=>a+b.toUpperCase());

/* ---------- Smartphones : même contenu, agencement adapté (écran ≤ 640 px) ---------- */
const MOB_Q = window.matchMedia('(max-width:640px)');
const isMob = ()=>MOB_Q.matches;
// Tableaux de lecture → fiches : chaque case reçoit le nom de sa colonne (affiché à gauche sur smartphone)
function mobilize(root){
  root.querySelectorAll('table.list:not([data-mob])').forEach(t=>{ t.dataset.mob='1';
    if(t.matches('.ptab,.stab')||t.querySelector('.gdet')||t.closest('.cmptab')) return;
    const hr=t.tHead?.rows; t.classList.add('mcard'); if(!hr||!hr.length) return;
    const labs=[]; [...hr[hr.length-1].cells].forEach(c=>{ const s=c.cloneNode(true); s.querySelectorAll('br').forEach(b=>b.replaceWith(' · ')); const l=s.textContent.replace(/\s+/g,' ').trim(); for(let k=0;k<(c.colSpan||1);k++) labs.push(l); });
    [...t.tBodies].forEach(b=>[...b.rows].forEach(r=>{ if(r.cells.length<2) return; let i=0; [...r.cells].forEach(c=>{ if(c.tagName==='TD'&&!c.hasAttribute('data-label')) c.dataset.label=labs[i]||''; i+=c.colSpan||1; }); })); });
  // Historique (mois en colonnes) → une fiche par mois, la plus récente en haut ; toucher pour déplier
  root.querySelectorAll('table.hist:not([data-mob])').forEach(t=>{ t.dataset.mob='1';
    const ths=[...t.tHead.rows[0].cells].slice(1), rows=[...t.tBodies[0].rows], lab=i=>rows[i].cells[0].innerHTML;
    const iTot=rows.findIndex(r=>/^Total \(€\)/.test(r.cells[0].textContent)), iPa=rows.length-2;
    const cell=(i,j)=>rows[i]?.cells[j+1];
    const cards=ths.map((th,j)=>`<details class="hcard${th.classList.contains('chg')?' chg':''}"><summary><span class="hm">${th.innerHTML}</span>
      ${[iTot,iPa].filter(i=>i>=0&&cell(i,j)).map(i=>`<span class="hk"><span>${lab(i)}</span><span class="${cell(i,j).className}">${cell(i,j).innerHTML}</span></span>`).join('')}</summary>
      <dl>${rows.map((r,i)=>{ const c=cell(i,j); if(!c) return ''; const sub=c.classList.contains('sub'); return `<dt${sub?' class="sub"':''}>${lab(i)}</dt><dd class="${c.className}">${c.innerHTML}</dd>`; }).join('')}</dl></details>`).reverse().join('');
    const box=document.createElement('div'); box.className='hcards'; box.innerHTML=cards; (t.closest('.tscroll')||t).after(box); });
}
['app','statusbar'].forEach(id=>{ const el=document.getElementById(id); if(el) new MutationObserver(()=>mobilize(el)).observe(el,{childList:true,subtree:true}); });
// Bouton ☰ : ajouté s'il manque (page servie par une ancienne version)
if(!document.getElementById('menuBtn')){ const nav=document.getElementById('modnav'); if(nav) nav.insertAdjacentHTML('beforebegin','<button type="button" class="menubtn" id="menuBtn" aria-controls="modnav" aria-expanded="false" aria-label="Menu" hidden>☰ Menu</button>'); }
// Passage ordinateur ↔ smartphone (rotation, fenêtre redimensionnée) : on redessine la page
MOB_Q.addEventListener('change',()=>{ if(typeof render==='function') render(); });
// Menu ☰
document.addEventListener('click',e=>{ const b=e.target.closest('#menuBtn'); if(b){ const o=document.body.classList.toggle('menu-open'); b.setAttribute('aria-expanded',String(o)); return; }
  if(e.target.closest('nav.main a')){ document.body.classList.remove('menu-open'); $('#menuBtn')?.setAttribute('aria-expanded','false'); } });
// Petits graphiques : toucher (ou cliquer) affiche la valeur du point le plus proche
document.addEventListener('click',e=>{ const sv=e.target.closest('svg.spark'); document.querySelectorAll('.sparktip').forEach(x=>x.remove()); if(!sv) return;
  const pt=sv.createSVGPoint(); pt.x=e.clientX; pt.y=e.clientY; const m=sv.getScreenCTM(); if(!m) return; const p=pt.matrixTransform(m.inverse());
  let best=null, bd=1e9; sv.querySelectorAll('circle').forEach(c=>{ const t=c.querySelector('title'); if(!t) return; const d=Math.abs(+c.getAttribute('cx')-p.x); if(d<bd){ bd=d; best=c; } });
  if(!best) return; const host=sv.parentElement; if(getComputedStyle(host).position==='static') host.style.position='relative';
  const r=best.getBoundingClientRect(), hr=host.getBoundingClientRect(), tip=document.createElement('div'); tip.className='maptip sparktip'; tip.textContent=best.querySelector('title').textContent;
  host.appendChild(tip); const w=tip.offsetWidth; tip.style.left=Math.max(0,Math.min(hr.width-w,r.left-hr.left-w/2))+'px'; tip.style.top=Math.max(0,r.top-hr.top-tip.offsetHeight-8)+'px'; });

/* ---------- Données ---------- */
function canadaSeries(z){
  const s = D.canada[z]?.series; if(!s) return null;
  return s.map(r=>{
    const geo = st.mode==='vie'?r.vie:r.via;
    // Démonstration de panne en novembre : cours de change du mois en cours et indice des prix d'oct. (publié mi-nov.) non récupérés
    const fxFail = st.fail && r.m===CURRENT_MONTH, fail = st.fail && r.m==='2026-10';
    const prov = r.m===CURRENT_MONTH && r.fx==null;          // mois en cours : moyenne depuis le 1er
    const fx = fxFail?null:(prov?PROV.fx:r.fx);
    const vieSt = /identique VIA/.test(r.vieSt||'') ? r.viaSt : r.vieSt;   // VIE = VIA : même fiabilité que la valeur VIA
    return {...r, fxProv: prov, cpi: fail?null:r.cpi, geo, total: geo==null?null:+(r.fixe+geo).toFixed(2), fx, statut: st.mode==='vie'?vieSt:r.viaSt, srcId: st.mode==='vie'?r.vieSrc:r.viaSrc};
  });
}
function withCpi(rows){ let last=null; return rows.map(r=>{ const cpi=r.cpi??last; const est=r.cpi==null&&last!=null; if(r.cpi!=null) last=r.cpi; return {...r,cpiUsed:cpi,cpiEst:est}; }); }

/* Toutes les zones : indemnité (trimestrielle) + taux de change (mensuel), coût de la vie quand il existe */
let CURRENT_PERIOD = '';   // dernier trimestre connu, fixé au chargement
let FIXE=[['2013-01',715.38],['2016-07',719.67],['2017-02',723.99],['2022-07',749.33],['2023-07',760.57],['2024-01',772.87]];
const fixeAt=m=>{let v=null; for(const [d,x] of FIXE) if(d<=m) v=x; return v;};
// Sources de la part fixe (articles Légifrance en vigueur à chaque période) : formule, grille des indices, barème des traitements
let FIXE_SRC=[['2013-01','LEGIARTI000026928467','LEGIARTI000022450756'],['2016-07','LEGIARTI000026928467','LEGIARTI000032586956'],
  ['2017-02','LEGIARTI000034061028','LEGIARTI000034079407'],['2022-07','LEGIARTI000043341340','LEGIARTI000046027416'],
  ['2023-07','LEGIARTI000047751782','LEGIARTI000047751785'],['2024-01','LEGIARTI000047780477','LEGIARTI000047781415']];
const LFA = id => `https://www.legifrance.gouv.fr/loda/article_lc/${id}`;
function fixeLinks(m, short=false){
  let s=FIXE_SRC[0]; for(const r of FIXE_SRC) if(r[0]<=m) s=r;
  const a=(id,t,title)=>`<a href="${LFA(id)}" target="_blank" rel="noopener" title="${title}">${t}</a>`;
  return short ? `${a('LEGIARTI000043238842','décret, art. 18','Décret 2000-1159, art. 18 — formule : 50 % du traitement de l\'indice brut 244')} · ${a(s[1],'indices','Décret 82-1105 : correspondance indice brut 244 → indice majoré')} · ${a(s[2],'traitements','Décret 85-1148 : traitement annuel par indice majoré')}`
    : `${a('LEGIARTI000043238842','décret 2000-1159, art. 18','Formule : 50 % du traitement de l\'indice brut 244')} · ${a(s[1],'grille des indices','Décret 82-1105 : correspondance indice brut 244 → indice majoré')} · ${a(s[2],'barème des traitements','Décret 85-1148 : traitement annuel par indice majoré')}`;
}
const fixePill = `<span class="pill ok">Calculé</span>`;
const EURO_SWITCH={HRK:'2023-01',LTL:'2015-01',BGN:'2026-01'};
const CODE_ST={A:'saisie admin',O:'base officielle',V:'verifie',C:'calcule',R:'reconstitue',B:'bareme VIE',D:'derogatoire (montant officiel)',d:'derogatoire (calcule)',I:'identique VIA',X:'deduit',M:''};
let H = null;
let JL = null;   // journal réel d'un passage de collecte (journal.json)
const curLabel = d => d==='CAD'?'$ CA':d==='USD'?'$ US':d==='EUR'?'€':(d||'—');
function seriesFor(z){
  let rows;
  const cpiAt=cpiOfMonth(z), cpiFail=m=>st.fail&&m==='2026-10';   // panne simulée : indice d'oct. (publié mi-nov.) non récupéré
  if(D.canada[z]) rows=canadaSeries(z).map(r=>({...r,dev:'CAD',cpi:cpiFail(r.m)?null:cpiAt(r.m)}));
  else {
    const Z=H.zones[z]; if(!Z) return null;
    rows=H.months.map((m,i)=>{
      const qi=Math.floor(i/3), geo=(st.mode==='vie'?Z.vie:Z.via)[qi];
      let code=(st.mode==='vie'?Z.vs:Z.as)[qi]; if(code==='I') code=Z.as[qi];
      const srcMap=st.mode==='vie'?Z.sv:Z.sa; let src=null; for(const q of Object.keys(srcMap)) if(q<=m) src=srcMap[q];
      let d=Z.d; if(d && EURO_SWITCH[d] && m>=EURO_SWITCH[d]) d='EUR';
      const fx = d==='EUR'?1:(st.fail&&m===CURRENT_MONTH)?null:(d&&H.fx[d]?H.fx[d][i]:null), fixe=fixeAt(m);   // panne simulée : cours du mois en cours non récupérés
      return {m,fixe,geo,total:geo==null?null:+(fixe+geo).toFixed(2),fx,fxProv:m===CURRENT_MONTH&&fx!=null&&d!=='EUR',cpi:cpiFail(m)?null:cpiAt(m),statut:CODE_ST[code],srcId:src,dev:d};
    });
  }
  return withCpi(applyCommunity(z,rows));
}
/* Arrêté pas encore publié : on prend la proposition la plus votée validée par un admin (démonstration sur Montréal) */
function topValidated(z,period){ initProposals(); return st.proposals.filter(p=>p.type!=='fixe'&&p.z===z&&p.eff===period&&p.s==='Validée par un admin').sort((a,b)=>(b.up-b.down)-(a.up-a.down))[0]; }
function applyCommunity(z,rows){
  if(!st.noJO) return rows;   // arrêté du trimestre pas encore publié : toutes les zones, VIE et VIA (identiques depuis 2021)
  const p=topValidated(z,CURRENT_PERIOD);
  return rows.map(r=> r.m<CURRENT_PERIOD ? r : (p
    ? {...r, geo:p.geo, total:+(r.fixe+p.geo).toFixed(2), statut:'communaute', srcId:null, community:true}
    : {...r, geo:null, total:null, statut:'', srcId:null}));
}
function pa(r){ return r.total==null||r.fx==null||r.cpiUsed==null?null:r.total*r.fx/r.cpiUsed; }
function paRaw(r){ return r.total==null||r.fx==null||r.cpi==null?null:r.total*r.fx/r.cpi; }  // historique : jamais de valeur reprise
/* Pouvoir d'achat entre deux mois, avec les dernières valeurs connues si une donnée manque (taux, indice des prix, indemnité) */
function cpiKind(m){ const prev=H.months.at(-2); return (m<prev||(m===prev&&new Date().getDate()>=20))?'miss':'notyet'; }   // indice du mois précédent attendu vers le 20
function lastKnown(rows,i,k){ for(let j=i;j>=0;j--) if(rows[j][k]!=null) return {v:rows[j][k],j,m:rows[j].m,carried:j!==i}; return null; }
// Pouvoir d'achat du mois de départ (données complètes) au mois d'arrivée.
// Au mois d'arrivée, chaque donnée prend sa dernière valeur disponible, et le site dit laquelle :
// taux = moyenne du mois en cours depuis le 1er ; indice des prix = dernier publié (celui du mois n'est publié que le mois suivant).
// Infobulle cliquable : bouton « i » qui affiche/masque son texte
const tip=(html,label='Plus d\'informations')=>`<span class="tipw"><button type="button" class="tip" aria-expanded="false" aria-label="${label}">i</button><span class="tipbox" hidden>${html}</span></span>`;
// « sur les 3 derniers mois (août → nov. 2026) » : nombre de mois et période en abrégé
const perLabel=(m1,m2,recent=true)=>{ const n=(+m2.slice(0,4)-+m1.slice(0,4))*12+(+m2.slice(5)-+m1.slice(5)); const p=m1.slice(0,4)===m2.slice(0,4)?`${MONTHS_FR[+m1.slice(5)-1]} (${m1.slice(5)}) → ${mlabel(m2)}`:`${mlabel(m1)} → ${mlabel(m2)}`; return `sur ${recent?(n===1?'le dernier mois':'les '+n+' derniers mois'):n+' mois'} (${p})`; };
const paOk = r => r && r.total!=null && r.fx!=null && r.cpi!=null;
function paCalc(rows,a,b){
  const A=rows[a]; if(!paOk(A)||b<=a) return null;
  const T=lastKnown(rows,b,'total'), F=lastKnown(rows,b,'fx'), C=lastKnown(rows,b,'cpi');
  if(!T||!F||!C||T.j<a||F.j<a||C.j<a) return null;
  // Aucun indice des prix après le mois de départ : l'évolution des prix est inconnue (jamais 0 %), pas de résultat
  const noCpi = C.j===a;
  const di=T.v/A.total-1, df=F.v/A.fx-1, dl=(1+di)*(1+df)-1, dc=noCpi?null:C.v/A.cpi-1, g=noCpi?null:(1+dl)/(1+dc)-1;
  const fr=rows[F.j], notes=[];
  const cpiWhy = rows.slice(a+1,b+1).filter(r=>r.cpi==null).map(r=>`indice ${deM(r.m)} ${cpiKind(r.m)==='miss'?'non récupéré':'pas encore publié'}`).join(', ');
  if(T.carried) notes.push({w:true,t:`Indemnité ${deM(rows[b].m)} non connue : montant ${deM(T.m)} utilisé`});
  if(F.carried) notes.push({w:true,t:`Cours de change ${deM(rows[b].m)} non récupérés : taux ${deM(F.m)} utilisé`});
  if(noCpi) notes.push({w:cpiWhy.includes('non récupéré'),t:`Évolution des prix inconnue après ${mlabel(A.m)} (${cpiWhy}) : pouvoir d'achat non calculable`});
  else if(C.carried){ const lost=rows.slice(C.j+1,b+1).filter(r=>r.cpi==null&&cpiKind(r.m)==='miss');
    notes.push(lost.length?{w:true,t:`Indice des prix ${lost.map(r=>deM(r.m)).join(', ')} non récupéré : prix mesurés jusqu'à ${mlabel(C.m)}`}
      :{w:false,t:`Prix mesurés jusqu'à ${mlabel(C.m)} : l'indice ${deM(rows[b].m)} n'est publié que le mois suivant`}); }
  const fxLab = fr.fxProv ? `moyenne ${provRange()}` : `moyenne ${deM(F.m)}`;
  return {A,T,F,C,di,df,dl,dc,g,notes,fxLab,warn:notes.some(n=>n.w),noCpi,cpiWhy};
}
// Mois de départ par défaut : 3 mois avant le mois en cours (ou le mois complet le plus proche avant)
function paStart(rows,want){ let a=Math.min(want,rows.length-2); while(a>=0&&!paOk(rows[a])) a--; return a; }
const lkClose=`<button type="button" class="btn" data-close style="justify-self:end">Fermer</button>`;
function lkHTML(){
  const z=st.zone, rows=seriesFor(z), dev=rows.at(-1).dev, cl=curLabel(dev), city=cpiCity(z), n=rows.length;
  const okI=rows.map((r,i)=>paOk(r)?i:-1).filter(i=>i>=0); if(!okI.length) return `<p class="muted">Pas assez de données.</p>`+lkClose;
  let b=Number.isInteger(st.lkB)&&st.lkB<n?st.lkB:n-1; let a=okI.includes(st.lkA)&&st.lkA<b?st.lkA:[...okI].reverse().find(i=>i<b);
  if(a==null) return `<p class="muted">Pas assez de données.</p>`+lkClose;
  const R=paCalc(rows,a,b), mA=mlabel(rows[a].m), mB=mlabel(rows[b].m);
  const optA=okI.filter(i=>i<n-1).map(i=>`<option value="${i}" ${i===a?'selected':''}>${mlabel(rows[i].m)}</option>`).reverse().join('');
  const optB=rows.map((r,i)=>i>a?`<option value="${i}" ${i===b?'selected':''}>${mlabel(r.m)}${r.m===CURRENT_MONTH?' (mois en cours)':''}</option>`:'').reverse().join('');
  const chip=(d,inv)=>`<span class="chip ${cls(d,inv)||'flat'} num">${arrow(d,inv)} ${pct(d,1)}</span>`;
  const step=(k,t,body)=>`<div class="lkstep"><span class="lkn">${k}</span><div><strong>${t}</strong><div class="small" style="margin-top:2px;line-height:1.7">${body}</div></div></div>`;
  let h=`<div class="lkhead"><h3 id="lkT">Détail du calcul</h3><button type="button" class="btn ghost" data-close aria-label="Fermer">✕</button></div>
  <p class="small muted" style="margin:0">Pouvoir d'achat à partir des euros · ${esc(zoneLabel(z))} · ${st.mode.toUpperCase()} : ce que l'indemnité, versée en euros, permet d'acheter sur place.</p>
  <div style="display:flex;gap:10px;flex-wrap:wrap"><div class="field"><label for="lkA">Comparer du</label><select id="lkA">${optA}</select></div><div class="field"><label for="lkB">au</label><select id="lkB">${optB}</select></div></div>`;
  if(!R) return h+`<p class="muted">Pas assez de données pour ces dates.</p>`+lkClose;
  if(R.notes.length) h+=`<div class="${R.warn?'alert':'note'} small" style="display:block"><strong>${R.warn?'⚠ Données non récupérées':'À savoir'}</strong><ul style="margin:4px 0 0;padding-left:18px">${R.notes.map(x=>`<li>${x.t}</li>`).join('')}</ul></div>`;
  h+=`<p style="margin:0"><strong>${R.noCpi?'Comparaison':'Calculé'} ${perLabel(rows[a].m,rows[b].m,b===n-1)}</strong></p>`;
  h+=step(1,'Votre indemnité en euros',`${fmt(R.A.total)} € en ${mA} → ${fmt(R.T.v)} € en ${mlabel(R.T.m)} ${chip(R.di)}`);
  h+=step(2,`Convertie en ${cl}`,`1 € = ${fmt(R.A.fx,4)} ${cl} (moyenne ${deM(rows[a].m)}) → ${fmt(R.F.v,4)} ${cl} (${R.fxLab}) ${chip(R.df)}<br>Votre indemnité vaut ${fmt(R.A.total*R.A.fx)} ${cl} → ${fmt(R.T.v*R.F.v)} ${cl} ${chip(R.dl)}`);
  h+=step(3,`L'indice des prix à ${esc(city)}`,R.noCpi?`<span class="${R.warn?'down':'muted'}">${R.warn?'⚠ ':''}Pas d'indice des prix après ${mA} : ${R.cpiWhy}.</span><br><span class="muted">L'évolution des prix n'est pas connue : choisissez un mois de départ plus ancien.</span>`
    :`Indice des prix : ${fmtI(R.A.cpi)} (${mA}) → ${fmtI(R.C.v)} (${mlabel(R.C.m)}${R.C.carried?', dernier indice publié':''}) ${chip(R.dc,true)}<br>Entre ces deux mois, les prix ont ${Math.abs(R.dc)<5e-4?'très peu changé':R.dc>0?'augmenté':'baissé'}.<br><span class="muted">Quand les prix augmentent, la même somme permet d'acheter moins.</span>`);
  if(R.noCpi) return h+`<div class="lkres"><span class="small muted">Résultat</span><div class="big num muted">non calculable</div><div class="small">Sans évolution des prix, le pouvoir d'achat ne peut pas être calculé.</div></div>`+lkClose;
  h+=`<div class="lkres"><span class="small muted">Résultat</span><div class="big num ${cls(R.g)}">${arrow(R.g)} ${pct(R.g,1)}</div>
    <div class="small">Avec votre indemnité, vous pouvez acheter <strong>${fmt(Math.abs(R.g)*100,1)} % ${R.g>=0?'de plus':'de moins'}</strong> sur place en ${mB} qu'en ${mA}.</div>
    <div class="small muted num">Calcul : ${fmt(1+R.dl,4)} (indemnité en ${esc(dev)}) ÷ ${fmt(1+R.dc,4)} (prix) − 1 = ${pct(R.g,1)}</div></div>
  <p class="src" style="margin:0">Sources : arrêtés du Journal officiel · taux de change : ${dev==='CAD'||H.fxSrc[dev]==='BCE'?'BCE':'Frankfurter'} · ${cpiSrcLine(z)}.</p>`;
  return h+lkClose;
}
function lastChangeIndex(rows){ for(let i=rows.length-1;i>0;i--){ if(rows[i].total!==rows[i-1].total && rows[i].total!=null) return i; } return 0; }
function fiab(statut){
  if(!statut) return ['manquant',''];
  if(statut==='communaute') return ['Communauté · validée par un admin','mid'];
  if(/saisie admin/.test(statut)) return ['Saisie admin','mid'];
  if(/deduit/.test(statut)) return ['Déduit','mid'];   // ville créée en cours de route : valeur tirée de son ancienne zone
  if(/officiel|base officielle|bareme VIE/.test(statut)) return ['Officiel','ok'];   // montant publié en € dans un arrêté
  if(/reconstitue/.test(statut)) return ['Reconstitué','mid'];                        // avant 2023, non vérifiable
  return ['Calculé','ok'];                                                             // % officiel appliqué au dernier montant officiel
}
/* ---------- Coût de la vie : une série d'indices par ville, région ou pays (H.cpiSer), choisie pour chaque zone (H.cpiOf) ---------- */
const CPI_RETARD=6;   // retard (en mois) à partir duquel on prévient : le FMI publie souvent avec 3 à 4 mois de décalage
const nbMois=(a,b)=>(+b.slice(0,4)-+a.slice(0,4))*12+(+b.slice(5)-+a.slice(5));
function cpiInfo(z){ const o=H?.cpiOf?.[z], c=o&&H.cpiSer?.[o.k]; if(!c) return null; return {...c, k:o.k, a:o.a||'', src:H.cpiSrc?.[c.s]||{nom:c.s,long:c.s,url:''}}; }
const cpiCity = z => cpiInfo(z)?.l || '—';
const cpiBase = z => cpiInfo(z)?.b || '';
// Nom de la source à citer (Statistique Canada demande « adapté de »)
const cpiSrcName = c => c ? (c.s==='statcan'?'adapté de Statistique Canada':c.src.nom) : '';
const cpiSrcLine = z => { const c=cpiInfo(z); return c?`indice des prix : ${esc(cpiSrcName(c))} (${esc(c.l)}${c.b?', '+esc(c.b):''})`:''; };
// Indice d'un mois ; entre deux indices publiés (villes suivies un mois sur deux), le dernier indice publié
function cpiOfMonth(z){ const c=cpiInfo(z); if(!c) return ()=>null; const i0=H.months.indexOf(c.f);
  return m=>{ const i=H.months.indexOf(m)-i0; if(i<0||i>=c.v.length) return null; for(let j=i;j>=0;j--) if(c.v[j]!=null) return c.v[j]; return null; }; }
// Avertissement seulement quand l'indice utilisé est « particulier » : autre territoire que la zone, série en retard ou arrêtée, historique court
function cpiWarnings(z){ const c=cpiInfo(z); if(!c) return []; const w=[]; if(c.a) w.push(c.a);
  const lag=nbMois(c.last,H.months.at(-2));   // indice attendu : celui du mois précédent
  if(lag>12) w.push('Série interrompue : plus aucun indice publié depuis plus d’un an');
  else if(lag>=CPI_RETARD) w.push(`Indice publié avec beaucoup de retard (${lag} mois)`);
  if(c.f>'2018-01') w.push(`Historique court : indice disponible depuis ${mlabel(c.f)} seulement`);
  return w; }
function cpiWarnHTML(z){ const w=cpiWarnings(z), c=cpiInfo(z); if(!w.length) return '';
  return `<div class="note small cpiwarn" role="note" style="display:block"><strong>⚠ Coût de la vie · ${esc(zoneLabel(z))}</strong> : ${w.map(esc).join(' · ')}. <span class="muted">Indice utilisé : ${esc(c.l)} · dernier indice : ${mlabel(c.last)}.</span> <a href="/villes-cout-de-la-vie">Indice de chaque zone</a></div>`; }

/* ---------- Sélecteur de zone ---------- */
function zoneSelector(id){
  const z = D.zones.find(x=>x.z===st.zone);
  return `<div class="field"><label for="${id}">Zone d'indemnité</label>
  <div class="zsel"><button type="button" id="${id}" aria-haspopup="listbox" aria-expanded="false">${esc(titleCase(st.zone))} ${icons(st.zone)}</button></div></div>`;
}
function icons(z){
  const zz = D.zones.find(x=>x.z===z); const dev = zz?.dev; const okFx = dev && (dev==='CAD' || H?.fx[dev]);
  const fx = dev==='EUR' ? '<span title="Zone euro : pas de conversion">€</span>' : `<span class="${okFx?'':'off'}" title="${okFx?'Taux de change suivi ('+dev+')':'Taux de change non disponible'}">💱</span>`;
  const c=cpiInfo(z), w=c&&cpiWarnings(z).length;
  const col = `<span class="${c?'':'off'}" title="${c?'Coût de la vie suivi : '+esc(c.l)+(w?' (⚠ indice particulier, voir l’avertissement)':''):'Coût de la vie non disponible pour cette zone'}">📊${w?'<sup aria-hidden="true">⚠</sup>':''}</span>`;
  return `<span class="ic">${fx}${col}</span>`;
}
function openZonePanel(btn){
  closeZonePanel();
  btn.setAttribute('aria-expanded','true');
  const p=document.createElement('div'); p.className='zpanel'; p.id='zpanel';
  p.innerHTML=`<input type="text" id="zsearch" placeholder="Rechercher un pays ou une ville…" aria-label="Rechercher une zone"><div class="zlist" role="listbox" id="zlist"></div>
  <div class="legend"><span>💱 taux de change suivi</span><span>📊 coût de la vie suivi</span><span>€ zone euro</span><span style="opacity:.4">💱📊 grisé : non disponible</span></div>`;
  btn.parentElement.appendChild(p);
  const draw=q=>{
    const n=q.normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();
    const groups={}; D.zones.filter(x=>!n||x.z.includes(n)).forEach(x=>{(groups[x.pays]??=[]).push(x)});
    const keys=Object.keys(groups).sort((a,b)=>a==='CANADA'?-1:b==='CANADA'?1:a.localeCompare(b,'fr'));
    $('#zlist',p).innerHTML = keys.length? keys.map(k=>`<div class="zgroup">${esc(k)}</div>`+groups[k].map(x=>{
      const city=(x.z.match(/\((.*)\)/)||[,'Tout le pays'])[1];
      return `<button type="button" class="zopt" role="option" data-z="${esc(x.z)}" aria-selected="${x.z===st.zone}"><span>${esc(titleCase(city))}</span>${icons(x.z)}</button>`}).join('')).join('')
      : '<p class="muted small" style="padding:8px">Aucune zone ne correspond.</p>';
  };
  draw(''); const s=$('#zsearch',p); s.focus(); s.addEventListener('input',()=>draw(s.value));
  p.addEventListener('click',e=>{const o=e.target.closest('.zopt'); if(o){st.zone=o.dataset.z; trackEvent('Choix de zone',{zone:o.dataset.z}); st.drawer=null; st.sinceMonth=null; closeZonePanel(); render();}});
}
function closeZonePanel(){ const p=$('#zpanel'); if(p){ p.previousElementSibling?.setAttribute('aria-expanded','false'); p.remove(); } }
document.addEventListener('click',e=>{ const b=e.target.closest('.zsel>button'); if(b){ $('#zpanel')?closeZonePanel():openZonePanel(b); return; } if(!e.target.closest('.zpanel')) closeZonePanel(); });
document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeZonePanel(); });

const modeToggle = ()=>`<div class="field"><label>Mode</label><div class="seg" role="group" aria-label="Barème">
  <button type="button" data-mode="vie" aria-pressed="${st.mode==='vie'}">VIE</button><button type="button" data-mode="via" aria-pressed="${st.mode==='via'}">VIA</button></div></div>`;
document.addEventListener('click',e=>{ const b=e.target.closest('[data-mode]'); if(b){ st.mode=b.dataset.mode; trackEvent('Changement de mode',{mode:st.mode.toUpperCase()}); render(); } });

/* ---------- Petit graphique SVG ---------- */
function spark(points,{w=520,h=150,inv=false,label='',suffix='',markers=[]}={}){
  const pts=points.filter(p=>p.v!=null); if(pts.length<2) return '<p class="muted small">Pas assez de données.</p>';
  if(isMob()){ w=360; h=Math.max(h,280); }   // smartphone : graphique plus haut que large
  const vs=pts.map(p=>p.v), mn=Math.min(...vs), mx=Math.max(...vs), pad=(mx-mn)*0.1||1;
  const lo=mn-pad, hi=mx+pad, L=44, R=12, T=10, B=24;
  const x=i=>L+(w-L-R)*i/(pts.length-1), y=v=>T+(h-T-B)*(1-(v-lo)/(hi-lo));
  const d=pts.map((p,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(p.v).toFixed(1)).join(' ');
  const area=d+` L${x(pts.length-1).toFixed(1)} ${h-B} L${L} ${h-B} Z`;
  const ticks=[lo+ (hi-lo)*0.15, (lo+hi)/2, hi-(hi-lo)*0.15];
  const last=pts[pts.length-1], first=pts[0], up=(last.v>=first.v)!==inv;
  const col=up?'var(--up)':'var(--down)';
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}">
    ${ticks.map(t=>`<line x1="${L}" x2="${w-R}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)" stroke-width="1"/><text x="${L-6}" y="${y(t)+4}" text-anchor="end">${fmt(t,suffix?((hi-lo)<8?1:0):(t>100?1:4))}${suffix}</text>`).join('')}
    ${markers.map(mk=>{ const i=pts.findIndex(p=>p.m>=mk.m); if(i<=0) return ''; const xm=x(i).toFixed(1), right=i>pts.length*0.7;
      return `<line x1="${xm}" x2="${xm}" y1="${T}" y2="${h-B}" stroke="var(--accent)" stroke-width="1.2" stroke-dasharray="4 3"/>
        <text x="${right?+xm-6:+xm+6}" y="${T+12}" text-anchor="${right?'end':'start'}" style="fill:var(--accent);font-weight:700">${esc(mk.label)}</text>`}).join('')}
    <path d="${area}" fill="${col}" opacity=".10"/><path d="${d}" fill="none" stroke="${col}" stroke-width="2"/>
    ${pts.map((p,i)=>`<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${pts.length>80?1.5:pts.length>30?2:2.6}" fill="var(--surface)" stroke="${col}" stroke-width="1.1" opacity=".85"><title>${mlabel(p.m)} : ${fmt(p.v,suffix?1:(p.v>100?1:4))}${suffix}</title></circle>`).join('')}
    <circle cx="${x(pts.length-1)}" cy="${y(last.v)}" r="4" fill="${col}"/>
    <text x="${L}" y="${h-6}">${mlabel(first.m)}</text><text x="${w-R}" y="${h-6}" text-anchor="end">${mlabel(last.m)}</text></svg>`;
}

/* ---------- Vues ---------- */
const V = {};
V.accueil = ()=>`
  <section class="hero view"><h1>Le guide pratique des volontaires internationaux</h1>
  <p class="muted" style="margin:0;max-width:70ch">Indemnité VIE et VIA (volontariat international en entreprise et en administration) : montant dans chaque pays, évolution depuis 2014 et pouvoir d’achat sur place, d’après les arrêtés du Journal officiel, la Banque centrale européenne et les instituts statistiques. Gratuit, sans compte.</p>
</section>
  <section class="cards" aria-label="Modules">
    <a class="mod on" href="/pouvoir-achat"><h3>Pouvoir d’achat VI</h3><span class="muted small">Indemnité actuelle, pouvoir d'achat, historique, grille des indemnités.</span></a>
    <a class="mod on" href="/epargne"><h3>Épargne en VI</h3><span class="muted small">Ce qu’il vous reste chaque mois et sur tout le VI selon la zone, vos dépenses et le taux de change ; comparaison entre pays.</span></a>
    <a class="mod on" href="/indemnite-vie"><h3>Fiche pays</h3><span class="muted small">Tout sur un pays en une page : indemnité VIE et VIA de chaque ville, évolution depuis 2014, pouvoir d’achat, épargne possible et témoignages.</span></a>
    <a class="mod on" href="/temoignages"><h3>Témoignages de VI</h3><span class="muted small">Logement, budget, fins de mois, satisfaction : les réponses des volontaires à un questionnaire anonyme, dans le monde et par pays.</span></a>
    ${['Fiscalité du VI','Logement en VI et remboursement par l\'entreprise','Remboursement des frais de bagages et transports en VI','Assurance santé en VI','Fin de VI','Carte du monde des VI'].map(t=>
      `<div class="mod off" aria-disabled="true"><span class="badge">🚧 Bientôt disponible</span><h3>${t}</h3></div>`).join('')}
  </section>
  <section class="grid2" aria-label="Nouveautés et prochaines fonctionnalités">
    <div class="panel"><h2>Dernières nouveautés</h2><ul style="margin:0;padding-left:18px;display:grid;gap:8px">${newsList(3)}</ul></div>
    <div class="panel"><h2>Prochaines fonctionnalités</h2><ol style="margin:0;padding-left:22px;display:grid;gap:6px">${roadmapFlat().slice(0,4).map(r=>`<li><strong>${r.t}</strong><br><span class="small muted">${r.d}</span></li>`).join('')}</ol>
      <div style="border-top:1px solid var(--line);padding-top:10px;margin-top:auto"><a class="btn ghost" href="/nouveautes" style="font-size:.85rem">Voir la feuille de route complète →</a></div></div>
  </section>`;


/* ===================== Module Fiche pays : une page par pays ===================== */
// Adresse d'une fiche : « #fiche/japon » dans la maquette, « /indemnite-vie/japon » sur le site (même règle de nom que lib/fiches.ts)
const ficheSlug=p=>String(p).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const ficheHref=slug=>'/indemnite-vie/'+slug;
// Nom français correct et préposition de chaque pays (la base n'a que des majuscules sans accent). Le port copie cette table pour le serveur.
const PAYS_NOMS={"AFGHANISTAN":["Afghanistan","en"],"AFRIQUE DU SUD":["Afrique du Sud","en"],"ALBANIE":["Albanie","en"],"ALGERIE":["Algérie","en"],"ALLEMAGNE":["Allemagne","en"],"ANDORRE":["Andorre","en"],"ANGOLA":["Angola","en"],"ANTIGUA-ET-BARBUDA":["Antigua-et-Barbuda","à"],"ARABIE SAOUDITE":["Arabie saoudite","en"],"ARGENTINE":["Argentine","en"],"ARMENIE":["Arménie","en"],"AUSTRALIE":["Australie","en"],"AUTRICHE":["Autriche","en"],"AZERBAIDJAN":["Azerbaïdjan","en"],"BAHAMAS":["Bahamas","aux"],"BAHREIN":["Bahreïn","à"],"BANGLADESH":["Bangladesh","au"],"BARBADE":["Barbade","à la"],"BELGIQUE":["Belgique","en"],"BELIZE":["Belize","au"],"BENIN":["Bénin","au"],"BHOUTAN":["Bhoutan","au"],"BIELORUSSIE":["Biélorussie","en"],"BIRMANIE":["Birmanie","en"],"BOLIVIE":["Bolivie","en"],"BOSNIE-HERZEGOVINE":["Bosnie-Herzégovine","en"],"BOTSWANA":["Botswana","au"],"BRESIL":["Brésil","au"],"BRUNEI":["Brunei","à"],"BULGARIE":["Bulgarie","en"],"BURKINA FASO":["Burkina Faso","au"],"BURUNDI":["Burundi","au"],"CAMBODGE":["Cambodge","au"],"CAMEROUN":["Cameroun","au"],"CANADA":["Canada","au"],"CAP-VERT":["Cap-Vert","au"],"CHILI":["Chili","au"],"CHINE":["Chine","en"],"CHYPRE":["Chypre","à"],"COLOMBIE":["Colombie","en"],"COMORES":["Comores","aux"],"CONGO":["Congo","au"],"CONGO RDC":["RD Congo","en"],"COREE DU NORD":["Corée du Nord","en"],"COREE DU SUD":["Corée du Sud","en"],"COSTA RICA":["Costa Rica","au"],"COTE D'IVOIRE":["Côte d’Ivoire","en"],"CROATIE":["Croatie","en"],"CUBA":["Cuba","à"],"DANEMARK":["Danemark","au"],"DJIBOUTI":["Djibouti","à"],"DOMINIQUE":["Dominique","à la"],"EGYPTE":["Égypte","en"],"EMIRATS ARABES UNIS":["Émirats arabes unis","aux"],"EQUATEUR":["Équateur","en"],"ERYTHREE":["Érythrée","en"],"ESPAGNE":["Espagne","en"],"ESTONIE":["Estonie","en"],"ESWATINI":["Eswatini","en"],"ETATS-UNIS":["États-Unis","aux"],"ETHIOPIE":["Éthiopie","en"],"FIDJI":["Fidji","aux"],"FINLANDE":["Finlande","en"],"GABON":["Gabon","au"],"GAMBIE":["Gambie","en"],"GEORGIE":["Géorgie","en"],"GHANA":["Ghana","au"],"GRECE":["Grèce","en"],"GRENADE":["Grenade","à la"],"GUATEMALA":["Guatemala","au"],"GUINEE":["Guinée","en"],"GUINEE EQUATORIALE":["Guinée équatoriale","en"],"GUINEE-BISSAO":["Guinée-Bissau","en"],"GUYANA":["Guyana","au"],"HAITI":["Haïti","en"],"HONDURAS":["Honduras","au"],"HONGRIE":["Hongrie","en"],"INDE":["Inde","en"],"INDONESIE":["Indonésie","en"],"IRAK":["Irak","en"],"IRAN":["Iran","en"],"IRLANDE":["Irlande","en"],"ISLANDE":["Islande","en"],"ISRAEL":["Israël","en"],"ITALIE":["Italie","en"],"JAMAIQUE":["Jamaïque","en"],"JAPON":["Japon","au"],"JERUSALEM":["Jérusalem","à"],"JORDANIE":["Jordanie","en"],"KAZAKHSTAN":["Kazakhstan","au"],"KENYA":["Kenya","au"],"KIRGHIZSTAN":["Kirghizistan","au"],"KOSOVO":["Kosovo","au"],"KOWEIT":["Koweït","au"],"LAOS":["Laos","au"],"LESOTHO":["Lesotho","au"],"LETTONIE":["Lettonie","en"],"LIBAN":["Liban","au"],"LIBERIA":["Liberia","au"],"LIBYE":["Libye","en"],"LITUANIE":["Lituanie","en"],"LUXEMBOURG":["Luxembourg","au"],"MACAO":["Macao","à"],"MACEDOINE DU NORD":["Macédoine du Nord","en"],"MADAGASCAR":["Madagascar","à"],"MALAISIE":["Malaisie","en"],"MALAWI":["Malawi","au"],"MALDIVES":["Maldives","aux"],"MALI":["Mali","au"],"MALTE":["Malte","à"],"MAROC":["Maroc","au"],"MAURICE":["Maurice","à"],"MAURITANIE":["Mauritanie","en"],"MEXIQUE":["Mexique","au"],"MOLDAVIE":["Moldavie","en"],"MONACO":["Monaco","à"],"MONGOLIE":["Mongolie","en"],"MONTENEGRO":["Monténégro","au"],"MOZAMBIQUE":["Mozambique","au"],"NAMIBIE":["Namibie","en"],"NEPAL":["Népal","au"],"NICARAGUA":["Nicaragua","au"],"NIGER":["Niger","au"],"NIGERIA":["Nigeria","au"],"NORVEGE":["Norvège","en"],"NOUVELLE-ZELANDE":["Nouvelle-Zélande","en"],"OMAN":["Oman","à"],"OUGANDA":["Ouganda","en"],"OUZBEKISTAN":["Ouzbékistan","en"],"PAKISTAN":["Pakistan","au"],"PANAMA":["Panama","au"],"PAPOUASIE-NOUVELLE-GUINEE":["Papouasie-Nouvelle-Guinée","en"],"PARAGUAY":["Paraguay","au"],"PAYS-BAS":["Pays-Bas","aux"],"PEROU":["Pérou","au"],"PHILIPPINES":["Philippines","aux"],"POLOGNE":["Pologne","en"],"PORTUGAL":["Portugal","au"],"QATAR":["Qatar","au"],"REPUBLIQUE CENTRAFRICAINE":["République centrafricaine","en"],"REPUBLIQUE DOMINICAINE":["République dominicaine","en"],"REPUBLIQUE TCHEQUE":["République tchèque","en"],"ROUMANIE":["Roumanie","en"],"ROYAUME-UNI":["Royaume-Uni","au"],"RUSSIE":["Russie","en"],"RWANDA":["Rwanda","au"],"SAINT-CHRISTOPHE-ET-NIEVES":["Saint-Christophe-et-Niévès","à"],"SAINT-SIEGE":["Saint-Siège (Vatican)","au"],"SAINT-VINCENT-ET-LES GRENADINES":["Saint-Vincent-et-les-Grenadines","à"],"SAINTE-LUCIE":["Sainte-Lucie","à"],"SALVADOR":["Salvador","au"],"SAMOA":["Samoa","aux"],"SAO TOME ET PRINCIPE":["Sao Tomé-et-Principe","à"],"SAO TOME-ET-PRINCIPE":["Sao Tomé-et-Principe","à"],"SENEGAL":["Sénégal","au"],"SERBIE":["Serbie","en"],"SEYCHELLES":["Seychelles","aux"],"SIERRA LEONE":["Sierra Leone","en"],"SINGAPOUR":["Singapour","à"],"SLOVAQUIE":["Slovaquie","en"],"SLOVENIE":["Slovénie","en"],"SOMALIE":["Somalie","en"],"SOUDAN":["Soudan","au"],"SOUDAN DU SUD":["Soudan du Sud","au"],"SRI LANKA":["Sri Lanka","au"],"SUEDE":["Suède","en"],"SUISSE":["Suisse","en"],"SURINAME":["Suriname","au"],"SYRIE":["Syrie","en"],"TADJIKISTAN":["Tadjikistan","au"],"TAIPEI":["Taïwan (Taipei)","à"],"TANZANIE":["Tanzanie","en"],"TCHAD":["Tchad","au"],"THAILANDE":["Thaïlande","en"],"TIMOR ORIENTAL":["Timor oriental","au"],"TOGO":["Togo","au"],"TRINITE-ET-TOBAGO":["Trinité-et-Tobago","à"],"TUNISIE":["Tunisie","en"],"TURKMENISTAN":["Turkménistan","au"],"TURQUIE":["Turquie","en"],"UKRAINE":["Ukraine","en"],"URUGUAY":["Uruguay","en"],"VANUATU":["Vanuatu","au"],"VENEZUELA":["Venezuela","au"],"VIETNAM":["Vietnam","au"],"YEMEN":["Yémen","au"],"ZAMBIE":["Zambie","en"],"ZIMBABWE":["Zimbabwe","au"]};
const ficheNom=p=>PAYS_NOMS[p]?.[0]||titleCase(p);
const ficheDans=p=>PAYS_NOMS[p]?PAYS_NOMS[p][1]+' '+PAYS_NOMS[p][0]:'· '+titleCase(p);   // « au Japon », « aux États-Unis »
// Zone : « JAPON (TOKYO) » → « Japon (Tokyo) », avec le nom correct du pays
const ficheZone=z=>{ if(D.canada[z]) return zoneLabel(z); const m=String(z).match(/^(.*?)\s*\((.*)\)$/), p=m?m[1]:z; return (PAYS_NOMS[p]?PAYS_NOMS[p][0]:titleCase(p))+(m?' ('+titleCase(m[2])+')':''); };
const ficheDe=z=>{ const p=H.zones[z]?.p; return p?ficheSlug(p):null; };   // fiche du pays d'une zone
const ficheLienZone=z=>{ const p=H.zones[z]?.p; return p?`<a class="small" style="padding-bottom:8px" href="${ficheHref(ficheSlug(p))}">Fiche pays : ${esc(ficheNom(p))} →</a>`:''; };
const ficheUrl=slug=>'/indemnite-vie/'+slug;   // adresse réelle (mesure d'audience, partage)
function ficheVue(v){ if(v.startsWith('fiche/')){ st.fichePays=v.slice(6); return 'fiche'; } return v; }
// Pays ayant au moins une zone d'indemnité en vigueur, avec leurs zones
function fichePaysListe(){ if(st.ficheL&&st.ficheL.H===H) return st.ficheL.l;
  const par={}; Object.entries(temZonesActives(H.zones)).forEach(([z,Z])=>{ const o=(par[ficheSlug(Z.p)]??={p:Z.p, zones:[]}); o.zones.push(z); });   // même pays écrit de deux façons : une seule fiche
  const l=Object.entries(par).map(([slug,o])=>({p:o.p, slug, nom:ficheNom(o.p), dans:ficheDans(o.p), zones:o.zones.sort((a,b)=>ficheZone(a).localeCompare(ficheZone(b),'fr'))})).sort((a,b)=>a.nom.localeCompare(b.nom,'fr'));
  st.ficheL={H,l}; return l; }
function ficheZoneInfo(z){ const rows=seriesFor(z); if(!rows) return null; const i=rows.map(r=>r.total!=null).lastIndexOf(true); if(i<0) return null;
  const cur=rows[i], an=rows[i-12]&&rows[i-12].total!=null?rows[i-12]:null; return {z, rows, cur, an, var1:an?cur.total/an.total-1:null}; }
const ficheLien=()=>`<p class="small" style="margin:0"><a href="/">← Tous les modules</a> · <a href="/indemnite-vie">Tous les pays</a></p>`;
let ficheEssais=0;
function ficheAttendre(){ if(EP&&st.tem) { ficheEssais=0; return; } if(ficheEssais++>20) return; setTimeout(()=>{ if(st.vue==='fiche') render(); },700); }

V.fiches=()=>{
  const l=fichePaysListe();
  return `<section class="view">${ficheLien()}<h1>Fiche pays</h1>
  <p class="muted" style="margin:0;max-width:75ch">Choisissez un pays : indemnité ${st.mode.toUpperCase()} de chaque ville, évolution depuis 2014, pouvoir d’achat, épargne possible et témoignages de volontaires, sur une seule page.</p>
  <div class="toolbar"><div class="field"><label for="ficheQ">Rechercher un pays</label><input type="text" id="ficheQ" placeholder="ex. Japon, Brésil…" autocomplete="off"></div>${modeToggle()}<span class="small muted" style="padding-bottom:8px">${l.length} pays</span></div>
  <div class="tscroll"><table class="list fit" id="ficheT"><thead><tr><th>Pays</th><th class="r">Indemnité ${st.mode.toUpperCase()} mensuelle</th><th class="r hide-sm">Zones</th></tr></thead><tbody>
  ${l.map(o=>{ const t=o.zones.map(ficheZoneInfo).filter(Boolean).map(x=>x.cur.total), mn=t.length?Math.min(...t):null, mx=t.length?Math.max(...t):null;
    return `<tr data-q="${esc(o.nom.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase())}"><td><a href="${ficheHref(o.slug)}">${esc(o.nom)}</a></td><td class="r num">${mn==null?'—':mn===mx?fmt(mn)+' €':`${fmt(mn)} € à ${fmt(mx)} €`}</td><td class="r num hide-sm">${o.zones.length}</td></tr>`; }).join('')}
  </tbody></table></div>
  <p class="small muted" style="margin:0">Montant mensuel en vigueur (part fixe + part géographique), d’après les arrêtés publiés au Journal officiel. Plusieurs montants quand le pays compte plusieurs zones (capitale, grandes villes…).</p></section>`;
};
document.addEventListener('input',e=>{ if(e.target.id!=='ficheQ') return; const q=e.target.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  document.querySelectorAll('#ficheT tbody tr').forEach(r=>{ r.hidden=!!q&&!r.dataset.q.includes(q); }); });

V.fiche=()=>{
  const l=fichePaysListe(), k=l.findIndex(o=>o.slug===st.fichePays), o=l[k];
  if(!o) return `<section class="view">${ficheLien()}<h1>Pays introuvable</h1><p class="muted">Ce pays n’a pas d’indemnité en vigueur, ou l’adresse est incorrecte. <a href="/indemnite-vie">Voir la liste des pays</a>.</p></section>`;
  ficheAttendre();
  const M=st.mode.toUpperCase(), infos=o.zones.map(ficheZoneInfo).filter(Boolean);
  const zSel=o.zones.includes(st.ficheZ)?st.ficheZ:(infos[0]?.z||o.zones[0]); st.ficheZ=zSel;
  const I=infos.find(x=>x.z===zSel), plus=o.zones.length>1;
  // 1. Montant de chaque zone
  const tab=`<div class="tscroll"><table class="list fit"><thead><tr><th>Zone</th><th class="r hide-sm">Part fixe</th><th class="r">Part géo.</th><th class="r">Total mensuel</th><th class="r">Sur 1 an</th><th class="hide-sm">Source</th></tr></thead><tbody>
    ${infos.map(x=>`<tr><td>${esc(ficheZone(x.z))}</td><td class="r num hide-sm">${fmt(x.cur.fixe)} €</td><td class="r num">${fmt(x.cur.geo)} €</td><td class="r num"><strong>${fmt(x.cur.total)} €</strong></td>
      <td class="r num"><span class="${x.var1==null?'':x.var1>=0?'up':'down'}">${pct(x.var1,1)}</span></td><td class="hide-sm small">${x.cur.community?'communauté':x.cur.srcId?`<a href="${LF(x.cur.srcId)}" target="_blank" rel="noopener">arrêté du JO</a>`:'arrêté du JO'}</td></tr>`).join('')}
    </tbody></table></div>`;
  // 2. Évolution, monnaie locale et pouvoir d'achat de la zone choisie
  let evo='', loc='';
  if(I){
    evo=spark(I.rows.filter(r=>r.total!=null).map(r=>({m:r.m,v:r.total})),{label:`Indemnité ${M} mensuelle (€)`});
    const dev=I.cur.dev, fx=[...I.rows].reverse().find(r=>r.fx!=null), j=I.rows.map(r=>pa(r)!=null).lastIndexOf(true), pa1=j>=12&&pa(I.rows[j-12])!=null?pa(I.rows[j])/pa(I.rows[j-12])-1:null;
    const lignes=[];
    if(dev&&dev!=='EUR'&&fx) lignes.push(`En monnaie locale : environ <strong>${fmt(I.cur.total*fx.fx,0)} ${esc(curLabel(dev))}</strong> par mois (taux BCE de ${esc(mlabel(fx.m))}).`);
    if(dev==='EUR') lignes.push('Zone euro : pas de conversion, l’indemnité est versée et dépensée en euros.');
    if(pa1!=null) lignes.push(`Pouvoir d’achat sur 1 an (change et inflation compris) : <strong class="${pa1>=0?'up':'down'}">${pct(pa1,1)}</strong>.`);
    loc=lignes.length?`<ul style="margin:0;padding-left:18px;display:grid;gap:4px">${lignes.map(x=>`<li>${x}</li>`).join('')}</ul>`:'<p class="small muted" style="margin:0">Taux de change ou inflation non disponibles pour cette zone.</p>';
  }
  // 3. Épargne estimée
  const E=EP?epEstimates()[zSel]:null;
  const epa=!EP?'<p class="small muted" style="margin:0">Chargement de l’estimation…</p>':E?`<p style="margin:0">Dépenses courantes estimées : <strong>${fmt(E.tot,0)} €</strong> par mois, soit une épargne possible d’environ <strong class="${E.ind-E.tot>=0?'up':'down'}">${fmt(E.ind-E.tot,0)} €</strong> par mois pour un volontaire type.</p>${epPrecTxt(E)?`<p class="small muted" style="margin:0">${epPrecTxt(E)}</p>`:''}`:'<p class="small muted" style="margin:0">Pas d’estimation des dépenses pour cette zone.</p>';
  // 4. Témoignages (statistiques à partir de TEM_SEUIL réponses)
  temStore.charger(); const T=st.tem, G=T&&!T.indisponible?T.pays[o.p]:null;
  const tem=!T?'<p class="small muted" style="margin:0">Chargement des témoignages…</p>':T.indisponible?'<p class="small muted" style="margin:0">Témoignages indisponibles pour l’instant.</p>'
    :G&&G.a?`${temDemoNote()}${temKpis(G.a,G.n)}<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="/temoignages-pays" data-fiche-tem="${esc(o.p)}">Voir tous les témoignages du pays</a><a class="btn ghost" href="/temoignages">Voir les témoignages monde</a></div>`
    :`<p style="margin:0">${G&&G.n?`${G.n} réponse${G.n>1?'s':''} pour l’instant`:'Aucune réponse pour l’instant'} : les statistiques s’affichent à partir de ${TEM_SEUIL} réponses.</p><p class="small muted" style="margin:0">Vous êtes ou avez été volontaire dans ce pays ? Partagez votre expérience en 5 minutes, sans nom ni e-mail.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="/temoignages-questionnaire">Répondre au questionnaire</a><a class="btn ghost" href="/temoignages">Voir les témoignages monde</a></div>`;
  const prev=l[k-1], next=l[k+1];
  return `<section class="view">${ficheLien()}
  <h1>Indemnité ${M} ${esc(o.dans)}</h1>
  <p class="muted" style="margin:0;max-width:75ch">Montant mensuel en vigueur au ${I?d1(quarterStart(I.cur.m)):'—'} : part fixe, identique partout, plus part géographique propre à ${plus?'chaque zone du pays':'ce pays'}, d’après les arrêtés publiés au Journal officiel.</p>
  <div class="toolbar">${modeToggle()}${plus?`<div class="field"><label for="ficheZ">Zone pour l’évolution, le pouvoir d’achat et l’épargne</label><select id="ficheZ">${o.zones.map(z=>`<option value="${esc(z)}" ${z===zSel?'selected':''}>${esc(ficheZone(z))}</option>`).join('')}</select></div>`:''}</div>
  <div class="panel"><h2>Indemnité ${M} mensuelle${plus?' par zone':''}</h2>${tab}</div>
  <div class="grid2">
    <div class="panel"><h2>Évolution depuis 2014${plus?` · ${esc(ficheZone(zSel))}`:''}</h2>${evo||'<p class="small muted" style="margin:0">Pas assez de données.</p>'}</div>
    <div class="panel"><h2>Sur place${plus?` · ${esc(ficheZone(zSel))}`:''}</h2>${loc}<div><a class="btn ghost" href="/pouvoir-achat" data-zone="${esc(zSel)}">Voir le détail du pouvoir d’achat</a></div></div>
    <div class="panel"><h2>Épargne possible${plus?` · ${esc(ficheZone(zSel))}`:''}</h2>${epa}<div><a class="btn ghost" href="/epargne" data-zone="${esc(zSel)}">Simuler mon épargne</a></div></div>
    <div class="panel"><h2>Témoignages de volontaires</h2>${tem}</div>
  </div>
  <p class="small" style="margin:0;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">${prev?`<a href="${ficheHref(prev.slug)}">← ${esc(prev.nom)}</a>`:'<span></span>'}<a href="/indemnite-vie">Tous les pays</a>${next?`<a href="${ficheHref(next.slug)}">${esc(next.nom)} →</a>`:'<span></span>'}</p></section>`;
};
document.addEventListener('change',e=>{ if(e.target.id==='ficheZ'){ st.ficheZ=e.target.value; render(); } });
document.addEventListener('click',e=>{ const b=e.target.closest?.('[data-fiche-tem]'); if(b){ st.temP=b.dataset.ficheTem; st.temZ=''; } });

/* ===== Nouveautés (une entrée par version mise en ligne) et feuille de route (par ordre de priorité) ===== */
const NEWS=[
  {v:'1.19.0', d:'', items:['Espace admin, module « Épargne en VI » : liste de toutes les zones avec leurs dépenses estimées par poste, fiche de chaque zone avec l’évolution des dépenses mois par mois', 'Espace admin : chaque dépense estimée peut être remplacée par une valeur saisie à la main (montant, mois, source), qui suit ensuite l’inflation et le change ; « Supprimer la saisie » remet l’estimation automatique', 'Simulateur et comparaison de l’épargne : les dépenses saisies par l’équipe du site sont signalées par ✎ avec leur source']},
  {v:'1.18.0', d:'', items:['Fiche pays : noms des pays écrits correctement (accents, « au Japon », « aux États-Unis ») ; un pays écrit de deux façons dans le Journal officiel n’a plus qu’une fiche','Liens vers la fiche du pays depuis la grille des indemnités, la comparaison entre pays, le pouvoir d’achat et les témoignages par pays','Partage d’une fiche pays (WhatsApp, LinkedIn…) : image d’aperçu propre au pays, avec son indemnité VIE du mois']},
  {v:'1.17.2', d:'', items:['Fiche pays : bouton « Voir les témoignages monde » dans tous les cas (le bouton vers les témoignages du pays reste réservé aux pays ayant au moins 5 réponses)']},
  {v:'1.17.1', d:'', items:['Fiche pays : bouton « Répondre au questionnaire » des témoignages raccourci (le texte débordait du bouton)']},
  {v:'1.17.0', d:'', items:['Nouveau module « Fiche pays » sur la page d’accueil : une page par pays (ex. /indemnite-vie/japon) avec l’indemnité VIE et VIA de chaque ville, son évolution depuis 2014, le montant en monnaie locale et le pouvoir d’achat, l’épargne possible et les témoignages de volontaires', 'Espace admin, « Partage liens » : lien marqué de la fiche de n’importe quel pays']},
  {v:'1.16.0', d:'', items:['Espace admin : nouveau module global « Partage liens » — liens de toutes les pages avec un marqueur selon l’endroit du partage (WhatsApp, LinkedIn, Facebook, forum, école…), bouton Copier et message prêt à partager ; les visites arrivées par ces liens apparaissent dans Statistiques → Sources des visiteurs']},
  {v:'1.15.2', d:'', items:['Référencement : titres et descriptions des pages rédigés selon les recherches des internautes (« salaire VIE », grille de l’année, classement des pays…), questions fréquentes avec réponses chiffrées et date de mise à jour des données']},
  {v:'1.15.1', d:'', items:['Référencement : chaque page contient désormais, dès son chargement, un vrai texte lisible par les moteurs de recherche (explication de l’indemnité, montants officiels par pays, évolution de la part fixe) ; l’affichage pour les visiteurs ne change pas']},
  {v:'1.15.0', d:'', items:['Espace admin, Statistiques : nouveau bloc « Sources des visiteurs » — accès direct ou lien collé (WhatsApp, e-mail…), moteurs de recherche, réseaux sociaux, assistants IA, autres sites — avec les principaux sites d’origine et les étiquettes utm_source des liens ; robots jamais comptés', 'Mesure d’audience : seul le nom du site d’où vient le visiteur est noté, jamais l’adresse de la page ni ses recherches', 'Référencement : plan du site avec une date de mise à jour stable, adresse canonique complète et fil d’Ariane pour les moteurs de recherche']},
  {v:'1.14.10', d:'', items:['Questionnaire Témoignages : un VI de 24 mois dont le mois de fin est le même que le mois de début (août 2025 → août 2027, par exemple) est de nouveau accepté']},
  {v:'1.14.9', d:'', items:['Questionnaire Témoignages : un quartier est proposé aux suivants dès sa première saisie (il fallait 2 réponses identiques auparavant) ; l’espace admin permet toujours de le retirer']},
  {v:'1.14.8', d:'', items:['Espace admin, module « Épargne en VI » : bouton « Mettre à jour taux de change et coût de la vie » (même import que le module Pouvoir d’achat VI) et détail des raisons des estimations non mises à jour ; les estimations sont recalculées dès la fin de l’import', 'Espace admin, module « Épargne en VI » : estimations à surveiller regroupées par pays, avec une pastille de couleur par problème (non mise à jour, pays voisin, indice des prix particulier) et une légende']},
  {v:'1.14.7', d:'', items:['Espace admin : un échec marqué « vu » dans le journal des requêtes n’est plus compté dans le badge « requête(s) en échec » de l’accueil de l’espace admin']},
  {v:'1.14.6', d:'', items:['Comparaison de l’épargne : le symbole ⚠ apparaît pour toutes les zones à surveiller (comme dans le simulateur) et une bulle explique le problème de chaque pays au survol ou au toucher', 'Espace admin : nouveau module « Épargne en VI » pour contrôler les estimations (zones sans estimation, estimations à surveiller, fraîcheur des sources, fréquentation)']},
  {v:'1.14.5', d:'', items:['Résultats (Monde et Par pays) : la proportion de VIE et de VIA est affichée dans les chiffres clés, sur la carte (infobulle et donnée « Part de VIA »), dans le classement des pays, le tableau des zones et l’évolution dans le temps']},
  {v:'1.14.4', d:'', items:['Résultats : le graphique « Évolution dans le temps » peut aussi s’afficher mois par mois (36 derniers mois), en plus de l’affichage par année']},
  {v:'1.14.3', d:'', items:['Questionnaire Témoignages : seules les zones d’indemnité en vigueur sont proposées ; la date de fin du VI est obligatoire (fin prévue si le VI est en cours)', 'Quartiers : les 7 plus choisis sont proposés, les autres s’ouvrent avec « Voir plus », rangés par ordre alphabétique dans un cadre à faire défiler, et la liste se filtre pendant la saisie', 'Résultats : l’estimation affichée à côté du budget est présentée comme une estimation à partir de sources de données publiques', 'Résultats : nouveau graphique « Évolution dans le temps » (satisfaction, indemnité adaptée, part qui épargne, loyer médian…), année par année, pour le monde, un pays ou une zone', 'Page Par pays : bloc « Quartiers les plus cités » avec choix de la zone d’indemnité et classement des quartiers', 'Affichage : retours à la ligne revus (libellés équilibrés sur deux lignes, repère « monde » placé sous le libellé, plus de mot isolé en fin de paragraphe)', 'Espace admin Témoignages : présentation simplifiée en trois onglets (témoignages à relire, tableau des réponses avec détail, quartiers à retirer en un clic)']},
  {v:'1.14.2', d:'', items:['Questionnaire Témoignages : la case « VI en cours » est alignée à côté de son texte, sous la date de fin']},
  {v:'1.14.1', d:'', items:['Accueil et feuille de route : le module à venir sur l’assurance santé s’appelle désormais « Assurance santé en VI »']},
  {v:'1.14.0', d:'', items:['Nouveau module « Témoignages de VI » : questionnaire anonyme pour les volontaires en cours ou anciens (logement, budget, transports, fins de mois, satisfaction), avec un témoignage libre facultatif relu avant publication', 'Résultats visibles par tous : statistiques du monde entier (carte et classement des pays), puis par pays et par zone, comparées aux estimations du module Épargne ; un groupe ne s’affiche qu’à partir de 5 réponses', 'Réponses réservées aux volontaires : question d’entrée avec vérification anti-robot, une réponse par personne tous les 6 mois, aucun nom ni e-mail demandé', 'Quartier de résidence : les quartiers les plus choisis sont proposés, un nouveau quartier s’ajoute quand deux personnes l’indiquent', 'Espace admin : nouveau module « Témoignages » pour relire les témoignages, retirer un quartier ou supprimer une réponse']},
  {v:'1.13.0', d:'', items:['Nouveau module « Épargne en VI » : simulateur de l’épargne possible chaque mois et sur toute la durée du VI (6 à 24 mois), selon la zone, l’indemnité VIE ou VIA et vos dépenses ; rien de ce que vous saisissez n’est envoyé ni enregistré', 'Dépenses pré-remplies pour chaque zone : estimation pour un même volontaire « type » (personne seule, locataire), à partir des dépenses des moins de 25 ans en France (INSEE) et des niveaux de prix de chaque pays (Banque mondiale), mise à jour avec l’inflation et le taux de change de la zone ; à adapter à votre situation', 'Épargne réelle sur une période passée : choisissez le début et la fin de votre VI ; chaque mois, indemnité versée, taux de change réel et prix du mois, avec graphiques', 'Comparaison de l’épargne entre pays pour une situation similaire : carte selon la donnée choisie (épargne, part épargnée, dépenses ou indemnité) et classement de toutes les zones, triable en cliquant sur le nom de chaque colonne', 'Logement pris en charge par l’entreprise : aide au logement dans le simulateur et case « logement pris en charge à 100 % » dans la comparaison, avec la réduction de 20 % de l’indemnité géographique', 'Nouvelle page « Méthodologie de l’épargne » : calcul, sources et limites des estimations']},
  {v:'1.12.2', d:'', items:['Journal des requêtes : date et heure (Montréal) de chaque problème dans l’encadré rouge, du plus récent au plus ancien', 'Espace admin : bloc « Prochaines requêtes » replié par défaut (une ligne de résumé, clic pour le détail)', 'Coût de la vie : quand le FMI change l’année de base d’un indice sans mois commun avec l’ancienne (Libye : base 2008 puis base 2024), les nouveaux mois sont désormais raccordés automatiquement au lieu d’être refusés']},
  {v:'1.12.1', d:'', items:['Espace admin : chaque échec du journal des requêtes peut être marqué « vu » (un par un ou tous à la fois) pour retirer l’encadré rouge ; la requête reste dans le journal avec son détail', 'Espace admin : filtre par dates (du… au…) dans l’historique des modifications', 'Espace admin : nouveau bloc « Prochaines requêtes » : dernière et prochaine requête de chaque source (date et heure de Montréal), avec la date de reprise quand une source est en pause', 'Collecte : chaque source n’est plus interrogée que lorsqu’une nouvelle valeur peut paraître (taux de change chaque jour ; indices du coût de la vie chaque jour à partir du 10 du mois jusqu’à réception, le lundi pour une source sans nouveauté depuis 45 jours ; Journal officiel chaque jour autour de la fin de trimestre, sinon le lundi ; part fixe le lundi) ; un import lancé à la main interroge toujours la source', 'Journal des requêtes : quand un texte de Légifrance n’est pas reçu, le calcul de la part fixe l’indique clairement au lieu d’évoquer un changement de format']},
  {v:'1.12.0', d:'', items:['Coût de la vie pour presque toutes les zones d’indemnité : indice de la ville quand il est publié (États-Unis, Brésil, Australie, Japon, Inde, Italie, Suisse, Allemagne, Russie, Maroc, Cameroun, Pologne, Nigeria, Abou Dhabi), sinon indice du pays entier (FMI) ; pouvoir d’achat, inflation, historique, comparaison et PDF disponibles partout', 'Avertissement ⚠ sous le choix de la zone quand l’indice utilisé ne correspond pas exactement à la zone (indice du pays ou de la région, série en retard ou interrompue, historique court)', 'Nouvelle page « Indice utilisé pour chaque zone », avec recherche', 'Comparaison entre pays : le graphique « Évolution dans le temps » a son propre choix de donnée (indemnité en euros, taux de change, coût de la vie ou pouvoir d’achat)', 'Canada : les indices d’Ottawa, Toronto et Vancouver sont de nouveau mis à jour chaque mois (seul Montréal l’était) ; Vancouver utilisait par erreur l’indice du Canada entier']},
  {v:'1.11.7', d:'', items:['Espace admin : le tableau du module « Certificats https » reste dans son cadre (texte à la ligne, défilement horizontal sur petit écran)', 'Serveur : une nouvelle version de la configuration https est toujours prise en compte (la porte d’entrée est relancée quand son fichier a changé) ; écart signalé par « site-etat »']},
  {v:'1.11.6', d:'', items:['Espace admin : nouveau module « Certificats https » (émetteur, date d’expiration et renouvellement automatique des certificats du site) ; module Statistiques : vrais visiteurs, visiteurs non retenus et robots (moteurs de recherche, IA, aperçus de liens, scanners…), avec le nombre de robots différents']},
  {v:'1.11.5', d:'', items:['Serveur : un autre site hébergé sur la même machine peut désormais être servi en https directement sur l’adresse IP du serveur (options globales limitées et vérifiées automatiquement) ; aucun changement pour ce site et ses visiteurs']},
  {v:'1.11.4', d:'', items:['Serveur : la porte d’entrée https du site peut désormais accueillir un autre site indépendant hébergé sur la même machine ; aucun changement pour ce site et ses visiteurs']},
  {v:'1.11.3', d:'', items:['Mesure d’audience : les pages sont enregistrées sous leur vraie adresse (/pouvoir-achat, /grille-indemnites…) ; les statistiques de l’espace admin ne comptent plus que les visiteurs actifs (les robots sont écartés)']},
  {v:'1.11.2', d:'', items:['Performances : l’historique des modifications est filtré par le serveur, qui n’envoie que les lignes affichées ; le journal des requêtes s’ouvre sur les 7 derniers jours (30 ou 160 jours au choix) ; calcul des pages publiques allégé (seuls les cours du mois en cours sont relus)']},
  {v:'1.11.1', d:'', items:['Espace admin : l’historique des modifications affiche les 30, 100 ou 300 dernières lignes (le choix « Toutes » est retiré)']},
  {v:'1.11.0', d:'', items:['Taux de change : les quelque 110 devises que la BCE ne publie pas (afghani, franc CFA, rial…) sont désormais mises à jour automatiquement chaque jour à partir de Frankfurter (moyenne mensuelle des cours quotidiens, revérifiée sur 3 mois) ; la BCE reste prioritaire']},
  {v:'1.10.1', d:'', items:['Espace admin : suppression de lignes de l’historique des modifications, une par une ou toutes les lignes affichées (les valeurs enregistrées ne changent pas)']},
  {v:'1.10.0', d:'', items:['Affichage optimisé pour les smartphones (iOS et Android, écran vertical) : menu compact ☰, tableaux présentés en fiches, historique mois par mois en fiches à déplier, grille avec détails à déplier, comparaison entre pays avec la liste avant la carte, graphiques plus hauts et valeurs au toucher, boutons et champs adaptés au doigt avec clavier numérique, espace admin compris ; mêmes informations qu’à l’ordinateur']},
  {v:'1.9.11', d:'', items:['Espace admin : heures du journal et de l’historique affichées à l’heure de Montréal ; journal des requêtes regroupé par passage (couleur, P1/P2), légende réécrite et détail de chaque requête, heure de dépôt des fichiers du Journal officiel', 'Espace admin : saisie manuelle des taux de change et de l’indice du coût de la vie, bouton pour retirer une saisie, étiquette « saisie admin » dans les données collectées ; bouton « Rétablir » retiré', 'Journal des requêtes et historique des modifications conservés 160 jours (durée indiquée dans l’espace admin)']},
  {v:'1.9.10', d:'', items:['Espace admin : le texte « Journal » montre toujours la dernière récupération de chaque source ; journal des requêtes numéroté (1/5…) et expliqué, valeurs du coût de la vie du mois le plus récent au plus ancien ; nettoyage du code et du dépôt']},
  {v:'1.9.9', d:'', items:['Maintenance : outils de construction et de tests du site mis à jour (avertissements GitHub sur Node.js 20 supprimés)']},
  {v:'1.9.8', d:'', items:['Propositions : la limite des 12 heures tient aussi compte de la date, pour proposer une valeur pour un autre mois dans la même zone']},
  {v:'1.9.7', d:'', items:['Propositions : la limite des 12 heures s’applique désormais par type de valeur et par zone, pour proposer des valeurs pour d’autres zones ou pour la part fixe ; mention « Déjà proposé » sur ce qui est en attente des 12 heures']},
  {v:'1.9.6', d:'', items:['Espace admin : suppression définitive d’une proposition ; journal des requêtes rangé par jour de la requête, avec les imports lancés à la main signalés']},
  {v:'1.9.5', d:'', items:['Administration du serveur : sauvegarde complète à télécharger à tout moment, en une archive nommée avec la date et les versions, et commande pour changer le mot de passe de l’aperçu privé']},
  {v:'1.9.4', d:'', items:['Nouvelle icône du site (carré bleu « € ») pour les onglets du navigateur, les résultats de recherche et l’écran d’accueil des téléphones']},
  {v:'1.9.3', d:'', items:['Feuille de route : l’affichage optimisé pour smartphones devient la priorité']},
  {v:'1.9.2', d:'', items:['Formulaire de contact : messages jusqu’à 2 500 caractères']},
  {v:'1.9.1', d:'', items:['Feuille de route revue : organisée par module à venir (Épargne, Fiscalité, Logement, Frais de voyage, Assurance santé, Fin de VI, Témoignages, Carte du monde)']},
  {v:'1.9.0', d:'', items:['Comparaison entre pays : la carte et le classement s’affichent de nouveau à l’ouverture de la page']},
  {v:'1.8.1', d:'', items:['Espace admin : les boutons « Supprimer » et « Actualiser » du module Messages fonctionnent de nouveau']},
  {v:'1.8.0', d:'', items:['Propositions et votes ouverts : proposez une valeur d’indemnité pas encore publiée et votez pour celles des autres (sans compte, avec vérification anti-robot) ; la valeur retenue est validée par l’administrateur']},
  {v:'1.7.1', d:'', items:['Accueil : présentation plus claire de ce que propose le site']},
  {v:'1.7.0', d:'', items:['Chaque page a désormais sa propre adresse (par ex. /historique ou /grille-indemnites) : plus facile à partager et à retrouver dans les moteurs de recherche, avec un aperçu soigné quand on partage un lien']},
  {v:'1.6.0', d:'', items:['Sécurité renforcée : la carte, le PDF et la vérification anti-robot sont servis par le site lui-même (plus aucun service tiers), protections supplémentaires de l’espace admin et du serveur']},
  {v:'1.5.0', d:'', items:['Page « Dons pour l’hébergement » : coûts affichés tels qu’ils ont été payés, en $ CA et en $ US (sans conversion), augmentant chaque mois']},
  {v:'1.4.0', d:'', items:['Formulaire de contact ouvert : protégé par une vérification anti-robot (ALTCHA, hébergée sur le serveur du site), un message toutes les 12 heures, messages effacés après 60 jours','Mentions légales : coordonnées de l’hébergeur complétées','Statistiques de visite plus fiables : les robots sont mieux distingués des visiteurs (temps passé sur la page et interactions) ; page Confidentialité précisée (seul le réseau d’origine est gardé, tronqué)']},
  {v:'1.3.0', d:'', items:['Vous pouvez désormais soutenir le site par un don, entièrement facultatif, via Liberapay : nouvelle page « Dons pour l’hébergement » (lien en bas de page), avec les coûts réels d’hébergement depuis le début du site']},
  {v:'1.2.0', d:'', items:['Date du jour affichée en temps universel (UTC), avec la date de votre appareil quand elle diffère','Espace admin : les boutons d’imports lancent réellement la collecte']},
  {v:'1.1.0', d:'', items:['Page Confidentialité : la mesure d’audience n’utilise aucun cookie (identifiant anonyme renouvelé chaque mois) ; statistiques effacées après 25 mois']},
  {v:'1.0.0', d:'', items:['Première version officielle du site : Pouvoir d’achat VI (vue d’ensemble, historique avec PDF récapitulatif, grille des indemnités, comparaison entre pays, méthodologie)','Statistiques de visite : mesure d’audience installée sur le serveur du site, refusable à tout moment dans la page Confidentialité']},
];
const ROADMAP=[
  {t:'Pouvoir d’achat VI : améliorations', items:[
    ['Comparer à ma zone','Chaque pays affiché en écart par rapport à votre zone (ex. « +12 % de plus qu’à Montréal »), sur la carte, dans le classement et dans le graphique de la comparaison entre pays.']]},
  {t:'Module Fiscalité du VI', items:[
    ['Statut fiscal et démarches','Statut fiscal du VIE, démarches en France et dans le pays d’accueil, calendrier des échéances (Canada en premier), questions fréquentes.'],
    ['Quiz « Où dois-je déclarer ? »','Quelques questions pour trouver la bonne démarche fiscale.'],
    ['FAQ fiscale communautaire','Questions et réponses entre volontaires.']]},
  {t:'Module Logement en VI et remboursement par l’entreprise', items:[
    ['Conseils et pièges à éviter','Bail, dépôt de garantie, colocation, arnaques courantes.'],
    ['Loyers indicatifs par ville','Loyer médian et fourchette selon le type de logement, partagés par la communauté.'],
    ['Pratiques des entreprises','Logement fourni, prime ou remboursement : la répartition par pays et par secteur.']]},
  {t:'Module Remboursement des frais de bagages et transports en VI', items:[
    ['Frais de voyage et de bagages','Ce qui peut être pris en charge, les démarches et les justificatifs à garder, avec les textes officiels.']]},
  {t:'Module Assurance santé en VI', items:[
    ['Garanties et remboursements','Garanties en clair, guides pour se faire rembourser (consultation, pharmacie, urgences, hospitalisation), questions fréquentes.'],
    ['Délais de remboursement','Délais constatés par type de soin et par pays, partagés par la communauté.']]},
  {t:'Module Fin de VI', items:[
    ['Guide de fin de mission','Droits au retour, attestation de fin de mission, démarches administratives, conseils pour la recherche d’emploi.']]},
  {t:'Module Témoignages de VI', items:[
    ['Filtres supplémentaires','Résultats par période (VI récents), par secteur d’activité et par type de logement.'],
    ['Évolution dans le temps','Suivi des loyers et de la satisfaction d’une année à l’autre.']]},
  {t:'Module Carte du monde des VI', items:[
    ['Carte de toutes les données','Épargne, loyers, notes des témoignages… pays par pays, en plus de l’indemnité et du pouvoir d’achat déjà sur la carte de comparaison.'],
    ['Couverture des données sur la carte','Les pays où il manque des données, pour savoir où contribuer.']]},
  {t:'Pour tous les modules', items:[
    ['Pages pratiques','Avertissements, checklists à cocher, questions fréquentes, impression ou enregistrement en PDF, source et date de mise à jour.'],
    ['Contributions étendues','Les propositions et votes, déjà ouverts pour l’indemnité, étendus aux autres données (loyers, délais, pratiques…).'],
    ['Modérateurs','Des volontaires peuvent aider à valider les données de leur pays.'],
    ['Couverture des données par pays','Pourcentage de données disponibles et liste de celles qui manquent.']]},
];
const ROADMAP_IDEAS=['Page « Contributeurs » pour remercier les personnes qui ajoutent des données','Mini-cartes dans les modules, là où une carte aide à comprendre'];
const roadmapFlat=()=>ROADMAP.flatMap((ph,pi)=>ph.items.map(([t,d])=>({ph:ph.t,pi,t,d})));
const newsList=n=>NEWS.slice(0,n).map(x=>`<li><strong class="num">Version ${x.v}</strong>${x.d?` <span class="muted small">· ${fmtDay(x.d)}</span>`:''}<ul style="margin:2px 0 0;padding-left:18px">${x.items.map(i=>`<li>${i}</li>`).join('')}</ul></li>`).join('');
V.roadmap = ()=>{ let k=0; return `<section class="view"><h1>Nouveautés et feuille de route</h1>
  <div class="panel"><h2>Prochaines fonctionnalités, par ordre de priorité</h2>
    ${ROADMAP.map((ph,pi)=>`<h3 style="margin:8px 0 0">Étape ${pi+1} · ${ph.t}</h3><ol start="${k+1}" style="margin:0;padding-left:26px;display:grid;gap:4px">${ph.items.map(([t,d])=>{k++; return `<li><strong>${t}</strong> <span class="muted">— ${d}</span></li>`;}).join('')}</ol>`).join('')}
    <h3 style="margin:8px 0 0">Idées en attente</h3><ul style="margin:0;padding-left:18px">${ROADMAP_IDEAS.map(i=>`<li class="muted">${i}</li>`).join('')}</ul>
    <p class="small muted" style="margin:0">L’ordre peut évoluer. Une idée ? Écrivez-nous via le <a href="/mentions-legales">formulaire de contact</a>.</p></div>
  <div class="panel"><h2>Nouveautés</h2><ul style="margin:0;padding-left:18px;display:grid;gap:8px">${newsList(NEWS.length)}</ul></div></section>`; };
/* ===== Vue d'ensemble et historique : toutes les zones ===== */
const zoneLabel = z => D.canada[z]?.label || titleCase(z);
const deM = m => (/^[aeiouéh]/i.test(mlabel(m))?"d'":'de ')+mlabel(m);   // « d'oct. 2026 », « de nov. 2026 »
const fxLabelOf = r => r.fxProv ? `taux moyen ${provRange()}` : `taux moyen ${deM(r.m)}`;
const communityNote = `<a href="/proposer">voir les votes</a>`;

V.remuneration = ()=>{
  const z=st.zone, rows=seriesFor(z);
  const dev0=rows?rows.at(-1).dev:null;
  // Devise d'affichage : la monnaie locale, ou une devise très utilisée (USD, GBP, CAD) ; même choix que dans l'historique
  const cChoices=[[dev0, dev0==='EUR'?'Zone euro (pas de conversion)':`€ → ${dev0} (devise locale)`],
    ...['USD','GBP','CAD'].filter(c=>c!==dev0).map(c=>[c,`€ → ${c} (${{USD:'dollar américain',GBP:'livre sterling',CAD:'dollar canadien'}[c]})`])];
  const cdev=(cChoices.find(c=>c[0]===st.hcur)||cChoices[0])[0];
  const head=`<div class="toolbar">${zoneSelector('zbtn')}${modeToggle()}<div class="field"><label for="cur">Devise d'affichage</label><select id="cur">${cChoices.map(c=>`<option value="${c[0]}" ${c[0]===cdev?'selected':''}>${c[1]}</option>`).join('')}</select></div>${ficheLienZone(st.zone)}</div>`;
  if(!rows) return `<section class="view"><h1>Pouvoir d’achat VI</h1>${head}<p class="muted">Aucune donnée pour cette zone.</p></section>`;
  const dev=dev0, cl=curLabel(dev), euro=dev==='EUR', hasCpi=rows.some(r=>r.cpi!=null);
  const valid=[...rows].reverse().find(r=>r.total!=null);          // dernière indemnité valide
  const cur=valid;
  const lastFx=[...rows].reverse().find(r=>r.fx!=null);
  const lastCpi=[...rows].reverse().find(r=>r.cpi!=null);
  const pc=[...rows].reverse().find(r=>pa(r)!=null);
  // Dernier arrêté = début du trimestre de la dernière valeur, même si sa variation est de 0 %
  const ci=rows.map(r=>r.m).lastIndexOf(quarterStart(cur.m)), chg=rows[ci], prevQ=rows[ci-3]||rows[0];
  const varEur=cur.total-prevQ.total, varPct=cur.total/prevQ.total-1;
  const sinceIdx = st.sinceMonth? rows.findIndex(r=>r.m===st.sinceMonth) : ci;
  const loge=Math.round(cur.geo*20)/100;
  const [fl,fc]=fiab(cur.statut);
  const missingNow = rows.at(-1).total==null;
  const alert = (st.alert||missingNow) ? `<div class="alert" role="status"><strong>⚠</strong><span>${st.noJO?`L'arrêté du ${d1(CURRENT_PERIOD)} n'est pas encore publié au Journal officiel : le montant du ${d1(chg.m)} est affiché. Vous connaissez la nouvelle valeur ?`:'La variation d\'indemnité du trimestre en cours n\'a pas encore été récupérée. Vous la connaissez ?'}</span><a class="btn" href="/proposer">Proposez-la !</a></div>`:'';
  const srcLine = cur.community
    ? `<span>· Source : <strong>communauté</strong> (valeur la plus votée, validée par un admin) — ${communityNote}</span>`
    : `<span>· Source : ${cur.srcId?`<a href="https://www.legifrance.gouv.fr/jorf/id/${cur.srcId}" target="_blank" rel="noopener">arrêté du JO</a>`:'arrêté du JO'}</span>`;
  // Taux de la devise d'affichage : celui de la zone si devise locale, sinon dernière moyenne € → devise choisie
  const cFx = cdev===dev ? lastFx : (()=>{ for(let i=H.months.length-1;i>=0;i--){ const v=H.fx[cdev]?.[i]; if(v!=null) return {m:H.months[i], fx:v, fxProv:H.months[i]===CURRENT_MONTH}; } return null; })();
  const ccl=curLabel(cdev);
  const conv = cdev==='EUR' ? `<div class="small muted">Zone euro : pas de conversion.</div>`
    : cFx ? `<div class="num" style="font-size:1.25rem;font-weight:700">≈ ${fmt(cur.total*cFx.fx)} ${ccl} <span class="muted small" style="font-weight:400">au ${fxLabelOf(cFx)} : 1 € = ${fmt(cFx.fx,4)} ${ccl}</span></div>
       ${cFx.m<CURRENT_MONTH?`<p class="small muted" style="margin:0">Moyenne de ${mlabel(CURRENT_MONTH)} pas encore disponible : dernière moyenne valide affichée.</p>`:''}
       ${cdev!==dev?`<p class="small muted" style="margin:0">Le pouvoir d'achat reste calculé en devise locale (${esc(dev)}), car les prix sont locaux.</p>`:''}`
    : `<div class="small muted">Taux de change non disponible pour cette devise.</div>`;
  const usd = '';
  const card = `<div class="panel"><span class="eyebrow">Indemnité actuelle (valable depuis le ${d1(chg.m)}) · ${esc(zoneLabel(z))}</span>
      <div class="big num">${fmt(cur.total)} €<span class="muted small"> / mois</span></div>${conv}${usd}
      <dl class="kv num"><dt>Part fixe</dt><dd>${fmt(cur.fixe)} €</dd><dt>Part géographique</dt><dd>${fmt(cur.geo)} €</dd>
      ${hasCpi?(()=>{const i=rows.indexOf(lastCpi), y=rows[i-12]; const d=y?.cpi?lastCpi.cpi/y.cpi-1:null; return `<dt>Hausse des prix sur 12 mois (inflation) · <strong style="color:var(--fg)">${mlabel(lastCpi.m)}</strong>${y?`<br><span class="small muted" style="font-weight:400">prix en ${mlabel(lastCpi.m)} comparés à ${mlabel(y.m)}</span>`:''}</dt><dd class="${cls(d,true)}">${pct(d,1)}</dd>`})()
        :`<dt>Hausse des prix sur 12 mois (inflation) ${tip(`<strong>Indice du coût de la vie non disponible pour cette zone.</strong><br>Le site n'utilise que des données publiques et fiables, mises à jour régulièrement. Pour cette zone, nous n'en avons pas (encore) :<ul style="margin:4px 0;padding-left:16px"><li>certains pays ne publient aucun indice des prix accessible librement (ni pour la ville, ni pour le pays entier) ;</li><li>il peut être publié avec beaucoup de retard, irrégulièrement, ou sans accès ouvert ;</li><li>dans les pays en crise, en conflit ou à très forte inflation, les chiffres officiels peuvent être interrompus ou peu fiables.</li></ul>Sans cet indice, le pouvoir d'achat ne peut pas être calculé : fiez-vous au montant en devise locale et aux prix sur place. <a href="/methodologie">En savoir plus</a>`,'Pourquoi pas de valeur ?')}</dt><dd class="muted">non disponible</dd>`}</dl>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="small muted">Dernier ajustement (${d1(chg.m)}) :</span>
        <span class="chip ${cls(varPct)||'flat'} num">${arrow(varPct)} ${varEur>0?'+':''}${fmt(varEur)} € · ${pct(varPct)}</span>
        ${tip(`<strong>Ajustement du ${d1(chg.m)}</strong> : c'est le dernier changement de l'indemnité, fixé par le dernier arrêté (<a href="https://www.legifrance.gouv.fr/jorf/id/${lastArrete().id}" target="_blank" rel="noopener">voir l'arrêté</a>).<br>Indemnité du ${d1(prevQ.m)} : ${fmt(prevQ.total)} € → du ${d1(chg.m)} : ${fmt(cur.total)} €, soit ${varEur>0?'+':''}${fmt(varEur)} € (${pct(varPct)}).<br>L'indemnité est ajustée tous les 3 mois ; les détails ne sont pas toujours publiés ailleurs, c'est pourquoi les visiteurs peuvent aussi <a href="/proposer">proposer une valeur</a>.`,'Que représente ce montant ?')}</div>
      <div class="src" style="display:grid;gap:4px">
        <span>Part géographique : <span class="pill ${fc}">${fl}</span> ${srcLine.replace('· Source : ','')}</span>
        <span>Part fixe : ${fixePill} ${fixeLinks(cur.m)}</span></div>
      <ul class="small muted" style="margin:0;padding-left:18px;display:grid;gap:4px">
        <li><strong>Montant brut = montant net</strong> : l'indemnité est exonérée d'impôt sur le revenu et de cotisations sociales (<a href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000038586519" target="_blank" rel="noopener">art. L122-12 du Code du service national</a>).</li>
        <li>Si votre entreprise prend en charge votre logement, une retenue de <strong>20 % de la part géographique</strong> peut s'appliquer : ${fmt(loge)} € ici, soit ${fmt(cur.total-loge)} € versés.</li>
      </ul>
      ${(()=>{ // Zones du même pays : boutons pour passer de l'une à l'autre (ex. les 4 zones du Canada)
        const pays=(D.zones.find(x=>x.z===z)||{}).pays, sib=D.zones.filter(x=>x.pays===pays); if(sib.length<2) return '';
        return `<div style="padding-top:12px;border-top:1px solid var(--line);display:grid;gap:6px"><span class="eyebrow">Zones d'indemnité · ${esc(titleCase(pays||''))}</span>
          <div class="zones4">${sib.map(x=>{const s=seriesFor(x.z), v=s&&[...s].reverse().find(r=>r.total!=null); return `<button type="button" data-zone="${esc(x.z)}" aria-pressed="${x.z===z}"><span>${esc(zoneLabel(x.z))}</span><span class="num">${v?fmt(v.total)+' €':'—'}</span></button>`}).join('')}</div></div>`; })()}</div>`;
  let right;
  // Période du calcul (modifiable, mise en couleur) : par défaut de 3 mois avant le mois en cours jusqu'au mois en cours
  const iEnd = st.paEnd ? Math.max(1,rows.findIndex(r=>r.m===st.paEnd)) : rows.length-1;
  const periodBox = (okStart)=>{
    const want = st.sinceMonth ? rows.findIndex(r=>r.m===st.sinceMonth) : rows.length-4;
    const iS = Math.min(want, iEnd-1);
    return `<div class="period"><span class="eyebrow" style="grid-column:1/-1">Période du calcul</span>
      <div class="field"><label for="since">Du</label><select id="since">${rows.slice(0,iEnd).map((r,i)=>okStart(r)?`<option value="${r.m}" ${i===iS?'selected':''}>${mlabel(r.m)}</option>`:'').reverse().join('')}</select></div>
      <div class="field"><label for="paEnd">au</label><select id="paEnd">${rows.map((r,i)=>i>iS?`<option value="${r.m}" ${i===iEnd?'selected':''}>${mlabel(r.m)}${r.m===CURRENT_MONTH?' · en cours':''}</option>`:'').reverse().join('')}</select></div></div>`;
  };
  const mini=(lab,d,inv,sub='')=>`<div class="mini"><span class="small muted">${lab}</span><span class="num ${cls(d,inv)}"><strong>${d==null?'—':arrow(d,inv)+' '+pct(d,1)}</strong></span>${sub?`<span class="small muted">${sub}</span>`:''}</div>`;
  const ptab=(mA,mB,lines,res)=>`<table class="list ptab"><thead><tr><th></th><th class="r">${mA}</th><th class="r">${mB}</th><th class="r">Variation</th></tr></thead><tbody>
    ${lines.map(([lab,a,b,d,inv,note])=>`<tr><th scope="row">${lab}</th><td class="r num">${a}</td><td class="r num">${b}${note?`<span class="small muted">${note}</span>`:''}</td><td class="r num ${cls(d,inv)}">${d==null?'—':arrow(d,inv)+' '+pct(d,1)}</td></tr>`).join('')}
    ${res?`<tr class="pares"><th scope="row">${res[0]}</th><td></td><td></td><td class="r num ${cls(res[1])}"><strong>${res[1]==null?'—':arrow(res[1])+' '+pct(res[1],1)}</strong></td></tr>`:''}</tbody></table>`;
  if(hasCpi && pc){
    const want = st.sinceMonth ? rows.findIndex(r=>r.m===st.sinceMonth) : rows.length-4;
    const iA=paStart(rows,Math.min(want,iEnd-1)), iB=iEnd, R=iA>=0?paCalc(rows,iA,iB):null;
    const g=R?.g, city=cpiCity(z);
    const sentence = !R?'Pas assez de données pour calculer.'
      : g==null?`Les prix ${R.warn?'n\'ont pas été récupérés':'ne sont pas encore publiés'} après ${mlabel(rows[iA].m)} : le pouvoir d'achat n'est pas calculable. Choisissez un mois de départ plus ancien.`
      : `Avec votre indemnité, vous pouvez acheter <strong>${fmt(Math.abs(g)*100,1)} % ${g>=0?'de plus':'de moins'}</strong> sur place${iB===rows.length-1?'':' en '+mlabel(rows[iB].m)} qu'en ${mlabel(rows[iA].m)}.`;
    right=`<div class="panel">
      <div class="phead"><span class="eyebrow">Pouvoir d'achat à partir des euros</span>${tip(`Ce que votre indemnité, <strong>versée en euros</strong>, permet d'acheter sur place après conversion en ${esc(dev)}.<br>Il combine 3 éléments : l'indemnité, le taux de change et les prix à ${esc(city)}.`)}</div>
      <div class="huge num ${cls(g)}">${R&&g!=null?arrow(g)+' '+pct(g,1):'<span class="muted" style="font-size:1.4rem">non calculable</span>'}</div>
      <p style="margin:0">${sentence}</p>
      ${R?`<p class="small muted" style="margin:0">Calculé ${perLabel(rows[iA].m,rows[iB].m,iB===rows.length-1)}</p>`:''}
      ${periodBox(paOk)}
      ${R?(()=>{ const cl=curLabel(dev), fxNote=rows[R.F.j].fxProv?'moy. '+provRange().replace(/\/\d{4}$/,''):'';
        return ptab(mlabel(rows[iA].m), mlabel(rows[iB].m), [
          ['Indemnité en €', fmt(R.A.total)+' €', fmt(R.T.v)+' €', R.di],
          [`Taux € → ${cl}`, fmt(R.A.fx,4), fmt(R.F.v,4), R.df, false, fxNote||(R.F.carried?'taux '+deM(R.F.m):'')],
          [`Indemnité en ${cl}`, fmt(R.A.total*R.A.fx), fmt(R.T.v*R.F.v), R.dl],
          [`Indice des prix · ${esc(city)} ${tip(`Indice du coût de la vie utilisé : <strong>${esc(city)}</strong> (${esc(cpiInfo(z)?.src.nom||'')}${cpiBase(z)?', '+esc(cpiBase(z)):''}).<br>Une zone d'indemnité peut regrouper plusieurs villes et leurs banlieues : leurs prix peuvent évoluer différemment.<br><a href="/villes-cout-de-la-vie">Indice utilisé pour chaque zone</a>`,'Quel indice ?')}`, fmtI(R.A.cpi), R.noCpi?'<span class="muted">'+(R.warn?'non récupéré':'pas encore publié')+'</span>':fmtI(R.C.v), R.dc, true, !R.noCpi&&R.C.carried?'publié : '+mlabel(R.C.m):'']
        ], ['= Pouvoir d\'achat', g]); })():''}
      ${R?.warn?`<p class="small late" style="margin:0">⚠ Certaines données n'ont pas été récupérées : voir le détail.</p>`:''}
      <button type="button" class="lkbtn ${R?.warn?'warn':''}" id="lkBtn" data-a="${iA}" data-b="${iB}" aria-haspopup="dialog">Voir le détail du calcul</button>
      <dialog id="lkDlg" class="dlg" aria-labelledby="lkT"></dialog>
      </div>`;
  } else {
    // Même règle et même période que le pouvoir d'achat ; sans coût de la vie, on suit l'indemnité en devise locale
    const want = st.sinceMonth ? rows.findIndex(r=>r.m===st.sinceMonth) : rows.length-4;
    let iA=Math.min(want,iEnd-1); while(iA>0&&(rows[iA].total==null||rows[iA].fx==null)) iA--;
    const r0=rows[iA], F=lastKnown(rows,iEnd,'fx'), T=lastKnown(rows,iEnd,'total'), rl=rows[iEnd];
    const di=T&&r0.total?T.v/r0.total-1:null, df=F&&r0.fx?F.v/r0.fx-1:null, dl=di!=null&&df!=null?(1+di)*(1+df)-1:null, res=euro?di:dl;
    const fxLab = F ? (rows[F.j].fxProv?'moy. '+provRange():'moy. '+deM(F.m)) : '';
    right=`<div class="panel">
      <div class="phead"><span class="eyebrow">Indemnité en ${euro?'euros':'devise locale ('+esc(dev)+')'}</span>${tip(`<strong>Coût de la vie non disponible</strong> pour cette zone : le pouvoir d'achat ne peut pas être calculé (ces données ne sont pas publiques ou fiables partout).<br>Fiez-vous au montant ${euro?'':'en devise locale '}et à votre connaissance des prix sur place (loyer, courses, transports). <a href="/methodologie">En savoir plus</a>`)}</div>
      <div class="huge num ${cls(res)}">${arrow(res)} ${pct(res,1)}</div>
      <p style="margin:0">${res==null?'Pas assez de données.':`Votre indemnité vaut <strong>${fmt(Math.abs(res)*100,1)} % ${res>=0?'de plus':'de moins'}</strong> en ${euro?'euros':esc(dev)} qu'en ${mlabel(r0.m)}.`}</p>
      <p class="small muted" style="margin:0">Calculé ${perLabel(r0.m,rl.m,iEnd===rows.length-1)}</p>
      ${periodBox(r=>r.total!=null&&r.fx!=null)}
      ${ptab(mlabel(r0.m), mlabel(rl.m), [['Indemnité en €', fmt(r0.total)+' €', T?fmt(T.v)+' €':'—', di], ...(euro?[]:[[`Taux € → ${curLabel(dev)}`, fmt(r0.fx,4), F?fmt(F.v,4):'—', df, false, F&&rows[F.j].fxProv?fxLab:'']])], euro?null:[`= Indemnité en ${curLabel(dev)}`, dl])}
      ${F?.carried&&!euro?`<p class="small late" style="margin:0">⚠ Cours de change ${deM(rl.m)} non récupérés : taux ${deM(F.m)} utilisé.</p>`:''}</div>`;
  }
  // Détail des 4 derniers mois : indemnité, taux, coût de la vie, puis le résultat (colonne distincte)
  const months = rows.slice(-4).reverse().map(r=>{
    const p=rows[rows.indexOf(r)-1];
    const dfx=r.fx!=null&&p.fx!=null?r.fx/p.fx-1:null, dcpi=r.cpi!=null&&p.cpi!=null?r.cpi/p.cpi-1:null;
    const dpa=paRaw(r)!=null&&paRaw(p)!=null?paRaw(r)/paRaw(p)-1:null;
    const dloc=r.total!=null&&p.total!=null&&r.fx!=null&&p.fx!=null?(r.total*r.fx)/(p.total*p.fx)-1:null;
    const dind=r.total!=null&&p.total!=null?r.total/p.total-1:null, arr=/-(01|04|07|10)$/.test(r.m)||(dind!=null&&Math.abs(dind)>1e-9);
    const res = hasCpi?dpa:(euro?dind:dloc);
    // Tableau : en-têtes de colonnes une seule fois ; chaque case reste cliquable (ouvre la fenêtre de détail)
    const cellBtn=(k,html,extra='')=>`<button type="button" class="mcell ${extra}" data-drawer="${k}">${html}</button>`;
    return `<tr><th scope="row">${mlabel(r.m)}</th>
      <td>${cellBtn('ind',`${r.total==null?'<span class="muted">pas encore publiée</span>':arr?`<span class="num ${cls(dind)}">${arrow(dind)} ${pct(dind)}</span> <span class="small muted">arrêté</span>`:'<span class="muted">inchangée</span>'}<br><span class="small muted num">${r.total==null?'':fmt(r.total)+' €'}</span>`)}</td>
      ${euro?'':`<td>${cellBtn('fx',`<span class="num ${cls(dfx)}">${r.fx==null?'<span class="muted">non récupéré</span>':arrow(dfx)+' '+pct(dfx)}</span><br><span class="small muted num">${r.fx==null?'':fmt(r.fx,4)+(r.fxProv?' ('+provRange()+')':'')}</span>`)}</td>`}
      <td>${hasCpi?cellBtn('cpi',`<span class="num ${cls(dcpi,true)}">${r.cpi==null?`<span class="muted">${cpiKind(r.m)==='miss'?'non récupéré':'pas encore publié'}</span>`:arrow(dcpi,true)+' '+pct(dcpi)}</span>${r.cpi==null?'':`<br><span class="small muted num">${fmtI(r.cpi)}</span>`}`):'<span class="muted">non disponible</span>'}</td>
      <td class="pacol">${cellBtn('pa',`<span class="num ${cls(res)}"><strong>${res==null?'<span class="muted">en attente</span>':arrow(res)+' '+pct(res)}</strong></span>`)}</td></tr>`}).join('');
  const monthsHead = `<tr><th>Mois</th><th>Indemnité</th>${euro?'':`<th>Taux € → ${curLabel(dev)}</th>`}<th>Coût de la vie${hasCpi?'<br><span class="small muted" style="font-weight:400">'+esc(cpiCity(z))+'</span>':''}</th><th class="pacol">= Variation<br><span class="small muted" style="font-weight:400">${hasCpi?'pouvoir d\'achat':'indemnité en '+(euro?'€':esc(dev))}, sur 1 mois</span></th></tr>`;
  // Une seule fenêtre de détail pour les 4 cases : le graphique suit la case cliquée, le tableau est toujours le même
  const drawer = st.drawer ? (()=>{
    const RANGES=[['12','12 derniers mois',13],['24','2 ans',25],['60','5 ans',61],['120','10 ans',121],['all','Depuis 2014',rows.length]];
    const rg=RANGES.find(r=>r[0]===(st.drange||(isMob()?'12':'24')));
    const last=rows.slice(-rg[2]), k=st.drawer;
    const rangeSel=`<div class="field"><label for="drange">Période</label><select id="drange">${RANGES.map(r=>`<option value="${r[0]}" ${r===rg?'selected':''}>${r[1]}</option>`).join('')}</select></div>`;
    const city=cpiCity(z), rel=(a,b)=>a!=null&&b!=null?a/b-1:null;
    // Résultat : pouvoir d'achat (avec coût de la vie) ou indemnité en devise locale (sans)
    const val = r => hasCpi ? paRaw(r) : (r.total!=null&&r.fx!=null ? r.total*r.fx : null);
    const p0 = last.find(r=>val(r)!=null), c0=last.find(r=>r.cpi!=null);
    const resName = hasCpi ? 'Pouvoir d\'achat' : `Indemnité en ${euro?'€':esc(dev)}`;
    const TITLES={ind:'Indemnité en €', fx:`Taux de change € → ${esc(dev)}`, cpi:`Indice du coût de la vie — ${esc(city)}`, pa:hasCpi?'Pouvoir d\'achat à partir des euros':resName};
    const chart = k==='ind' ? spark(last.map(r=>({m:r.m,v:r.total})),{label:TITLES.ind,markers:[{m:'2021-06',label:'VIE = VIA'}]})
      : k==='fx' ? spark(last.map(r=>({m:r.m,v:r.fx})),{label:TITLES.fx})
      : k==='cpi' ? (c0?spark(last.map(r=>({m:r.m,v:r.cpi!=null?r.cpi/c0.cpi*100:null})),{inv:true,suffix:' %',label:TITLES.cpi})+`<p class="small muted" style="margin:0">100 % = niveau des prix en ${mlabel(c0.m)}.</p>`:'')
      : (p0?spark(last.map(r=>({m:r.m,v:val(r)!=null?val(r)/val(p0)*100:null})),{suffix:' %',label:TITLES.pa,markers:[{m:'2021-06',label:'VIE = VIA'}]})+`<p class="small muted" style="margin:0">100 % = ${mlabel(p0.m)}.</p>`:'');
    const sub=t=>`<br><span class="small muted" style="font-weight:400">${t}</span>`;
    const head=`<tr><th>Mois</th><th class="r">Indemnité en €${sub('variation à l\'arrêté')}</th>${euro?'':`<th class="r">Taux € → ${curLabel(dev)}${sub('moyenne du mois')}</th>`}${hasCpi?`<th class="r">Indice coût de la vie${sub(esc(city)+(cpiBase(z)?' ('+esc(cpiBase(z))+')':''))}</th>`:''}<th class="r pacol">Variation ${resName.toLowerCase()}${sub('depuis '+(p0?mlabel(p0.m):'—'))}</th><th class="r pacol">Variation${sub('sur 1 mois')}</th></tr>`;
    const body=last.slice().reverse().map(r=>{ const p=rows[rows.indexOf(r)-1];
      const di1=rel(r.total,p?.total), eff=/-(01|04|07|10)$/.test(r.m)||(di1!=null&&Math.abs(di1)>1e-9);
      const g=p0&&val(r)!=null?val(r)/val(p0)-1:null, d1=rel(val(r),p?val(p):null);
      const cpiCell=r.cpi==null?(cpiKind(r.m)==='miss'?'<span class="down">⚠ non récupéré</span>':'<span class="muted">pas encore publié</span>'):`${fmtI(r.cpi)}${sub(pct(rel(r.cpi,p?.cpi)))}`;
      return `<tr><td>${mlabel(r.m)}${r===p0?' <span class="small muted">(référence)</span>':''}</td>
        <td class="r num">${r.total==null?'—':fmt(r.total)+' €'}${eff&&di1!=null?`<br><span class="small ${cls(di1)}">${pct(di1)}</span>`:''}</td>
        ${euro?'':`<td class="r num">${r.fx==null?'<span class="down">⚠ non récupéré</span>':fmt(r.fx,4)+(r.fxProv?sub(provRange()):'')}</td>`}
        ${hasCpi?`<td class="r num">${cpiCell}</td>`:''}
        <td class="r num pacol ${cls(g)}"><strong>${g==null?'—':arrow(g)+' '+pct(g,1)}</strong></td><td class="r num pacol ${cls(d1)}">${d1==null?'—':pct(d1)}</td></tr>`; }).join('');
    return `<div class="drawer"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><h3>${TITLES[k]||TITLES.pa}${k==='cpi'?'':' — '+esc(zoneLabel(z))} · ${st.mode.toUpperCase()}</h3><div style="display:flex;gap:10px;align-items:end">${rangeSel}<button class="btn ghost" type="button" data-drawer="">Fermer</button></div></div>
      ${chart}
      <div class="tscroll" style="max-height:360px;overflow-y:auto"><table class="list dtab"><thead>${head}</thead><tbody>${body}</tbody></table></div>
      <ul class="small muted" style="margin:0;padding-left:18px;display:grid;gap:2px">
        <li><strong>Indemnité</strong> : montant du mois ; la variation n'apparaît que le mois où l'arrêté prend effet (y compris 0,00 %).</li>
        ${hasCpi?'<li><strong>Indice du coût de la vie</strong> : valeur publiée et variation sur 1 mois.</li>':''}
        <li><strong>${resName}</strong> (colonnes mises en évidence) : résultat des autres colonnes, depuis le début de la période (${p0?mlabel(p0.m):'—'}) et sur 1 mois.</li></ul>
      <p class="src">Sources : arrêtés du Journal officiel${euro?'':' · '+(dev==='CAD'||H.fxSrc[dev]==='BCE'?'taux de référence de la BCE':'Frankfurter (banques centrales)')}${hasCpi?' · '+cpiSrcLine(z)+(cpiInfo(z)?.s==='statcan'?' (ne constitue pas une approbation par Statistique Canada)':''):''} · <a href="/historique">Historique complet</a></p></div>`})():'';
  return `<section class="view"><h1>Pouvoir d’achat VI</h1>${head}${cpiWarnHTML(z)}${alert}<div class="grid2">${card}${right}</div>
  <div class="panel"><h2>Détail des 4 derniers mois</h2><div class="tscroll"><table class="list mtab"><thead>${monthsHead}</thead><tbody>${months}</tbody></table></div>
    <p class="small muted" style="margin:0">${euro?'Zone euro : pas de taux de change.':'Cliquez sur une case (indemnité, taux de change'+(hasCpi?', coût de la vie, pouvoir d\'achat':'')+') pour voir son évolution. La dernière colonne est le résultat des trois autres.'}</p></div>${drawer}</section>`;
};

/* Historique : période choisie par mois de début et de fin (par défaut : janvier de l'année en cours → mois en cours) */
function histRange(){ let a=st.hA||CURRENT_MONTH.slice(0,4)+'-01', b=st.hB||CURRENT_MONTH; if(a>b) [a,b]=[b,a]; return [a,b]; }
function histPeriod(){ const [a,b]=histRange(), ms=H.months.filter(m=>m<=CURRENT_MONTH);
  return `<div class="period"><span class="eyebrow" style="grid-column:1/-1">Période affichée</span>
    <div class="field"><label for="hA">Du</label><select id="hA">${ms.filter(m=>m<=b).map(m=>`<option value="${m}" ${m===a?'selected':''}>${mlabel(m)}</option>`).reverse().join('')}</select></div>
    <div class="field"><label for="hB">au</label><select id="hB">${ms.filter(m=>m>=a).map(m=>`<option value="${m}" ${m===b?'selected':''}>${mlabel(m)}${m===CURRENT_MONTH?' · en cours':''}</option>`).reverse().join('')}</select></div></div>`; }
/* ---------- Historique : « Graph recap » en PDF (paysage, 1 graphique par page) ---------- */
let jsPDFLoading=null;
/* ===== Captcha ALTCHA (hébergé sur le serveur du site ; la maquette n'a pas de serveur : mode test) ===== */
const ALTCHA_JS='/lib/altcha.js', ALTCHA_CHALLENGE='/api/altcha';
let altchaLoading=null;
const postJson=(u,b,method='POST')=>fetch(u,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b),credentials:'same-origin'}).then(r=>r.json());
function loadAltcha(){ if(customElements.get('altcha-widget')) return; altchaLoading ??= (()=>{ const sc=document.createElement('script'); sc.type='module'; sc.src=ALTCHA_JS; document.head.appendChild(sc); return true; })(); }
const captcha=id=>{ loadAltcha(); const conf=ALTCHA_CHALLENGE?{challenge:ALTCHA_CHALLENGE,hideFooter:true,language:'fr'}:{test:true,hideFooter:true,language:'fr'};
  return `<altcha-widget id="${id}" language="fr" configuration='${JSON.stringify(conf)}'></altcha-widget>`; };
const captchaOk=id=>{ const w=document.getElementById(id); return !!w && (w.getState?.()==='verified'); };
const captchaVal=id=>document.querySelector(`#${id} input[name="altcha"]`)?.value||'';
const captchaReset=id=>{ try{ document.getElementById(id)?.reset?.(); }catch(e){} };
function loadJsPDF(){
  if(window.jspdf) return Promise.resolve(window.jspdf.jsPDF);
  return jsPDFLoading ??= new Promise((ok,ko)=>{ const s=document.createElement('script');
    s.src='/lib/jspdf.umd.min.js'; s.onload=()=>ok(window.jspdf.jsPDF); s.onerror=()=>{ jsPDFLoading=null; ko(new Error('jsPDF')); }; document.head.appendChild(s); });
}
// Texte compatible avec les polices standard du PDF (espaces insécables, signes non latins)
const pdfTxt=s=>String(s).replace(/[  ]/g,' ').replace(/→/g,'->').replace(/≈/g,'~').replace(/−/g,'-').replace(/·/g,'-');
async function saveFile(filename, blob){
  const dl = window.claude?.use ? await window.claude.use('downloads') : null;
  if(dl){ try{ await dl.save({filename, data:blob}); return 'saved'; } catch(e){ return e?.code==='declined'?'declined':'error'; } }
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),5000); return 'saved';
}
/* Un graphique : points reliés, 4 dates équidistantes en abscisse, 7 valeurs équidistantes en ordonnée, fond quadrillé */
function pdfChart(doc, pts, o){
  const X0=28, X1=282, Y0=38, Y1=158, W=X1-X0, Hh=Y1-Y0, n=pts.length;
  const vals=pts.map(p=>p.v).filter(v=>v!=null); if(!vals.length) return;
  let lo=Math.min(...vals), hi=Math.max(...vals); if(hi-lo<1e-9){ lo-=Math.abs(lo)*0.01||1; hi+=Math.abs(hi)*0.01||1; }
  const pad=(hi-lo)*0.08; lo-=pad; hi+=pad;
  const xAt=i=>n<2?X0+W/2:X0+W*i/(n-1), yAt=v=>Y1-(v-lo)/(hi-lo)*Hh;
  // Fond quadrillé : 6 intervalles (7 valeurs) en ordonnée, quadrillage fin en abscisse
  doc.setFillColor(250,251,253); doc.rect(X0,Y0,W,Hh,'F');
  doc.setDrawColor(228,232,238); doc.setLineWidth(0.15);
  for(let k=0;k<=24;k++){ const x=X0+W*k/24; doc.line(x,Y0,x,Y1); }
  for(let k=0;k<=12;k++){ const y=Y0+Hh*k/12; doc.line(X0,y,X1,y); }
  doc.setDrawColor(200,206,214); doc.setLineWidth(0.3);
  // 7 valeurs équidistantes en ordonnée
  const step=(hi-lo)/6, dec=o.dec??(step<0.01?4:step<0.1?3:step<1?2:step<10?1:0);
  doc.setFont('helvetica','normal'); doc.setFontSize(8.5); doc.setTextColor(90,98,110);
  for(let k=0;k<=6;k++){ const v=lo+step*k, y=yAt(v); doc.line(X0,y,X1,y); doc.text(pdfTxt(fmt(v,dec)), X0-2, y+1, {align:'right'}); }
  // 4 dates équidistantes en abscisse (toutes si 4 mois ou moins)
  const idx=n<=4?pts.map((_,i)=>i):[0,1,2,3].map(k=>Math.round(k*(n-1)/3));
  for(const i of idx){ const x=xAt(i); doc.line(x,Y0,x,Y1); doc.text(pdfTxt(mlabel(pts[i].m)), x, Y1+6, {align: i===0&&n>1?'left':i===n-1&&n>1?'right':'center'}); }
  doc.setDrawColor(120,128,140); doc.setLineWidth(0.4); doc.rect(X0,Y0,W,Hh,'S');
  if(o.ref!=null && o.ref>lo && o.ref<hi){ doc.setDrawColor(150,150,150); doc.setLineDashPattern([1.5,1.5],0); doc.line(X0,yAt(o.ref),X1,yAt(o.ref)); doc.setLineDashPattern([],0); }
  // Courbe : points reliés (interrompue si une valeur manque)
  const [r,g,b]=o.color; doc.setDrawColor(r,g,b); doc.setLineWidth(0.7);
  for(let i=1;i<n;i++) if(pts[i].v!=null&&pts[i-1].v!=null) doc.line(xAt(i-1),yAt(pts[i-1].v),xAt(i),yAt(pts[i].v));
  doc.setFillColor(r,g,b); const rad=n>60?0.45:n>24?0.7:1;
  pts.forEach((p,i)=>{ if(p.v!=null) doc.circle(xAt(i),yAt(p.v),rad,'F'); });
  doc.setFontSize(8.5); doc.setTextColor(90,98,110); doc.text(pdfTxt(o.unit), X0, Y0-3);
}
async function pdfRecap(){
  const z=st.zone, series=seriesFor(z); if(!series){ toast('Aucune donnée pour cette zone.'); return; }
  const [hA,hB]=histRange(), rows=series.filter(r=>r.m>=hA&&r.m<=hB); if(!rows.length){ toast('Aucune donnée sur cette période.'); return; }
  const dev=rows.at(-1).dev, mode=st.mode.toUpperCase(), zl=zoneLabel(z), city=cpiCity(z), cpiC=cpiInfo(z);
  const charts=[];
  const paB=rows.find(r=>paRaw(r)!=null);
  if(paB) charts.push({ title:"Évolution du pouvoir d'achat à partir des euros", unit:`indice, 100 = ${mlabel(paB.m)}`, ref:100, dec:1, color:[36,87,197],
    pts:rows.map(r=>({m:r.m, v:paRaw(r)!=null?paRaw(r)/paRaw(paB)*100:null})),
    cap:[`Ce que l'indemnité versée en euros permet d'acheter sur place (${dev}), base 100 en ${mlabel(paB.m)}.`, `Calcul : indemnité totale (€) × taux de change moyen du mois ÷ indice des prix à la consommation de ${city}.`, 'Au-dessus de 100 : le pouvoir d\'achat a augmenté depuis le début de la période ; en dessous : il a baissé.'] });
  if(rows.some(r=>r.cpi!=null)) charts.push({ title:`Évolution du coût de la vie · ${city}`, unit:`indice des prix à la consommation${cpiC?.b?' ('+cpiC.b+')':''}`, dec:1, color:[196,54,47],
    pts:rows.map(r=>({m:r.m, v:r.cpi})), cap:[`Indice des prix à la consommation · ${city}, tous produits${cpiC?.b?' ('+cpiC.b+')':''}.`, 'Une hausse signifie que les prix sur place augmentent.', `Source : ${cpiC?.src.long||''}.`, ...cpiWarnings(z).map(w=>'Attention : '+w+'.')] });
  if(dev&&dev!=='EUR'&&rows.some(r=>r.fx!=null)) charts.push({ title:`Évolution du taux de change € -> ${dev}`, unit:`1 € = … ${dev}`, color:[31,138,76],
    pts:rows.map(r=>({m:r.m, v:r.fx})), cap:[`Nombre de ${dev} obtenus pour 1 €, moyenne mensuelle${rows.some(r=>r.fxProv)?' (mois en cours : moyenne provisoire depuis le 1er)':''}.`, 'Une hausse est favorable : chaque euro de l\'indemnité vaut plus en monnaie locale.', `Source : ${dev==='CAD'||H.fxSrc[dev]==='BCE'?'Banque centrale européenne':'Frankfurter'}.`] });
  charts.push({ title:`Évolution de l'indemnité en euros (${mode})`, unit:'€ par mois (part fixe + part géographique, brut)', color:[168,106,0],
    pts:rows.map(r=>({m:r.m, v:r.total})), cap:['Indemnité mensuelle brute en euros : part fixe (commune à toutes les zones) + part géographique de la zone.', 'La part géographique change chaque trimestre, par arrêté publié au Journal officiel.', 'Source : Journal officiel (open data DILA) et Légifrance.'] });
  toast('Préparation du PDF…');
  let JsPDF; try{ JsPDF=await loadJsPDF(); } catch(e){ toast('Impossible de préparer le PDF (connexion).'); return; }
  const doc=new JsPDF({orientation:'landscape', unit:'mm', format:'a4'}), today=new Date().toISOString().slice(0,10);
  charts.forEach((c,i)=>{
    if(i) doc.addPage();
    doc.setFont('helvetica','bold'); doc.setFontSize(9); doc.setTextColor(36,87,197); doc.text(SITE.nom.toUpperCase()+' · GRAPH RECAP', 15, 12);
    doc.setFont('helvetica','normal'); doc.setTextColor(90,98,110); doc.text(pdfTxt(`${zl} · ${mode} · ${mlabel(hA)} -> ${mlabel(hB)}`), 282, 12, {align:'right'});
    doc.setDrawColor(221,225,231); doc.setLineWidth(0.3); doc.line(15,15,282,15);
    doc.setFont('helvetica','bold'); doc.setFontSize(15); doc.setTextColor(20,24,31); doc.text(pdfTxt(c.title), 15, 25);
    pdfChart(doc, c.pts, c);
    doc.setFont('helvetica','normal'); doc.setFontSize(9.5); doc.setTextColor(40,46,56);
    let y=176; for(const l of c.cap){ doc.text(pdfTxt('• '+l), 15, y, {maxWidth:267}); y+=5.5; }
    doc.setFontSize(7.5); doc.setTextColor(120,128,140);
    doc.text(pdfTxt(`Données publiques uniquement. Généré le ${fmtDay(today)}. Seuls les textes publiés au Journal officiel font foi.`), 15, 203);
    doc.text(`${i+1} / ${charts.length}`, 282, 203, {align:'right'});
  });
  const slug=z.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const res=await saveFile(`graph-recap-${slug}-${st.mode}-${hA}_${hB}.pdf`, doc.output('blob'));
  toast(res==='saved'?`PDF prêt : ${charts.length} graphique${charts.length>1?'s':''}.`:res==='declined'?'Téléchargement annulé.':'Téléchargement impossible ici.');
}
const cmpAddM=(m,k)=>{ const [y,mm]=m.split('-').map(Number), t=y*12+mm-1+k; return `${Math.floor(t/12)}-${String(t%12+1).padStart(2,'0')}`; };
/* ===== Comparaison entre pays : carte du monde, tableau classé, graphique dans le temps ===== */
const PAYS_ISO={"AFGHANISTAN":"004","AFRIQUE DU SUD":"710","ALBANIE":"008","ALGERIE":"012","ALLEMAGNE":"276","ANDORRE":"020","ANGOLA":"024","ANTIGUA-ET-BARBUDA":"028","ARABIE SAOUDITE":"682","ARGENTINE":"032","ARMENIE":"051","AUSTRALIE":"036","AUTRICHE":"040","AZERBAIDJAN":"031","BAHAMAS":"044","BAHREIN":"048","BANGLADESH":"050","BARBADE":"052","BELGIQUE":"056","BELIZE":"084","BENIN":"204","BHOUTAN":"064","BIELORUSSIE":"112","BIRMANIE":"104","BOLIVIE":"068","BOSNIE-HERZEGOVINE":"070","BOTSWANA":"072","BRESIL":"076","BRUNEI":"096","BULGARIE":"100","BURKINA FASO":"854","BURUNDI":"108","CAMBODGE":"116","CAMEROUN":"120","CANADA":"124","CHILI":"152","CHINE":"156","CHYPRE":"196","COLOMBIE":"170","COMORES":"174","CONGO":"178","COREE DU NORD":"408","COREE DU SUD":"410","COSTA RICA":"188","COTE D'IVOIRE":"384","CROATIE":"191","CUBA":"192","DANEMARK":"208","DJIBOUTI":"262","DOMINIQUE":"212","EGYPTE":"818","EMIRATS ARABES UNIS":"784","EQUATEUR":"218","ERYTHREE":"232","ESPAGNE":"724","ESTONIE":"233","ESWATINI":"748","ETATS-UNIS":"840","ETHIOPIE":"231","FIDJI":"242","FINLANDE":"246","GABON":"266","GAMBIE":"270","GEORGIE":"268","GHANA":"288","GRECE":"300","GRENADE":"308","GUATEMALA":"320","GUINEE":"324","GUINEE EQUATORIALE":"226","GUYANA":"328","HAITI":"332","HONDURAS":"340","HONGRIE":"348","INDE":"356","INDONESIE":"360","IRAK":"368","IRAN":"364","IRLANDE":"372","ISLANDE":"352","ISRAEL":"376","ITALIE":"380","JAMAIQUE":"388","JAPON":"392","JORDANIE":"400","KAZAKHSTAN":"398","KENYA":"404","KOWEIT":"414","LAOS":"418","LESOTHO":"426","LETTONIE":"428","LIBAN":"422","LIBERIA":"430","LIBYE":"434","LITUANIE":"440","LUXEMBOURG":"442","MACAO":"446","MACEDOINE DU NORD":"807","MADAGASCAR":"450","MALAISIE":"458","MALAWI":"454","MALDIVES":"462","MALI":"466","MALTE":"470","MAROC":"504","MAURITANIE":"478","MEXIQUE":"484","MOLDAVIE":"498","MONACO":"492","MONGOLIE":"496","MONTENEGRO":"499","MOZAMBIQUE":"508","NAMIBIE":"516","NEPAL":"524","NICARAGUA":"558","NIGER":"562","NIGERIA":"566","NORVEGE":"578","NOUVELLE-ZELANDE":"554","OMAN":"512","OUGANDA":"800","OUZBEKISTAN":"860","PAKISTAN":"586","PANAMA":"591","PAPOUASIE-NOUVELLE-GUINEE":"598","PARAGUAY":"600","PAYS-BAS":"528","PEROU":"604","PHILIPPINES":"608","POLOGNE":"616","PORTUGAL":"620","QATAR":"634","REPUBLIQUE CENTRAFRICAINE":"140","REPUBLIQUE DOMINICAINE":"214","REPUBLIQUE TCHEQUE":"203","ROUMANIE":"642","ROYAUME-UNI":"826","RUSSIE":"643","RWANDA":"646","SAINT-CHRISTOPHE-ET-NIEVES":"659","SAINT-VINCENT-ET-LES GRENADINES":"670","SAINTE-LUCIE":"662","SALVADOR":"222","SAMOA":"882","SAO TOME ET PRINCIPE":"678","SAO TOME-ET-PRINCIPE":"678","SENEGAL":"686","SERBIE":"688","SEYCHELLES":"690","SIERRA LEONE":"694","SINGAPOUR":"702","SLOVAQUIE":"703","SLOVENIE":"705","SOMALIE":"706","SOUDAN":"729","SOUDAN DU SUD":"728","SRI LANKA":"144","SUEDE":"752","SUISSE":"756","SURINAME":"740","SYRIE":"760","TADJIKISTAN":"762","TANZANIE":"834","TCHAD":"148","THAILANDE":"764","TIMOR ORIENTAL":"626","TOGO":"768","TRINITE-ET-TOBAGO":"780","TUNISIE":"788","TURKMENISTAN":"795","TURQUIE":"792","UKRAINE":"804","URUGUAY":"858","VANUATU":"548","VENEZUELA":"862","VIETNAM":"704","YEMEN":"887","ZAMBIE":"894","ZIMBABWE":"716","CAP-VERT":"132","CONGO RDC":"180","GUINEE-BISSAO":"624","KIRGHIZSTAN":"417","MAURICE":"480","SAINT-SIEGE":"336","TAIPEI":"158"};   // pays (nom du barème) → code ISO 3166 numérique (forme sur la carte)
const CMP_VALS={
  eur:{l:'Indemnité en euros', short:'Indemnité', dec:2, at:r=>r.total, help:'Montant mensuel brut en euros (part fixe + part géographique) du mois choisi.'},
  fx: {l:'Taux de change (1 € → monnaie locale)', short:'1 € =', dec:4, log:true, base100:true, skipEur:true, at:r=>r.dev==='EUR'?null:r.fx, help:'Taux de change moyen du mois choisi : nombre d’unités de monnaie locale obtenues pour 1 €. Classement et couleurs suivent cette valeur.'},
  cpi:{l:'Indice du coût de la vie', short:'Indice', dec:1, base100:true, at:r=>r.cpi, help:'Indice des prix à la consommation du mois choisi. Chaque indice a sa propre base (ex. 2020 = 100) : comparez les évolutions, pas les niveaux.'},
  pa: {l:'Pouvoir d’achat', short:'Pouvoir d’achat', dec:2, base100:true, at:r=>paRaw(r), help:'Pouvoir d’achat du mois choisi : indemnité convertie en monnaie locale ÷ indice des prix. Comparable seulement entre zones de même monnaie.'},
};
const CMP_PAL=['#1f77b4','#ff7f0e','#2ca02c','#d62728','#9467bd','#8c564b','#e377c2','#7f7f7f','#bcbd22','#17becf','#393b79','#e6550d','#31a354','#843c39','#7b4173','#3182bd','#fd8d3c','#74c476','#ad494a','#a55194'];
let cmpLibs=null, cmpTopo=null;
function loadScript(src){ return new Promise((ok,ko)=>{ const s=document.createElement('script'); s.src=src; s.onload=ok; s.onerror=ko; document.head.appendChild(s); }); }
function cmpLoad(){ return cmpLibs ??= Promise.all([
  window.d3?null:loadScript('/lib/d3.min.js'),
  ]).then(()=>window.topojson?null:loadScript('/lib/topojson.min.js'))
    .then(()=>fetch(CMP_MAP_URL).then(r=>r.json())).then(t=>{ cmpTopo=t; }); }
const CMP_MAP_URL='countries-50m.json';
// Toutes les séries mensuelles, par zone (mises en cache par mode VIE / VIA)
function cmpData(){
  const key=st.mode; if(st.cmpCache&&st.cmpCache.key===key) return st.cmpCache;
  const zones=Object.keys(H.zones).map(z=>{ const rows=seriesFor(z)||[]; const by={}; rows.forEach(r=>by[r.m]=r); return {z, pays:H.zones[z].p, dev:rows.length?rows.at(-1).dev:H.zones[z].d, by}; });
  return st.cmpCache={key, zones};
}
const cmpMonths=()=>H.months.filter(m=>m<=CURRENT_MONTH);
// Valeur d'une zone à un mois : brute (euros) ou évolution sur N mois (autres valeurs)
function cmpMetric(z,vk,m){ const V=CMP_VALS[vk], r=z.by[m]; if(!r) return null; const v=V.at(r); if(v==null) return null; if(V.skipEur&&z.dev==='EUR') return null; return {v, raw:v}; }
function cmpDefaultMonth(vk){ const D2=cmpData(), ms=cmpMonths(), cnt=m=>D2.zones.filter(z=>{ const r=z.by[m]; return r&&CMP_VALS[vk].at(r)!=null; }).length;
  const mx=Math.max(...ms.slice(-6).map(cnt)); return [...ms].reverse().find(m=>cnt(m)>=Math.max(1,mx*0.5))||ms.at(-1); }
const cmpFmt=(vk,x,dev)=>vk==='eur'?fmt(x,2)+' €':vk==='fx'?fmt(x,x>=1000?0:x>=100?2:4)+(dev?' '+dev:''):fmt(x,CMP_VALS[vk].dec);
function cmpColor(min,max,log){ const lo=d3.rgb('#fbe8b8'), mid=d3.rgb('#41b6c4'), hi=d3.rgb('#0c2c84'), f=log?(x=>Math.log10(Math.max(x,1e-9))):(x=>x);
  return v=>{ if(v==null) return null; const t=f(max)>f(min)?Math.max(0,Math.min(1,(f(v)-f(min))/(f(max)-f(min)))):0.5; return t<0.5?d3.interpolateRgb(lo,mid)(t*2):d3.interpolateRgb(mid,hi)((t-0.5)*2); }; }
const cmpInk=c=>{ const x=d3.rgb(c); return (0.299*x.r+0.587*x.g+0.114*x.b)>150?'#14181f':'#fff'; };

V.comparaison = ()=>{
  const vk=CMP_VALS[st.cmpV]?st.cmpV:'eur', V=CMP_VALS[vk], ms=cmpMonths(), m=ms.includes(st.cmpM)?st.cmpM:cmpDefaultMonth(vk);
  const ek=CMP_VALS[st.cmpE]?st.cmpE:vk, EV=CMP_VALS[ek];   // donnée du graphique « Évolution dans le temps » (par défaut : celle de la carte)
  const end=ms.includes(st.cmpB)?st.cmpB:ms.at(-1), start=ms.includes(st.cmpA)?st.cmpA:(ms[Math.max(0,ms.indexOf(end)-(isMob()?11:23))]);
  const opt=(arr,v)=>arr.map(([k,l])=>`<option value="${esc(k)}" ${k===v?'selected':''}>${esc(l)}</option>`).join('');
  const monthsOpt=v=>[...ms].reverse().map(x=>`<option value="${x}" ${x===v?'selected':''}>${mlabel(x)}${x===CURRENT_MONTH?' · en cours':''}</option>`).join('');
  return `<section class="view"><h1>Comparaison entre pays</h1>
  <div class="toolbar cmpbar">
    <div class="field"><label for="cmpV">Valeur comparée</label><select id="cmpV">${opt(Object.entries(CMP_VALS).map(([k,x])=>[k,x.l]),vk)}</select></div>
    <div class="field"><label for="cmpM">Date</label><select id="cmpM">${monthsOpt(m)}</select></div>
    ${modeToggle()}</div>
  <p class="small muted" style="margin:0">${esc(V.help)}</p>
  <div class="panel cmpmap"><div class="phead" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><h2 style="margin:0">${esc(V.l)} · ${mlabel(m)} · ${st.mode.toUpperCase()}</h2>
    <span class="small muted"><span class="hint-mouse">Molette ou boutons pour zoomer · glisser pour se déplacer</span><span class="hint-touch">Pincer ou boutons pour zoomer · glisser pour se déplacer · toucher un pays pour sa valeur</span></span></div>
    <div id="cmpMap" class="mapbox"><p class="muted" style="margin:0;padding:20px">Chargement de la carte…</p></div><div id="cmpLegend" class="maplegend"></div></div>
  <div class="panel"><div id="cmpTable"></div></div>
  <div class="panel cmpevo"><div class="phead" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:flex-end"><h2 style="margin:0">Évolution dans le temps · ${esc(EV.l)}</h2>
    <div class="toolbar" style="margin:0">
      <div class="field"><label for="cmpE">Donnée affichée</label><select id="cmpE">${opt(Object.entries(CMP_VALS).map(([k,x])=>[k,x.l]),ek)}</select></div>
      <div class="field"><label for="cmpA">Du</label><select id="cmpA">${monthsOpt(start)}</select></div>
      <div class="field"><label for="cmpB">Au</label><select id="cmpB">${monthsOpt(end)}</select></div>
      <div class="field"><label>Pays affichés</label><div class="cmppick"><button type="button" id="cmpPickBtn" class="btn ghost" aria-expanded="${!!st.cmpPickOpen}">Choisir (<span id="cmpPickN">…</span>) ▾</button><div id="cmpPick" class="cmppickbox" ${st.cmpPickOpen?'':'hidden'}></div></div></div>
    </div></div>
    <div id="cmpChart" class="cmpchart"></div><div id="cmpChartLegend" class="cmplegend"></div>
    <div id="cmpNote"></div>
    <p class="small muted" style="margin:0">${{
      eur:'Montants en euros. Par défaut : les 20 plus grandes indemnités au dernier mois de la période.',
      fx:`Base 100 = ${mlabel(start)} pour chaque pays. Par défaut : les 20 plus grandes valeurs (réelles, sans base 100) au dernier mois de la période.`,
      cpi:`Base 100 = ${mlabel(start)} pour chaque pays : la courbe montre la hausse des prix sur place (inflation), comparable d’un pays à l’autre. Par défaut : les 20 plus fortes hausses sur la période. Zones sans indice des prix : non tracées ; certains indices sont ceux du pays entier ou d’une région (<a href="/villes-cout-de-la-vie">indice de chaque zone</a>).`,
      pa:`Base 100 = ${mlabel(start)} pour chaque pays : au-dessus de 100, l’indemnité versée en euros permet d’acheter plus sur place qu’au début de la période (indemnité × taux de change ÷ indice des prix). Par défaut : les 20 plus fortes hausses. Zones sans indice des prix : non tracées.`}[ek]}${EV.base100?' Échelle logarithmique : un doublement a toujours la même hauteur, pour qu’une très forte hausse n’écrase pas les autres courbes.':''} Points reliés ; un mois sans valeur n’est pas tracé ; votre zone, si vous la cochez, apparaît en trait épais.</p></div>
  </section>`;
};

async function mountComparaison(){
  try{ await cmpLoad(); } catch(e){ $('#cmpMap').innerHTML='<p class="muted" style="padding:20px;margin:0">Carte indisponible (connexion).</p>'; return; }
  if(vueCourante()!=='comparaison') return;
  const vk=CMP_VALS[st.cmpV]?st.cmpV:'eur', V=CMP_VALS[vk], ms=cmpMonths(), m=ms.includes(st.cmpM)?st.cmpM:cmpDefaultMonth(vk), D2=cmpData();
  // Valeurs à la date choisie
  const vals=D2.zones.map(z=>({z, x:cmpMetric(z,vk,m)})).filter(o=>o.x).sort((a,b)=>b.x.v-a.x.v);
  const xs=vals.map(o=>o.x.v).sort((a,b)=>a-b), q=p=>xs.length?xs[Math.min(xs.length-1,Math.max(0,Math.round(p*(xs.length-1))))]:0;
  const color=V.log?cmpColor(xs[0],xs.at(-1),true):cmpColor(q(0.03),q(0.97));
  // ----- Carte -----
  const byPays={}; vals.forEach(o=>(byPays[o.z.pays]??=[]).push(o));
  const iso={}; Object.entries(byPays).forEach(([p,arr])=>{ const id=PAYS_ISO[p]; if(!id) return; const s=arr.map(o=>o.x.v).sort((a,b)=>a-b); iso[id]={p, v:s[Math.floor((s.length-1)/2)], arr, dev:arr[0].z.dev}; });
  const box=$('#cmpMap'); box.innerHTML=''; const W=box.clientWidth||900, Hh=Math.round(W*0.5);
  const svg=d3.select(box).append('svg').attr('viewBox',`0 0 ${W} ${Hh}`).attr('class','mapsvg');
  const feats=topojson.feature(cmpTopo,cmpTopo.objects.countries).features.filter(f=>f.properties.name!=='Antarctica');
  const proj=d3.geoNaturalEarth1().fitSize([W,Hh],{type:'FeatureCollection',features:feats}), path=d3.geoPath(proj);
  const g=svg.append('g'); const tip=d3.select(box).append('div').attr('class','maptip').style('display','none');
  g.selectAll('path').data(feats).join('path').attr('d',path)
    .attr('fill',f=>iso[f.id]?color(iso[f.id].v):'var(--maprest)').attr('stroke','var(--mapline)').attr('stroke-width',0.4).attr('vector-effect','non-scaling-stroke')
    .on('mousemove click',(ev,f)=>{ const d=iso[f.id], [mx,my]=d3.pointer(ev,box);
      tip.style('display','block').style('left',Math.max(0,Math.min(mx+14,W-230))+'px').style('top',(my+12)+'px')
        .html(d?`<strong>${esc(titleCase(d.p))}</strong><br>${d.arr.length>1?'Médiane : ':''}<strong>${cmpFmt(vk,d.v,d.dev)}</strong>${d.arr.length>1?'<br>'+d.arr.slice(0,6).map(o=>`<span class="small">${esc(zoneLabel(o.z.z))} : ${cmpFmt(vk,o.x.v,o.z.dev)}</span>`).join('<br>')+(d.arr.length>6?`<br><span class="small muted">+ ${d.arr.length-6} autre(s)</span>`:''):''}`:`<strong>${esc(f.properties.name)}</strong><br><span class="small muted">Pas de valeur</span>`); })
    .on('mouseleave',()=>tip.style('display','none'));
  const zoom=d3.zoom().scaleExtent([1,12]).translateExtent([[0,0],[W,Hh]]).on('zoom',ev=>g.attr('transform',ev.transform));
  svg.call(zoom);
  const zb=d3.select(box).append('div').attr('class','mapzoom');
  zb.append('button').attr('type','button').text('+').attr('aria-label','Zoomer').on('click',()=>svg.transition().call(zoom.scaleBy,1.6));
  zb.append('button').attr('type','button').text('−').attr('aria-label','Dézoomer').on('click',()=>svg.transition().call(zoom.scaleBy,1/1.6));
  zb.append('button').attr('type','button').text('⟲').attr('aria-label','Toute la planète').on('click',()=>svg.transition().call(zoom.transform,d3.zoomIdentity));
  const l0=V.log?xs[0]:q(0.03), l1=V.log?xs.at(-1):q(0.97), stops=[0,.25,.5,.75,1].map(t=>color(V.log?Math.pow(10,Math.log10(l0)+(Math.log10(l1)-Math.log10(l0))*t):l0+(l1-l0)*t));
  $('#cmpLegend').innerHTML=`<span class="small muted">${cmpFmt(vk,l0)}</span><span class="ramp" style="background:linear-gradient(90deg,${stops.join(',')})"></span><span class="small muted">${cmpFmt(vk,l1)}</span><span class="small muted">· gris : pas de valeur · pays à plusieurs zones : médiane${V.log?' · échelle logarithmique (les monnaies vont de moins de 1 à plus d’un million pour 1 €)':''}</span>`;
  // ----- Tableau -----
  $('#cmpTable').innerHTML=`<div class="phead" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h2 style="margin:0">Classement · ${esc(V.l)} · ${mlabel(m)}</h2>
      <button type="button" class="linkbtn small" id="cmpCsv" title="Télécharger ce tableau en CSV">⬇ CSV</button></div>
    <div class="tscroll cmptab"><table class="list"><thead><tr><th class="r">#</th><th>Zone</th><th>Pays</th><th class="r">${esc(V.short)}</th></tr></thead><tbody>
      ${vals.map((o,i)=>{ const c=color(o.x.v); return `<tr><td class="r num muted">${i+1}</td><td><a href="/pouvoir-achat" data-zone="${esc(o.z.z)}">${esc(zoneLabel(o.z.z))}</a></td><td class="small"><a href="${ficheHref(ficheSlug(o.z.pays))}">${esc(ficheNom(o.z.pays))}</a></td>
        <td class="r"><span class="vchip num" style="background:${c};color:${cmpInk(c)}">${cmpFmt(vk,o.x.v,o.z.dev)}</span></td></tr>`; }).join('')}
    </tbody></table></div>
    <p class="small muted" style="margin:0">${vals.length} zone(s) avec une valeur ; les zones sans valeur à cette date ne sont pas listées. Plus grande valeur en haut.</p>`;
  $('#cmpCsv').onclick=async()=>{ trackEvent('Téléchargement CSV (comparaison)',{valeur:vk}); const out=[`zone;pays;mois;mode;valeur;${vk==='eur'?'indemnite_eur':vk==='fx'?'devise;eur_vers_devise':vk==='cpi'?'indice_2002_100':'pouvoir_achat'}`];
    vals.forEach(o=>out.push([o.z.z,o.z.pays,m,st.mode.toUpperCase(),vk,...(vk==='fx'?[o.z.dev||'']:[]),String(+o.x.v.toFixed(6)).replace('.',',')].join(';')));
    const r=await saveFile(`comparaison-${vk}-${st.mode}-${m}.csv`, new Blob(['﻿'+out.join('\r\n')],{type:'text/csv;charset=utf-8'}));
    toast(r==='saved'?`CSV enregistré : ${vals.length} lignes.`:r==='declined'?'Téléchargement annulé.':'Téléchargement impossible ici.'); };
  cmpDrawChart();
}

function cmpDrawChart(rebuildPick=true){
  const vk0=CMP_VALS[st.cmpV]?st.cmpV:'eur', vk=CMP_VALS[st.cmpE]?st.cmpE:vk0, V=CMP_VALS[vk], ms=cmpMonths(), D2=cmpData();
  const end=ms.includes(st.cmpB)?st.cmpB:ms.at(-1); let start=ms.includes(st.cmpA)?st.cmpA:ms[Math.max(0,ms.indexOf(end)-(isMob()?11:23))]; if(start>end) start=end;
  const months=ms.filter(x=>x>=start&&x<=end);
  const series=D2.zones.map(z=>{ const raw=months.map(m=>{ const r=z.by[m]; const v=r?V.at(r):null; return V.skipEur&&z.dev==='EUR'?null:v; });
    const b=V.base100?raw.find(v=>v!=null&&v!==0):null; const pts=months.map((m,i)=>({m, v:raw[i]==null?null:(V.base100?raw[i]/b*100:raw[i])}));
    const last=[...pts].reverse().find(p=>p.v!=null), lastRaw=[...raw].reverse().find(v=>v!=null); return {z, pts, last:last?last.v:null, lastRaw:lastRaw??null}; }).filter(s=>s.last!=null);
  // Classement : valeur réelle (indemnité, taux) ou évolution sur la période (coût de la vie, pouvoir d'achat : niveaux non comparables)
  const rk=s=>vk==='eur'||vk==='fx'?s.lastRaw:s.last;
  const key=`${vk}|${st.mode}|${start}|${end}`;
  if(!st.cmpSel||st.cmpSelKey!==key&&!st.cmpSelManual){ st.cmpSel=[...series].sort((a,b)=>rk(b)-rk(a)).slice(0,20).map(s=>s.z.z); st.cmpSelKey=key; }
  const sel=new Set(st.cmpSel);
  const shown=series.filter(s=>sel.has(s.z.z)).sort((a,b)=>rk(b)-rk(a));
  // Liste déroulante de choix des pays
  $('#cmpPickN').textContent=shown.length;
  const q=(st.cmpQ||'').toLowerCase();
  const pickList=$('#cmpPick .cmppicklist'), keepTop=pickList?pickList.scrollTop:0;
  if(rebuildPick){ $('#cmpPick').innerHTML=`<input type="search" id="cmpQ" placeholder="Rechercher…" value="${esc(st.cmpQ||'')}" aria-label="Rechercher un pays ou une zone">
    <div class="small" style="display:flex;gap:10px"><button type="button" class="linkbtn" data-cmpsel="top">${vk==='cpi'||vk==='pa'?'20 plus fortes hausses':'20 plus grandes'}</button><button type="button" class="linkbtn" data-cmpsel="none">Tout décocher</button></div>
    <div class="cmppicklist">${[...series].sort((a,b)=>rk(b)-rk(a)).filter(s=>!q||(zoneLabel(s.z.z)+' '+s.z.pays).toLowerCase().includes(q)).map(s=>`<label><input type="checkbox" data-cmpz="${esc(s.z.z)}" ${sel.has(s.z.z)?'checked':''}><span class="pn">${esc(zoneLabel(s.z.z))}</span><span class="pv num">${vk==='cpi'||vk==='pa'?pct(s.last/100-1,1):cmpFmt(vk,s.lastRaw,s.z.dev)}</span></label>`).join('')}</div>`;
    const nl=$('#cmpPick .cmppicklist'); if(nl) nl.scrollTop=keepTop; }
  // Graphique
  const box=$('#cmpChart'); box.innerHTML=''; const mob=isMob(), W=box.clientWidth||900, Hh=mob?Math.round(W*1.3):440, M={l:mob?46:58,r:mob?10:16,t:14,b:34};
  if(!shown.length){ box.innerHTML=`<div class="cmpempty" style="height:${Hh}px"><span class="small muted">Aucun pays sélectionné</span></div>`; $('#cmpChartLegend').innerHTML=''; $('#cmpNote').innerHTML=''; return; }
  const svg=d3.select(box).append('svg').attr('viewBox',`0 0 ${W} ${Hh}`).attr('class','chartsvg');
  const all=shown.flatMap(s=>s.pts.filter(p=>p.v!=null).map(p=>p.v)); let lo=Math.min(...all), hi=Math.max(...all); const LOG=!!V.base100&&lo>0;   // évolutions (base 100) : échelle logarithmique, chaque doublement a la même hauteur
  if(LOG){ const f=Math.pow(hi/lo,0.05)||1.05; lo/=f; hi*=f; } else { const pad=(hi-lo||Math.abs(hi)||1)*0.06, allPos=lo>=0; lo-=pad; hi+=pad; if(allPos&&lo<0) lo=0; }
  const x=d3.scalePoint().domain(months).range([M.l,W-M.r]), y=(LOG?d3.scaleLog():d3.scaleLinear()).domain([lo,hi]).range([Hh-M.b,M.t]);
  const NY=mob?4:6, yt=d3.range(NY+1).map(k=>LOG?Math.exp(Math.log(lo)+(Math.log(hi)-Math.log(lo))*k/NY):lo+(hi-lo)*k/NY);
  svg.append('g').selectAll('line').data(yt).join('line').attr('x1',M.l).attr('x2',W-M.r).attr('y1',d=>y(d)).attr('y2',d=>y(d)).attr('class','grid');
  const NX=mob?3:6, xi=months.length<=NX?months:d3.range(NX).map(k=>months[Math.round(k*(months.length-1)/(NX-1))]);
  svg.append('g').selectAll('line').data(xi).join('line').attr('x1',d=>x(d)).attr('x2',d=>x(d)).attr('y1',M.t).attr('y2',Hh-M.b).attr('class','grid');
  svg.append('g').selectAll('text').data(yt).join('text').attr('x',M.l-6).attr('y',d=>y(d)+4).attr('text-anchor','end').attr('class','axis').text(d=>fmt(d,V.base100?(d>=1000?0:1):0));
  svg.append('g').selectAll('text').data(xi).join('text').attr('x',d=>x(d)).attr('y',Hh-M.b+18).attr('text-anchor',(d,i)=>xi.length>1&&i===0?'start':xi.length>1&&i===xi.length-1?'end':'middle').attr('class','axis').text(d=>mlabel(d));
  if(V.base100&&100>lo&&100<hi) svg.append('line').attr('x1',M.l).attr('x2',W-M.r).attr('y1',y(100)).attr('y2',y(100)).attr('class','ref');
  const col=new Map(shown.map((s,i)=>[s.z.z, s.z.z===st.zone?'var(--fg)':CMP_PAL[i%CMP_PAL.length]]));
  const line=d3.line().defined(p=>p.v!=null&&(!LOG||p.v>0)).x(p=>x(p.m)).y(p=>y(p.v));
  const gs=svg.append('g').selectAll('g').data(shown).join('g').attr('class','ser').attr('data-z',s=>s.z.z);
  gs.append('path').attr('d',s=>line(s.pts)).attr('fill','none').attr('stroke',s=>col.get(s.z.z)).attr('stroke-width',s=>s.z.z===st.zone?3:1.8);
  gs.selectAll('circle').data(s=>s.pts.filter(p=>p.v!=null&&(!LOG||p.v>0)).map(p=>({...p,z:s.z.z}))).join('circle').attr('cx',p=>x(p.m)).attr('cy',p=>y(p.v)).attr('r',months.length>36?1.6:2.6).attr('fill',p=>col.get(p.z));
  // Survol : valeurs de tous les pays affichés pour le mois pointé
  const hover=svg.append('line').attr('class','hoverline').attr('y1',M.t).attr('y2',Hh-M.b).style('display','none');
  const tip=d3.select(box).append('div').attr('class','maptip').style('display','none');
  svg.append('rect').attr('x',M.l).attr('y',M.t).attr('width',W-M.l-M.r).attr('height',Hh-M.t-M.b).attr('fill','transparent')
    .style('touch-action','pan-y').on('mousemove pointerdown pointermove',ev=>{ const [mx,my]=d3.pointer(ev); const i=Math.max(0,Math.min(months.length-1,Math.round((mx-M.l)/((W-M.l-M.r)/Math.max(1,months.length-1))))), mm=months[i];
      hover.style('display',null).attr('x1',x(mm)).attr('x2',x(mm));
      const rows=shown.map(s=>({s,v:s.pts[i].v})).filter(o=>o.v!=null).sort((a,b)=>b.v-a.v);
      const bx=box.getBoundingClientRect(), px=(x(mm)/W)*bx.width;
      const NT=mob?8:14; tip.style('display','block').style('left',Math.max(0,Math.min(bx.width-(mob?200:250),px>bx.width/2?px-250:px+14))+'px').style('top','8px')
        .html(`<strong>${mlabel(mm)}</strong><br>${rows.slice(0,NT).map(o=>`<span class="dot" style="background:${col.get(o.s.z.z)}"></span>${esc(zoneLabel(o.s.z.z))} : <strong>${V.base100?fmt(o.v,1):fmt(o.v,2)+' €'}</strong>`).join('<br>')}${rows.length>NT?`<br><span class="small muted">+ ${rows.length-NT} autre(s)</span>`:''}`); })
    .on('mouseleave',()=>{ hover.style('display','none'); tip.style('display','none'); });
  // Note propre au taux de change
  const top=[...shown].sort((a,b)=>b.last-a.last)[0];
  $('#cmpNote').innerHTML=vk!=='fx'?'':`<div class="note small" style="display:grid;gap:4px"><strong>À propos du taux de change</strong>
    <span>• La courbe montre combien de monnaie locale vaut 1 €, en base 100 au début de la période (${mlabel(start)}). Au-dessus de 100 : la monnaie locale a perdu de la valeur face à l’euro, ce qui est <strong>favorable</strong> au volontaire payé en euros ; en dessous : défavorable.</span>
    <span>• L’échelle est logarithmique : un doublement a toujours la même hauteur.</span>
    ${top&&top.last>=200?`<span>• ${esc(zoneLabel(top.z.z))} : 1 € vaut ${fmt(top.last/100,top.last>=1000?0:1)} fois plus de monnaie locale qu’au début de la période ; sa courbe reste donc tout en haut. Décochez-la dans « Pays affichés » pour mieux voir les autres pays.</span>`:''}
    <span>• Une très forte hausse vient souvent d’une forte inflation ou d’une dévaluation ; elle ne se traduit pas forcément par un meilleur pouvoir d’achat, car les prix locaux montent aussi.</span></div>`;
  // Légende : survol = mise en avant de la courbe
  $('#cmpChartLegend').innerHTML=shown.map(s=>`<span class="lg" data-lgz="${esc(s.z.z)}"><span class="dot" style="background:${col.get(s.z.z)}"></span>${esc(zoneLabel(s.z.z))}</span>`).join('');
  $('#cmpChartLegend').onmouseover=e=>{ const t=e.target.closest('[data-lgz]'); if(!t) return; svg.selectAll('.ser').style('opacity',function(){ return this.dataset.z===t.dataset.lgz?1:0.12; }); };
  $('#cmpChartLegend').onmouseout=()=>svg.selectAll('.ser').style('opacity',1);
  $('#cmpChartLegend').onclick=e=>{ const t=e.target.closest('[data-lgz]'); const on=t&&st.cmpLg!==t.dataset.lgz; st.cmpLg=on?t.dataset.lgz:null; svg.selectAll('.ser').style('opacity',function(){ return !on||this.dataset.z===t.dataset.lgz?1:0.12; }); };   // toucher : mettre une courbe en avant
}
V.historique = ()=>{
  const z=st.zone, series0=seriesFor(z);
  const zz=D.zones.find(x=>x.z===z);
  const localDev=series0?series0.at(-1).dev:zz?.dev;
  // Devises proposées : la monnaie locale, puis seulement le dollar américain et la livre sterling
  const choices=[[localDev, localDev==='EUR'?'Zone euro (pas de conversion)':`€ → ${localDev} (devise locale)`],
    ...['USD','GBP','CAD'].filter(c=>c!==localDev).map(c=>[c,`€ → ${c} (${{USD:'dollar américain',GBP:'livre sterling',CAD:'dollar canadien'}[c]})`])];
  const dev=(choices.find(c=>c[0]===st.hcur)||choices[0])[0], euro=dev==='EUR', foreign=dev!==localDev;
  // Autre devise que la locale : taux € → devise du mois ; le pouvoir d'achat (prix locaux) n'a alors pas de sens
  const rowsAll = !series0 ? null : !foreign ? series0 : series0.map(r=>{ const i=H.months.indexOf(r.m); const fx = dev==='EUR'?1:(H.fx[dev]?.[i]??null); return {...r, dev, fx, fxProv: r.m===CURRENT_MONTH && fx!=null && dev!=='EUR', cpi:null, cpiUsed:null}; });
  const head=`<div class="toolbar">${zoneSelector('zbtn2')}<div class="field"><label for="cur">Taux de change</label><select id="cur">
    ${choices.map(c=>`<option value="${c[0]}" ${c[0]===dev?'selected':''}>${c[1]}</option>`).join('')}</select></div>
    ${modeToggle()}${histPeriod()}</div>`;
  if(!rowsAll) return `<section class="view"><h1>Historique</h1>${head}<p class="muted">Aucune donnée pour cette zone.</p></section>`;
  const hasCpi=rowsAll.some(r=>r.cpi!=null);
  const all=rowsAll, [hA,hB]=histRange(); const rows = all.filter(r=>r.m>=hA&&r.m<=hB);
  const prev=r=>all[all.indexOf(r)-1];
  const cell=(r,v,p,d=2,inv=false,suffix='')=>{const ch=v!=null&&p!=null&&Math.abs(v-p)>1e-9?(v>p?1:-1):0; const c=ch? ((ch>0)!==inv?'up':'down'):''; return `<td class="num ${c}">${v==null?'<span class="muted" title="Donnée pas encore publiée ou non récupérée">—</span>':fmt(v,d)+suffix}${ch?' '+(ch>0?'▲':'▼'):''}</td>`};
  const loc=r=>r.total!=null&&r.fx!=null?r.total*r.fx:null;
  const L=[
    ['Part fixe (€)', r=>cell(r,r.fixe,prev(r)?.fixe)],
    ['Part géographique (€)', r=>cell(r,r.geo,prev(r)?.geo)],
    ['Total (€)', r=>cell(r,r.total,prev(r)?.total)],
    // Mois d'arrêté (janv., avr., juil., oct.) : la variation est toujours affichée, y compris 0,00 % ; les autres mois n'ont pas d'arrêté
    ['Variation indemnité', r=>{const p=prev(r); const d=p&&r.total!=null&&p.total!=null?r.total/p.total-1:null; const q=/-(01|04|07|10)$/.test(r.m);
      return `<td class="num ${cls(d)}">${d==null?'<span class="muted">—</span>':(q?pct(d):(Math.abs(d)<1e-9?'<span class="muted" title="Pas d\'arrêté ce mois-ci">·</span>':pct(d)))}</td>`}],
    ...(euro?[]:[
      [`Taux moyen du mois € → ${dev}`, r=>cell(r,r.fx,prev(r)?.fx,4,false,r.fxProv?' prov.':'')],
      [`Total (${dev})`, r=>cell(r,loc(r),prev(r)?loc(prev(r)):null)]]),
    ...(hasCpi?[[`Indice coût de la vie — ${esc(cpiCity(z))}${cpiBase(z)?' ('+esc(cpiBase(z))+')':''}`, r=>cell(r,r.cpi,prev(r)?.cpi,1,true)]]:[]),
    [hasCpi?'Indice coût de la vie : variation sur 1 mois':(foreign?'Coût de la vie (en devise locale seulement)':'Coût de la vie (non disponible)'), r=>{const p=prev(r); const d=r.cpi!=null&&p?.cpi!=null?r.cpi/p.cpi-1:null; return `<td class="num ${cls(d,true)}">${d==null?'<span class="muted">—</span>':arrow(d,true)+' '+pct(d)}</td>`}],
    ['Pouvoir d\'achat à partir des euros (vs mois préc.)', r=>{const p=prev(r); const a=paRaw(r), b=p?paRaw(p):null; const d=a!=null&&b!=null?a/b-1:null; return `<td class="num ${cls(d)}">${d==null?'<span class="muted">—</span>':arrow(d)+' '+pct(d)}</td>`}],
  ];
  const isChg=r=>{const p=prev(r); return p && p.total!==r.total;};
  const base=rows.find(r=>(hasCpi?paRaw(r):(euro?r.total:loc(r)))!=null);
  const val=r=>hasCpi?paRaw(r):(euro?r.total:loc(r)), b0=base?val(base):null;
  const chartTitle = hasCpi?'Pouvoir d\'achat à partir des euros':(euro?'Indemnité en €':`Indemnité en ${dev}`);
  // Repère : alignement de l'indemnité VIE sur celle des VIA (arrêté du 4 mai 2021, effet le 23/05/2021 ; 1er mois complet : juin)
  const chart = spark(rows.map(r=>({m:r.m,v:val(r)!=null&&b0?val(r)/b0*100:null})),{w:900,h:170,label:chartTitle,suffix:' %',
    markers:[{m:'2021-06',label:'VIE = VIA depuis le 23/05/2021'}]});
  const fxSrc = euro?'':(dev==='CAD'||H.fxSrc[dev]==='BCE'?'BCE':'Frankfurter');
  return `<section class="view"><h1>Historique</h1>${head}${cpiWarnHTML(z)}
  <div class="panel"><h2>${chartTitle} (100 % = ${base?mlabel(base.m):'—'}) · ${esc(zoneLabel(z))} · ${st.mode.toUpperCase()}</h2>${chart}
    ${hasCpi?'':`<p class="small muted" style="margin:0">${foreign?`Conversion en ${esc(dev)} : le pouvoir d'achat n'est calculé qu'en devise locale (${esc(localDev)}), car les prix sont locaux. Le graphique montre l'indemnité convertie en ${esc(dev)}.`:`Coût de la vie non disponible pour cette zone : le graphique montre l'indemnité ${euro?'en euros':'convertie en '+esc(dev)}, pas le pouvoir d'achat.`}</p>`}</div>
  <div class="tscroll"><table class="hist"><thead><tr><th>Mois</th>${rows.map(r=>`<th class="${isChg(r)?'chg':''}">${mlabel(r.m)}</th>`).join('')}</tr></thead><tbody>
    ${L.map(([lab,fn])=>`<tr><td>${lab}</td>${rows.map(fn).join('')}</tr>`).join('')}
    <tr><td>Source &amp; fiabilité</td>${rows.map(r=>{const [fl,fc]=fiab(r.statut); return `<td class="sub">Géo : <span class="pill ${fc}">${fl}</span> ${r.community?`communauté (${communityNote})`:(r.srcId?`<a href="https://www.legifrance.gouv.fr/jorf/id/${r.srcId}" target="_blank" rel="noopener">arrêté JO</a>`:'—')}<br>Fixe : ${fixePill} ${fixeLinks(r.m,true)}${fxSrc?'<br>Taux de change : '+fxSrc:''}${hasCpi?'<br>Prix : '+(r.cpi!=null?'Statistique Canada':'pas encore publié'):''}</td>`}).join('')}</tr>
  </tbody></table></div>
  <div class="toolbar" style="margin:0;align-items:center"><button class="btn" type="button" id="pdfRecap">📄 Télécharger Graph recap en PDF</button>
    <span class="small muted">PDF paysage · ${esc(zoneLabel(z))} · ${st.mode.toUpperCase()} · ${mlabel(hA)} → ${mlabel(hB)} · un graphique par page</span></div>
  <div class="toolbar" style="margin:0;align-items:center"><span class="small"><strong>Télécharger les données brutes (CSV)</strong> <span class="muted">· tous les mois depuis 2014, VIE et VIA</span></span>
    <button class="btn ghost" type="button" data-dl="zone">⬇ Cette zone</button><button class="btn ghost" type="button" data-dl="all">⬇ Toutes les zones</button></div>
  <ul class="small muted" style="margin:0;padding-left:18px;display:grid;gap:4px">
    <li><strong>« — »</strong> : donnée pas encore publiée ou non récupérée. La case se remplit automatiquement dès que la donnée arrive.</li>
    <li><strong>Variation de l'indemnité</strong> : affichée chaque mois d'arrêté (janv., avr., juil., oct.), y compris <strong>0,00 %</strong> quand l'arrêté ne change pas la valeur. Une zone absente de l'arrêté est à 0 % (vérifié : les montants retombent exactement sur les bases officielles). « · » : pas d'arrêté ce mois-là.</li>
    <li><strong>Taux de change</strong> : moyenne du mois. Pour le mois en cours, moyenne provisoire depuis le 1er (marquée « prov. »).</li>
    <li><strong>Ligne « Source &amp; fiabilité »</strong> : une étiquette par composante, « Géo » pour la part géographique et « Fixe » pour la part fixe. La part fixe est toujours <span class="pill ok">Calculé</span> : formule du décret n° 2000-1159 (50 % du traitement de l'indice brut 244) appliquée à la grille des indices et au barème des traitements de la fonction publique.</li>
    <li><strong>Étiquettes de la part géographique</strong> :
      <ul style="margin:4px 0 0;padding-left:18px;display:grid;gap:2px">
        <li><span class="pill ok">Officiel</span> montant en euros publié tel quel dans un arrêté du Journal officiel.</li>
        <li><span class="pill ok">Calculé</span> l'arrêté ne publie qu'un pourcentage : le site l'applique au dernier montant officiel (méthode vérifiée avec les montants publics de janv. 2026).</li>
        <li><span class="pill mid">Reconstitué</span> avant 2023 : calculé de la même façon, mais aucun montant officiel ne permet de le vérifier.</li>
        <li><span class="pill mid">Déduit</span> ville créée en cours de route par un arrêté (un % sans montant de départ) : avant sa création, elle prend la valeur de l'ancienne zone qui la couvrait ; ensuite, ses propres % sont appliqués à cette valeur. Méthode vérifiée : les 5 villes créées entre 2023 et 2025 retombent au centime près sur les montants publiés au JO le 1er janv. 2026.</li>
        <li><span class="pill mid">Communauté · validée par un admin</span> l'arrêté n'est pas encore publié : valeur la plus votée et validée par un admin (lien vers les votes).</li>
      </ul></li>
    <li><strong>Colonnes surlignées</strong> : mois de changement de l'indemnité.</li>
    <li><strong>Vert / rouge</strong> : effet sur le pouvoir d'achat (un coût de la vie en hausse est en rouge).</li>
    <li><strong>Avant mai 2021</strong> : en mode VIE, barème VIE annuel (aucun ajustement trimestriel publié).</li>
  </ul></section>`;
};

/* Documents (arrêtés du JO) qui permettent de calculer la valeur d'une zone à un trimestre donné */
function srcAt(M,q){ let id=null; for(const k of Object.keys(M)) if(k<=q) id=M[k]; return id; }
function srcDocs(Z,qi){
  let C=st.mode==='vie'?Z.vs:Z.as, M=st.mode==='vie'?Z.sv:Z.sa;
  if(C[qi]==='I'){ C=Z.as; M=Z.sa; }
  const qs=H.quarters; let b=qi; while(b>=0 && !'ODB'.includes(C[b])) b--;
  const docs=[];
  if(b>=0) docs.push({kind:'base', m:qs[b], id:srcAt(M,qs[b])});
  for(let k=b+1;k<=qi;k++) if(M[qs[k]]) docs.push({kind:'var', m:qs[k], id:M[qs[k]]});
  return docs.filter(d=>d.id);
}
const LF = id => `https://www.legifrance.gouv.fr/jorf/id/${id}`;
const docLinks = docs => {
  const base=docs.find(d=>d.kind==='base'), vars=docs.filter(d=>d.kind==='var');
  const b = base?`<a href="${LF(base.id)}" target="_blank" rel="noopener" title="Arrêté : montant officiel en euros">Montant officiel ${mlabel(base.m)}</a>`:'';
  const v = vars.length?`Variations ${vars.map((d,i)=>`<a href="${LF(d.id)}" target="_blank" rel="noopener" title="Arrêté : variation en % du ${d1(d.m)}">${i===vars.length-1?mlabel(d.m):MONTHS_FR[+d.m.slice(5)-1]}</a>`).join(' · ')}`:'';
  return [b,v].filter(Boolean).join('<br>');
};
const CODE_FIAB = c => c==='O'||c==='D'||c==='B' ? 'base officielle' : c==='R' ? 'reconstitue' : c==='X' ? 'deduit' : c==='M'||!c ? '' : 'calcule';
V.pays = ()=>{
  const q=(st.pq||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();
  const sort=st.ps||'pays';
  const qi=H.quarters.indexOf(CURRENT_PERIOD), fixe=fixeAt(CURRENT_PERIOD);
  // Arrêté du trimestre pas encore publié : montant du trimestre précédent, ou valeur communautaire validée par un admin
  let list=D.zones.map(x=>{ const Z=H.zones[x.z]; if(!Z) return null;
    const cp=st.noJO?topValidated(x.z,CURRENT_PERIOD):null, k=st.noJO&&!cp?qi-1:qi;
    const geo=cp?cp.geo:(st.mode==='vie'?Z.vie:Z.via)[k]; let c=(st.mode==='vie'?Z.vs:Z.as)[k]; if(c==='I') c=Z.as[k];
    return geo==null?null:{z:x.z, geo, st:cp?'communaute':CODE_FIAB(c), docs:cp?null:srcDocs(Z,k), comm:!!cp, old:st.noJO&&!cp}; }).filter(Boolean).filter(x=>!q||x.z.includes(q));
  list.sort((a,b)=> sort==='montant'? b.geo-a.geo : sort==='montant-asc'? a.geo-b.geo : a.z.localeCompare(b.z,'fr'));
  return `<section class="view"><h1>Grille des indemnités</h1>
  <p class="muted" style="margin:0">Montant en vigueur au ${d1(CURRENT_PERIOD)}.</p>
  ${st.noJO?`<div class="alert" role="status"><strong>⚠</strong><span>L'arrêté du ${d1(CURRENT_PERIOD)} n'est pas encore publié. Montants affichés : <strong>valeur communautaire validée</strong> quand elle existe, sinon <strong>montant du ${d1(lastArrete().effet.slice(0,7))}</strong> (marqué « ancien »).</span><a class="btn" href="/proposer">Proposer une valeur</a></div>`:''}
  <div class="toolbar"><div class="field"><label for="pq">Rechercher</label><input type="text" id="pq" value="${esc(st.pq||'')}" placeholder="ex. Japon, Berlin…"></div>
  <div class="field"><label for="ps">Trier par</label><select id="ps"><option value="pays" ${sort==='pays'?'selected':''}>Pays</option><option value="montant" ${sort==='montant'?'selected':''}>Montant décroissant</option><option value="montant-asc" ${sort==='montant-asc'?'selected':''}>Montant croissant</option></select></div>
  ${modeToggle()}<span class="small muted" style="padding-bottom:8px">${list.length} zones</span></div>
  <div class="legend small muted" aria-label="Légende des logos" style="display:flex;flex-wrap:wrap;gap:6px 16px"><strong style="color:var(--fg)">Légende :</strong><span>💱 taux de change suivi</span><span>📊 coût de la vie suivi (pouvoir d'achat calculé)</span><span>€ zone euro (pas de conversion)</span><span><span style="opacity:.4">💱📊</span> grisé : non disponible</span></div>
  <table class="list fit"><thead><tr><th>Pays / ville</th><th class="r hide-sm">Part fixe</th><th class="r">Part géo.</th><th class="r">Total</th><th class="hide-sm">Mode de calcul</th><th class="hide-sm srccol">Sources</th></tr></thead><tbody>
  ${list.map(x=>{const [fl,fc]=fiab(x.st);
    const modes=`<span class="small muted">Fixe</span> ${fixePill}<br><span class="small muted">Géo</span> <span class="pill ${fc}">${fl}</span>`;
    const srcs=`<span class="muted">Fixe :</span> ${fixeLinks(CURRENT_MONTH,true)}<br><span class="muted">Géo :</span> ${x.comm?`communauté (${communityNote})`:docLinks(x.docs)}${x.old?`<br><span class="pill mid">ancien</span> montant du ${d1(lastArrete().effet.slice(0,7))}`:''}`;
    return `<tr><td>${ficheDe(x.z)?`<a class="zname" href="${ficheHref(ficheDe(x.z))}" title="Fiche pays">${esc(titleCase(x.z))}</a>`:`<span class="zname">${esc(titleCase(x.z))}</span>`} ${icons(x.z)}
      <details class="show-sm gdet"><summary>Détails : part fixe, mode de calcul, sources</summary><div><span class="small muted">Part fixe ${fmt(fixe)} €</span><span>${modes}</span><span class="small">${srcs}</span></div></details></td>
    <td class="r num hide-sm">${fmt(fixe)} €</td><td class="r num">${fmt(x.geo)} €</td><td class="r num"><strong>${fmt(fixe+x.geo)} €</strong></td>
    <td class="hide-sm" style="white-space:nowrap">${modes}</td><td class="hide-sm small">${srcs}</td></tr>`}).join('')}
  </tbody></table>
  <div class="note small"><strong>Mode de calcul</strong>
    <ul style="margin:6px 0 0;padding-left:18px;display:grid;gap:4px">
      <li><span class="pill ok">Officiel</span> : montant en euros publié tel quel dans un arrêté du Journal officiel.</li>
      <li><span class="pill ok">Calculé</span> : l'arrêté du trimestre ne publie qu'un pourcentage de variation par zone ; le site l'applique au dernier montant officiel (arrondi au centime inférieur).</li>
      <li><span class="pill mid">Déduit</span> : ville créée en cours de route (un % sans montant de départ) ; sa valeur part de l'ancienne zone qui la couvrait. Méthode vérifiée sur les 5 villes créées entre 2023 et 2025 (exactes au centime en janv. 2026).</li>
      <li>La colonne <strong>Sources</strong> donne les arrêtés nécessaires : le dernier montant officiel, puis chaque variation appliquée.</li>
      <li>Méthode vérifiée avec des données publiques : appliquée de 2023 à 2025, elle retrouve au centime près les montants republiés au Journal officiel le 01/01/2026 pour 196 zones sur 228 (les autres ont reçu une hausse forfaitaire).</li>
      <li>Au ${d1(CURRENT_PERIOD)}, la plupart des zones sont « Calculé » : le dernier montant officiel en euros date du 1er janv. 2026.</li>
      <li><strong>Part fixe</strong> <span class="pill ok">Calculé</span> : identique pour toutes les zones, 50 % du traitement de l'indice brut 244 de la fonction publique. Sources : ${fixeLinks(CURRENT_MONTH)}.</li>
    </ul></div></section>`;
};

const truncPct=(base,p)=>Math.trunc(base*(1+p/100)*100)/100;
function initProposals(){ st.proposals ??= []; st.quota ??= {up:0, down:0}; st.deja ??= []; }
function appliquerPropositions(d){ if(d&&Array.isArray(d.propositions)){ st.proposals=d.propositions; st.quota=d.quota||st.quota; st.deja=Array.isArray(d.deja)?d.deja:[]; } }
async function loadPropositions(){ appliquerPropositions(await getJson('/api/propositions')); }
function propLine(p,short=false){
  const eur = p.input==='eur';
  const U = 'text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:2px';
  const vEur = eur ? `<span style="${U}" title="Valeur saisie">${fmt(p.geo)} €</span>` : `${fmt(p.geo)} €`;
  const vPct = eur ? `<span class="${cls(p.pct)}">${pct(p.pct/100)}</span>` : `<span class="${cls(p.pct)}" style="${U}" title="Valeur saisie">${pct(p.pct/100)}</span>`;
  return `<span class="num">${vEur} · ${vPct} <span class="muted">par rapport à la valeur du ${d1(p.ref)} (${fmt(p.refGeo)} €)</span></span>${p.at?`<br><span class="small muted">proposée le ${fmtDay(p.at)}</span>`:''}
${short?'':`<br><span class="small muted">Valable à partir du ${d1(p.eff)} · ${p.type==='fixe'?'Part fixe, toutes les zones':'Part géographique · '+esc(D.canada[p.z]?.label||p.z)}</span>`}`;
}
// Limite des 12 h : par type de valeur, zone et date (la part fixe vaut pour toutes les zones)
function dejaPropose(type,z,eff){ const zz=type==='fixe'?'TOUTES':z; return (st.deja||[]).find(d=>d.type===type&&d.z===zz&&d.eff===eff&&d.prochain>new Date().toISOString()); }
const quandProchaine=iso=>new Date(iso).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'});
V.proposer = ()=>{
  initProposals();
  const fixe = st.ptype==='fixe';
  const z=st.pz||'CANADA (AUTRES VILLES)';
  // Mois proposables : les 6 mois précédents, le mois en cours et les 3 mois suivants
  const addM=(m,k)=>{ const [y,mm]=m.split('-').map(Number), t=y*12+mm-1+k; return `${Math.floor(t/12)}-${String(t%12+1).padStart(2,'0')}`; };
  const months=Array.from({length:10},(_,k)=>addM(CURRENT_MONTH,k-6));
  const sel=months.includes(st.pmo)?st.pmo:(fixe?CURRENT_MONTH:CURRENT_PERIOD);
  // Valeur de référence : la dernière valeur connue avant le mois choisi (part géo de la zone, ou part fixe)
  const sr=canadaSeries(z), before=m=>[...sr].reverse().find(r=>r.m<m&&r.geo!=null&&!r.community);
  const ref = fixe ? (()=>{ const f=[...FIXE].reverse().find(f=>f[0]<sel)||FIXE[0]; return {geo:f[1], m:f[0]}; })() : (()=>{ const r=before(sel); return {geo:r.geo, m:quarterStart(r.m)}; })();
  const official=m=>!fixe && sr.some(r=>r.m===m&&r.geo!=null&&!r.community&&r.srcId) && /-(01|04|07|10)$/.test(m);
  const cur=st.proposals.map((p,i)=>({...p,i})).filter(p=> fixe ? p.type==='fixe' && p.eff===sel : p.type!=='fixe' && p.eff===sel && p.z===z);
  const byQ={[sel]:cur}; const qs=[sel];
  const label = fixe ? 'Part fixe' : 'Part géographique';
  const deja = dejaPropose(fixe?'fixe':'geo', z, sel);
  return `<section class="view"><h1>Proposer une valeur d'indemnité</h1>
  <p class="muted" style="margin:0">Les détails des arrêtés du Journal officiel ne sont pas toujours repris ailleurs : proposez une valeur, la plus votée est validée par l'administrateur.</p>
  <form class="panel" id="pform" novalidate><h2>Votre proposition</h2>
    <div class="pgrid">
    <div class="field"><label>Type de valeur</label><div class="seg" role="group" aria-label="Type de valeur">
      <button type="button" data-pt="geo" aria-pressed="${!fixe}">Part géographique</button><button type="button" data-pt="fixe" aria-pressed="${fixe}">Part fixe${dejaPropose('fixe','TOUTES',sel)?' · déjà proposé':''}</button></div></div>
    <div class="field"><label>Je connais</label><div class="seg" role="group"><button type="button" data-pm="eur" aria-pressed="${(st.pm||'eur')==='eur'}">Le montant en €</button><button type="button" data-pm="pct" aria-pressed="${st.pm==='pct'}">La variation en %</button></div></div>
    ${fixe?'<div class="field"><label>Zone</label><div class="pbox muted">Toutes les zones (part fixe identique partout)</div></div>':`<div class="field"><label for="pzone">Zone</label><select id="pzone">${Object.entries(D.canada).map(([k,v])=>`<option value="${esc(k)}" ${k===z?'selected':''}>${esc(v.label)}${dejaPropose('geo',k,sel)?' · déjà proposé':''}</option>`).join('')}</select></div>`}
    <div class="field"><label for="pmonth">Valable à partir du 1er</label><select id="pmonth">${months.slice().reverse().map(m=>`<option value="${m}" ${m===sel?'selected':''}>${mlabel(m)}${m===CURRENT_MONTH?' · mois en cours':m>CURRENT_MONTH?' · à venir':''}${!fixe&&/-(01|04|07|10)$/.test(m)?' · début de trimestre':''}${official(m)?' · arrêté publié':''}${dejaPropose(fixe?'fixe':'geo',z,m)?' · déjà proposé':''}</option>`).join('')}</select></div>
    <p class="note small pfull" style="margin:0">Valeur précédente : <strong class="num">${fmt(ref.geo)} €</strong> de ${label.toLowerCase()}${fixe?' (identique pour toutes les zones)':''}, valable depuis le <strong>${d1(ref.m)}</strong>. Une variation en % se calcule toujours par rapport à cette valeur datée.${fixe?' La part fixe change rarement, à n\'importe quelle date.':''}</p>
    <div class="field"><label for="pval">${st.pm==='pct'?'Variation (%) par rapport au '+d1(ref.m):label+' (€)'}</label><input type="number" inputmode="decimal" id="pval" step="0.01" placeholder="${st.pm==='pct'?(fixe?'ex. 1,50':'ex. 0,71'):(fixe?'ex. 784,46':'ex. 1889,73')}" data-ref="${ref.geo}" data-refm="${ref.m}"></div>
    <div class="field"><label>Calculé automatiquement</label><output id="pcalc" class="num pbox">—</output></div>
    <div class="field"><label for="psrc">Source ou justificatif (facultatif)</label><input type="text" id="psrc" maxlength="300" placeholder="Lien vers l'arrêté, bulletin, commentaire…"></div>
    <div class="field"><label>Vérification anti-robot</label>${captcha('pcap')}</div>
    <div class="pfull" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><button class="btn" type="submit" ${deja?'disabled':''}>Envoyer la proposition</button>${deja?`<span class="pill dejaprop" title="Vous avez déjà proposé une valeur pour ce type, cette zone et cette date : choisissez une autre date, une autre zone ou un autre type, ou revenez plus tard">Déjà proposé · nouvelle proposition possible le ${quandProchaine(deja.prochain)}</span>`:''}<span class="small muted">Une proposition toutes les 12 heures par type de valeur, zone et date. Aucun compte nécessaire.</span></div>
    </div>
  </form>
  <div class="panel"><h2>Valeurs proposées</h2>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between">
      <p class="small" style="margin:0">Il vous reste <strong>${st.quota.up} vote${st.quota.up>1?'s':''} positif${st.quota.up>1?'s':''}</strong> ▲ et <strong>${st.quota.down} vote${st.quota.down>1?'s':''} négatif${st.quota.down>1?'s':''}</strong> ▼ (renouvelés toutes les 24 heures, un seul vote par valeur).<br><span class="muted">Cliquez à nouveau sur votre vote pour l'annuler et le placer ailleurs.</span></p>
      <button class="btn ghost" type="button" id="resetVotes" ${st.proposals.some(p=>p.my)?'':'disabled'}>Réinitialiser mes votes</button></div>
    <div class="field" style="max-width:360px"><label>Vérification anti-robot avant de voter</label>${captcha('vcap')}</div>
    ${(()=>{ const vf=st.vf||{}, P=st.proposals.map((p,i)=>({...p,i})), uniq=a=>[...new Set(a)];
      const zLab=z=>z==='TOUTES'?'Toutes les zones':(D.canada[z]?.label||zoneLabel(z));
      const selF=(id,label,opts,v)=>`<div class="field"><label for="${id}">${label}</label><select id="${id}"><option value="">Tous</option>${opts.map(([val,lab])=>`<option value="${esc(val)}" ${v===val?'selected':''}>${esc(lab)}</option>`).join('')}</select></div>`;
      const filters=`<div class="pgrid3">
        ${selF('vfType','Partie',[['geo','Part géographique'],['fixe','Part fixe']],vf.type)}
        ${selF('vfZone','Zone',uniq(P.map(p=>p.z)).map(z=>[z,zLab(z)]),vf.z)}
        ${selF('vfEff','Valable à partir du',uniq(P.map(p=>p.eff)).sort().reverse().map(m=>[m,d1(m)]),vf.eff)}</div>`;
      const shown=P.filter(p=>(!vf.type||(p.type==='fixe'?'fixe':'geo')===vf.type)&&(!vf.z||p.z===vf.z)&&(!vf.eff||p.eff===vf.eff));
      const groups={}; shown.forEach(p=>{ (groups[groupKey(p)]??=[]).push(p); });
      const keys=Object.keys(groups).sort((a,b)=>b.split('|')[2].localeCompare(a.split('|')[2])||a.localeCompare(b));
      return filters + (keys.length?'':'<p class="muted small">Aucune proposition pour ces filtres. Soyez le premier !</p>') + keys.map(k=>{ const [t,zz,eff]=k.split('|');
        return `<h3 style="margin-top:6px">${t==='fixe'?'Part fixe':'Part géographique'} · ${esc(zLab(zz))} · valable à partir du ${d1(eff)} <span class="small muted" style="font-weight:400">— ${groups[k].length} proposition(s)</span></h3>`
        + groups[k].sort((a,b)=>(b.up-b.down)-(a.up-a.down)).map(p=>{const open=p.s==='En attente';
      return `<div class="prop"><span>${propLine(p,true)}</span>
      <span class="pill ${p.s==='Validée par un admin'?'ok':p.s==='Rejetée'?'':'mid'}">${p.s}</span>
      <span style="display:flex;gap:6px;align-items:center">
        <button class="btn ${p.my===1?'':'ghost'}" type="button" data-up="${p.i}" aria-pressed="${p.my===1}" title="${p.my===1?'Annuler mon vote':'Vote positif'}" ${!open||(p.my!==1&&(p.my===-1||!st.quota.up))?'disabled':''}>▲ ${p.up}</button>
        <button class="btn ${p.my===-1?'no':'ghost'}" type="button" data-down="${p.i}" aria-pressed="${p.my===-1}" title="${p.my===-1?'Annuler mon vote':'Vote négatif'}" ${!open||(p.my!==-1&&(p.my===1||!st.quota.down))?'disabled':''}>▼ ${p.down}</button>
        <span class="num small muted" title="Score = votes positifs − votes négatifs">score ${p.up-p.down}</span></span></div>`}).join(''); }).join(''); })()}
    <div class="note small" style="margin-top:8px"><strong>À savoir</strong>
      <ul style="margin:6px 0 0;padding-left:18px;display:grid;gap:4px">
        <li>La valeur <span style="text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:2px">soulignée</span> est celle saisie par le visiteur.</li>
        <li>L'autre valeur est calculée automatiquement par le site.</li>
        <li>Chaque jour, seules les ${MAX_PROPS} propositions les plus populaires sont gardées par mois, partie et zone. Les propositions rejetées sont retirées après 3 mois, celles en attente après 6 mois.</li>
      </ul></div></div></section>`;
};

/* Admin : propositions filtrables (partie, zone, date, statut), regroupées par partie + zone + date.
   Une seule valeur validée par groupe : valider rejette automatiquement les autres ; dévalider les remet en attente. */
const VAL='Validée par un admin';
/* Garde-fou anti-abus : 7 propositions maximum par mois + partie + zone. Au-delà, on supprime la moins bien notée ;
   à score égal, celle la plus éloignée de la dernière valeur connue. La valeur validée par l'admin n'est jamais supprimée.
   Le nettoyage n'a pas lieu à l'envoi (une nouvelle proposition a forcément 0) : il est fait par la tâche quotidienne,
   en même temps que la récupération des données (16 h 37 UTC). */
const TODAY=new Date().toISOString().slice(0,10);
const monthsAgo=k=>{ const d=new Date(TODAY+'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth()-k); return d.toISOString().slice(0,10); };
// Nettoyage par ancienneté : rejetées proposées il y a plus de 3 mois, en attente depuis plus de 6 mois
function ageClean(){
  const c3=monthsAgo(3), c6=monthsAgo(6);
  const out=st.proposals.filter(p=>p.s!==VAL&&p.at&&((p.s==='Rejetée'&&p.at<c3)||(p.s==='En attente'&&p.at<c6)));
  st.proposals=st.proposals.filter(p=>!out.includes(p));
  (st.capLog??=[]).unshift(...out.map(p=>({at:nowStr(), k:groupKey(p), v:p.geo, score:p.up-p.down, why:p.s==='Rejetée'?'rejetée, proposée il y a plus de 3 mois':'en attente, proposée il y a plus de 6 mois'})));
  return out;
}
function capAll(){ return [...ageClean(), ...[...new Set(st.proposals.map(groupKey))].flatMap(capGroup)]; }
const MAX_PROPS=7;
function capGroup(k){
  const g=st.proposals.filter(p=>groupKey(p)===k); if(g.length<=MAX_PROPS) return [];
  const dist=p=>Math.abs(p.geo-p.refGeo);
  const ranked=g.slice().sort((a,b)=>(a.s===VAL)-(b.s===VAL) || (a.up-a.down)-(b.up-b.down) || dist(b)-dist(a));
  const out=ranked.slice(0,g.length-MAX_PROPS);
  st.proposals=st.proposals.filter(p=>!out.includes(p));
  (st.capLog??=[]).unshift(...out.map(p=>({at:nowStr(), k, v:p.geo, score:p.up-p.down, why:`hors des ${MAX_PROPS} plus populaires`})));
  return out;
}
const groupKey=p=>`${p.type}|${p.z}|${p.eff}`;
function adminValidate(i){ const p=st.proposals[i], k=groupKey(p), prev=st.proposals.find(q=>q!==p&&groupKey(q)===k&&q.s===VAL);
  histAdd({orig:'val', t:p.type==='fixe'?'fixe':'geo', z:p.z, m:p.eff, old:prev?prev.geo:null, nw:p.geo, src:`proposition communautaire (▲ ${p.up} · ▼ ${p.down})`});
  st.proposals.forEach(q=>{ if(q!==p && groupKey(q)===k && q.s!=='Rejetée'){ q.s='Rejetée'; q.auto=true; } });
  p.s=VAL; p.auto=false; }
function adminUnvalidate(i){ const p=st.proposals[i], k=groupKey(p);
  histAdd({orig:'unval', t:p.type==='fixe'?'fixe':'geo', z:p.z, m:p.eff, old:p.geo, nw:null, src:'valeur communautaire retirée'});
  p.s='En attente'; st.proposals.forEach(q=>{ if(groupKey(q)===k && q.auto){ q.s='En attente'; q.auto=false; } }); }
function adminProposals(){
  const P=st.proposals.map((p,i)=>({...p,i})), af=st.af||{};
  const partLab=t=>t==='fixe'?'Part fixe':'Part géographique', zLab=z=>z==='TOUTES'?'Toutes les zones':zoneLabel(z);
  const uniq=a=>[...new Set(a)];
  const sel=(id,label,opts,v)=>`<div class="field"><label for="${id}">${label}</label><select id="${id}"><option value="">Tous</option>${opts.map(([val,lab])=>`<option value="${esc(val)}" ${v===val?'selected':''}>${esc(lab)}</option>`).join('')}</select></div>`;
  const filters=`<div class="toolbar" style="margin:0">
    ${sel('afType','Partie',[['geo','Part géographique'],['fixe','Part fixe']],af.type)}
    ${sel('afZone','Zone',uniq(P.map(p=>p.z)).map(z=>[z,zLab(z)]),af.z)}
    ${sel('afEff','Valable à partir du',uniq(P.map(p=>p.eff)).sort().reverse().map(m=>[m,d1(m)]),af.eff)}
    ${sel('afSt','Statut',[['En attente','En attente'],[VAL,'Validée'],['Rejetée','Rejetée']],af.s)}</div>`;
  const shown=P.filter(p=>(!af.type||p.type===af.type)&&(!af.z||p.z===af.z)&&(!af.eff||p.eff===af.eff)&&(!af.s||p.s===af.s));
  const groups={}; shown.forEach(p=>{ (groups[groupKey(p)]??=[]).push(p); });
  const keys=Object.keys(groups).sort((a,b)=>b.split('|')[2].localeCompare(a.split('|')[2])||a.localeCompare(b));
  const pill=p=>p.s===VAL?'<span class="pill ok">Validée</span>':p.s==='Rejetée'?`<span class="pill">${p.auto?'Rejetée (auto)':'Rejetée'}</span>`:'<span class="pill mid">En attente</span>';
  const act=p=>(p.s===VAL?`<button class="btn ghost" type="button" data-unval="${p.i}">Dévalider</button>`
    :p.s==='En attente'?`<button class="btn ok" type="button" data-val="${p.i}">Valider</button><button class="btn no" type="button" data-rej="${p.i}">Rejeter</button>`
    :`<button class="btn ghost" type="button" data-reopen="${p.i}">Remettre en attente</button>`)
    +`<button class="btn ghost" type="button" data-delprop="${p.i}" title="Supprimer définitivement cette proposition et ses votes">Supprimer</button>`;
  const body=keys.map(k=>{ const g=groups[k].sort((a,b)=>(b.up-b.down)-(a.up-a.down)), [t,z,eff]=k.split('|'), hasVal=st.proposals.some(q=>groupKey(q)===k&&q.s===VAL);
    return `<tr class="ghead"><th colspan="5"><strong>${partLab(t)}</strong> · ${esc(zLab(z))} · valable à partir du <strong>${d1(eff)}</strong>
        <span class="small muted" style="font-weight:400"> — ${g.length} proposition(s)${hasVal?' · une valeur validée':''} · valeur de référence : ${fmt(g[0].refGeo)} € (${d1(g[0].ref)})</span></th></tr>`
      +g.map(p=>`<tr class="${p.s===VAL?'cur':''}"><td class="num">${propLine(p,true)}</td><td class="r num">▲ ${p.up} · ▼ ${p.down}<br><span class="small muted">score ${p.up-p.down}</span></td><td>${pill(p)}</td><td><span style="display:flex;gap:6px;flex-wrap:wrap">${act(p)}</span></td></tr>`).join(''); }).join('');
  return `<div class="panel"><h2>Propositions de la communauté</h2>
    ${filters}
    <ul class="small muted" style="margin:0;padding-left:18px"><li>Une seule valeur peut être validée par partie, zone et date : valider rejette automatiquement les autres (« Rejetée (auto) »).</li><li>« Dévalider » remet la valeur en attente, ainsi que celles rejetées automatiquement.</li><li>« Supprimer » efface définitivement la proposition et ses votes (une valeur validée est d’abord dévalidée).</li></ul>
    <div class="tscroll"><table class="list atab"><thead><tr><th>Valeur proposée</th><th class="r">Votes</th><th>Statut</th><th>Action</th></tr></thead><tbody>${body||'<tr><td colspan="4" class="muted">Aucune proposition pour ces filtres.</td></tr>'}</tbody></table></div></div>`;
}
/* Admin : historique des modifications de valeurs (import JO, validation communautaire, saisie admin, rétablissement).
   Chaque entrée garde l'ancienne et la nouvelle valeur ; une saisie admin peut être rétablie (nouvelle entrée, rien n'est effacé). */
const hKey=(t,z,m)=>t==='fixe'?`fixe|TOUTES|${m}`:t==='fx'||t==='cpi'?`${t}|${z}|${m}`:`geo|${z}|${quarterStart(m)}`;
const nowStr=()=>{ const d=new Date(), p=n=>String(n).padStart(2,'0'); return `${p(d.getDate())}/${p(d.getMonth()+1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
/* Contrôle du type et du format de chaque valeur, avant tout enregistrement */
const CHK_RULE={fx:{dec:6,min:0,max:1e8,per:'jour (AAAA-MM-JJ)'},cpi:{dec:1,min:50,max:500,per:'mois (AAAA-MM)'},geo:{dec:2,min:-50,max:50,per:'date d’effet (AAAA-MM-01)'},geoEur:{dec:2,min:0,max:20000,per:'mois (AAAA-MM)'},fixe:{dec:2,min:500,max:1500,per:'mois (AAAA-MM)'}};
function checkVal(type,raw,perGot,perOk){
  const R=CHK_RULE[type], s=String(raw), isNum=/^-?\d+(\.\d+)?$/.test(s), dec=(s.split('.')[1]||'').length, n=Number(s);
  return [
    {c:'Type',exp:'nombre',got:isNum?'nombre':'texte « '+s+' »',ok:isNum},
    {c:'Format',exp:'point décimal, '+(type==='cpi'?'1 décimale':'≤ '+R.dec+' décimales'),got:isNum?dec+' décimale(s)':'—',ok:isNum&&(type==='cpi'?dec===1:dec<=R.dec)},
    {c:'Plage',exp:type==='fx'?'supérieur à 0':'entre '+fmt(R.min,0)+' et '+fmt(R.max,0),got:isNum?s:'—',ok:isNum&&n>R.min&&n<R.max},
    {c:'Date',exp:R.per,got:perGot,ok:perOk}];
}
const hSortKey=a=>{ const m=/^(\d\d)\/(\d\d)\/(\d{4})(?: (\d\d:\d\d))?/.exec(a)||[]; return (m[3]||'')+(m[2]||'')+(m[1]||'')+(m[4]||'00:00'); };
function initHist(){ if(!st.hist) st.hist=[]; st.ovr=st.ovr||{}; }   // l'historique vient du serveur (/api/admin/historique)
function histAdd(e){ initHist(); st.hist.unshift({at:atFr(new Date().toISOString()), who:'admin', ...e}); }
// Filtres de l'historique : la maquette filtre sur place (le vrai site redemande au serveur)
function histFilter(){ getJson(histUrl()).then(hr=>{ st.hist=hr.rows; st.histMeta=hr; st.hDet={}; render(); }).catch(e=>{ if(e&&e.blocked) return blockNow(e.blocked.until); toast('Historique indisponible : pas de réponse du serveur.'); }); }
// Suppression de lignes de l'historique (la valeur elle-même ne change pas)
function histDelete(list){ const ids=list.map(x=>x.id).filter(Boolean); if(!ids.length) return; postJson('/api/admin/historique',{ids},'DELETE').then(async r=>{ if(r.blocked) return blockNow(r.until); if(!r.ok){ toast(r.error||'Suppression impossible.'); return; } st.hDet={}; await loadAdmin(); toast(`${r.n} ligne(s) supprimée(s) de l’historique.`); render(); }).catch(()=>toast('Suppression impossible : pas de réponse du serveur.')); }
function adminHistory(){
  initHist();
  const hf=st.hf||{}, N=['30','100','300'].includes(hf.n)?hf.n:'30', HM=st.histMeta;   // HM : filtres appliqués par le serveur (vrai site)
  const ORIG={jo:'Import Journal officiel',bce:'Collecte BCE',frankfurter:'Collecte Frankfurter',statcan:'Statistique Canada',val:'Validation (communauté)',unval:'Dévalidation',man:'Saisie admin',rest:'Rétablissement',retrait:'Retrait de la saisie'};
  const TL={geo:'Part géographique',fixe:'Part fixe',fx:'Taux de change',cpi:'Indice du coût de la vie', ...Object.fromEntries(EP_CATS.map(([c,l])=>['ep-'+c,'Épargne · '+l]))};
  const zLab=(t,z)=>z==='TOUTES'?'Toutes les zones':t==='fx'?z:zoneLabel(z), uniq=a=>[...new Set(a)];
  const sel=(id,label,opts,v,all='Tous')=>`<div class="field"><label for="${id}">${label}</label><select id="${id}">${all?`<option value="">${all}</option>`:''}${opts.map(([val,lab])=>`<option value="${esc(val)}" ${v===val?'selected':''}>${esc(lab)}</option>`).join('')}</select></div>`;
  const chkOf=h=>h.chk||(h.nw==null?null:checkVal(h.t==='fixe'?'fixe':'geoEur',String(h.nw),h.m,true));
  const isKo=h=>{ const c=chkOf(h); return !!(c&&c.some(x=>!x.ok)); };
  const all=st.hist.map((h,i)=>({...h,i}));
  const hDay=h=>{ const m=/(\d\d)\/(\d\d)\/(\d{4})/.exec(h.at); return m?m[3]+'-'+m[2]+'-'+m[1]:''; };   // jour de Montréal de la ligne
  const shown=all.filter(h=>(!hf.t||h.t===hf.t)&&(!hf.z||h.z===hf.z)&&(!hf.o||h.orig===hf.o)&&(!hf.c||(hf.c==='ko')===isKo(h))&&(!hf.du||hDay(h)>=hf.du)&&(!hf.au||hDay(h)<=hf.au));
  const lim=+N, nKo=HM?HM.nKo:all.filter(isKo).length, total=HM?HM.total:shown.length; st.hShown=shown.slice(0,lim).map(h=>st.hist[h.i]);
  const zKeys=HM?HM.zones:uniq(all.map(h=>h.t+'|'+h.z)).map(k=>k.split('|'));
  const val=(h,v)=>v==null?'<span class="muted">aucune</span>':fmt(v,h.dec||2)+(h.t==='geo'||h.t==='fixe'?' €':'');
  const what=h=>h.t==='geo'||h.t==='fixe'?`valable à partir du ${d1(h.t==='fixe'?h.m:quarterStart(h.m))}`:h.t==='fx'?`${h.m===CURRENT_MONTH?'moyenne provisoire':'moyenne'} de ${mlabel(h.m)}`:`indice de ${mlabel(h.m)}`;
  const hd=st.hDet||(st.hDet={});
  const rows=shown.slice(0,lim).map(h=>{ const base=h.old!=null?h.old:h.prev, d=base!=null&&h.nw!=null?h.nw-base:null, c=chkOf(h), ko=isKo(h);
    const tip=c?c.map(x=>`${x.ok?'✓':'✗'} ${x.c} : ${x.got} (attendu : ${x.exp})`).join('\n'):'';
    return `<tr${ko?' class="apifail"':''}><td class="num">${esc(h.at)}<br><span class="small muted">${esc(h.who)}</span></td>
      <td><strong>${TL[h.t]}</strong> · ${esc(zLab(h.t,h.z))}<br><span class="small muted">${what(h)}</span></td>
      <td class="r num">${h.old==null&&h.prev!=null?'<span class="small muted">nouveau mois</span>':val(h,h.old)}</td><td class="r num"><strong>${ko?'<span class="down">'+esc(h.raw||'—')+'</span>':val(h,h.nw)}</strong></td>
      <td class="r num">${d==null?'—':(d>=0?'+':'')+fmt(d,h.dec||2)+(h.t==='geo'||h.t==='fixe'?' €':'')+'<br><span class="small muted">'+pct(h.nw/base-1)+(h.old==null&&h.prev!=null?' / mois préc.':'')+'</span>'}</td>
      <td>${c?`<button class="chkbtn ${ko?'down':'up'}" type="button" data-hchk="${h.i}" aria-expanded="${!!hd[h.i]}">${ko?'✗ refusée':'✓ conforme'} <span class="small">${hd[h.i]?'▾':'▸'}</span></button><br><span class="small ${ko?'down':'muted'}">${ko?esc(c.filter(x=>!x.ok).map(x=>x.c).join(', '))+' · non enregistrée':'enregistrée'}</span>`:'<span class="small muted">—</span>'}</td>
      <td><span class="pill ${h.orig==='jo'||h.orig==='bce'||h.orig==='frankfurter'||H.cpiSrc?.[h.orig]?'ok':h.orig==='man'||h.orig==='rest'||h.orig==='retrait'?'mid':''}">${ORIG[h.orig]||(H.cpiSrc?.[h.orig]?'Collecte '+esc(H.cpiSrc[h.orig].nom):esc(h.orig))}</span></td>
      <td class="small">${h.src||'—'}</td><td><button class="btn ghost small" type="button" data-hdel="${h.i}" title="Supprimer cette ligne de l’historique (la valeur elle-même ne change pas)">Supprimer</button></td></tr>${c&&hd[h.i]?`<tr class="apidet"><td colspan="9"><div class="apibox">
        <div class="small"><strong>Valeur contrôlée</strong> : <code>${esc(h.raw||h.chkOn||String(h.nw))}</code>${h.chkOn&&h.raw==null?'':''} · ${ko?'<strong class="down">refusée : rien n’a été enregistré, la valeur précédente reste en place</strong>':'<span class="up">conforme : enregistrée</span>'}</div>
        <table class="list chktab"><thead><tr><th>Contrôle</th><th>Attendu</th><th>Reçu</th><th>Résultat</th></tr></thead><tbody>${c.map(x=>`<tr${x.ok?'':' class="apifail"'}><td><strong>${esc(x.c)}</strong></td><td>${esc(x.exp)}</td><td><code>${esc(x.got)}</code></td><td class="${x.ok?'up':'down'}">${x.ok?'✓ OK':'✗ Échec'}</td></tr>`).join('')}</tbody></table></div></td></tr>`:''}`; }).join('');
  return `<div class="panel"><div class="phead" style="justify-content:space-between"><h2 style="margin:0">Historique des modifications</h2>${nKo?`<span class="pill bad">${nKo} valeur${nKo>1?'s':''} refusée${nKo>1?'s':''}</span>`:''}</div>
    <div class="hgrid">
      ${sel('hfType','Donnée',Object.entries(TL),hf.t)}
      ${sel('hfZone','Zone ou devise',uniq(zKeys.filter(([t])=>!hf.t||t===hf.t).map(([t,z])=>z)).map(z=>[z,zLab(zKeys.find(k=>k[1]===z)[0],z)]).sort((a,b)=>a[1].localeCompare(b[1],'fr')),hf.z,'Toutes')}
      ${sel('hfOrig','Origine',Object.entries(ORIG),hf.o)}
      ${sel('hfChk','Contrôle type / format',[['ok','✓ Conforme (enregistrée)'],['ko','✗ Refusée (non enregistrée)']],hf.c)}
      <div class="field"><label for="hfDu">Du</label><input type="date" id="hfDu" value="${esc(hf.du||'')}" ${hf.au?`max="${esc(hf.au)}"`:''}></div>
      <div class="field"><label for="hfAu">Au</label><input type="date" id="hfAu" value="${esc(hf.au||'')}" ${hf.du?`min="${esc(hf.du)}"`:''}></div>
      ${sel('hfN','Afficher',[['30','30 dernières'],['100','100 dernières'],['300','300 dernières']],N,'')}</div>
    <ul class="small muted" style="margin:0;padding-left:18px"><li>Chaque nouvelle valeur (indemnité, taux de change, indice des prix) est contrôlée avant d’être enregistrée : type, format, plage, date. Cliquer sur « ✓ conforme » ou « ✗ refusée » pour voir le détail des 4 contrôles.</li><li><strong class="down">En rouge</strong> : valeur refusée, non enregistrée (la valeur précédente reste en place).</li><li>Pour corriger une valeur : « Saisir ou corriger une valeur » ci-dessus (une nouvelle ligne s’ajoute ici). Heures de Montréal ; « Du » et « Au » : jours de Montréal, inclus (un seul des deux suffit).</li><li><strong>Conservation : 160 jours.</strong> Les lignes plus anciennes sont effacées chaque jour, après la récupération des données ; les valeurs elles-mêmes restent sur le site.</li></ul>
    <div class="tscroll"><table class="list atab"><thead><tr><th>Date · auteur</th><th>Valeur modifiée</th><th class="r">Avant</th><th class="r">Après</th><th class="r">Écart</th><th>Contrôle</th><th>Origine</th><th>Source</th><th>Action</th></tr></thead>
    <tbody>${rows||'<tr><td colspan="9" class="muted">Aucune modification pour ces filtres.</td></tr>'}</tbody></table></div>
    <div class="toolbar" style="margin:0;align-items:center;justify-content:space-between"><p class="small muted" style="margin:0">${Math.min(lim,shown.length)} ligne(s) affichée(s) sur ${total}${total>lim?' (affinez avec les filtres pour voir les plus anciennes)':''}. « Supprimer » retire seulement la ligne de l’historique : la valeur enregistrée sur le site ne change pas.</p>
      ${Math.min(lim,shown.length)>1?`<button class="btn ghost" type="button" id="hdelAll" data-n="${Math.min(lim,shown.length)}">Supprimer les ${Math.min(lim,shown.length)} lignes affichées</button>`:''}</div></div>`;
}
/* Admin : saisir ou corriger une valeur (part géographique d'une zone, ou part fixe), avec la valeur existante et sa source */
const MT={geo:'Part géographique',fixe:'Part fixe',fx:'Taux de change',cpi:'Indice du coût de la vie'};
// Séries d'indices (ville, région ou pays) : libellé avec le pays pour les séries de ville ou de région
const cpiKeys=()=>Object.keys(H.cpiSer||{}).sort((a,b)=>cpiLab(a).localeCompare(cpiLab(b),'fr'));
const cpiLab=k=>{ const c=H.cpiSer[k]; if(!c) return k; return k.includes(' · ')?titleCase(k.split(' · ')[0])+' · '+c.l:c.l; };
const cpiRaw=(k,m)=>{ const c=H.cpiSer[k]; if(!c) return null; const i=H.months.indexOf(m)-H.months.indexOf(c.f); return i<0||i>=c.v.length?null:c.v[i]; };
const mKey=mf=>mf.t==='fixe'?'TOUTES':mf.t==='fx'?mf.dev:mf.t==='cpi'?mf.cz:mf.z;
// Saisie admin en place et valeur de la source qui reprendrait sa place si on la retire
function mInfo(t,k,m){ const key=[t,k,m,st.mode].join('|'); st.mInfo=st.mInfo||{}; if(st.mInfo[key]) return st.mInfo[key]; st.mInfo[key]={ready:false}; getJson(`/api/admin/saisie?t=${encodeURIComponent(t)}&z=${encodeURIComponent(k)}&m=${m}&mode=${st.mode}`).then(r=>{ st.mInfo[key]={ready:true,admin:r.admin,source:r.source}; render(); }).catch(()=>{}); return st.mInfo[key]; }
function ovrList(){ if(st.ovrList) return st.ovrList; if(!st.ovrLoad){ st.ovrLoad=true; getJson('/api/admin/saisie?liste=1').then(r=>{ st.ovrList=r.liste||[]; st.ovrLoad=false; render(); }).catch(()=>{ st.ovrLoad=false; }); } return []; }
const mUnit=(t,v)=>t==='fx'||t==='cpi'?String(+v).replace('.',','):fmt(v)+' €';
function adminCurrent(t,z,m){
  const ov=st.ovr&&st.ovr[hKey(t,z,m)];
  if(ov) return ov.v==null?null:{v:ov.v, tag:'<span class="pill mid">Saisie admin</span>', src:esc(ov.src), q:t==='geo'?quarterStart(m):m};
  if(t==='fx'){ const i=H.months.indexOf(m), v=H.fx[z]?H.fx[z][i]:null; return v==null?null:{v, tag:`<span class="pill ok">${m===CURRENT_MONTH?'moyenne provisoire':'moyenne du mois'}</span>`, src:'Banque centrale européenne (cours de référence)', q:m}; }
  if(t==='cpi'){ const v=cpiRaw(z,m), c=H.cpiSer[z], so=c&&H.cpiSrc[c.s]; return v==null?null:{v, tag:`<span class="pill ok">${esc(so?.nom||'')}</span>`, src:esc(so?.long||''), q:m}; }
  if(t==='fixe'){ const v=fixeAt(m); return v==null?null:{v, tag:fixePill, src:fixeLinks(m,true)}; }
  const s=seriesFor(z), r=s&&s.find(x=>x.m===m); if(!r||r.geo==null) return null;
  const [fl,fc]=fiab(r.statut);
  return {v:r.geo, tag:`<span class="pill ${fc}">${fl}</span>`, src:r.community?`communauté (<a href="/proposer">voir les votes</a>)`:(r.srcId?`<a href="${LF(r.srcId)}" target="_blank" rel="noopener">arrêté du Journal officiel</a>`:'—'), q:quarterStart(m)};
}
function adminManual(){
  const mf=st.mf||(st.mf={t:'geo',z:st.zone,m:CURRENT_PERIOD});
  const devs=Object.keys(H.fx).filter(d=>d!=='EUR').sort(), czs=cpiKeys();
  if(!mf.dev||!devs.includes(mf.dev)) mf.dev=devs.includes('CAD')?'CAD':devs[0];
  if(!mf.cz||!czs.includes(mf.cz)) mf.cz=cpiInfo(st.zone)?.k||czs[0];
  const t=mf.t, k=mKey(mf), cur=adminCurrent(t,k,mf.m);
  const zones=[...D.zones].sort((a,b)=>zoneLabel(a.z).localeCompare(zoneLabel(b.z),'fr'));
  const what=t==='fixe'?'part fixe':t==='fx'?'taux de change · 1 € = … '+esc(k):t==='cpi'?'indice du coût de la vie · '+esc(cpiLab(k)):'part géographique · '+esc(zoneLabel(k));
  const keyField=t==='fixe'?'<div class="field"><label>Zone</label><span class="muted" style="padding:8px 0">Toutes les zones (part fixe identique partout)</span></div>'
    :t==='fx'?`<div class="field"><label for="mdev">Devise</label><select id="mdev">${devs.map(d=>`<option value="${esc(d)}" ${d===k?'selected':''}>${esc(d)}</option>`).join('')}</select></div>`
    :t==='cpi'?`<div class="field"><label for="mcz">Série d’indice (ville, région ou pays)</label><select id="mcz">${czs.map(z=>`<option value="${esc(z)}" ${z===k?'selected':''}>${esc(cpiLab(z))}</option>`).join('')}</select></div>`
    :`<div class="field"><label for="mzone">Zone</label><select id="mzone">${zones.map(x=>`<option value="${esc(x.z)}" ${x.z===k?'selected':''}>${esc(zoneLabel(x.z))}</option>`).join('')}</select></div>`;
  const lab=t==='fx'?`Nouveau taux (1 € = … ${esc(k)}, jusqu’à 6 décimales)`:t==='cpi'?'Nouvel indice (jusqu’à 6 décimales, ex. 171,6)':'Nouveau montant (€) ou variation (%)';
  const ph=t==='fx'?(cur?fmt(cur.v,4):'1,5439'):t==='cpi'?(cur?String(cur.v).replace('.',','):'171,6'):`${cur?fmt(cur.v):'1889,73'} ou +0,71 %`;
  const srcPh=t==='fx'?'ex. lien de la BCE':t==='cpi'?'ex. lien de l’institut statistique':'ex. lien Légifrance de l’arrêté';
  return `<form class="panel card" id="manual" novalidate><h2>Saisir ou corriger une valeur</h2>
    <div class="field"><label>Donnée</label><div class="seg" role="group">${Object.entries(MT).map(([v,l])=>`<button type="button" data-mt="${v}" aria-pressed="${t===v}">${l}</button>`).join('')}</div></div>
    <div class="row">${keyField}
      <div class="field"><label for="mmonth">Mois</label><input type="month" id="mmonth" value="${mf.m}" min="2014-01" max="${CURRENT_MONTH}"></div></div>
    <div class="note small" style="display:grid;gap:4px">${cur
      ? `<span><strong>Valeur actuelle</strong> (${what}, ${mlabel(mf.m)}) : <strong class="num">${mUnit(t,cur.v)}</strong> ${cur.tag}</span><span>Source : ${cur.src}</span>${t==='geo'&&cur.q!==mf.m?`<span class="muted">La part géographique change par trimestre : cette valeur s'applique depuis le ${d1(cur.q)}.</span>`:''}<span class="muted">Une nouvelle saisie la remplacera (l'ancienne valeur reste dans l'historique des modifications).</span>`
      : `<span><strong>Aucune valeur</strong> (${what}) en ${mlabel(mf.m)} : la saisie créera la valeur.</span>`}${t==='fx'||t==='cpi'?'<span class="muted">Une valeur saisie ici reste en place : la récupération automatique ne l’écrase pas.</span>':''}</div>
    ${(()=>{ const inf=mInfo(t,k,mf.m); if(!inf.ready||inf.admin==null) return '';
      return `<div class="note small" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>Valeur saisie par l’admin : <strong class="num">${mUnit(t,inf.admin)}</strong>. Si vous la retirez, ${inf.source!=null?`la valeur de la source (<strong class="num">${mUnit(t,inf.source)}</strong>) reprendra sa place.`:'<strong class="down">aucune valeur de source : ce mois restera sans valeur.</strong>'}</span><button class="btn ghost" type="button" id="mretire">Retirer ma saisie</button></div>`; })()}
    <div class="row"><div class="field"><label for="mval">${lab}</label><input type="text" inputmode="decimal" id="mval" placeholder="${ph}"></div>
      <div class="field"><label for="msrc">Source (lien ou référence)</label><input type="text" id="msrc" placeholder="${srcPh}"></div></div>
    <div><button class="btn" type="submit">Enregistrer</button></div></form>`;
}
/* ---------- Admin : journal des requêtes (données RÉELLES d'un passage de collecte, fichier journal.json) ---------- */
const API_TYPES={geo:'Part géographique',fixe:'Part fixe',fx:'Taux de change',cpi:'Coût de la vie'};
const API_ST={ok:['Valeur enregistrée','ok'],none:['Rien de nouveau',''],retry:['Réussi après réessai','mid'],check:['À vérifier','mid'],fail:['Échec','bad']};
const AF_KEY='apiLogFilters';
function apiFilters(){ if(!st.apf){ st.apf={}; try{ st.apf=JSON.parse(localStorage.getItem(AF_KEY)||'{}')||{}; }catch(e){} } return st.apf; }
function apiSave(){ try{ localStorage.setItem(AF_KEY, JSON.stringify(st.apf)); }catch(e){} }
const dfr=d=>d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'—';
// Les heures enregistrées sont en UTC ; l'espace admin les affiche à l'heure de Montréal (hiver UTC−5, été UTC−4)
const MTLF=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const mtl=a=>MTLF.format(new Date(a.replace(' ','T').slice(0,19)+(a.length<=16?':00':'')+'Z'));   // « AAAA-MM-JJ HH:MM »
// Heure de dépôt d'un fichier du Journal officiel : écrite dans son nom à l'heure de Paris (JORF_AAAAMMJJ-HHMMSS), affichée à l'heure de Montréal
const PARF=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const depot=u=>{ const m=/JORF_(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)\d\d/.exec(u||''); if(!m) return '';
  const loc=`${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}`;
  for(const h of [1,2]){ const t=new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4]-h,+m[5])); if(PARF.format(t)===loc) return ` · déposé le ${atFr(t.toISOString())}`; }
  return ''; };
const atFr=a=>{ const m=mtl(a); return dfr(m.slice(0,10))+' '+m.slice(11,16); };
const allZ=()=>[...Object.keys(D.canada),...Object.keys(H.zones||{})].filter((z,i,a)=>a.indexOf(z)===i);
function curUsers(){ if(st.curU) return st.curU; const u={}; allZ().forEach(z=>{ const s=seriesFor(z), d=s&&s.length?s[s.length-1].dev:null; if(d&&d!=='EUR') (u[d]=u[d]||[]).push(zoneLabel(z)); }); return st.curU=u; }
// Période du journal : la maquette n'a qu'un passage (le vrai site redemande au serveur les jours choisis)
function journalReload(){ getJson(journalUrl()).then(j=>{ JL=j; st.apiRowsC=null; render(); }).catch(e=>{ if(e&&e.blocked) return blockNow(e.blocked.until); toast('Journal indisponible : pas de réponse du serveur.'); }); }
// Échecs « vus » : retirés de l'encadré rouge, la ligne reste dans le journal (la maquette garde l'état en mémoire, le vrai site l'enregistre)
function journalSeen(ids){ if(!ids.length) return; postJson('/api/admin/journal',{ids},'PATCH').then(r=>{ if(r.blocked) return blockNow(r.until); if(!r.ok){ toast(r.error||'Impossible de marquer comme vu.'); return; } journalReload(); }).catch(()=>toast('Impossible de marquer comme vu : pas de réponse du serveur.')); }
/* Une ligne = une valeur récupérée, ou une requête sans valeur (rien de nouveau, échec) */
function apiRows(){
  if(st.apiRowsC) return st.apiRowsC; const R=[], U=curUsers();
  for(const e of (JL?JL.entries:[])){
    const day=mtl(e.at).slice(0,10);   // jour de la requête : le journal liste des requêtes (la date des données est dans la ligne)
    const manuel=e.logs.some(l=>/à la main depuis l’espace admin/.test(l[2]||''));
    const vn=e.type==='cpi'?e.values.length:1;
    const vals=e.values.map((v,i)=>({v,i}));
    if(e.type==='cpi') vals.sort((a,b)=>String(b.v.per||'').localeCompare(String(a.v.per||'')));   // mois le plus récent en haut
    if(vals.length) vals.forEach(({v,i},k)=>{ const isCur=e.type==='fx', u=isCur?(U[v.key]||[]):[];
      R.push({e,v,i,vi:k,vn,day,manuel,status:v.checks.some(c=>!c.ok)?'check':e.status,
        zone:isCur?v.key:(zoneLabel(v.key)||v.key), zsub:isCur?(u.length?u.slice(0,3).join(', ')+(u.length>3?` + ${u.length-3}`:''):'aucune zone suivie'):'',
        find:(isCur?v.key+' '+u.join(' '):zoneLabel(v.key)).toLowerCase()}); });
    else R.push({e,v:null,day,manuel,status:e.status,zone:'Toutes les zones',zsub:'',find:'toutes les zones'});
  }
  // Une source peut demander plusieurs requêtes pour un même passage : on les numérote (« 2/5 »), on les regroupe par passage (« P2 » = 2e passage du jour pour cette source) et on colore chaque passage
  const bySrc={}; for(const e of (JL?JL.entries:[])) { const k=e.type+'|'+e.src; (bySrc[k]=bySrc[k]||[]).push(e); }
  const hue=k=>{ let h=0; for(const c of k) h=(h*31+c.charCodeAt(0))%360; return h; };
  for(const l of Object.values(bySrc)){ l.sort((a,b)=>a.at.localeCompare(b.at)||a.id-b.id); let run=[], runs=[];
    const flush=()=>{ if(run.length){ run.forEach((e,k)=>{ e.step=k+1; e.steps=run.length; e.run=run[0].at; e.hue=hue(run[0].at+run[0].src); }); runs.push(run); } run=[]; };
    l.forEach(e=>{ const last=run[run.length-1];   // nouveau passage : plus de 30 min d'écart, ou retour à la première requête du passage
      if(last&&(new Date(e.at+'Z')-new Date(last.at+'Z')>30*60e3||e.title===run[0].title)) flush(); run.push(e); }); flush();
    const perDay={}; runs.forEach(r=>{ const d=mtl(r[0].at).slice(0,10); (perDay[d]=perDay[d]||[]).push(r); });
    Object.values(perDay).forEach(rs=>rs.forEach((r,k)=>r.forEach(e=>{ e.pass=k+1; e.passes=rs.length; }))); }
  R.sort((a,b)=>b.e.run.localeCompare(a.e.run)||a.e.src.localeCompare(b.e.src)||b.e.step-a.e.step||a.vi-b.vi);
  return st.apiRowsC=R;
}
function importLog(){
  if(!JL||!JL.entries.length) return '<li>Aucun passage de collecte enregistré.</li>';
  const E=JL.entries.slice().sort((a,b)=>b.at.localeCompare(a.at));   // le plus récent d'abord
  const T=x=>new Date(x+'Z').getTime();
  // dernier passage d'une source : ses requêtes les plus récentes, à moins de 30 min les unes des autres
  const runOf=src=>{ const l=E.filter(e=>e.src.startsWith(src)); return l.length?l.filter(e=>T(l[0].at)-T(e.at)<=30*60e3):[]; };
  const L=[];
  const bce=E.find(e=>e.src==='BCE'&&e.values.length), frk=E.find(e=>e.src==='Frankfurter'&&e.values.length), ipc=E.find(e=>e.type==='cpi'&&e.values.length);
  if(bce) L.push(`${atFr(bce.at)} — BCE : ${bce.values.length} devises, dernier cours du ${dfr(bce.concerne)}`);
  if(frk) L.push(`${atFr(frk.at)} — Frankfurter : ${frk.values.length} devises (celles que la BCE ne publie pas), dernier cours du ${dfr(frk.concerne)}`);
  if(ipc){ const v=ipc.values.slice().sort((a,b)=>String(b.per||'').localeCompare(String(a.per||'')))[0]; L.push(`${atFr(ipc.at)} — Statistique Canada : ${esc(v.label)} = ${fmt(v.v,1)}`); }
  const jo=runOf('Journal officiel'), files=jo.filter(e=>e.title.startsWith('Fichier')).sort((a,b)=>(a.concerne||'').localeCompare(b.concerne||''));
  if(jo.length){ const bad=jo.find(e=>e.status==='fail');
    L.push(bad?`<span class="down">${atFr(bad.at)} — Journal officiel : échec, ${esc(bad.err||'')}</span>`:`${atFr(jo[0].at)} — Journal officiel : ${files.length} fichier${files.length>1?'s':''} lu${files.length>1?'s':''}${files.length?` (${dfr(files[0].concerne)}${files.length>1?` → ${dfr(files[files.length-1].concerne)}`:''})`:''}, ${jo.some(e=>e.values.length)?'arrêté trouvé et appliqué':'aucun nouvel arrêté'}`); }
  const lf=runOf('Légifrance'), lfBad=lf.find(e=>e.status==='fail'), pfc=lf.find(e=>e.title==='Calcul de la part fixe');
  if(lf.length) L.push(lfBad?`<span class="down">${atFr(lfBad.at)} — Légifrance : échec, ${esc(lfBad.err||'')}</span>`:`${atFr(lf[0].at)} — Légifrance : ${Math.max(0,lf.length-2)} textes de la part fixe lus${pfc&&pfc.values[0]?`, part fixe recalculée = ${fmt(pfc.values[0].v)} € (${pfc.status==='none'?'identique':'modifiée'})`:''}`);
  return L.map(x=>`<li>${x} <span class="small">(heure de Montréal)</span></li>`).join('');
}
/* Admin : prochaines requêtes de chaque source (règles de lib/collect/calendrier.ts ; le vrai site reçoit le calendrier avec le journal) */
function adminCal(){
  const cal=(JL&&JL.calendrier)||[]; if(!cal.length) return '';
  const rows=[...cal].sort((a,b)=>(a.pause?1:0)-(b.pause?1:0)), nP=cal.filter(c=>c.pause).length;
  const tr=c=>`<tr><td><strong>${esc(c.source)}</strong></td><td>${esc(c.donnee)}${c.attente&&c.attente.length?`<details class="small muted"><summary style="cursor:pointer">${c.attente.length} série${c.attente.length>1?'s':''} en attente d’un nouvel indice</summary>${c.attente.map(esc).join('<br>')}</details>`:''}</td><td class="small">${esc(c.rythme)}</td>
    <td class="num small" style="white-space:nowrap">${c.derniere?atFr(c.derniere):'—'}${c.derniereStatut==='fail'?' <span class="pill bad">Échec</span>':''}</td>
    <td class="num small">${c.pause?`<span class="pill mid">En pause</span> ${esc(c.pause)}<br>reprise le <strong style="white-space:nowrap">${atFr(c.prochaine)}</strong>`:`<strong style="white-space:nowrap">${atFr(c.prochaine)}</strong>`}</td></tr>`;
  const nx=cal.filter(c=>!c.pause&&c.prochaine).map(c=>c.prochaine).sort()[0];
  return `<details class="panel" id="calZone"${st.calOpen?' open':''}><summary style="cursor:pointer;display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><h2 style="margin:0;display:inline">Prochaines requêtes</h2><span class="small muted">${cal.length} sources${nP?` · ${nP} en pause`:''}${nx?` · prochain passage le ${atFr(nx)}`:''} (heure de Montréal)</span></summary>
    <p class="small muted" style="margin:8px 0 0">Chaque source n’est interrogée qu’au moment où une nouvelle valeur peut paraître. Une source <strong>en pause</strong> reprend seule à la date indiquée. Un import lancé à la main (bouton « Imports ») interroge toujours la source.</p>
    <div class="tscroll"><table class="list atab"><thead><tr><th>Source</th><th>Donnée</th><th>Rythme</th><th>Dernière requête</th><th>Prochaine requête</th></tr></thead><tbody>${rows.map(tr).join('')}</tbody></table></div></details>`;
}
function adminApiLog(){
  if(!JL) return `<div class="panel"><h2>Journal des requêtes</h2><p class="muted" style="margin:0">Journal non chargé.</p></div>`;
  const f=apiFilters(), g=f.g||'type', q=(f.q||'').trim().toLowerCase(), dd=st.apiDet||(st.apiDet={}), more=st.apiMore||(st.apiMore={});
  const all=apiRows(), bad=r=>r.status==='fail'||r.status==='check';
  const rows=all.filter(r=>(!f.type||r.e.type===f.type)&&(!q||r.find.includes(q))&&(!f.fail||bad(r)));
  const fails=[...new Map(all.filter(bad).map(r=>[r.e.id,r])).values()], news=fails.filter(r=>!r.e.seen).sort((a,b)=>String(b.e.at).localeCompare(String(a.e.at))); st.apNew=news.map(r=>r.e.id);
  const pill=s=>`<span class="pill ${API_ST[s][1]}">${API_ST[s][0]}</span>`;
  const val=r=>r.v?`<strong class="num">${fmt(r.v.v,r.v.dec)}</strong> <span class="small muted">${esc(r.v.label)}</span>`:`<span class="small">${esc(r.e.title)}${r.e.concerne&&r.e.type==='geo'?' du '+dfr(r.e.concerne):''}${depot(r.e.url)}</span>`;
  const det=r=>{ const e=r.e, cks=r.v?[r.v]:[]; return `<tr class="apidet"><td colspan="4"><div class="apibox">
      ${e.err?`<div class="apierr"><strong>Cause</strong> : ${esc(e.err)}</div>`:''}${e.todo?`<div class="apitodo"><strong>Que faire</strong> : ${esc(e.todo)}</div>`:''}
      <div class="small muted">${esc(e.method)} <code>${esc(e.url)}</code><br>${e.http?'HTTP '+e.http:(e.method==='calcul'?'traitement local':'aucune réponse')}${e.ms!=null?' · '+fmt(e.ms/1000,1)+' s':''}${e.size?' · '+(e.size>1e5?fmt(e.size/1e6,1)+' Mo':e.size+' octets'):''} · requête du ${atFr(e.at)} (heure de Montréal)</div>
      ${cks.length?`<table class="list chktab"><thead><tr><th>Valeur reçue</th>${cks[0].checks.map(c=>`<th>${c.c}<br><span class="small muted" style="font-weight:400">${esc(c.exp)}</span></th>`).join('')}</tr></thead><tbody>${cks.map(v=>`<tr${v.checks.some(c=>!c.ok)?' class="apifail"':''}><td><code>${esc(v.raw)}</code></td>${v.checks.map(c=>`<td class="${c.ok?'up':'down'}">${c.ok?'✓':'✗'} <span class="small">${esc(c.got)}</span></td>`).join('')}</tr>`).join('')}</tbody></table>`:''}
      ${r.v&&r.v.avg!=null?`<div class="small">Moyenne provisoire de novembre : <strong class="num">${fmt(r.v.avg,4)}</strong> (${r.v.n} cours)</div>`:''}
      <pre class="apilogs">${e.logs.map(([t,l,m])=>`<span class="lv ${l}">${mtl(t.slice(0,19)).slice(11)+t.slice(16,19)}</span> ${esc(m)}`).join('\n')}</pre></div></td></tr>`; };
  const key=r=>g==='type'?API_TYPES[r.e.type]:g==='zone'?r.zone:dfr(r.day);
  const groups=new Map(); rows.forEach(r=>{ const k=key(r); if(!groups.has(k)) groups.set(k,[]); groups.get(k).push(r); });
  let keys=[...groups.keys()];
  if(g==='date') keys.sort((a,b)=>b.split('/').reverse().join().localeCompare(a.split('/').reverse().join()));
  else if(g==='zone') keys.sort((a,b)=>(a==='Toutes les zones'?-1:b==='Toutes les zones'?1:a.localeCompare(b,'fr')));
  else keys.sort((a,b)=>Object.values(API_TYPES).indexOf(a)-Object.values(API_TYPES).indexOf(b));
  const glim=more['g'+g]?keys.length:20;
  const ghtml=keys.slice(0,glim).map(k=>{ const rs=groups.get(k), nb=new Set(rs.filter(bad).map(r=>r.e.id)).size, gk=g+'|'+k, open=st.apiOpen&&st.apiOpen[gk]!=null?st.apiOpen[gk]:(nb>0||keys.length<=4||!!q), lim=more[gk]?rs.length:10;
    const sub=g==='zone'&&rs[0].zsub?` <span class="small muted">· ${esc(rs[0].zsub)}</span>`:'';
    return `<details class="apizone" data-ak="${esc(gk)}" ${open?'open':''}><summary><strong>${esc(k)}</strong>${sub} <span class="small muted">· ${rs.length} ligne${rs.length>1?'s':''}</span> ${nb?`<span class="pill bad">${nb} échec${nb>1?'s':''}</span>`:''}</summary>
      <div class="tscroll"><table class="list apitab"><tbody>${rs.slice(0,lim).map(r=>{ const id=r.e.id+'.'+(r.v?r.i:'x'); return `<tr class="apirow${bad(r)?' apifail':''}" data-apid="${id}"><td class="num small">${dd[id]?'▾':'▸'} ${g==='date'?mtl(r.e.at).slice(11,16):dfr(r.day)}</td><td class="small">${g==='type'?esc(r.zone):esc(API_TYPES[r.e.type])}${g!=='type'&&g!=='zone'?' · '+esc(r.zone):''}${r.e.steps>1||r.e.passes>1?` <span class="pill step" style="--g:${r.e.hue}" title="${r.e.passes>1?`Passage ${r.e.pass} sur ${r.e.passes} du jour pour cette source, `:''}requête ${r.e.step} sur ${r.e.steps} de ce passage">${r.e.passes>1?`P${r.e.pass} · `:''}${r.e.steps>1?`${r.e.step}/${r.e.steps}`:'1/1'}</span>`:''}${r.vn>1?` <span class="pill step" title="Valeur ${r.vi+1} sur ${r.vn} reçues par cette requête">valeur ${r.vi+1}/${r.vn}</span>`:''}</td><td>${r.e.status==='fail'?'<strong class="down">Non récupérée</strong>':val(r)}</td><td>${r.manuel?'<span class="pill" title="Lancé avec un bouton d’import de l’espace admin">Import manuel</span> ':''}${pill(r.status)}</td></tr>${dd[id]?det(r):''}`; }).join('')}</tbody></table></div>
      ${rs.length>10?`<button class="linkbtn small" type="button" data-apmore="${esc(gk)}">${more[gk]?'Réduire':'Afficher les '+(rs.length-10)+' autres'}</button>`:''}</details>`; }).join('');
  return `<div class="panel"><div class="phead" style="justify-content:space-between"><h2 style="margin:0">Journal des requêtes</h2><span class="small muted">Passage réel du ${atFr(JL.run.start)} (heure de Montréal) · ${esc(JL.run.from)}</span></div>
    ${news.length?`<div class="apialert"><div style="flex:1"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><strong>${news.length} problème${news.length>1?'s':''} à traiter</strong>${news.length>1?`<button class="btn ghost small" type="button" id="apSeenAll" title="Retirer tous les problèmes de cet encadré (les requêtes restent dans le journal)">Tout marquer comme vu</button>`:''}</div><ul style="margin:4px 0 0;padding-left:18px">${news.map(r=>`<li><span class="num" style="white-space:nowrap">${atFr(r.e.at)}</span> · ${esc(r.e.src)} · ${esc(r.e.title)} : ${esc(r.e.err||API_ST[r.status][0])} <button class="linkbtn small" type="button" data-apseen="${r.e.id}" title="Retirer ce problème de l’encadré (la requête reste dans le journal, avec son détail)">Vu ✓</button>${r.e.todo?`<br><span class="small"><strong>Que faire</strong> : ${esc(r.e.todo)}</span>`:''}</li>`).join('')}</ul>${fails.length>news.length?`<p class="small" style="margin:4px 0 0">${fails.length-news.length} autre${fails.length-news.length>1?'s':''} déjà vu${fails.length-news.length>1?'s':''}.</p>`:''}</div></div>`:`<p class="up small" style="margin:0">✓ ${fails.length?`Aucun nouveau problème. ${fails.length} échec${fails.length>1?'s':''} déjà vu${fails.length>1?'s':''} : toujours dans le journal (case « Échecs seulement »).`:'Aucun échec.'}</p>`}
    <div class="apifil">
      <div class="seg" role="group" aria-label="Grouper par"><span class="small muted" style="align-self:center;padding:0 6px">Grouper par</span>${[['type','Type'],['zone','Zone / devise'],['date','Date']].map(([k,l])=>`<button type="button" data-apg="${k}" aria-pressed="${g===k}">${l}</button>`).join('')}</div>
      <select id="apType" aria-label="Type"><option value="">Tous les types</option>${Object.entries(API_TYPES).map(([k,l])=>`<option value="${k}" ${f.type===k?'selected':''}>${l}</option>`).join('')}</select>
      <select id="apDays" aria-label="Période du journal" title="Le journal est gardé 160 jours ; une période courte s’ouvre plus vite">${[['7','7 derniers jours'],['30','30 derniers jours'],['160','160 jours (tout)']].map(([k,l])=>`<option value="${k}" ${(f.days||'7')===k?'selected':''}>${l}</option>`).join('')}</select>
      <input id="apQ" type="search" value="${esc(f.q||'')}" placeholder="Zone ou devise (ex. Montréal, CAD)…" aria-label="Rechercher une zone ou une devise">
      <label class="small apichk"><input type="checkbox" id="apFail" ${f.fail?'checked':''}> Échecs seulement</label></div>
    <p class="small muted" style="margin:0"><strong>${rows.length} ligne(s)</strong> : une ligne par requête envoyée à une source, ou par valeur reçue.<br>Cliquez sur une ligne pour voir le détail, les contrôles et le journal pas à pas.<br><strong>Conservation : 160 jours.</strong> Les requêtes plus anciennes sont effacées chaque jour, après la récupération des données.</p>
    <p class="small muted" style="margin:8px 0 0"><strong>Comment lire les repères</strong></p>
    <div class="small muted" style="display:grid;grid-template-columns:max-content 1fr;gap:5px 10px;align-items:center;margin:6px 0 0"><span><span class="pill step" style="white-space:nowrap">2/5</span></span><span>2e requête sur 5 d’un même passage. Exemple : la part fixe demande 5 requêtes (jeton, 3 textes, calcul).</span><span><span class="pill step" style="--g:30;white-space:nowrap">P2 · 2/5</span></span><span>2e passage du jour pour cette source, par exemple un import lancé à la main. Les requêtes d’un même passage ont la même couleur.</span><span><span class="pill step" style="white-space:nowrap">valeur 1/3</span></span><span>1re des 3 valeurs reçues en une seule requête (coût de la vie : 3 mois d’indice).</span><span class="pill" style="white-space:nowrap">Rien de nouveau</span><span>La source a répondu, mais aucune valeur n’a changé.</span></div>
    <details class="small muted" style="margin-top:6px"><summary style="cursor:pointer">Que fait chaque requête ? (par type de donnée)</summary>
        <div><strong>Quand ?</strong> Chaque source n’est interrogée qu’au moment où une nouvelle valeur peut paraître (bloc « Prochaines requêtes » ci-dessus) : taux de change chaque jour ; indices du coût de la vie chaque jour à partir du 10 du mois jusqu’à réception (le lundi pour une source sans nouveauté depuis 45 jours) ; Journal officiel chaque jour à partir du 5 du dernier mois du trimestre jusqu’à l’arrêté, sinon le lundi ; part fixe le lundi (le lendemain après un échec).</div>
      <div style="margin-top:6px;display:grid;gap:8px">
        <div><strong>Taux de change (BCE) · 1 requête</strong><br><em>Cours de référence quotidiens</em> : une seule requête à la Banque centrale européenne, qui renvoie le dernier cours de chaque devise face à l’euro (29 devises, donc autant de lignes « valeur enregistrée »).</div>
        <div><strong>Taux de change (Frankfurter) · 1 requête</strong><br><em>Cours quotidiens (banques centrales)</em> : une seule requête à l’API Frankfurter (api.frankfurter.dev) pour toutes les devises que la BCE ne publie pas (environ 110 : afghani, franc CFA, rial…). Elle redemande les cours du mois en cours et des 3 mois précédents : un cours corrigé par Frankfurter met à jour la moyenne du mois concerné (ligne dans l’historique). Une ligne « valeur enregistrée » par devise, avec la moyenne provisoire du mois. La BCE reste prioritaire : une devise qu’elle publie n’est jamais demandée à Frankfurter.</div>
        <div><strong>Coût de la vie (18 sources) · 1 à 4 requêtes par source</strong><br><em>Indices des prix à la consommation</em> : une entrée de journal par source (FMI pour les indices nationaux, Statistique Canada, BLS, IBGE, ABS, Japon, Inde, ISTAT, Zurich, Genève, Maroc, Cameroun, Abou Dhabi, Pologne, Destatis, Banque de Russie, Nigeria, BRI). Une source n’est interrogée que si l’indice du mois précédent lui manque encore, et pas avant le 10 du mois ; les nouveaux mois sont ajoutés, un mois déjà stocké n’est jamais remplacé. Chaque valeur est contrôlée (nombre positif, écart avec le mois précédent entre −50 % et +900 %) : une valeur refusée est notée dans l’historique.</div>
        <div><strong>Part géographique (Journal officiel) · de 1 à 11 requêtes</strong><br>1. <em>Liste des fichiers du Journal officiel</em> : toujours la première, elle recense les fichiers quotidiens publiés.<br>2. <em>Fichier du Journal officiel du jour J</em> : un fichier par jour, téléchargé et lu pour y chercher un arrêté qui modifie la part géographique. Un fichier déjà lu avec succès n’est jamais relu : un passage quotidien en lit 1 à 3, le passage du lundi ceux de la semaine (10 au plus), et un import lancé juste après n’en lit aucun (le passage ne compte alors que la liste).</div>
        <div><strong>Part fixe (Légifrance) · 5 requêtes</strong><br>1. <em>Jeton d’accès OAuth</em> : demande d’une clé temporaire à PISTE à partir des identifiants du site.<br>2. <em>Décret 2000-1159, art. 18 (formule)</em> : texte qui définit la formule (la moitié du traitement annuel divisé par 12).<br>3. <em>Grille des indices (barème A)</em> : table qui convertit l’indice brut en indice majoré.<br>4. <em>Barème des traitements (barème B)</em> : table qui convertit l’indice majoré en traitement annuel brut.<br>5. <em>Calcul de la part fixe</em> : rien n’est envoyé, le site refait le calcul en local à partir des 3 textes ; « Rien de nouveau » si le montant est identique, sinon modification.</div>
      </div>
    </details>

    ${ghtml||'<p class="muted" style="margin:0">Aucun résultat.</p>'}
    ${keys.length>20?`<button class="linkbtn small" type="button" data-apmore="g${g}">${more['g'+g]?'Réduire':'Afficher les '+(keys.length-20)+' autres groupes'}</button>`:''}</div>`;
}
/* ---------- Espace administrateur : hub des modules, puis un espace par module ---------- */
const adminLogin = ()=>`<section class="view"><h1>Espace administrateur</h1>
  <form class="panel card" id="login" novalidate><div class="field"><label for="aemail">Email</label><input type="email" id="aemail" autocomplete="username" value=""></div>
  <div class="field"><label for="apass">Mot de passe</label><input type="password" id="apass" autocomplete="current-password" value=""></div>
  <p class="small muted" style="margin:0">Blocage temporaire après plusieurs tentatives échouées.</p><div><button class="btn" type="submit">Se connecter</button></div></form></section>`;
// Modules administrables (même liste que l'accueil). Pour l'instant, un admin a accès à tous les modules.
const ADMIN_MODULES=[
  {id:'admin-pouvoir', t:'Pouvoir d’achat VI', d:'Valeurs de l’indemnité, propositions de la communauté, journal des requêtes, historique des modifications, données collectées.'},
  {id:'admin-epargne', t:'Épargne en VI', d:'Contrôle des estimations de dépenses : zones sans estimation, estimations à surveiller, fraîcheur des sources, fréquentation du module.'},
  {id:'admin-temoignages', t:'Témoignages de VI', d:'Réponses au questionnaire, témoignages libres à relire avant publication, quartiers proposés.'},
  ...['Fiscalité du VI','Logement en VI et remboursement par l\'entreprise','Remboursement des frais de bagages et transports en VI','Assurance santé en VI','Fin de VI','Carte du monde des VI'].map(t=>({t}))];
const adminHead=(title,back)=>`<div class="toolbar" style="justify-content:space-between;align-items:flex-end"><div>${back?'<a href="/#admin" class="small">← Tous les modules (administration)</a>':''}<h1 style="margin:${back?'4px':'0'} 0 0">${title}</h1></div><button class="btn ghost" type="button" id="logout">Se déconnecter</button></div>`;
V.admin = ()=>{
  if(!st.admin) return adminLogin();
  initProposals(); initHist();
  const nFail=JL?new Set(JL.entries.filter(e=>!e.seen&&(e.status==='fail'||(e.rej&&e.rej.length))).map(e=>e.id)).size:0;
  const nRef=st.histMeta?st.histMeta.nKo:(st.hist||[]).filter(x=>x.chk&&x.chk.some(c=>!c.ok)).length;
  const nProp=(st.proposals||[]).filter(p=>p.s==='En attente').length;
  const badge=(n,l,c)=>n?`<span class="pill ${c}">${n} ${l}</span>`:'';
  temStore.adminCharger(); const nTem=Array.isArray(st.temAdm)?st.temAdm.filter(x=>x.statut==='attente').length:0;
  return `<section class="view">${adminHead('Espace administrateur',false)}
  <p class="muted" style="margin:0">Choisissez le module à administrer. Accès actuel : <strong>tous les modules</strong> (administrateur principal).</p>
  <section aria-label="Module global" style="display:grid;gap:8px">
    <span class="eyebrow">Général · tout le site</span>
    <a class="mod on modglobal" href="#admin-stats"><span class="gbadge">🌐 Module global</span><h3>Statistiques</h3>
      <span class="muted small">Fréquentation de tout le site : visiteurs, pages et modules les plus utilisés, actions (téléchargements…). Concerne tous les modules.</span></a>
    <a class="mod on modglobal" href="#admin-messages"><span class="gbadge">🌐 Module global</span><h3>Messages</h3>
      <span class="muted small">Messages reçus par le formulaire de contact (page Mentions légales &amp; contact). Effacés automatiquement après 60 jours.</span></a>
    <a class="mod on modglobal" href="#admin-certificats"><span class="gbadge">🌐 Module global</span><h3>Certificats https</h3>
      <span class="muted small">Certificats de sécurité du site, de www, de l’aperçu et des statistiques : émetteur, date d’expiration, renouvellement automatique.</span></a>
    <a class="mod on modglobal" href="#admin-liens"><span class="gbadge">🌐 Module global</span><h3>Partage liens</h3>
      <span class="muted small">Liens prêts à partager (WhatsApp, LinkedIn, Facebook, forums, écoles…) avec un marqueur : chaque visite arrivée par ces liens est comptée dans Statistiques → Sources des visiteurs.</span></a>
  </section>
  <span class="eyebrow">Modules du site</span>
  <section class="cards" aria-label="Modules à administrer">
    ${ADMIN_MODULES.map(m=>m.id?`<a class="mod on" href="#${m.id}"><h3>${m.t}</h3><span class="muted small">${m.d}</span>
      <span style="display:flex;gap:6px;flex-wrap:wrap">${m.id==='admin-epargne'?epAdmBadge():m.id==='admin-temoignages'?(badge(nTem,'témoignage(s) à relire','mid')||'<span class="pill ok">✓ rien à traiter</span>'):`${badge(nFail,'requête(s) en échec','bad')}${badge(nRef,'valeur(s) refusée(s)','bad')}${badge(nProp,'proposition(s) en attente','mid')}${!nFail&&!nRef&&!nProp?'<span class="pill ok">✓ rien à traiter</span>':''}`}</span></a>`
      :`<div class="mod off" aria-disabled="true"><span class="badge">🚧 Bientôt disponible</span><h3>${m.t}</h3></div>`).join('')}
  </section>
  <ul class="small muted" style="margin:0;padding-left:18px"><li>Chaque module a son propre espace d’administration.</li><li>Plus tard : des comptes limités à certains modules (ex. un modérateur pour un seul module).</li></ul></section>`;
};

/* ---------- Administration · Certificats https (module global : tout le site) ---------- */
function loadCerts(force){
  if(st.certs!==undefined&&!force) return;
  st.certs=null;   // en cours
  fetch('/api/admin/certificats',{credentials:'same-origin'})
    .then(r=>r.ok?r.json():Promise.reject(r.status)).then(d=>{ st.certs=d; if(location.hash==='#admin-certificats') render(); })
    .catch(()=>{ st.certs={indisponible:true}; if(location.hash==='#admin-certificats') render(); });
}
const dateMtl=(x,heure)=>x?new Date(x).toLocaleString('fr-FR',{timeZone:'America/Montreal',dateStyle:'medium',...(heure?{timeStyle:'short'}:{})}):'—';
/* ===== Partage liens (module global) : liens des pages avec marqueur utm_source ===== */
// Adresse publique du site (le port la remplace par l'adresse réelle, sans « apercu. »)
const LIEN_BASE=location.origin.replace('//apercu.','//');   // adresse publique (jamais l'aperçu)
const LIEN_PAGES=[['accueil','Accueil'],['fiches','Fiche pays : liste des pays'],['pays','Grille des indemnités par pays'],['comparaison','Classement des pays'],['remuneration','Pouvoir d’achat en monnaie locale'],['historique','Historique depuis 2014'],['epargne','Simulateur d’épargne'],['epargne-pays','Épargne : comparaison des pays'],['temoignages','Témoignages de volontaires'],['temoignages-pays','Témoignages par pays'],['temoignages-repondre','Questionnaire Témoignages (appel à répondre)'],['methodo','Méthodologie et sources']];
const LIEN_CANAUX=[['whatsapp','WhatsApp'],['linkedin','LinkedIn'],['facebook','Facebook'],['instagram','Instagram'],['reddit','Reddit'],['forum','Forum d’expatriés'],['ecole','École / université'],['association','Association'],['blog','Blog'],['email','E-mail'],['sms','SMS'],['autre','Autre (à préciser)']];
const lienMarqueur=c=>String(c||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9._-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40);
const lienPage=v=>LIEN_BASE+((typeof ROUTES!=='undefined'&&ROUTES[v])||(v==='accueil'?'/':'/#'+v));
const lienFiche=(slug,m)=>LIEN_BASE+ficheUrl(slug)+(m?'?utm_source='+encodeURIComponent(m):'');
const lienAvec=(v,m)=>{ const u=lienPage(v); return m?u+(u.includes('?')?'&':'?')+'utm_source='+encodeURIComponent(m):u; };
V['admin-liens'] = ()=>{
  if(!st.admin) return adminLogin();
  const canal=st.plCanal||'whatsapp', autre=st.plAutre||'';
  const m=canal==='autre'?lienMarqueur(autre):canal;
  const lp=fichePaysListe(), pays=lp.find(o=>o.slug===st.plPays)||lp.find(o=>o.slug==='japon')||lp[0]||{slug:'',nom:''};
  const msg=`Bonjour ! Pour connaître l’indemnité des VIE / VIA dans chaque pays, son évolution et le pouvoir d’achat sur place, ce site gratuit est très pratique : ${lienAvec('accueil',m)}`;
  return `<section class="view">${adminHead('Administration · Partage liens',true)}
  <div class="note small" style="display:grid;gap:4px"><strong>🌐 Module global</strong><span>Liens vers les pages du site, avec un <strong>marqueur</strong> (« utm_source ») qui indique où vous les avez partagés. Les visiteurs arrivés par ces liens apparaissent dans <a href="#admin-stats">Statistiques</a> → Sources des visiteurs → <em>Liens avec étiquette</em>. Le marqueur ne contient aucune donnée personnelle.</span></div>
  <div class="toolbar">
    <div class="field"><label for="plCanal">Où allez-vous partager ?</label><select id="plCanal">${LIEN_CANAUX.map(([k,l])=>`<option value="${k}" ${k===canal?'selected':''}>${l}</option>`).join('')}</select></div>
    ${canal==='autre'?`<div class="field"><label for="plAutre">Nom du marqueur</label><input type="text" id="plAutre" value="${esc(autre)}" maxlength="40" placeholder="ex. groupe-vie-japon"></div>`:''}
    <div class="field"><label for="plPays">Fiche d’un pays</label><select id="plPays">${fichePaysListe().map(o=>`<option value="${o.slug}" ${o.slug===pays.slug?'selected':''}>${esc(o.nom)}</option>`).join('')}</select></div>
    <span class="small muted" style="padding-bottom:8px">Marqueur : <code>${esc(m||'(à saisir)')}</code></span></div>
  ${canal==='autre'?'<p class="small muted" style="margin:0">Astuce : un marqueur précis (ex. <code>groupe-vie-japon</code>, <code>ecole-essec</code>) permet de savoir exactement quel partage a fonctionné. Lettres, chiffres et tirets seulement.</p>':''}
  <div class="panel"><h2>Liens des pages</h2>
    <div class="tscroll"><table class="list"><thead><tr><th>Page</th><th>Lien à partager</th><th></th></tr></thead><tbody>
    ${(()=>{ const u=lienFiche(pays.slug,m); return `<tr><td>Fiche pays · ${esc(pays.nom)}</td><td class="small" style="word-break:break-all"><code>${esc(u)}</code></td><td class="r"><button type="button" class="btn ghost" data-copie="${esc(u)}">Copier</button></td></tr>`; })()}
    ${LIEN_PAGES.map(([v,l])=>{ const u=lienAvec(v,m); return `<tr><td>${esc(l)}</td><td class="small" style="word-break:break-all"><code>${esc(u)}</code></td><td class="r"><button type="button" class="btn ghost" data-copie="${esc(u)}">Copier</button></td></tr>`; }).join('')}
    </tbody></table></div></div>
  <div class="panel"><h2>Message prêt à partager</h2>
    <p class="small" style="margin:0 0 8px">${esc(msg)}</p>
    <div><button type="button" class="btn" data-copie="${esc(msg)}">Copier le message</button></div></div>
  <ul class="small muted" style="margin:0;padding-left:18px">
    <li>Sans marqueur, une visite venue de WhatsApp, d’un SMS ou d’un e-mail est comptée en « accès direct ou lien collé » : ces applications ne disent pas d’où vient le visiteur.</li>
    <li>Seuls les vrais visiteurs sont comptés (au moins 30 s sur une page avec une interaction), jamais les robots.</li></ul></section>`;
};
document.addEventListener('change',e=>{ if(e.target.id==='plCanal'){ st.plCanal=e.target.value; render(); } if(e.target.id==='plPays'){ st.plPays=e.target.value; render(); } });
document.addEventListener('input',e=>{ if(e.target.id==='plAutre'){ st.plAutre=e.target.value; const pos=e.target.selectionStart; render(); const i=document.getElementById('plAutre'); if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(_){} } } });
document.addEventListener('click',e=>{ const b=e.target.closest('[data-copie]'); if(!b) return;
  const fin=ok=>{ const t=b.textContent; b.textContent=ok?'Copié ✓':'Copie impossible'; setTimeout(()=>{ b.textContent=t; },1500); };
  try{ navigator.clipboard.writeText(b.dataset.copie).then(()=>fin(true),()=>fin(false)); }catch(_){ fin(false); } });
V['admin-certificats'] = ()=>{
  if(!st.admin) return adminLogin();
  loadCerts(); const d=st.certs, ok=d&&!d.indisponible;
  const etat=c=>!c.ok?(c.adresse==='adresse IP du serveur'?['Aucun','mid']:['Erreur','bad']):c.joursRestants<0?['Expiré','bad']:c.joursRestants<7?['Expire bientôt','bad']:new Date(c.renouvellement)<new Date()?['Renouvellement en cours','mid']:['Valide','ok'];
  const rows=ok?d.certificats:[{nom:'Site',adresse:'exemple.org'},{nom:'Adresse www',adresse:'www.exemple.org'},{nom:'Aperçu privé',adresse:'apercu.exemple.org'},{nom:'Statistiques (Umami)',adresse:'stats.exemple.org'},{nom:'Accès par l’adresse IP (sans nom)',adresse:'adresse IP du serveur'}];
  return `<section class="view">${adminHead('Administration · Certificats https',true)}
  <div class="note small" style="display:grid;gap:4px"><strong>🌐 Module global</strong><span>Certificats présentés aux visiteurs par la porte d’entrée du serveur (Caddy). Ils sont obtenus et renouvelés <strong>automatiquement</strong> (Let’s Encrypt) : rien à faire, ce module sert à vérifier que tout va bien.</span></div>
  <div class="toolbar" style="justify-content:space-between;align-items:center">
    <span class="small muted">${ok?`Vérifié le ${esc(dateMtl(d.verifie,true))} (heure de Montréal)`:d===null?'Vérification en cours…':''}</span>
    <button class="btn" type="button" id="certRefresh">Vérifier maintenant</button></div>
  ${d&&d.indisponible?'<div class="note small">Certificats indisponibles ici : les vrais certificats s’affichent sur le site en ligne. La présentation ci-dessous montre ce qui sera affiché.</div>':''}
  <div class="panel"><h2>Certificats</h2><div class="tscroll"><table class="list chktab"><thead><tr><th>Adresse</th><th>État</th><th>Émetteur</th><th>Valide du</th><th>Expire le</th><th class="r">Jours restants</th><th>Renouvellement automatique vers le</th></tr></thead><tbody>
  ${rows.map(c=>{ const e=ok?etat(c):null; return `<tr><td data-l="Adresse"><strong>${esc(c.nom)}</strong><br><span class="small muted">${esc(c.adresse)}</span></td>
    <td data-l="État">${e?`<span class="pill ${e[1]}">${e[0]}</span>${c.ok&&c.reconnu===false?' <span class="pill bad">non reconnu</span>':''}`:'—'}</td>
    <td data-l="Émetteur">${c.ok?esc(c.emetteur||'—'):ok?`<span class="small muted">${esc(c.erreur||'')}</span>`:'—'}</td>
    <td data-l="Valide du">${c.ok?esc(dateMtl(c.debut)):'—'}</td><td data-l="Expire le">${c.ok?esc(dateMtl(c.fin)):'—'}</td>
    <td data-l="Jours restants" class="r num">${c.ok?c.joursRestants+' / '+c.dureeJours:'—'}</td>
    <td data-l="Renouvellement">${c.ok?esc(dateMtl(c.renouvellement)):'—'}</td></tr>`; }).join('')}
  </tbody></table></div></div>
  <ul class="small muted" style="margin:0;padding-left:18px">
    <li>Caddy renouvelle chaque certificat quand il reste environ un tiers de sa durée (30 jours pour un certificat de 90 jours) ; « Renouvellement en cours » est donc normal pendant quelques heures.</li>
    <li>« Expire bientôt » ou « Erreur » : regarder les journaux de Caddy sur le serveur (<code>sudo docker logs --tail 50 indemnite-caddy-1</code>).</li>
    <li>« Accès par l’adresse IP » ne concerne qu’un site supplémentaire servi directement sur l’adresse IP du serveur.</li></ul></section>`;
};

/* ---------- Administration · Statistiques (module global : tout le site) ---------- */
const STATS_PERIODS=[['today','Aujourd’hui'],['7d','7 derniers jours'],['30d','30 derniers jours'],['90day','3 derniers mois'],['12month','12 derniers mois']];
function loadStats(p){
  st.statsData=st.statsData||{};
  if(st.statsData[p]!==undefined) return;
  st.statsData[p]=null;   // en cours
  fetch('/api/admin/stats?period='+encodeURIComponent(p),{credentials:'same-origin'})
    .then(r=>r.ok?r.json():Promise.reject(r.status)).then(d=>{ st.statsData[p]=d; if(location.hash==='#admin-stats'||location.hash==='#admin-epargne') render(); })
    .catch(()=>{ st.statsData[p]={indisponible:true}; if(location.hash==='#admin-stats'||location.hash==='#admin-epargne') render(); });
}
const statsDur=s=>{ if(s==null||!isFinite(s)) return '—'; const m=Math.floor(s/60), r=Math.round(s%60); return m?`${m} min ${String(r).padStart(2,'0')} s`:`${r} s`; };
function statsTable(rows,head,emptyMsg){
  if(!rows||!rows.length) return `<p class="small muted" style="margin:0">${emptyMsg||'Aucune donnée pour cette période.'}</p>`;
  const max=Math.max(...rows.map(r=>r.y));
  return `<table class="list stab"><thead><tr><th>${head[0]}</th><th class="r">${head[1]}</th></tr></thead><tbody>${rows.map(r=>`<tr><td><span class="sbar" style="width:${Math.max(2,Math.round(r.y/max*100))}%"></span><span class="slab">${esc(r.x||'(inconnu)')}</span></td><td class="r num">${r.y.toLocaleString('fr-FR')}</td></tr>`).join('')}</tbody></table>`;
}
function statsSources(src){
  // Sources des visiteurs : d'où viennent les vrais visiteurs (robots exclus), d'après le seul domaine du site d'origine
  const pc=y=>src&&src.total?pct(y/src.total,0).replace('+',''):'';
  const cats=src?src.categories:null;
  const barres=cats?`<table class="list stab"><thead><tr><th>Source</th><th class="r">Visiteurs</th><th class="r">Part</th></tr></thead><tbody>${cats.map(c=>{ const max=Math.max(1,...cats.map(x=>x.y)); return `<tr><td><span class="sbar" style="width:${Math.max(2,Math.round(c.y/max*100))}%"></span><span class="slab">${esc(c.x)}</span></td><td class="r num">${c.y.toLocaleString('fr-FR')}</td><td class="r num">${pc(c.y)}</td></tr>`; }).join('')}</tbody></table>`:statsTable(null,['Source','Visiteurs']);
  const doms=src&&src.domaines.length?`<table class="list stab"><thead><tr><th>Site d’origine</th><th>Catégorie</th><th class="r">Visiteurs</th></tr></thead><tbody>${src.domaines.map(r=>{ const max=src.domaines[0].y||1; return `<tr><td><span class="sbar" style="width:${Math.max(2,Math.round(r.y/max*100))}%"></span><span class="slab">${esc(r.x)}</span></td><td class="small muted">${esc(r.categorie)}</td><td class="r num">${r.y.toLocaleString('fr-FR')}</td></tr>`; }).join('')}</tbody></table>`:statsTable(null,['Site','Visiteurs'],'Aucun site d’origine sur cette période.');
  return `<div class="panel"><h2>Sources des visiteurs</h2>
    <div class="grid2"><div><h3 class="small" style="margin:0 0 6px">Par catégorie</h3>${barres}</div><div><h3 class="small" style="margin:0 0 6px">Principaux sites d’origine</h3>${doms}</div></div>
    ${src&&src.utm&&src.utm.length?`<h3 class="small" style="margin:10px 0 6px">Liens avec étiquette (utm_source)</h3>${statsTable(src.utm,['Étiquette','Visiteurs'])}`:''}
    <ul class="small muted" style="margin:8px 0 0;padding-left:18px">
      <li><strong>Accès direct ou lien collé</strong> : adresse tapée, favori, ou lien partagé dans WhatsApp, un SMS, un e-mail ou une application (ils ne transmettent pas leur provenance).</li>
      <li>Seuls les vrais visiteurs sont comptés (au moins 30 s sur une page avec une interaction) : les robots ne le sont jamais.</li>
      <li>Seul le nom du site d’origine est enregistré, jamais l’adresse complète ni les mots recherchés. Pour suivre un lien partagé, ajoutez-lui une étiquette, ex. <code>?utm_source=linkedin</code>.</li></ul></div>`;
}
V['admin-stats'] = ()=>{
  if(!st.admin) return adminLogin();
  const p=STATS_PERIODS.some(x=>x[0]===st.stP)?st.stP:'30d'; loadStats(p);
  const d=st.statsData[p], ok=!!(d&&!d.indisponible&&d.stats), s=ok?d.stats:null, v=k=>s?s[k]:null, rb=d&&!d.indisponible?d.robots:null;   // d.stats absent : Umami indisponible, robots seuls
  const kpi=(l,val,sub)=>`<div class="kpi"><span class="small muted">${l}</span><strong class="num" style="font-size:1.6rem">${val}</strong>${sub?`<span class="small muted">${sub}</span>`:''}</div>`;
  const n=x=>x==null?'—':x.toLocaleString('fr-FR');
  const cmp=k=>{ if(!s||!s.comparison||!s.comparison[k]) return ''; const r=s[k]/s.comparison[k]-1; return `<span class="${r>=0?'up':'down'}">${pct(r,0)}</span> vs période précédente`; };
  return `<section class="view">${adminHead('Administration · Statistiques',true)}
  <div class="note small" style="display:grid;gap:4px"><strong>🌐 Module global</strong><span>Ces statistiques concernent <strong>tout le site</strong> (accueil et tous les modules), pas un module en particulier.</span></div>
  <div class="toolbar" style="justify-content:space-between;align-items:flex-end">
    <div class="field"><label for="stP">Période</label><select id="stP">${STATS_PERIODS.map(([k,l])=>`<option value="${k}" ${k===p?'selected':''}>${l}</option>`).join('')}</select></div>
    <a class="btn" href="${esc(window.SITE_STATS?.url||'')}" target="_blank" rel="noopener">Ouvrir Umami (détail complet) ↗</a></div>
  ${d===null?'<p class="muted">Chargement des statistiques…</p>':''}
  ${d&&d.indisponible?'<div class="note small">Statistiques indisponibles ici : les chiffres réels s’affichent sur le site en ligne, une fois la mesure d’audience installée (Umami). La présentation ci-dessous montre ce qui sera affiché.</div>':''}
  <div class="panel"><h2>Vue d’ensemble</h2><div class="kpis">
    ${kpi('Visiteurs',n(v('visitors')),cmp('visitors'))}${kpi('Visites',n(v('visits')),cmp('visits'))}${kpi('Pages vues',n(v('pageviews')),cmp('pageviews'))}
    ${kpi('Pages par visite',s&&s.visits?fmt(s.pageviews/s.visits,1):'—')}${kpi('Durée moyenne d’une visite',s&&s.visits?statsDur(s.totaltime/s.visits):'—')}${kpi('Visites d’une seule page',s&&s.visits?pct(s.bounces/s.visits,0).replace('+',''):'—','« taux de rebond »')}
    ${kpi('Visites par visiteur',s&&s.visitors?fmt(s.visits/s.visitors,2):'—','fidélité : plus c’est haut, plus les visiteurs reviennent')}</div></div>
  <div class="panel"><h2>Vrais visiteurs et robots</h2>
    ${d&&!d.indisponible&&!rb?'<p class="small muted" style="margin:0">Le résumé des robots n’est pas encore disponible (il est calculé chaque heure sur le serveur).</p>':''}
    <div class="kpis">
    ${kpi('Vrais visiteurs',n(v('visitors')),'actifs : au moins 30 s sur une page avec une interaction')}
    ${kpi('Visiteurs non retenus',ok&&d.tous?n(Math.max(0,d.tous.visitors-s.visitors)):'—','robots qui imitent un navigateur, départs en moins de 30 s')}
    ${kpi('Robots différents',rb?n(rb.distincts):'—','robots déclarés : moteurs de recherche, IA, aperçus de liens, scanners…')}
    ${kpi('Pages vues par des robots',rb?n(rb.pages):'—',rb&&rb.requetes?`${pct(rb.requetesRobots/rb.requetes,0).replace('+','')} des requêtes reçues par le serveur`:'')}</div>
    ${statsTable(rb?rb.liste.map(x=>({x:`${x.nom} · ${x.type}`,y:x.pages})):null,['Robot · type','Pages vues'],rb?'Aucun robot sur cette période.':'')}
    <p class="small muted" style="margin:6px 0 0">Robots déclarés : lus dans le journal du serveur (navigateur annoncé), sans adresse IP${rb?` ; ${rb.jours===1?'aujourd’hui':rb.jours+' derniers jours'}${p==='90day'||p==='12month'?' (le journal du serveur garde 30 jours)':''}, mis à jour le ${esc(new Date(rb.maj).toLocaleString('fr-FR',{timeZone:'America/Montreal',dateStyle:'short',timeStyle:'short'}))} (heure de Montréal)`:''}. Ils ne sont jamais comptés dans les vrais visiteurs.</p></div>
  ${statsSources(ok?d.sources:null)}
  <div class="grid2">
    <div class="panel"><h2>Utilisation des modules</h2>${statsTable(ok?d.modules:null,['Module','Pages vues'])}</div>
    <div class="panel"><h2>Pages les plus vues</h2>${statsTable(ok?d.pages:null,['Page','Pages vues'])}</div>
    <div class="panel"><h2>Actions</h2>${statsTable(ok?d.events:null,['Action','Nombre'],'Aucune action enregistrée (téléchargements, changements de zone ou de mode…).')}</div>
    <div class="panel"><h2>Pages d’arrivée</h2>${statsTable(ok?d.entries:null,['Page','Visites'])}</div>
    <div class="panel"><h2>Pays</h2>${statsTable(ok?d.countries:null,['Pays','Visiteurs'])}</div>
    <div class="panel"><h2>Appareils</h2>${statsTable(ok?d.devices:null,['Appareil','Visiteurs'])}</div>
    <div class="panel"><h2>Navigateurs</h2>${statsTable(ok?d.browsers:null,['Navigateur','Visiteurs'])}</div>
  </div>
  <ul class="small muted" style="margin:0;padding-left:18px">
    <li>Mesure d’audience installée sur le serveur du site (Umami) : aucune donnée envoyée à un tiers, aucune publicité.</li>
    <li>Les visiteurs qui ont refusé la mesure d’audience ne sont pas comptés. Ils peuvent la refuser à tout moment dans la page <a href="/confidentialite">Confidentialité</a>.</li>
    <li>L’espace administrateur n’est jamais compté.</li></ul></section>`;
};
/* ===== Messages du formulaire de contact (module global) ===== */
function loadMsgs(force){ if(st.msgs!==undefined && !force) return; st.msgs=null;
  fetch('/api/admin/messages',{credentials:'same-origin'}).then(r=>r.ok?r.json():Promise.reject(r.status))
    .then(d=>{ st.msgs=d; if(location.hash==='#admin-messages') render(); })
    .catch(()=>{ st.msgs={indisponible:true}; if(location.hash==='#admin-messages') render(); }); }
V['admin-messages'] = ()=>{
  if(!st.admin) return adminLogin();
  loadMsgs(); const d=st.msgs, list=Array.isArray(d)?d:[];
  const quand=iso=>{ const m=MTLF.format(new Date(iso)); return `${dfr(m.slice(0,10))} ${m.slice(11,16)} (Montréal)`; };
  const reste=iso=>Math.max(0,60-Math.floor((Date.now()-new Date(iso))/86400000));
  return `<section class="view">${adminHead('Administration · Messages',true)}
  <div class="note small" style="display:grid;gap:4px"><strong>🌐 Module global</strong><span>Messages envoyés depuis le formulaire de contact de <strong>tout le site</strong>. Un message est effacé automatiquement <strong>60 jours</strong> après sa réception.</span></div>
  <div class="toolbar" style="justify-content:space-between"><span class="muted">${d===null?'Chargement…':d&&d.indisponible?'':`${list.length} message${list.length>1?'s':''}`}</span><button class="btn ghost" type="button" id="msgReload">Actualiser</button></div>
  ${d&&d.indisponible?'<div class="note small">Messages indisponibles ici : ils s’affichent sur le site en ligne (la maquette n’a pas de serveur).</div>':''}
  ${Array.isArray(d)&&!list.length?'<p class="muted">Aucun message pour l’instant.</p>':''}
  ${list.map(m=>`<article class="panel" style="gap:8px">
    <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between;align-items:center">
      <span><strong>${quand(m.at)}</strong> · ${m.email?`<a href="mailto:${encodeURIComponent(m.email)}">${esc(m.email)}</a>`:'<span class="muted">sans email (pas de réponse possible)</span>'}</span>
      <span style="display:flex;gap:8px;align-items:center"><span class="small muted">effacé dans ${reste(m.at)} j</span><button class="btn ghost" type="button" data-delmsg="${Number(m.id)}">Supprimer</button></span></div>
    <div style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(m.texte)}</div></article>`).join('')}
  </section>`;
};
V['admin-pouvoir'] = ()=>{
  if(!st.admin) return adminLogin();
  initProposals();
  return `<section class="view">${adminHead('Administration · Pouvoir d’achat VI',true)}
  ${adminProposals()}
  <div class="grid2">${adminManual()}
  <div class="panel"><h2>Imports</h2><button class="btn ghost" type="button" data-imp="jo">Importer depuis le Journal officiel</button><button class="btn ghost" type="button" data-imp="eco">Mettre à jour taux de change et coût de la vie</button><button class="btn ghost" type="button" id="capRun">Nettoyer les propositions</button>
    <ul class="small muted" style="margin:0;padding-left:18px"><li>Fait automatiquement chaque jour avec la récupération des données (11 h 37 à Montréal en hiver, 12 h 37 en été).</li><li>Supprime : les rejetées proposées il y a plus de 3 mois, celles en attente depuis plus de 6 mois, puis tout ce qui dépasse les ${MAX_PROPS} plus populaires par mois, partie et zone.</li></ul>
    <h3>Journal</h3><ul class="small muted" style="margin:0;padding-left:18px">${(st.capLog||[]).map(c=>{const [t,z,eff]=c.k.split('|'); return `<li>${c.at} — Nettoyage : ${fmt(c.v)} € retirée (${c.why}, score ${c.score}) · ${t==='fixe'?'part fixe':'part géo · '+esc(zoneLabel(z))} · ${d1(eff)}</li>`;}).join('')}${importLog()}</ul></div></div>
  ${adminCal()}
  ${adminApiLog()}
  ${adminHistory()}
  ${adminData()}</section>`;
};
/* Export CSV des données brutes : mois par mois, VIE et VIA, indemnité (fixe, géo, total, fiabilité, source),
   taux € → devise (moyenne du mois, partielle pour le mois en cours) et indice du coût de la vie quand il existe */
async function downloadCSV(all){
  const n=v=>v==null?'':String(v).replace('.',',');
  const zones=all?D.zones.map(x=>x.z):[st.zone], keep=st.mode, out=['zone;pays;mois;mode;part_fixe_eur;part_geo_eur;total_eur;fiabilite;source_arrete;devise;taux_eur_devise;taux_moyenne_partielle;indice_cout_vie_2002_100;ville_indice'];
  for(const z of zones){ const pays=(D.zones.find(x=>x.z===z)||{}).pays||'';
    for(const mode of ['vie','via']){ st.mode=mode; const rows=seriesFor(z); if(!rows) continue;
      for(const r of rows) out.push([z,pays,r.m,mode.toUpperCase(),n(r.fixe),n(r.geo),n(r.total),r.community?'communaute':(r.statut||''),r.srcId?'https://www.legifrance.gouv.fr/jorf/id/'+r.srcId:'',r.dev||'',n(r.fx==null?null:+r.fx.toFixed(6)),r.fxProv?'oui':'',n(r.cpi),r.cpi!=null?cpiCity(z):''].map(s=>/[;"\n]/.test(s)?'"'+String(s).replace(/"/g,'""')+'"':s).join(';')); } }
  st.mode=keep;
  const blob=new Blob(['﻿'+out.join('\r\n')],{type:'text/csv;charset=utf-8'});
  const filename=all?'indemnite-toutes-zones.csv':`indemnite-${st.zone.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}.csv`;
  // Dans claude.ai : enregistrement via la capacité « downloads » (le visiteur confirme) ; sinon lien de téléchargement classique
  const dl = window.claude?.use ? await window.claude.use('downloads') : null;
  if(dl){ try{ await dl.save({filename, data:blob}); toast(`CSV enregistré : ${out.length-1} lignes.`); }
    catch(e){ toast(e?.code==='declined'?'Téléchargement annulé.':'Téléchargement impossible ici.'); } return; }
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=filename;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  toast(`CSV généré : ${out.length-1} lignes${all?' (toutes les zones)':''}.`);
}
/* Données collectées et stockées (consultables par l'admin uniquement, pas publiées aux visiteurs) */
function adminData(){
  const OV=ovrList(), ovAt=(t,z,m)=>OV.find(o=>o.t===t&&(t==='fixe'||o.z===z)&&o.m===m), tagA='<span class="pill mid">saisie admin</span>';
  const Dd=H.daily||{dates:[],rates:{}}, curs=Object.keys(Dd.rates);
  const cur=curs.includes(st.admCur)?st.admCur:(curs.includes('CAD')?'CAD':curs[0]);
  const vals=Dd.rates[cur]||[]; let sum=0,n=0;
  const fxRows=Dd.dates.map((d,i)=>{ const v=vals[i]; if(v!=null){sum+=v;n++;} return `<tr><td>${fmtDay(d)}</td><td class="r num">${v==null?'—':fmt(v,4)}</td><td class="r num">${n?fmt(sum/n,4):'—'}</td><td class="r small muted">${n} cours</td></tr>`; }).reverse().join('');
  const cpiN=st.cpiN||'4', cks=cpiKeys(), ck=cks.includes(st.admCpi)?st.admCpi:(cpiInfo(st.zone)?.k||cks[0]), cser=H.cpiSer[ck], cso=H.cpiSrc[cser.s];
  const cs=cser.v.map((v,i)=>({m:H.months[H.months.indexOf(cser.f)+i],cpi:v})).filter(r=>r.cpi!=null), cpiAll=cs.map((r,i)=>({m:r.m,v:r.cpi,m1:i>0?r.cpi/cs[i-1].cpi-1:null,m12:i>=12&&cs[i-12].m===H.months[H.months.indexOf(r.m)-12]?r.cpi/cs[i-12].cpi-1:null}));
  const lagOf=k=>nbMois(H.cpiSer[k].last,H.months.at(-2)), lates=cks.filter(k=>lagOf(k)>=CPI_RETARD).sort((a,b)=>lagOf(b)-lagOf(a));
  const sansIndice=D.zones.filter(x=>!cpiInfo(x.z)).map(x=>zoneLabel(x.z));
  const cpiRows=(cpiN==='all'?cpiAll:cpiAll.slice(-cpiN)).reverse().map(r=>`<tr><td>${mlabel(r.m)}</td><td class="r num"><strong>${fmt(r.v,r.v<1e4?1:0)}</strong>${ovAt('cpi',ck,r.m)?' '+tagA:''}</td><td class="r num ${cls(r.m1,true)}">${pct(r.m1)}</td><td class="r num ${cls(r.m12,true)}">${pct(r.m12)}</td></tr>`).join('');
  const fixeRows=[...FIXE].reverse().map(([m,v],i,arr)=>`<tr><td>${d1(m)}</td><td class="r num"><strong>${fmt(v)} €</strong>${ovAt('fixe','TOUTES',m)?' '+tagA:''}${i<arr.length-1?`<br><span class="small muted">${pct(v/arr[i+1][1]-1)}</span>`:''}</td><td class="small">${fixeLinks(m,true)}</td></tr>`).join('');
  const LF=id=>`https://www.legifrance.gouv.fr/jorf/id/${id}`;
  return `<div class="panel"><h2>Données collectées (stockées, visibles par l'admin seulement)</h2>
    <ul class="small muted" style="margin:0;padding-left:18px;display:grid;gap:2px">
      <li><strong>Taux de change</strong> : chaque jour, la tâche demande à la <strong>BCE</strong> le cours du jour de ses devises, et à <strong>Frankfurter</strong> les cours des autres devises (mois en cours et 3 mois précédents, pour suivre ses corrections) ; la moyenne de chaque mois est calculée à partir des cours stockés. La BCE est prioritaire : si elle publie une nouvelle devise, ses cours remplacent ceux de Frankfurter.</li>
      <li><strong>Indice du coût de la vie et arrêtés</strong> : publiés une fois par mois / trimestre ; la tâche vérifie chaque jour si une nouvelle valeur existe et la stocke dès sa parution.</li>
      <li>Les visiteurs ne voient que les moyennes mensuelles ; l'historique jour par jour reste ici.</li></ul>
    <div class="grid2">
      <div><div class="phead" style="justify-content:space-between"><h3 style="margin:0">Cours quotidiens · ${mlabel(H.prov.month)}</h3><select id="admCur" aria-label="Devise">${curs.map(c=>`<option ${c===cur?'selected':''}>${c}</option>`).join('')}</select></div>
        <div class="tscroll" style="max-height:300px;overflow-y:auto"><table class="list"><thead><tr><th>Jour</th><th class="r">1 € = ${cur}</th><th class="r">Moyenne du mois<br><span class="small muted" style="font-weight:400">depuis le 01/${H.prov.month.slice(5)}</span></th><th class="r">Base</th></tr></thead><tbody>${fxRows}</tbody></table></div>
        ${(()=>{ const o=ovAt('fx',cur,H.prov.month); return o?`<p class="small" style="margin:6px 0 0">Moyenne retenue pour ${mlabel(H.prov.month)} : <strong class="num">${mUnit('fx',o.v)}</strong> ${tagA} <span class="muted">(remplace la moyenne des cours ci-dessus)</span></p>`:''; })()}
        <p class="src">Source pour ${esc(cur)} : ${cur==='CAD'||H.fxSrc[cur]==='BCE'?'BCE, cours de référence quotidiens (pas de cours le week-end ni les jours fériés TARGET)':'Frankfurter (api.frankfurter.dev), cours quotidiens calculés à partir de plusieurs banques centrales'}. ${curs.length} devises suivies : celles de la BCE, les autres via Frankfurter.</p></div>
      <div><div class="phead" style="justify-content:space-between"><h3 style="margin:0">Indice du coût de la vie</h3><select id="admCpiS" aria-label="Série d’indice">${cks.map(k=>`<option value="${esc(k)}" ${k===ck?'selected':''}>${esc(cpiLab(k))}</option>`).join('')}</select><select id="admCpiN" aria-label="Nombre de mois">${[['4','4 derniers mois'],['12','12 derniers mois'],['24','24 derniers mois'],['all','Tout ('+cpiAll.length+' mois)']].map(([v,l])=>`<option value="${v}" ${cpiN===v?'selected':''}>${l}</option>`).join('')}</select></div>
        <div class="tscroll" style="max-height:300px;overflow-y:auto"><table class="list"><thead><tr><th>Mois</th><th class="r">Indice<br><span class="small muted" style="font-weight:400">${esc(cser.b)}</span></th><th class="r">Sur 1 mois</th><th class="r">Sur 12 mois</th></tr></thead><tbody>${cpiRows}</tbody></table></div>
        <p class="src">Source : ${cso?.url?`<a href="${esc(cso.url)}" target="_blank" rel="noopener">${esc(cso.long)}</a>`:esc(cso?.long||'')}. ${cks.length} séries d’indices suivies.</p>
        <details class="small"><summary>Séries en retard ou arrêtées (${lates.length}) · zones sans indice (${sansIndice.length})</summary>
          <ul style="margin:4px 0;padding-left:18px">${lates.map(k=>`<li>${esc(cpiLab(k))} : dernier indice ${mlabel(H.cpiSer[k].last)} (${lagOf(k)} mois de retard)</li>`).join('')}</ul>
          <p style="margin:4px 0">Sans indice : ${sansIndice.map(esc).join(', ')}.</p></details>
        <h3 style="margin:10px 0 0">Part géographique · arrêtés importés (derniers)</h3>
        <table class="list"><thead><tr><th>Arrêté</th><th>Publié le</th><th>En vigueur le</th></tr></thead><tbody>
          ${[ARRETES.cur,ARRETES.prev].filter(a=>!(st.noJO&&a===ARRETES.cur)).map(a=>`<tr><td><a href="${LF(a.id)}" target="_blank" rel="noopener">arrêté du ${fmtDay(a.signe)}</a></td><td>${fmtDay(a.publi)}</td><td>${fmtDay(a.effet)}</td></tr>`).join('')}</tbody></table>
        <p class="src">Arrêtés trimestriels « fixant par pays et par groupe les taux » : un % par zone. Vérification quotidienne du Journal officiel (open data DILA).</p>
        <h3 style="margin:10px 0 0">Part fixe · textes en vigueur</h3>
        <table class="list"><thead><tr><th>En vigueur depuis</th><th class="r">Part fixe</th><th>Textes (Légifrance)</th></tr></thead><tbody>${fixeRows}</tbody></table>
        <p class="src">Commune à toutes les zones : 50 % du traitement de l’indice brut 244 (formule, grille des indices, barème des traitements). Changement repéré dans le Journal officiel ou par l’API Légifrance.</p></div></div>
    <h3 style="margin:10px 0 0">Valeurs saisies par l’admin (en place)</h3>
    ${OV.length?`<div class="tscroll"><table class="list"><thead><tr><th>Donnée</th><th>Zone, devise ou ville</th><th>Mois</th><th class="r">Valeur</th><th>Source indiquée</th></tr></thead><tbody>${[...OV].sort((a,b)=>a.t.localeCompare(b.t)||String(a.z).localeCompare(String(b.z))||b.m.localeCompare(a.m)).map(o=>`<tr><td>${MT[o.t]||o.t}${o.mode?' · '+o.mode.toUpperCase():''} ${tagA}</td><td>${esc(o.t==='fixe'?'Toutes les zones':o.t==='fx'?o.z:o.t==='cpi'?(D.canada[o.z]?.label||o.z):zoneLabel(o.z))}</td><td>${o.t==='geo'?'trimestre du '+d1(o.m):mlabel(o.m)}</td><td class="r num"><strong>${mUnit(o.t,o.v)}</strong></td><td class="small">${esc(o.src||'—')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="small muted" style="margin:4px 0 0">Aucune valeur saisie par l’admin : toutes les valeurs viennent des sources.</p>'}
    <p class="src">Une valeur saisie remplace celle de la source, sur le site et dans les tableaux ci-dessus (étiquette « saisie admin »). Pour revenir à la source : « Retirer ma saisie » dans « Saisir ou corriger une valeur ».</p></div>`;
}

V.methodo = ()=>`<section class="view method"><h1>Méthodologie et sources</h1>
  <div class="panel"><h2>L'indemnité</h2>
  <p style="margin:0">Indemnité = <strong>part fixe</strong> + <strong>part géographique</strong> (montant brut, sans retenue logement ni avance).</p>
  <ul style="margin:0"><li><strong>Part fixe</strong> : identique dans tous les pays, égale à 50 % du traitement de l'indice brut 244 de la fonction publique (décret n° 2000-1159, art. 18). 772,87 € depuis janvier 2024.</li>
  <li><strong>Part géographique</strong> : chaque trimestre, un arrêté publié au Journal officiel fixe une variation en % par zone. Nouveau montant = ancien × (1 + %), arrondi au centime inférieur. Avant le 23/05/2021, les VIE avaient leur propre barème annuel.</li>
  <li><strong>Zones renommées</strong> (ex. Swaziland → Eswatini, Taiwan → Taipei, « Boston » → « Boston et autres villes du Massachusetts ») : c'est la même zone, son historique est regroupé sous le nom actuel. Vérifié : l'ancien et le nouveau nom n'apparaissent jamais dans un même arrêté.</li>
  <li><strong>Villes créées en cours de route</strong> (ex. Berlin, Mexico, Cracovie, Canton) : l'arrêté ne donne qu'un %, sans montant de départ. Avant sa création, la ville prend la valeur de l'ancienne zone qui la couvrait, puis ses propres % s'appliquent. Étiquette <span class="pill mid">Déduit</span>.</li>
  <li><strong>États-Unis en mode VIE</strong> : les zones VIE ne suivent pas le découpage VIA par ville (groupes d'États depuis 2023). Pour une ville, le site affiche la zone VIE qui la couvre à chaque période.</li>
  <li><strong>Cases vides</strong> : quand aucun arrêté ne permet de connaître la valeur (ex. San Diego avant 2023, Samoa avant 2026 en VIA), la case reste vide plutôt que d'être inventée.</li></ul>
  <h3>Comment l'indemnité est censée être ajustée</h3>
  <ul style="margin:0;padding-left:18px;display:grid;gap:4px">
    <li>Selon Business France (plaquette « Les indemnités des missions »), la part géographique est revue chaque trimestre selon un mécanisme dit « change-prix ».</li>
    <li><strong>Effet prix</strong> : écart d'inflation entre la France et le pays, sur 2 trimestres, avec un décalage d'environ 5 mois.</li>
    <li><strong>Effet change</strong> : variation de la monnaie locale face à l'euro, sur 2 trimestres, avec un décalage d'environ 2 mois.</li>
    <li>Ce site ne peut pas garantir que les ajustements suivent réellement ce mécanisme.</li>
    <li>Il existe justement pour le <strong>vérifier</strong> et suivre l'évolution du pouvoir d'achat dans le temps.</li>
  </ul></div>

  <div class="panel"><h2>Le taux de change : questions fréquentes</h2>
  <dl class="faq">
    <dt>D'où vient le taux ?</dt>
    <dd>Des taux de référence de la Banque centrale européenne (≈ 30 devises). Pour les autres devises, de Frankfurter, qui regroupe les taux officiels de 112 banques centrales.</dd>
    <dt>Quel taux est utilisé pour un mois ?</dt>
    <dd>La moyenne de tous les cours publiés dans le mois. Pour le mois en cours, une moyenne provisoire depuis le 1er, mise à jour chaque jour, puis définitive à la fin du mois.</dd>
    <dt>Pourquoi ce n'est pas le taux de ma banque ?</dt>
    <dd>Ce sont des taux de référence, sans frais ni marge. Votre banque ou votre service de transfert applique en général une marge de 0,5 à 3 % : vous recevez donc un peu moins.</dd>
    <dt>Je suis dans la zone euro.</dt>
    <dd>Pas de conversion : l'indemnité est versée et dépensée en euros. Seul le coût de la vie joue sur le pouvoir d'achat.</dd>
    <dt>Mon pays est passé à l'euro.</dt>
    <dd>Lituanie (01/01/2015), Croatie (01/01/2023), Bulgarie (01/01/2026) : l'ancienne monnaie est utilisée jusqu'à la date de passage, puis plus aucune conversion.</dd>
    <dt>Mon pays a changé de monnaie (redénomination).</dt>
    <dd>Biélorussie (2016, 10 000 BYR = 1 BYN), Mauritanie (2018, 10 MRO = 1 MRU), São Tomé-et-Principe (2018, 1 000 STD = 1 STN), Sierra Leone (2022, 1 000 SLL = 1 SLE). Sur le site, les mois d'avant sont convertis dans la nouvelle unité pour que l'historique reste comparable.</dd>
    <dt>Mon pays utilise le dollar américain.</dt>
    <dd>Équateur, Salvador, Panama, Timor oriental : la conversion se fait en dollars US.</dd>
    <dt>Pourquoi le taux ne bouge jamais ?</dt>
    <dd>Franc CFA (XOF, XAF), franc comorien, mark convertible de Bosnie… ont une parité fixe avec l'euro (ex. 1 € = 655,957 XOF). C'est normal : seul le coût de la vie fait varier le pouvoir d'achat.</dd>
    <dt>Le taux de mon pays semble faux.</dt>
    <dd>Venezuela, Zimbabwe, Liban, Argentine… ont des devises instables ou plusieurs taux (officiel, parallèle). Le site affiche le taux officiel, qui peut être très éloigné de celui que vous obtenez réellement : à interpréter avec prudence.</dd>
    <dt>Le logo 💱 est grisé.</dt>
    <dd>Aucune source fiable et gratuite ne publie le taux de cette devise : seul le montant en euros est affiché.</dd>
  </dl></div>

  <div class="panel"><h2>Le coût de la vie : d'où viennent les chiffres</h2>
  <p style="margin:0">On utilise l'<strong>indice des prix à la consommation</strong> (IPC) publié par l'institut statistique officiel du pays, pour une ville ou une région quand il existe, sinon pour le pays entier. Il mesure l'évolution du prix d'un panier de biens et services (logement, alimentation, transport…). On compare son évolution d'un mois à l'autre, pas son niveau.</p>
  <p style="margin:0">Une zone d'indemnité regroupe souvent plusieurs villes qui touchent la même indemnité, alors que leurs prix n'évoluent pas pareil. Le site utilise <strong>l'indice de la ville principale de la zone</strong> quand il est publié ; pour un pays à une seule zone, l'indice national. Si vous vivez dans une autre ville de la zone, l'évolution réelle de vos prix peut être un peu différente.</p>
  <p style="margin:0">Quand l'indice utilisé ne correspond pas exactement à la zone (indice du pays entier pour une ville d'un pays à plusieurs zones, indice d'une région, série en retard ou interrompue, historique court), un <strong>avertissement ⚠</strong> s'affiche sous le choix de la zone.</p>
  <a class="btn ghost" href="/villes-cout-de-la-vie" style="justify-self:start;text-decoration:none">Voir l'indice utilisé pour chaque zone</a>
  <p class="small muted" style="margin:0">Sources : instituts statistiques officiels (Statistique Canada, BLS, Destatis, ISTAT…) et, pour les indices nationaux, le Fonds monétaire international. Chaque indice garde sa propre base (ex. 2020 = 100) : seule son évolution est utilisée. Tant que l'indice du mois n'est pas publié, le dernier connu est utilisé (signalé par *).</p></div>

  <div class="panel"><h2>Quand le coût de la vie n'est pas disponible</h2>
  <p style="margin:0">L'indice du coût de la vie est difficile à obtenir pour certains pays : quelques-uns ne le publient pas du tout, ou avec des retards importants. Pour ces zones (Corée du Nord, Cuba, Érythrée, Taïwan…), il est impossible à récupérer de façon fiable.</p>
  <p class="note" style="margin:0"><strong>Faites preuve de bon sens.</strong> Quand le logo 📊 est grisé, appuyez-vous sur le montant de l'indemnité en devise locale et sur votre connaissance des prix sur place (loyer, courses, transports) pour estimer votre pouvoir d'achat.</p></div>

  <div class="panel"><h2>Le pouvoir d'achat à partir des euros</h2>
  <p style="margin:0">Il mesure l'évolution de ce que permet d'acheter sur place une indemnité <strong>versée en euros</strong> et dépensée en devise locale.</p>
  <p style="margin:0">Pour chaque mois : <strong>pouvoir d'achat = indemnité en € × taux € → devise locale ÷ indice du coût de la vie local</strong>.</p>
  <p style="margin:0">La variation compare deux mois : pouvoir d'achat du mois ÷ pouvoir d'achat du mois de référence − 1. C'est exactement le produit de toutes les variations mensuelles entre les deux dates, donc toutes les valeurs intermédiaires sont prises en compte. Le site affiche la décomposition (indemnité, taux de change, coût de la vie) pour que chacun puisse vérifier.</p>
  <p class="note small" style="margin:0">Exemple, VIE à Montréal, janv. 2014 → oct. 2026 : indemnité en € +34,9 %, taux € → CAD +6,4 %, donc indemnité en CAD +43,5 % ; coût de la vie +41,2 %. Pouvoir d'achat : 1,435 ÷ 1,412 − 1 = <strong>+1,6 %</strong>. En mode VIA, sur la même période : −7,9 %.</p>
  <p style="margin:0">Ce calcul mesure le pouvoir d'achat ressenti, mois par mois, avec les données les plus récentes.</p></div>

  <div class="panel"><h2>Sources</h2>
  <ul style="margin:0;padding-left:18px;display:grid;gap:10px">
    <li><strong>Données publiques</strong> : toutes les données affichées et calculées sur ce site proviennent de sources <strong style="text-decoration:underline;text-underline-offset:3px">PUBLIQUES</strong>, gratuites et accessibles à tous.</li>
    <li><strong>Indemnité et part fixe</strong> : arrêtés publiés au Journal officiel et décrets de la fonction publique, via l'open data de la DILA (Licence Ouverte).</li>
    <li><strong>Taux de change</strong> : statistiques de la BCE ; Frankfurter (112 banques centrales) pour les devises que la BCE ne publie pas.</li>
    <li><strong>Coût de la vie</strong> : instituts statistiques officiels et Fonds monétaire international (liste complète : <a href="/villes-cout-de-la-vie">indice utilisé pour chaque zone</a>). Canada : adapté de Statistique Canada, tableau 18-10-0004-01 ; ceci ne constitue pas une approbation de ce produit par Statistique Canada.</li>
    <li><strong>Mises à jour automatiques</strong> : une tâche planifiée interroge chaque jour ces sources. En cas d'échec, une seule nouvelle tentative par jour, et seulement pendant la période où la donnée est attendue : aucune valeur n'est jamais forcée.
      <ul style="margin:6px 0 0;padding-left:18px;display:grid;gap:4px">
        <li>Arrêtés du Journal officiel (indemnité), chaque jour : <a href="https://echanges.dila.gouv.fr/OPENDATA/JORF/" target="_blank" rel="noopener">open data DILA — JORF</a></li>
        <li>Décrets consolidés (part fixe), chaque jour : <a href="https://echanges.dila.gouv.fr/OPENDATA/LEGI/" target="_blank" rel="noopener">open data DILA — LEGI</a></li>
        <li>Taux de change, moyennes mensuelles officielles : <a href="https://data-api.ecb.europa.eu/service/data/EXR/M..EUR.SP00.A?format=csvdata&amp;lastNObservations=1" target="_blank" rel="noopener">API BCE (série mensuelle)</a></li>
        <li>Taux de change, cours quotidiens (moyenne provisoire du mois en cours) : <a href="https://data-api.ecb.europa.eu/service/data/EXR/D..EUR.SP00.A?format=csvdata&amp;lastNObservations=1" target="_blank" rel="noopener">API BCE (série quotidienne)</a></li>
        <li>Taux de change des devises non publiées par la BCE : <a href="https://api.frankfurter.dev/v2/rates?base=EUR&amp;quotes=AFN" target="_blank" rel="noopener">API Frankfurter</a> (<a href="https://frankfurter.dev/" target="_blank" rel="noopener">documentation</a>)</li>
        <li>Coût de la vie, dès publication : ${Object.values(H.cpiSrc||{}).map(c=>`<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.nom)}</a>`).join(' · ')}</li>
      </ul></li>
    <li><strong>Valeurs de la communauté</strong> : un volontaire peut librement partager le montant de sa propre indemnité, avec son accord. Le site se contente de collecter ces valeurs pour les rendre publiques, <strong>sans aucune identification personnelle</strong> (ni nom, ni employeur, ni bulletin).</li>
    <li><strong>Barèmes « NE PAS DIFFUSER »</strong> : contrairement à ce que l'on pourrait croire, les barèmes disponibles dans l'espace personnel des VIE n'ont <strong>pas du tout</strong> été utilisés ; les mêmes montants se déduisent entièrement des arrêtés publics. Nous invitons Business France à consacrer son énergie à accompagner soigneusement les volontaires internationaux et à leur offrir une expérience enrichissante, tout en leur garantissant autant leur <strong>sécurité</strong>, immédiate comme à long terme, que leur <strong>bonne santé</strong>, plutôt qu'à s'intéresser à un site qui publie des données publiques, gratuites et accessibles à tous.</li>
  </ul></div></section>`;
V.indices = ()=>{
  const NIV={ville:'ville',region:'région',pays:'pays entier'};
  const rows=[...D.zones].sort((x,y)=>(x.pays===y.pays?zoneLabel(x.z).localeCompare(zoneLabel(y.z),'fr'):x.pays.localeCompare(y.pays,'fr'))).map(x=>{ const c=cpiInfo(x.z), w=cpiWarnings(x.z);
    const q=(x.z+' '+(c?c.l+' '+c.src.nom:'')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
    return `<tr data-q="${esc(q)}"><td>${esc(zoneLabel(x.z))}</td>${c?`<td><strong>${esc(c.l)}</strong><br><span class="small muted">${NIV[c.n]||c.n}${c.b?' · '+esc(c.b):''}</span></td><td>${c.src.url?`<a href="${esc(c.src.url)}" target="_blank" rel="noopener">${esc(c.src.nom)}</a>`:esc(c.src.nom)}</td><td class="num"><strong>${fmtI(c.v.at(-1))}</strong><br><span class="small muted">${mlabel(c.last)}</span></td><td class="small">${w.length?'<span class="late">⚠ '+w.map(esc).join(' · ')+'</span>':'—'}</td>`
      :'<td class="muted">non disponible</td><td>—</td><td>—</td><td class="small muted">aucun indice officiel accessible</td>'}</tr>`; }).join('');
  const nOk=D.zones.filter(x=>cpiInfo(x.z)).length, nW=D.zones.filter(x=>cpiWarnings(x.z).length).length;
  return `<section class="view"><div><a href="/methodologie" class="small">← Méthodologie</a></div><h1>Indice du coût de la vie utilisé pour chaque zone</h1>
  <p class="muted" style="margin:0;max-width:78ch">Une zone d'indemnité peut regrouper plusieurs villes et leurs banlieues. Le site utilise l'indice des prix de la ville principale de chaque zone quand il est publié, sinon celui de la région ou du pays entier (avertissement ⚠). ${nOk} zones sur ${D.zones.length} ont un indice, dont ${nW} avec un avertissement.</p>
  <div class="field" style="max-width:360px"><label for="idxQ">Rechercher</label><input type="text" id="idxQ" placeholder="Pays, ville ou source…" autocomplete="off"></div>
  <div class="tscroll"><table class="list fit" id="idxTab"><thead><tr><th>Zone d'indemnité</th><th>Indice utilisé</th><th>Source</th><th>Dernier indice</th><th>Avertissement</th></tr></thead><tbody>${rows}</tbody></table></div>
  <ul class="small muted" style="margin:0;padding-left:18px;display:grid;gap:4px"><li>Chaque indice garde la base de sa source (ex. 2020 = 100) : seule son évolution sert au calcul du pouvoir d'achat.</li><li>Villes des États-Unis publiées un mois sur deux : le mois sans indice reprend le dernier indice publié.</li></ul></section>`; };
document.addEventListener('input',e=>{ if(e.target.id!=='idxQ') return; const n=e.target.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
  document.querySelectorAll('#idxTab tbody tr').forEach(r=>{ r.hidden=!!n&&!r.dataset.q.includes(n); }); });
/* ===== Dons pour l'hébergement : coûts réels (factures), compteur depuis le début de l'hébergement ===== */
const DON_URL=SITE.dons||'', HEBERG=SITE.hebergement;
V.dons = ()=>{
  if(!HEBERG) return `<section class="view"><h1>Dons pour l’hébergement</h1><p class="muted">Cette page n’est pas configurée sur ce site.</p></section>`;
  const d0=new Date(HEBERG.debut+'T00:00:00Z'), now=new Date();
  const jours=Math.max(0,Math.floor((now-d0)/86400000));
  // Périodes entamées : le serveur est facturé chaque mois à la date anniversaire, le domaine chaque année
  let mois=(now.getUTCFullYear()-d0.getUTCFullYear())*12+(now.getUTCMonth()-d0.getUTCMonth())+(now.getUTCDate()>=d0.getUTCDate()?1:0);
  mois=Math.max(1,mois); let ans=now.getUTCFullYear()-d0.getUTCFullYear()+((now.getUTCMonth()>d0.getUTCMonth()||(now.getUTCMonth()===d0.getUTCMonth()&&now.getUTCDate()>=d0.getUTCDate()))?1:0); ans=Math.max(1,ans);
  const sv=HEBERG.serveur, dn=HEBERG.domaine, svTTC=sv.ht*(1+sv.taxes);
  // Montants réellement payés, dans la devise de la facture (aucune conversion : ils ne changent pas avec les taux de change)
  const totSvCad=mois*svTTC, totDnUsd=ans*dn.ht;
  const m2=x=>fmt(x,2);
  return `<section class="view"><h1>Dons pour l’hébergement</h1>
  <div class="grid2">
  <div class="panel"><h2>Un projet bénévole</h2>
    <p style="margin:0">${esc(SITE.nom)} est un site <strong>personnel, gratuit et sans publicité</strong>, lancé bénévolement pour rendre les informations publiques sur les volontaires internationaux plus faciles à trouver et à comprendre.</p>
    <p style="margin:0">J’ai consacré quelques soirées pour développer le site avec mon ami Claude. Claude n’a pas besoin de cafés, mais moi ça me ferait plaisir.</p>
    <p style="margin:0">Un petit don aide à payer l’hébergement. Il est <strong>entièrement facultatif</strong> : le site reste gratuit et identique pour tout le monde, que vous donniez ou non.</p>
    ${DON_URL?`<div><a class="btn" href="${esc(DON_URL)}" target="_blank" rel="noopener noreferrer">Faire un don sur Liberapay ↗</a></div>`:''}
    <p class="small muted" style="margin:0">Liberapay est une plateforme de dons gérée par une association à but non lucratif. Le paiement se fait sur son site : ${esc(SITE.nom)} ne voit ni ne conserve aucune information de paiement.</p></div>
  <div class="panel"><h2>Coût de l’hébergement depuis le début</h2>
    <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:baseline">
      <div><div class="num" style="font-size:2rem;font-weight:700;line-height:1.1">${m2(totSvCad)} $ CA</div><span class="small muted">serveur</span></div>
      <div><div class="num" style="font-size:2rem;font-weight:700;line-height:1.1">${m2(totDnUsd)} $ US</div><span class="small muted">nom de domaine</span></div></div>
    <p class="small muted" style="margin:0">Du ${fmtDay(HEBERG.debut)} (début de l’hébergement) au ${fmtDay(now.toISOString().slice(0,10))} (UTC) : ${mois} mois de serveur et ${ans} an${ans>1?'s':''} de nom de domaine. Le total augmente au début de chaque nouveau mois de serveur (et de chaque nouvelle année de domaine).</p>
  </div></div>
  <div class="panel"><h2>Détail des coûts</h2>
    <div class="tscroll"><table class="list"><thead><tr><th>Poste</th><th>Prix</th><th>Périodes entamées</th><th>Total</th></tr></thead><tbody>
      <tr><td>${sv.nom}</td><td class="num">${m2(sv.ht)} $ CA / mois hors taxes<br><span class="small muted">${m2(svTTC)} $ CA avec TPS et TVQ</span></td><td class="num">${mois} mois</td><td class="num">${m2(totSvCad)} $ CA</td></tr>
      <tr><td>${dn.nom}</td><td class="num">${m2(dn.ht)} $ US / an</td><td class="num">${ans} an${ans>1?'s':''}</td><td class="num">${m2(totDnUsd)} $ US</td></tr>
      <tr><td>Code, tests automatiques, API Légifrance</td><td colspan="3" class="muted">gratuits</td></tr>
    </tbody></table></div>
    <p class="small muted" style="margin:0">Prix réellement payés (factures), dans la devise où ils sont facturés. Chaque mois de serveur et chaque année de domaine commencés sont comptés en entier, comme ils sont facturés.</p></div>
  </section>`; };
V.legal = ()=>`<section class="view"><h1>Mentions légales &amp; contact</h1>
  <div class="grid2">
  <div class="panel"><h2>Éditeur</h2><ul style="margin:0;padding-left:18px;display:grid;gap:4px">
    <li>Site <strong>personnel, non commercial</strong> et open source, édité par un particulier.</li>
    <li><strong>Identité non publiée</strong> : l'éditeur ne souhaite pas qu'une quelconque organisation puisse l'identifier par ce site. Comme la loi le permet à un éditeur non professionnel (art. 6-III-2 de la LCEN), <strong>son identité a été communiquée à l'hébergeur</strong>.</li>
    <li><strong>Directeur de la publication</strong> : l'éditeur du site.</li>
    <li><strong>Contact</strong> : formulaire ci-dessous (aucune adresse email publiée).</li></ul></div>
  <div class="panel"><h2>Hébergeur</h2><ul style="margin:0;padding-left:18px;display:grid;gap:4px">
    ${SITE.hebergeur?[`<li><strong>${esc(SITE.hebergeur.nom)}</strong></li>`,`<li>${esc(SITE.hebergeur.adresse)}</li>`,
      SITE.hebergeur.telephone?`<li>Téléphone : ${esc(SITE.hebergeur.telephone)}</li>`:'',SITE.hebergeur.lieu?`<li>${esc(SITE.hebergeur.lieu)}</li>`:'',
      SITE.hebergeur.lien?`<li><a href="${esc(SITE.hebergeur.lien)}" target="_blank" rel="noopener">Mentions légales de l'hébergeur</a></li>`:''].join(''):'<li class="muted">Hébergeur non renseigné.</li>'}</ul></div></div>
  <div class="grid2">
  <div class="panel"><h2>Site indépendant</h2><ul style="margin:0;padding-left:18px;display:grid;gap:4px">
    <li><strong>Aucun lien</strong> avec Business France, le ministère de l'Europe et des Affaires étrangères ou toute autre administration.</li>
    <li>Les informations sont données <strong>à titre indicatif</strong> : seuls les textes publiés au Journal officiel font foi.</li>
    <li>Le site ne donne <strong>aucun conseil financier</strong> ni juridique.</li>
    <li>Une erreur ? Signalez-la via le formulaire, avec le numéro de version en bas de page.</li></ul></div>
  <div class="panel"><h2>Sources et licences</h2><ul style="margin:0;padding-left:18px;display:grid;gap:4px">
    <li><strong>Journal officiel</strong> (DILA, Légifrance) : <a href="https://www.etalab.gouv.fr/licence-ouverte-open-licence/" target="_blank" rel="noopener">Licence Ouverte 2.0</a></li>
    <li><strong>Taux de change</strong> : Banque centrale européenne (réutilisation libre, source citée) ; complément Frankfurter</li>
    <li><strong>Indices des prix</strong> : Statistique Canada (Licence du gouvernement ouvert — Statistique Canada) ; Fonds monétaire international et instituts statistiques nationaux ou régionaux (données publiques, source citée : <a href="/villes-cout-de-la-vie">liste</a>)</li>
    <li><strong>Code du site</strong> : logiciel libre, licence MIT</li>
    <li>Détail des sources et des calculs : <a href="/methodologie">Méthodologie et sources</a></li></ul></div></div>
  <div class="panel"><h2>Données personnelles</h2><ul style="margin:0;padding-left:18px"><li>Aucune donnée vendue ni utilisée à des fins publicitaires. Tout est expliqué dans la page <a href="/confidentialite">Confidentialité</a>.</li></ul></div>
  <div class="panel"><h2>Contact</h2>
  <form class="card" id="contact" novalidate><div class="field"><label for="cmail">Votre email (facultatif)</label><input type="email" id="cmail" maxlength="254" autocomplete="email" placeholder="pour recevoir une réponse"><span class="small muted">Utilisé seulement pour vous répondre, jamais affiché ni partagé ; supprimé 60 jours après.</span></div><div class="field"><label for="cmsg">Votre message</label><textarea id="cmsg" rows="4" style="background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:8px" maxlength="2500"></textarea><span class="small muted" id="ccount" style="justify-self:end">0 / 2500 caractères</span></div>
  <div class="field"><label>Vérification anti-robot</label>${captcha('ccap')}</div>
  <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><button class="btn" type="submit">Envoyer</button><span class="small muted">Un message toutes les 12 heures. Messages effacés après 60 jours.</span></div></form></div></section>`;
V.confidentialite = ()=>{ let off=false; try{ off=localStorage.getItem('noStats')==='1'; }catch(e){}
  return `<section class="view"><h1>Confidentialité</h1>
  <div class="grid2">
  <div class="panel"><h2>En bref</h2><ul style="margin:0;padding-left:18px;display:grid;gap:4px">
    <li><strong>Pas de compte</strong>, pas de publicité, pas de traceur publicitaire.</li>
    <li><strong>Aucune donnée vendue</strong> ni partagée avec un tiers.</li>
    <li>Les montants affichés viennent uniquement de <strong>données publiques</strong>.</li>
    <li>On ne garde que le nécessaire pour protéger le site, empêcher les abus et mesurer sa fréquentation.</li></ul></div>
  <div class="panel"><h2>Où sont les données</h2><ul style="margin:0;padding-left:18px;display:grid;gap:4px">
    <li>Sur un serveur situé <strong>au Canada</strong>, géré par l'éditeur du site.</li>
    <li>Aucune donnée n'est confiée à un service tiers.</li>
    <li>Données protégées et sauvegardées de façon sécurisée.</li></ul></div></div>
  <div class="panel"><h2>Ce que nous enregistrons</h2>
    <div class="tscroll"><table class="list atab"><thead><tr><th>Donnée</th><th>Pourquoi</th><th>Durée</th></tr></thead><tbody>
      <tr><td><strong>Données de protection</strong><br><span class="small muted">cookie technique et informations techniques rendues illisibles</span></td><td>Empêcher les votes multiples, les robots et les abus</td><td>30 jours</td></tr>
      <tr><td><strong>Mesure d'audience</strong><br><span class="small muted">aucun cookie : un identifiant anonyme est calculé à partir d'informations techniques brouillées (adresse IP et navigateur, qui ne sont pas conservées) et change chaque mois ; seul le réseau d'origine est gardé, tronqué (ex. 52.71.0.0 : il indique le fournisseur d'accès, pas la personne) ; pour la provenance, seul le nom du site d'où vous venez est noté (ex. google.com), jamais l'adresse de la page ni vos recherches</span></td><td>Statistiques de fréquentation : pages vues, nouveaux visiteurs et visiteurs qui reviennent dans le mois</td><td>Statistiques : 25 mois</td></tr>
      <tr><td><strong>Votes et propositions</strong></td><td>Afficher les votes et l'historique des valeurs</td><td>Conservés, sans lien avec vous après 30 jours</td></tr>
      <tr><td><strong>Questionnaire Témoignages</strong><br><span class="small muted">vos réponses, sans nom ni e-mail ; pour limiter à une réponse par personne, un cookie technique et une empreinte illisible de votre connexion</span></td><td>Statistiques par pays et par zone (affichées à partir de 5 réponses), témoignage publié avec votre accord</td><td>Réponses conservées ; cookie et empreinte : 6 mois</td></tr>
      <tr><td><strong>Message de contact</strong> (et votre email si vous le donnez)</td><td>Vous répondre</td><td>60 jours</td></tr>
      <tr><td><strong>Journaux de sécurité</strong></td><td>Détecter les attaques et corriger les erreurs</td><td>30 jours</td></tr>
    </tbody></table></div>
    <ul class="small muted" style="margin:0;padding-left:18px"><li>Ces données ne servent qu'à ces usages : jamais à de la publicité, jamais revendues, jamais croisées avec d'autres sources.</li><li>Les statistiques sont consultées sous forme de totaux.</li></ul></div>
  <div class="grid2">
  <div class="panel" id="optout"><h2>Mesure d'audience : votre choix</h2><ul style="margin:0;padding-left:18px;display:grid;gap:4px">
    <li>Vous pouvez refuser la mesure d'audience à tout moment : le site fonctionne de la même façon.</li>
    <li>Le signal « ne pas suivre » de votre navigateur est respecté.</li></ul>
    <p style="margin:0"><strong>État actuel :</strong> ${off?'<span class="pill">mesure d’audience refusée</span>':'<span class="pill ok">mesure d’audience acceptée</span>'}</p>
    <div><button class="btn ghost" type="button" id="toggleStats">${off?'Accepter la mesure d’audience':'Refuser la mesure d’audience'}</button></div></div>
  <div class="panel"><h2>Vos droits</h2><ul style="margin:0;padding-left:18px;display:grid;gap:4px">
    <li><strong>Accès, correction, effacement, opposition</strong> : via le <a href="/mentions-legales">formulaire de contact</a>.</li>
    <li>Effacer vos cookies coupe le lien avec vos votes et vos visites.</li>
    <li><strong>Responsable</strong> de la protection des renseignements personnels : l'éditeur du site, joignable par le formulaire de contact.</li>
    <li>Lois respectées : <strong>Loi 25</strong> (Québec), loi canadienne (LPRPDE) et <strong>RGPD</strong> pour les visiteurs en Europe.</li>
    <li>Réclamation possible auprès de la Commission d'accès à l'information du Québec ou, en Europe, de la CNIL.</li></ul></div></div>
  <p class="small muted" style="margin:0">Page mise à jour le 28/11/2026 · version 1.2.0 du site.</p></section>`; };

/* ---------- Barre d'état du module : fraîcheur des données ---------- */
const fmtDay = d => { const [y,m,dd]=d.split('-'); return `${dd}/${m}/${y}`; };
// Dernier arrêté trimestriel importé (si celui d'oct. n'est pas encore publié : celui de juil.)
let ARRETES = {cur:null, prev:null};   // derniers arrêtés trimestriels, fixés au chargement
const lastArrete = ()=> st.noJO ? ARRETES.prev : ARRETES.cur;
function quarterStart(m){ const mm=+m.slice(5); return m.slice(0,5)+String(Math.floor((mm-1)/3)*3+1).padStart(2,'0'); }
function statusBar(){
  const z=st.zone, rows=seriesFor(z); if(!rows) return '';
  const today=new Date(), todayS=today.toISOString().slice(0,10);
  const qs=quarterStart(CURRENT_MONTH);
  const qRow=rows.find(r=>r.m===qs);
  const missing = st.alert || !qRow || qRow.total==null;                       // valeur du trimestre en cours absente
  const lastValQ = missing ? quarterStart([...rows].reverse().find(r=>r.m<qs&&r.total!=null).m) : qs;
  const dev=rows.at(-1).dev, euro=dev==='EUR';
  // Mis à jour dynamiquement : en cas de panne d'une source, la dernière valeur réellement récupérée est affichée, en rouge
  const fxLast=[...rows].reverse().find(r=>r.fx!=null);
  const mPrev=H.months.at(-2);
  const fxOff=[...rows].reverse().find(r=>r.fx!=null&&!r.fxProv);                // dernière moyenne mensuelle officielle
  const fxMiss=rows.filter(r=>r.fx==null&&r.m<=CURRENT_MONTH&&(!fxOff||r.m>fxOff.m)).map(r=>r.m);
  const fxLate=!euro && fxMiss.length>0;
  // Valeur + période de la moyenne (mois en cours : du 1er au dernier cours publié)
  const fxPeriod = r => r.fxProv ? `moyenne ${provRange()}` : `moyenne ${deM(r.m)}`;
  const fxTxt = euro ? 'Zone euro : pas de conversion'
    : !fxLast ? 'Non disponible'
    : `1 € = ${fmt(fxLast.fx,4)} ${curLabel(dev)} · ${fxPeriod(fxLast)}${fxLate?` — ⚠ ${fxMiss.map(m=>m===CURRENT_MONTH?'cours de '+mlabel(m)+' non récupérés':'moyenne '+deM(m)+' non récupérée').join(', ')}`:''}`;
  const cc=cpiInfo(z), cl=cc?{m:cc.last,pub:cc.pub}:null, cw=cpiWarnings(z);
  const cpiLastRow=[...rows].reverse().find(r=>r.cpi!=null);
  const cpiMiss=rows.filter(r=>r.cpi==null&&cpiLastRow&&r.m>cpiLastRow.m&&cpiKind(r.m)==='miss').map(r=>r.m);
  const cpiLate=!!cl && (cpiMiss.length>0||nbMois(cc.last,H.months.at(-2))>=CPI_RETARD);
  const cpiTxt = !cl ? 'Non disponible pour cette zone'
    : cpiLate&&cpiMiss.length ? `${mlabel(cpiLastRow.m)} (${esc(cc.l)}) — ⚠ ${cpiMiss.map(m=>'indice '+deM(m)+' non récupéré').join(', ')}`
    : `${mlabel(cl.m)} · collecté le ${fmtDay(cl.pub)} (${esc(cc.l)}, ${esc(cc.src.nom)})${cw.length?' — ⚠ '+cw.map(esc).join(' · '):''}`;
  // Barre compacte : une pastille par donnée (point vert = à jour, orange = valeur communautaire, rouge = manquante) ;
  // le texte complet est dans l'infobulle de chaque pastille, et tout le détail sous « Détails »
  const indSt = missing?'bad':qRow?.community?'mid':'ok';
  const indTip = missing?`L'indemnité du ${d1(qs)} manque${st.noJO?' (arrêté pas encore publié)':''}. Montant affiché : celui du ${d1(lastValQ)}. <a href="/proposer">Proposez-la</a>`
    : qRow?.community?`Arrêté du ${d1(qs)} pas encore publié : valeur communautaire validée par un admin. <a href="/proposer">Voir les votes</a>`
    : `Indemnité en vigueur depuis le ${d1(lastValQ)} (dernier arrêté).`;
  const pill=(k,v,s,tipHtml)=>`<span class="sp ${s}"><span class="dot" aria-hidden="true"></span><span class="k">${k}</span> <strong>${v}</strong>${tipHtml?tip(tipHtml):''}</span>`;
  // Date de référence du site : temps universel (UTC) ; la date de l'appareil du visiteur est indiquée quand elle diffère
  const p2=n=>String(n).padStart(2,'0'), localS=`${today.getFullYear()}-${p2(today.getMonth()+1)}-${p2(today.getDate())}`;
  let tz=''; try{ tz=Intl.DateTimeFormat().resolvedOptions().timeZone||''; }catch(e){}
  const ville=tz.split('/').pop().replace(/_/g,' ');
  const todayHtml=`${fmtDay(todayS)} UTC`+(localS!==todayS?` <span class="muted small">· ${fmtDay(localS)} chez vous</span>`:'');
  const todayTip=`Date en <strong>temps universel (UTC)</strong> : c'est la référence de toutes les dates du site (valeurs, collectes, journaux). Il est ${p2(today.getUTCHours())} h ${p2(today.getUTCMinutes())} UTC.<br>Chez vous${ville?` (${esc(ville)})`:''} : ${today.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}, ${p2(today.getHours())} h ${p2(today.getMinutes())} (heure de votre appareil).`;
  const bar = `<div class="sbar" role="status">
    ${pill('Aujourd\'hui',todayHtml,'none',todayTip)}
    ${pill('Indemnité',d1(lastValQ),indSt,indTip)}
    ${euro?pill('Change','zone euro','none',''):pill(`Taux ${dev}`,fxLast?fmt(fxLast.fx,4):'—',fxLate?'bad':'ok',fxTxt)}
    ${cl&&cpiLastRow?pill('Indice coût de la vie · '+esc(cc.l),mlabel(cpiLastRow.m),cpiLate?'bad':cw.length?'mid':'ok',cpiTxt):pill('Indice coût de la vie','non suivi pour cette zone','none','Coût de la vie non disponible pour cette zone.')}
    <button type="button" class="link" id="sbToggle" aria-expanded="${!!st.sbOpen}">${st.sbOpen?'Masquer':'Détails'}</button></div>`;
  if(!st.sbOpen) return bar;
  // Détail : indemnité (tableau), chaque devise (dernier cours au jour près + valeur), chaque indice de ville (valeur)
  const curOrder=[dev,'USD','GBP','CAD',...Object.keys(H.fx).sort()].filter((c,i,a)=>c&&c!=='EUR'&&H.fx[c]&&a.indexOf(c)===i);
  const iCur=H.months.indexOf(CURRENT_MONTH), LF=id=>`https://www.legifrance.gouv.fr/jorf/id/${id}`;
  const fxRows=curOrder.map(c=>{
    const arr=H.fx[c], src=c==='CAD'||H.fxSrc[c]==='BCE'?'BCE':'Frankfurter';
    let lo=null; for(let i=iCur-1;i>=0;i--) if(arr[i]!=null){lo=i;break;}
    const fail = st.fail, hasCur = arr[iCur]!=null && !fail;
    const day = hasCur ? fmtDay(H.prov.to) : fail ? `<span class="late">⚠ aucun cours depuis le 01/${CURRENT_MONTH.slice(5)}/${CURRENT_MONTH.slice(0,4)}</span>` : '<span class="muted">moyenne mensuelle seulement</span>';
    const v = hasCur ? arr[iCur] : (lo!=null?arr[lo]:null), per = hasCur ? provRange() : (lo!=null?'moyenne '+deM(H.months[lo]):'—');
    return `<tr class="${c===dev?'cur':''}"><td>${c}${c===dev?' <span class="small muted">(zone choisie)</span>':''}</td><td>${day}</td><td class="r num">${v==null?'—':fmt(v,4)}</td><td class="small">${per}</td><td>${src}</td></tr>`; }).join('');
  // Indice de la zone choisie (le détail de toutes les zones est sur la page « Indice utilisé pour chaque zone »)
  const cpiRows = !cc ? '<tr><td colspan="5" class="muted">Pas d’indice du coût de la vie pour cette zone.</td></tr>' : (()=>{
    const lr=cpiLastRow, miss=lr&&lr.m<cc.last, nx=(()=>{const [y,m]=cc.last.split('-').map(Number); return m===12?`${y+1}-01`:`${y}-${String(m+1).padStart(2,'0')}`})();
    return `<tr class="cur"><td>${esc(cc.l)}<br><span class="small muted">${esc(cc.src.nom)}</span></td><td class="${miss?'late':''}">${lr?mlabel(lr.m):'—'}${miss?' — ⚠ non récupéré':''}</td><td class="r num">${lr?fmt(lr.cpi,lr.cpi<1e4?1:0):'—'}<br><span class="small muted">${esc(cc.b)}</span></td><td>${fmtDay(cc.pub)}</td><td>${cw.length?'<span class="late small">⚠ '+cw.map(esc).join(' · ')+'</span>':mlabel(nx)}</td></tr>`; })();
  // Indemnité de la zone choisie : part géographique (dernier arrêté) et part fixe (décrets), dates et liens
  const la=lastArrete(), cr=[...rows].reverse().find(r=>r.total!=null), nextQ=(()=>{const [y,m]=qs.split('-').map(Number); return m===10?`${y+1}-01`:`${y}-${String(m+3).padStart(2,'0')}`})();
  const indRows = `
    <tr class="cur"><td><strong>Part géographique</strong>${cr?.community?' <span class="pill mid">communauté</span>':''}</td><td class="r num">${cr?fmt(cr.geo)+' €':'—'}</td><td>${cr?.community?d1(qs):fmtDay(la.effet)}</td><td>${cr?.community?'—':fmtDay(la.publi)}</td><td>${cr?.community?'<a href="/proposer">valeur communautaire (voir les votes)</a>':`<a href="${LF(la.id)}" target="_blank" rel="noopener">arrêté du ${fmtDay(la.signe)}</a>`}</td></tr>
    <tr><td><strong>Part fixe</strong></td><td class="r num">${fmt(fixeAt(CURRENT_MONTH))} €</td><td>01/01/2024</td><td>—</td><td>${fixeLinks(CURRENT_MONTH,true)}</td></tr>
    <tr><td><strong>Total</strong></td><td class="r num"><strong>${cr?fmt(cr.total)+' €':'—'}</strong></td><td colspan="3" class="small muted">${esc(zoneLabel(z))} · ${st.mode.toUpperCase()}</td></tr>
    ${st.noJO?`<tr><td class="late">⚠ Arrêté du ${d1(qs)}</td><td class="late" colspan="4">pas encore publié au Journal officiel (vérifié chaque jour)</td></tr>`:''}
    <tr><td>Prochain arrêté</td><td class="r muted">—</td><td>${d1(st.noJO?qs:nextQ)}</td><td class="small muted">attendu 2 à 3 semaines avant</td><td class="small muted">Journal officiel</td></tr>`;
  return bar + `<div class="sbdetail">
    <div><h3>Indemnité</h3>
      <div class="tscroll"><table class="list"><thead><tr><th></th><th class="r">Montant</th><th>En vigueur le</th><th>Publié le</th><th>Source</th></tr></thead><tbody>${indRows}</tbody></table></div></div>
    <div><h3>Taux de change (${curOrder.length} devises)</h3>
      <div class="tscroll" style="max-height:260px;overflow-y:auto"><table class="list"><thead><tr><th>Devise</th><th>Dernier cours récupéré</th><th class="r">1 € =</th><th>Moyenne utilisée</th><th>Source</th></tr></thead><tbody>${fxRows}</tbody></table></div></div>
    <div><h3>Indice du coût de la vie (zone choisie) · <a href="/villes-cout-de-la-vie" class="small">toutes les zones</a></h3>
      <div class="tscroll"><table class="list"><thead><tr><th>Indice</th><th>Dernier indice</th><th class="r">Valeur</th><th>Collecté le</th><th>Prochain attendu</th></tr></thead><tbody>${cpiRows}</tbody></table></div></div></div>`;
}
document.addEventListener('click',e=>{ if(e.target.closest('#sbToggle')){ st.sbOpen=!st.sbOpen; $('#statusbar').innerHTML=statusBar(); } });

/* ---------- Rendu & événements ---------- */
/* Blocage complet du site (48 h) après plusieurs connexions admin échouées depuis la même connexion.
   Sur le vrai site, c'est le serveur qui renvoie uniquement cette page (code 403 + en-tête Retry-After) pour toute adresse. */
const BLOCK_AFTER=5;   // maquette ; en production, seuil et fenêtre sont des réglages secrets du serveur
function showBlock(){
  $('#blocked')?.remove(); const d=document.createElement('div'); d.id='blocked'; d.setAttribute('role','alertdialog'); d.setAttribute('aria-labelledby','blkT');
  const end=new Date(st.blockedUntil), p=n=>String(n).padStart(2,'0');
  d.innerHTML=`<div class="blkbox"><div style="font-size:2rem" aria-hidden="true">⛔</div><h1 id="blkT" style="margin:0">Accès bloqué pendant 48 heures</h1>
    <p style="margin:0">Trop de tentatives de connexion échouées ont été détectées depuis votre appareil. Pour protéger le site, son accès est bloqué.</p>
    <p class="eyebrow" style="margin:8px 0 0">Fin du blocage dans</p><div id="blkC" class="num" style="font-size:2.2rem;font-weight:800" aria-live="off">—</div>
    <p class="small muted" style="margin:0">Le ${p(end.getDate())}/${p(end.getMonth()+1)}/${end.getFullYear()} à ${p(end.getHours())}:${p(end.getMinutes())} (heure de votre appareil).</p>
    <ul class="small muted" style="margin:6px 0 0;padding-left:18px;text-align:left"><li>Ce délai ne peut pas être raccourci.</li></ul></div>`;
  document.body.appendChild(d);
  const tick=()=>{ const ms=st.blockedUntil-Date.now(), c=$('#blkC'); if(!c) return clearInterval(iv); if(ms<=0){ d.remove(); return clearInterval(iv); }
    const t=Math.floor(ms/1000); c.textContent=`${Math.floor(t/3600)} h ${p(Math.floor(t%3600/60))} min ${p(t%60)} s`; };
  tick(); const iv=setInterval(tick,1000);
}

/* ---------- Mesure d'audience : page vue à chaque page (navigation en #…), et actions importantes ---------- */
const PAGE_NOMS={accueil:'Accueil', fiches:'Fiche pays · Tous les pays', fiche:'Fiche pays', roadmap:'Nouveautés et feuille de route', remuneration:'Pouvoir d’achat VI · Vue d’ensemble', historique:'Pouvoir d’achat VI · Historique',
  pays:'Pouvoir d’achat VI · Grille des indemnités', comparaison:'Pouvoir d’achat VI · Comparaison entre pays', proposer:'Pouvoir d’achat VI · Proposer une valeur',
  methodo:'Pouvoir d’achat VI · Méthodologie', indices:'Pouvoir d’achat VI · Méthodologie',
  epargne:'Épargne en VI · Simulateur', 'epargne-pays':'Épargne en VI · Comparaison entre pays', 'epargne-methodo':'Épargne en VI · Méthodologie',
  temoignages:'Témoignages de VI · Monde', 'temoignages-pays':'Témoignages de VI · Par pays', 'temoignages-repondre':'Témoignages de VI · Questionnaire', legal:'Mentions légales', confidentialite:'Confidentialité', dons:'Dons pour l’hébergement'};
let statsFile=[], statsPret=false, statsDerniere='';
function statsRefus(){ try{ return localStorage.getItem('noStats')==='1'; }catch(e){ return false; } }
function statsCharger(){
  const c=window.SITE_STATS; if(!c||!c.websiteId||statsRefus()||document.getElementById('umami-js')) return;
  const s=document.createElement('script'); s.id='umami-js'; s.defer=true; s.src=c.hostUrl+'/script.js';
  s.dataset.websiteId=c.websiteId; s.dataset.hostUrl=location.origin+c.hostUrl; s.dataset.autoPageview='false'; s.dataset.excludeSearch='true'; s.dataset.excludeHash='true';
  // Réseau d'origine tronqué (ex. 52.71.0.0 : indique le fournisseur — Amazon, Google, un FAI —, jamais la personne),
  // attaché à la visite dans Umami (onglet Sessions) pour distinguer robots et humains
  s.onload=()=>{ statsPret=true; if(c.reseau){ try{ window.umami.identify({'réseau':c.reseau}); }catch(e){} } statsFile.splice(0).forEach(f=>f()); };
  document.head.appendChild(s);
}
function statsEnvoyer(f){ if(!window.SITE_STATS||statsRefus()) return; if(statsPret&&window.umami) f(); else { statsFile.push(f); statsCharger(); } }
// Étiquette utm_source du lien d'arrivée (ex. ?utm_source=linkedin), nettoyée ; envoyée une seule fois, avec la première page vue
let statsUtm=null; try{ const u=new URLSearchParams(location.search).get('utm_source'); if(u) statsUtm=u.toLowerCase().replace(/[^a-z0-9._-]/g,'').slice(0,40)||null; }catch(e){}
function statsSource(p){
  // Site d'origine : seulement son domaine (jamais l'adresse complète ni les mots recherchés)
  try{ p.referrer=p.referrer?new URL(p.referrer).origin+'/':''; }catch(e){ p.referrer=''; }
  if(statsUtm){ p.url+=(p.url.includes('?')?'&':'?')+'utm_source='+encodeURIComponent(statsUtm); statsUtm=null; }
  return p;
}
function trackPage(view){
  if(view==='fiche'){ const o=fichePaysListe().find(x=>x.slug===st.fichePays); if(!o||statsDerniere==='fiche/'+o.slug) return; statsDerniere='fiche/'+o.slug;
    statsEnvoyer(()=>window.umami.track(p=>statsSource({...p, url:ficheUrl(o.slug), title:'Fiche pays · '+o.nom}))); return; }
  if(view.startsWith('admin')||statsDerniere===view) return; statsDerniere=view;   // l'espace admin n'est jamais compté
  const t=PAGE_NOMS[view]||view; statsEnvoyer(()=>window.umami.track(p=>statsSource({...p, url:ROUTES[view]||'/'+view, title:t})));
}
function trackEvent(nom,data){ if(location.hash.startsWith('#admin')) return; statsEnvoyer(()=>window.umami.track(nom,data||{})); }
/* Comportement humain : temps passé page visible + au moins une interaction (clic, touche, défilement, toucher).
   Envoie « Visiteur actif · 30 s » puis « Visiteur actif · 3 min » (une fois chacun par visite). Un robot charge la page
   et repart aussitôt, sans interaction : ces actions permettent de distinguer les visites humaines dans Umami, et
   allongent la durée de visite mesurée (calculée entre la première et la dernière action d'une visite). */
const ACTIF_PALIERS=[[30,'Visiteur actif · 30 s'],[180,'Visiteur actif · 3 min']];
let actifSec=0, actifInter=false, actifEnvoyes=0;
if(window.SITE_STATS){
  ['pointerdown','keydown','scroll','touchstart'].forEach(ev=>addEventListener(ev,()=>{ actifInter=true; },{passive:true}));
  setInterval(()=>{ if(document.visibilityState!=='visible') return; actifSec+=5;
    while(actifInter && actifEnvoyes<ACTIF_PALIERS.length && actifSec>=ACTIF_PALIERS[actifEnvoyes][0]){ trackEvent(ACTIF_PALIERS[actifEnvoyes][1]); actifEnvoyes++; } },5000);
}
/* ===================== Module Épargne en VI ===================== */
// Dépenses estimées par pays (outils/epargne_donnees.py → epargne.json) : base France INSEE × niveau des prix Banque mondiale.
// Le site les met à jour avec l'inflation et le taux de change de chaque zone. Les montants saisis par le visiteur restent
// en mémoire de la page (st.ep) : jamais envoyés, jamais enregistrés.
const EP_URL='/epargne.json';
const EP_CATS=[['log','Logement','loyer, charges, eau, énergie'],['ali','Alimentation','courses, boissons'],['tra','Transports','transports en commun, carburant, taxis'],
  ['tel','Téléphone et internet',''],['res','Restaurants et sorties','repas dehors, cafés'],['div','Loisirs, habillement et divers','loisirs, vêtements, équipement, hygiène, assurances']];
const EP_COL=['#1f77b4','#ff7f0e','#9467bd','#17becf','#e377c2','#8c564b'];
let EP=null;
fetch(EP_URL).then(r=>r.json()).then(j=>{ EP=j; st.epEst=null; if(String(st.vue||'').startsWith('epargne')) render(); }).catch(()=>{});
const epNum=s=>{ const v=parseFloat(String(s??'').replace(/[\s\u00a0\u202f]/g,'').replace(',','.')); return isFinite(v)&&v>=0?v:0; };
const epMoy=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const epArr=x=>{ const p=x>=10000?100:x>=1000?10:x>=100?5:1; return Math.round(x/p)*p; };
const ep0=x=>fmt(x,0);
const epLoading=t=>`<section class="view"><h1>${t}</h1><p class="muted">Chargement des estimations…</p></section>`;
// Dernière indemnité connue d'une zone (jusqu'au mois en cours)
function epRow(Z){ const ms=cmpMonths(); for(let i=ms.length-1;i>=Math.max(0,ms.length-6);i--){ const r=Z.by[ms[i]]; if(r&&r.total!=null) return r; } return null; }   // zones supprimées des arrêtés : ignorées
function epFx(dev){ if(dev==='EUR') return {fx:1,m:CURRENT_MONTH}; const a=H.fx[dev]; if(!a) return null;
  for(let i=H.months.length-1;i>=0;i--) if(H.months[i]<=CURRENT_MONTH&&a[i]!=null) return {fx:a[i],m:H.months[i]}; return null; }
// Estimation de chaque zone, en euros d'aujourd'hui
// Dépenses saisies par l'admin : {zone:{poste:{m,v,src,at}}} ; v = euros par mois valables au mois m, puis inflation et change
st.epMan=st.epMan||{};
function epManLoad(){ getJson(st.admin?'/api/admin/epargne':'/api/epargne').then(d=>{ const M={}; (d.saisies||[]).forEach(x=>((M[x.z]??={})[x.poste]={m:x.m,v:x.v,src:x.src,at:x.at})); st.epMan=M; render(); }).catch(()=>{}); }
function epManSet(z,c,o){ const M={...st.epMan}; M[z]={...(M[z]||{})}; if(o) M[z][c]=o; else delete M[z][c]; if(!Object.keys(M[z]).length) delete M[z]; st.epMan=M; }
function epManSave(z,c,o){ apiPost('/api/admin/epargne',o?{z,poste:c,m:o.m,v:o.v,src:o.src}:{z,poste:c,retirer:true}).then(r=>{ if(r.blocked) return blockNow(r.until);
  if(!r.ok){ toast('Refusé : '+(r.error||'erreur')+'.'); return; } toast(o?'Dépense enregistrée.':'Saisie retirée : retour à l’estimation automatique.'); epManLoad(); }).catch(()=>toast('Pas de réponse du serveur.')); }
function epEstimates(){
  if(!EP||!H) return {}; const key=st.mode+'|'+CURRENT_MONTH; if(st.epEst&&st.epEst.key===key&&st.epEst.H===H&&st.epEst.EP===EP&&st.epEst.cmp===cmpData()&&st.epEst.man===st.epMan) return st.epEst.v;
  const zs=cmpData().zones, rows={}, geoPays={};
  zs.forEach(Z=>{ const r=epRow(Z); rows[Z.z]=r; if(r&&r.total!=null) (geoPays[Z.pays]??=[]).push(r.total); });
  const v={}, ms=cmpMonths();
  zs.forEach(Z=>{
    const P=EP.pays[Z.pays], r=rows[Z.z]; if(!P||!r) return;
    const an=String(P.an), dev=r.dev, cf=cpiOfMonth(P.ipc||Z.z), mAn=ms.filter(m=>m.startsWith(an+'-'));
    const cb=epMoy(mAn.map(cf).filter(x=>x!=null));
    let cn=null, cm=null; for(let i=ms.length-1;i>=0;i--){ const x=cf(ms[i]); if(x!=null){ cn=x; cm=ms[i]; break; } }
    const fxa=dev==='EUR'?1:epMoy(mAn.map(m=>H.fx[dev]?.[H.months.indexOf(m)]).filter(x=>x!=null)), fn=epFx(dev);
    let roll=null, why='';
    if(cb==null||cn==null) why=`indice des prix de ${an} indisponible`;
    else if(fxa==null||!fn) why=`taux de change de ${an} indisponible`;
    else { roll=(cn/cb)*(fxa/fn.fx); if(!(roll>0.4&&roll<2.5)){ why=`évolution des prix et du change depuis ${an} trop forte pour être fiable`; roll=null; } }
    // Villes d'un même pays : écart entre leurs indemnités officielles (totales), autour de la moyenne du pays
    const g=geoPays[Z.pays]||[], city=g.length>1?r.total/epMoy(g):1;
    const k=(roll??1)*city, e={}; EP_CATS.forEach(([c])=>e[c]=P.e[c]*k);
    // Postes saisis par l'admin : montant du mois saisi, mis à jour avec l'indice des prix et le change de la zone (sans écart entre villes)
    const auto={...e}, man={}, fxOf=m=>dev==='EUR'?1:(H.fx[dev]?.[H.months.indexOf(m)]??null);
    Object.entries(st.epMan?.[Z.z]||{}).forEach(([c,o])=>{ const b=cf(o.m), fb=fxOf(o.m);
      let kk=null; if(b!=null&&cn!=null&&fb!=null&&fn){ kk=(cn/b)*(fb/fn.fx); if(!(kk>0.4&&kk<2.5)) kk=null; }
      man[c]={...o, now:o.v*(kk??1), k:kk}; e[c]=man[c].now; });
    v[Z.z]={z:Z.z, pays:Z.pays, e, auto, man, tot:EP_CATS.reduce((s,[c])=>s+e[c],0), an:P.an, prec:P.prec, voisin:P.voisin, roll, why, city, cm, dev,
      fx:fn?.fx??null, fxM:fn?.m, ind:r.total, geo:r.geo, m:r.m};
  });
  st.epEst={key,v,H,EP,cmp:cmpData(),man:st.epMan}; return v;
}
// Dépenses d'une zone mois par mois (euros), par poste : estimation automatique, puis saisie admin à partir de son mois
function epSerie(z){ const E=epEstimates()[z]; if(!E) return null; const P=EP.pays[E.pays], cf=cpiOfMonth(P.ipc||z), ms=cmpMonths(), an=String(P.an);
  const fxm=m=>E.dev==='EUR'?1:(H.fx[E.dev]?.[H.months.indexOf(m)]??null);
  const mAn=ms.filter(m=>m.startsWith(an+'-')), cb=epMoy(mAn.map(cf).filter(x=>x!=null)), fxa=epMoy(mAn.map(fxm).filter(x=>x!=null));
  const debut=[an+'-01',...Object.values(E.man).map(o=>o.m)].sort()[0], list=ms.filter(m=>m>=debut), c={};
  EP_CATS.forEach(([k])=>c[k]=list.map(m=>{ const o=E.man[k], x=cf(m), f=fxm(m); if(x==null||f==null) return null;
    if(o&&m>=o.m){ const b=cf(o.m), fb=fxm(o.m); return b&&fb?o.v*(x/b)*(fb/f):null; }
    return cb&&fxa?P.e[k]*E.city*(x/cb)*(fxa/f):null; }));
  const tot=list.map((m,i)=>{ const a=EP_CATS.map(([k])=>c[k][i]); return a.some(x=>x==null)?null:a.reduce((s2,x)=>s2+x,0); });
  return {ms:list,c,tot}; }
// Courbes (SVG) : total en trait épais, un trait fin par poste
function epLines(S,label){
  const w=isMob()?360:680, h=isMob()?230:240, L=52, R=10, T=10, B=24, n=S.ms.length;
  const all=[...S.tot,...EP_CATS.flatMap(([k])=>S.c[k])].filter(x=>x!=null), mx=Math.max(1,...all)*1.05;
  const X=i=>L+(w-L-R)*(n>1?i/(n-1):0.5), Y=v=>T+(h-T-B)*(1-v/mx);
  const path=a=>{ let d='', on=false; a.forEach((v,i)=>{ if(v==null){ on=false; return; } d+=(on?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)+' '; on=true; }); return d; };
  const yt=[0,mx/2,mx/1.05], xt=S.ms.map((m,i)=>[m,i]).filter(([m])=>m.endsWith('-01'));
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}">
    ${yt.map(t=>`<line x1="${L}" x2="${w-R}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" stroke="var(--line)"/><text x="${L-6}" y="${(Y(t)+4).toFixed(1)}" text-anchor="end">${ep0(t)}</text>`).join('')}
    ${xt.map(([m,i])=>`<text x="${X(i).toFixed(1)}" y="${h-6}" text-anchor="middle">${m.slice(0,4)}</text>`).join('')}
    ${EP_CATS.map(([k],j)=>`<path d="${path(S.c[k])}" fill="none" stroke="${EP_COL[j]}" stroke-width="1.6"/>`).join('')}
    <path d="${path(S.tot)}" fill="none" stroke="currentColor" stroke-width="2.6"/>
  </svg>`; }
function epPrecTxt(E){
  const t=[];
  if(E.prec==='general') t.push(`Pour ce pays, la Banque mondiale ne publie pas les prix poste par poste : estimation à partir du niveau général des prix (${E.an}), répartie comme en France.`);
  if(E.prec==='repli') t.push(`Aucune donnée de prix récente et fiable pour ce pays : estimation tirée de ${esc(titleCase(E.voisin))}, ajustée de l’écart entre les indemnités officielles. À vérifier sur place.`);
  if(E.why) t.push(`Estimation non mise à jour depuis ${E.an} (${E.why}).`);
  return t.join(' ');
}
// Champs du simulateur : pré-remplis à chaque changement de zone, l'indemnité à chaque changement de mode
function epInit(){
  const E=epEstimates()[st.zone];
  if(!st.ep||st.ep.z!==st.zone){ st.ep={z:st.zone, dur:st.ep?.dur||12, dep:{}, ind:'', indMode:null, alloc:'0'};
    EP_CATS.forEach(([c])=>st.ep.dep[c]=E?String(epArr(E.e[c]*(E.fx||1))):''); }
  if(st.ep.indMode!==st.mode){ st.ep.indMode=st.mode; st.ep.ind=E?.ind!=null?E.ind.toFixed(2).replace('.',','):''; }
  return E;
}
// Logement pris en charge (tout ou partie) par l'organisme d'accueil : indemnité géographique réduite de 20 %
const EP_ABAT=0.2;
function epCalc(){ const E=epEstimates()[st.zone], u=E?.fx||1, dv=E?.fx?E.dev:'EUR';
  const alloc=epNum(st.ep.alloc), red=alloc>0&&E?.geo!=null?EP_ABAT*E.geo:0, ind0=epNum(st.ep.ind), ind=ind0-red;
  const dlB=EP_CATS.reduce((s,[c])=>s+epNum(st.ep.dep[c]),0), dl=Math.max(0,dlB-alloc), de=dl/u, ep=ind-de;
  return {E,u,dv,ind0,ind,red,alloc,dlB,dl,de,ep,taux:ind?ep/ind:null}; }

/* Petit graphique en barres (SVG) */
function epBars(items,label){
  const w=isMob()?360:640, h=isMob()?240:200, L=58, R=8, T=10, B=22;
  const vs=items.map(x=>x.v), mx=Math.max(0,...vs), mn=Math.min(0,...vs), span=(mx-mn)||1, bw=(w-L-R)/items.length, y=v=>T+(h-T-B)*(mx-v)/span;
  const ticks=[...new Set([mn,(mn+mx)/2,mx])];
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}">
    ${ticks.map(t=>`<line x1="${L}" x2="${w-R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" stroke="var(--line)" stroke-width="1"/><text x="${L-6}" y="${(y(t)+4).toFixed(1)}" text-anchor="end">${ep0(t)}</text>`).join('')}
    ${items.map((x,i)=>`<rect x="${(L+i*bw+bw*0.15).toFixed(1)}" y="${Math.min(y(x.v),y(0)).toFixed(1)}" width="${(bw*0.7).toFixed(1)}" height="${Math.max(0.5,Math.abs(y(x.v)-y(0))).toFixed(1)}" fill="${x.v>=0?'var(--up)':'var(--down)'}" opacity=".8"><title>${esc(x.t||x.l)} : ${ep0(x.v)} €</title></rect>${items.length<=12||i%3===2?`<text x="${(L+i*bw+bw/2).toFixed(1)}" y="${h-6}" text-anchor="middle">${esc(x.l)}</text>`:''}`).join('')}
  </svg>`;
}
function epNavLinks(){ return `<a href="/" class="back">← Tous les modules</a><a href="/epargne">Simulateur</a><a href="/epargne-comparaison">Comparaison entre pays</a><a href="/epargne-methodologie">Méthodologie</a>`; }
let epNavPA=null;
function epNav(inEp,inTem){ const n=$('#modnav'); if(!n) return; epNavPA??=n.innerHTML; const mod=inEp?'ep':inTem?'tem':'pa';
  if(n.dataset.mod!==mod){ n.innerHTML=inEp?epNavLinks():inTem?temNavLinks():epNavPA; n.dataset.mod=mod; n.setAttribute('aria-label',inEp?'Module Épargne en VI':inTem?'Module Témoignages de VI':'Module Pouvoir d’achat VI'); } }

/* ---------- Simulateur ---------- */
V.epargne=()=>{
  if(!EP) return epLoading('Simulateur d’épargne');
  const E=epInit(), u=E?.fx||1, dv=E?.fx?E.dev:'EUR', loc=dv!=='EUR';
  const field=(id,lab,hint,val,unit)=>`<div class="field"><label for="${id}">${lab}${hint?` <span class="small muted">· ${hint}</span>`:''}</label>
    <div class="epin"><input type="text" inputmode="decimal" id="${id}" value="${esc(val)}" autocomplete="off"><span>${unit}</span></div></div>`;
  const warn=E?epPrecTxt(E):'Pas d’indemnité connue pour cette zone : saisissez vos montants.';
  return `<section class="view"><h1>Simulateur d’épargne</h1>
  <p class="muted" style="margin:0;max-width:75ch">Combien pouvez-vous mettre de côté chaque mois et sur tout votre VI ? Choisissez votre zone : l’indemnité officielle et des dépenses estimées sont pré-remplies.</p>
  <div class="toolbar">${zoneSelector('epZone')}${modeToggle()}</div>
  ${cpiWarnHTML(EP.pays[H.zones[st.zone]?.p]?.ipc||st.zone)}
  <div class="note"><strong>Montants estimés, à adapter.</strong> Calculés avec soin d’après des indices officiels, pour un volontaire « type » (seul, locataire). Modifiez-les selon votre situation. <a href="/epargne-methodologie">Comment ?</a>
    <br><span class="small">Rien n’est enregistré. Le <a href="/epargne-comparaison">comparateur entre pays</a> utilise ces estimations, pas vos saisies.</span></div>
  ${warn?`<p class="small" style="margin:0">⚠ ${warn}</p>`:''}
  <div class="grid2">
    <div class="panel"><h2>Vos montants par mois</h2>
      <form id="epForm" class="epform" onsubmit="return false">
        ${field('epInd','Indemnité mensuelle',`${st.mode.toUpperCase()}${E?', '+mlabel(E.m):''}`,st.ep.ind,'€')}
        ${EP_CATS.map(([c,l,h])=>field('ep_'+c,l,h,st.ep.dep[c],esc(dv))+(E?.man?.[c]?`<p class="small muted" style="margin:-4px 0 4px">✎ Valeur saisie par l’équipe du site (${mlabel(E.man[c].m)}, mise à jour avec l’inflation) · source : ${esc(E.man[c].src)}</p>`:'')+(c==='log'?field('epAlloc','Aide au logement de l’entreprise','montant pris en charge par mois, 0 si aucune',st.ep.alloc,esc(dv)):'')).join('')}
        <div class="field"><label for="epDur">Durée du VI</label><select id="epDur">${[6,9,12,15,18,24].map(n=>`<option value="${n}" ${n===st.ep.dur?'selected':''}>${n} mois</option>`).join('')}</select></div>
        <div><button type="button" class="btn ghost" id="epReset">Remettre les estimations</button></div>
      </form>
      ${loc?`<p class="small muted" style="margin:0">Dépenses en ${esc(dv)}, converties au taux moyen de ${mlabel(E.fxM)} : 1 € = ${fmt(u,u>=100?2:4)} ${esc(dv)}.</p>`:''}
    </div>
    <div class="panel" id="epRes"></div>
  </div>
  <div class="panel" id="epDuree"></div>
  <div class="panel" id="epPasse"></div>
  </section>`;
};
function epDraw(){
  const R=$('#epRes'); if(!R||!st.ep) return; const c=epCalc(), loc=c.dv!=='EUR', pos=c.ep>=0, n=st.ep.dur;
  const parts=EP_CATS.map(([k,l],i)=>({l, v:(k==='log'?Math.max(0,epNum(st.ep.dep[k])-c.alloc):epNum(st.ep.dep[k]))/c.u, col:EP_COL[i]})); if(pos&&c.ep>0) parts.push({l:'Épargne', v:c.ep, col:'var(--up)'});
  const tot=Math.max(c.ind,c.de)||1;
  R.innerHTML=`<h2>Ce qu’il vous reste chaque mois</h2>
    <div class="big ${pos?'up':'down'}">${ep0(c.ep)} €</div>${loc?`<div class="muted">soit ${ep0(c.ep*c.u)} ${esc(c.dv)}</div>`:''}
    <p style="margin:0">${!c.ind?'Indiquez votre indemnité.':pos?`Vous mettez de côté <strong>${fmt(c.taux*100,0)} %</strong> de votre indemnité.`:`Vos dépenses dépassent votre indemnité de <strong>${ep0(-c.ep)} €</strong> par mois.`}</p>
    <div class="epbar" role="img" aria-label="Répartition de l’indemnité entre dépenses et épargne">${parts.filter(p=>p.v>0).map(p=>`<span style="width:${(p.v/tot*100).toFixed(2)}%;background:${p.col}" title="${esc(p.l)} : ${ep0(p.v)} €"></span>`).join('')}</div>
    <ul class="eplegend">${parts.map(p=>`<li><i style="background:${p.col}"></i>${esc(p.l)} <span class="num">${ep0(p.v)} €</span></li>`).join('')}</ul>
    ${c.alloc>0?`<p class="small" style="margin:0">Aide au logement : l’indemnité géographique est réduite de 20 % (<strong>−${fmt(c.red,2)} €</strong>) ; votre loyer est allégé de <strong>${ep0(Math.min(c.alloc,c.dlB)/c.u)} €</strong>. ${Math.min(c.alloc,c.dlB)/c.u>c.red?`Gain net : <span class="up">+${ep0(Math.min(c.alloc,c.dlB)/c.u-c.red)} €</span> par mois.`:`Perte nette : <span class="down">−${ep0(c.red-Math.min(c.alloc,c.dlB)/c.u)} €</span> par mois : l’aide est inférieure à la réduction.`}</p>`:''}
    <p class="small muted" style="margin:0">Dépenses restant à votre charge : ${ep0(c.de)} € par mois${loc?` (${ep0(c.dl)} ${esc(c.dv)})`:''} · indemnité retenue : ${fmt(c.ind,2)} €${c.red?` (${fmt(c.ind0,2)} € − 20 % de la part géographique)`:''}</p>`;
  $('#epDuree').innerHTML=`<h2>Sur toute la durée du VI (${n} mois)</h2>
    <div class="big ${pos?'up':'down'}">${ep0(c.ep*n)} €</div>${loc?`<div class="muted">soit ${ep0(c.ep*n*c.u)} ${esc(c.dv)} au taux actuel</div>`:''}
    ${epBars(Array.from({length:n},(_,i)=>({l:String(i+1), t:`Fin du mois ${i+1}`, v:c.ep*(i+1)})),'Épargne cumulée mois après mois, en euros')}
    <p class="small muted" style="margin:0">Épargne cumulée en euros à la fin de chaque mois. Hypothèse : mêmes indemnité et dépenses chaque mois ; en réalité l’indemnité change chaque trimestre (arrêtés du Journal officiel) et les prix évoluent.</p>`;
  // Épargne réelle sur une période passée : indemnité versée, taux de change et prix de chaque mois
  const P=$('#epPasse'); if(!P) return;
  const Z=cmpData().zones.find(x=>x.z===st.zone), cf=cpiOfMonth(st.zone);
  const ms=Z?cmpMonths().filter(m=>{ const r=Z.by[m]; return r&&r.total!=null&&(c.dv==='EUR'||(r.dev===c.dv&&r.fx!=null)); }):[];
  if(ms.length<2){ P.innerHTML='<h2>Épargne réelle sur une période passée</h2><p class="muted" style="margin:0">Pas assez de données (indemnité ou taux de change) pour cette zone.</p>'; return; }
  let pa=ms.includes(st.ep.pA)?st.ep.pA:null, pb=ms.includes(st.ep.pB)?st.ep.pB:null;
  if(!pb) pb=ms.at(-1); if(!pa) pa=ms[Math.max(0,ms.indexOf(pb)-11)]; if(pa>pb) [pa,pb]=[pb,pa];
  let cn=null; for(let i=ms.length-1;i>=0;i--){ const x=cf(ms[i]); if(x!=null){ cn=x; break; } }
  let sansPrix=0, cum=0;
  const pts=ms.filter(m=>m>=pa&&m<=pb).map(m=>{ const r=Z.by[m], fx=c.dv==='EUR'?1:r.fx, ci=cf(m), k=ci!=null&&cn?ci/cn:(sansPrix++,1);
    const dep=Math.max(0,c.dlB*k-c.alloc)/fx, ind=r.total-(c.alloc>0&&r.geo!=null?EP_ABAT*r.geo:0); return {m, v:ind-dep}; });
  const totP=pts.reduce((x,p)=>x+p.v,0), vs=pts.map(p=>p.v);
  const opt=v=>[...ms].reverse().map(m=>`<option value="${m}" ${m===v?'selected':''}>${mlabel(m)}${m===CURRENT_MONTH?' · en cours':''}</option>`).join('');
  P.innerHTML=`<h2>Épargne réelle sur une période passée</h2>
    <p class="small muted" style="margin:0">Indiquez les dates de votre VI : pour chaque mois, le calcul reprend l’indemnité réellement versée (${st.mode.toUpperCase()})${c.dv==='EUR'?'':`, le taux de change réel du mois (1 € en ${esc(c.dv)})`} et vos dépenses ci-dessus ramenées aux prix de ce mois-là (inflation de la zone)${c.alloc>0?'. Aide au logement déduite chaque mois, avec la réduction de 20 % de l’indemnité géographique':''}.</p>
    <div class="toolbar"><div class="field"><label for="epPA">Début du VI</label><select id="epPA">${opt(pa)}</select></div><div class="field"><label for="epPB">Fin du VI</label><select id="epPB">${opt(pb)}</select></div></div>
    <div class="big ${totP>=0?'up':'down'}">${ep0(totP)} €</div>
    <div class="muted">épargnés sur ${pts.length} mois, soit ${ep0(totP/pts.length)} € par mois en moyenne${pts.length>1?` (de ${ep0(Math.min(...vs))} € à ${ep0(Math.max(...vs))} € selon le mois)`:''}</div>
    ${pts.length>1?`<h3 style="margin:6px 0 0;font-size:1rem">Épargne de chaque mois</h3>${spark(pts.map(p=>({m:p.m,v:p.v})),{label:'Épargne de chaque mois sur la période',suffix:' €'})}`:''}
    <h3 style="margin:6px 0 0;font-size:1rem">Épargne cumulée</h3>
    ${epBars(pts.map(p=>({l:MONTHS_FR[+p.m.slice(5)-1]+' '+p.m.slice(2,4), t:mlabel(p.m), v:(cum+=p.v)})),'Épargne cumulée sur la période, en euros')}
    <p class="small muted" style="margin:0">Mêmes dépenses chaque mois, au niveau des prix du mois.${sansPrix?` Indice des prix indisponible pour ${sansPrix} mois : dépenses laissées aux prix actuels.`:''}${pts.some(p=>p.m===CURRENT_MONTH)?' Mois en cours : taux de change provisoire.':''}</p>`;
}
document.addEventListener('input',e=>{ const t=e.target; if(!t.closest?.('#epForm')||!st.ep) return;
  if(t.id==='epInd') st.ep.ind=t.value; else if(t.id==='epAlloc') st.ep.alloc=t.value; else if(t.id.startsWith('ep_')) st.ep.dep[t.id.slice(3)]=t.value; else return; epDraw(); });
document.addEventListener('change',e=>{ const t=e.target; if(!st.ep) return; if(t.id==='epDur'){ st.ep.dur=+t.value; epDraw(); } else if(t.id==='epPA'||t.id==='epPB'){ st.ep[t.id==='epPA'?'pA':'pB']=t.value; epDraw(); } });
document.addEventListener('click',e=>{ if(e.target.closest('#epReset')){ const d=st.ep?.dur; st.ep=null; epInit(); st.ep.dur=d||12; render(); toast('Montants estimés remis.'); } });

/* ---------- Comparaison entre pays ---------- */
// Données de la carte (et tri par défaut du classement) ; colonnes du classement, triables d'un clic
const EP_TRI={ep:['Épargne par mois',o=>o.ep], taux:['Part de l’indemnité épargnée',o=>o.taux], dep:['Dépenses estimées',o=>o.tot], ind:['Indemnité',o=>o.ind]};
const epFmtTri=(k,v)=>v==null?'—':k==='taux'?fmt(v*100,0)+' %':ep0(v)+' €';
const EP_COLS=[['zone','Zone',o=>zoneLabel(o.z)],['ind','Indemnité',o=>o.ind],['dep','Dépenses estimées',o=>o.tot],['ep','Épargne par mois',o=>o.ep],['taux','Part épargnée',o=>o.taux],['an','Sur 12 mois',o=>o.ep*12]];
// Case « logement pris en charge à 100 % » : plus de loyer ni de charges, indemnité géographique réduite de 20 %
function epWarns(o){ const w=[];
  if(o.prec==='repli') w.push(`pas de donnée de prix fiable : estimation reprise d’un pays voisin (${titleCase(o.voisin||'')})`);
  if(o.why) w.push(`estimation non mise à jour depuis ${o.an} (${o.why})`);
  cpiWarnings(EP.pays[o.pays]?.ipc||o.z).forEach(x=>w.push(x.charAt(0).toLowerCase()+x.slice(1)));
  return w; }
function epRows(){ const lg=!!st.epLog; return Object.values(epEstimates()).map(o=>{ const ind=lg&&o.geo!=null?o.ind-EP_ABAT*o.geo:o.ind, tot=lg?o.tot-o.e.log:o.tot;
  return {...o, ind, tot, ep:ind-tot, taux:ind?(ind-tot)/ind:null}; }); }
V['epargne-pays']=()=>{
  if(!EP) return epLoading('Comparaison de l’épargne entre pays');
  const tri=EP_TRI[st.epTri]?st.epTri:'ep';
  return `<section class="view"><h1>Comparaison de l’épargne entre pays</h1>
  <div class="note">Ce comparateur reprend les <strong>montants estimés</strong> du simulateur (et non vos saisies) pour comparer l’épargne possible dans chaque zone pour une <strong>situation similaire</strong> : le même volontaire « type » (personne seule, locataire, mode de vie simple) partout ; seuls l’indemnité officielle et les prix sur place changent. Votre épargne réelle dépend de vos dépenses : <a href="/epargne">faites le calcul avec le simulateur</a>.</div>
  <div class="toolbar">${modeToggle()}
    <div class="field"><label for="epTri">Donnée affichée</label><select id="epTri">${Object.entries(EP_TRI).map(([k,[l]])=>`<option value="${k}" ${k===tri?'selected':''}>${l}</option>`).join('')}</select></div>
    <div class="field"><label class="apichk" for="epLog"><input type="checkbox" id="epLog" ${st.epLog?'checked':''}> Logement pris en charge à 100 % par l’entreprise</label>
      <span class="small muted">Loyer et charges retirés des dépenses ; indemnité géographique réduite de 20 %.</span></div></div>
  <div class="panel cmpmap"><div class="phead"><h2 style="margin:0" id="epMapTitle">${esc(EP_TRI[tri][0])} · ${st.mode.toUpperCase()}</h2></div>
    <div id="epMap" class="mapbox"><p class="muted" style="margin:0;padding:20px">Chargement de la carte…</p></div><div id="epLegend" class="maplegend"></div></div>
  <div class="panel"><h2 style="margin:0" id="epTabTitle">Classement</h2>
    <div class="toolbar"><div class="field"><label for="epQ">Rechercher dans le classement</label><input type="search" id="epQ" placeholder="Pays ou ville…" value="${esc(st.epQ||'')}" autocomplete="off"></div></div>
    <div id="epTable"></div></div>
  </section>`;
};
function epTable(){
  const box=$('#epTable'); if(!box) return;
  const so=EP_COLS.some(c=>c[0]===st.epSort?.k)?st.epSort:{k:EP_TRI[st.epTri]?st.epTri:'ep', asc:false}, col=EP_COLS.find(c=>c[0]===so.k), f=col[2];
  const q=(st.epQ||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  const all=epRows().sort((a,b)=>{ const x=f(a), y=f(b); if(x==null||y==null) return (x==null)-(y==null);
    const d=typeof x==='string'?x.localeCompare(y,'fr'):x-y; return so.asc?d:-d; });
  const rows=all.map((o,i)=>({...o,rang:i+1})).filter(o=>!q||o.z.includes(q)||o.pays.includes(q));
  const ic=o=>{ const w=epWarns(o), mk=Object.keys(o.man||{}).length?` <span class="eptip" tabindex="0" role="img" data-tip="${esc('Valeur saisie par l’équipe du site pour : '+EP_CATS.filter(([c])=>o.man[c]).map(([c,l])=>l.toLowerCase()).join(', ')+'.')}" aria-label="Valeur saisie par l’équipe du site">✎</span>`:'';
    return mk+ic0(o,w); };
  const ic0=(o,w)=>{
    if(w.length){ const t='Estimation moins précise : '+w.join(' ; ')+'.'; return ` <span class="eptip" tabindex="0" role="img" aria-label="${esc(t)}" data-tip="${esc(t)}">⚠</span>`; }
    return o.prec==='general'?' <span class="eptip" tabindex="0" role="img" data-tip="Niveau général des prix du pays (pas de détail par poste)." aria-label="Niveau général des prix du pays (pas de détail par poste)">≈</span>':''; };
  const th=([k,l])=>{ const on=k===so.k; return `<th class="${k==='zone'?'':'r'}" aria-sort="${on?(so.asc?'ascending':'descending'):'none'}"><button type="button" class="linkbtn epsort" data-epsort="${k}" title="Trier selon cette colonne">${l}${on?(so.asc?' ▲':' ▼'):''}</button></th>`; };
  const ti=$('#epTabTitle'); if(ti) ti.textContent=`Classement · ${col[1]} (${so.asc?'croissant':'décroissant'})`;
  box.innerHTML=`<div class="tscroll cmptab"><table class="list"><thead><tr><th class="r">#</th>${EP_COLS.map(th).join('')}</tr></thead><tbody>
    ${rows.map(o=>`<tr><td class="r num muted">${o.rang}</td><td><a href="/epargne" data-zone="${esc(o.z)}">${esc(zoneLabel(o.z))}</a>${ic(o)}</td>
      <td class="r num">${ep0(o.ind)} €</td><td class="r num">${ep0(o.tot)} €</td><td class="r num ${o.ep>=0?'up':'down'}"><strong>${ep0(o.ep)} €</strong></td>
      <td class="r num">${o.taux==null?'—':fmt(o.taux*100,0)+' %'}</td><td class="r num">${ep0(o.ep*12)} €</td></tr>`).join('')}
    </tbody></table></div>
    <p class="small muted" style="margin:0">${rows.length} zone(s) sur ${all.length}. Montants en euros par mois. Cliquez sur le nom d’une colonne pour trier (deuxième clic : ordre inverse). ≈ : niveau général des prix du pays (pas de détail par poste) ; ⚠ : estimation moins précise, survolez ou touchez le symbole pour savoir pourquoi (voir aussi la <a href="/epargne-methodologie">méthodologie</a>). Toucher une zone ouvre le simulateur.</p>`;
}
async function epMount(view){
  if(view==='epargne'){ epDraw(); return; }
  if(view!=='epargne-pays'||!EP) return;
  epTable(); epMap();
}
async function epMap(){
  try{ await cmpLoad(); } catch(e){ const m=$('#epMap'); if(m) m.innerHTML='<p class="muted" style="padding:20px;margin:0">Carte indisponible (connexion).</p>'; return; }
  const box=$('#epMap'); if(!box||st.vue!=='epargne-pays') return;
  const byPays={}; epRows().forEach(o=>(byPays[o.pays]??=[]).push(o));
  const tk=EP_TRI[st.epTri]?st.epTri:'ep', tf=EP_TRI[tk][1], fv=v=>epFmtTri(tk,v);
  const iso={}; Object.entries(byPays).forEach(([p,arr])=>{ const id=PAYS_ISO[p]; if(!id) return; const s=arr.map(tf).filter(v=>v!=null).sort((a,b)=>a-b); if(!s.length) return; iso[id]={p, v:s[Math.floor((s.length-1)/2)], arr}; });
  const xs=Object.values(iso).map(o=>o.v).sort((a,b)=>a-b), q=p=>xs[Math.min(xs.length-1,Math.max(0,Math.round(p*(xs.length-1))))];
  const color=cmpColor(q(0.03),q(0.97));
  box.innerHTML=''; const W=box.clientWidth||900, Hh=Math.round(W*0.5);
  const svg=d3.select(box).append('svg').attr('viewBox',`0 0 ${W} ${Hh}`).attr('class','mapsvg');
  const feats=topojson.feature(cmpTopo,cmpTopo.objects.countries).features.filter(f=>f.properties.name!=='Antarctica');
  const path=d3.geoPath(d3.geoNaturalEarth1().fitSize([W,Hh],{type:'FeatureCollection',features:feats}));
  const g=svg.append('g'), tip=d3.select(box).append('div').attr('class','maptip').style('display','none');
  g.selectAll('path').data(feats).join('path').attr('d',path)
    .attr('fill',f=>iso[f.id]?color(iso[f.id].v):'var(--maprest)').attr('stroke','var(--mapline)').attr('stroke-width',0.4).attr('vector-effect','non-scaling-stroke')
    .on('mousemove click',(ev,f)=>{ const d=iso[f.id], [mx,my]=d3.pointer(ev,box);
      tip.style('display','block').style('left',Math.max(0,Math.min(mx+14,W-230))+'px').style('top',(my+12)+'px')
        .html(d?`<strong>${esc(titleCase(d.p))}</strong><br>${d.arr.length>1?'Médiane : ':''}<strong>${fv(d.v)}</strong>${d.arr.length>1?'<br>'+d.arr.slice(0,6).map(o=>`<span class="small">${esc(zoneLabel(o.z))} : ${fv(tf(o))}</span>`).join('<br>'):''}`:`<strong>${esc(f.properties.name)}</strong><br><span class="small">pas de zone d’indemnité</span>`); })
    .on('mouseleave',()=>tip.style('display','none'));
  const zoom=d3.zoom().scaleExtent([1,12]).translateExtent([[0,0],[W,Hh]]).on('zoom',ev=>g.attr('transform',ev.transform)); svg.call(zoom);
  const zb=d3.select(box).append('div').attr('class','mapzoom');
  zb.append('button').attr('type','button').text('+').attr('aria-label','Zoomer').on('click',()=>svg.transition().call(zoom.scaleBy,1.6));
  zb.append('button').attr('type','button').text('−').attr('aria-label','Dézoomer').on('click',()=>svg.transition().call(zoom.scaleBy,1/1.6));
  zb.append('button').attr('type','button').text('⟲').attr('aria-label','Toute la planète').on('click',()=>svg.transition().call(zoom.transform,d3.zoomIdentity));
  const l0=q(0.03), l1=q(0.97), stops=[0,.25,.5,.75,1].map(t=>color(l0+(l1-l0)*t));
  $('#epLegend').innerHTML=`<span class="small muted">${fv(l0)}</span><span class="ramp" style="background:linear-gradient(90deg,${stops.join(',')})"></span><span class="small muted">${fv(l1)}</span><span class="small muted">· plusieurs villes : valeur médiane du pays</span>`;
}
document.addEventListener('change',e=>{ if(e.target.id==='epTri'){ st.epTri=e.target.value; st.epSort={k:st.epTri, asc:false};
  const t=$('#epMapTitle'); if(t) t.textContent=EP_TRI[st.epTri][0]+' · '+st.mode.toUpperCase(); epTable(); epMap(); } });
document.addEventListener('click',e=>{ const b=e.target.closest('[data-epsort]'); if(!b) return; const k=b.dataset.epsort, cur=st.epSort;
  st.epSort={k, asc:cur&&cur.k===k?!cur.asc:k==='zone'}; epTable();
  const m=k==='an'?'ep':k; if(EP_TRI[m]&&m!==st.epTri){ st.epTri=m; const s=$('#epTri'); if(s) s.value=m; const t=$('#epMapTitle'); if(t) t.textContent=EP_TRI[m][0]+' · '+st.mode.toUpperCase(); epMap(); } });
document.addEventListener('input',e=>{ if(e.target.id==='epQ'){ st.epQ=e.target.value; epTable(); } });
document.addEventListener('change',e=>{ if(e.target.id==='epLog'){ st.epLog=e.target.checked; trackEvent('Épargne : logement pris en charge',{coche:st.epLog?'oui':'non'}); epTable(); epMap(); } });

/* ---------- Méthodologie ---------- */
V['epargne-methodo']=()=>{
  const fr=EP?.fr, list=p=>EP?Object.entries(EP.pays).filter(([,v])=>v.prec===p).map(([k,v])=>titleCase(k)+(p==='repli'?` (d’après ${titleCase(v.voisin)})`:` (${v.an})`)).join(', '):'…';
  const old=EP?Object.entries(EP.pays).filter(([,v])=>v.prec==='poste'&&v.an!==EP.annee).map(([k])=>titleCase(k)).join(', '):'…';
  return `<section class="view method"><h1>Méthodologie de l’épargne</h1>
  <div class="note">Les dépenses pré-remplies sont des <strong>estimations</strong>, déterminées avec le plus de soin possible pour un même volontaire « type » dans tous les pays. Elles ne remplacent pas votre propre budget : dans le <a href="/epargne">simulateur</a>, modifiez chaque montant selon votre situation.</div>
  <div class="panel"><h2>Le volontaire « type »</h2>
    <p>Une personne seule, jeune, locataire, avec un mode de vie simple. Le même panier de dépenses est utilisé partout : seuls les prix changent d’un pays à l’autre. C’est ce qui rend le <a href="/epargne-comparaison">classement entre pays</a> comparable : épargne = indemnité officielle de la zone − dépenses estimées de la zone.</p></div>
  <div class="panel"><h2>Calcul, étape par étape</h2><ol>
    <li><strong>Dépenses en France</strong> : dépenses réelles des ménages de moins de 25 ans en France métropolitaine, par poste (INSEE, enquête Budget de famille 2017), mises au niveau de prix de 2021 avec l’indice des prix harmonisé de la France (Eurostat). Achats de véhicules, santé et enseignement sont exclus (la protection sociale du VI couvre la santé).${fr?` Total : <strong>${ep0(Object.values(fr).reduce((s,x)=>s+x,0))} € par mois</strong> (logement ${ep0(fr.log)} €, alimentation ${ep0(fr.ali)} €, transports ${ep0(fr.tra)} €, téléphone et internet ${ep0(fr.tel)} €, restaurants et sorties ${ep0(fr.res)} €, loisirs, habillement et divers ${ep0(fr.div)} €).`:''}</li>
    <li><strong>Passage à chaque pays</strong> : pour chaque poste, indice officiel du niveau des prix du pays comparé à la France (Banque mondiale, Programme de comparaison internationale, relevé 2021). Exemple : si le logement coûte 20 % de plus qu’en France, le poste logement est 20 % plus élevé.</li>
    <li><strong>Mise à jour à aujourd’hui</strong> : chaque montant suit ensuite l’inflation de la zone (le même indice des prix que le module Pouvoir d’achat) et l’évolution du taux de change de sa monnaie face à l’euro depuis l’année du relevé.</li>
    <li><strong>Villes d’un même pays</strong> : les relevés sont des moyennes nationales. Quand un pays a plusieurs zones (Toronto et Montréal, New York et le reste des États-Unis…), l’écart entre leurs indemnités officielles, fixé par l’État selon le coût de la vie sur place, est appliqué autour de la moyenne du pays.</li>
  </ol></div>
  <div class="panel"><h2>Valeurs saisies par l’équipe du site</h2>
    <p>Quand l’équipe du site dispose d’une source plus précise pour une zone (annonces de location, relevés de prix locaux…), elle peut remplacer l’estimation d’un poste par ce montant. Il est valable pour le mois indiqué, puis suit l’indice des prix et le taux de change de la zone. Ces postes sont signalés par ✎ dans le simulateur et la comparaison, avec leur source.</p></div>
  <div class="panel"><h2>Logement pris en charge par l’entreprise</h2>
    <p>Quand l’organisme d’accueil prend en charge tout ou partie du logement, l’indemnité géographique est réduite de 20 % (la part fixe ne change pas). Dans le simulateur, indiquez le montant de l’aide au logement : il est déduit de vos dépenses et la réduction de 20 % est appliquée ; le résultat indique si l’aide vous fait gagner ou perdre de l’argent. Dans la comparaison entre pays, la case « logement pris en charge à 100 % » retire le loyer et les charges estimés de chaque zone et applique la même réduction.</p></div>
  <div class="panel"><h2>Pays sans relevé détaillé</h2><ul>
    <li><strong>Relevé précédent (2017)</strong>, absents du relevé 2021 : ${esc(old)}.</li>
    <li><strong>Niveau général des prix</strong> (Banque mondiale, parité de pouvoir d’achat de la consommation des ménages, dernière année publiée), réparti entre les postes comme en France, signalé par ≈ : ${esc(list('general'))}.</li>
    <li><strong>Pays voisin</strong>, faute de donnée de prix récente et fiable : estimation du pays voisin, ajustée de l’écart entre les indemnités officielles, signalée par ⚠ : ${esc(list('repli'))}.</li>
    <li>Monaco, Andorre et le Saint-Siège : prix de la France, de l’Espagne et de l’Italie ; Jérusalem : prix et inflation d’Israël.</li></ul></div>
  <div class="panel"><h2>Limites</h2><ul>
    <li>Les relevés de prix couvrent tout le pays, y compris les zones rurales et les logements sociaux : dans les grandes villes, le loyer du marché est souvent plus élevé que l’estimation (Singapour, Hong Kong, grandes capitales…).</li>
    <li>Les habitudes de consommation sur place peuvent différer de celles d’un jeune en France.</li>
    <li>Un logement fourni ou remboursé par l’entreprise, une voiture de fonction ou des allers-retours en France changent fortement le résultat : ajustez les montants dans le simulateur.</li>
    <li>Quand l’inflation ou le taux de change d’une zone manquent ou ont trop changé depuis le relevé (hyperinflation, changement de monnaie), l’estimation reste au niveau du relevé et le simulateur le signale.</li></ul></div>
  <div class="panel"><h2>Sources</h2><ul>
    <li><a href="https://www.insee.fr/fr/statistiques/4648319" target="_blank" rel="noopener">INSEE, Budget de famille 2017 : dépenses selon l’âge de la personne de référence (tableau TM102)</a></li>
    <li><a href="https://ec.europa.eu/eurostat/databrowser/view/prc_hicp_aind/default/table" target="_blank" rel="noopener">Eurostat, indice des prix à la consommation harmonisé, moyennes annuelles (France)</a></li>
    <li><a href="https://www.worldbank.org/en/programs/icp" target="_blank" rel="noopener">Banque mondiale, Programme de comparaison internationale (ICP 2021 et 2017) : niveaux de prix par poste</a></li>
    <li><a href="https://data.worldbank.org/indicator/PA.NUS.PRVT.PP" target="_blank" rel="noopener">Banque mondiale, parité de pouvoir d’achat de la consommation privée (PA.NUS.PRVT.PP)</a></li>
    <li>Indemnités, taux de change et indices des prix des zones : voir la <a href="/methodologie">méthodologie du module Pouvoir d’achat</a>.</li></ul></div>
  </section>`;
};

/* ===================== Module Témoignages ===================== */
// Questionnaire anonyme rempli par les volontaires ; le site n'affiche que des statistiques (à partir de TEM_SEUIL réponses
// par groupe) et les témoignages libres relus par l'administrateur.
/* TEM_COMMUN_DEBUT — bloc partagé avec le serveur (recopié par le port dans lib/temoignages-commun.ts) : questions, contrôle d'une réponse, calcul des statistiques. Aucun accès à la page ici. */
const TEM_SEUIL=5, TEM_QUARTIER_MIN=1, TEM_TEXTE_MAX=1500, TEM_DUREE_MAX=24, TEM_DELAI_MOIS=6;
// Mêmes postes de dépenses que le module Épargne (comparaison avec les estimations du site)
const TEM_POSTES=[['log','Logement','loyer et charges à votre charge ; 0 si vous ne payez rien'],['ali','Alimentation','courses, boissons'],['tra','Transports','abonnement, carburant, taxis'],
  ['tel','Téléphone et internet',''],['res','Restaurants et sorties',''],['div','Loisirs, habillement et divers','loisirs, vêtements, hygiène, assurances']];
const TEM_ETAPES=[['vi','Votre VI'],['logement','Logement'],['budget','Budget et transports'],['finances','Fins de mois'],['satisf','Satisfaction'],['envoi','Témoignage et envoi']];
// t : 'un' = une réponse, 'multi' = plusieurs réponses (la dernière ne se combine avec aucune autre), 'note' = de 1 à 5
const TEM_Q=[
  {k:'logt', s:'logement', t:'un', q:'Comment êtes-vous logé(e) ?', o:[['seul','Seul(e)'],['coloc','En colocation'],['couple','En couple ou en famille'],['fourni','Logement fourni par l’organisme d’accueil'],['autre','Autre (résidence, chez l’habitant…)']]},
  {k:'rech', s:'logement', t:'un', q:'Combien de temps pour trouver ce logement ?', o:[['avant','Trouvé avant l’arrivée'],['s2','Moins de 2 semaines sur place'],['m1','2 à 4 semaines'],['m2','1 à 2 mois'],['plus','Plus de 2 mois'],['so','Sans objet (logement fourni)']]},
  {k:'logdif', s:'logement', t:'note', q:'Trouver un logement a été…', c:'Facilité à se loger', e:['Très difficile','Très facile']},
  {k:'transp', s:'budget', t:'un', q:'Votre principal moyen de transport au quotidien', o:[['commun','Transports en commun'],['voiture','Voiture personnelle'],['fonction','Voiture fournie par l’organisme'],['velo','Vélo ou marche'],['deuxroues','Deux-roues motorisé'],['taxi','Taxi ou VTC'],['teletravail','Télétravail surtout']]},
  {k:'voiture', s:'budget', t:'un', q:'Une voiture est-elle nécessaire sur place ?', o:[['indisp','Indispensable'],['utile','Utile, sans plus'],['non','Inutile']]},
  {k:'aide', s:'budget', t:'multi', q:'Ce que l’organisme d’accueil prend en charge, en plus de l’indemnité', o:[['logement','Logement (tout ou partie)'],['transport','Transports du quotidien'],['voiture','Voiture ou carburant'],['repas','Repas'],['telephone','Téléphone ou internet'],['avion','Billets d’avion supplémentaires'],['rien','Rien de tout cela']]},
  {k:'finmois', s:'finances', t:'un', q:'À la fin du mois, en général…', o:[['conf','J’épargne confortablement'],['peu','J’épargne un peu'],['equil','Je couvre mes dépenses, sans épargner'],['restr','Je me prive sur des dépenses essentielles'],['puise','Je puise dans mon épargne ou je reçois une aide']]},
  {k:'adapt', s:'finances', t:'note', q:'L’indemnité est-elle adaptée au coût de la vie sur place ?', c:'Indemnité adaptée au coût de la vie', e:['Pas du tout','Tout à fait']},
  {k:'prix', s:'finances', t:'un', q:'Depuis votre arrivée, vos dépenses courantes ont…', o:[['forte','Fortement augmenté'],['moderee','Un peu augmenté'],['stable','Peu changé'],['baisse','Baissé'],['recent','Arrivée trop récente pour le dire']]},
  {k:'poste', s:'finances', t:'un', q:'La dépense qui pèse le plus sur votre budget', o:[['log','Logement'],['ali','Alimentation'],['tra','Transports'],['tel','Téléphone, internet, énergie'],['sante','Santé non remboursée'],['res','Sorties et loisirs'],['autre','Autre']]},
  {k:'renonc', s:'finances', t:'multi', q:'Faute de budget, vous avez réduit ou abandonné…', o:[['alim','L’alimentation'],['sorties','Les sorties et la vie sociale'],['logement','Un logement adapté à vos besoins'],['deplac','Vos déplacements'],['retours','Les voyages ou les retours en France'],['sante','Des soins'],['rien','Rien de tout cela']]},
  {k:'mission', s:'satisf', t:'note', q:'Intérêt de votre mission', c:'Intérêt de la mission'},
  {k:'encadr', s:'satisf', t:'note', q:'Encadrement et suivi par votre tuteur', c:'Encadrement, tuteur'},
  {k:'admin', s:'satisf', t:'note', q:'Accompagnement administratif (visa, installation, démarches)', c:'Accompagnement administratif'},
  {k:'vie', s:'satisf', t:'note', q:'Qualité de vie sur place', c:'Qualité de vie'},
  {k:'social', s:'satisf', t:'note', q:'Vie sociale et intégration', c:'Vie sociale, intégration'},
  {k:'secu', s:'satisf', t:'note', q:'Sentiment de sécurité', c:'Sentiment de sécurité'},
  {k:'global', s:'satisf', t:'note', q:'Globalement, votre VI', c:'Satisfaction globale'},
  {k:'reco', s:'satisf', t:'un', q:'Recommanderiez-vous cette destination à un futur volontaire ?', o:[['oui','Oui, sans hésiter'],['plutot','Plutôt oui'],['plutotnon','Plutôt non'],['non','Non']]},
  {k:'suite', s:'satisf', t:'un', q:'Après votre VI (réalisé ou envisagé)', o:[['surplace','Embauche sur place, même structure'],['groupe','Embauche ailleurs, même structure'],['autre','Emploi chez un autre employeur'],['etudes','Reprise d’études'],['recherche','Recherche d’emploi'],['nsp','Je ne sais pas encore']]},
];
const temMoisCourant=()=>new Date().toISOString().slice(0,7);
// Zones proposées : seulement celles qui ont une indemnité aujourd'hui (les zones retirées des arrêtés sont écartées)
const temZonesActives=zones=>Object.fromEntries(Object.entries(zones).filter(([,Z])=>[Z.vie,Z.via].some(a=>Array.isArray(a)&&a.slice(-2).some(v=>v!=null))));
const TEM_EVOL_MOIS=36;   // évolution mois par mois : les 36 derniers mois
const temMoisN=m=>{ const [y,mm]=m.split('-').map(Number); return y*12+mm-1; };
const temCleQuartier=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
// Contrôle d'une réponse. ctx = {zones:{ZONE:{p:pays,d:monnaie}}, mois:'AAAA-MM' (mois en cours), fx:monnaie=>unités pour 1 € (ou null)}
// Rend {error:'…'} ou {row:{…}} avec les montants convertis en euros.
function temValider(b,ctx){
  const err=e=>({error:e}); if(!b||typeof b!=='object') return err('Réponse illisible.');
  if(b.type!=='vie'&&b.type!=='via') return err('Indiquez VIE ou VIA.');
  const Z=typeof b.zone==='string'&&Object.prototype.hasOwnProperty.call(ctx.zones,b.zone)?ctx.zones[b.zone]:null; if(!Z) return err('Choisissez votre pays et votre zone.');
  const re=/^\d{4}-(0[1-9]|1[0-2])$/;
  if(typeof b.debut!=='string'||!re.test(b.debut)||b.debut<'2010-01'||b.debut>ctx.mois) return err('Vérifiez le mois de début de votre VI.');
  const fin=b.fin;
  if(typeof fin!=='string'||!re.test(fin)) return err('Indiquez le mois de fin de votre VI (la fin prévue s’il est en cours).');
  if(fin<b.debut) return err('La fin du VI ne peut pas être avant son début.');
  if(temMoisN(fin)-temMoisN(b.debut)>TEM_DUREE_MAX) return err(`Un VI dure ${TEM_DUREE_MAX} mois au plus : vérifiez les dates.`);
  let quartier=null;
  if(b.quartier!=null&&String(b.quartier).trim()){ const q=String(b.quartier).normalize('NFC').replace(/\s+/g,' ').trim();
    if(q.length<2||q.length>40||!/^[\p{L}\p{N}][\p{L}\p{M}\p{N}' ’\-\/]*$/u.test(q)||/www|http/i.test(q)) return err('Quartier : 2 à 40 caractères ; lettres, chiffres, espaces et tirets seulement.');
    quartier=q; }
  const r={};
  for(const Q of TEM_Q){ const v=b.r?b.r[Q.k]:undefined, manque=`Répondez à la question « ${Q.q} ».`;
    if(Q.t==='note'){ if(![1,2,3,4,5].includes(v)) return err(manque); r[Q.k]=v; }
    else if(Q.t==='un'){ if(typeof v!=='string'||!Q.o.some(o=>o[0]===v)) return err(manque); r[Q.k]=v; }
    else { if(!Array.isArray(v)||!v.length||v.length>Q.o.length||v.some(x=>!Q.o.some(o=>o[0]===x))) return err(manque);
      const seul=Q.o[Q.o.length-1]; if(v.includes(seul[0])&&v.length>1) return err(`« ${Q.q} » : « ${seul[1]} » ne se combine pas avec une autre réponse.`);
      r[Q.k]=Q.o.map(o=>o[0]).filter(c=>v.includes(c)); } }
  if(b.dev!=='EUR'&&b.dev!==Z.d) return err('Monnaie non reconnue pour cette zone.');
  const dev=b.dev, fx=dev==='EUR'?1:ctx.fx(dev); if(!(fx>0)) return err('Taux de change indisponible pour cette monnaie : indiquez vos montants en euros.');
  const ml={}, m={};
  for(const [c,l] of TEM_POSTES){ const x=b.m?b.m[c]:undefined; if(x==null||x==='') continue;
    if(typeof x!=='number'||!isFinite(x)||x<0) return err(`Montant « ${l} » : indiquez un nombre.`);
    const e=x/fx; if(e>15000) return err(`Montant « ${l} » trop élevé : vérifiez le montant et la monnaie.`);
    ml[c]=Math.round(x*100)/100; m[c]=Math.round(e*100)/100; }
  if(m.log==null) return err('Indiquez votre loyer mensuel (0 si vous ne payez rien).');
  let texte=null;
  if(typeof b.texte==='string'&&b.texte.trim()){ const t=b.texte.replace(/\r\n?/g,'\n').trim();
    if(t.length<30) return err('Témoignage trop court (30 caractères au moins), ou laissez-le vide.');
    if(t.length>TEM_TEXTE_MAX) return err(`Témoignage trop long (${TEM_TEXTE_MAX} caractères au plus).`);
    if(/https?:|www\.|@/i.test(t)) return err('Témoignage : pas de lien ni d’adresse e-mail.');
    texte=t; }
  return {row:{type:b.type, zone:b.zone, pays:Z.p, debut:b.debut, fin, quartier, dev, r, m, ml, texte}};
}
function temMed(v,p=0.5){ const a=[...v].sort((x,y)=>x-y), i=(a.length-1)*p, lo=Math.floor(i), hi=Math.ceil(i); return Math.round(a[lo]+(a[hi]-a[lo])*(i-lo)); }
// Statistiques d'un groupe de réponses (le groupe compte déjà au moins TEM_SEUIL réponses)
function temAgreger(rows){
  const n=rows.length, auj=temMoisCourant(), a={n, vie:rows.filter(x=>x.type==='vie').length, enCours:rows.filter(x=>!x.fin||x.fin>=auj).length, q:{}, notes:{}, m:{}, parLogt:{}};
  for(const Q of TEM_Q){
    if(Q.t==='note'){ const d=[0,0,0,0,0]; rows.forEach(x=>{ const v=x.r[Q.k]; if(v>=1&&v<=5) d[v-1]++; });
      const c=d.reduce((s,x)=>s+x,0); a.notes[Q.k]={n:c, moy:c?Math.round(d.reduce((s,x,i)=>s+x*(i+1),0)/c*100)/100:null, d}; }
    else { const o={}; Q.o.forEach(([c])=>o[c]=0); rows.forEach(x=>{ const v=x.r[Q.k]; (Array.isArray(v)?v:[v]).forEach(c=>{ if(c in o) o[c]++; }); }); a.q[Q.k]=o; } }
  for(const [c] of TEM_POSTES){ const v=rows.map(x=>x.m[c]).filter(x=>x!=null); if(v.length>=TEM_SEUIL) a.m[c]={n:v.length, med:temMed(v), q1:temMed(v,0.25), q3:temMed(v,0.75)}; }
  const tot=rows.filter(x=>TEM_POSTES.every(([c])=>x.m[c]!=null)).map(x=>TEM_POSTES.reduce((s,[c])=>s+x.m[c],0)); if(tot.length>=TEM_SEUIL) a.tot={n:tot.length, med:temMed(tot)};
  const du=rows.filter(x=>x.fin&&x.fin<auj).map(x=>Math.max(1,temMoisN(x.fin)-temMoisN(x.debut))); if(du.length>=TEM_SEUIL) a.duree=temMed(du);
  // Croisement : situation selon le type de logement (seulement les types comptant assez de réponses)
  TEM_Q.find(Q=>Q.k==='logt').o.forEach(([c])=>{ const g=rows.filter(x=>x.r.logt===c); if(g.length<TEM_SEUIL) return; const l=g.map(x=>x.m.log).filter(x=>x!=null);
    a.parLogt[c]={n:g.length, epargne:Math.round(g.filter(x=>x.r.finmois==='conf'||x.r.finmois==='peu').length/g.length*100), adapt:Math.round(g.reduce((s,x)=>s+x.r.adapt,0)/g.length*10)/10, loyer:l.length>=TEM_SEUIL?temMed(l):null}; });
  // Évolution : une réponse compte pour chaque année (et chaque mois) couverts par le VI ; seules les périodes comptant assez de réponses sont gardées
  const ans={}, mois={}, nAuj=temMoisN(auj), stat=g=>{ const l=g.map(x=>x.m.log).filter(x=>x!=null), moy=k=>Math.round(g.reduce((s,x)=>s+x.r[k],0)/g.length*100)/100, part=(k,c)=>Math.round(g.filter(x=>c.includes(x.r[k])).length/g.length*100);
    return {n:g.length, global:moy('global'), adapt:moy('adapt'), vie:moy('vie'), secu:moy('secu'), ep:part('finmois',['conf','peu']), reco:part('reco',['oui','plutot']), via:Math.round(g.filter(x=>x.type==='via').length/g.length*100), loyer:l.length>=TEM_SEUIL?temMed(l):null}; };
  rows.forEach(x=>{ const d=temMoisN(x.debut), f=Math.min(nAuj, x.fin?temMoisN(x.fin):nAuj);
    for(let y=Math.floor(d/12); y<=Math.floor(f/12); y++) (ans[y]??=[]).push(x);
    for(let m=Math.max(d,nAuj-TEM_EVOL_MOIS+1); m<=f; m++) (mois[m]??=[]).push(x); });
  a.parAn={}; a.parMois={};
  Object.entries(ans).forEach(([y,g])=>{ if(g.length>=TEM_SEUIL) a.parAn[y]=stat(g); });
  Object.entries(mois).forEach(([m,g])=>{ if(g.length>=TEM_SEUIL) a.parMois[Math.floor(m/12)+'-'+String(m%12+1).padStart(2,'0')]=stat(g); });
  return a;
}
// Tout ce que le site public reçoit : uniquement des totaux par groupe, les quartiers cités et les témoignages publiés
function temStats(rows){
  const grp=l=>l.length>=TEM_SEUIL?temAgreger(l):null, par={};
  rows.forEach(x=>{ const p=(par[x.pays]??={l:[],z:{}}); p.l.push(x); (p.z[x.zone]??=[]).push(x); });
  const pays={}; Object.entries(par).forEach(([p,o])=>{ const zones={}; Object.entries(o.z).forEach(([z,l])=>zones[z]={n:l.length, a:grp(l)}); pays[p]={n:o.l.length, a:grp(o.l), zones}; });
  const quartiers={};
  Object.values(par).forEach(o=>Object.entries(o.z).forEach(([z,l])=>{ const k={};
    l.forEach(x=>{ if(!x.quartier) return; const c=temCleQuartier(x.quartier); if(!c) return; const e=(k[c]??={n:0,f:{}}); e.n++; e.f[x.quartier]=(e.f[x.quartier]||0)+1; });
    const li=Object.values(k).filter(e=>e.n>=TEM_QUARTIER_MIN).map(e=>[Object.entries(e.f).sort((x,y)=>y[1]-x[1]||x[0].localeCompare(y[0]))[0][0], e.n]).sort((x,y)=>y[1]-x[1]||x[0].localeCompare(y[0]));
    if(li.length) quartiers[z]=li; }));
  const textes=rows.filter(x=>x.texte&&x.statut==='publie').sort((x,y)=>(y.id||0)-(x.id||0)).slice(0,300)
    .map(x=>({pays:x.pays, zone:x.zone, type:x.type, de:x.debut.slice(0,4), a:(x.fin||x.debut).slice(0,4), cours:!x.fin||x.fin>=temMoisCourant(), note:x.r.global, texte:x.texte}));
  return {seuil:TEM_SEUIL, n:rows.length, nPays:Object.keys(pays).length, monde:grp(rows), pays, quartiers, textes};
}
/* TEM_COMMUN_FIN */

/* Échanges avec le serveur : statistiques publiques, question d'entrée, envoi d'une réponse, espace admin */
const TEM_DEMO=false;
const temStore={
  charger(force){ if((st.tem&&!force)||st.temLoad) return; st.temLoad=true;
    getJson('/api/temoignages'+(force?'?v='+Date.now():'')).then(d=>{ st.tem=d; }).catch(e=>{ if(e&&e.blocked) return blockNow(e.blocked.until); st.tem=st.tem||{indisponible:true}; })
      .finally(()=>{ st.temLoad=false; if(String(st.vue||'').startsWith('temoignages')) render(); }); },
  acces(reponse,altcha){ return apiPost('/api/temoignages/acces',{reponse,altcha}).then(r=>{ if(r.blocked) blockNow(r.until);
    if(r.prochain){ try{ localStorage.setItem('temFait',new Date(r.prochain).toISOString()); }catch(e){} render(); } return r; }); },
  envoyer(body){ return apiPost('/api/temoignages',body).then(r=>{ if(r.blocked) blockNow(r.until); return r; }); },
  adminCharger(force){ if((st.temAdm!==undefined&&!force)||st.temAdmLoad) return; st.temAdmLoad=true; if(st.temAdm===undefined) st.temAdm=null;
    getJson('/api/admin/temoignages').then(d=>{ st.temAdm=d; }).catch(e=>{ if(e&&e.blocked) return blockNow(e.blocked.until); st.temAdm={indisponible:true}; })
      .finally(()=>{ st.temAdmLoad=false; if(st.vue==='admin'||st.vue==='admin-temoignages') render(); }); },
  adminAction(p){ return apiPost('/api/admin/temoignages',p).then(r=>{ if(r.blocked) blockNow(r.until); return r; }); },
};

/* ---------- Affichage des statistiques ---------- */
const temQ=k=>TEM_Q.find(Q=>Q.k===k);
const temPct=(x,t)=>t?Math.round(x/t*100):0;
const temPart=(a,k,codes)=>codes.reduce((s,c)=>s+(a.q[k][c]||0),0)/a.n*100;
const TEM_NCOL=['#c0392b','#e08a3c','#c9b037','#7fb35a','#2e8b57'];
// Données du classement et de la carte des pays
const TEM_MES={ global:['Satisfaction globale',a=>a.notes.global.moy,v=>fmt(v,1)+' / 5','Satisf.'], adapt:['Indemnité adaptée au coût de la vie',a=>a.notes.adapt.moy,v=>fmt(v,1)+' / 5','Indemnité adaptée'],
  ep:['Part des volontaires qui épargnent',a=>temPart(a,'finmois',['conf','peu']),v=>fmt(v,0)+' %','Épargnent'], reco:['Part qui recommande la destination',a=>temPart(a,'reco',['oui','plutot']),v=>fmt(v,0)+' %','Recommandent'],
  loyer:['Loyer médian',a=>a.m.log?a.m.log.med:null,v=>ep0(v)+' €','Loyer médian'], vie:['Qualité de vie',a=>a.notes.vie.moy,v=>fmt(v,1)+' / 5','Qualité de vie'], secu:['Sentiment de sécurité',a=>a.notes.secu.moy,v=>fmt(v,1)+' / 5','Sécurité'],
  via:['Part de VIA (les autres sont des VIE)',a=>temVia(a),v=>fmt(v,0)+' %','VIA'] };
function temVia(a){ return Math.round((a.n-a.vie)/a.n*100); }
function temNavLinks(){ return `<a href="/" class="back">← Tous les modules</a><a href="/temoignages">Monde</a><a href="/temoignages-pays">Par pays</a><a href="/temoignages-questionnaire">Répondre au questionnaire</a>`; }
function temBars(a,k,tri){ const Q=temQ(k); let l=Q.o.map(([c,lab])=>({lab,v:a.q[k][c]||0})); if(tri) l.sort((x,y)=>y.v-x.v);
  return `<div class="tbars" role="list" aria-label="${esc(Q.q)}">${l.map(x=>{ const p=temPct(x.v,a.n); return `<div class="tbar" role="listitem"><span class="tlab">${esc(x.lab)}</span><span class="ttrack"><span style="width:${p}%"></span></span><span class="num tval">${p} %</span></div>`; }).join('')}</div>`; }
function temNote(a,k,R){ const N=a.notes[k], Q=temQ(k); if(!N||!N.n) return '';
  return `<div class="tnote"><span class="tlab">${esc(Q.c||Q.q)}${R&&R!==a?`<span class="tref">monde : ${fmt(R.notes[k].moy,1)} / 5</span>`:''}</span><span class="tstack" role="img" aria-label="Répartition des notes de 1 à 5">${N.d.map((c,i)=>c?`<span style="width:${(c/N.n*100).toFixed(1)}%;background:${TEM_NCOL[i]}" title="Note ${i+1} sur 5 : ${temPct(c,N.n)} %"></span>`:'').join('')}</span><strong class="num tval">${fmt(N.moy,1)}<span class="small muted"> / 5</span></strong></div>`; }
function temKpis(a,n,plus=''){ const k=(v,l)=>`<div class="tkpi"><b class="num">${v}</b><span class="small muted">${l}</span></div>`, s5='<span class="small muted"> / 5</span>';
  return `<div class="tkpis">${k(fmt(n,0),'réponse'+(n>1?'s':''))}${plus}${a?k(fmt(a.notes.global.moy,1)+s5,'satisfaction globale')+k(fmt(temPart(a,'finmois',['conf','peu']),0)+' %','épargnent chaque mois')+k(fmt(a.notes.adapt.moy,1)+s5,'indemnité adaptée au coût de la vie')+k(fmt(temPart(a,'reco',['oui','plutot']),0)+' %','recommandent la destination')+k(`${100-temVia(a)} %`,`de VIE · ${temVia(a)} % de VIA`):''}</div>`; }
// Estimations du module Épargne pour une zone ou un pays (moyenne de ses zones), en euros
function temEst(pays,zone){ if(!EP||!H) return null; const l=Object.values(epEstimates()).filter(x=>zone?x.z===zone:x.pays===pays); if(!l.length) return null;
  const e={}; EP_CATS.forEach(([c])=>e[c]=epMoy(l.map(x=>x.e[c]))); return {e, ind:epMoy(l.map(x=>x.ind).filter(x=>x!=null)), n:l.length}; }
// Évolution d'une donnée dans le temps, par année ou par mois (une réponse compte pour chaque période couverte par le VI)
function temEvol(a){
  const parMois=st.temEvG==='mois', src=(parMois?a.parMois:a.parAn)||{}, ks=Object.keys(src).sort(), k=TEM_MES[st.temEv]?st.temEv:'global', M=TEM_MES[k];
  const nom=c=>parMois?`${MONTHS_FR[+c.slice(5)-1]} ${c.slice(2,4)}`:c, long=c=>parMois?`${MONTHS_FR[+c.slice(5)-1]} ${c.slice(0,4)}`:c;
  const pts=ks.map(c=>({c, v:src[c][k], n:src[c].n})).filter(p=>p.v!=null);
  const sel=`<div class="toolbar"><div class="field"><label for="temEv">Donnée suivie</label><select id="temEv">${Object.entries(TEM_MES).map(([c,[l]])=>`<option value="${c}" ${c===k?'selected':''}>${l}</option>`).join('')}</select></div>
    <div class="field"><label>Pas de temps</label><div class="seg" role="group" aria-label="Pas de temps">${[['an','Par année'],['mois','Par mois']].map(([c,l])=>`<button type="button" data-temevg="${c}" aria-pressed="${(c==='mois')===parMois}">${l}</button>`).join('')}</div></div></div>`;
  if(pts.length<2) return `<div class="panel"><h2>Évolution dans le temps</h2>${sel}<p class="muted" style="margin:0">Il faut au moins deux ${parMois?'mois':'années'} comptant ${TEM_SEUIL} réponses pour tracer une évolution${pts.length?` (${parMois?'un seul':'une seule'} pour l’instant : ${long(pts[0].c)})`:''}.</p></div>`;
  const w=isMob()?360:720, h=isMob()?230:220, L=34, R=34, T=30, B=40, vs=pts.map(p=>p.v), mn=Math.min(...vs), mx=Math.max(...vs), pad=(mx-mn)*0.25||Math.abs(mx)*0.1||1, lo=mn-pad, hi=mx+pad;
  const x=i=>L+i*(w-L-R)/(pts.length-1), y=v=>T+(h-T-B)*(hi-v)/(hi-lo), d1=pts[0], d2=pts[pts.length-1], diff=d2.v-d1.v, court=v=>M[2](v).replace(' / 5','');
  const dense=pts.length>(isMob()?6:12), pas=Math.ceil(pts.length/(isMob()?4:9)), iMin=vs.indexOf(mn), iMax=vs.indexOf(mx);
  const val=i=>!dense||i===0||i===pts.length-1||i===iMin||i===iMax, axe=i=>!dense||(i%pas===0&&pts.length-1-i>=pas/2)||i===pts.length-1;
  return `<div class="panel"><h2>Évolution dans le temps</h2>${sel}
    <svg class="spark" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(M[0])} ${parMois?'par mois':'par année'} : ${pts.map(p=>long(p.c)+' '+M[2](p.v)).join(', ')}">
      <polyline fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" points="${pts.map((p,i)=>x(i).toFixed(1)+','+y(p.v).toFixed(1)).join(' ')}"/>
      ${pts.map((p,i)=>`<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${dense?3:4.5}" fill="var(--accent)"><title>${long(p.c)} : ${M[2](p.v)} (${p.n} réponses)</title></circle>
        ${val(i)?`<text x="${x(i).toFixed(1)}" y="${(y(p.v)-10).toFixed(1)}" text-anchor="middle" style="font-weight:700;fill:var(--fg)">${court(p.v)}</text>`:''}
        ${axe(i)?`<text x="${x(i).toFixed(1)}" y="${h-20}" text-anchor="middle">${nom(p.c)}</text>${dense?'':`<text x="${x(i).toFixed(1)}" y="${h-6}" text-anchor="middle" opacity=".75">${p.n} rép.</text>`}`:''}`).join('')}</svg>
    <p style="margin:0">${esc(M[0])} : <strong class="num">${M[2](d1.v)}</strong> en ${long(d1.c)}, <strong class="num">${M[2](d2.v)}</strong> en ${long(d2.c)}${Math.abs(diff)<1e-9?' (stable)':` (${diff>0?'en hausse':'en baisse'})`}.</p>
    <p class="small muted" style="margin:0">Une réponse compte pour chaque ${parMois?'mois':'année'} couvert${parMois?'':'e'} par le VI. ${parMois?`Les ${TEM_EVOL_MOIS} derniers mois ; seuls`:'Seules'} les ${parMois?'mois':'années'} comptant au moins ${TEM_SEUIL} réponses sont tracé${parMois?'s':'es'}.${dense?' Survolez un point pour sa valeur.':''}</p></div>`;
}
function temPanels(a,o={}){
  const R=o.ref, est=o.est, P=(t,h)=>`<div class="panel"><h2>${t}</h2>${h}</div>`, sub=t=>`<h3 class="tsub">${t}</h3>`;
  const leg='<p class="small muted" style="margin:0">Barre colorée : part des notes, de 1 (rouge) à 5 (vert). Chiffre : note moyenne.</p>';
  const bud=TEM_POSTES.map(([c,l])=>{ const m=a.m[c]; if(!m) return ''; const e=est?est.e[c]:null;
    return `<div class="tbud"><span>${l}</span><strong class="num">${ep0(m.med)} €</strong><span class="small muted">la moitié des réponses entre ${ep0(m.q1)} et ${ep0(m.q3)} €${e!=null?` · estimation à partir de sources de données publiques : ${ep0(e)} €`:''}</span></div>`; }).join('');
  const budPlus=[a.tot?`Dépenses totales médianes : <strong class="num">${ep0(a.tot.med)} €</strong> par mois.`:'',
    est&&est.ind&&a.m.log?`Le loyer médian représente <strong class="num">${fmt(a.m.log.med/est.ind*100,0)} %</strong> de l’indemnité ${st.mode.toUpperCase()} actuelle (${ep0(est.ind)} €${est.n>1?', moyenne des zones du pays':''}).`:''].filter(Boolean);
  const pl=Object.entries(a.parLogt);
  return `${temEvol(a)}
  <div class="grid2">${P('Satisfaction',`<div class="tnotes">${['global','mission','encadr','admin','vie','social','secu'].map(k=>temNote(a,k,R)).join('')}</div>${leg}`)}
    ${P('Fins de mois',temBars(a,'finmois')+`<div class="tnotes">${temNote(a,'adapt',R)}</div>`+sub(esc(temQ('prix').q))+temBars(a,'prix'))}</div>
  <div class="grid2">${P('Budget mensuel médian',(bud?`<div class="tbuds">${bud}</div>`:'<p class="muted" style="margin:0">Pas encore assez de montants renseignés.</p>')+budPlus.map(t=>`<p style="margin:0">${t}</p>`).join('')+'<p class="small muted" style="margin:0">Montants en euros par mois (convertis au taux de change du mois de la réponse). Médiane : la moitié des volontaires paie moins, l’autre moitié paie plus.</p>')}
    ${P('Logement',temBars(a,'logt')+sub(esc(temQ('rech').q))+temBars(a,'rech')+`<div class="tnotes">${temNote(a,'logdif',R)}</div>`)}</div>
  <div class="grid2">${P('Ce qui pèse sur le budget',sub(esc(temQ('poste').q))+temBars(a,'poste',true)+sub(esc(temQ('renonc').q))+temBars(a,'renonc',true))}
    ${P('Transports et prises en charge',temBars(a,'transp',true)+sub(esc(temQ('voiture').q))+temBars(a,'voiture')+sub(esc(temQ('aide').q))+temBars(a,'aide',true))}</div>
  <div class="grid2">${P('Selon le type de logement',pl.length?`<div class="tscroll"><table class="list fit"><thead><tr><th>Logement</th><th class="r">Épargnent</th><th class="r">Indemnité adaptée</th><th class="r">Loyer médian</th></tr></thead><tbody>${pl.map(([c,x])=>`<tr><td>${esc(temQ('logt').o.find(y=>y[0]===c)[1])} <span class="small muted">(${x.n})</span></td><td class="r num">${x.epargne} %</td><td class="r num">${fmt(x.adapt,1)} / 5</td><td class="r num">${x.loyer==null?'—':ep0(x.loyer)+' €'}</td></tr>`).join('')}</tbody></table></div><p class="small muted" style="margin:0">Seuls les types de logement comptant au moins ${TEM_SEUIL} réponses sont affichés.</p>`:`<p class="muted" style="margin:0">Pas encore ${TEM_SEUIL} réponses pour un même type de logement.</p>`)}
    ${P('Et après ?',sub(esc(temQ('reco').q))+temBars(a,'reco')+sub(esc(temQ('suite').q))+temBars(a,'suite',true)+`<p class="small muted" style="margin:0">${a.enCours} VI en cours et ${a.n-a.enCours} terminé(s)${a.duree?` ; durée médiane des VI terminés : ${a.duree} mois`:''} ; ${a.vie} VIE et ${a.n-a.vie} VIA.</p>`)}</div>`;
}
function temTextes(l,titre){ if(!l.length) return ''; const n=st.temTx||4;
  return `<div class="panel"><h2>${titre}</h2>${l.slice(0,n).map(x=>`<blockquote class="tquote"><span style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(x.texte)}</span>
    <footer class="small muted">${x.type.toUpperCase()} · ${esc(zoneLabel(x.zone))} · ${x.de}${x.a!==x.de?'–'+x.a:''}${x.cours?' · en cours':''} · satisfaction ${x.note} / 5</footer></blockquote>`).join('')}
    ${l.length>n?`<div><button type="button" class="btn ghost" id="temTxPlus">Voir plus de témoignages (${l.length-n})</button></div>`:''}
    <p class="small muted" style="margin:0">Chaque témoignage reflète l’opinion de son auteur. Il est relu avant d’être affiché ; pour demander un retrait, utilisez le <a href="/mentions-legales">formulaire de contact</a>.</p></div>`; }
const temDemoNote=()=>TEM_DEMO?'<div class="note small"><strong>Maquette :</strong> les réponses affichées ici sont des exemples inventés pour montrer la présentation. Le vrai site n’affiche que les réponses réellement envoyées, et démarre donc vide.</div>':'';
const temAttente=t=>`<section class="view"><h1>${t}</h1><p class="muted">${st.tem&&st.tem.indisponible?'Résultats indisponibles pour l’instant. Réessayez dans un instant.':'Chargement des résultats…'}</p></section>`;
const temAppel=t=>`<div class="note" style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between"><span>${t}</span><a class="btn" href="/temoignages-questionnaire">Répondre au questionnaire</a></div>`;
const temRegles=()=>`<p class="small muted" style="margin:0">Questionnaire anonyme : ni nom, ni e-mail. Les statistiques d’un groupe (monde, pays, zone) ne s’affichent qu’à partir de ${TEM_SEUIL} réponses, pour que personne ne soit reconnaissable. Une réponse par personne tous les ${TEM_DELAI_MOIS} mois. Ces chiffres reflètent les réponses reçues, pas un sondage représentatif.</p>`;

/* ---------- Page Monde ---------- */
V.temoignages=()=>{
  temStore.charger(); const T=st.tem; if(!T||T.indisponible) return temAttente('Témoignages de volontaires');
  const a=T.monde, k=`<div class="tkpi"><b class="num">${T.nPays}</b><span class="small muted">pays représenté${T.nPays>1?'s':''}</span></div>`, mes=TEM_MES[st.temMes]?st.temMes:'global';
  return `<section class="view"><h1>Témoignages de volontaires · Monde</h1>
  <p class="muted" style="margin:0;max-width:75ch">Logement, budget, fins de mois, satisfaction : ce que répondent les VIE et VIA du monde entier à un même questionnaire anonyme.</p>
  ${temDemoNote()}${temKpis(a,T.n,k)}
  ${temAppel(a?'En VI ou ancien volontaire ? Cinq minutes pour aider les suivants.':`Il faut au moins ${TEM_SEUIL} réponses pour afficher les statistiques : ${T.n} reçue${T.n>1?'s':''} pour l’instant. Soyez parmi les premiers.`)}
  ${a?`<div class="panel cmpmap"><div class="phead"><h2 style="margin:0" id="temMapTitle">${esc(TEM_MES[mes][0])} par pays</h2></div>
    <div class="toolbar"><div class="field"><label for="temMes">Donnée affichée</label><select id="temMes">${Object.entries(TEM_MES).map(([c,[l]])=>`<option value="${c}" ${c===mes?'selected':''}>${l}</option>`).join('')}</select></div></div>
    <div id="temMap" class="mapbox"><p class="muted" style="margin:0;padding:20px">Chargement de la carte…</p></div><div id="temLegend" class="maplegend"></div></div>
  <div class="panel"><h2 style="margin:0">Classement des pays</h2><div id="temTable"></div></div>
  ${temPanels(a)}`:''}
  ${temTextes(T.textes,'Derniers témoignages')}
  ${temRegles()}</section>`;
};
function temClassement(){
  const box=$('#temTable'), T=st.tem; if(!box||!T||!T.pays) return;
  const rows=Object.entries(T.pays).filter(([,p])=>p.a).map(([p,o])=>({p,n:o.n,a:o.a})), peu=Object.entries(T.pays).filter(([,p])=>!p.a).sort((x,y)=>y[1].n-x[1].n);
  const so=st.temSort||{k:TEM_MES[st.temMes]?st.temMes:'global',asc:false}, f=so.k==='pays'?(r=>titleCase(r.p)):so.k==='n'?(r=>r.n):(r=>TEM_MES[so.k][1](r.a));
  rows.sort((x,y)=>{ const u=f(x), v=f(y); if(u==null||v==null) return (u==null)-(v==null); const d=typeof u==='string'?u.localeCompare(v,'fr'):u-v; return so.asc?d:-d; });
  const cols=[['pays','Pays',''],['n','Réponses','r'],['global',TEM_MES.global[3],'r'],['adapt',TEM_MES.adapt[3],'r hide-sm'],['ep',TEM_MES.ep[3],'r'],['reco',TEM_MES.reco[3],'r hide-sm'],['loyer',TEM_MES.loyer[3],'r hide-sm'],['via',TEM_MES.via[3],'r hide-sm']];
  const th=([c,l,cl])=>{ const on=c===so.k; return `<th class="${cl}" aria-sort="${on?(so.asc?'ascending':'descending'):'none'}"><button type="button" class="linkbtn epsort" data-temsort="${c}" title="Trier selon cette colonne">${l}${on?(so.asc?' ▲':' ▼'):''}</button></th>`; };
  const cell=(r,c,cl)=>{ const v=TEM_MES[c][1](r.a); return `<td class="${cl} num">${v==null?'—':TEM_MES[c][2](v)}</td>`; };
  box.innerHTML=(rows.length?`<div class="tscroll cmptab"><table class="list"><thead><tr>${cols.map(th).join('')}</tr></thead><tbody>${rows.map(r=>`<tr><td><a href="/temoignages-pays" data-tempays="${esc(r.p)}">${esc(titleCase(r.p))}</a></td><td class="r num">${r.n}</td>${cols.slice(2).map(([c,,cl])=>cell(r,c,cl)).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="small muted" style="margin:0">Cliquez sur le nom d’une colonne pour trier. Toucher un pays ouvre ses résultats détaillés.</p>`:`<p class="muted" style="margin:0">Aucun pays n’a encore ${TEM_SEUIL} réponses.</p>`)
    +(peu.length?`<p class="small muted" style="margin:0">Pas encore ${TEM_SEUIL} réponses : ${peu.map(([p,o])=>`<a href="/temoignages-pays" data-tempays="${esc(p)}">${esc(titleCase(p))}</a> (${o.n})`).join(', ')}.</p>`:'');
}
async function temMap(){
  try{ await cmpLoad(); } catch(e){ const m=$('#temMap'); if(m) m.innerHTML='<p class="muted" style="padding:20px;margin:0">Carte indisponible (connexion).</p>'; return; }
  const box=$('#temMap'), T=st.tem; if(!box||st.vue!=='temoignages'||!T||!T.pays) return;
  const mk=TEM_MES[st.temMes]?st.temMes:'global', M=TEM_MES[mk], iso={};
  Object.entries(T.pays).forEach(([p,o])=>{ const id=PAYS_ISO[p]; if(!id||!o.a) return; const v=M[1](o.a); if(v!=null) iso[id]={p,v,n:o.n,via:temVia(o.a)}; });
  const xs=Object.values(iso).map(o=>o.v).sort((a,b)=>a-b), l0=xs.length?xs[0]:0, l1=xs.length?xs[xs.length-1]:1, color=cmpColor(l0,l1===l0?l0+1:l1);
  box.innerHTML=''; const W=box.clientWidth||900, Hh=Math.round(W*0.5);
  const svg=d3.select(box).append('svg').attr('viewBox',`0 0 ${W} ${Hh}`).attr('class','mapsvg');
  const feats=topojson.feature(cmpTopo,cmpTopo.objects.countries).features.filter(f=>f.properties.name!=='Antarctica');
  const path=d3.geoPath(d3.geoNaturalEarth1().fitSize([W,Hh],{type:'FeatureCollection',features:feats}));
  const g=svg.append('g'), tip=d3.select(box).append('div').attr('class','maptip').style('display','none');
  g.selectAll('path').data(feats).join('path').attr('d',path)
    .attr('fill',f=>iso[f.id]?color(iso[f.id].v):'var(--maprest)').attr('stroke','var(--mapline)').attr('stroke-width',0.4).attr('vector-effect','non-scaling-stroke')
    .on('mousemove click',(ev,f)=>{ const d=iso[f.id], [mx,my]=d3.pointer(ev,box);
      tip.style('display','block').style('left',Math.max(0,Math.min(mx+14,W-230))+'px').style('top',(my+12)+'px')
        .html(d?`<strong>${esc(titleCase(d.p))}</strong><br><strong>${M[2](d.v)}</strong><br><span class="small">${d.n} réponses · VIE ${100-d.via} % · VIA ${d.via} %</span>`:`<strong>${esc(f.properties.name)}</strong><br><span class="small">pas encore ${TEM_SEUIL} réponses</span>`); })
    .on('mouseleave',()=>tip.style('display','none'));
  const zoom=d3.zoom().scaleExtent([1,12]).translateExtent([[0,0],[W,Hh]]).on('zoom',ev=>g.attr('transform',ev.transform)); svg.call(zoom);
  const zb=d3.select(box).append('div').attr('class','mapzoom');
  zb.append('button').attr('type','button').text('+').attr('aria-label','Zoomer').on('click',()=>svg.transition().call(zoom.scaleBy,1.6));
  zb.append('button').attr('type','button').text('−').attr('aria-label','Dézoomer').on('click',()=>svg.transition().call(zoom.scaleBy,1/1.6));
  zb.append('button').attr('type','button').text('⟲').attr('aria-label','Toute la planète').on('click',()=>svg.transition().call(zoom.transform,d3.zoomIdentity));
  const stops=[0,.25,.5,.75,1].map(t=>color(l0+(l1-l0)*t));
  $('#temLegend').innerHTML=xs.length?`<span class="small muted">${M[2](l0)}</span><span class="ramp" style="background:linear-gradient(90deg,${stops.join(',')})"></span><span class="small muted">${M[2](l1)}</span><span class="small muted">· pays en gris : moins de ${TEM_SEUIL} réponses</span>`:`<span class="small muted">Aucun pays n’a encore ${TEM_SEUIL} réponses.</span>`;
}
function temMount(view){ if(view==='temoignages'){ temClassement(); temMap(); } if(view==='temoignages-repondre') temQFiltre(); }

/* ---------- Page Par pays (puis par zone) ---------- */
// Zones en vigueur (plus celles qui ont déjà des réponses, pour les pages de résultats)
function temZonesOk(){ if(st.temZA&&st.temZA.H===H) return st.temZA.z; const z=temZonesActives(H.zones); st.temZA={H,z}; return z; }
const temPaysListe=plus=>[...new Set([...Object.values(temZonesOk()).map(z=>z.p), ...(plus||[])])].sort((a,b)=>a.localeCompare(b,'fr'));
const temZonesDe=(p,plus)=>[...new Set([...Object.keys(temZonesOk()).filter(z=>H.zones[z].p===p), ...(plus||[])])].sort((a,b)=>zoneLabel(a).localeCompare(zoneLabel(b),'fr'));
// Quartiers les plus cités d'un pays : choix de la zone d'indemnité, puis classement des quartiers de cette zone
function temQuartiers(T,zones,zone){
  const nb=z=>(T.quartiers[z]||[]).reduce((s,q)=>s+q[1],0), zq=zones.filter(z=>(T.quartiers[z]||[]).length);
  if(!zq.length) return `<div class="panel"><h2>Quartiers les plus cités</h2><p class="muted" style="margin:0">Aucun quartier n’a encore été indiqué dans ce pays.</p></div>`;
  const z=zone&&zq.includes(zone)?zone:(zq.includes(st.temQZ)?st.temQZ:[...zq].sort((a,b)=>nb(b)-nb(a))[0]), l=T.quartiers[z], vus=st.temQTout===z?l:l.slice(0,10);
  return `<div class="panel"><h2>Quartiers les plus cités</h2>
    ${zq.length>1?`<div class="toolbar"><div class="field"><label for="temQZ">Zone d’indemnité</label><select id="temQZ">${zq.map(c=>`<option value="${esc(c)}" ${c===z?'selected':''}>${esc(zoneLabel(c))} (${T.quartiers[c].length} quartier${T.quartiers[c].length>1?'s':''})</option>`).join('')}</select></div></div>`:`<p class="small muted" style="margin:0">${esc(zoneLabel(z))}</p>`}
    <div class="tbars">${vus.map(([q,n],k)=>`<div class="tbar"><span class="tlab">${k+1}. ${esc(q)}</span><span class="ttrack"><span style="width:${temPct(n,l[0][1])}%"></span></span><span class="num tval">${n}</span></div>`).join('')}</div>
    ${l.length>10?`<div><button type="button" class="linkbtn" id="temQTout" data-z="${esc(z)}">${st.temQTout===z?'Voir moins':`Voir les ${l.length-10} autres quartiers`}</button></div>`:''}
    <p class="small muted" style="margin:0">Nombre de réponses par quartier de résidence.</p></div>`;
}
V['temoignages-pays']=()=>{
  temStore.charger(); const T=st.tem; if(!T||T.indisponible) return temAttente('Témoignages par pays');
  const liste=temPaysListe(Object.keys(T.pays)), pays=liste.includes(st.temP)?st.temP:(H.zones[st.zone]?.p||liste[0]), zones=temZonesDe(pays,Object.keys(T.pays[pays]?.zones||{})), zone=zones.includes(st.temZ)?st.temZ:'';
  st.temP=pays; st.temZ=zone;
  const P=T.pays[pays]||{n:0,a:null,zones:{}}, G=zone?(P.zones[zone]||{n:0,a:null}):P, nom=zone?zoneLabel(zone):titleCase(pays);
  const tx=T.textes.filter(x=>zone?x.zone===zone:x.pays===pays), zl=zones.filter(z=>P.zones[z]);
  return `<section class="view"><h1>Témoignages par pays</h1>
  <p class="muted" style="margin:0;max-width:75ch">Choisissez un pays pour voir les réponses de toutes ses zones d’indemnité, puis une zone pour le détail d’une ville ou d’une région.</p>
  ${temDemoNote()}
  <div class="toolbar"><div class="field"><label for="temPays">Pays</label><select id="temPays">${liste.map(p=>`<option value="${esc(p)}" ${p===pays?'selected':''}>${esc(titleCase(p))}${T.pays[p]?` (${T.pays[p].n})`:''}</option>`).join('')}</select></div>
    ${zones.length>1?`<div class="field"><label for="temZone">Zone</label><select id="temZone"><option value="">Toutes les zones du pays (${P.n})</option>${zones.map(z=>`<option value="${esc(z)}" ${z===zone?'selected':''}>${esc(zoneLabel(z))}${P.zones[z]?` (${P.zones[z].n})`:''}</option>`).join('')}</select></div>`:''}</div>
  <h2 style="margin:0">${esc(nom)}</h2>
  <p class="small" style="margin:0"><a href="${ficheHref(ficheSlug(pays))}">Fiche pays : indemnité, pouvoir d’achat et épargne ${esc(ficheDans(pays))} →</a></p>
  ${temKpis(G.a,G.n)}
  ${G.a?'':temAppel(`${G.n?`${G.n} réponse${G.n>1?'s':''} pour l’instant` :'Aucune réponse pour l’instant'} : les statistiques s’affichent à partir de ${TEM_SEUIL} réponses.${zone&&P.a?' Les résultats de tout le pays sont disponibles : choisissez « Toutes les zones du pays ».':''}`)}
  ${G.a?temPanels(G.a,{ref:T.monde, est:temEst(pays,zone)}):''}
  ${!zone&&zl.length>1?`<div class="panel"><h2>Zones du pays</h2><div class="tscroll"><table class="list fit"><thead><tr><th>Zone</th><th class="r">Réponses</th><th class="r">Satisfaction</th><th class="r">Épargnent</th><th class="r hide-sm">Loyer médian</th><th class="r hide-sm">VIE / VIA</th></tr></thead><tbody>
    ${zl.sort((x,y)=>P.zones[y].n-P.zones[x].n).map(z=>{ const g=P.zones[z], c=k=>{ const v=g.a?TEM_MES[k][1](g.a):null; return v==null?'—':TEM_MES[k][2](v); };
      return `<tr><td><button type="button" class="linkbtn" data-temzone="${esc(z)}">${esc(zoneLabel(z))}</button></td><td class="r num">${g.n}</td><td class="r num">${c('global')}</td><td class="r num">${c('ep')}</td><td class="r num hide-sm">${c('loyer')}</td><td class="r num hide-sm">${g.a?`${100-temVia(g.a)} % / ${temVia(g.a)} %`:'—'}</td></tr>`; }).join('')}</tbody></table></div>
    <p class="small muted" style="margin:0">« — » : moins de ${TEM_SEUIL} réponses dans la zone.</p></div>`:''}
  ${temQuartiers(T,zones,zone)}
  ${temTextes(tx,'Témoignages · '+esc(nom))}
  ${G.a?temAppel('Vous avez fait votre VI ici ? Ajoutez votre réponse.'):''}
  ${temRegles()}</section>`;
};

/* ---------- Questionnaire ---------- */
const TEM_QUARTIERS_VUS=7;   // quartiers proposés d'emblée ; les suivants derrière « Voir plus »
// Filtre la liste des quartiers pendant la saisie (sans redessiner la page, pour garder le curseur dans le champ)
function temQFiltre(){ const i=$('#tfQuartier'), l=$('#temQList'); if(!i||!l) return; const k=temCleQuartier(i.value);
  l.querySelectorAll('[data-temq]').forEach(b=>{ const c=temCleQuartier(b.dataset.temq); b.classList.toggle('miss',!!k&&!c.includes(k)); b.classList.toggle('hit',!!k&&c.includes(k)); b.setAttribute('aria-pressed',String(c===k)); }); }
const temFait=()=>{ try{ const d=localStorage.getItem('temFait'); return d&&new Date(d)>new Date()?new Date(d):null; }catch(e){ return null; } };
const temNum=s=>{ const t=String(s??'').replace(/[\s\u00a0\u202f]/g,'').replace(',','.'); return t===''?undefined:(/^\d+(\.\d+)?$/.test(t)?parseFloat(t):NaN); };
function temFInit(){ if(st.temF) return st.temF; const ok=temZonesOk(), z=ok[st.zone]?st.zone:Object.keys(ok)[0], y=CURRENT_MONTH.slice(0,4);
  return st.temF={acces:'', ouvert:false, step:0, d:{type:st.mode==='via'?'via':'vie', pays:H.zones[z].p, zone:z, dM:'', dA:y, fM:'', fA:y, quartier:'', dev:'loc', m:{}, r:{}, texte:'', accord:false}}; }
function temQHTML(Q,d){ const v=d.r[Q.k], multi=Q.t==='multi';
  if(Q.t==='note'){ const L=Q.e||['Très insatisfait(e)','Très satisfait(e)'];
    return `<fieldset class="tq"><legend>${esc(Q.q)}</legend><div class="tscale"><span class="small muted">${L[0]}</span><div class="tchips">${[1,2,3,4,5].map(i=>`<label><input type="radio" name="tq_${Q.k}" value="${i}" ${v===i?'checked':''}>${i}</label>`).join('')}</div><span class="small muted">${L[1]}</span></div></fieldset>`; }
  return `<fieldset class="tq"><legend>${esc(Q.q)}${multi?' <span class="small muted">· plusieurs réponses possibles</span>':''}</legend><div class="tchips">${Q.o.map(([c,l])=>`<label><input type="${multi?'checkbox':'radio'}" name="tq_${Q.k}" value="${c}" ${(multi?(v||[]).includes(c):v===c)?'checked':''}>${esc(l)}</label>`).join('')}</div></fieldset>`; }
function temCollect(){ const f=$('#temForm'), d=st.temF&&st.temF.d; if(!f||!d) return;
  TEM_Q.forEach(Q=>{ const els=[...f.querySelectorAll(`[name="tq_${Q.k}"]`)]; if(!els.length) return; const c=els.filter(e=>e.checked).map(e=>e.value); d.r[Q.k]=Q.t==='multi'?c:Q.t==='note'?(c[0]?+c[0]:undefined):c[0]; });
  const set=(k,id)=>{ const e=f.querySelector('#'+id); if(e) d[k]=e.value; };
  set('pays','tfPays'); set('zone','tfZone'); set('dM','tfDM'); set('dA','tfDA'); set('fM','tfFM'); set('fA','tfFA'); set('quartier','tfQuartier'); set('texte','tfTexte');
  const t=f.querySelector('[name=tfType]:checked'); if(t) d.type=t.value;
  const dv=f.querySelector('[name=tfDev]:checked'); if(dv) d.dev=dv.value; const ac=f.querySelector('#tfAccord'); if(ac) d.accord=ac.checked;
  TEM_POSTES.forEach(([p])=>{ const e=f.querySelector('#tfM_'+p); if(e) d.m[p]=e.value; }); }
function temBody(d){ const dv=H.zones[d.zone]?.d||'EUR', m={}; TEM_POSTES.forEach(([p])=>{ const x=temNum(d.m[p]); if(x!==undefined) m[p]=x; });
  return {type:d.type, zone:d.zone, debut:d.dM?`${d.dA}-${d.dM}`:'', fin:d.fM?`${d.fA}-${d.fM}`:'', quartier:d.quartier.trim(), dev:d.dev==='eur'||dv==='EUR'?'EUR':dv, m, r:d.r, texte:d.texte.trim()}; }
// Contrôle de l'étape affichée : message d'erreur, ou '' si tout est rempli
function temEtapeErr(F){ const d=F.d, s=TEM_ETAPES[F.step][0], b=temBody(d);
  if(s==='vi'){ if(!d.dM) return 'Indiquez le mois de début de votre VI.'; if(!d.fM) return 'Indiquez le mois de fin de votre VI (la fin prévue s’il est en cours).';
    const full={...b, dev:'EUR', m:{log:0}, texte:'', r:Object.fromEntries(TEM_Q.map(Q=>[Q.k,Q.t==='note'?3:Q.t==='un'?Q.o[0][0]:[Q.o[0][0]]]))}, v=temValider(full,{zones:temZonesOk(), mois:CURRENT_MONTH, fx:()=>1}); return v.error||''; }
  for(const Q of TEM_Q.filter(Q=>Q.s===s)){ const v=d.r[Q.k]; if(v==null||(Array.isArray(v)&&!v.length)) return `Répondez à la question « ${Q.q} ».`;
    if(Q.t==='multi'){ const seul=Q.o[Q.o.length-1]; if(v.includes(seul[0])&&v.length>1) return `« ${Q.q} » : « ${seul[1]} » ne se combine pas avec une autre réponse.`; } }
  if(s==='budget'){ for(const [p,l] of TEM_POSTES){ const x=temNum(d.m[p]); if(Number.isNaN(x)) return `Montant « ${l} » : indiquez un nombre, sans lettres.`; } if(temNum(d.m.log)===undefined) return 'Indiquez votre loyer mensuel (0 si vous ne payez rien).'; }
  if(s==='envoi'&&d.texte.trim()&&!d.accord) return 'Cochez la case pour autoriser la publication de votre témoignage, ou effacez le texte.';
  return ''; }
V['temoignages-repondre']=()=>{
  temStore.charger(); const F=temFInit(), d=F.d, fait=temFait();
  const tete=`<h1>Répondre au questionnaire</h1>`;
  if(F.fini) return `<section class="view">${tete}<div class="panel"><h2>Merci pour votre réponse !</h2><p style="margin:0">Elle est déjà comptée dans les statistiques.${F.texte?' Votre témoignage sera affiché après relecture par l’administrateur.':''}</p>
    <p class="small muted" style="margin:0">Pour demander plus tard le retrait de votre réponse, utilisez le <a href="/mentions-legales">formulaire de contact</a> en indiquant votre zone et les dates de votre VI.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn" href="/temoignages-pays">Voir les résultats de mon pays</a><a class="btn ghost" href="/temoignages">Résultats du monde entier</a></div></div></section>`;
  if(fait) return `<section class="view">${tete}<div class="panel"><h2>Vous avez déjà répondu</h2><p style="margin:0">Une seule réponse par personne tous les ${TEM_DELAI_MOIS} mois, pour que chaque volontaire compte une fois. Prochaine réponse possible le <strong>${fait.toLocaleDateString('fr-FR')}</strong>.</p>
    <div><a class="btn" href="/temoignages">Voir les résultats</a></div></div></section>`;
  if(!F.ouvert) return `<section class="view">${tete}
    <p class="muted" style="margin:0;max-width:75ch">Environ 5 minutes, ${TEM_Q.length+4} questions à choix. Anonyme : ni nom, ni e-mail. Vos réponses alimentent uniquement des statistiques.</p>
    <form class="panel" id="temAcces" novalidate><h2>Une question avant de commencer</h2>
      <p style="margin:0">Seuls les volontaires internationaux (en cours ou anciens) peuvent répondre, pour que les statistiques reflètent uniquement leur expérience. D’où cette question, dont tout volontaire connaît la réponse. Les résultats, eux, sont <a href="/temoignages">visibles par tout le monde</a>.</p>
      <div class="field"><label for="tfAcces">Quel est l’assureur santé choisi par Business France pour couvrir les volontaires ?</label><input type="text" id="tfAcces" maxlength="60" autocomplete="off" value="${esc(F.acces)}" placeholder="Nom de l’assureur"></div>
      <div class="field"><label>Vérification anti-robot</label>${captcha('acap')}</div>
      <div><button class="btn" type="submit">Commencer</button></div></form></section>`;
  const s=TEM_ETAPES[F.step][0], last=F.step===TEM_ETAPES.length-1, dv=H.zones[d.zone]?.d||'EUR', loc=dv!=='EUR', fx=loc?epFx(dv):null;
  const an0=+CURRENT_MONTH.slice(0,4), annees=plus=>Array.from({length:an0+plus-2009},(_,i)=>String(an0+plus-i));
  const moisSel=(idM,idA,m,a,ans)=>`<div style="display:flex;gap:8px"><select id="${idM}" aria-label="Mois"><option value="">Mois…</option>${MONTHS_FR.map((n,i)=>{ const v=String(i+1).padStart(2,'0'); return `<option value="${v}" ${v===m?'selected':''}>${n}</option>`; }).join('')}</select><select id="${idA}" aria-label="Année">${ans.map(y=>`<option ${y===a?'selected':''}>${y}</option>`).join('')}</select></div>`;
  const zs=temZonesDe(d.pays), qs=(st.tem&&st.tem.quartiers&&st.tem.quartiers[d.zone])||[], qv=[...qs.slice(0,TEM_QUARTIERS_VUS), ...qs.slice(TEM_QUARTIERS_VUS).sort((a,b)=>a[0].localeCompare(b[0],'fr'))], qk=temCleQuartier(d.quartier);
  let h='';
  if(s==='vi') h=`<div class="pgrid">
      <div class="field"><label>Type de volontariat</label><div class="tchips">${[['vie','VIE (en entreprise)'],['via','VIA (en administration)']].map(([c,l])=>`<label><input type="radio" name="tfType" value="${c}" ${d.type===c?'checked':''}>${l}</label>`).join('')}</div></div>
      <div class="field"><label for="tfPays">Pays</label><select id="tfPays">${temPaysListe().map(p=>`<option value="${esc(p)}" ${p===d.pays?'selected':''}>${esc(titleCase(p))}</option>`).join('')}</select></div>
      ${zs.length>1?`<div class="field pfull"><label for="tfZone">Zone d’indemnité <span class="small muted" style="text-transform:none;letter-spacing:0">· celle de votre lieu de mission</span></label><select id="tfZone">${zs.map(z=>`<option value="${esc(z)}" ${z===d.zone?'selected':''}>${esc(zoneLabel(z))}</option>`).join('')}</select></div>`:''}
      <div class="field"><label>Début du VI</label>${moisSel('tfDM','tfDA',d.dM,d.dA,annees(0))}</div>
      <div class="field"><label>Fin du VI <span class="small muted" style="text-transform:none;letter-spacing:0">· fin prévue si votre VI est en cours</span></label>${moisSel('tfFM','tfFA',d.fM,d.fA,annees(2))}</div>
      <div class="field pfull"><label for="tfQuartier">Quartier ou commune de résidence <span class="small muted" style="text-transform:none;letter-spacing:0">· facultatif</span></label>
        ${qs.length?`<div class="tchips tqlist${F.qPlus?' open':''}" id="temQList">${qv.map(([l,n],k)=>`<button type="button" class="${k>=TEM_QUARTIERS_VUS?'tqx':''}" data-temq="${esc(l)}" aria-pressed="${temCleQuartier(l)===qk}">${esc(l)} <span class="small">(${n})</span></button>`).join('')}</div>
          ${qs.length>TEM_QUARTIERS_VUS?`<div><button type="button" class="linkbtn" id="temQPlus" aria-expanded="${!!F.qPlus}">${F.qPlus?'Voir moins':`Voir plus (${qs.length-TEM_QUARTIERS_VUS})`}</button></div>`:''}`:''}
        <input type="text" id="tfQuartier" maxlength="40" autocomplete="off" value="${esc(d.quartier)}" placeholder="${qs.length?'Tapez pour chercher un quartier, ou pour en ajouter un':'Nom du quartier ou de la commune'}">
        <span class="small muted">${qs.length?`Les ${Math.min(qs.length,TEM_QUARTIERS_VUS)} quartiers les plus choisis sont proposés${qs.length>TEM_QUARTIERS_VUS?' ; les autres sont rangés par ordre alphabétique et se filtrent en tapant':''}. `:''}Choisissez le vôtre s’il est déjà dans la liste ; sinon tapez-le : il sera proposé aux suivants. N’indiquez ni adresse ni nom de résidence.</span></div></div>`;
  else if(s==='envoi') h=`<div class="field"><label for="tfTexte">Votre témoignage <span class="small muted" style="text-transform:none;letter-spacing:0">· facultatif</span></label>
      <textarea id="tfTexte" rows="6" maxlength="${TEM_TEXTE_MAX}" placeholder="Un conseil, une difficulté concrète, ce que vous auriez aimé savoir avant de partir…">${esc(d.texte)}</textarea>
      <span class="small muted" id="tfCount">${d.texte.length} / ${TEM_TEXTE_MAX} caractères</span></div>
      <div class="note small" style="display:grid;gap:6px"><strong>Avant d’envoyer un témoignage</strong>
        <span>Décrivez votre propre expérience. Ne citez aucun nom de personne ni d’entreprise, n’ajoutez ni lien ni coordonnées. Le texte est relu par l’administrateur, puis affiché avec votre zone, VIE ou VIA et les années de votre VI.</span>
        <label class="tcheck"><input type="checkbox" id="tfAccord" ${d.accord?'checked':''}> J’accepte que ce témoignage soit publié sur le site sous cette forme.</label></div>
      <p class="small muted" style="margin:0">Une seule réponse par personne tous les ${TEM_DELAI_MOIS} mois. Rien ne permet de vous identifier : seul un repère technique rendu illisible sert à appliquer cette limite.</p>`;
  else h=(s==='budget'?`<fieldset class="tq"><legend>Vos dépenses par mois <span class="small muted">· à peu près ; laissez vide ce que vous ne savez pas</span></legend>
      ${loc?`<div class="tchips">${[['loc','En '+dv],['eur','En euros']].map(([c,l])=>`<label><input type="radio" name="tfDev" value="${c}" ${d.dev===c?'checked':''}>${esc(l)}</label>`).join('')}</div>`:''}
      <div class="pgrid">${TEM_POSTES.map(([p,l,hh])=>`<div class="field"><label for="tfM_${p}">${l}${hh?` <span class="small muted" style="text-transform:none;letter-spacing:0">· ${hh}</span>`:''}</label><div class="epin"><input type="text" inputmode="decimal" id="tfM_${p}" value="${esc(d.m[p]??'')}" autocomplete="off"><span>${esc(loc&&d.dev!=='eur'?dv:'€')}</span></div></div>`).join('')}</div>
      ${loc&&fx?`<span class="small muted">Les montants en ${esc(dv)} sont convertis en euros au taux moyen de ${mlabel(fx.m)} : 1 € = ${fmt(fx.fx,fx.fx>=100?2:4)} ${esc(dv)}.</span>`:''}</fieldset>`:'')
    +TEM_Q.filter(Q=>Q.s===s).map(Q=>temQHTML(Q,d)).join('');
  return `<section class="view">${tete}
  <form class="panel" id="temForm" novalidate>
    <div class="tsteps" aria-hidden="true">${TEM_ETAPES.map((e,i)=>`<span class="${i<=F.step?'on':''}"></span>`).join('')}</div>
    <h2 style="margin:0">Étape ${F.step+1} sur ${TEM_ETAPES.length} · ${TEM_ETAPES[F.step][1]}</h2>
    ${h}
    <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between">${F.step?'<button type="button" class="btn ghost" id="temPrev">← Précédent</button>':'<span></span>'}
      ${last?'<button type="button" class="btn" id="temSend">Envoyer ma réponse</button>':'<button type="button" class="btn" id="temNext">Suivant →</button>'}</div>
  </form></section>`;
};
function temAller(n){ st.temF.step=n; render(); window.scrollTo(0,0); const h=document.querySelector('#temForm h2'); if(h){ h.tabIndex=-1; h.focus({preventScroll:true}); } }
document.addEventListener('submit',e=>{ if(e.target.id!=='temAcces') return; const F=temFInit(), b=e.target.querySelector('button'); F.acces=$('#tfAcces').value.trim();
  if(!F.acces){ toast('Indiquez le nom de l’assureur.'); return; } if(!captchaOk('acap')){ toast('Cochez la vérification anti-robot.'); return; } b.disabled=true;
  temStore.acces(F.acces,captchaVal('acap')).then(r=>{ if(r&&r.ok){ F.ouvert=true; F.jeton=r.jeton||''; trackEvent('Témoignages : questionnaire commencé'); render(); } else { b.disabled=false; captchaReset('acap'); toast((r&&r.error)||'Ce n’est pas la bonne réponse : le nom figure sur votre attestation d’assurance de volontaire.'); } })
    .catch(()=>{ b.disabled=false; toast('Vérification impossible : pas de réponse du serveur.'); }); });
document.addEventListener('click',e=>{ const t=e.target;
  const tp=t.closest('[data-tempays]'); if(tp){ st.temP=tp.dataset.tempays; st.temZ=''; st.temTx=0; return; }
  const tz=t.closest('[data-temzone]'); if(tz){ st.temZ=tz.dataset.temzone; st.temTx=0; render(); window.scrollTo(0,0); return; }
  const so=t.closest('[data-temsort]'); if(so){ const k=so.dataset.temsort, cur=st.temSort; st.temSort={k, asc:cur&&cur.k===k?!cur.asc:k==='pays'}; temClassement();
    if(TEM_MES[k]&&k!==st.temMes){ st.temMes=k; const s=$('#temMes'); if(s) s.value=k; const ti=$('#temMapTitle'); if(ti) ti.textContent=TEM_MES[k][0]+' par pays'; temMap(); } return; }
  if(t.closest('#temTxPlus')){ st.temTx=(st.temTx||4)+6; render(); return; }
  const q=t.closest('[data-temq]'); if(q){ temCollect(); const d=st.temF.d; d.quartier=temCleQuartier(d.quartier)===temCleQuartier(q.dataset.temq)?'':q.dataset.temq; render(); return; }
  if(t.closest('#temQPlus')){ temCollect(); st.temF.qPlus=!st.temF.qPlus; render(); return; }
  if(t.closest('#temPrev')){ temCollect(); temAller(st.temF.step-1); return; }
  if(t.closest('#temNext')){ temCollect(); const er=temEtapeErr(st.temF); if(er){ toast(er); return; } temAller(st.temF.step+1); return; }
  if(t.closest('#temSend')){ temCollect(); const F=st.temF, er=temEtapeErr(F); if(er){ toast(er); return; }
    const btn=t.closest('#temSend'), body={...temBody(F.d), jeton:F.jeton||''}; btn.disabled=true;
    temStore.envoyer(body).then(r=>{
      if(r&&r.ok){ const p=new Date(); p.setMonth(p.getMonth()+TEM_DELAI_MOIS); try{ localStorage.setItem('temFait',(r.prochain?new Date(r.prochain):p).toISOString()); }catch(x){}
        trackEvent('Témoignages : réponse envoyée',{zone:F.d.zone}); st.temP=F.d.pays; st.temZ=''; st.temF={fini:true, texte:!!body.texte}; temStore.charger(true); render(); window.scrollTo(0,0); return; }
      if(r&&r.prochain){ try{ localStorage.setItem('temFait',new Date(r.prochain).toISOString()); }catch(x){} render(); return; }
      if(r&&r.acces){ F.ouvert=false; F.jeton=''; toast(r.error||'Vérification expirée : répondez à nouveau à la question d’entrée.'); render(); return; }
      btn.disabled=false; toast((r&&r.error)||'Envoi impossible.'); })
      .catch(()=>{ btn.disabled=false; toast('Envoi impossible : pas de réponse du serveur. Réessayez dans un instant.'); }); return; }
  const ad=t.closest('[data-temadm]'); if(ad){ const a=ad.dataset.temadm, p=a==='quartier'?{action:a, zone:ad.dataset.zone, nom:ad.dataset.nom}:{action:a, id:+ad.dataset.id};
    if(a==='supprimer'&&!confirm('Supprimer définitivement cette réponse (statistiques et témoignage) ?')) return;
    if(a==='quartier'&&!confirm(`Retirer le quartier « ${p.nom} » de toutes les réponses de cette zone ? Les réponses restent comptées dans les statistiques.`)) return;
    temStore.adminAction(p).then(r=>{ toast(r&&r.ok?{publier:'Témoignage publié.',refuser:'Témoignage retiré de l’affichage.',quartier:'Quartier retiré : il n’est plus proposé.',supprimer:'Réponse supprimée.'}[a]:((r&&r.error)||'Action impossible.')); temStore.adminCharger(true); temStore.charger(true); render(); })
      .catch(()=>toast('Action impossible : pas de réponse du serveur.')); return; }
  const tt=t.closest('[data-temtab]'); if(tt){ st.temTab=tt.dataset.temtab; st.temOpen=null; render(); return; }
  const to=t.closest('[data-temopen]'); if(to){ const id=+to.dataset.temopen; st.temOpen=st.temOpen===id?null:id; render(); return; }
  const eg=t.closest('[data-temevg]'); if(eg){ st.temEvG=eg.dataset.temevg; const y=window.scrollY; render(); window.scrollTo(0,y); return; }
  const qt=t.closest('#temQTout'); if(qt){ st.temQTout=st.temQTout===qt.dataset.z?null:qt.dataset.z; render(); return; }
  if(t.closest('#temAdmPlus')){ st.temAn=(st.temAn||25)+50; render(); return; }
  if(t.closest('#temAdmReload')){ temStore.adminCharger(true); render(); return; }
});
document.addEventListener('change',e=>{ const t=e.target;
  if(t.id==='temPays'){ st.temP=t.value; st.temZ=''; st.temTx=0; render(); return; }
  if(t.id==='temZone'){ st.temZ=t.value; st.temTx=0; render(); return; }
  if(t.id==='temMes'){ st.temMes=t.value; st.temSort={k:t.value, asc:false}; const ti=$('#temMapTitle'); if(ti) ti.textContent=TEM_MES[t.value][0]+' par pays'; temClassement(); temMap(); return; }
  if(t.id==='temQZ'){ st.temQZ=t.value; st.temZ=''; const y=window.scrollY; render(); window.scrollTo(0,y); return; }
  if(t.id==='temEv'){ st.temEv=t.value; const y=window.scrollY; render(); window.scrollTo(0,y); return; }
  if(t.id==='temAf'){ st.temAf=t.value; render(); return; }
  if(t.id==='temAp'){ st.temAp=t.value; st.temAn=25; st.temOpen=null; render(); return; }
  if(t.id==='tfPays'){ temCollect(); const d=st.temF.d; d.zone=temZonesDe(d.pays)[0]; d.quartier=''; d.dev='loc'; st.temF.qPlus=false; render(); return; }
  if(t.id==='tfZone'){ temCollect(); st.temF.d.quartier=''; st.temF.d.dev='loc'; st.temF.qPlus=false; render(); return; }
  if(t.name==='tfDev'){ temCollect(); render(); return; }
  // « Rien de tout cela » ne se combine avec aucune autre réponse
  if(t.type==='checkbox'&&t.name&&t.name.startsWith('tq_')&&t.checked){ const Q=temQ(t.name.slice(3)), seul=Q&&Q.o[Q.o.length-1][0];
    document.querySelectorAll(`#temForm [name="${t.name}"]`).forEach(x=>{ if(x!==t&&(t.value===seul||x.value===seul)) x.checked=false; }); }
});
document.addEventListener('input',e=>{ if(e.target.id==='tfQuartier') temQFiltre(); if(e.target.id==='tfTexte'){ const c=$('#tfCount'); if(c) c.textContent=`${e.target.value.length} / ${TEM_TEXTE_MAX} caractères`; } });

/* ---------- Espace admin : témoignages à relire, réponses reçues, quartiers ---------- */
/* ---------- Administration · Épargne en VI (contrôle, lecture seule) ---------- */
// Types de problème (admin) : non mise à jour (rouge), pays voisin (orange), indice des prix particulier (gris)
const EP_ADM_T=[['maj','bad','⏸','Non mise à jour'],['voisin','mid','↔','Pays voisin'],['indice','','📉','Indice des prix particulier'],['saisie','ok','✎','Saisie admin']];
function epAdmTypes(o){ const t=[]; if(o.why) t.push('maj'); if(o.prec==='repli') t.push('voisin'); if(cpiWarnings(EP.pays[o.pays]?.ipc||o.z).length) t.push('indice'); if(o.man&&Object.keys(o.man).length) t.push('saisie'); return t; }
// Tableau admin : toutes les zones, regroupées par pays (pays à problème en tête), filtrées
function epAdmTable(){ const est=Object.values(epEstimates()), q=(st.epAdmQ||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase(), f=st.epAdmF||'';
  const rk=o=>{ const t=epAdmTypes(o); return (t.includes('maj')?4:0)+(t.includes('voisin')?2:0)+(t.includes('indice')?1:0); };
  const keep=o=>(!q||o.z.includes(q)||o.pays.includes(q))&&(!f||(f==='pb'?epWarns(o).length>0:epAdmTypes(o).includes('saisie')));
  const gp={}; est.filter(keep).forEach(o=>(gp[o.pays]??=[]).push(o));
  const grp=Object.entries(gp).map(([p,l])=>({p,l:l.sort((a,b)=>rk(b)-rk(a)||a.z.localeCompare(b.z)),r:Math.max(...l.map(rk))})).sort((a,b)=>b.r-a.r||a.p.localeCompare(b.p));
  if(!grp.length) return '<p class="small muted" style="margin:0">Aucune zone ne correspond.</p>';
  const cell=(o,c)=>`<td class="r num"${o.man[c]?' style="font-weight:700;color:var(--up)" data-tip="Saisie admin"':''}>${ep0(o.e[c])}</td>`;
  return `<div class="tscroll"><table class="list"><thead><tr><th>Zone</th><th>Problème</th><th class="r">Total</th>${EP_CATS.map(([c,l])=>`<th class="r">${esc(l.split(/[ ,]/)[0])}</th>`).join('')}</tr></thead><tbody>
  ${grp.map(g=>(g.l.length>1?`<tr><td colspan="${3+EP_CATS.length}" style="background:rgba(127,127,127,.12);font-weight:700">${esc(titleCase(g.p))} <span class="muted small">· ${g.l.length} zones</span></td></tr>`:'')+g.l.map(o=>{ const ty=epAdmTypes(o);
    return `<tr style="border-left:4px solid var(--${ty.includes('maj')?'down':ty.includes('voisin')?'warn':'line'})"><td${g.l.length>1?' style="padding-left:22px"':''}><button type="button" class="linkbtn" style="text-align:left" data-epadm="${esc(o.z)}">${esc(zoneLabel(o.z))}</button></td>
      <td><span style="display:flex;gap:4px;flex-wrap:wrap">${EP_ADM_T.filter(t=>ty.includes(t[0])).map(([k,c,i,l])=>`<span class="pill ${c}" style="white-space:nowrap">${i} ${l}</span>`).join('')}</span></td>
      <td class="r num" style="white-space:nowrap"><strong>${ep0(o.tot)} €</strong></td>${EP_CATS.map(([c])=>cell(o,c)).join('')}</tr>`; }).join('')).join('')}</tbody></table></div>`; }
// Fiche d'une zone : dépenses par poste (automatique / saisie / aujourd'hui), évolution, saisie
function epAdmFiche(E){ const S=epSerie(E.z), dv=E.dev, P=EP.pays[E.pays], loc=dv!=='EUR';
  const quand=iso=>{ const m=MTLF.format(new Date(iso)); return `${dfr(m.slice(0,10))} ${m.slice(11,16)}`; };
  const w=epWarns(E), pc=k=>E.man[k];
  return `<div class="panel" id="epAdmFiche"><div class="toolbar" style="justify-content:space-between;align-items:flex-start"><div><h2 style="margin:0">${esc(zoneLabel(E.z))}</h2>
    <p class="small muted" style="margin:2px 0 0">Pays : ${esc(titleCase(E.pays))} · relevé de prix ${E.an} (${E.prec==='poste'?'par poste':E.prec==='general'?'niveau général':'pays voisin'})${E.city!==1?` · écart de la ville : ×${fmt(E.city,2)}`:''} · indice : ${esc(cpiCity(P.ipc||E.z))}${loc&&E.fx?` · 1 € = ${fmt(E.fx,E.fx>=100?2:4)} ${esc(dv)} (${mlabel(E.fxM)})`:''}</p>
    ${w.length?`<p class="small" style="margin:4px 0 0">⚠ ${w.map(esc).join(' ; ')}</p>`:''}</div><button type="button" class="btn ghost" id="epAdmClose">Fermer</button></div>
    <div class="tscroll"><table class="list"><thead><tr><th>Poste</th><th class="r">Automatique</th><th>Saisie admin</th><th class="r">Aujourd’hui</th><th></th></tr></thead><tbody>
    ${EP_CATS.map(([k,l],j)=>{ const o=pc(k); return `<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${EP_COL[j]};margin-right:6px"></span>${esc(l)}</td>
      <td class="r num${o?' muted':''}">${ep0(E.auto[k])} €</td>
      <td class="small">${o?`<strong>${fmt(o.v,2)} €</strong> en ${mlabel(o.m)}${o.k==null?' <span class="down">(non mise à jour : indice ou change manquant)</span>':''}<br><span class="muted">source : ${esc(o.src)}${o.at?` · ${quand(o.at)}`:''}</span>`:'<span class="muted">—</span>'}</td>
      <td class="r num"><strong>${ep0(E.e[k])} €</strong></td>
      <td><span style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn ghost" data-epedit="${k}">${o?'Modifier':'Remplacer'}</button>${o?`<button type="button" class="btn ghost" data-epdel="${k}">Supprimer la saisie</button>`:''}</span></td></tr>`; }).join('')}
    <tr><td><strong>Total</strong></td><td class="r num muted">${ep0(EP_CATS.reduce((a,[k])=>a+E.auto[k],0))} €</td><td></td><td class="r num"><strong>${ep0(E.tot)} €</strong></td><td></td></tr></tbody></table></div>
    <h3 style="margin:12px 0 4px">Évolution des dépenses estimées (euros par mois)</h3>
    ${S&&S.tot.some(x=>x!=null)?epLines(S,'Évolution des dépenses estimées de '+zoneLabel(E.z)):'<p class="small muted">Pas assez de données (indice des prix ou taux de change) pour tracer l’évolution.</p>'}
    <p class="small" style="margin:0;display:flex;gap:10px;flex-wrap:wrap"><span><strong>━ Total</strong></span>${EP_CATS.map(([k,l],j)=>`<span><span style="color:${EP_COL[j]}">━</span> ${esc(l)}</span>`).join('')}</p>
    <h3 style="margin:14px 0 4px">Remplacer une dépense</h3>
    <p class="small muted" style="margin:0 0 6px">Votre montant remplace l’estimation automatique de ce poste pour cette zone. Il est valable pour le mois indiqué puis suit l’indice des prix et le taux de change de la zone. « Supprimer la saisie » remet l’estimation automatique.</p>
    <form class="epform" id="epAdmForm" onsubmit="return false">
      <div class="field"><label for="epAdmP">Poste</label><select id="epAdmP">${EP_CATS.map(([k,l])=>`<option value="${k}" ${st.epAdmP===k?'selected':''}>${esc(l)}</option>`).join('')}</select></div>
      <div class="field"><label for="epAdmV">Montant par mois</label><div class="epin"><input type="text" inputmode="decimal" id="epAdmV" autocomplete="off" value="${esc(st.epAdmV||'')}">
        <select id="epAdmD" aria-label="Devise du montant"><option value="EUR">€</option>${loc?`<option value="${esc(dv)}">${esc(dv)}</option>`:''}</select></div></div>
      <div class="field"><label for="epAdmM">Mois où ce montant est valable</label><input type="month" id="epAdmM" max="${CURRENT_MONTH}" value="${esc(st.epAdmM||CURRENT_MONTH)}"></div>
      <div class="field"><label for="epAdmS">Source (obligatoire)</label><input type="text" id="epAdmS" maxlength="300" placeholder="ex. moyenne des annonces de location, juin 2026" autocomplete="off"></div>
      <div><button type="button" class="btn" id="epAdmSave">Enregistrer</button></div>
    </form></div>`; }
function epAdmEtat(){ if(!EP||!H) return null;
  const est=epEstimates(), cur=cmpData().zones.filter(Z=>epRow(Z)), sans=cur.filter(Z=>!est[Z.z]);
  const warn=Object.values(est).map(o=>({o,w:epWarns(o)})).filter(x=>x.w.length);
  return {est, cur, sans, warn, nWhy:warn.filter(x=>x.o.why).length}; }
function epAdmBadge(){ const e=epAdmEtat(); if(!e) return '<span class="pill">chargement…</span>';
  return e.sans.length?`<span class="pill bad">${e.sans.length} zone(s) sans estimation</span>`:`<span class="pill ok">✓ toutes les zones estimées</span>${e.nWhy?`<span class="pill mid">${e.nWhy} estimation(s) non mise(s) à jour</span>`:''}`; }
V['admin-epargne']=()=>{
  if(!st.admin) return adminLogin();
  const e=epAdmEtat(); if(!e) return `<section class="view">${adminHead('Administration · Épargne en VI',true)}<p class="muted">Chargement des estimations…</p></section>`;
  loadStats('30d'); const sd=st.statsData['30d'], pg=sd&&!sd.indisponible&&sd.pages?sd.pages.filter(r=>/epargne/.test(r.x)):null;
  const kpi=(l,v,sub,c)=>`<div class="tkpi"><b class="num ${c||''}">${v}</b><span class="small"><strong>${l}</strong>${sub?`<br><span class="muted">${sub}</span>`:''}</span></div>`;
  const nP=Object.keys(EP.pays).length, prec=k=>Object.values(EP.pays).filter(P=>P.prec===k).length;
  const rk=o=>{ const t=epAdmTypes(o); return (t.includes('maj')?4:0)+(t.includes('voisin')?2:0)+(t.includes('indice')?1:0); };
  const gp={}; e.warn.forEach(x=>(gp[x.o.pays]??=[]).push(x));
  const grp=Object.entries(gp).map(([p,l])=>({p,l:l.sort((a,b)=>rk(b.o)-rk(a.o)||a.o.z.localeCompare(b.o.z)),r:Math.max(...l.map(x=>rk(x.o)))})).sort((a,b)=>b.r-a.r||a.p.localeCompare(b.p));
  const warn=grp.flatMap(g=>g.l);
  return `<section class="view">${adminHead('Administration · Épargne en VI',true)}
  <p class="muted" style="margin:0">Le module ne garde aucune saisie des visiteurs : cet espace sert seulement à contrôler les estimations de dépenses, calculées à partir des sources publiques. Rien ne s’y modifie à la main.</p>
  <div class="tkpis">${kpi('Zones en vigueur estimées',`${e.cur.length-e.sans.length} / ${e.cur.length}`,'zones avec une indemnité ces 6 derniers mois',e.sans.length?'down':'up')}
    ${kpi('Estimations à surveiller',warn.length,'zones signalées par ⚠ dans la comparaison')}
    ${kpi('Non mises à jour',e.nWhy,`estimation restée au niveau de ${EP.annee}`,e.nWhy?'down':'')}
    ${kpi('Pays couverts',nP,`${prec('poste')} par poste · ${prec('general')} niveau général · ${prec('repli')} pays voisin`)}</div>
  <div class="panel"><h2>Mettre à jour les données</h2>
    <p class="small muted" style="margin:0 0 8px">Les estimations suivent l’indice des prix et le taux de change de chaque zone : cet import récupère les derniers taux de change et indices du coût de la vie (le même que dans l’administration Pouvoir d’achat VI). Les estimations sont recalculées dès la fin de l’import.</p>
    <button class="btn ghost" type="button" data-imp="eco">Mettre à jour taux de change et coût de la vie</button>
    ${e.nWhy?`<p class="small" style="margin:8px 0 0">Raisons des estimations non mises à jour : ${Object.entries(e.warn.filter(x=>x.o.why).reduce((a,x)=>(a[x.o.why]=(a[x.o.why]||0)+1,a),{})).sort((a,b)=>b[1]-a[1]).map(([w,n])=>`${esc(w)} (${n})`).join(' ; ')}. Seules les raisons « indice » ou « taux de change indisponible » peuvent se corriger par un import ; les autres viennent des sources elles-mêmes.</p>`:''}</div>
  <div class="panel"><h2>Zones sans estimation</h2>${e.sans.length?`<p class="small" style="margin:0 0 6px">Ces zones ont une indemnité mais aucun pays correspondant dans les estimations : elles n’apparaissent ni dans le simulateur ni dans la comparaison. Relancer le calcul des estimations après avoir ajouté le pays.</p><ul>${e.sans.map(Z=>`<li>${esc(zoneLabel(Z.z))} <span class="muted small">(pays : ${esc(titleCase(Z.pays))})</span></li>`).join('')}</ul>`:'<p class="small muted" style="margin:0">✓ Aucune : toutes les zones en vigueur ont une estimation.</p>'}</div>
  ${st.epAdmZ&&e.est[st.epAdmZ]?epAdmFiche(e.est[st.epAdmZ]):''}
  <div class="panel"><h2>Dépenses estimées par zone (${Object.keys(e.est).length})</h2>
    <p class="small muted" style="margin:0 0 8px">Euros par mois, aujourd’hui. Cliquez sur une zone pour voir le détail, l’évolution dans le temps et remplacer une dépense par votre propre valeur.</p>
    <p class="small" style="margin:0 0 8px;display:flex;gap:6px;flex-wrap:wrap">${EP_ADM_T.map(([k,c,i,l])=>`<span class="pill ${c}" style="white-space:nowrap">${i} ${l} · ${Object.values(e.est).filter(o=>epAdmTypes(o).includes(k)).length}</span>`).join('')}</p>
    <div class="toolbar"><div class="field"><label for="epAdmQ">Rechercher</label><input type="search" id="epAdmQ" placeholder="Pays ou ville…" value="${esc(st.epAdmQ||'')}" autocomplete="off"></div>
      <div class="field"><label for="epAdmF">Afficher</label><select id="epAdmF">${[['','Toutes les zones'],['pb','À surveiller (⚠)'],['saisie','Avec une saisie admin']].map(([v,l])=>`<option value="${v}" ${(st.epAdmF||'')===v?'selected':''}>${l}</option>`).join('')}</select></div></div>
    <div id="epAdmTab">${epAdmTable()}</div></div>
  <div class="panel"><h2>Fraîcheur des sources</h2><ul class="small" style="margin:0">
    <li>Prix par pays : Banque mondiale, programme de comparaison internationale, relevé de <strong>${EP.annee}</strong> (repli : relevé de 2017 ou niveau général des prix).</li>
    <li>Base France : INSEE, enquête Budget de famille 2017 (moins de 25 ans), portée en ${EP.annee} avec l’indice des prix Eurostat.</li>
    <li>Mise à jour automatique dans le navigateur : indice des prix de chaque zone et taux de change du site (dernier mois : ${mlabel(CURRENT_MONTH)}).</li>
    <li><strong>À faire</strong> quand la Banque mondiale publie le relevé suivant : relancer le calcul des estimations et vérifier cette page.</li></ul></div>
  <div class="panel"><h2>Fréquentation du module (30 derniers jours)</h2>${sd==null?'<p class="small muted" style="margin:0">Chargement…</p>':statsTable(pg,['Page','Pages vues'],sd.indisponible?'Statistiques indisponibles.':'Aucune visite des pages Épargne sur cette période.')}</div>
  </section>`;
};
V['admin-temoignages']=()=>{
  if(!st.admin) return adminLogin();
  temStore.adminCharger(); const d=st.temAdm, all=Array.isArray(d)?d:[], tab=['textes','reponses','quartiers'].includes(st.temTab)?st.temTab:'textes';
  const quand=iso=>{ const m=MTLF.format(new Date(iso)); return `${dfr(m.slice(0,10))} ${m.slice(11,16)}`; };
  const lib=(k,v)=>{ const Q=temQ(k); return Q.t==='note'?v+' / 5':(Array.isArray(v)?v:[v]).map(c=>(Q.o.find(o=>o[0]===c)||[c,c])[1]).join(', '); };
  const periode=x=>`${x.debut} → ${x.fin||'en cours'}`, nb=f=>all.filter(x=>x.texte&&x.statut===f).length, nAtt=nb('attente');
  const ST={attente:['à relire','mid'],publie:['publié','ok'],refuse:['refusé','']}, pill=x=>x.texte&&ST[x.statut]?`<span class="pill ${ST[x.statut][1]}">${ST[x.statut][0]}</span>`:'<span class="muted">—</span>';
  const kpi=(v,l)=>`<div class="tkpi"><b class="num">${v}</b><span class="small muted">${l}</span></div>`;
  const boutons=x=>`${x.statut!=='publie'?`<button class="btn" type="button" data-temadm="publier" data-id="${Number(x.id)}">Publier</button>`:''}${x.statut!=='refuse'?`<button class="btn ghost" type="button" data-temadm="refuser" data-id="${Number(x.id)}">${x.statut==='publie'?'Retirer du site':'Refuser'}</button>`:''}`;
  let h='';
  if(d===null) h='<p class="muted">Chargement…</p>';
  else if(d&&d.indisponible) h='<div class="note small">Réponses indisponibles : pas de réponse du serveur.</div>';
  else if(tab==='textes'){ const f=ST[st.temAf]?st.temAf:'attente', l=all.filter(x=>x.texte&&x.statut===f);
    h=`<div class="toolbar"><div class="field"><label for="temAf">Afficher</label><select id="temAf">${[['attente','À relire'],['publie','Publiés'],['refuse','Refusés']].map(([v,t])=>`<option value="${v}" ${v===f?'selected':''}>${t} (${nb(v)})</option>`).join('')}</select></div></div>
    ${l.length?l.map(x=>`<article class="panel" style="gap:8px">
      <div class="small muted">${x.type.toUpperCase()} · ${esc(zoneLabel(x.zone))} · ${periode(x)} · satisfaction ${x.r.global} / 5 · reçu le ${quand(x.at)}</div>
      <div style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(x.texte)}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${boutons(x)}</div></article>`).join(''):`<p class="muted">${f==='attente'?'Aucun témoignage à relire : tout est traité.':'Aucun témoignage dans cette liste.'}</p>`}`; }
  else if(tab==='reponses'){ const pays=[...new Set(all.map(x=>x.pays))].sort((a,b)=>a.localeCompare(b,'fr')), fp=pays.includes(st.temAp)?st.temAp:'', l=all.filter(x=>!fp||x.pays===fp), n=st.temAn||25;
    h=`<div class="toolbar"><div class="field"><label for="temAp">Pays</label><select id="temAp"><option value="">Tous les pays (${all.length})</option>${pays.map(p=>`<option value="${esc(p)}" ${p===fp?'selected':''}>${esc(titleCase(p))} (${all.filter(x=>x.pays===p).length})</option>`).join('')}</select></div></div>
    ${l.length?`<div class="tscroll"><table class="list atab"><thead><tr><th>Reçue</th><th>Zone</th><th>VI</th><th class="hide-sm">Quartier</th><th class="r">Loyer</th><th class="r">Satisf.</th><th>Témoignage</th><th></th></tr></thead><tbody>
      ${l.slice(0,n).map(x=>`<tr><td class="small">${quand(x.at)}</td><td>${esc(zoneLabel(x.zone))}</td><td class="small">${x.type.toUpperCase()} · ${periode(x)}</td><td class="hide-sm">${x.quartier?esc(x.quartier):'<span class="muted">—</span>'}</td>
        <td class="r num">${x.m.log==null?'—':ep0(x.m.log)+' €'}</td><td class="r num">${x.r.global} / 5</td><td>${pill(x)}</td>
        <td class="r"><button class="linkbtn" type="button" data-temopen="${Number(x.id)}" aria-expanded="${st.temOpen===x.id}">${st.temOpen===x.id?'Fermer':'Détail'}</button></td></tr>
        ${st.temOpen===x.id?`<tr><td colspan="8" style="white-space:normal"><div class="tadm">
          ${TEM_ETAPES.slice(1,5).map(([c,t])=>`<div><strong>${t}</strong><ul>${TEM_Q.filter(Q=>Q.s===c).map(Q=>`<li><span>${esc(Q.c||Q.q)}</span><strong>${esc(lib(Q.k,x.r[Q.k]))}</strong></li>`).join('')}
            ${c==='budget'?TEM_POSTES.map(([p,t2])=>`<li><span>${t2}</span><strong>${x.m[p]==null?'—':ep0(x.m[p])+' €'}${x.dev!=='EUR'&&x.ml&&x.ml[p]!=null?` <span class="small muted">(${ep0(x.ml[p])} ${esc(x.dev)})</span>`:''}</strong></li>`).join(''):''}</ul></div>`).join('')}</div>
          ${x.texte?`<div style="white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0">${esc(x.texte)}</div>`:''}
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${x.texte?boutons(x):''}<button class="btn ghost" type="button" data-temadm="supprimer" data-id="${Number(x.id)}">Supprimer la réponse</button></div></td></tr>`:''}`).join('')}</tbody></table></div>
      ${l.length>n?`<div><button class="btn ghost" type="button" id="temAdmPlus">Afficher 50 réponses de plus (${l.length-n} restantes)</button></div>`:''}
      <p class="small muted" style="margin:0">Heures de Montréal. Montants en euros. « Détail » montre toutes les réponses de la ligne et permet de la supprimer.</p>`:'<p class="muted">Aucune réponse pour l’instant.</p>'}`; }
  else { const g={}; all.forEach(x=>{ if(!x.quartier) return; const c=temCleQuartier(x.quartier), e=((g[x.zone]??={})[c]??={n:0,nom:x.quartier}); e.n++; });
    const l=Object.entries(g).flatMap(([z,o])=>Object.values(o).map(e=>({z,...e}))).sort((a,b)=>zoneLabel(a.z).localeCompare(zoneLabel(b.z),'fr')||b.n-a.n||a.nom.localeCompare(b.nom,'fr'));
    h=l.length?`<div class="tscroll"><table class="list atab"><thead><tr><th>Zone</th><th>Quartier</th><th class="r">Réponses</th><th>Dans la liste proposée</th><th></th></tr></thead><tbody>
      ${l.map(e=>`<tr><td>${esc(zoneLabel(e.z))}</td><td><strong>${esc(e.nom)}</strong></td><td class="r num">${e.n}</td><td>${e.n>=TEM_QUARTIER_MIN?'<span class="pill ok">oui</span>':`<span class="muted small">pas encore (il faut ${TEM_QUARTIER_MIN} réponses)</span>`}</td>
        <td class="r"><button class="linkbtn" type="button" data-temadm="quartier" data-zone="${esc(e.z)}" data-nom="${esc(e.nom)}">Retirer</button></td></tr>`).join('')}</tbody></table></div>
      <p class="small muted" style="margin:0">« Retirer » efface ce quartier des réponses de la zone (faute de frappe, texte déplacé) ; les réponses restent comptées.</p>`:'<p class="muted">Aucun quartier indiqué pour l’instant.</p>'; }
  return `<section class="view">${adminHead('Administration · Témoignages',true)}
  ${TEM_DEMO?'<div class="note small"><strong>Maquette :</strong> réponses d’exemple inventées ; les actions sont simulées.</div>':''}
  <div class="tkpis">${kpi(all.length,'réponses reçues')}${kpi(new Set(all.map(x=>x.pays)).size,'pays')}${kpi(nAtt,'témoignage'+(nAtt>1?'s':'')+' à relire')}${kpi(nb('publie'),'témoignage'+(nb('publie')>1?'s':'')+' publié'+(nb('publie')>1?'s':''))}</div>
  <div class="toolbar" style="justify-content:space-between"><div class="seg" role="group" aria-label="Affichage">${[['textes',`Témoignages${nAtt?` (${nAtt} à relire)`:''}`],['reponses','Réponses'],['quartiers','Quartiers']].map(([c,t])=>`<button type="button" data-temtab="${c}" aria-pressed="${c===tab}">${t}</button>`).join('')}</div>
    <button class="btn ghost" type="button" id="temAdmReload">Actualiser</button></div>
  ${h}
  <p class="small muted" style="margin:0">Une réponse compte tout de suite dans les statistiques ; un témoignage libre ne s’affiche sur le site qu’après votre accord. Aucune donnée d’identité n’est enregistrée.</p>
  </section>`;
};

const ROUTES={"accueil": "/", "fiches": "/indemnite-vie", "remuneration": "/pouvoir-achat", "historique": "/historique", "pays": "/grille-indemnites", "comparaison": "/comparaison-pays", "proposer": "/proposer", "methodo": "/methodologie", "indices": "/villes-cout-de-la-vie", "epargne": "/epargne", "epargne-pays": "/epargne-comparaison", "epargne-methodo": "/epargne-methodologie", "temoignages": "/temoignages", "temoignages-pays": "/temoignages-pays", "temoignages-repondre": "/temoignages-questionnaire", "roadmap": "/nouveautes", "dons": "/dons", "legal": "/mentions-legales", "confidentialite": "/confidentialite"};
const VUE_DE_CHEMIN=Object.fromEntries(Object.entries(ROUTES).map(([v,p])=>[p,v]));
// Page affichée : « #… » (espace admin, anciens liens) sinon l'adresse de la page
function vueCourante(){ const h=location.hash.slice(1); if(h) return h; const p=location.pathname.replace(/\/+$/,'')||'/', f=p.match(/^\/indemnite-vie\/([a-z0-9-]+)$/); return f?'fiche/'+f[1]:(VUE_DE_CHEMIN[p]||'accueil'); }
// Ancien lien « #historique » → adresse propre « /historique »
function normaliserAdresse(){ const h=location.hash.slice(1); if(h&&ROUTES[h]) history.replaceState(null,'',ROUTES[h]+location.search); }
normaliserAdresse();
// Liens internes : changement de page sans recharger le site
document.addEventListener('click',e=>{ const a=e.target.closest?.('a[href^="/"]'); if(!a||a.target||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey) return;
  const p=a.getAttribute('href'); if(!(p in VUE_DE_CHEMIN)&&!/^\/indemnite-vie\/[a-z0-9-]+$/.test(p)) return; e.preventDefault();
  if(location.pathname!==p||location.hash) history.pushState(null,'',p); st.drawer=null; window.scrollTo(0,0); render(); });
function render(){
  const v=ficheVue(vueCourante()); const view=V[v]?v:'accueil';
  const inModule=['remuneration','historique','pays','comparaison','proposer','methodo','indices'].includes(view), inEp=view.startsWith('epargne'), inTem=view.startsWith('temoignages');
  st.vue=view; epNav(inEp,inTem);
  $('#modnav').hidden=!(inModule||inEp||inTem); const mb=$('#menuBtn'); if(mb){ mb.hidden=!(inModule||inEp||inTem); mb.setAttribute('aria-expanded','false'); } document.body.classList.remove('menu-open');
  const mn=inModule?'Pouvoir d’achat VI':inEp?'Épargne en VI':inTem?'Témoignages de VI':(view==='fiche'||view==='fiches')?'Fiche pays':view==='admin-temoignages'?'Administration · Témoignages':view==='admin-epargne'?'Administration · Épargne en VI':view==='admin-pouvoir'?'Administration · Pouvoir d’achat VI':view==='admin-stats'?'Administration · Statistiques':view==='admin-messages'?'Administration · Messages':view==='admin-certificats'?'Administration · Certificats https':view==='admin-liens'?'Administration · Partage liens':view==='admin'?'Administration':view==='roadmap'?'Nouveautés et feuille de route':view==='dons'?'Dons pour l’hébergement':'';
  $('#modname').textContent=mn; $('#modname').hidden=!mn;
  $('#statusbar').innerHTML = inModule ? statusBar() : '';
  const navView = view==='indices' ? 'methodo' : view;   // le tableau des villes fait partie de la Méthodologie
  document.querySelectorAll('nav.main a').forEach(a=>{ if(a.getAttribute('href')===(ROUTES[navView]||'#'+navView)) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  $('#app').innerHTML=V[view]();
  if(view==='comparaison') mountComparaison();
  if(inEp) epMount(view);
  if(inTem) temMount(view);
  document.title=(view==='accueil'?SITE.nom+' · '+(SITE.sousTitre||''):(PAGE_NOMS[view]||'Administration')+' · '+SITE.nom);
  trackPage(view);
}
function tipShow(el){ let b=document.getElementById('tipbox'); if(!b){ b=document.createElement('div'); b.id='tipbox'; b.setAttribute('role','tooltip'); document.body.appendChild(b); }
  b.textContent=el.dataset.tip; b.hidden=false; const r=el.getBoundingClientRect(), w=b.offsetWidth, h=b.offsetHeight;
  b.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px'; b.style.top=(r.top-h-8<8?r.bottom+8:r.top-h-8)+'px'; }
function tipHide(){ const b=document.getElementById('tipbox'); if(b) b.hidden=true; }
document.addEventListener('mouseover',e=>{ const t=e.target.closest?.('[data-tip]'); t?tipShow(t):tipHide(); });
document.addEventListener('focusin',e=>{ const t=e.target.closest?.('[data-tip]'); t?tipShow(t):tipHide(); });
document.addEventListener('scroll',tipHide,true);
document.addEventListener('click',e=>{ const t=e.target;
  const z=t.closest('[data-epadm]'); if(z){ st.epAdmZ=z.dataset.epadm; st.epAdmP='log'; st.epAdmV=''; st.epAdmM=CURRENT_MONTH; render(); $('#epAdmFiche')?.scrollIntoView({block:'start'}); return; }
  if(t.closest('#epAdmClose')){ st.epAdmZ=null; render(); return; }
  const ed=t.closest('[data-epedit]'); if(ed){ const o=st.epMan?.[st.epAdmZ]?.[ed.dataset.epedit]; st.epAdmP=ed.dataset.epedit; st.epAdmV=o?String(o.v).replace('.',','):''; st.epAdmM=o?.m||CURRENT_MONTH; render();
    const f=$('#epAdmForm'); f?.scrollIntoView({block:'center'}); if(o) $('#epAdmS').value=o.src; $('#epAdmV')?.focus(); return; }
  const dl=t.closest('[data-epdel]'); if(dl){ const l=EP_CATS.find(([k])=>k===dl.dataset.epdel)[1];
    if(confirm(`Supprimer la saisie « ${l} » de ${zoneLabel(st.epAdmZ)} ? L’estimation automatique reprendra sa place.`)) epManSave(st.epAdmZ,dl.dataset.epdel,null); return; }
  if(t.closest('#epAdmSave')){ const E=epEstimates()[st.epAdmZ]; if(!E) return;
    const c=$('#epAdmP').value, raw=$('#epAdmV').value.trim(), d=$('#epAdmD').value, m=$('#epAdmM').value, src=$('#epAdmS').value.trim();
    const n=parseFloat(raw.replace(/[\s\u00a0\u202f€]/g,'').replace(',','.'));
    if(!raw||!isFinite(n)||n<0) return toast('Indiquez un montant positif.');
    if(!/^\d{4}-\d\d$/.test(m)||m>CURRENT_MONTH) return toast('Indiquez un mois passé ou le mois en cours.');
    if(!src) return toast('Indiquez la source du montant.');
    let v=n; if(d!=='EUR'){ const fx=H.fx[d]?.[H.months.indexOf(m)]; if(!fx) return toast(`Pas de taux de change ${d} pour ${mlabel(m)} : saisissez le montant en euros.`); v=n/fx; }
    v=Math.round(v*100)/100; if(v>50000) return toast('Montant trop élevé (50 000 € par mois au plus).');
    st.epAdmP=c; st.epAdmV=''; st.epAdmM=m;
    epManSave(st.epAdmZ,c,{m,v,src:d!=='EUR'?`${src} (saisi : ${fmt(n,2)} ${d})`:src}); return; }
});
document.addEventListener('input',e=>{ if(e.target.id==='epAdmQ'){ st.epAdmQ=e.target.value; const b=$('#epAdmTab'); if(b) b.innerHTML=epAdmTable(); } });
document.addEventListener('change',e=>{ if(e.target.id==='epAdmF'){ st.epAdmF=e.target.value; const b=$('#epAdmTab'); if(b) b.innerHTML=epAdmTable(); } });
window.addEventListener('hashchange',()=>{normaliserAdresse();st.drawer=null;window.scrollTo(0,0);render();});
window.addEventListener('popstate',()=>{st.drawer=null;render();});
document.addEventListener('click',e=>{
  const t=e.target;
  if(t.closest('#demoAlert')){ st.alert=!st.alert; location.hash='#remuneration'; render(); return; }
  if(t.closest('#demoBlock')){ st.blockedUntil=Date.now()+48*3600e3; showBlock(); return; }
  if(t.closest('#unblock')){ st.blockedUntil=0; $('#blocked')?.remove(); return; }
  if(t.closest('#demoJO')){ st.noJO=!st.noJO; st.zone='CANADA (AUTRES VILLES)'; st.mode='vie'; t.closest('#demoJO').textContent=st.noJO?'Rétablir l\'arrêté d\'oct. 2026':'Simuler : arrêté d\'oct. 2026 pas encore publié'; if(!['remuneration','historique'].includes(location.hash.slice(1))) location.hash='#remuneration'; render(); toast(st.noJO?'Arrêté non publié : toutes les zones passent sur la valeur communautaire validée (ex. Montréal) ou, à défaut, restent sur le montant de juil.':'Arrêté publié : les valeurs officielles remplacent partout les valeurs communautaires.'); return; }
  if(t.closest('#demoFail')){ st.fail=!st.fail; t.closest('#demoFail').textContent=st.fail?'Rétablir les sources':'Simuler une panne des sources (nov. 2026)'; if(!['remuneration','historique'].includes(location.hash.slice(1))) location.hash='#remuneration'; render(); toast(st.fail?'Panne simulée en novembre : les cours de change de nov. et l\'indice des prix d\'oct. (publié le 16 nov.) n\'ont pas pu être récupérés.':'Sources rétablies : les données de novembre sont complétées automatiquement.'); return; }
  const dz=t.closest('[data-zone]'); if(dz){ st.zone=dz.dataset.zone; st.sinceMonth=null; render(); return; }
  const tb=t.closest('.tipw>.tip');
  if(tb){ const box=tb.nextElementSibling, open=box.hidden; document.querySelectorAll('.tipw>.tipbox').forEach(b=>{b.hidden=true;b.previousElementSibling.setAttribute('aria-expanded','false');}); box.hidden=!open; tb.setAttribute('aria-expanded',String(open)); return; }
  if(!t.closest('.tipw')) document.querySelectorAll('.tipw>.tipbox').forEach(b=>{b.hidden=true;b.previousElementSibling.setAttribute('aria-expanded','false');});
  if(t.closest('#lkBtn')){ const b=t.closest('#lkBtn'), d=$('#lkDlg'); st.lkA=+b.dataset.a; st.lkB=+b.dataset.b; d.innerHTML=lkHTML(); d.showModal(); return; }
  if(t.closest('[data-close]')){ t.closest('dialog')?.close(); return; }
  if(t.tagName==='DIALOG'){ t.close(); return; }   // clic à côté de la fenêtre
  const dr=t.closest('[data-drawer]'); if(dr){ st.drawer=dr.dataset.drawer||null; render(); return; }
  if(t.closest('#tipBtn')){ const b=t.closest('#tipBtn'); const ex=b.parentElement.querySelector('.tipbox'); if(ex){ex.remove();b.setAttribute('aria-expanded','false');return;}
    const box=document.createElement('div'); box.className='tipbox'; box.innerHTML='Les données de variation de l\'indemnité sont difficiles à obtenir. L\'arrêté est publié au Journal officiel (<a href="https://www.legifrance.gouv.fr/jorf/id/'+lastArrete().id+'" target="_blank" rel="noopener">voir le dernier arrêté</a>), mais l\'indemnité est modifiée tous les 3 mois et les détails ne sont pas toujours publiés. C\'est pourquoi les visiteurs peuvent proposer des valeurs : la plus votée est validée régulièrement par l\'administrateur.'; b.parentElement.appendChild(box); b.setAttribute('aria-expanded','true'); return; }
  if(t.closest('#mretire')){ const mf=st.mf, k=mKey(mf), inf=mInfo(mf.t,k,mf.m);
    if(inf.source==null&&!confirm('Aucune valeur de source pour ce mois : après le retrait, il restera sans valeur. Retirer quand même ?')) return;
    apiPost('/api/admin/saisie',{t:mf.t,z:k,m:mf.m,mode:st.mode,retirer:true}).then(async r=>{
      if(r.blocked) return blockNow(r.until); if(r.error){ toast('Erreur : '+r.error); return; }
      st.mInfo={}; st.ovrList=null; await reloadAll();
      toast(r.value==null?'Saisie retirée : ce mois est maintenant sans valeur.':`Saisie retirée : la valeur de la source (${mUnit(mf.t,r.value)}) reprend sa place.`); }); return; }
  const mt=t.closest('[data-mt]'); if(mt){ st.mf.t=mt.dataset.mt; render(); return; }
  const pm=t.closest('[data-pm]'); if(pm){ st.pm=pm.dataset.pm; render(); return; }
  const pt=t.closest('[data-pt]'); if(pt){ st.ptype=pt.dataset.pt; render(); return; }
  if(t.closest('#msgReload')){ loadMsgs(true); render(); return; }
  const aps=t.closest('[data-apseen]'); if(aps){ journalSeen([+aps.dataset.apseen]); return; }
  if(t.closest('#apSeenAll')){ journalSeen((st.apNew||[]).slice()); return; }
  const hdl=t.closest('[data-hdel]'); if(hdl){ const x=st.hist[+hdl.dataset.hdel]; if(!x||!confirm('Supprimer définitivement cette ligne de l’historique ? La valeur enregistrée sur le site ne change pas.')) return; histDelete([x]); return; }
  if(t.closest('#hdelAll')){ const l=(st.hShown||[]).slice(); if(!l.length||!confirm(`Supprimer définitivement les ${l.length} lignes affichées de l’historique ? Les valeurs enregistrées sur le site ne changent pas.`)) return; histDelete(l); return; }
  const dm=t.closest('[data-delmsg]'); if(dm){ if(!confirm('Supprimer définitivement ce message ?')) return;
    postJson('/api/admin/messages',{id:+dm.dataset.delmsg},'DELETE').then(r=>{ toast(r.ok?'Message supprimé.':(r.error||'Suppression impossible.')); loadMsgs(true); render(); }).catch(()=>toast('Suppression impossible.')); return; }
  const vb=t.closest('[data-up],[data-down]'); if(vb){ const up=vb.dataset.up!=null, p=st.proposals[+(up?vb.dataset.up:vb.dataset.down)];
    const sens=(up&&p.my===1)||(!up&&p.my===-1)?0:(up?1:-1), body={id:p.id,sens}; if(captchaOk('vcap')) body.altcha=captchaVal('vcap');
    apiPost('/api/propositions/vote',body).then(d=>{ if(d.blocked) return blockNow(d.until); appliquerPropositions(d);
      if(d.ok) toast(sens===0?'Vote annulé : vous pouvez le placer ailleurs.':`Vote ${up?'positif':'négatif'} enregistré. Il vous reste ${up?st.quota.up:st.quota.down} vote(s) ${up?'positif':'négatif'}(s) pour 24 h.`);
      else { toast(d.error||'Vote impossible.'); if(d.captcha) captchaReset('vcap'); } render(); }).catch(()=>toast('Vote impossible : pas de réponse du serveur.')); return; }
  if(t.closest('#resetVotes')){ fetch('/api/propositions/vote',{method:'DELETE',credentials:'same-origin'}).then(r=>r.json()).then(d=>{ appliquerPropositions(d); toast('Vos votes ont été retirés.'); render(); }).catch(()=>toast('Action impossible : pas de réponse du serveur.')); return; }
  const moderer=(el,action,msg)=>{ const p=st.proposals[+el.dataset[{valider:'val',devalider:'unval',rejeter:'rej',rouvrir:'reopen',supprimer:'delprop'}[action]]];
    apiPost('/api/admin/propositions',{id:p.id,action}).then(async d=>{ if(d.blocked) return blockNow(d.until); if(d.ok){ await loadPropositions(); await loadAdmin(); toast(msg); } else toast(d.error||'Action impossible.'); render(); }).catch(()=>toast('Action impossible : pas de réponse du serveur.')); };
  const va=t.closest('[data-val]'); if(va){ moderer(va,'valider','Valeur validée : les autres propositions de cette partie, zone et date sont rejetées automatiquement.'); return; }
  const uv=t.closest('[data-unval]'); if(uv){ moderer(uv,'devalider','Valeur dévalidée : elle repasse en attente, avec les propositions rejetées automatiquement.'); return; }
  const ro=t.closest('[data-reopen]'); if(ro){ moderer(ro,'rouvrir','Proposition remise en attente.'); return; }
  const rj=t.closest('[data-rej]'); if(rj){ moderer(rj,'rejeter','Proposition rejetée.'); return; }
  const dp=t.closest('[data-delprop]'); if(dp){ if(!confirm('Supprimer définitivement cette proposition et ses votes ?')) return; moderer(dp,'supprimer','Proposition supprimée.'); return; }
  if(t.closest('#capRun')){ apiPost('/api/admin/propositions/nettoyer',{}).then(async d=>{ if(d.blocked) return blockNow(d.until); await loadPropositions(); toast(d.retirees?`Nettoyage : ${d.retirees} proposition(s) retirée(s).`:'Nettoyage : rien à retirer.'); render(); }).catch(()=>toast('Nettoyage impossible : pas de réponse du serveur.')); return; }
  const hc=t.closest('[data-hchk]'); if(hc){ const k=hc.dataset.hchk; st.hDet[k]=!st.hDet[k]; render(); return; }
  const im=t.closest('[data-imp]'); if(im){ if(im.disabled) return; const lab=im.textContent; im.disabled=true; im.textContent='Import en cours… (jusqu’à quelques minutes)'; apiPost('/api/admin/collecte',{quoi:im.dataset.imp}).then(async d=>{ if(d.blocked) return blockNow(d.until); if(!d.resultats){ toast('Import impossible : '+(d.error||'erreur')); im.disabled=false; im.textContent=lab; return; } await reloadAll(); toast('Import terminé : '+d.resultats.map(x=>x.source+(x.ok?' ✓':' ✗ ('+x.erreur+')')).join(' · ')+'. Détail dans le journal des requêtes.'); }).catch(()=>{ toast('Import impossible : pas de réponse du serveur.'); im.disabled=false; im.textContent=lab; }); return; }
  if(t.closest('#toggleStats')){ let off=false; try{ off=localStorage.getItem('noStats')==='1'; localStorage.setItem('noStats', off?'0':'1'); }catch(e){} if(!off){ statsFile=[]; statsPret=false; document.getElementById('umami-js')?.remove(); try{ delete window.umami; }catch(e){} } toast(off?'Mesure d’audience acceptée. Merci !':'Mesure d’audience refusée : vos visites ne sont plus comptées.'); render(); return; }
  const ap=t.closest('[data-apid]'); if(ap){ const k=ap.dataset.apid; st.apiDet[k]=!st.apiDet[k]; render(); return; }
  const apg=t.closest('[data-apg]'); if(apg){ apiFilters().g=apg.dataset.apg; apiSave(); render(); return; }
  const amo=t.closest('[data-apmore]'); if(amo){ const k=amo.dataset.apmore; st.apiMore[k]=!st.apiMore[k]; render(); return; }
  if(t.closest('#certRefresh')){ loadCerts(true); render(); return; }
  if(t.closest('#logout')){ apiPost('/api/admin/logout',{}).then(()=>{ st.admin=false; st.hist=null; JL=null; render(); }); return; }
  if(t.closest('#pdfRecap')){ trackEvent('Téléchargement PDF récapitulatif',{zone:st.zone,mode:st.mode}); pdfRecap(); return; }
  if(t.closest('#cmpPickBtn')){ st.cmpPickOpen=!st.cmpPickOpen; $('#cmpPick').hidden=!st.cmpPickOpen; t.closest('#cmpPickBtn').setAttribute('aria-expanded',String(st.cmpPickOpen)); return; }
  const cs=t.closest('[data-cmpsel]'); if(cs){ if(cs.dataset.cmpsel==='none'){ st.cmpSel=[]; st.cmpSelManual=true; } else { st.cmpSel=null; st.cmpSelManual=false; } cmpDrawChart(); return; }
  if(st.cmpPickOpen&&!t.closest('.cmppick')){ st.cmpPickOpen=false; const p=$('#cmpPick'); if(p) p.hidden=true; }
  const dlb=t.closest('[data-dl]'); if(dlb){ trackEvent(dlb.dataset.dl==='all'?'Téléchargement CSV (toutes les zones)':'Téléchargement CSV (une zone)',{zone:st.zone}); downloadCSV(dlb.dataset.dl==='all'); return; }
});
let apQT=null; document.addEventListener('input',e=>{ if(e.target.id!=='apQ') return; clearTimeout(apQT); apQT=setTimeout(()=>{ apiFilters().q=e.target.value||undefined; apiSave(); render(); const i=$('#apQ'); if(i){ i.focus(); i.setSelectionRange(i.value.length,i.value.length); } },300); });
document.addEventListener('input',e=>{ if(e.target.id!=='cmpQ') return; st.cmpQ=e.target.value; cmpDrawChart(); const i=$('#cmpQ'); if(i){ i.focus(); i.setSelectionRange(i.value.length,i.value.length); } });
document.addEventListener('toggle',e=>{ if(e.target.id==='calZone'){ st.calOpen=e.target.open; return; } if(e.target.classList&&e.target.classList.contains('apizone')){ (st.apiOpen||(st.apiOpen={}))[e.target.dataset.ak]=e.target.open; return; } if(e.target.id==='villes'){ st.openVilles=e.target.open; e.target.querySelector('summary').textContent=e.target.open?'Masquer le tableau':'Afficher la ville utilisée pour chaque zone'; } },true);
document.addEventListener('change',e=>{
  if(e.target.id==='since'){ st.sinceMonth=e.target.value||null; render(); }
  if(['afType','afZone','afEff','afSt'].includes(e.target.id)){ st.af={...(st.af||{}), [{afType:'type',afZone:'z',afEff:'eff',afSt:'s'}[e.target.id]]: e.target.value||undefined}; render(); }
  if(['hfType','hfZone','hfOrig','hfChk','hfN','hfDu','hfAu'].includes(e.target.id)){ const k={hfType:'t',hfZone:'z',hfOrig:'o',hfChk:'c',hfN:'n',hfDu:'du',hfAu:'au'}[e.target.id]; st.hf={...(st.hf||{}), [k]: e.target.value||undefined}; if(k==='t') delete st.hf.z; histFilter(); }
  if(e.target.id==='admCpiN'){ st.cpiN=e.target.value; render(); }
  if(e.target.id==='admCpiS'){ st.admCpi=e.target.value; render(); }
  const AK={apType:'type'}; if(AK[e.target.id]){ apiFilters()[AK[e.target.id]]=e.target.value||undefined; apiSave(); render(); }
  if(e.target.id==='apDays'){ apiFilters().days=e.target.value; apiSave(); journalReload(); }
  if(e.target.id==='apFail'){ apiFilters().fail=e.target.checked||undefined; apiSave(); render(); }
  if(e.target.id==='mzone'){ st.mf.z=e.target.value; render(); }
  if(e.target.id==='mdev'){ st.mf.dev=e.target.value; render(); }
  if(e.target.id==='mcz'){ st.mf.cz=e.target.value; render(); }
  if(e.target.id==='mmonth'&&e.target.value){ st.mf.m=e.target.value; render(); }
  if(e.target.id==='admCur'){ st.admCur=e.target.value; render(); }
  if(e.target.id==='paEnd'){ st.paEnd=e.target.value===CURRENT_MONTH?null:e.target.value; render(); }
  if(e.target.id==='lkA'||e.target.id==='lkB'){ st[e.target.id]=+e.target.value; $('#lkDlg').innerHTML=lkHTML(); $('#'+e.target.id)?.focus(); }
  if(['vfType','vfZone','vfEff'].includes(e.target.id)){ st.vf={...(st.vf||{}), [{vfType:'type',vfZone:'z',vfEff:'eff'}[e.target.id]]: e.target.value||undefined}; render(); }
  if(e.target.id==='pmonth'){ st.pmo=e.target.value; render(); }
  if(e.target.id==='stP'){ st.stP=e.target.value; render(); }
  if(e.target.id==='hA'||e.target.id==='hB'){ st[e.target.id]=e.target.value; render(); }
  if(e.target.id==='cmpV') trackEvent('Comparaison : valeur choisie',{valeur:e.target.value});
  if(['cmpV','cmpM','cmpN','cmpA','cmpB','cmpE'].includes(e.target.id)){ st[e.target.id.replace('cmp','cmp')]=e.target.value; if(e.target.id!=='cmpM'&&e.target.id!=='cmpN') st.cmpSelManual=false; if(e.target.id==='cmpV') st.cmpM=null;
    if(e.target.id==='cmpA'||e.target.id==='cmpB') cmpDrawChart(); else render(); }
  if(e.target.dataset&&e.target.dataset.cmpz){ const s=new Set(st.cmpSel||[]); e.target.checked?s.add(e.target.dataset.cmpz):s.delete(e.target.dataset.cmpz); st.cmpSel=[...s]; st.cmpSelManual=true; cmpDrawChart(false); }
  if(e.target.id==='ps'){ st.ps=e.target.value; render(); }
  if(e.target.id==='pzone'){ st.pz=e.target.value; render(); }
  if(e.target.id==='drange'){ st.drange=e.target.value; render(); }
  if(e.target.id==='cur'){ st.hcur=e.target.value; render(); }
});
document.addEventListener('input',e=>{
  if(e.target.id==='cmsg'){ const n=e.target.value.length, c=$('#ccount'); c.textContent=`${n} / 2500 caractères`; c.classList.toggle('late', n>=2500); }
  if(e.target.id==='pq'){ st.pq=e.target.value; const pos=e.target.selectionStart; render(); const i=$('#pq'); i.focus(); i.setSelectionRange(pos,pos); }
  if(e.target.id==='pval'){ const prevGeo=+e.target.dataset.ref, refm=e.target.dataset.refm; const v=parseFloat(e.target.value.replace(',','.'));
    let out='—'; if(isFinite(v)){ if(st.pm==='pct'){ out=fmt(truncPct(prevGeo,v))+' €'; } else { out=pct(v/prevGeo-1)+' par rapport au 1er '+mlabel(refm); } }
    $('#pcalc').textContent=out; }
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target.id==='temForm'||e.target.id==='temAcces') return;   // questionnaire Témoignages : géré dans son module
  if(e.target.id==='login'){ apiPost('/api/admin/login',{email:$('#aemail').value,password:$('#apass').value}).then(async r=>{
      if(r.blocked) return blockNow(r.until);
      if(!r.ok){ toast(/réseau/.test(r.error||'')?r.error:'Email ou mot de passe incorrect.'); return; }
      await loadAdmin(); render(); epManLoad(); }); return; }
  if(e.target.id==='manual'){ const raw=$('#mval').value.trim(); if(!raw){ toast('Indiquez une valeur.'); return; }
    const mf=st.mf, src=$('#msrc').value.trim()||'saisie admin';
    apiPost('/api/admin/saisie',{t:mf.t,z:mKey(mf),m:mf.m,mode:st.mode,raw,src}).then(async r=>{
      if(r.blocked) return blockNow(r.until); if(r.error){ toast('Erreur : '+r.error); return; }
      st.mInfo={}; st.ovrList=null; await reloadAll();
      toast(r.refused?'Valeur refusée (contrôle '+r.failed+') : rien n’est enregistré, voir l’historique.':`Enregistré : ${mUnit(mf.t,r.value)}, source : ${src}.`); }); return; }
  if(e.target.id==='pform'){ const i=$('#pval'); const v=parseFloat(i.value.replace(',','.')); if(!isFinite(v)){ toast('Indiquez un montant ou une variation.'); return; }
    if(!captchaOk('pcap')){ toast('Cochez la vérification anti-robot.'); return; }
    if(dejaPropose(st.ptype==='fixe'?'fixe':'geo',$('#pzone')?.value,$('#pmonth').value)){ toast('Déjà proposé pour ce type, cette zone et cette date : choisissez une autre date, une autre zone ou un autre type.'); return; }
    const fx=st.ptype==='fixe', btn=e.target.querySelector('button[type=submit]'); btn.disabled=true;
    apiPost('/api/propositions',{type:fx?'fixe':'geo', z:fx?'TOUTES':$('#pzone').value, eff:$('#pmonth').value, saisie:st.pm==='pct'?'pct':'eur', valeur:v, source:$('#psrc').value||'', altcha:captchaVal('pcap')}).then(d=>{
      if(d.blocked) return blockNow(d.until);
      if(d.ok){ appliquerPropositions(d); toast('Proposition envoyée. Prochaine possible dans 12 h pour ce type, cette zone et cette date ; les autres restent ouvertes.'); render(); }
      else toast(d.prochain?`Une seule proposition toutes les 12 heures pour ce type, cette zone et cette date : prochaine possible le ${new Date(d.prochain).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})}.`:(d.error||'Envoi impossible.'));
    }).catch(()=>toast('Envoi impossible : pas de réponse du serveur.')).finally(()=>{ btn.disabled=false; captchaReset('pcap'); loadPropositions().then(render).catch(()=>{}); }); return; }
  if(e.target.id==='contact'){ const f=e.target, m=$('#cmsg').value.trim(), em=$('#cmail').value.trim();
    if(!m){ toast('Écrivez votre message.'); return; }
    if(em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){ toast('Adresse email non valide (ou laissez le champ vide).'); return; }
    if(!captchaOk('ccap')){ toast('Cochez la vérification anti-robot.'); return; }
    const btn=f.querySelector('button[type=submit]'); btn.disabled=true;
    postJson('/api/contact',{email:em,message:m,altcha:captchaVal('ccap')}).then(d=>{
      if(d.ok){ f.reset(); $('#ccount').textContent='0 / 2500 caractères'; toast(em?'Message envoyé. Réponse à l’adresse indiquée.':'Message envoyé. Sans email, aucune réponse n’est possible.'); }
      else toast(d.prochain?`Un seul message toutes les 12 heures : prochain envoi possible le ${new Date(d.prochain).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})}.`:(d.error||'Envoi impossible.'));
    }).catch(()=>toast('Envoi impossible : pas de réponse du serveur. Réessayez dans un instant.')).finally(()=>{ btn.disabled=false; captchaReset('ccap'); }); return; }

});

/* ---------- Échanges avec le serveur ---------- */
const apiPost=(u,b)=>fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b),credentials:'same-origin'}).then(r=>r.json().catch(()=>({error:'réponse illisible'})));
const getJson=u=>fetch(u,{credentials:'same-origin'}).then(async r=>{ const b=await r.json().catch(()=>null); if(r.status===403&&b&&b.blocked) throw {blocked:b}; if(!r.ok) throw new Error(u+' : '+r.status); return b; });
function blockNow(until){ st.blockedUntil=+new Date(until); showBlock(); }
function applyData(j,h){ D=j; H=h; CURRENT_PERIOD=j.currentPeriod;
  if(h.fixe&&h.fixe.length){ FIXE=h.fixe.map(f=>[f[0],f[1]]); FIXE_SRC=h.fixe.map(f=>[f[0],f[2],f[3]]); }
  ARRETES=h.arretes; const cad=h.fx.CAD; PROV.fx=cad?cad[cad.length-1]:null;
  if(h.prov&&h.prov.to){ const [y,m,d]=h.prov.to.split('-'); PROV.to=(+d)+' '+MONTHS_FR[+m-1]; } }
async function loadAdmin(){ const s=await getJson('/api/admin/session'); if(s.blockedUntil) return blockNow(s.blockedUntil);
  st.admin=!!s.admin; if(!st.admin){ st.hist=null; JL=null; return; }
  const [j,hr]=await Promise.all([getJson(journalUrl()), getJson(histUrl())]); JL=j; st.hist=hr.rows; st.histMeta=hr; st.apiRowsC=null; st.curU=null; }
// Historique : le serveur applique les filtres et ne renvoie que les lignes affichées (30, 100 ou 300)
function journalUrl(){ const d=(typeof apiFilters==='function'?apiFilters().days:null)||'7'; return '/api/admin/journal?jours='+(['7','30','160'].includes(d)?d:'7'); }
function histUrl(){ const f=st.hf||{}, p=new URLSearchParams(); if(f.t) p.set('t',f.t); if(f.z) p.set('z',f.z); if(f.o) p.set('o',f.o); if(f.c) p.set('c',f.c); if(f.du) p.set('du',f.du); if(f.au) p.set('au',f.au); p.set('n',['30','100','300'].includes(f.n)?f.n:'30'); return '/api/admin/historique?'+p; }
async function reloadAll(){ const [j,h]=await Promise.all([getJson('/api/data?v='+Date.now()),getJson('/api/histo?v='+Date.now())]); applyData(j,h); await loadPropositions().catch(()=>{}); await loadAdmin(); render(); epManLoad(); }
Promise.all([getJson('/api/data'), getJson('/api/histo')])
  .then(async ([j,h])=>{ applyData(j,h); initProposals(); await loadPropositions().catch(()=>{}); await loadAdmin().catch(()=>{}); render(); epManLoad(); })
  .catch(e=>{ if(e&&e.blocked) return blockNow(e.blocked.until); console.error(e); $('#app').innerHTML='<p>Impossible de charger les données. Réessayez dans un instant.</p>'; });
