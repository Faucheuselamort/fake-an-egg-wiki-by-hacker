'use client';
// Carte de pet et fenêtre de choix (pet, mutation, traits, n° de série) : partagées par le Trade et la calculatrice de base.
import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n';
import JEU from '../../shared/jeu.json';
import { PETS, trouverPet, traitsLimites, peutMuter, aUneSerie, traitAutorise, TRAITS_ACTIFS, valeurLigne, formater, extraSerie, type Ligne, type InfoPet } from '@/lib/valeur';

export const nouvelleLigne = (pet = ''): Ligne => ({ id: Math.random().toString(36).slice(2, 9), pet, prixManuel: '', mutation: 'Normal', traits: [], serie: '', quantite: 1 });

export const RAINBOW = 'linear-gradient(135deg,#ff4d4d,#ffb84d,#f5ff4d,#4dff88,#4dc3ff,#b84dff)';
const couleurRarete = (r: string) => JEU.raretes.find(x => x.nom === r)?.couleur || '#2a3d2c';
// Fond de la carte : la mutation d'abord (comme en jeu), sinon la rareté
export function fondCarte(p: InfoPet | undefined, mutation: string): string {
  const m = JEU.mutations.find(x => x.nom === mutation);
  if (m && m.nom !== 'Normal') return m.couleur === 'rainbow' ? RAINBOW : m.nom === 'Hacked'
    ? 'repeating-linear-gradient(0deg, rgba(0,0,0,.18) 0 2px, transparent 2px 6px), linear-gradient(135deg,#1aff5a,#0a8f2e)'
    : `linear-gradient(135deg, ${m.couleur}, color-mix(in srgb, ${m.couleur} 55%, #000))`;
  const c = p ? couleurRarete(p.rarete) : '#2a3d2c';
  return c === 'rainbow' ? RAINBOW : `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 45%, #000))`;
}
const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const imagePet = (n: string) => `${BASE}/pets/${slug(n)}.webp?v=${process.env.NEXT_PUBLIC_VERSION || ''}`;
const MUT_CLASSE: Record<string, string> = { Gold: 'mut-gold', Diamond: 'mut-diamond', Rainbow: 'mut-rainbow', Inverted: 'mut-inverted', Hacked: 'mut-hacked' };
const emojiTrait = (n: string) => JEU.traits.find(t => t.nom === n)?.emoji || '✨';

// revenu = true : affiche ce que le pet rapporte vraiment (sans le bonus de série)
export function CartePet({ l, onClick, revenu }: { l: Ligne; onClick?: () => void; revenu?: boolean }) {
  const t = useT();
  const p = trouverPet(l.pet);
  const v = revenu ? valeurLigne(l).revenu : valeurLigne(l).valeur;
  return (
    <button className={`carte-pet ${MUT_CLASSE[l.mutation] || ''}`} style={{ background: fondCarte(p, 'Normal') }} onClick={onClick} title={`${l.pet} · ${l.mutation}${l.traits.length ? ` · ${l.traits.join(', ')}` : ''}`}>
      {p && <img className="cp-image" src={imagePet(p.nom)} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />}
      <span className="cp-valeur">{v != null ? `${formater(v)}${t('trade.perSec')}` : '?'}</span>
      {/* le trait imposé d'un pet de labo (ex. Santa) est déjà dessiné sur son image : pas d'emoji en plus */}
      {(() => { const tr = l.traits.filter(n => n !== p?.traitImpose); return tr.length > 0 && <span className="cp-traits">{tr.slice(0, 3).map(n => <span key={n}>{emojiTrait(n)}</span>)}{tr.length > 3 && <span className="cp-plus">+{tr.length - 3}</span>}</span>; })()}
      {!revenu && l.serie && p && aUneSerie(p) && <span className="cp-serie">#{l.serie}{valeurLigne(l).prixLibre ? ' 💬' : ''}</span>}
      <span className="cp-nom">{l.mutation !== 'Normal' ? '✦' : ''}{l.pet}</span>
    </button>
  );
}

// sansSerie = true : pas de champ n° de série (la calculatrice de base ne le compte pas)
export function Editeur({ initiale, onFermer, onValider, onSupprimer, sansSerie }: { initiale: Ligne | null; onFermer: () => void; onValider: (l: Ligne) => void; onSupprimer?: () => void; sansSerie?: boolean }) {
  const t = useT();
  const [l, setL] = useState<Ligne | null>(initiale);
  const [q, setQ] = useState('');
  const [filtre, setFiltre] = useState('');
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onFermer(); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [onFermer]);
  // La page derrière la fenêtre ne doit pas défiler (sinon la molette la fait bouger en arrivant en bas de la liste)
  useEffect(() => {
    const html = document.documentElement, avant = html.style.overflow, gouttiere = window.innerWidth - html.clientWidth;
    html.style.overflow = 'hidden'; html.style.paddingRight = `${gouttiere}px`;
    return () => { html.style.overflow = avant; html.style.paddingRight = ''; };
  }, []);

  const liste = PETS.filter(p => (!filtre || (filtre === 'meteo' ? !!p.meteo : filtre === 'Halloween' ? !!p.halloween : p.lab ? p.lab === filtre : p.rarete === filtre && !p.meteo && !p.halloween)) && p.nom.toLowerCase().includes(q.trim().toLowerCase()));
  const p = l ? trouverPet(l.pet) : undefined;
  const maj = (x: Partial<Ligne>) => setL(o => (o ? { ...o, ...x } : o));
  const res = l ? valeurLigne(l) : null;

  return (
    <div className="modale-fond" onClick={onFermer}>
      <div className="modale fenetre-trade" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        <div className="fenetre-titre">
          <h1 style={{ fontSize: '1.3rem' }}>{l ? t('trade.editTitle') : t('trade.pickTitle')}</h1>
          <button className="fenetre-x" onClick={onFermer}>✕</button>
        </div>

        {!l || !p ? (
          <div className="modale-corps">
            <input type="text" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={t('wiki.search')} />
            <div className="puces-filtre">
              <button type="button" aria-pressed={filtre === ''} onClick={() => setFiltre('')}>{t('wiki.all')}</button>
              {JEU.categories.map(c => <button key={c.rarete} type="button" aria-pressed={filtre === c.rarete} onClick={() => setFiltre(c.rarete)}>{c.rarete}</button>)}
              <button type="button" aria-pressed={filtre === 'meteo'} onClick={() => setFiltre('meteo')}>{t('wiki.weatherPets')}</button>
              <button type="button" aria-pressed={filtre === 'Halloween'} onClick={() => setFiltre('Halloween')}>🎃 Halloween</button>
              {JEU.labs.filter(lab => lab.recettes.length).map(lab => <button key={lab.nom} type="button" aria-pressed={filtre === lab.nom} onClick={() => setFiltre(lab.nom)}>{lab.emoji} {lab.nom}</button>)}
            </div>
            <div className="choix-pets">
              {liste.map(x => (
                <button key={x.nom} className="carte-pet petite" style={{ background: fondCarte(x, 'Normal') }} onClick={() => setL({ ...(initiale || nouvelleLigne()), pet: x.nom, traits: x.traitImpose ? [x.traitImpose] : [], mutation: 'Normal', serie: '' })}>
                  <img className="cp-image" src={imagePet(x.nom)} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />
                  <span className="cp-valeur">{x.prix != null ? formater(x.prix) : ''}</span>
                  <span className="cp-nom">{x.nom}</span>
                </button>
              ))}
              {!liste.length && <p className="vide">{t('wiki.noResult')}</p>}
            </div>
          </div>
        ) : (
          <div className="modale-corps editeur-grille">
            <div className="editeur-apercu">
              <CartePet l={l} revenu={sansSerie} />
              <div className="sous" style={{ textAlign: 'center' }}>{p.rarete}{p.meteo ? ` · ${p.meteo}` : ''}{p.lab ? ` · ${p.lab}` : ''}{p.halloween ? ' · 🎃' : ''}</div>
              {res?.valeur != null && <div className="trade-valeur" style={{ textAlign: 'center' }}>{!sansSerie && <><span className="sous">{res.details} =</span><br /></>}<strong>{formater((sansSerie ? res.revenu : res.valeur) ?? 0)}{t('trade.perSec')}</strong></div>}
              {res?.prixLibre && <div className="sous" style={{ color: '#ffe14d', textAlign: 'center' }}>💬 {t('trade.prixLibre')}</div>}
              {!initiale && <button className="btn petit" onClick={() => setL(null)}>{t('trade.back')}</button>}
            </div>
            <div className="formulaire">
              {p.prix == null && (
                <div className="champ"><span className="lbl-mini">{t('trade.price')}</span>
                  <input type="text" autoFocus value={l.prixManuel} onChange={e => maj({ prixManuel: e.target.value })} placeholder={t('trade.priceUnknown')} /></div>
              )}
              <div>
                <div className="lbl-mini">{t('trade.mutation')}</div>
                {peutMuter(p) ? (
                  <div className="puces-filtre">
                    {JEU.mutations.map(m => (
                      <button key={m.nom} type="button" aria-pressed={l.mutation === m.nom} onClick={() => maj({ mutation: m.nom })}
                        style={l.mutation === m.nom ? { background: m.couleur === 'rainbow' ? RAINBOW : m.couleur, borderColor: 'transparent', color: '#021004' } : undefined}>
                        {m.nom} x{m.multiplicateur}
                      </button>
                    ))}
                  </div>
                ) : <span className="sous">{t('trade.noMutation')}</span>}
              </div>
              <div>
                <div className="lbl-mini">{t('trade.traits')} <span className="sous">· {p.sansTraits ? t('trade.traitsNone') : p.traitImpose ? t('trade.traitsLab', { t: p.traitImpose }) : traitsLimites(p) ? t('trade.traitsLimit') : t('trade.traitsAll', { n: TRAITS_ACTIFS.length })}</span></div>
                <div className="puces-filtre">
                  {TRAITS_ACTIFS.map(tr => {
                    const actif = l.traits.includes(tr.nom);
                    return (
                      <button key={tr.nom} type="button" aria-pressed={actif} disabled={actif ? tr.nom === p.traitImpose : !traitAutorise(p, l.traits, tr.nom)}
                        onClick={() => maj({ traits: actif ? l.traits.filter(x => x !== tr.nom) : [...l.traits, tr.nom] })}>
                        {tr.emoji} {tr.nom} x{tr.multiplicateur}
                      </button>
                    );
                  })}
                </div>
              </div>
              {aUneSerie(p) && !sansSerie && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span className="lbl-mini" style={{ margin: 0 }}>{t('trade.serial')}</span>
                  <input type="number" min={1} value={l.serie} onChange={e => maj({ serie: e.target.value })} placeholder="#" style={{ width: 110 }} />
                  <span className="sous">{Number(l.serie) > 0 ? <strong style={{ color: 'var(--jaune)' }}>+ {formater(extraSerie(Number(l.serie)) * ((JEU.mutations.find(x => x.nom === l.mutation) as { bonusSerie?: number } | undefined)?.bonusSerie ?? 1))}</strong> : t('trade.serialHelp')}</span>
                </div>
              )}
              <div className="modale-actions">
                {onSupprimer && <button className="btn danger" onClick={onSupprimer}>{t('trade.remove')}</button>}
                <button className="btn principal" onClick={() => onValider(l)}>{t('trade.done')}</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
