// @ts-nocheck
// Fichier écrit par outils/port_maquette.py à partir de la maquette : ne pas le modifier ici.
// Questions du module Témoignages, contrôle d'une réponse et calcul des statistiques : le même code dans le navigateur et sur le serveur.
const TEM_SEUIL=5, TEM_QUARTIER_MIN=2, TEM_TEXTE_MAX=1500, TEM_DUREE_MAX=24, TEM_DELAI_MOIS=6;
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
  if(temMoisN(fin)-temMoisN(b.debut)+1>TEM_DUREE_MAX) return err(`Un VI dure ${TEM_DUREE_MAX} mois au plus : vérifiez les dates.`);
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
  const du=rows.filter(x=>x.fin&&x.fin<auj).map(x=>temMoisN(x.fin)-temMoisN(x.debut)+1); if(du.length>=TEM_SEUIL) a.duree=temMed(du);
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
// Tout ce que le site public reçoit : uniquement des totaux par groupe, les quartiers cités plusieurs fois et les témoignages publiés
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
export { TEM_SEUIL, TEM_QUARTIER_MIN, TEM_TEXTE_MAX, TEM_DUREE_MAX, TEM_DELAI_MOIS, TEM_POSTES, TEM_Q, temCleQuartier, temZonesActives, temValider, temAgreger, temStats };
