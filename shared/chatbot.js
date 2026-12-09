// Chatbot simple (sans IA) du wiki Fake an Egg : il répond à partir de shared/jeu.json.
// Utilisé par le site (bulle 💬) et par le bot Discord (/ask et mention du bot).
// repondre(question, { langue }) -> { texte, liens: [{ texte, chemin }], langue }
//   texte : markdown simple (**gras**, une info par ligne) ; chemin : page du site (ex. '/wiki/#traits').
const JEU = require('./jeu.json');

// ---------- Outils ----------
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const contient = (q, mot) => (' ' + q + ' ').includes(' ' + mot + ' ');
const unDe = (q, mots) => mots.some(m => contient(q, m));

function formater(n) {
  if (n == null || !isFinite(n)) return '?';
  const u = [[1e18, 'Qi'], [1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  const propre = x => { const t = x.toFixed(x >= 100 ? 0 : x >= 10 ? 1 : 2); return t.includes('.') ? t.replace(/0+$/, '').replace(/\.$/, '') : t; };
  for (const [v, s] of u) if (Math.abs(n) >= v) return `$${propre(n / v)}${s}`;
  return `$${Math.round(n)}`;
}
const x = n => `x${String(n).replace(/\.0+$/, '')}`;

// Mots français fréquents : sert à deviner la langue d'une question sur Discord
const MOTS_FR = ['combien', 'quel', 'quelle', 'quels', 'quelles', 'comment', 'est', 'le', 'la', 'les', 'un', 'une', 'des', 'du', 'pour', 'avec', 'ou', 'c', 'vaut', 'prix', 'salut', 'bonjour', 'je', 'tu', 'mon', 'mes', 'faut', 'aide', 'donne', 'rapporte', 'oeuf', 'echange', 'noel', 'renaissance', 'deguisement', 'deguiser', 'labo', 'arnaqueur', 'classement', 'tous', 'quoi', 'peux', 'avoir'];
const MOTS_EN = ['how', 'much', 'what', 'which', 'the', 'is', 'a', 'an', 'of', 'with', 'for', 'worth', 'price', 'hello', 'hi', 'my', 'do', 'does', 'need', 'help', 'egg', 'trade'];
function devinerLangue(question) {
  const q = norm(question).split(' ');
  const fr = q.filter(m => MOTS_FR.includes(m)).length, en = q.filter(m => MOTS_EN.includes(m)).length;
  return fr > en ? 'fr' : 'en';
}

// ---------- Tout ce que le bot connaît ----------
const traitDe = nom => JEU.traits.find(t => t.nom === nom);
const PETS = [
  ...JEU.categories.flatMap(c => c.pets.map(p => ({ nom: p.nom, rarete: c.rarete, valeur: p.valeur ?? null, oeuf: p.prix ?? null, source: { type: 'categorie', rarete: c.rarete, bat: c.bat } }))),
  ...JEU.meteos.flatMap(m => (m.pets || []).map(p => ({ nom: p.nom, rarete: p.rarete, valeur: p.valeur ?? null, source: { type: 'meteo', meteo: m } }))),
  ...JEU.halloween.pets.map(p => ({ nom: p.nom, rarete: p.rarete, valeur: p.valeur, source: { type: 'halloween', de: p.source } })),
  ...JEU.labs.flatMap(lab => lab.recettes.filter(r => r.pet).map(r => ({ nom: r.pet, rarete: r.rarete || lab.nom, valeur: r.valeur ?? null, source: { type: 'lab', lab, recette: r } }))),
];

// Index des noms (le plus long d'abord : « Zombie Dog » avant « Zombie »)
const ENTITES = [
  ...PETS.map(p => ({ type: 'pet', nom: p.nom, cles: [norm(p.nom)], data: p })),
  ...JEU.meteos.map(m => ({ type: 'meteo', nom: m.nom, cles: [norm(m.nom), norm(m.nomFr)], data: m })),
  ...JEU.traits.map(t => ({ type: 'trait', nom: t.nom, cles: [norm(t.nom)], data: t })),
  ...JEU.mutations.map(m => ({ type: 'mutation', nom: m.nom, cles: [norm(m.nom)], data: m })),
  ...JEU.labs.map(l => ({ type: 'lab', nom: l.nom, cles: [norm(l.nom), norm(l.nomFr)], data: l })),
].flatMap(e => [...new Set(e.cles)].filter(c => c.length > 1).map(c => ({ ...e, cle: c })))
  .sort((a, b) => b.cle.length - a.cle.length);

// Cherche les noms connus dans la question, sans chevauchement
function trouver(q) {
  let reste = ' ' + q + ' ';
  const vus = [];
  for (const e of ENTITES) {
    const k = ' ' + e.cle + ' ';
    if (!reste.includes(k)) continue;
    if (vus.some(v => v.type === e.type && v.nom === e.nom)) continue;
    vus.push(e);
    reste = reste.replace(k, ' # ');
  }
  return vus;
}

// ---------- Textes ----------
const T = {
  en: {
    bonjour: "Hi! 👋 I'm the Fake an Egg wiki bot. Ask me about a pet, a trait, a weather, a mutation, a rebirth or the labs.",
    aide: "Here's what you can ask me:\n• **A pet**: \"Moose\", \"how much is a Gold Santa Moose\"\n• **A trait or weather**: \"Eclipse\", \"Blood Moon\", \"all traits\"\n• **Mutations**: \"Rainbow\", \"mutations\"\n• **Rebirths**: \"rebirth 12\"\n• **Labs**: \"Christmas Lab\", \"Mr Egg Lab\"\n• **Egg disguise**, **boosts**, **trading**, **scammers**, **leaderboard**",
    inconnu: "Sorry, I didn't understand 🤔. Try a pet name (\"Moose\"), a trait (\"Eclipse\"), \"rebirth 5\" or \"help\".",
    exemples: ['Gold Santa Moose', 'rebirth 10', 'Blood Moon', 'all traits', 'mutations', 'Christmas Lab'],
    rarete: 'Rarity', revenuBase: 'Base income', oeuf: 'Egg price', parS: '/s',
    deCat: r => `From the **${r}** eggs`, deMeteo: m => `Weather pet: appears during **${m}**`, deHalloween: s => `Halloween event pet${s ? ` (from ${s})` : ''}`,
    deLab: (l, e, n) => `${l}: ${e} ${n}`, ingredients: i => `Recipe: ${i}`,
    rebirthPet: n => `Needed for **rebirth ${n}**`,
    regleHalloween: 'Can have mutations and every trait except Mr Egg and Santa.',
    regleMeteo: 'Max 3 traits (+ Haunted).',
    regleLabSanta: t => `Always has the **${t}** trait, no other trait.`,
    regleSansTrait: 'No trait possible.',
    traitImpossible: l => `Not possible on this pet: ${l}`,
    valeurAvec: (d, v) => `With ${d}: **${v}/s**`,
    inconnuValeur: 'Value not known yet.',
    traitSource: s => `Comes from the weather **${s}**`, traitEvent: e => `Event trait: **${e}**`,
    traitsCumul: 'Traits add up: Gold Moose with Santa x5 + Eclipse x7 = base × 2 × 12.',
    tousTraits: 'All traits (they add up together):',
    meteo: m => `Weather **${m}**`, meteoTrait: (t, m) => `Gives the trait **${t} ${m}** to eggs`, meteoSans: 'No trait (special weather)', meteoAdmin: 'Only during Admin Abuse.', meteoPets: 'Pets:',
    mutation: (m, v) => `Mutation **${m}** = **${v}**`, toutesMut: 'Mutations (they multiply the income):',
    rebirth: n => `Rebirth ${n}`, prix: 'Price', argent: 'Money', incubation: 'Hatch speed', robux: 'Skip with Robux', besoin: 'Pet to hatch', debloque: 'Unlocks',
    rebirths: n => `There are **${n} rebirths**. Ask me "rebirth 5" for the details of one.`,
    lab: (l, e) => `${l}`, labPasEncore: 'Not known yet.',
    deguise: 'Egg disguise: you (the player) can disguise as an egg of a rarity once you reach this rebirth:',
    deguiseRobux: r => `${r} Robux`,
    boosts: b => `Boosts (they multiply each other):\n• Food **x${b.nourriture}**\n• Gamepass **x${b.gamepass}**\n• Admin Abuse **x${b.adminAbuse}**\n• Friends **+${Math.round(b.amiBonus * 100)}%** each (max ${b.amisMax})`,
    trade: 'Trading: check a trade with the **Trade calculator**, post or accept trades on the **Trading Plaza** (you must be on the Discord server), and check the **Scammer List** before trading.',
    scam: 'Check the **Scammer List** before any trade.',
    lb: 'The **Leaderboard** is updated every Monday at 00:00.',
    base: 'Calculate your base income (up to 16 pets, food, gamepass, Admin Abuse, friends) with the **Base calculator**.',
    stock: 'Live weather, admin egg counter and shops are on the **Stock & Weather** page.',
    halloween: n => `There are **${n} Halloween pets**. They can have mutations and every trait except Mr Egg and Santa. Ask me a name, e.g. "Werewolf".`,
    bats: 'Complete a category to unlock its bat:',
    l: { wiki: 'Wiki', traits: 'Traits', weather: 'Weathers', rebirth: 'Rebirths', bats: 'Bats', halloween: 'Halloween', lab: 'Open the lab', calc: 'Trade calculator', plaza: 'Trading Plaza', scam: 'Scammer List', lb: 'Leaderboard', base: 'Base calculator', stock: 'Stock & Weather' },
  },
  fr: {
    bonjour: "Salut ! 👋 Je suis le bot du wiki Fake an Egg. Demande-moi un pet, un trait, une météo, une mutation, une renaissance (rebirth) ou les labos.",
    aide: "Voici ce que tu peux me demander :\n• **Un pet** : « Moose », « combien vaut un Moose Gold Santa »\n• **Un trait ou une météo** : « Eclipse », « Blood Moon », « tous les traits »\n• **Les mutations** : « Rainbow », « mutations »\n• **Les rebirths** : « rebirth 12 »\n• **Les labos** : « Labo de Noël », « Mr Egg Lab »\n• **Déguisement en œuf**, **boosts**, **échanges**, **arnaqueurs**, **classement**",
    inconnu: "Désolé, je n'ai pas compris 🤔. Essaie un nom de pet (« Moose »), un trait (« Eclipse »), « rebirth 5 » ou « aide ».",
    exemples: ['Moose Gold Santa', 'rebirth 10', 'Blood Moon', 'tous les traits', 'mutations', 'Labo de Noël'],
    rarete: 'Rareté', revenuBase: 'Revenu de base', oeuf: "Prix de l'œuf", parS: '/s',
    deCat: r => `Dans les œufs **${r}**`, deMeteo: m => `Pet de météo : apparaît pendant **${m}**`, deHalloween: s => `Pet de l'événement Halloween${s ? ` (vient de ${s})` : ''}`,
    deLab: (l, e, n) => `${l} : ${e} ${n}`, ingredients: i => `Recette : ${i}`,
    rebirthPet: n => `Demandé pour la **rebirth ${n}**`,
    regleHalloween: 'Peut avoir des mutations et tous les traits sauf Mr Egg et Santa.',
    regleMeteo: 'Max 3 traits (+ Haunted).',
    regleLabSanta: t => `A toujours le trait **${t}**, aucun autre trait.`,
    regleSansTrait: 'Aucun trait possible.',
    traitImpossible: l => `Impossible sur ce pet : ${l}`,
    valeurAvec: (d, v) => `Avec ${d} : **${v}/s**`,
    inconnuValeur: 'Valeur pas encore connue.',
    traitSource: s => `Vient de la météo **${s}**`, traitEvent: e => `Trait d'événement : **${e}**`,
    traitsCumul: "Les traits s'additionnent : Moose Gold avec Santa x5 + Eclipse x7 = base × 2 × 12.",
    tousTraits: "Tous les traits (ils s'additionnent) :",
    meteo: m => `Météo **${m}**`, meteoTrait: (t, m) => `Donne le trait **${t} ${m}** aux œufs`, meteoSans: 'Pas de trait (météo spéciale)', meteoAdmin: 'Seulement pendant un Admin Abuse.', meteoPets: 'Pets :',
    mutation: (m, v) => `Mutation **${m}** = **${v}**`, toutesMut: 'Mutations (elles multiplient le revenu) :',
    rebirth: n => `Rebirth ${n}`, prix: 'Prix', argent: 'Argent', incubation: "Vitesse d'éclosion", robux: 'Passer avec des Robux', besoin: 'Pet à faire éclore', debloque: 'Débloque',
    rebirths: n => `Il y a **${n} rebirths**. Demande-moi « rebirth 5 » pour le détail d'une rebirth.`,
    lab: (l, e) => `${l}`, labPasEncore: 'Pas encore connu.',
    deguise: 'Déguisement en œuf : toi (le joueur) tu peux te déguiser en œuf de cette rareté à partir de cette rebirth :',
    deguiseRobux: r => `${r} Robux`,
    boosts: b => `Boosts (ils se multiplient entre eux) :\n• Nourriture **x${b.nourriture}**\n• Gamepass **x${b.gamepass}**\n• Admin Abuse **x${b.adminAbuse}**\n• Amis **+${Math.round(b.amiBonus * 100)} %** chacun (max ${b.amisMax})`,
    trade: "Échanges : vérifie un trade avec le **Calculateur de trade**, poste ou accepte des trades sur la **Trading Plaza** (il faut être sur le serveur Discord), et regarde la **Scammer List** avant d'échanger.",
    scam: "Regarde la **Scammer List** avant chaque échange.",
    lb: 'Le **Leaderboard** est mis à jour chaque lundi à 00h00.',
    base: "Calcule le revenu de ta base (jusqu'à 16 pets, nourriture, gamepass, Admin Abuse, amis) avec le **Calculateur de base**.",
    stock: "La météo en direct, le compteur d'admin egg et les shops sont sur la page **Stock & météo**.",
    halloween: n => `Il y a **${n} pets d'Halloween**. Ils peuvent avoir des mutations et tous les traits sauf Mr Egg et Santa. Demande-moi un nom, ex. « Werewolf ».`,
    bats: 'Complète une catégorie pour débloquer sa batte :',
    l: { wiki: 'Wiki', traits: 'Traits', weather: 'Météos', rebirth: 'Rebirths', bats: 'Battes', halloween: 'Halloween', lab: 'Ouvrir le labo', calc: 'Calculateur de trade', plaza: 'Trading Plaza', scam: 'Scammer List', lb: 'Leaderboard', base: 'Calculateur de base', stock: 'Stock & météo' },
  },
};

// ---------- Réponses ----------
const lien = (t, cle, chemin) => ({ texte: t.l[cle], chemin });
const nomFr = (o, langue) => (langue === 'fr' && o.nomFr) || o.nom;
const ONGLET_LAB = l => (l.nom === 'Mr Egg Lab' ? 'mr-egg-lab' : 'christmas-lab');

function fichePet(p, mutation, traits, t, langue) {
  const lignes = [`**${p.nom}**`, `${t.rarete}${langue === 'fr' ? ' :' : ':'} ${p.rarete}`];
  const s = p.source;
  let traitImpose = null, sansTraits = false;
  if (s.type === 'lab') {
    traitImpose = s.lab.trait || null; sansTraits = !!s.lab.sansTraits;
    const n = s.recette.etape;
    lignes.push(t.deLab(nomFr(s.lab, langue), langue === 'fr' ? s.lab.etapeFr : s.lab.etape, n));
    if (s.recette.ingredients) lignes.push(t.ingredients(s.recette.ingredients.join(' + ')));
  }
  // Revenu affiché comme dans l'Index : avec le trait du labo s'il y en a un
  const multLab = traitImpose ? traitDe(traitImpose)?.multiplicateur ?? 1 : 1;
  if (p.valeur != null) lignes.push(`${t.revenuBase}${langue === 'fr' ? ' :' : ':'} **${formater(p.valeur * multLab)}${t.parS}**${traitImpose ? ` (${traitImpose} ${x(multLab)})` : ''}`);
  else lignes.push(t.inconnuValeur);
  if (s.type === 'categorie') { lignes.push(t.deCat(s.rarete)); if (p.oeuf) lignes.push(`${t.oeuf}${langue === 'fr' ? ' :' : ':'} ${formater(p.oeuf)}`); }
  if (s.type === 'meteo') { lignes.push(t.deMeteo(s.meteo.nom)); lignes.push(t.regleMeteo); }
  if (s.type === 'halloween') { lignes.push(t.deHalloween(s.de)); lignes.push(t.regleHalloween); }
  if (traitImpose) lignes.push(t.regleLabSanta(traitImpose));
  if (sansTraits) lignes.push(t.regleSansTrait);
  const rb = JEU.rebirths.find(r => r.pet === p.nom);
  if (rb) lignes.push(t.rebirthPet(rb.niveau));

  // Valeur avec mutation / traits demandés
  let tr = traits.filter(n => !(s.type === 'halloween' && ['Mr Egg', 'Santa'].includes(n)));
  if (sansTraits) tr = [];
  if (traitImpose) tr = [traitImpose];
  const refuses = traits.filter(n => !tr.includes(n));
  if (refuses.length) lignes.push(t.traitImpossible(refuses.join(', ')));
  const demandeTraits = traits.length > 0 && !sansTraits;
  if (p.valeur != null && (mutation || (demandeTraits && !traitImpose) || (traitImpose && mutation))) {
    const mm = mutation ? mutation.multiplicateur : 1;
    const somme = tr.reduce((n, k) => n + (traitDe(k)?.multiplicateur ?? 0), 0) || 1;
    const desc = [mutation && mutation.nom !== 'Normal' ? `${mutation.nom} ${x(mm)}` : null, ...tr.map(k => `${k} ${x(traitDe(k).multiplicateur)}`)].filter(Boolean).join(' + ');
    lignes.push(t.valeurAvec(desc || 'Normal', formater(p.valeur * mm * somme)));
  }
  const onglet = s.type === 'meteo' ? 'weather' : s.type === 'halloween' ? 'halloween' : s.type === 'lab' ? ONGLET_LAB(s.lab) : 'pets';
  return { texte: lignes.join('\n'), liens: [{ texte: t.l.wiki, chemin: `/wiki/#${onglet}` }, lien(t, 'calc', '/trade/')] };
}

function ficheTrait(tr, t, langue) {
  const lignes = [`${tr.emoji || '✨'} **${tr.nom}** = **${x(tr.multiplicateur)}**`];
  if (tr.source) lignes.push(t.traitSource(tr.source));
  if (tr.evenement) lignes.push(t.traitEvent(langue === 'fr' ? tr.evenementFr || tr.evenement : tr.evenement));
  lignes.push(t.traitsCumul);
  return { texte: lignes.join('\n'), liens: [lien(t, 'traits', '/wiki/#traits')] };
}

function ficheMeteo(m, t, langue) {
  const lignes = [`${m.emoji || '🌦️'} ${t.meteo(nomFr(m, langue))}`];
  lignes.push(m.trait ? t.meteoTrait(m.trait, x(m.multiplicateur)) : t.meteoSans);
  if (m.adminAbuse) lignes.push(t.meteoAdmin);
  if (m.pets?.length) lignes.push(t.meteoPets + '\n' + m.pets.map(p => `• ${p.nom} (${p.rarete}) ${formater(p.valeur)}${t.parS}`).join('\n'));
  return { texte: lignes.join('\n'), liens: [lien(t, 'weather', '/wiki/#weather'), lien(t, 'stock', '/stock/')] };
}

function ficheLab(l, t, langue) {
  const etape = langue === 'fr' ? l.etapeFr : l.etape;
  const lignes = [`${l.emoji || '🧪'} **${nomFr(l, langue)}**${l.trait ? ` (${l.trait} ${x(traitDe(l.trait)?.multiplicateur)})` : ''}`];
  for (const r of l.recettes) {
    const nom = etape.charAt(0).toUpperCase() + etape.slice(1);
    if (r.pet) {
      const v = r.valeur != null ? ` ${formater(r.valeur * (l.trait ? traitDe(l.trait)?.multiplicateur ?? 1 : 1))}${t.parS}` : '';
      lignes.push(`• ${nom} ${r.etape}${langue === 'fr' ? ' :' : ':'} ${r.ingredients ? r.ingredients.join(' + ') + ' → ' : ''}**${r.pet}** (${r.rarete})${v}`);
    } else lignes.push(`• ${nom} ${r.etape}${langue === 'fr' ? ' :' : ':'} ${r.note ? r.note[langue] : t.labPasEncore}`);
  }
  if (l.sansTraits) lignes.push(t.regleSansTrait);
  return { texte: lignes.join('\n'), liens: [{ texte: t.l.lab, chemin: `/wiki/#${ONGLET_LAB(l)}` }] };
}

function ficheRebirth(r, t, langue) {
  const d = langue === 'fr' ? ' :' : ':';
  const lignes = [
    `♻️ **${t.rebirth(r.niveau)}**`,
    `${t.prix}${d} **${formater(r.prix)}**`,
    `${t.besoin}${d} ${r.pet} (${r.rarete})`,
    `${t.argent}${d} ${x(r.argent)}`,
    `${t.incubation}${d} ${x(r.incubation)}`,
    `${t.robux}${d} ${r.robux} Robux`,
  ];
  if (r.debloque?.length) lignes.push(`${t.debloque}${d} ${r.debloque.map(u => u[langue] || u.en).join(', ')}`);
  return { texte: lignes.join('\n'), liens: [lien(t, 'rebirth', '/wiki/#rebirth')] };
}

function repondre(question, options = {}) {
  const langue = options.langue === 'fr' || options.langue === 'en' ? options.langue : devinerLangue(question);
  const t = T[langue];
  const q = norm(question);
  const fin = r => ({ liens: [], ...r, langue });
  if (!q) return fin({ texte: t.aide });

  const trouves = trouver(q);
  const de = type => trouves.filter(e => e.type === type);
  const pets = de('pet'), meteos = de('meteo'), traits = de('trait'), muts = de('mutation'), labs = de('lab');

  // Pet (avec mutation / traits éventuels)
  if (pets.length) {
    const p = pets[0].data;
    // Une météo du même nom qu'un trait (Tornado…) compte comme le trait
    const nomsTraits = [...traits.map(e => e.nom), ...meteos.map(e => e.data.trait).filter(Boolean)];
    return fin(fichePet(p, muts[0]?.data || null, [...new Set(nomsTraits)], t, langue));
  }

  // Rebirth n
  const num = q.match(/\b(\d{1,2})\b/);
  if (unDe(q, ['rebirth', 'rebirths', 'renaissance', 'renaissances', 'rb'])) {
    const r = num && JEU.rebirths.find(r => r.niveau === Number(num[1]));
    if (r) return fin(ficheRebirth(r, t, langue));
    return fin({ texte: t.rebirths(JEU.rebirths.length), liens: [lien(t, 'rebirth', '/wiki/#rebirth')] });
  }

  if (labs.length) return fin(ficheLab(labs[0].data, t, langue));
  if (unDe(q, ['lab', 'labo', 'laboratoire']) || (unDe(q, ['christmas', 'noel', 'xmas']) && !traits.length))
    return fin(ficheLab(unDe(q, ['mr', 'egg']) && !unDe(q, ['christmas', 'noel']) ? JEU.labs[1] : JEU.labs[0], t, langue));

  // Météo (prioritaire sur le trait du même nom)
  if (meteos.length) return fin(ficheMeteo(meteos[0].data, t, langue));
  if (traits.length === 1 && !unDe(q, ['traits'])) return fin(ficheTrait(traits[0].data, t, langue));
  if (unDe(q, ['traits', 'trait']) || traits.length > 1) {
    const liste = [...JEU.traits].sort((a, b) => a.multiplicateur - b.multiplicateur).map(tr => `• ${tr.emoji || ''} **${tr.nom}** ${x(tr.multiplicateur)}${tr.source ? ` (${tr.source})` : ''}`);
    return fin({ texte: `${t.tousTraits}\n${liste.join('\n')}`, liens: [lien(t, 'traits', '/wiki/#traits')] });
  }
  if (muts.length === 1 && !unDe(q, ['mutations'])) return fin({ texte: t.mutation(muts[0].nom, x(muts[0].data.multiplicateur)), liens: [lien(t, 'calc', '/trade/')] });
  if (unDe(q, ['mutation', 'mutations']) || muts.length > 1)
    return fin({ texte: `${t.toutesMut}\n${JEU.mutations.map(m => `• **${m.nom}** ${x(m.multiplicateur)}`).join('\n')}`, liens: [lien(t, 'calc', '/trade/')] });
  if (unDe(q, ['weather', 'weathers', 'meteo', 'meteos', 'temps']) && !unDe(q, ['now', 'current', 'actuelle', 'maintenant', 'live']))
    return fin({ texte: JEU.meteos.map(m => `• ${m.emoji || ''} **${nomFr(m, langue)}**${m.trait ? ` → ${m.trait} ${x(m.multiplicateur)}` : ''}${m.adminAbuse ? ' (Admin Abuse)' : ''}`).join('\n'), liens: [lien(t, 'weather', '/wiki/#weather'), lien(t, 'stock', '/stock/')] });

  // Sujets généraux
  if (unDe(q, ['disguise', 'deguise', 'deguisement', 'deguiser', 'transform', 'transformation', 'fake']))
    return fin({ texte: `${t.deguise}\n${JEU.transformationOeuf.map(d => `• **${d.rarete}**${langue === 'fr' ? ' :' : ':'} ${d.rebirth != null ? `rebirth ${d.rebirth}` : t.deguiseRobux(d.robux)}`).join('\n')}`, liens: [lien(t, 'rebirth', '/wiki/#rebirth')] });
  if (unDe(q, ['boost', 'boosts', 'food', 'nourriture', 'gamepass', 'friend', 'friends', 'ami', 'amis', 'admin abuse']))
    return fin({ texte: t.boosts(JEU.boosts), liens: [lien(t, 'base', '/base/')] });
  if (unDe(q, ['scam', 'scammer', 'scammers', 'arnaque', 'arnaqueur', 'arnaqueurs', 'voleur']))
    return fin({ texte: t.scam, liens: [lien(t, 'scam', '/scammers/')] });
  if (unDe(q, ['trade', 'trades', 'trading', 'plaza', 'echange', 'echanges', 'echanger', 'calculator', 'calculateur', 'value', 'valeur', 'worth']))
    return fin({ texte: t.trade, liens: [lien(t, 'calc', '/trade/'), lien(t, 'plaza', '/echanges/'), lien(t, 'scam', '/scammers/')] });
  if (unDe(q, ['leaderboard', 'classement', 'top', 'lb']))
    return fin({ texte: t.lb, liens: [lien(t, 'lb', '/leaderboard/')] });
  if (unDe(q, ['base', 'income', 'revenu', 'revenus', 'pen', 'enclos']))
    return fin({ texte: t.base, liens: [lien(t, 'base', '/base/')] });
  if (unDe(q, ['stock', 'shop', 'shops', 'boutique', 'admin egg', 'now', 'maintenant', 'live']))
    return fin({ texte: t.stock, liens: [lien(t, 'stock', '/stock/')] });
  if (unDe(q, ['halloween']))
    return fin({ texte: t.halloween(JEU.halloween.pets.length), liens: [lien(t, 'halloween', '/wiki/#halloween')] });
  if (unDe(q, ['bat', 'bats', 'batte', 'battes']))
    return fin({ texte: `${t.bats}\n${JEU.categories.filter(c => c.bat).map(c => `• ${c.rarete} → **${c.bat}**`).join('\n')}`, liens: [lien(t, 'bats', '/wiki/#bats')] });
  if (unDe(q, ['help', 'aide', 'commands', 'commandes', 'quoi', 'what can']))
    return fin({ texte: t.aide });
  if (unDe(q, ['hi', 'hello', 'hey', 'yo', 'salut', 'bonjour', 'coucou', 'slt', 'bjr', 'wesh']))
    return fin({ texte: t.bonjour });

  return fin({ texte: t.inconnu });
}

const exemples = langue => T[langue === 'fr' ? 'fr' : 'en'].exemples;
const accueil = langue => T[langue === 'fr' ? 'fr' : 'en'].bonjour;

module.exports = { repondre, exemples, accueil, devinerLangue };
