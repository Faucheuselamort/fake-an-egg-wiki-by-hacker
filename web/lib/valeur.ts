// Calcul de la valeur d'un pet pour les trades.
// valeur = prix du pet × mutation × (somme des traits, ou 1 s'il n'y en a pas) + bonus de n° de série (Extinct, ajouté en $)
import JEU from '../../shared/jeu.json';

// lab = pet obtenu dans un labo (Christmas Lab, Mr Egg Lab) : il a toujours le trait du labo (traitImpose) et aucun autre
export type InfoPet = { nom: string; rarete: string; prix: number | null; meteo: string | null; lab?: string; traitImpose?: string; sansTraits?: boolean; halloween?: boolean };

export const PETS: InfoPet[] = [
  ...JEU.categories.flatMap(c => c.pets.map((p: { nom: string; prix?: number; valeur?: number }) => ({ nom: p.nom, rarete: c.rarete, prix: p.valeur ?? p.prix ?? null, meteo: null }))),
  ...JEU.meteos.flatMap(m => (m.pets || []).map((p: { nom: string; rarete: string; valeur?: number }) => ({ nom: p.nom, rarete: p.rarete, prix: p.valeur ?? null, meteo: m.nom }))),
  // Pets d'Halloween : rareté normale (Common, Rare…), mais ni Mr Egg ni Santa
  ...JEU.halloween.pets.map(p => ({ nom: p.nom, rarete: p.rarete, prix: p.valeur, meteo: null, halloween: true })),
  ...JEU.labs.flatMap(lab => (lab.recettes as { pet: string | null; valeur: number | null; rarete?: string | null }[]).filter((r): r is { pet: string; valeur: number | null; rarete?: string | null } => !!r.pet).map(r => ({ nom: r.pet, rarete: r.rarete || lab.nom, prix: r.valeur ?? null, meteo: null, lab: lab.nom, traitImpose: lab.trait || undefined, sansTraits: !!(lab as { sansTraits?: boolean }).sansTraits }))),
];
export const trouverPet = (nom: string) => PETS.find(p => p.nom.toLowerCase() === nom.trim().toLowerCase());

const R = JEU.regles;

// Pets météo et Admin→Extinct : traits limités (3 + Haunted)
export const traitsLimites = (p: InfoPet) => !!p.meteo || R.raretesLimitees.includes(p.rarete);
export const peutMuter = (p: InfoPet) => !(R.sansMutation as string[]).includes(p.rarete);
export const aUneSerie = (p: InfoPet) => p.rarete === R.serie.rarete;

// Traits retirés du jeu (ex. Mr Egg) : affichés dans le wiki, plus choisissables
export const traitRetire = (nom: string) => !!(JEU.traits.find(x => x.nom === nom) as { retire?: boolean } | undefined)?.retire;
export const TRAITS_ACTIFS = JEU.traits.filter(x => !(x as { retire?: boolean }).retire);

// Peut-on encore ajouter ce trait ?
export function traitAutorise(p: InfoPet, actuels: string[], trait: string) {
  if (actuels.includes(trait)) return false;
  if (p.sansTraits || traitRetire(trait)) return false; // Mr Egg Lab : aucun trait ; trait retiré du jeu
  if (p.traitImpose) return trait === p.traitImpose; // pets de labo : seulement le trait du labo
  const interdits = (R.traitsInterdits as unknown as Record<string, string[] | string>)[p.halloween ? 'Halloween' : p.rarete];
  if (Array.isArray(interdits) && interdits.includes(trait)) return false; // ex. Halloween : ni Mr Egg ni Santa
  if (!traitsLimites(p)) return true;
  if (trait === R.traitBonus) return true;
  return actuels.filter(t => t !== R.traitBonus).length < R.traitsMaxLimites;
}

// Bonus ajouté selon le n° de série d'un Extinct (par paliers, plus le numéro est petit plus c'est cher)
export function extraSerie(numero: number | null | undefined) {
  if (!numero || numero < 1) return 0;
  const paliers = R.serie.paliers;
  const dernier = paliers[paliers.length - 1];
  if (numero > dernier.a) return dernier.min;
  const p = paliers.find(x => numero >= x.de && numero <= x.a);
  if (!p) return 0;
  // Dans un palier, le bonus descend de « max » (au 1er numéro) jusqu'à juste au-dessus du palier suivant :
  // un numéro plus petit vaut donc TOUJOURS strictement plus (#9 > #10, #99 > #100…).
  const fin = p === dernier ? p.min : Math.max(p.min, paliers[paliers.indexOf(p) + 1].max * 1.05); // 5 % d'écart avec le palier suivant
  const t = (Math.log(numero) - Math.log(p.de)) / (Math.log(p.a) - Math.log(p.de) || 1);
  return p.max - (p.max - fin) * t;
}

export const multMutation = (nom: string) => { const m = JEU.mutations.find(x => x.nom === nom) as { multiplicateur: number; marche?: number } | undefined; return m?.marche ?? m?.multiplicateur ?? 1; };
export const sommeTraits = (traits: string[]) => {
  const s = traits.reduce((n, t) => n + (JEU.traits.find(x => x.nom === t)?.multiplicateur ?? 0), 0);
  return s > 0 ? s : 1;
};

export type Ligne = { id: string; pet: string; prixManuel: string; mutation: string; traits: string[]; serie: string; quantite: number };

export function valeurLigne(l: Ligne): { valeur: number | null; revenu: number | null; prix: number | null; details: string; prixLibre: boolean } {
  const p = trouverPet(l.pet);
  const prix = p?.prix ?? (l.prixManuel.trim() ? lireNombre(l.prixManuel) : null);
  if (prix == null) return { valeur: null, revenu: null, prix: null, details: '', prixLibre: false };
  const mut = p && !peutMuter(p) ? 1 : multMutation(l.mutation);
  if (p?.traitImpose) l = { ...l, traits: [p.traitImpose] }; // le trait du labo est toujours là
  if (p?.sansTraits) l = { ...l, traits: [] };
  const tr = sommeTraits(l.traits);
  const coefSerie = (JEU.mutations.find(x => x.nom === l.mutation) as { bonusSerie?: number } | undefined)?.bonusSerie ?? 1;
  const extraBase = p && aUneSerie(p) ? extraSerie(Number(l.serie) || null) : 0;
  const extra = extraBase * (p && !peutMuter(p) ? 1 : coefSerie);
  const q = Math.max(1, l.quantite || 1);
  const morceaux = [formater(prix), mut !== 1 ? `×${mut}` : '', l.traits.length ? `×${tr}` : '', extra ? `+ ${formater(extraBase)}${extra !== extraBase ? ` ×${coefSerie}` : ''} (#${l.serie})` : '', q > 1 ? `×${q}` : ''].filter(Boolean);
  // Extinct avec n° de série ET traits : le prix dépend de l'acheteur
  const prixLibre = !!(p && aUneSerie(p) && extra && l.traits.length);
  // revenu = ce que le pet rapporte vraiment en $/s (sans le bonus de série, qui est une valeur de collection)
  return { valeur: (prix * mut * tr + extra) * q, revenu: prix * mut * tr * q, prix, details: morceaux.join(' '), prixLibre };
}

// Les joueurs préfèrent 1 gros pet : plusieurs petits pets ne valent pas forcément leur total.
// Renvoie le côté dont la valeur est probablement surestimée, ou null.
export function accumulation(a: Ligne[], b: Ligne[]): 'a' | 'b' | null {
  const vals = (ls: Ligne[]) => ls.map(l => valeurLigne(l).valeur ?? 0).filter(v => v > 0);
  const va = vals(a), vb = vals(b);
  const min = R.accumulation.nbPetsMin;
  if (va.length >= min && vb.length >= 1 && vb.length < va.length && Math.max(...vb) > Math.max(...va)) return 'a';
  if (vb.length >= min && va.length >= 1 && va.length < vb.length && Math.max(...va) > Math.max(...vb)) return 'b';
  return null;
}

// "1.5M", "2,3k", "15000", "4.2t" -> nombre
const SUFFIXES: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9, t: 1e12, qa: 1e15, qi: 1e18 };
export function lireNombre(txt: string): number | null {
  const m = txt.trim().toLowerCase().replace(/[\s$]/g, '').replace(',', '.').match(/^(\d+(?:\.\d+)?)(k|m|b|t|qa|qi)?$/);
  if (!m) return null;
  return Number(m[1]) * (m[2] ? SUFFIXES[m[2]] : 1);
}
export function formater(n: number): string {
  if (!isFinite(n)) return '∞';
  const u: [number, string][] = [[1e18, 'Qi'], [1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  const propre = (x: number) => { const txt = x.toFixed(x >= 100 ? 0 : x >= 10 ? 1 : 2); return txt.includes('.') ? txt.replace(/0+$/, '').replace(/\.$/, '') : txt; };
  for (const [v, s] of u) if (Math.abs(n) >= v) return `$${propre(n / v)}${s}`;
  return `$${Math.round(n)}`;
}

// Verdict pour celui qui donne le côté A et reçoit le côté B
export function verdict(donne: number, recoit: number): 'gagne' | 'juste' | 'perd' | null {
  if (donne <= 0 && recoit <= 0) return null;
  if (donne <= 0) return 'gagne';
  const ecart = (recoit - donne) / donne;
  if (ecart > 0.1) return 'gagne';
  if (ecart < -0.1) return 'perd';
  return 'juste';
}

// Leaderboard : on ne peut équiper que 16 pets, donc ce qui compte c'est la valeur PAR pet.
// Compare la valeur moyenne par pet de chaque côté (quantité comprise).
export function parPet(ls: Ligne[]) {
  let total = 0, n = 0;
  for (const l of ls) { const v = valeurLigne(l).revenu; if (v == null) continue; total += v; n += Math.max(1, l.quantite || 1); }
  return n ? total / n : 0;
}
// 'mieux' = le trade améliore ton leaderboard, 'moins' = il le fait baisser, null = rien à signaler
export function effetLeaderboard(donne: Ligne[], recoit: Ligne[], v: 'gagne' | 'juste' | 'perd' | null): 'mieux' | 'moins' | null {
  const a = parPet(donne), b = parPet(recoit);
  if (!a || !b || !v) return null;
  if (v !== 'perd' && b < a * 0.9) return 'moins';
  if (v !== 'gagne' && b > a * 1.1) return 'mieux';
  return null;
}

// Le côté donné contient-il un n° de série très rare (#1 à #9 par défaut) ? Renvoie le plus petit.
export function serieRareDonnee(ls: Ligne[]): { pet: string; serie: number } | null {
  const seuil = (R.serie as { rare?: number }).rare ?? 9;
  let mieux: { pet: string; serie: number } | null = null;
  for (const l of ls) {
    const p = trouverPet(l.pet); const n = Number(l.serie);
    if (!p || !aUneSerie(p) || !n || n < 1 || n > seuil) continue;
    if (!mieux || n < mieux.serie) mieux = { pet: p.nom, serie: n };
  }
  return mieux;
}
