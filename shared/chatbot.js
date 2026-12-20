// Chatbot (sans IA) du wiki Fake an Egg : il répond à partir de shared/jeu.json.
// Utilisé par le site (bulle 💬) et par le bot Discord (/ask et mention du bot).
//
// repondre(question, options) -> { texte, liens: [{ texte, chemin }], langue, contexte }
//   options.langue          'en' | 'fr' : imposée (site). Sinon devinée d'après la question.
//   options.langueParDefaut langue si la question ne permet pas de deviner (Discord : langue du membre)
//   options.contexte        le « contexte » renvoyé par la réponse précédente (pour « et en Gold ? »)
//   options.plateforme      'site' | 'discord' (Discord : dates en <t:…> qui s'affichent à l'heure du membre)
//   options.maintenant      Date (tests)
// texte : markdown simple (**gras**, une info par ligne). chemin : page du site ('/wiki/#traits') ou lien https.
const JEU = require('./jeu.json');
const R = JEU.regles;

// ======================================================================
// Outils
// ======================================================================
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
const pad = q => ' ' + q + ' ';
const contient = (q, mot) => pad(q).includes(pad(mot));
const unDe = (q, mots) => mots.some(m => contient(q, m));

function formater(n) {
  if (n == null || !isFinite(n)) return '?';
  const u = [[1e18, 'Qi'], [1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  const propre = v => { const t = v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2); return t.includes('.') ? t.replace(/0+$/, '').replace(/\.$/, '') : t; };
  for (const [v, s] of u) if (Math.abs(n) >= v) return `$${propre(n / v)}${s}`;
  return `$${Math.round(n * 100) / 100}`;
}
const x = n => `x${Number(Number(n).toFixed(2))}`;
const xr = n => (n >= 10 ? `x${Math.round(n)}` : x(n)); // grand rapport arrondi
const SUFFIXES = { k: 1e3, m: 1e6, b: 1e9, t: 1e12, qa: 1e15, qi: 1e18 };

function duree(s, fr) {
  if (!isFinite(s) || s < 0) return '∞';
  if (s < 60) return `${Math.ceil(s)} s`;
  const j = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), mi = Math.floor((s % 3600) / 60);
  if (j >= 365) return fr ? `${(j / 365).toFixed(1)} ans` : `${(j / 365).toFixed(1)} years`;
  if (j) return `${j} ${fr ? 'j' : 'd'}${h ? ` ${h} h` : ''}`;
  if (h) return `${h} h${mi ? ` ${mi} min` : ''}`;
  const sec = Math.round(s % 60);
  return `${mi} min${sec ? ` ${sec} s` : ''}`;
}

function levenshtein(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

// Mots trop courants pour être des noms (recherche approximative et mots-clés)
const VIDES = new Set(('a an the is are am be of for to in on at with and or my your his her it its this that what which who how much many do does did can could should would will '
  + 'value worth price cost costs income get got give make me i you we they pet pets egg eggs best top max good bad better than vs per sec second when next where there have has '
  + 'le la les un une des du de d l au aux et ou mon ma mes ton ta tes son sa ses ce cette quel quelle quels quelles qui que quoi comment combien est sont '
  + 'vaut valeur prix coute rapporte avec pour par sur dans en je tu il elle on nous vous ils me te se avoir faire peux peut faut donne quand prochain prochaine').split(' '));

// Langue d'une question
const MOTS_FR = ['combien', 'quel', 'quelle', 'quels', 'quelles', 'comment', 'est', 'le', 'la', 'les', 'un', 'une', 'des', 'du', 'pour', 'avec', 'ou', 'c', 'vaut', 'prix', 'salut', 'bonjour', 'je', 'tu', 'mon', 'mes', 'faut', 'aide', 'donne', 'rapporte', 'oeuf', 'echange', 'noel', 'renaissance', 'deguisement', 'deguiser', 'labo', 'arnaqueur', 'classement', 'tous', 'quoi', 'peux', 'avoir', 'meilleur', 'meilleurs', 'quand', 'prochain', 'merci', 'temps', 'contre', 'mieux', 'plus', 'cher', 'et', 'en', 'nourriture', 'amis', 'dimanche', 'heure', 'coute', 'serie', 'numero', 'jour', 'etage', 'astuce', 'astuces', 'qui', 'es', 't'];
const MOTS_EN = ['how', 'much', 'what', 'which', 'the', 'is', 'a', 'an', 'of', 'with', 'for', 'worth', 'price', 'hello', 'hi', 'my', 'do', 'does', 'need', 'help', 'egg', 'trade', 'best', 'when', 'next', 'thanks', 'thank', 'long', 'better', 'cost', 'and', 'food', 'friends', 'sunday', 'time', 'serial', 'floor', 'day', 'value', 'who', 'are', 'can', 'get', 'tips'];
function devinerLangue(question, defaut) {
  const q = norm(question).split(' ');
  const fr = q.filter(m => MOTS_FR.includes(m)).length, en = q.filter(m => MOTS_EN.includes(m)).length;
  if (fr > en) return 'fr';
  if (en > fr) return 'en';
  return defaut === 'fr' ? 'fr' : 'en';
}

// Heure de Paris
const JOURS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
function partsParis(date) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short', hourCycle: 'h23' });
  const o = {}; for (const p of f.formatToParts(date)) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second, jour: JOURS[o.weekday] };
}
// Prochaine fois où il est `heure`:00 à Paris (jour = 0 dimanche … 6 samedi ; null = tous les jours)
function prochain(jour, heure, maintenant) {
  const p = partsParis(maintenant);
  const mur = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s);
  const decalage = mur - Math.floor(maintenant.getTime() / 1000) * 1000;
  const ajout = jour == null ? 0 : (jour - p.jour + 7) % 7;
  let cible = Date.UTC(p.y, p.m - 1, p.d + ajout, heure, 0, 0);
  if (cible <= mur) cible += (jour == null ? 1 : 7) * 86400000;
  return new Date(cible - decalage);
}

// ======================================================================
// Données
// ======================================================================
const traitDe = nom => JEU.traits.find(t => t.nom === nom);
const mutDe = nom => JEU.mutations.find(m => m.nom === nom);
const ORDRE_RARETES = JEU.raretes.map(r => r.nom);
const RARETES_FR = { Common: 'commun', Uncommon: 'peu commun', Rare: 'rare', Epic: 'epique', Legendary: 'legendaire', Mythic: 'mythique', Secret: 'secret', Exotic: 'exotique', Divine: 'divin', Celestial: 'celeste', Admin: 'admin', Hacker: 'hacker', Ancient: 'ancien', Extinct: 'eteint' };

const PETS = [
  ...JEU.categories.flatMap(c => c.pets.map(p => ({ nom: p.nom, rarete: c.rarete, valeur: p.valeur ?? null, oeuf: p.prix ?? null, timer: p.timer ?? null, type: 'categorie' }))),
  ...JEU.meteos.flatMap(m => (m.pets || []).map(p => ({ nom: p.nom, rarete: p.rarete, valeur: p.valeur ?? null, type: 'meteo', meteo: m }))),
  ...JEU.halloween.pets.map(p => ({ nom: p.nom, rarete: p.rarete, valeur: p.valeur, type: 'halloween', de: p.source || null })),
  ...JEU.labs.flatMap(lab => lab.recettes.filter(r => r.pet).map(r => ({ nom: r.pet, rarete: r.rarete || lab.nom, valeur: r.valeur ?? null, type: 'lab', lab, recette: r, traitImpose: lab.trait || null, sansTraits: !!lab.sansTraits }))),
];
const petDe = nom => PETS.find(p => p.nom === nom);
const TRAITS_ACTIFS = JEU.traits.filter(t => !t.retire);

// ---------- Règles (mêmes que le calculateur de trade du site, web/lib/valeur.ts) ----------
const traitsLimites = p => p.type === 'meteo' || R.raretesLimitees.includes(p.rarete);
const peutMuter = p => !R.sansMutation.includes(p.rarete);
const aUneSerie = p => p.rarete === R.serie.rarete;
function pourquoiRefus(p, actuels, trait) {
  if (actuels.includes(trait)) return 'double';
  if (traitDe(trait)?.retire) return 'retire';
  if (p.sansTraits) return 'aucun';
  if (p.traitImpose) return trait === p.traitImpose ? null : 'impose';
  const interdits = R.traitsInterdits[p.type === 'halloween' ? 'Halloween' : p.rarete];
  if (Array.isArray(interdits) && interdits.includes(trait)) return 'interdit';
  if (!traitsLimites(p) || trait === R.traitBonus) return null;
  return actuels.filter(t => t !== R.traitBonus).length < R.traitsMaxLimites ? null : 'limite';
}
function extraSerie(n) {
  if (!n || n < 1) return 0;
  const paliers = R.serie.paliers, dernier = paliers[paliers.length - 1];
  if (n > dernier.a) return dernier.min;
  const p = paliers.find(v => n >= v.de && n <= v.a);
  if (!p) return 0;
  const fin = p === dernier ? p.min : Math.max(p.min, paliers[paliers.indexOf(p) + 1].max * 1.05);
  const t = (Math.log(n) - Math.log(p.de)) / (Math.log(p.a) - Math.log(p.de) || 1);
  return p.max - (p.max - fin) * t;
}

// Valeur d'un pet avec ses options. revenu = $/s réel ; valeur = valeur d'échange (revenu + bonus de série)
function calculer(it) {
  const p = it.pet;
  const refuses = [];
  let traits = [];
  if (p.traitImpose) traits = [p.traitImpose];
  for (const t of it.traits) {
    if (p.traitImpose && t === p.traitImpose) continue;
    const raison = pourquoiRefus(p, traits, t);
    if (raison === 'double') continue;
    if (raison) refuses.push({ trait: t, raison }); else traits.push(t);
  }
  const mutation = it.mutation && peutMuter(p) ? it.mutation : 'Normal';
  const mm = mutDe(mutation).multiplicateur;
  const somme = traits.reduce((n, t) => n + traitDe(t).multiplicateur, 0) || 1;
  const q = Math.max(1, it.quantite || 1);
  if (p.valeur == null) return { inconnu: true, mutation, traits, refuses, q };
  const revenu = p.valeur * mm * somme;
  const serie = aUneSerie(p) && it.serie ? it.serie : null;
  const bonusBase = serie ? extraSerie(serie) : 0;
  const bonus = bonusBase * (mutDe(mutation).bonusSerie ?? 1);
  return { revenu, valeur: revenu + bonus, bonus, bonusBase, serie, mutation, traits, somme, mm, refuses, q, prixLibre: !!(serie && traits.length && !p.traitImpose) };
}
// Meilleur combo possible pour un pet
function comboMax(p) {
  const mutation = peutMuter(p) ? JEU.mutations.reduce((a, b) => (b.multiplicateur > a.multiplicateur ? b : a)).nom : 'Normal';
  let traits = [];
  if (p.traitImpose) traits = [p.traitImpose];
  else if (!p.sansTraits) {
    const possibles = [...TRAITS_ACTIFS].sort((a, b) => b.multiplicateur - a.multiplicateur);
    for (const t of possibles) if (!pourquoiRefus(p, traits, t.nom)) traits.push(t.nom);
  }
  return { pet: p, mutation, traits, quantite: 1, serie: null };
}
const descItem = it => {
  const morceaux = [];
  if (it.mutation && it.mutation !== 'Normal') morceaux.push(it.mutation);
  morceaux.push(...(it.traits || []));
  return `${it.q > 1 ? `${it.q}× ` : ''}${morceaux.length ? morceaux.join(' ') + ' ' : ''}${it.nom}${it.serie ? ` #${it.serie}` : ''}`;
};

// ======================================================================
// Reconnaissance des noms dans une question
// ======================================================================
const MUT_ALIAS = { Gold: ['gold', 'golden', 'dore'], Diamond: ['diamond', 'diamant'], Rainbow: ['rainbow', 'arc en ciel'], Inverted: ['inverted', 'inverse'], Hacked: ['hacked', 'hacke'], Normal: ['normal'] };
const ENTITES_BRUTES = [
  ...PETS.map(p => ({ type: 'pet', nom: p.nom, cles: [norm(p.nom), ...(['bat'].includes(norm(p.nom)) ? [] : [norm(p.nom) + 's'])] })),
  ...JEU.meteos.map(m => ({ type: 'meteo', nom: m.nom, cles: [norm(m.nom), norm(m.nomFr)] })),
  ...JEU.traits.map(t => ({ type: 'trait', nom: t.nom, cles: [norm(t.nom)] })),
  ...JEU.mutations.map(m => ({ type: 'mutation', nom: m.nom, cles: MUT_ALIAS[m.nom] || [norm(m.nom)] })),
  ...JEU.labs.map(l => ({ type: 'lab', nom: l.nom, cles: [norm(l.nom), norm(l.nomFr), l.nom === 'Christmas Lab' ? 'xmas lab' : 'mregg lab'] })),
  ...ORDRE_RARETES.filter(r => !JEU.labs.some(l => l.nom === r)).map(r => ({ type: 'rarete', nom: r, cles: [norm(r), RARETES_FR[r]].filter(Boolean) })),
];
// Un seul mot d'un nom composé, s'il est unique et assez long (« scorpion » → Titan Scorpion)
{
  const toutesCles = new Set(ENTITES_BRUTES.flatMap(e => e.cles));
  const compte = {};
  for (const p of PETS) for (const m of new Set(norm(p.nom).split(' '))) compte[m] = (compte[m] || 0) + 1;
  for (const p of PETS) {
    const mots = norm(p.nom).split(' ');
    if (mots.length < 2) continue;
    for (const m of mots) if (m.length >= 5 && compte[m] === 1 && !toutesCles.has(m) && !VIDES.has(m)) ENTITES_BRUTES.push({ type: 'pet', nom: p.nom, cles: [m] });
  }
}
const ENTITES = ENTITES_BRUTES.flatMap(e => [...new Set(e.cles)].filter(c => c && c.length > 1).map(c => ({ type: e.type, nom: e.nom, cle: c })))
  .sort((a, b) => b.cle.length - a.cle.length);
const CIBLES_APPROX = ENTITES.filter(e => ['pet', 'meteo', 'trait'].includes(e.type) && e.cle.length >= 5);

// Trouve les noms (et leur position) dans une question normalisée. Les noms mal écrits (1-2 lettres) sont devinés.
function trouver(q) {
  let reste = pad(q);
  const vus = [];
  for (const e of ENTITES) {
    let i;
    while ((i = reste.indexOf(pad(e.cle))) !== -1) {
      vus.push({ type: e.type, nom: e.nom, pos: i });
      reste = reste.slice(0, i + 1) + '#'.repeat(e.cle.length) + reste.slice(i + 1 + e.cle.length);
    }
  }
  const mots = [];
  reste.replace(/[a-z0-9]+/g, (m, i) => { mots.push({ m, i }); return m; });
  for (let n = 3; n >= 1; n--) {
    for (let k = 0; k + n <= mots.length; k++) {
      const groupe = mots.slice(k, k + n);
      if (groupe.some(g => g.pris)) continue;
      const txt = groupe.map(g => g.m).join(' ');
      if (groupe[n - 1].i + groupe[n - 1].m.length - groupe[0].i !== txt.length) continue; // mots non contigus
      if (txt.length < 5 || (n === 1 && VIDES.has(txt)) || /\d/.test(txt) || groupe.some(g => VIDES.has(g.m) && n > 1 && (g === groupe[0] || g === groupe[n - 1]))) continue;
      let mieux = null;
      for (const e of CIBLES_APPROX) {
        const lim = e.cle.length >= 8 ? 2 : 1;
        const d = levenshtein(txt, e.cle);
        if (d <= lim && (!mieux || d < mieux.d)) mieux = { e, d };
      }
      if (mieux) { groupe.forEach(g => (g.pris = true)); vus.push({ type: mieux.e.type, nom: mieux.e.nom, pos: groupe[0].i, devine: txt }); }
    }
  }
  return vus.sort((a, b) => a.pos - b.pos);
}

// Numéros de série (#12, n°12, serial 12, série 12…) dans le texte brut
const RE_SERIE = /(?:#|\bn°|\bnum(?:ber|[eé]ro)?\.?\s*#?|\bserial\s*(?:number|n°|#)?\s*|\bs[ée]rie\s*(?:n°|#)?\s*)\s*(\d{1,5})\b/gi;
const aUnNumero = brut => /(?:#|\bn°|\bnum(?:ber|[eé]ro)?\.?\s*#?|\bserial\s*(?:number|n°|#)?\s*|\bs[ée]rie\s*(?:n°|#)?\s*)\s*\d{1,5}\b/i.test(brut);

// Découpe un morceau de question en pets avec leurs options
function appliquer(it, e) {
  if (e.type === 'mutation') it.mutation = e.nom;
  else {
    const t = e.type === 'meteo' ? JEU.meteos.find(v => v.nom === e.nom)?.trait : e.nom;
    if (t && !it.traits.includes(t)) it.traits.push(t);
  }
}
function lirePets(brut) {
  const series = [];
  const sansSerie = brut.replace(RE_SERIE, (m, n) => { series.push(+n); return ` zzserie${series.length - 1} `; });
  const morceaux = sansSerie.split(/\s*(?:\+|,|&|\band\b|\bet\b|\bplus\b)\s*/i).filter(s => s.trim());
  const items = [];
  let enAttente = null;
  for (const m of morceaux) {
    const q = norm(m);
    const ents = trouver(q);
    const pets = ents.filter(e => e.type === 'pet');
    const mods = ents.filter(e => e.type === 'mutation' || e.type === 'trait' || e.type === 'meteo');
    const serieIdx = [...pad(q).matchAll(/ zzserie(\d+) /g)].map(r => ({ n: series[+r[1]], pos: r.index }));
    const qte = q.replace(/zzserie\d+/g, '').match(/\b(\d{1,3})\s*x\b|\bx\s*(\d{1,3})\b|^(\d{1,3})\s+(?=[a-z])/);
    if (!pets.length) { enAttente = { mods: [...(enAttente?.mods || []), ...mods], series: [...(enAttente?.series || []), ...serieIdx] }; continue; }
    const crees = pets.map(e => ({ pet: petDe(e.nom), mutation: null, traits: [], serie: null, quantite: 1, pos: e.pos, devine: e.devine }));
    const plusProche = pos => crees.reduce((a, b) => (Math.abs(b.pos - pos) < Math.abs(a.pos - pos) ? b : a));
    if (enAttente) { enAttente.mods.forEach(e => appliquer(crees[0], e)); if (enAttente.series[0]) crees[0].serie = enAttente.series[0].n; enAttente = null; }
    mods.forEach(e => appliquer(plusProche(e.pos), e));
    serieIdx.forEach(s => (plusProche(s.pos).serie = s.n));
    if (qte) crees[0].quantite = Math.min(99, +(qte[1] || qte[2] || qte[3]) || 1);
    items.push(...crees);
  }
  if (enAttente && items.length) { const der = items[items.length - 1]; enAttente.mods.forEach(e => appliquer(der, e)); if (enAttente.series[0] && !der.serie) der.serie = enAttente.series[0].n; }
  return { items, series };
}

// Montants : 1.5M, $20k, 3b/s, 500 par seconde…
function lireMontants(brut) {
  const res = [];
  const re = /(\$\s*)?(\d+(?:[.,]\d+)?)\s*(qa|qi|k|m|b|t)?\b(\s*(?:\/\s*s(?:ec)?\b|per\s*s(?:ec(?:ond)?)?\b|par\s*s(?:ec(?:onde)?)?\b|a\s*la\s*seconde))?/gi;
  let m;
  while ((m = re.exec(brut))) {
    const n = parseFloat(m[2].replace(',', '.')) * (m[3] ? SUFFIXES[m[3].toLowerCase()] : 1);
    if (!m[1] && !m[3] && !m[4] && n < 1000) continue; // un simple petit nombre n'est pas un montant
    if (brut[m.index - 1] === '#') continue;
    res.push({ n, parSeconde: !!m[4], pos: m.index });
  }
  return res;
}

// ======================================================================
// Réponses
// ======================================================================
function ctx(langue, plateforme, maintenant) {
  const fr = langue === 'fr';
  return {
    langue, fr, plateforme, maintenant,
    t: (en, frTxt) => (fr ? frTxt : en),
    d: fr ? ' :' : ':',
    quand(date) {
      const unix = Math.floor(date.getTime() / 1000);
      const reste = duree((date - maintenant) / 1000, fr);
      if (plateforme === 'discord') return `<t:${unix}:F> (<t:${unix}:R>)`;
      const txt = new Intl.DateTimeFormat(fr ? 'fr-FR' : 'en-GB', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(date);
      return `${txt} (${fr ? 'heure de Paris' : 'Paris time'}) · ${fr ? 'dans' : 'in'} ${reste}`;
    },
  };
}
const L = {
  wiki: (c, onglet) => ({ texte: 'Wiki', chemin: `/wiki/${onglet ? '#' + onglet : ''}` }),
  calc: c => ({ texte: c.t('Trade calculator', 'Calculateur de trade'), chemin: '/trade/' }),
  plaza: () => ({ texte: 'Trading Plaza', chemin: '/echanges/' }),
  scam: () => ({ texte: 'Scammer List', chemin: '/scammers/' }),
  lb: () => ({ texte: 'Leaderboard', chemin: '/leaderboard/' }),
  base: c => ({ texte: c.t('Base calculator', 'Calculateur de base'), chemin: '/base/' }),
  stock: c => ({ texte: c.t('Stock & Weather', 'Stock & météo'), chemin: '/stock/' }),
  roblox: () => ({ texte: 'Roblox', chemin: JEU.jeu.lienRoblox }),
};
const ongletPet = p => (p.type === 'meteo' ? 'weather' : p.type === 'halloween' ? 'halloween' : p.type === 'lab' ? (p.lab.nom === 'Mr Egg Lab' ? 'mr-egg-lab' : 'christmas-lab') : 'pets');
const nomLab = (l, c) => (c.fr ? l.nomFr : l.nom);
const etapeLab = (l, c) => { const e = c.fr ? l.etapeFr : l.etape; return e.charAt(0).toUpperCase() + e.slice(1); };

function sourcePet(p, c) {
  if (p.type === 'categorie') return c.t(`${p.rarete} eggs`, `œufs ${p.rarete}`);
  if (p.type === 'meteo') return c.t(`weather **${p.meteo.nom}**${p.meteo.adminAbuse ? ' (Admin Abuse only)' : ''}`, `météo **${p.meteo.nomFr}**${p.meteo.adminAbuse ? ' (seulement en Admin Abuse)' : ''}`);
  if (p.type === 'halloween') return c.t(`Halloween event${p.de ? ` (from ${p.de})` : ''}`, `événement Halloween${p.de ? ` (vient de ${p.de})` : ''}`);
  return `${nomLab(p.lab, c)}, ${etapeLab(p.lab, c).toLowerCase()} ${p.recette.etape}${p.recette.ingredients ? ` (${p.recette.ingredients.join(' + ')})` : ''}`;
}
function regleTraits(p, c) {
  if (p.sansTraits) return c.t('no trait possible.', 'aucun trait possible.');
  if (p.traitImpose) return c.t(`always **${p.traitImpose} ${x(traitDe(p.traitImpose).multiplicateur)}**, no other trait.`, `toujours **${p.traitImpose} ${x(traitDe(p.traitImpose).multiplicateur)}**, aucun autre trait.`);
  if (traitsLimites(p)) return c.t(`max **${R.traitsMaxLimites}** + ${R.traitBonus}.`, `max **${R.traitsMaxLimites}** + ${R.traitBonus}.`);
  if (p.type === 'halloween') return c.t(`all except ${R.traitsInterdits.Halloween.join(' and ')}, and they stack.`, `tous sauf ${R.traitsInterdits.Halloween.join(' et ')}, et ils se cumulent.`);
  return c.t('all of them, and they stack.', 'tous, et ils se cumulent.');
}
function texteRefus(r, c) {
  const n = `**${r.trait}**`;
  return {
    retire: c.t(`${n} can't be obtained anymore`, `${n} ne s'obtient plus`),
    aucun: c.t(`${n}: this pet can't have traits`, `${n} : ce pet ne peut pas avoir de trait`),
    impose: c.t(`${n}: this pet only has its lab trait`, `${n} : ce pet n'a que le trait de son labo`),
    interdit: c.t(`${n} is impossible on this pet`, `${n} est impossible sur ce pet`),
    limite: c.t(`${n}: max ${R.traitsMaxLimites} traits (+ ${R.traitBonus}) on this pet`, `${n} : max ${R.traitsMaxLimites} traits (+ ${R.traitBonus}) sur ce pet`),
  }[r.raison];
}

// ---------- Boosts mentionnés dans la question ----------
function lireBoosts(q) {
  const b = JEU.boosts, liste = [];
  if (unDe(q, ['food', 'nourriture', 'bouffe'])) liste.push({ nom: 'food', nomFr: 'nourriture', x: b.nourriture });
  if (unDe(q, ['gamepass', 'game pass', 'gp'])) liste.push({ nom: 'gamepass', x: b.gamepass });
  if (unDe(q, ['admin abuse', 'aa'])) liste.push({ nom: 'Admin Abuse', x: b.adminAbuse });
  const amis = q.match(/\b(\d)\s*(?:friends?|amis?|potes?)\b/);
  if (amis || unDe(q, ['friend', 'friends', 'ami', 'amis'])) {
    const n = Math.min(b.amisMax, amis ? +amis[1] : b.amisMax);
    if (n > 0) liste.push({ nom: `${n} friends`, nomFr: `${n} amis`, x: 1 + b.amiBonus * n });
  }
  const rb = q.match(/\b(?:rebirth|rb|renaissance)\s*(\d{1,2})\b/);
  if (rb) { const r = JEU.rebirths.find(v => v.niveau === +rb[1]); if (r) liste.push({ nom: `rebirth ${r.niveau}`, x: r.argent }); }
  return liste;
}
const texteBoosts = (bs, c) => bs.map(b => `${c.fr && b.nomFr ? b.nomFr : b.nom} ${x(b.x)}`).join(' · ');
const multBoosts = bs => bs.reduce((m, b) => m * b.x, 1);

// ---------- Fiche d'un pet ----------
function fichePet(it, q, c) {
  const p = it.pet;
  const l = [];
  const memes = PETS.filter(v => v.rarete === p.rarete && v.type === p.type && v.valeur != null).sort((a, b) => b.valeur - a.valeur);
  const rang = memes.findIndex(v => v.nom === p.nom) + 1;
  l.push(`**${p.nom}** · ${p.rarete}${rang && memes.length > 1 ? c.t(` (#${rang} of ${memes.length} by income)`, ` (n°${rang} sur ${memes.length} en revenu)`) : ''}`);
  if (it.devine) l.push(c.t(`_(I understood "${it.devine}" as ${p.nom})_`, `_(j'ai compris « ${it.devine} » = ${p.nom})_`));
  const multLab = p.traitImpose ? traitDe(p.traitImpose).multiplicateur : 1;
  if (p.valeur != null) l.push(`${c.t('Base income', 'Revenu de base')}${c.d} **${formater(p.valeur * multLab)}/s**${p.traitImpose ? ` (${p.traitImpose} ${x(multLab)})` : c.t(' (Normal, no trait)', ' (Normal, sans trait)')}`);
  else l.push(c.t('Income not known yet.', 'Revenu pas encore connu.'));
  l.push(`${c.t('Comes from', 'Vient de')}${c.d} ${sourcePet(p, c)}`);
  if (p.oeuf != null) l.push(`${c.t('Egg', 'Œuf')}${c.d} ${formater(p.oeuf)}${p.timer ? c.t(` · hatches in ${duree(p.timer)}`, ` · éclot en ${duree(p.timer, true)}`) : ''}`);
  l.push(`Traits${c.d} ${regleTraits(p, c)}`);
  const rb = JEU.rebirths.find(r => r.pet === p.nom);
  if (rb) l.push(c.t(`Needed for **rebirth ${rb.niveau}** (${formater(rb.prix)})`, `Demandé pour la **rebirth ${rb.niveau}** (${formater(rb.prix)})`));
  if (aUneSerie(p) && !it.serie) l.push(c.t(`🔢 Has a **serial number**: a low one adds a bonus to its trade value (#1 to #9: +${formater(R.serie.paliers[0].min)} to +${formater(R.serie.paliers[0].max)}). Ask "${p.nom} #5".`, `🔢 A un **numéro de série** : un petit numéro ajoute un bonus à sa valeur d'échange (#1 à #9 : +${formater(R.serie.paliers[0].min)} à +${formater(R.serie.paliers[0].max)}). Demande « ${p.nom} #5 ».`));

  // Le pet demandé, avec ses options
  const demande = it.mutation || it.traits.length || it.serie || it.quantite > 1;
  if (p.valeur != null && demande) {
    const r = calculer(it);
    l.push('');
    l.push(`🎯 **${descItem({ ...r, nom: p.nom, q: 1, serie: it.serie })}**`);
    r.refuses.forEach(v => l.push(`⚠️ ${texteRefus(v, c)}`));
    const det = [formater(p.valeur), r.mm !== 1 ? `${r.mutation} ${x(r.mm)}` : null, r.somme !== 1 || r.traits.length ? `traits ${x(r.somme)}` : null].filter(Boolean).join(' × ');
    l.push(`${c.t('Income', 'Revenu')}${c.d} **${formater(r.revenu)}/s**${r.mm !== 1 || r.traits.length ? ` (${det})` : ''}`);
    if (r.serie) {
      l.push(`${c.t('Trade value', "Valeur d'échange")}${c.d} **${formater(r.valeur)}** (${c.t('income', 'revenu')} + ${c.t('serial', 'série')} #${r.serie} +${formater(r.bonusBase)}${r.bonus !== r.bonusBase ? ` × ${r.mutation} ${x(mutDe(r.mutation).bonusSerie)}` : ''})`);
      if (r.serie <= (R.serie.rare ?? 9)) l.push(c.t(`💎 #${r.serie} is a **very rare** serial: don't sell it cheap!`, `💎 #${r.serie} est un numéro **très rare** : ne le brade pas !`));
      if (r.prixLibre) l.push(c.t('With traits AND a serial, the real price depends on the buyer.', "Avec des traits ET un numéro de série, le vrai prix dépend de l'acheteur."));
    } else if (it.serie && !aUneSerie(p)) l.push(c.t(`ℹ️ Only ${R.serie.rarete} pets have a serial bonus.`, `ℹ️ Seuls les pets ${R.serie.rarete} ont un bonus de série.`));
    if (r.q > 1) l.push(`${c.t('Total for', 'Total pour')} ${r.q}${c.d} **${formater(r.valeur * r.q)}**`);
  }
  // Boosts demandés
  const bs = lireBoosts(q);
  if (p.valeur != null && bs.length) {
    const r = calculer(it);
    l.push(`🚀 ${c.t('With', 'Avec')} ${texteBoosts(bs, c)}${c.d} **${formater(r.revenu * r.q * multBoosts(bs))}/s**`);
  }
  // Combo max
  if (p.valeur != null && (!demande || unDe(q, ['max', 'maximum', 'best', 'meilleur', 'combo']))) {
    const m = comboMax(p), r = calculer(m);
    l.push(`👑 Max${c.d} ${[m.mutation !== 'Normal' ? m.mutation : null, ...m.traits].filter(Boolean).join(' + ') || 'Normal'} = **${formater(r.revenu)}/s**`);
  }
  const texte = it.court ? l.slice(l.findIndex(v => v.startsWith('🎯')) >= 0 ? l.findIndex(v => v.startsWith('🎯')) : 0).join('\n') : l.join('\n');
  return { texte, liens: [L.wiki(c, ongletPet(p)), L.calc(c)], contexte: { pet: p.nom, mutation: it.mutation || null, traits: it.traits, serie: it.serie || null, quantite: it.quantite || 1 } };
}

// ---------- Échange / comparaison ----------
function totalCote(items) {
  let valeur = 0, revenu = 0, n = 0, inconnu = false;
  const lignes = items.map(it => {
    const r = calculer(it);
    if (r.inconnu) inconnu = true; else { valeur += r.valeur * r.q; revenu += r.revenu * r.q; n += r.q; }
    return { it, r };
  });
  return { valeur, revenu, n, inconnu, lignes };
}
function ligneCote(cote, c) {
  return cote.lignes.map(({ it, r }) => {
    const nom = descItem({ ...r, nom: it.pet.nom, q: r.q, serie: r.serie });
    const refus = r.refuses?.length ? ` ⚠️ ${r.refuses.map(v => v.trait).join(', ')} ${c.t('impossible, ignored', 'impossible, ignoré')}` : '';
    return `• ${nom} → ${r.inconnu ? '?' : `**${formater(r.valeur * r.q)}**`}${refus}`;
  }).join('\n');
}
function echange(a, b, mode, c) {
  const A = totalCote(a), B = totalCote(b);
  const compare = mode === 'compare';
  const l = [compare ? `⚖️ **${c.t('Comparison', 'Comparaison')}**` : `🔁 **${c.t('Trade check', "Vérification de l'échange")}**`];
  l.push(`${compare ? '**A**' : c.t('You give', 'Tu donnes')}${c.d}\n${ligneCote(A, c)}${a.length > 1 ? `\nTotal${c.d} **${formater(A.valeur)}**` : ''}`);
  l.push(`${compare ? '**B**' : c.t('You get', 'Tu reçois')}${c.d}\n${ligneCote(B, c)}${b.length > 1 ? `\nTotal${c.d} **${formater(B.valeur)}**` : ''}`);
  if (A.inconnu || B.inconnu) { l.push(c.t("⚠️ A pet has no known value yet, so I can't give a verdict.", "⚠️ Un pet n'a pas encore de valeur connue, je ne peux pas trancher.")); return { texte: l.join('\n'), liens: [L.calc(c)] }; }
  const ecart = A.valeur ? (B.valeur - A.valeur) / A.valeur : 1;
  const pct = Math.abs(ecart) >= 1 ? xr(Math.max(A.valeur, B.valeur) / Math.max(1e-9, Math.min(A.valeur, B.valeur))) : `${Math.abs(Math.round(ecart * 100))} %`;
  if (compare) {
    const ratio = Math.max(A.valeur, B.valeur) / Math.max(1e-9, Math.min(A.valeur, B.valeur));
    if (Math.abs(ecart) <= 0.1) l.push(c.t('➡️ They are worth about the **same**.', '➡️ Ils valent à peu près **pareil**.'));
    else l.push(c.t(`➡️ **${ecart > 0 ? 'B' : 'A'}** is worth **${xr(ratio)}** more.`, `➡️ **${ecart > 0 ? 'B' : 'A'}** vaut **${xr(ratio)}** de plus.`));
  } else {
    const enX = Math.abs(ecart) >= 1;
    if (ecart > 0.1) l.push(enX ? c.t(`✅ **BIG WIN**: you get ${pct} the value.`, `✅ **TRÈS GAGNANT** : tu reçois ${pct} la valeur.`) : c.t(`✅ **WIN**: you get ${pct} more.`, `✅ **GAGNANT** : tu reçois ${pct} de plus.`));
    else if (ecart < -0.1) l.push(ecart <= -0.5 ? c.t(`❌ **BIG LOSS**: you give ${xr(A.valeur / Math.max(1e-9, B.valeur))} the value you get.`, `❌ **TRÈS PERDANT** : tu donnes ${xr(A.valeur / Math.max(1e-9, B.valeur))} la valeur que tu reçois.`) : c.t(`❌ **LOSE**: you get ${pct} less.`, `❌ **PERDANT** : tu reçois ${pct} de moins.`));
    else l.push(c.t(`🤝 **FAIR**: about the same value (${ecart >= 0 ? '+' : '-'}${pct}).`, `🤝 **ÉQUITABLE** : valeurs proches (${ecart >= 0 ? '+' : '-'}${pct}).`));
    // Avertissements (comme le calculateur du site)
    const rare = a.filter(it => aUneSerie(it.pet) && it.serie && it.serie <= (R.serie.rare ?? 9));
    if (rare.length) l.push(c.t(`💎 You give a very rare serial (#${Math.min(...rare.map(v => v.serie))}): be sure!`, `💎 Tu donnes un numéro très rare (#${Math.min(...rare.map(v => v.serie))}) : sois sûr de toi !`));
    const vals = cote => cote.lignes.map(v => v.r.valeur || 0);
    const va = vals(A), vb = vals(B), min = R.accumulation.nbPetsMin;
    if (vb.length >= min && va.length < vb.length && Math.max(...va) > Math.max(...vb)) l.push(c.t('⚠️ Many small pets for one big one: players usually prefer the big pet, so their value may be overestimated.', '⚠️ Beaucoup de petits pets contre un gros : les joueurs préfèrent souvent le gros pet, leur valeur est peut-être surestimée.'));
    if (va.length >= min && vb.length < va.length && Math.max(...vb) > Math.max(...va)) l.push(c.t('💡 One big pet for many small ones is usually good for you.', "💡 Un gros pet contre plein de petits, c'est souvent bien pour toi."));
    const parA = A.revenu / A.n, parB = B.revenu / B.n;
    if (ecart >= -0.1 && parB < parA * 0.9) l.push(c.t('📉 Your income per pet goes down (only 16 pets fit in your base).', '📉 Ton revenu par pet baisse (seulement 16 pets dans ta base).'));
    if (ecart <= 0.1 && parB > parA * 1.1) l.push(c.t('📈 Your income per pet goes up (good for the leaderboard).', '📈 Ton revenu par pet monte (bien pour le leaderboard).'));
    l.push(c.t('_Values = in-game income (+ serial bonus). Always check the Scammer List._', '_Valeurs = revenu en jeu (+ bonus de série). Vérifie toujours la Scammer List._'));
  }
  return { texte: l.join('\n'), liens: [L.calc(c), L.plaza(c), L.scam(c)] };
}

// ---------- Classements ----------
function classement(q, trouves, c, ordre) {
  const nb = Math.min(15, +((q.match(/\b(?:top|les|the)\s*(\d{1,2})\b/) || [])[1]) || 5);
  const desc = ordre === 'desc';
  const tri = (a, b) => (desc ? b - a : a - b);
  const titre = (en, fr) => `${desc ? '🏆' : '🔻'} **${c.t(en, fr)}**`;
  if (unDe(q, ['trait', 'traits']) && !trouves.some(e => e.type === 'pet' || e.type === 'rarete')) {
    const l = [...TRAITS_ACTIFS].sort((a, b) => tri(a.multiplicateur, b.multiplicateur)).slice(0, nb).map((t, i) => `${i + 1}. ${t.emoji || ''} **${t.nom}** ${x(t.multiplicateur)}`);
    return { texte: `${titre(desc ? 'Best traits' : 'Weakest traits', desc ? 'Meilleurs traits' : 'Traits les plus faibles')}\n${l.join('\n')}\n${c.t('They stack: add the multipliers together.', 'Ils se cumulent : on additionne les multiplicateurs.')}`, liens: [L.wiki(c, 'traits')] };
  }
  if (unDe(q, ['mutation', 'mutations'])) {
    const l = [...JEU.mutations].sort((a, b) => tri(a.multiplicateur, b.multiplicateur)).slice(0, nb).map((m, i) => `${i + 1}. **${m.nom}** ${x(m.multiplicateur)}`);
    return { texte: `${titre(desc ? 'Best mutations' : 'Weakest mutations', desc ? 'Meilleures mutations' : 'Mutations les plus faibles')}\n${l.join('\n')}`, liens: [L.calc(c)] };
  }
  if (unDe(q, ['weather', 'weathers', 'meteo', 'meteos']) && !unDe(q, ['pet', 'pets']) && !trouves.some(e => e.type === 'meteo')) {
    const l = JEU.meteos.filter(m => m.trait).sort((a, b) => tri(a.multiplicateur, b.multiplicateur)).slice(0, nb).map((m, i) => `${i + 1}. ${m.emoji || ''} **${c.fr ? m.nomFr : m.nom}** → ${m.trait} ${x(m.multiplicateur)}`);
    return { texte: `${titre(desc ? 'Best weathers' : 'Weakest weathers', desc ? 'Meilleures météos' : 'Météos les plus faibles')}\n${l.join('\n')}`, liens: [L.wiki(c, 'weather')] };
  }
  // Pets (filtrés par rareté, météo, labo, Halloween…)
  let liste = PETS.filter(p => p.valeur != null), portee = 'pets';
  const rarete = trouves.find(e => e.type === 'rarete'), meteo = trouves.find(e => e.type === 'meteo'), lab = trouves.find(e => e.type === 'lab');
  if (rarete) { liste = liste.filter(p => p.rarete === rarete.nom); portee = c.t(`${rarete.nom} pets`, `pets ${rarete.nom}`); }
  if (meteo) { liste = liste.filter(p => p.type === 'meteo' && p.meteo.nom === meteo.nom); portee = c.t(`${meteo.nom} pets`, `pets ${meteo.nom}`); }
  else if (unDe(q, ['weather', 'meteo'])) { liste = liste.filter(p => p.type === 'meteo'); portee = c.t('weather pets', 'pets de météo'); }
  if (lab) { liste = liste.filter(p => p.type === 'lab' && p.lab.nom === lab.nom); portee = c.t(`${lab.nom} pets`, `pets du ${nomLab(JEU.labs.find(v => v.nom === lab.nom), c)}`); }
  if (unDe(q, ['halloween'])) { liste = liste.filter(p => p.type === 'halloween'); portee = c.t('Halloween pets', "pets d'Halloween"); }
  if (!liste.length) return null;
  const valeurAff = p => p.valeur * (p.traitImpose ? traitDe(p.traitImpose).multiplicateur : 1);
  liste.sort((a, b) => tri(valeurAff(a), valeurAff(b)));
  const l = liste.slice(0, nb).map((p, i) => `${i + 1}. **${p.nom}** (${p.rarete}) ${formater(valeurAff(p))}/s`);
  const premier = liste[0], combo = comboMax(premier), max = calculer(combo);
  const plus = desc ? `\n👑 ${premier.nom} ${c.t('maxed', 'au max')} (${[combo.mutation, ...combo.traits].join(' + ')})${c.d} **${formater(max.revenu)}/s**` : '';
  return { texte: `${titre(desc ? `Best ${portee}` : `Weakest ${portee}`, desc ? `Meilleurs ${portee}` : `${portee.charAt(0).toUpperCase() + portee.slice(1)} les plus faibles`)}\n${l.join('\n')}${plus}`, liens: [L.wiki(c, ongletPet(premier))], contexte: { pet: premier.nom } };
}

// ---------- Autres fiches ----------
function ficheRarete(nom, c) {
  const pets = PETS.filter(p => p.rarete === nom && p.valeur != null).sort((a, b) => a.valeur - b.valeur);
  const cat = JEU.categories.find(v => v.rarete === nom);
  const l = [`**${nom}** · ${pets.length} pets`];
  l.push(...pets.slice(0, 15).map(p => `• **${p.nom}** ${formater(p.valeur)}/s${p.oeuf ? c.t(` · egg ${formater(p.oeuf)}`, ` · œuf ${formater(p.oeuf)}`) : ''}${p.type !== 'categorie' ? ` (${p.type === 'meteo' ? p.meteo.nom : p.type === 'halloween' ? 'Halloween' : nomLab(p.lab, c)})` : ''}`));
  if (pets.length > 15) l.push(c.t(`…and ${pets.length - 15} more`, `…et ${pets.length - 15} autres`));
  if (cat?.bat) l.push(c.t(`🏏 Complete the category to unlock the **${cat.bat}** bat.`, `🏏 Complète la catégorie pour débloquer la batte **${cat.bat}**.`));
  const dg = JEU.transformationOeuf.find(v => v.rarete === nom);
  if (dg) l.push(c.t(`🥚 Egg disguise: ${dg.rebirth != null ? `rebirth ${dg.rebirth}` : `${dg.robux} Robux`}`, `🥚 Déguisement en œuf : ${dg.rebirth != null ? `rebirth ${dg.rebirth}` : `${dg.robux} Robux`}`));
  const sc = JEU.rebirths.find(r => r.debloque?.some(u => norm(u.en) === norm(`${nom} scanner`)));
  if (sc) l.push(c.t(`🔍 ${nom} scanner: rebirth ${sc.niveau}`, `🔍 Scanner ${nom} : rebirth ${sc.niveau}`));
  if (R.raretesLimitees.includes(nom)) l.push(c.t(`Traits: max ${R.traitsMaxLimites} + ${R.traitBonus}.`, `Traits : max ${R.traitsMaxLimites} + ${R.traitBonus}.`));
  if (nom === R.serie.rarete) l.push(c.t('These pets have a serial number (low number = bonus value).', 'Ces pets ont un numéro de série (petit numéro = bonus de valeur).'));
  return { texte: l.join('\n'), liens: [L.wiki(c, 'pets')] };
}

function ficheTrait(tr, c) {
  const l = [`${tr.emoji || '✨'} **${tr.nom}** = **${x(tr.multiplicateur)}**`];
  if (tr.source) { const m = JEU.meteos.find(v => v.nom === tr.source); l.push(c.t(`Given to eggs during the weather **${tr.source}**.`, `Donné aux œufs pendant la météo **${m ? m.nomFr : tr.source}**.`)); }
  if (tr.evenement) l.push(c.t(`Event trait: **${tr.evenement}**`, `Trait d'événement : **${tr.evenementFr || tr.evenement}**`));
  if (tr.retire) l.push(c.t("Can't be obtained anymore.", "Ne s'obtient plus."));
  const rang = [...TRAITS_ACTIFS].sort((a, b) => b.multiplicateur - a.multiplicateur).findIndex(t => t.nom === tr.nom) + 1;
  if (rang) l.push(c.t(`#${rang} of ${TRAITS_ACTIFS.length} traits.`, `N°${rang} sur ${TRAITS_ACTIFS.length} traits.`));
  if (tr.nom === 'Santa') l.push(c.t('Christmas Lab pets always have it.', "Les pets du Labo de Noël l'ont toujours."));
  if (R.traitsInterdits.Halloween.includes(tr.nom)) l.push(c.t('Impossible on Halloween pets.', "Impossible sur les pets d'Halloween."));
  if (tr.nom === R.traitBonus) l.push(c.t(`Doesn't count in the ${R.traitsMaxLimites}-trait limit of weather and Admin→Extinct pets.`, `Ne compte pas dans la limite de ${R.traitsMaxLimites} traits des pets météo et Admin→Extinct.`));
  l.push(c.t(`Traits stack: Santa x5 + ${tr.nom} ${x(tr.multiplicateur)} = base × ${Number((5 + tr.multiplicateur).toFixed(2))}.`, `Les traits s'additionnent : Santa x5 + ${tr.nom} ${x(tr.multiplicateur)} = base × ${Number((5 + tr.multiplicateur).toFixed(2))}.`));
  return { texte: l.join('\n'), liens: [L.wiki(c, 'traits')] };
}

function ficheMeteo(m, c) {
  const l = [`${m.emoji || '🌦️'} ${c.t('Weather', 'Météo')} **${c.fr ? m.nomFr : m.nom}**`];
  l.push(m.trait ? c.t(`Gives the trait **${m.trait} ${x(m.multiplicateur)}** to eggs.`, `Donne le trait **${m.trait} ${x(m.multiplicateur)}** aux œufs.`) : c.t('No trait (special weather).', 'Pas de trait (météo spéciale).'));
  if (m.adminAbuse) l.push(c.t('🛡️ Only during **Admin Abuse** (Sundays 15:00 Paris time).', "🛡️ Seulement pendant l'**Admin Abuse** (le dimanche à 15h)."));
  if (m.pets?.length) {
    l.push(c.t(`Pets (max ${R.traitsMaxLimites} traits + ${R.traitBonus}):`, `Pets (max ${R.traitsMaxLimites} traits + ${R.traitBonus}) :`));
    l.push(...m.pets.map(p => `• **${p.nom}** (${p.rarete}) ${formater(p.valeur)}/s${m.multiplicateur ? ` · ${c.t('with', 'avec')} ${m.trait} ${formater(p.valeur * m.multiplicateur)}/s` : ''}`));
  }
  return { texte: l.join('\n'), liens: [L.wiki(c, 'weather'), L.stock(c)] };
}

function ficheMutation(mu, c) {
  const l = [`**${mu.nom}** = **${x(mu.multiplicateur)}**`];
  const rang = [...JEU.mutations].sort((a, b) => b.multiplicateur - a.multiplicateur).findIndex(v => v.nom === mu.nom) + 1;
  l.push(c.t(`#${rang} of ${JEU.mutations.length} mutations. Multiplies the income (traits included).`, `N°${rang} sur ${JEU.mutations.length} mutations. Multiplie le revenu (traits compris).`));
  if (mu.bonusSerie && mu.bonusSerie !== 1) l.push(c.t(`Serial bonus of ${R.serie.rarete} pets ${x(mu.bonusSerie)}.`, `Bonus de série des ${R.serie.rarete} ${x(mu.bonusSerie)}.`));
  const ex = PETS.filter(p => p.valeur && p.type === 'categorie').sort((a, b) => b.valeur - a.valeur)[0];
  l.push(c.t(`Example: ${mu.nom} ${ex.nom} = ${formater(ex.valeur * mu.multiplicateur)}/s`, `Exemple : ${ex.nom} ${mu.nom} = ${formater(ex.valeur * mu.multiplicateur)}/s`));
  return { texte: l.join('\n'), liens: [L.calc(c)] };
}

function ficheLab(lab, c) {
  const mult = lab.trait ? traitDe(lab.trait).multiplicateur : 1;
  const l = [`${lab.emoji || '🧪'} **${nomLab(lab, c)}**${lab.trait ? ` (${c.t('all pets', 'tous les pets')} ${lab.trait} ${x(mult)})` : ''}`];
  for (const r of lab.recettes) {
    if (r.pet) l.push(`• ${etapeLab(lab, c)} ${r.etape}${c.d} ${r.ingredients ? r.ingredients.join(' + ') + ' → ' : ''}**${r.pet}**${r.rarete ? ` (${r.rarete})` : ''}${r.valeur != null ? ` ${formater(r.valeur * mult)}/s` : ''}`);
    else if (r.ingredients?.length) l.push(`• ${etapeLab(lab, c)} ${r.etape}${c.d} ${r.ingredients.join(' + ')} → **?** (${c.t('pet not known yet', 'pet pas encore connu')})`);
    else l.push(`• ${etapeLab(lab, c)} ${r.etape}${c.d} ${r.note ? r.note[c.langue] || r.note.en : c.t('not known yet', 'pas encore connu')}`);
  }
  if (lab.sansTraits) l.push(c.t("These pets can't have traits (Mr Egg is still a normal trait elsewhere).", 'Ces pets ne peuvent pas avoir de trait (Mr Egg reste un trait normal ailleurs).'));
  if (lab.deblocage) { const h = lab.deblocage.heure; l.push(`⏰ ${c.t(`A new floor opens every day at ${h === 0 ? 'midnight' : `${h}:00`} (Paris time). Next`, `Un nouvel étage s'ouvre chaque jour à ${h === 0 ? 'minuit' : `${h}h`} (heure de Paris). Prochain`)}${c.d} ${c.quand(prochain(null, h, c.maintenant))}`); }
  return { texte: l.join('\n'), liens: [L.wiki(c, lab.nom === 'Mr Egg Lab' ? 'mr-egg-lab' : 'christmas-lab')] };
}

function ficheRebirth(r, c) {
  const total = JEU.rebirths.filter(v => v.niveau <= r.niveau).reduce((s, v) => s + v.prix, 0);
  const l = [
    `♻️ **Rebirth ${r.niveau}**${r.niveau === JEU.rebirths.length ? c.t(' (the last one)', ' (la dernière)') : ''}`,
    `${c.t('Price', 'Prix')}${c.d} **${formater(r.prix)}**`,
    `${c.t('Pet to hatch', 'Pet à faire éclore')}${c.d} ${r.pet} (${r.rarete})`,
    `${c.t('Money', 'Argent')}${c.d} **${x(r.argent)}** · ${c.t('Hatch speed', "Vitesse d'éclosion")}${c.d} ${x(r.incubation)}`,
    `${c.t('Skip with Robux', 'Passer avec des Robux')}${c.d} ${r.robux} Robux`,
  ];
  if (r.debloque?.length) l.push(`${c.t('Unlocks', 'Débloque')}${c.d} ${r.debloque.map(u => u[c.langue] || u.en).join(', ')}`);
  if (r.niveau > 1) l.push(c.t(`Total from rebirth 1 to ${r.niveau}: ${formater(total)}`, `Total de la rebirth 1 à ${r.niveau} : ${formater(total)}`));
  const suiv = JEU.rebirths.find(v => v.niveau === r.niveau + 1);
  if (suiv) l.push(c.t(`Next: rebirth ${suiv.niveau} for ${formater(suiv.prix)} (${suiv.pet}).`, `Ensuite : rebirth ${suiv.niveau} pour ${formater(suiv.prix)} (${suiv.pet}).`));
  return { texte: l.join('\n'), liens: [L.wiki(c, 'rebirth'), L.base(c)] };
}

function adminAbuse(c) {
  const aa = JEU.adminAbuse || { jour: 0, heure: 15 };
  const p = partsParis(c.maintenant);
  const l = [c.t(`🛡️ **Admin Abuse** happens every **Sunday at ${aa.heure}:00** (Paris time).`, `🛡️ L'**Admin Abuse** a lieu chaque **dimanche à ${aa.heure}h** (heure de Paris).`)];
  if (p.jour === aa.jour && p.h === aa.heure) l.push(c.t('🔥 It should be happening **right now**!', '🔥 Il devrait avoir lieu **en ce moment** !'));
  l.push(`${c.t('Next one', 'Le prochain')}${c.d} ${c.quand(prochain(aa.jour, aa.heure, c.maintenant))}`);
  const speciales = JEU.meteos.filter(m => m.adminAbuse);
  l.push(c.t(`During Admin Abuse: income **${x(JEU.boosts.adminAbuse)}**, and the special weathers ${speciales.map(m => `**${m.nom}**`).join(' and ')} can appear (with their own pets).`, `Pendant l'Admin Abuse : revenu **${x(JEU.boosts.adminAbuse)}**, et les météos spéciales ${speciales.map(m => `**${m.nomFr}**`).join(' et ')} peuvent apparaître (avec leurs propres pets).`));
  return { texte: l.join('\n'), liens: [L.stock(c), L.wiki(c, 'weather')] };
}

// ======================================================================
// Questions
// ======================================================================
const MOTS_ECHANGE = ['trade', 'fair', 'w', 'l', 'wl', 'win', 'lose', 'loss', 'worth it', 'accept', 'good trade', 'bad trade', 'should i', 'echange', 'echanger', 'equitable', 'gagnant', 'perdant', 'bon trade', 'vaut le coup', 'accepter', 'overpay', 'underpay', 'wfl'];
const MOTS_COMPARE = ['vs', 'versus', 'better', 'mieux', 'compare', 'comparer', 'comparaison', 'difference', 'or', 'ou', 'which', 'lequel', 'laquelle', 'more', 'plus'];
const MOTS_HAUT = ['best', 'top', 'highest', 'strongest', 'most expensive', 'op', 'richest', 'meilleur', 'meilleure', 'meilleurs', 'meilleures', 'plus cher', 'plus fort', 'plus chers', 'plus forts', 'le plus', 'most', 'biggest', 'greatest'];
const MOTS_BAS = ['worst', 'cheapest', 'lowest', 'weakest', 'pire', 'moins cher', 'plus faible', 'plus nul', 'le moins', 'least'];
const SEPARATEURS = /\s(?:for|vs\.?|versus|contre|against|or|ou|pour|<->|<=>|=>|->|→|⇄|\/)\s/i;
const MOTS_QUAND = ['when', 'quand', 'next', 'prochain', 'prochaine', 'heure', 'time', 'jour', 'day', 'schedule', 'horaire', 'event', 'evenement'];

function repondre(question, options = {}) {
  const brut = String(question || '').slice(0, 300);
  const langue = options.langue === 'fr' || options.langue === 'en' ? options.langue : devinerLangue(brut, options.langueParDefaut);
  const c = ctx(langue, options.plateforme || 'site', options.maintenant || new Date());
  const fin = r => ({ liens: [], contexte: options.contexte || null, ...r, langue });
  const q = norm(brut.replace(RE_SERIE, ' '));
  if (!q && !aUnNumero(brut)) return fin({ texte: aide(c) });

  const trouves = trouver(q);
  const de = t => trouves.filter(e => e.type === t);
  const pets = de('pet');
  const nbMots = q.split(' ').length;

  // 1) Petites phrases
  if (!pets.length && nbMots <= 4 && /^(merci|thanks?|thx|ty|thank you|nice|cool|ok|okay|super|parfait|genial|trop bien)\b/.test(q)) return fin({ texte: c.t("You're welcome! 😄 Ask me anything else about Fake an Egg.", 'Avec plaisir ! 😄 Demande-moi autre chose sur Fake an Egg.') });
  if (/^(bye|goodbye|see you|cya|au revoir|a plus|a\+|bye bye|bonne nuit|good night)$/.test(q)) return fin({ texte: c.t('See you! 👋 Good luck with your eggs 🥚', 'À plus ! 👋 Bonne chance avec tes œufs 🥚') });
  if (unDe(q, ['who are you', 'what are you', 't es qui', 'tu es qui', 'qui es tu', 'es tu une ia', 'are you an ai', 'are you a bot', 't es une ia'])) return fin({ texte: c.t("I'm the wiki bot 🤖. No AI: I answer with the wiki data (pets, values, traits, rebirths, labs…), updated by hand from the game.", "Je suis le bot du wiki 🤖. Pas d'IA : je réponds avec les données du wiki (pets, valeurs, traits, rebirths, labos…), mises à jour à la main depuis le jeu.") });
  if (nbMots <= 4 && unDe(q, ['how are you', 'ca va', 'cv', 'comment ca va', 'comment vas tu', 'sup', 'wassup'])) return fin({ texte: c.t("All good, I'm counting eggs 🥚😄. What do you want to know?", 'Ça va, je compte les œufs 🥚😄. Tu veux savoir quoi ?') });

  // 2) Admin Abuse (quand ?)
  const parleAA = unDe(q, ['admin abuse', 'aa', 'abus admin', 'admin abus', 'adminabuse']);
  if (!pets.length && (parleAA || (unDe(q, ['admin']) && unDe(q, MOTS_QUAND) && !unDe(q, ['egg', 'oeuf', 'scanner', 'pet', 'pets']))) && !(parleAA && lireMontants(brut).length))
    return fin(adminAbuse(c));

  // 3) Combien de temps pour avoir X ?
  const montants = lireMontants(brut);
  if (unDe(q, ['how long', 'how much time', 'time to', 'combien de temps', 'temps pour', 'en combien de temps', 'how many hours', 'how many days', 'when will i'])) {
    let rythme = montants.find(m => m.parSeconde)?.n;
    const itemsT = lirePets(brut).items;
    if (!rythme && itemsT.length) { const r = calculer(itemsT[0]); rythme = r.revenu ? r.revenu * r.q : null; }
    if (!rythme && montants.length >= 2) rythme = Math.min(...montants.map(m => m.n));
    let cible = montants.filter(m => m.n !== rythme && !m.parSeconde).sort((a, b) => b.n - a.n)[0]?.n;
    let nomCible = cible ? formater(cible) : null;
    const rb = q.match(/\b(?:rebirth|rb|renaissance)\s*(\d{1,2})\b/);
    if (!cible && rb) { const r = JEU.rebirths.find(v => v.niveau === +rb[1]); if (r) { cible = r.prix; nomCible = `rebirth ${r.niveau} (${formater(r.prix)})`; } }
    if (rythme && cible) {
      const bs = lireBoosts(q).filter(b => !(rb && b.nom === `rebirth ${rb[1]}` && nomCible.startsWith('rebirth')));
      const total = rythme * multBoosts(bs);
      return fin({ texte: [`⏱️ ${c.t('To get', 'Pour avoir')} **${nomCible}** ${c.t('at', 'à')} **${formater(total)}/s**${bs.length ? ` (${texteBoosts(bs, c)})` : ''}${c.d} **${duree(cible / total, c.fr)}**`, c.t('Your pen keeps earning while you are offline.', 'Ton enclos gagne même quand tu es hors ligne.')].join('\n'), liens: [L.base(c)] });
    }
    return fin({ texte: c.t('Tell me the amount and your income, e.g. "how long to get 1B with 5M/s" or "how long for rebirth 20 with 2M/s".', 'Donne-moi le montant et ton revenu, ex. « combien de temps pour 1B avec 5M/s » ou « combien de temps pour la rebirth 20 avec 2M/s ».'), liens: [L.base(c)] });
  }

  // 4) Échange ou comparaison : « X for Y », « X vs Y »
  if (pets.length >= 2) {
    const m = brut.match(SEPARATEURS);
    if (m) {
      const a = lirePets(brut.slice(0, m.index)).items, b = lirePets(brut.slice(m.index + m[0].length)).items;
      if (a.length && b.length) {
        const sep = norm(m[0]);
        const trade = unDe(q, MOTS_ECHANGE) || (['for', 'contre', 'pour', 'against'].includes(sep) && !unDe(q, ['better', 'mieux', 'compare', 'comparer', 'which', 'lequel']));
        return fin({ ...echange(a, b, trade ? 'trade' : 'compare', c), contexte: null });
      }
    }
    if (unDe(q, MOTS_COMPARE)) {
      const items = lirePets(brut).items;
      if (items.length >= 2) return fin(echange([items[0]], [items[1]], 'compare', c));
    }
  }

  // Battes (avant les pets : « Bat » est aussi un pet)
  if (unDe(q, ['bats', 'batte', 'battes']) || (unDe(q, ['bat']) && unDe(q, ['unlock', 'unlocks', 'debloque', 'debloquer', 'category', 'categorie', 'complete', 'which', 'quelle', 'get'])))
    return fin({ texte: `${c.t('🏏 Complete a category (hatch all its pets) to unlock its bat:', '🏏 Complète une catégorie (fais éclore tous ses pets) pour débloquer sa batte :')}\n${JEU.categories.filter(v => v.bat).map(v => `• ${v.rarete} → **${v.bat}**`).join('\n')}${JEU.batDepart ? `\n${c.t('Starting bat', 'Batte de départ')}${c.d} **${JEU.batDepart}**` : ''}`, liens: [L.wiki(c, 'bats')] });

  // Boosts appliqués à un montant : « 1M/s avec nourriture et gamepass »
  if (montants.length && lireBoosts(q).length && !pets.length) {
    const bs = lireBoosts(q), m = montants[0].n;
    return fin({ texte: `🧮 ${formater(m)}/s ${c.t('with', 'avec')} ${texteBoosts(bs, c)} (${x(multBoosts(bs))})${c.d} **${formater(m * multBoosts(bs))}/s**`, liens: [L.base(c)] });
  }

  // 5) Classements
  const haut = unDe(q, MOTS_HAUT), bas = unDe(q, MOTS_BAS);
  if ((haut || bas) && !pets.length && !unDe(q, ['rebirth', 'renaissance'])) { const r = classement(q, trouves, c, bas && !haut ? 'asc' : 'desc'); if (r) return fin(r); }

  // 6) Un pet (ou suite de la question précédente : « et en Gold ? »)
  let items = lirePets(brut).items;
  const suite = !items.length && options.contexte?.pet && petDe(options.contexte.pet)
    && !montants.length && !unDe(q, ['rebirth', 'rebirths', 'renaissance', 'rb'])
    && (aUnNumero(brut) || /^(and|et|what about|how about|with|avec|en|in|if|si|now|maintenant)\b/.test(q) || lireBoosts(q).length || unDe(q, ['max', 'maximum', 'combo'])
      || de('mutation').length + de('trait').length + de('meteo').length >= 2);
  if (suite) {
    items = lirePets(`${options.contexte.pet} ${brut}`).items.slice(0, 1);
    const av = options.contexte;
    if (items[0]) {
      const it = items[0];
      it.mutation = it.mutation || av.mutation || null;
      it.traits = [...new Set([...(av.traits || []), ...it.traits])];
      it.serie = it.serie || av.serie || null;
      it.quantite = it.quantite > 1 ? it.quantite : av.quantite || 1;
      it.court = true;
    }
  }
  if (items.length) {
    if (items.length > 1) {
      const T = totalCote(items);
      if (!T.inconnu)
        return fin({ texte: `🧮 **Total**\n${ligneCote(T, c)}\nTotal${c.d} **${formater(T.valeur)}** (${formater(T.revenu)}/s)`, liens: [L.calc(c), L.base(c)] });
    }
    return fin(fichePet(items[0], q, c));
  }

  // 7) Rebirths
  const num = (q.match(/\b(\d{1,2})\b/) || [])[1];
  if (unDe(q, ['rebirth', 'rebirths', 'renaissance', 'renaissances', 'rb'])) {
    const r = num && JEU.rebirths.find(v => v.niveau === +num);
    if (r) return fin(ficheRebirth(r, c));
    if (unDe(q, ['last', 'max', 'final', 'derniere', 'dernier', 'maximum'])) return fin(ficheRebirth(JEU.rebirths[JEU.rebirths.length - 1], c));
    // « quelle rebirth débloque le scanner Mythic ? »
    const motsCles = q.split(' ').filter(m => m.length > 2 && !VIDES.has(m) && !['rebirth', 'rebirths', 'renaissance', 'unlock', 'unlocks', 'debloque', 'debloquer', 'quelle'].includes(m));
    const score = r => motsCles.filter(m => r.debloque?.some(u => contient(norm(u.en), m) || contient(norm(u.fr), m))).length;
    const meilleurs = JEU.rebirths.filter(r => score(r) > 0).sort((a, b) => score(b) - score(a) || a.niveau - b.niveau);
    if (meilleurs.length) {
      const s = score(meilleurs[0]);
      return fin({ texte: meilleurs.filter(r => score(r) === s).slice(0, 12).map(r => `• **Rebirth ${r.niveau}** (${formater(r.prix)})${c.d} ${r.debloque.map(u => u[c.langue] || u.en).join(', ')}`).join('\n'), liens: [L.wiki(c, 'rebirth')] });
    }
    const total = JEU.rebirths.reduce((s, v) => s + v.prix, 0), der = JEU.rebirths[JEU.rebirths.length - 1];
    const pasArgent = JEU.rebirths[1].argent - JEU.rebirths[0].argent, pasVitesse = Math.round((JEU.rebirths[1].incubation - JEU.rebirths[0].incubation) * 100);
    return fin({ texte: [c.t(`♻️ There are **${JEU.rebirths.length} rebirths**.`, `♻️ Il y a **${JEU.rebirths.length} rebirths**.`),
      c.t(`Each one: money **+${pasArgent}**, hatch speed **+${pasVitesse}%**, and you must hatch a specific pet.`, `Chaque rebirth : argent **+${pasArgent}**, vitesse d'éclosion **+${pasVitesse} %**, et il faut faire éclore un pet précis.`),
      c.t(`Last one (rebirth ${der.niveau}): ${formater(der.prix)}, money ${x(der.argent)}.`, `La dernière (rebirth ${der.niveau}) : ${formater(der.prix)}, argent ${x(der.argent)}.`),
      c.t(`All rebirths together: **${formater(total)}**.`, `Toutes les rebirths : **${formater(total)}**.`),
      c.t('Ask "rebirth 12" for the details of one.', 'Demande « rebirth 12 » pour le détail.')].join('\n'), liens: [L.wiki(c, 'rebirth')] });
  }

  // 8) Labos
  const lab = de('lab')[0];
  if (lab) return fin(ficheLab(JEU.labs.find(l => l.nom === lab.nom), c));
  if (unDe(q, ['lab', 'labo', 'laboratoire', 'floor', 'etage', 'recipe', 'recette', 'recettes']) || (unDe(q, ['christmas', 'noel', 'xmas']) && !de('trait').length))
    return fin(ficheLab(unDe(q, ['mr', 'egg']) && !unDe(q, ['christmas', 'noel', 'xmas']) ? JEU.labs[1] : JEU.labs[0], c));

  // 9) Météo, trait, mutation, rareté
  const meteo = de('meteo')[0];
  if (meteo && !unDe(q, ['traits'])) return fin(ficheMeteo(JEU.meteos.find(m => m.nom === meteo.nom), c));
  const traits = de('trait');
  if (traits.length === 1 && !unDe(q, ['traits'])) return fin(ficheTrait(traitDe(traits[0].nom), c));
  if (unDe(q, ['traits', 'trait']) || traits.length > 1) {
    const l = [...JEU.traits].sort((a, b) => b.multiplicateur - a.multiplicateur).map(t => `• ${t.emoji || ''} **${t.nom}** ${x(t.multiplicateur)}${t.source ? ` (${t.source})` : t.evenement ? ` (${c.fr ? t.evenementFr || t.evenement : t.evenement})` : ''}`);
    return fin({ texte: `${c.t('All traits (they **stack**: add them up):', 'Tous les traits (ils **se cumulent** : on les additionne) :')}\n${l.join('\n')}\n${c.t(`Weather and Admin→Extinct pets: max ${R.traitsMaxLimites} + ${R.traitBonus}. Halloween pets: no Mr Egg or Santa.`, `Pets météo et Admin→Extinct : max ${R.traitsMaxLimites} + ${R.traitBonus}. Pets d'Halloween : ni Mr Egg ni Santa.`)}`, liens: [L.wiki(c, 'traits')] });
  }
  const muts = de('mutation');
  if (muts.length === 1 && !unDe(q, ['mutations'])) return fin(ficheMutation(mutDe(muts[0].nom), c));
  if (unDe(q, ['mutation', 'mutations', 'mutate', 'muter']) || muts.length > 1)
    return fin({ texte: `${c.t('Mutations (they **multiply** the income, traits included):', 'Mutations (elles **multiplient** le revenu, traits compris) :')}\n${JEU.mutations.map(m => `• **${m.nom}** ${x(m.multiplicateur)}`).join('\n')}\n${c.t('Formula: base × mutation × (sum of traits).', 'Formule : base × mutation × (somme des traits).')}`, liens: [L.calc(c)] });
  const rarete = de('rarete')[0];
  if (rarete && !parleAA && !unDe(q, ['scanner', 'scanners', 'disguise', 'deguise', 'deguisement', 'deguiser', 'admin egg'])) return fin(ficheRarete(rarete.nom, c));

  // 10) Sujets généraux
  if (unDe(q, ['serial', 'serials', 'serie', 'numero', 'number']))
    return fin({ texte: [c.t(`🔢 **Serial numbers**: only **${R.serie.rarete}** pets have one. A low number adds a bonus to the trade value (not to the income):`, `🔢 **Numéros de série** : seuls les pets **${R.serie.rarete}** en ont un. Un petit numéro ajoute un bonus à la valeur d'échange (pas au revenu) :`),
      ...R.serie.paliers.map(p => `• #${p.de}–#${p.a}${c.d} +${formater(p.min)} → +${formater(p.max)}`),
      c.t(`The bonus is multiplied by the mutation: ${JEU.mutations.filter(m => m.bonusSerie > 1).map(m => `${m.nom} ${x(m.bonusSerie)}`).join(', ')}.`, `Le bonus est multiplié selon la mutation : ${JEU.mutations.filter(m => m.bonusSerie > 1).map(m => `${m.nom} ${x(m.bonusSerie)}`).join(', ')}.`),
      c.t('Try "Titan Scorpion #1".', 'Essaie « Titan Scorpion #1 ».')].join('\n'), liens: [L.calc(c)] });
  if (unDe(q, ['scanner', 'scanners'])) {
    const l = JEU.rebirths.flatMap(r => (r.debloque || []).filter(u => /scanner/i.test(u.en)).map(u => `• **${u[c.langue] || u.en}**${c.d} rebirth ${r.niveau}`));
    return fin({ texte: `${c.t('🔍 Scanners spot players disguised as eggs. They unlock with rebirths:', '🔍 Les scanners repèrent les joueurs déguisés en œuf. Ils se débloquent avec les rebirths :')}\n${l.join('\n')}`, liens: [L.wiki(c, 'rebirth')] });
  }
  if (unDe(q, ['disguise', 'deguise', 'deguisement', 'deguiser', 'transform', 'transformation', 'hide', 'cacher'])) {
    const d = rarete && JEU.transformationOeuf.find(v => v.rarete === rarete.nom);
    if (d) return fin({ texte: c.t(`🥚 Disguise as a **${d.rarete}** egg: ${d.rebirth != null ? `from **rebirth ${d.rebirth}**` : `**${d.robux} Robux**`}.`, `🥚 Se déguiser en œuf **${d.rarete}** : ${d.rebirth != null ? `à partir de la **rebirth ${d.rebirth}**` : `**${d.robux} Robux**`}.`), liens: [L.wiki(c, 'rebirth')] });
    return fin({ texte: `${c.t("🥚 **Egg disguise**: you (the player) disguise as an egg so others can't find you. Each rarity unlocks at a rebirth:", "🥚 **Déguisement en œuf** : toi (le joueur) tu te déguises en œuf pour qu'on ne te trouve pas. Chaque rareté se débloque à une rebirth :")}\n${JEU.transformationOeuf.map(v => `• **${v.rarete}**${c.d} ${v.rebirth != null ? `rebirth ${v.rebirth}` : `${v.robux} Robux`}`).join('\n')}\n${c.t('Scanners can spot disguised players.', 'Les scanners repèrent les joueurs déguisés.')}`, liens: [L.wiki(c, 'rebirth')] });
  }
  if (unDe(q, ['boost', 'boosts', 'food', 'nourriture', 'gamepass', 'friend', 'friends', 'ami', 'amis', 'multiplier', 'multiplicateur', 'multiplicateurs']) || (parleAA && montants.length)) {
    const b = JEU.boosts, bs = lireBoosts(q), rythme = montants[0]?.n;
    const l = [c.t('🚀 **Boosts** (they multiply each other):', '🚀 **Boosts** (ils se multiplient entre eux) :'), `• ${c.t('Food', 'Nourriture')} **${x(b.nourriture)}**`, `• Gamepass **${x(b.gamepass)}**`, `• Admin Abuse **${x(b.adminAbuse)}** (${c.t('Sundays 15:00', 'dimanche 15h')})`, `• ${c.t('Friends', 'Amis')} **+${Math.round(b.amiBonus * 100)} %** ${c.t('each', 'chacun')} (max ${b.amisMax} → ${x(1 + b.amiBonus * b.amisMax)})`, `• Rebirths${c.d} ${c.t('money', 'argent')} ${x(JEU.rebirths[0].argent)} → ${x(JEU.rebirths[JEU.rebirths.length - 1].argent)}`];
    l.push(c.t(`Everything (without rebirth): **${x(b.nourriture * b.gamepass * b.adminAbuse * (1 + b.amiBonus * b.amisMax))}**`, `Tout (sans rebirth) : **${x(b.nourriture * b.gamepass * b.adminAbuse * (1 + b.amiBonus * b.amisMax))}**`));
    if (rythme && bs.length) l.push(`🧮 ${formater(rythme)}/s ${c.t('with', 'avec')} ${texteBoosts(bs, c)} = **${formater(rythme * multBoosts(bs))}/s**`);
    return fin({ texte: l.join('\n'), liens: [L.base(c)] });
  }
  if (unDe(q, ['scam', 'scammer', 'scammers', 'scammed', 'arnaque', 'arnaqueur', 'arnaqueurs', 'arnaquer', 'voleur', 'vole', 'stole']))
    return fin({ texte: c.t('🚫 Check the **Scammer List** before any trade. Got scammed? Open a ticket on the Discord with proof (screenshots) so the staff can add them.', "🚫 Regarde la **Scammer List** avant chaque échange. Arnaqué ? Ouvre un ticket sur le Discord avec des preuves (captures) pour que le staff l'ajoute."), liens: [L.scam(c)] });
  if (unDe(q, ['trade', 'trades', 'trading', 'plaza', 'echange', 'echanges', 'echanger', 'calculator', 'calculateur', 'value', 'valeur', 'values', 'valeurs', 'worth']))
    return fin({ texte: [c.t('🔁 **Trading**', '🔁 **Échanges**'),
      c.t('• Ask me "Gold Moose for Puffin" and I\'ll tell you if it\'s a win, fair or a loss.', '• Demande-moi « Moose Gold contre Puffin » et je te dis si c\'est gagnant, équitable ou perdant.'),
      c.t('• **Trade calculator**: up to 4 pets per side, mutations, traits and serials.', "• **Calculateur de trade** : jusqu'à 4 pets par côté, mutations, traits et numéros de série."),
      c.t('• **Trading Plaza**: post or accept trades (max 5 open, you must be on the Discord server). A private ticket opens with the buttons Trade done / Call staff / Cancel.', "• **Trading Plaza** : poste ou accepte des trades (5 ouverts max, il faut être sur le serveur Discord). Un ticket privé s'ouvre avec les boutons Trade fait / Appeler le staff / Annuler."),
      c.t('• Always check the **Scammer List**.', '• Vérifie toujours la **Scammer List**.')].join('\n'), liens: [L.calc(c), L.plaza(c), L.scam(c)] });
  if (unDe(q, ['leaderboard', 'classement', 'lb', 'ranking']))
    return fin({ texte: c.t('🏆 The **Leaderboard** is updated every **Monday at 00:00** (Paris time). Only 16 pets fit in your base, so your income per pet matters most.', "🏆 Le **Leaderboard** est mis à jour chaque **lundi à 00h00**. Seulement 16 pets dans ta base : c'est le revenu par pet qui compte."), liens: [L.lb(c)] });
  const motsStock = ['stock', 'shop', 'shops', 'boutique', 'admin egg', 'now', 'maintenant', 'live', 'current', 'actuelle', 'actuel', 'en ce moment', 'right now'];
  if (unDe(q, motsStock))
    return fin({ texte: c.t('📡 Live weather, admin egg counter and both shops are on the **Stock & Weather** page (updated by the staff). On Discord: /stock and /meteo.', "📡 La météo en direct, le compteur d'admin egg et les deux shops sont sur la page **Stock & météo** (mise à jour par le staff). Sur Discord : /stock et /meteo."), liens: [L.stock(c)] });
  if (unDe(q, ['weather', 'weathers', 'meteo', 'meteos']))
    return fin({ texte: `${c.t('🌦️ **Weathers** (each gives its trait to eggs):', '🌦️ **Météos** (chacune donne son trait aux œufs) :')}\n${JEU.meteos.map(m => `• ${m.emoji || ''} **${c.fr ? m.nomFr : m.nom}**${m.trait ? ` → ${m.trait} ${x(m.multiplicateur)}` : ''}${m.adminAbuse ? ' (Admin Abuse)' : ''}`).join('\n')}`, liens: [L.wiki(c, 'weather'), L.stock(c)] });
  if (unDe(q, ['base', 'income', 'revenu', 'revenus', 'pen', 'enclos', 'earn', 'gagner']))
    return fin({ texte: c.t('💰 Calculate your base income with the **Base calculator**: up to 16 pets, rebirth, food, gamepass, Admin Abuse and friends. You can also ask me "Gold Moose with food and gamepass".', "💰 Calcule le revenu de ta base avec le **Calculateur de base** : jusqu'à 16 pets, rebirth, nourriture, gamepass, Admin Abuse et amis. Tu peux aussi me demander « Moose Gold avec nourriture et gamepass »."), liens: [L.base(c)] });
  if (unDe(q, ['halloween']))
    return fin({ texte: [c.t(`🎃 **${JEU.halloween.pets.length} Halloween pets**. They can have mutations and every trait except Mr Egg and Santa.`, `🎃 **${JEU.halloween.pets.length} pets d'Halloween**. Ils peuvent avoir des mutations et tous les traits sauf Mr Egg et Santa.`),
      c.t('The best ones:', 'Les meilleurs :'), ...[...JEU.halloween.pets].sort((a, b) => b.valeur - a.valeur).slice(0, 5).map(p => `• **${p.nom}** (${p.rarete}) ${formater(p.valeur)}/s`)].join('\n'), liens: [L.wiki(c, 'halloween')] });
  if (unDe(q, ['bat', 'bats', 'batte', 'battes']))
    return fin({ texte: `${c.t('🏏 Complete a category (hatch all its pets) to unlock its bat:', '🏏 Complète une catégorie (fais éclore tous ses pets) pour débloquer sa batte :')}\n${JEU.categories.filter(v => v.bat).map(v => `• ${v.rarete} → **${v.bat}**`).join('\n')}`, liens: [L.wiki(c, 'bats')] });
  if (unDe(q, ['game', 'jeu', 'roblox', 'studio', 'developer', 'dev', 'release', 'sortie', 'play', 'jouer', 'fake an egg']))
    return fin({ texte: c.t(`🥚 **${JEU.jeu.nom}** is a Roblox game by **${JEU.jeu.studio}**, released on ${JEU.jeu.sortie}. Hatch eggs, collect pets, earn money, rebirth… and disguise as an egg!`, `🥚 **${JEU.jeu.nom}** est un jeu Roblox de **${JEU.jeu.studio}**, sorti le ${JEU.jeu.sortie}. Fais éclore des œufs, collectionne des pets, gagne de l'argent, fais des rebirths… et déguise-toi en œuf !`), liens: [L.roblox(c), L.wiki(c)] });
  if (unDe(q, ['how many', 'combien de', 'number of', 'nombre de', 'count']) && unDe(q, ['pet', 'pets'])) {
    const par = t => PETS.filter(p => p.type === t).length;
    return fin({ texte: c.t(`📚 **${PETS.length} pets** in the wiki: ${par('categorie')} from eggs, ${par('meteo')} weather pets, ${par('halloween')} Halloween pets and ${par('lab')} lab pets.`, `📚 **${PETS.length} pets** dans le wiki : ${par('categorie')} des œufs, ${par('meteo')} de météo, ${par('halloween')} d'Halloween et ${par('lab')} de labo.`), liens: [L.wiki(c, 'pets')] });
  }
  if (unDe(q, ['egg', 'eggs', 'oeuf', 'oeufs', 'hatch', 'eclore', 'eclosion', 'timer']))
    return fin({ texte: c.t('🥚 Each pet has its own egg (price and hatch time). Ask me a rarity ("Legendary") or a pet ("Moose") for prices. Rebirths make eggs hatch faster.', "🥚 Chaque pet a son œuf (prix et temps d'éclosion). Demande-moi une rareté (« Legendary ») ou un pet (« Moose ») pour les prix. Les rebirths font éclore plus vite."), liens: [L.wiki(c, 'pets')] });
  if (unDe(q, ['rarity', 'rarities', 'rarete', 'raretes']))
    return fin({ texte: `${c.t('Rarities, from lowest to highest:', 'Raretés, de la plus basse à la plus haute :')}\n${ORDRE_RARETES.filter(r => !JEU.labs.some(l => l.nom === r)).join(' → ')}`, liens: [L.wiki(c, 'pets')] });
  if (unDe(q, ['tip', 'tips', 'astuce', 'astuces', 'conseil', 'conseils', 'advice', 'beginner', 'debutant', 'start', 'commencer', 'rich', 'riche']))
    return fin({ texte: `💡 **${c.t('Tips', 'Astuces')}**\n${(c.fr ? JEU.astucesFr : JEU.astucesEn).map(a => `• ${a}`).join('\n')}\n• ${c.t('Stack traits: they add up, then the mutation multiplies everything.', 'Cumule les traits : ils s\'additionnent, puis la mutation multiplie le tout.')}\n• ${c.t('Play during Admin Abuse (Sunday 15:00) for x2 income.', "Joue pendant l'Admin Abuse (dimanche 15h) pour un revenu x2.")}`, liens: [L.wiki(c)] });
  if (unDe(q, ['site', 'wiki', 'website', 'who made', 'qui a fait', 'createur', 'creator', 'owner', 'discord', 'serveur', 'server']))
    return fin({ texte: c.t('🌐 This unofficial wiki was made by **@Hacker**: the Index (pets, traits, weathers, rebirths, labs), trade and base calculators, the Trading Plaza, the Scammer List and the leaderboard. Join the Discord from the Trading Plaza page.', "🌐 Ce wiki non officiel a été fait par **@Hacker** : l'Index (pets, traits, météos, rebirths, labos), les calculateurs de trade et de base, la Trading Plaza, la Scammer List et le leaderboard. Rejoins le Discord depuis la page Trading Plaza."), liens: [L.wiki(c), L.plaza(c)] });
  if (unDe(q, ['help', 'aide', 'commands', 'commandes', 'what can', 'que peux', 'tu sais faire', 'can you do']))
    return fin({ texte: aide(c) });
  if (unDe(q, ['hi', 'hello', 'hey', 'yo', 'salut', 'bonjour', 'coucou', 'slt', 'bjr', 'wesh', 'cc', 'bonsoir']))
    return fin({ texte: c.t("Hi! 👋 I'm the Fake an Egg wiki bot. Ask me a pet, a trade (\"Moose for Puffin\"), \"best Legendary pets\", \"rebirth 12\", \"next Admin Abuse\"… or \"help\".", "Salut ! 👋 Je suis le bot du wiki Fake an Egg. Demande-moi un pet, un trade (« Moose contre Puffin »), « meilleurs pets Legendary », « rebirth 12 », « prochain Admin Abuse »… ou « aide ».") });

  // 11) Rien compris : proposer le nom le plus proche
  let proche = null;
  for (const m of q.split(' ').filter(v => v.length >= 4 && !VIDES.has(v))) for (const e of ENTITES) {
    const d = levenshtein(m, e.cle);
    if (d <= 3 && d < m.length / 2 && (!proche || d < proche.d)) proche = { d, nom: e.nom };
  }
  return fin({ texte: c.t(`Sorry, I didn't understand 🤔.${proche ? ` Did you mean **${proche.nom}**?` : ''}\nTry: "Moose", "Gold Santa Moose", "Moose for Puffin", "best pets", "rebirth 12", "next Admin Abuse" or "help".`, `Désolé, je n'ai pas compris 🤔.${proche ? ` Tu voulais dire **${proche.nom}** ?` : ''}\nEssaie : « Moose », « Moose Gold Santa », « Moose contre Puffin », « meilleurs pets », « rebirth 12 », « prochain Admin Abuse » ou « aide ».`) });
}

function aide(c) {
  return c.t([
    "Here's what you can ask me:",
    '• **A pet**: "Moose", "Titan Scorpion #1", "Gold Eclipse Behemoth", "2x Rainbow Puffin"',
    '• **Max combo**: "max Behemoth"',
    '• **Trades**: "Gold Moose for Puffin", "Werewolf vs Lich"',
    '• **Top lists**: "best pets", "top 10 Legendary pets", "best Halloween pet", "best traits"',
    '• **Traits, weathers, mutations**: "Eclipse", "Blood Moon", "Hacked", "serial"',
    '• **Rebirths**: "rebirth 12", "which rebirth unlocks Mythic scanner"',
    '• **Time**: "how long to get 1B with 5M/s", "how long for rebirth 20 with 2M/s"',
    '• **Boosts**: "Moose with food, gamepass and 9 friends"',
    '• **Events**: "next Admin Abuse", "Christmas Lab", "Mr Egg Lab", "Halloween"',
    '• **Other**: egg disguise, scanners, bats, trading, scammers, leaderboard, tips',
    'Then ask "and Gold?" to change the last pet.',
  ].join('\n'), [
    'Voici ce que tu peux me demander :',
    '• **Un pet** : « Moose », « Titan Scorpion #1 », « Behemoth Gold Eclipse », « 2x Puffin Rainbow »',
    '• **Le combo max** : « max Behemoth »',
    '• **Des trades** : « Moose Gold contre Puffin », « Werewolf vs Lich »',
    '• **Des classements** : « meilleurs pets », « top 10 pets Legendary », « meilleur pet Halloween », « meilleurs traits »',
    '• **Traits, météos, mutations** : « Eclipse », « Blood Moon », « Hacked », « série »',
    '• **Rebirths** : « rebirth 12 », « quelle rebirth débloque le scanner Mythique »',
    '• **Le temps** : « combien de temps pour 1B avec 5M/s », « combien de temps pour la rebirth 20 avec 2M/s »',
    '• **Les boosts** : « Moose avec nourriture, gamepass et 9 amis »',
    '• **Les événements** : « prochain Admin Abuse », « Labo de Noël », « Mr Egg Lab », « Halloween »',
    '• **Le reste** : déguisement en œuf, scanners, battes, échanges, arnaqueurs, leaderboard, astuces',
    'Ensuite, demande « et en Gold ? » pour modifier le dernier pet.',
  ].join('\n'));
}

const exemples = langue => (langue === 'fr'
  ? ['Titan Scorpion #1', 'Moose Gold contre Puffin', 'meilleurs pets', 'prochain Admin Abuse', 'rebirth 10', 'max Behemoth']
  : ['Titan Scorpion #1', 'Gold Moose for Puffin', 'best pets', 'next Admin Abuse', 'rebirth 10', 'max Behemoth']);
const accueil = langue => (langue === 'fr'
  ? 'Salut ! 👋 Je réponds avec les données du wiki : pets, valeurs, trades, classements, traits, rebirths, labos, Admin Abuse… Tape « aide » pour tout voir.'
  : 'Hi! 👋 I answer with the wiki data: pets, values, trades, top lists, traits, rebirths, labs, Admin Abuse… Type "help" to see everything.');

module.exports = { repondre, exemples, accueil, devinerLangue };
