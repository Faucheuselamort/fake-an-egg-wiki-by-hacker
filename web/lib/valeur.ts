// Calcul de la valeur d'un pet pour les trades.
// valeur = prix du pet × mutation × (somme des traits, ou 1 s'il n'y en a pas) × bonus de numéro de série (Extinct)
import JEU from '../../shared/jeu.json';

export type InfoPet = { nom: string; rarete: string; prix: number | null; meteo: string | null };

export const PETS: InfoPet[] = [
  ...JEU.categories.flatMap(c => c.pets.map((p: { nom: string; prix?: number; valeur?: number }) => ({ nom: p.nom, rarete: c.rarete, prix: p.valeur ?? p.prix ?? null, meteo: null }))),
  ...JEU.meteos.flatMap(m => (m.pets || []).map((p: { nom: string; rarete: string; valeur?: number }) => ({ nom: p.nom, rarete: p.rarete, prix: p.valeur ?? null, meteo: m.nom }))),
];
export const trouverPet = (nom: string) => PETS.find(p => p.nom.toLowerCase() === nom.trim().toLowerCase());

const R = JEU.regles;

// Pets météo et Admin→Extinct : traits limités (3 + Haunted)
export const traitsLimites = (p: InfoPet) => !!p.meteo || R.raretesLimitees.includes(p.rarete);
export const peutMuter = (p: InfoPet) => !R.sansMutation.includes(p.rarete);
export const aUneSerie = (p: InfoPet) => p.rarete === R.serie.rarete;

// Peut-on encore ajouter ce trait ?
export function traitAutorise(p: InfoPet, actuels: string[], trait: string) {
  if (actuels.includes(trait)) return false;
  if (!traitsLimites(p)) return true;
  if (trait === R.traitBonus) return true;
  return actuels.filter(t => t !== R.traitBonus).length < R.traitsMaxLimites;
}

// #1 = x100, #1000 et plus = x1, exponentiel entre les deux
export function bonusSerie(numero: number | null | undefined) {
  if (!numero || numero < 1 || numero >= R.serie.seuil) return 1;
  return Math.pow(R.serie.multiplicateurMax, (R.serie.seuil - numero) / (R.serie.seuil - 1));
}

export const multMutation = (nom: string) => JEU.mutations.find(m => m.nom === nom)?.multiplicateur ?? 1;
export const sommeTraits = (traits: string[]) => {
  const s = traits.reduce((n, t) => n + (JEU.traits.find(x => x.nom === t)?.multiplicateur ?? 0), 0);
  return s > 0 ? s : 1;
};

export type Ligne = { id: string; pet: string; prixManuel: string; mutation: string; traits: string[]; serie: string; quantite: number };

export function valeurLigne(l: Ligne): { valeur: number | null; prix: number | null; details: string } {
  const p = trouverPet(l.pet);
  const prix = p?.prix ?? (l.prixManuel.trim() ? lireNombre(l.prixManuel) : null);
  if (prix == null) return { valeur: null, prix: null, details: '' };
  const mut = p && !peutMuter(p) ? 1 : multMutation(l.mutation);
  const tr = sommeTraits(l.traits);
  const se = p && aUneSerie(p) ? bonusSerie(Number(l.serie) || null) : 1;
  const q = Math.max(1, l.quantite || 1);
  const morceaux = [formater(prix), mut !== 1 ? `×${mut}` : '', l.traits.length ? `×${tr}` : '', se !== 1 ? `×${se.toFixed(1)}` : '', q > 1 ? `×${q}` : ''].filter(Boolean);
  return { valeur: prix * mut * tr * se * q, prix, details: morceaux.join(' ') };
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
  for (const [v, s] of u) if (Math.abs(n) >= v) return `$${(n / v).toFixed(n / v >= 100 ? 0 : n / v >= 10 ? 1 : 2).replace(/\.?0+$/, '')}${s}`;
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
