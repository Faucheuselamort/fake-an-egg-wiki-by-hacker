'use client';
import { useEffect, useMemo, useState } from 'react';
import { useT } from '@/lib/i18n';
import { OngletsTrade } from '@/components/Nav';
import JEU from '../../../shared/jeu.json';
import { CartePet, Editeur, nouvelleLigne } from '@/components/PetEditeur';
import { valeurLigne, formater, verdict, accumulation, effetLeaderboard, parPet, serieRareDonnee, type Ligne } from '@/lib/valeur';

// Fenêtre de trade façon jeu : 2 joueurs, des cases « + », des cartes de pets colorées par mutation.
const MAX_CASES = 4; // en jeu, 4 pets maximum par côté dans un trade
type Etat = { a: Ligne[]; b: Ligne[] };

function lireHash(): Etat | null {
  try {
    const h = window.location.hash.slice(1);
    if (!h) return null;
    const d = JSON.parse(decodeURIComponent(escape(atob(h)))) as Etat;
    const ok = (l: Ligne[]) => Array.isArray(l);
    return ok(d.a) && ok(d.b) ? { a: d.a.slice(0, MAX_CASES).map(x => ({ ...nouvelleLigne(), ...x })), b: d.b.slice(0, MAX_CASES).map(x => ({ ...nouvelleLigne(), ...x })) } : null;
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
        <OngletsTrade />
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
