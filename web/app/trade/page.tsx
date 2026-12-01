'use client';
import { useEffect, useMemo, useState } from 'react';
import { useT } from '@/lib/i18n';
import JEU from '../../../shared/jeu.json';
import { PETS, trouverPet, traitsLimites, peutMuter, aUneSerie, traitAutorise, valeurLigne, formater, verdict, extraSerie, accumulation, effetLeaderboard, parPet, serieRareDonnee, type Ligne, type InfoPet } from '@/lib/valeur';

// Fenêtre de trade façon jeu : 2 joueurs, des cases « + », des cartes de pets colorées par mutation.
const MAX_CASES = 8;
const nouvelleLigne = (pet = ''): Ligne => ({ id: Math.random().toString(36).slice(2, 9), pet, prixManuel: '', mutation: 'Normal', traits: [], serie: '', quantite: 1 });
type Etat = { a: Ligne[]; b: Ligne[] };

const RAINBOW = 'linear-gradient(135deg,#ff4d4d,#ffb84d,#f5ff4d,#4dff88,#4dc3ff,#b84dff)';
const couleurRarete = (r: string) => JEU.raretes.find(x => x.nom === r)?.couleur || '#2a3d2c';
// Fond de la carte : la mutation d'abord (comme en jeu), sinon la rareté
function fondCarte(p: InfoPet | undefined, mutation: string): string {
  const m = JEU.mutations.find(x => x.nom === mutation);
  if (m && m.nom !== 'Normal') return m.couleur === 'rainbow' ? RAINBOW : m.nom === 'Hacked'
    ? 'repeating-linear-gradient(0deg, rgba(0,0,0,.18) 0 2px, transparent 2px 6px), linear-gradient(135deg,#1aff5a,#0a8f2e)'
    : `linear-gradient(135deg, ${m.couleur}, color-mix(in srgb, ${m.couleur} 55%, #000))`;
  const c = p ? couleurRarete(p.rarete) : '#2a3d2c';
  return c === 'rainbow' ? RAINBOW : `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 45%, #000))`;
}
const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const imagePet = (n: string) => `${BASE}/pets/${slug(n)}.webp`;
const MUT_CLASSE: Record<string, string> = { Gold: 'mut-gold', Diamond: 'mut-diamond', Rainbow: 'mut-rainbow', Inverted: 'mut-inverted', Hacked: 'mut-hacked' };
const emojiTrait = (n: string) => JEU.traits.find(t => t.nom === n)?.emoji || '✨';

function lireHash(): Etat | null {
  try {
    const h = window.location.hash.slice(1);
    if (!h) return null;
    const d = JSON.parse(decodeURIComponent(escape(atob(h)))) as Etat;
    const ok = (l: Ligne[]) => Array.isArray(l) && l.length <= MAX_CASES;
    return ok(d.a) && ok(d.b) ? { a: d.a.map(x => ({ ...nouvelleLigne(), ...x })), b: d.b.map(x => ({ ...nouvelleLigne(), ...x })) } : null;
  } catch { return null; }
}
const ecrireHash = (e: Etat) => btoa(unescape(encodeURIComponent(JSON.stringify({ a: e.a.map(({ id, ...r }) => r), b: e.b.map(({ id, ...r }) => r) }))));

export default function Trade() {
  const t = useT();
  const [etat, setEtat] = useState<Etat>({ a: [], b: [] });
  const [edition, setEdition] = useState<{ cote: 'a' | 'b'; id: string | null } | null>(null);
  const [copie, setCopie] = useState(false);

  useEffect(() => { const h = lireHash(); if (h) setEtat(h); }, []);
  useEffect(() => {
    const vide = !etat.a.length && !etat.b.length;
    history.replaceState(null, '', vide ? window.location.pathname : `#${ecrireHash(etat)}`);
  }, [etat]);

  const total = (ls: Ligne[]) => ls.reduce((s, l) => { const v = valeurLigne(l).valeur; return { v: s.v + (v ?? 0), manque: s.manque + (v == null ? 1 : 0) }; }, { v: 0, manque: 0 });
  const ta = useMemo(() => total(etat.a), [etat.a]);
  const tb = useMemo(() => total(etat.b), [etat.b]);
  const v = verdict(ta.v, tb.v);
  const pct = ta.v > 0 ? `${Math.round(Math.abs(tb.v - ta.v) / ta.v * 100)}%` : '∞';
  const lb = effetLeaderboard(etat.a, etat.b, v);
  const rare = serieRareDonnee(etat.a);
  const accu = lb ? null : accumulation(etat.a, etat.b);

  const ligneEditee = edition?.id ? etat[edition.cote].find(l => l.id === edition.id) : null;
  const enregistrer = (l: Ligne) => {
    if (!edition) return;
    setEtat(e => {
      const liste = e[edition.cote];
      return { ...e, [edition.cote]: liste.some(x => x.id === l.id) ? liste.map(x => (x.id === l.id ? l : x)) : [...liste, l] };
    });
  };
  const supprimer = (cote: 'a' | 'b', id: string) => setEtat(e => ({ ...e, [cote]: e[cote].filter(x => x.id !== id) }));

  return (
    <section className="section">
      <div className="conteneur">
        <div className="fenetre-trade">
          <div className="fenetre-titre">
            <span className="fenetre-icone">⇄</span>
            <h1>{t('trade.title')}</h1>
            {(etat.a.length > 0 || etat.b.length > 0) && <button className="fenetre-x" onClick={() => setEtat({ a: [], b: [] })} title={t('trade.reset')}>✕</button>}
          </div>

          <div className="fenetre-corps">
            <Joueur nom={t('trade.you')} total={ta.v} lignes={etat.a} vide={t('trade.noItems')} onAjouter={() => setEdition({ cote: 'a', id: null })} onOuvrir={id => setEdition({ cote: 'a', id })} />
            <div className="fleches" aria-hidden="true"><span className="f1">➜</span><span className="f2">➜</span></div>
            <Joueur nom={t('trade.them')} total={tb.v} lignes={etat.b} vide={t('trade.noItems')} onAjouter={() => setEdition({ cote: 'b', id: null })} onOuvrir={id => setEdition({ cote: 'b', id })} />
          </div>

          <div className={`fenetre-verdict ${v || ''}`}>
            <div className="gros-bouton">{v === 'gagne' ? t('trade.win') : v === 'perd' ? t('trade.lose') : v === 'juste' ? t('trade.fair') : t('trade.selecting')}{lb && <span className="sous-bouton">{t(lb === 'moins' ? 'trade.lbCourtMoins' : 'trade.lbCourtMieux')}</span>}</div>
            <div className="verdict-texte">
              {v === 'gagne' ? t('trade.winTxt', { p: pct }) : v === 'perd' ? t('trade.loseTxt', { p: pct }) : v === 'juste' ? t('trade.fairTxt', { p: pct }) : t('trade.lead')}
              {ta.manque + tb.manque > 0 && <div style={{ color: '#ffb4b6' }}>{t('trade.missing', { n: ta.manque + tb.manque })}</div>}
              {lb && <div className={`note-lb ${lb}`}>🏆 {t(lb === 'moins' ? (v === 'gagne' ? 'trade.lbMoinsGagne' : 'trade.lbMoins') : (v === 'perd' ? 'trade.lbMieuxPerd' : 'trade.lbMieux'), { a: formater(parPet(etat.a)), b: formater(parPet(etat.b)) })}</div>}
              {rare && <div className="note-lb moins">💎 {t('trade.serieRare', { pet: rare.pet, n: rare.serie })}</div>}
              {accu && <div style={{ color: '#ffe14d' }}>⚠️ {t('trade.accumulation', { cote: accu === 'a' ? `@${t('trade.you')}` : `@${t('trade.them')}` })}</div>}
            </div>
            <button className="btn petit" onClick={async () => { try { await navigator.clipboard.writeText(window.location.href); setCopie(true); setTimeout(() => setCopie(false), 2000); } catch { } }}>{copie ? t('trade.copied') : t('trade.share')}</button>
          </div>
        </div>

        <details className="carte" style={{ marginTop: 20 }}>
          <summary style={{ cursor: 'pointer', fontFamily: 'var(--titre)', fontWeight: 600 }}>{t('trade.formula')}</summary>
          <p style={{ marginTop: 12 }}>{t('trade.formulaTxt')}</p>
          <p className="sous"><strong>{t('trade.rulesMut')} :</strong> {JEU.mutations.map(m => `${m.nom} x${m.multiplicateur}`).join(' · ')}</p>
          <p className="sous"><strong>{t('trade.traits')} :</strong> {t('trade.rulesTraits')}</p>
          <p className="sous" style={{ marginBottom: 6 }}><strong>{t('trade.serialTable')} :</strong></p>
          <table className="tableau" style={{ maxWidth: 460 }}><tbody>
            {JEU.regles.serie.paliers.map((p, k, all) => (
              <tr key={p.de}><td className="numero" style={{ fontSize: '.9rem' }}>{k === all.length - 1 ? t('trade.serialFrom', { de: p.de }) : t('trade.serialRange', { de: p.de, a: p.a })}</td><td style={{ color: 'var(--jaune)', fontWeight: 700 }}>+ {formater(p.max)} → {formater(p.min)}</td></tr>
            ))}
          </tbody></table>
          <p className="sous" style={{ margin: '10px 0 0' }}>{t('trade.serialMut')} {JEU.mutations.map(m => `${m.nom} ×${(m as { bonusSerie?: number }).bonusSerie ?? 1}`).join(' · ')}</p>
          <p className="sous" style={{ margin: '6px 0 0' }}>{t('trade.prixLibre')}</p>
        </details>
      </div>

      {edition && (
        <Editeur
          initiale={ligneEditee || null}
          onFermer={() => setEdition(null)}
          onValider={l => { enregistrer(l); setEdition(null); }}
          onSupprimer={ligneEditee ? () => { supprimer(edition.cote, ligneEditee.id); setEdition(null); } : undefined}
        />
      )}
    </section>
  );
}

function Joueur({ nom, total, lignes, vide, onAjouter, onOuvrir }: { nom: string; total: number; lignes: Ligne[]; vide: string; onAjouter: () => void; onOuvrir: (id: string) => void }) {
  const t = useT();
  const nbCases = Math.min(MAX_CASES, Math.max(4, lignes.length + 1 + ((lignes.length + 1) % 2)));
  return (
    <div className="joueur">
      <div className="joueur-nom">@{nom}</div>
      <div className="joueur-valeur">{lignes.length ? `${t('trade.value')}: ${formater(total)}${t('trade.perSec')}` : vide}</div>
      <div className="cases">
        {Array.from({ length: nbCases }, (_, k) => {
          const l = lignes[k];
          if (l) return <CartePet key={l.id} l={l} onClick={() => onOuvrir(l.id)} />;
          if (k === lignes.length && lignes.length < MAX_CASES) return <button key={k} className="case-vide plus" onClick={onAjouter} aria-label={t('trade.addPet')}>+</button>;
          return <div key={k} className="case-vide" />;
        })}
      </div>
    </div>
  );
}

function CartePet({ l, onClick }: { l: Ligne; onClick?: () => void }) {
  const t = useT();
  const p = trouverPet(l.pet);
  const v = valeurLigne(l).valeur;
  return (
    <button className={`carte-pet ${MUT_CLASSE[l.mutation] || ''}`} style={{ background: fondCarte(p, 'Normal') }} onClick={onClick} title={`${l.pet} · ${l.mutation}${l.traits.length ? ` · ${l.traits.join(', ')}` : ''}`}>
      {p && <img className="cp-image" src={imagePet(p.nom)} alt="" loading="lazy" />}
      <span className="cp-valeur">{v != null ? `${formater(v)}${t('trade.perSec')}` : '?'}</span>
      {l.traits.length > 0 && <span className="cp-traits">{l.traits.slice(0, 3).map(n => <span key={n}>{emojiTrait(n)}</span>)}{l.traits.length > 3 && <span className="cp-plus">+{l.traits.length - 3}</span>}</span>}
      {l.serie && p && aUneSerie(p) && <span className="cp-serie">#{l.serie}{valeurLigne(l).prixLibre ? ' 💬' : ''}</span>}
      <span className="cp-nom">{l.mutation !== 'Normal' ? '✦' : ''}{l.pet}</span>
    </button>
  );
}

function Editeur({ initiale, onFermer, onValider, onSupprimer }: { initiale: Ligne | null; onFermer: () => void; onValider: (l: Ligne) => void; onSupprimer?: () => void }) {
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

  const liste = PETS.filter(p => (!filtre || (filtre === 'meteo' ? !!p.meteo : p.rarete === filtre && !p.meteo)) && p.nom.toLowerCase().includes(q.trim().toLowerCase()));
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
            </div>
            <div className="choix-pets">
              {liste.map(x => (
                <button key={x.nom} className="carte-pet petite" style={{ background: fondCarte(x, 'Normal') }} onClick={() => setL({ ...(initiale || nouvelleLigne()), pet: x.nom, traits: [], mutation: 'Normal', serie: '' })}>
                  <img className="cp-image" src={imagePet(x.nom)} alt="" loading="lazy" />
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
              <CartePet l={l} />
              <div className="sous" style={{ textAlign: 'center' }}>{p.rarete}{p.meteo ? ` · ${p.meteo}` : ''}</div>
              {res?.valeur != null && <div className="trade-valeur" style={{ textAlign: 'center' }}><span className="sous">{res.details} =</span><br /><strong>{formater(res.valeur)}{t('trade.perSec')}</strong></div>}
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
                <div className="lbl-mini">{t('trade.traits')} <span className="sous">· {traitsLimites(p) ? t('trade.traitsLimit') : t('trade.traitsAll')}</span></div>
                <div className="puces-filtre">
                  {JEU.traits.map(tr => {
                    const actif = l.traits.includes(tr.nom);
                    return (
                      <button key={tr.nom} type="button" aria-pressed={actif} disabled={!actif && !traitAutorise(p, l.traits, tr.nom)}
                        onClick={() => maj({ traits: actif ? l.traits.filter(x => x !== tr.nom) : [...l.traits, tr.nom] })}>
                        {tr.emoji} {tr.nom} x{tr.multiplicateur}
                      </button>
                    );
                  })}
                </div>
              </div>
              {aUneSerie(p) && (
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
