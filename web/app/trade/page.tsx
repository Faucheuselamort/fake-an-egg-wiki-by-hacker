'use client';
import { useEffect, useMemo, useState } from 'react';
import { useT } from '@/lib/i18n';
import JEU from '../../../shared/jeu.json';
import { PETS, trouverPet, traitsLimites, peutMuter, aUneSerie, traitAutorise, valeurLigne, formater, verdict, bonusSerie, type Ligne } from '@/lib/valeur';

const nouvelleLigne = (): Ligne => ({ id: Math.random().toString(36).slice(2, 9), pet: '', prixManuel: '', mutation: 'Normal', traits: [], serie: '', quantite: 1 });
type Etat = { a: Ligne[]; b: Ligne[] };

const RAINBOW = 'linear-gradient(90deg,#ff4d4d,#ffb84d,#f5ff4d,#4dff88,#4dc3ff,#b84dff)';
const fondMut = (c: string) => (c === 'rainbow' ? RAINBOW : c);

// Le trade est enregistré dans l'adresse de la page : on peut partager le lien sur Discord
function lireHash(): Etat | null {
  try {
    const h = window.location.hash.slice(1);
    if (!h) return null;
    const d = JSON.parse(decodeURIComponent(escape(atob(h)))) as Etat;
    const ok = (l: Ligne[]) => Array.isArray(l) && l.length <= 20;
    return ok(d.a) && ok(d.b) ? { a: d.a.map(x => ({ ...nouvelleLigne(), ...x })), b: d.b.map(x => ({ ...nouvelleLigne(), ...x })) } : null;
  } catch { return null; }
}
const ecrireHash = (e: Etat) => btoa(unescape(encodeURIComponent(JSON.stringify({
  a: e.a.filter(l => l.pet).map(({ id, ...r }) => r), b: e.b.filter(l => l.pet).map(({ id, ...r }) => r),
}))));

export default function Trade() {
  const t = useT();
  const [etat, setEtat] = useState<Etat>({ a: [nouvelleLigne()], b: [nouvelleLigne()] });
  const [copie, setCopie] = useState(false);

  useEffect(() => { const h = lireHash(); if (h) setEtat({ a: h.a.length ? h.a : [nouvelleLigne()], b: h.b.length ? h.b : [nouvelleLigne()] }); }, []);
  useEffect(() => {
    const vide = !etat.a.some(l => l.pet) && !etat.b.some(l => l.pet);
    history.replaceState(null, '', vide ? window.location.pathname : `#${ecrireHash(etat)}`);
  }, [etat]);

  const total = (ls: Ligne[]) => ls.reduce((s, l) => { const v = valeurLigne(l).valeur; return { v: s.v + (v ?? 0), manque: s.manque + (l.pet && v == null ? 1 : 0) }; }, { v: 0, manque: 0 });
  const ta = useMemo(() => total(etat.a), [etat.a]);
  const tb = useMemo(() => total(etat.b), [etat.b]);
  const v = verdict(ta.v, tb.v);
  const ecart = ta.v > 0 ? Math.abs(tb.v - ta.v) / ta.v : 0;
  const pct = `${Math.round(ecart * 100)}%`;

  const majCote = (c: 'a' | 'b', ls: Ligne[]) => setEtat(e => ({ ...e, [c]: ls }));

  return (
    <section className="section">
      <div className="conteneur">
        <div className="etiquette">fae://trade</div>
        <h1 style={{ fontSize: '2.2rem' }}>{t('trade.title')}</h1>
        <p className="intro">{t('trade.lead')}</p>

        <datalist id="liste-pets">{PETS.map(p => <option key={p.nom} value={p.nom}>{p.rarete}</option>)}</datalist>

        <div className="grille g2 trade-cotes">
          <Cote titre={t('trade.give')} lignes={etat.a} total={ta} onChange={ls => majCote('a', ls)} />
          <Cote titre={t('trade.get')} lignes={etat.b} total={tb} onChange={ls => majCote('b', ls)} />
        </div>

        <div className={`carte verdict ${v || ''}`}>
          <div className="verdict-mot">{v === 'gagne' ? t('trade.win') : v === 'perd' ? t('trade.lose') : v === 'juste' ? t('trade.fair') : '—'}</div>
          <div>
            <div className="verdict-chiffres"><span>{formater(ta.v)}</span><span className="sous">→</span><span>{formater(tb.v)}</span></div>
            <div className="sous">{v === 'gagne' ? t('trade.winTxt', { p: ta.v > 0 ? pct : '∞' }) : v === 'perd' ? t('trade.loseTxt', { p: pct }) : v === 'juste' ? t('trade.fairTxt', { p: pct }) : ''}</div>
            {ta.manque + tb.manque > 0 && <div className="sous" style={{ color: '#ffb4b6' }}>{t('trade.missing', { n: ta.manque + tb.manque })}</div>}
          </div>
          <div className="verdict-actions">
            <button className="btn petit" onClick={async () => { try { await navigator.clipboard.writeText(window.location.href); setCopie(true); setTimeout(() => setCopie(false), 2000); } catch { } }}>{copie ? t('trade.copied') : t('trade.share')}</button>
            <button className="btn petit" onClick={() => setEtat({ a: [nouvelleLigne()], b: [nouvelleLigne()] })}>{t('trade.reset')}</button>
          </div>
        </div>

        <details className="carte" style={{ marginTop: 20 }}>
          <summary style={{ cursor: 'pointer', fontFamily: 'var(--titre)', fontWeight: 600 }}>{t('trade.formula')}</summary>
          <p style={{ marginTop: 12 }}>{t('trade.formulaTxt')}</p>
          <p className="sous"><strong>{t('trade.rulesMut')} :</strong> {JEU.mutations.map(m => `${m.nom} x${m.multiplicateur}`).join(' · ')}</p>
          <p className="sous"><strong>{t('trade.traits')} :</strong> {t('trade.rulesTraits')}</p>
          <p className="sous" style={{ margin: 0 }}><strong>{t('trade.serial')} :</strong> {t('trade.serialHelp')} (#100 ≈ x{Math.round(bonusSerie(100))}, #500 ≈ x{Math.round(bonusSerie(500))})</p>
        </details>
      </div>
    </section>
  );
}

function Cote({ titre, lignes, total, onChange }: { titre: string; lignes: Ligne[]; total: { v: number }; onChange: (l: Ligne[]) => void }) {
  const t = useT();
  return (
    <div className="carte trade-cote">
      <div className="trade-tete"><h2 style={{ fontSize: '1.2rem', margin: 0 }}>{titre}</h2><span className="stat" style={{ fontSize: '1.3rem' }}>{formater(total.v)}</span></div>
      {lignes.map(l => (
        <LigneEdit key={l.id} l={l}
          onChange={nl => onChange(lignes.map(x => (x.id === l.id ? nl : x)))}
          onRemove={() => onChange(lignes.length > 1 ? lignes.filter(x => x.id !== l.id) : [nouvelleLigne()])} />
      ))}
      {lignes.length < 20 && <button className="btn" onClick={() => onChange([...lignes, nouvelleLigne()])}>{t('trade.addPet')}</button>}
    </div>
  );
}

function LigneEdit({ l, onChange, onRemove }: { l: Ligne; onChange: (l: Ligne) => void; onRemove: () => void }) {
  const t = useT();
  const p = l.pet ? trouverPet(l.pet) : undefined;
  const res = valeurLigne(l);
  const limite = p ? traitsLimites(p) : false;
  const maj = (x: Partial<Ligne>) => onChange({ ...l, ...x });

  // Si on change de pet, on retire les traits devenus impossibles
  const choisirPet = (nom: string) => {
    const np = trouverPet(nom);
    let traits = l.traits;
    if (np && traitsLimites(np)) {
      const sans = traits.filter(x => x !== JEU.regles.traitBonus).slice(0, JEU.regles.traitsMaxLimites);
      traits = traits.includes(JEU.regles.traitBonus) ? [...sans, JEU.regles.traitBonus] : sans;
    }
    maj({ pet: nom, traits, mutation: np && !peutMuter(np) ? 'Normal' : l.mutation });
  };

  return (
    <div className="objet trade-ligne">
      <div className="trade-ligne-haut">
        <input type="text" list="liste-pets" value={l.pet} placeholder={t('trade.choosePet')} onChange={e => choisirPet(e.target.value)} aria-label={t('trade.pet')} />
        <input type="number" min={1} max={999} value={l.quantite} onChange={e => maj({ quantite: Math.max(1, Math.min(999, Number(e.target.value) || 1)) })} aria-label={t('trade.qty')} title={t('trade.qty')} className="trade-qte" />
        <button className="btn petit danger" onClick={onRemove} aria-label={t('trade.remove')}>✕</button>
      </div>
      {l.pet && !p && <span className="sous" style={{ color: '#ffb4b6' }}>{t('trade.unknownPet')}</span>}
      {p && (
        <>
          <div className="sous">{p.rarete}{p.meteo ? ` · ${p.meteo}` : ''}{p.prix != null ? ` · ${formater(p.prix)}` : ''}</div>
          {p.prix == null && (
            <input type="text" value={l.prixManuel} onChange={e => maj({ prixManuel: e.target.value })} placeholder={t('trade.priceUnknown')} aria-label={t('trade.price')} />
          )}
          <div>
            <div className="lbl-mini">{t('trade.mutation')}</div>
            {peutMuter(p) ? (
              <div className="puces-filtre">
                {JEU.mutations.map(m => (
                  <button key={m.nom} type="button" aria-pressed={l.mutation === m.nom} onClick={() => maj({ mutation: m.nom })}
                    style={l.mutation === m.nom ? { background: fondMut(m.couleur), borderColor: 'transparent', color: '#021004' } : undefined}>
                    {m.nom} x{m.multiplicateur}
                  </button>
                ))}
              </div>
            ) : <span className="sous">{t('trade.noMutation')}</span>}
          </div>
          <div>
            <div className="lbl-mini">{t('trade.traits')} <span className="sous">· {limite ? t('trade.traitsLimit') : t('trade.traitsAll')}</span></div>
            <div className="puces-filtre">
              {JEU.traits.map(tr => {
                const actif = l.traits.includes(tr.nom);
                const possible = actif || traitAutorise(p, l.traits, tr.nom);
                return (
                  <button key={tr.nom} type="button" aria-pressed={actif} disabled={!possible}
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
              <span className="sous">{t('trade.serialHelp')}{Number(l.serie) > 0 ? ` → x${bonusSerie(Number(l.serie)).toFixed(1)}` : ''}</span>
            </div>
          )}
          {res.valeur != null && <div className="trade-valeur"><span className="sous">{res.details} =</span> <strong>{formater(res.valeur)}</strong></div>}
        </>
      )}
    </div>
  );
}
