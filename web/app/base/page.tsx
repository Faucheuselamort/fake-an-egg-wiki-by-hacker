'use client';
import { useEffect, useMemo, useState } from 'react';
import { useT, useLangue } from '@/lib/i18n';
import JEU from '../../../shared/jeu.json';
import { CartePet, Editeur } from '@/components/PetEditeur';
import { valeurLigne, formater, type Ligne } from '@/lib/valeur';

// Calculatrice de base : ce que rapportent vraiment tes 16 pets équipés, avec la renaissance et tous les boosts.
// argent/s = somme des pets (sans bonus de série) × renaissance × nourriture × gamepass × Admin Abuse × (1 + 10 % par ami)
const MAX_PETS = 16;
const B = JEU.boosts;
const CLE = 'fae-base';
type Etat = { pets: Ligne[]; rebirth: number; nourriture: boolean; gamepass: boolean; adminAbuse: boolean; amis: number };
const DEPART: Etat = { pets: [], rebirth: 0, nourriture: false, gamepass: false, adminAbuse: false, amis: 0 };

const multRebirth = (n: number) => (n <= 0 ? 1 : JEU.rebirths.find(r => r.niveau === n)?.argent ?? 1);

export default function Base() {
  const t = useT();
  const { langue } = useLangue();
  const [etat, setEtat] = useState<Etat>(DEPART);
  const [pret, setPret] = useState(false);
  const [edition, setEdition] = useState<string | 'nouveau' | null>(null);

  // On garde ta base dans le navigateur pour la retrouver la prochaine fois
  useEffect(() => {
    try { const s = localStorage.getItem(CLE); if (s) setEtat({ ...DEPART, ...JSON.parse(s) }); } catch { }
    setPret(true);
  }, []);
  useEffect(() => { if (pret) try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch { } }, [etat, pret]);

  const maj = (x: Partial<Etat>) => setEtat(e => ({ ...e, ...x }));
  const base = useMemo(() => etat.pets.reduce((s, l) => s + (valeurLigne(l).revenu ?? 0), 0), [etat.pets]);
  const boosts = [
    { cle: 'rebirth', nom: t('base.rebirth'), x: multRebirth(etat.rebirth), actif: etat.rebirth > 0 },
    { cle: 'nourriture', nom: t('base.food'), x: B.nourriture, actif: etat.nourriture },
    { cle: 'gamepass', nom: t('base.gamepass'), x: B.gamepass, actif: etat.gamepass },
    { cle: 'adminAbuse', nom: t('base.adminAbuse'), x: B.adminAbuse, actif: etat.adminAbuse },
    { cle: 'amis', nom: t('base.friends'), x: 1 + B.amiBonus * etat.amis, actif: etat.amis > 0 },
  ];
  const mult = boosts.reduce((m, b) => m * (b.actif ? b.x : 1), 1);
  const parSec = base * mult;
  const suivant = JEU.rebirths.find(r => r.niveau === etat.rebirth + 1);

  const ligneEditee = edition && edition !== 'nouveau' ? etat.pets.find(l => l.id === edition) || null : null;
  const enregistrer = (l: Ligne) => setEtat(e => ({ ...e, pets: e.pets.some(x => x.id === l.id) ? e.pets.map(x => (x.id === l.id ? l : x)) : [...e.pets, l] }));

  const duree = (s: number) => {
    if (!isFinite(s)) return '∞';
    if (s < 60) return `${Math.ceil(s)} s`;
    if (s < 3600) return `${Math.ceil(s / 60)} min`;
    if (s < 86400) return `${(s / 3600).toFixed(1)} h`;
    return `${(s / 86400).toFixed(1)} ${langue === 'fr' ? 'j' : 'd'}`;
  };
  const xTxt = (x: number) => `x${Number(x.toFixed(2))}`;

  return (
    <section className="section">
      <div className="conteneur">
        <div className="fenetre-trade">
          <div className="fenetre-titre">
            <span className="fenetre-icone">$</span>
            <h1>{t('base.title')}</h1>
            {etat.pets.length > 0 && <button className="fenetre-x" onClick={() => maj({ pets: [] })} title={t('base.clear')}>✕</button>}
          </div>

          <div className="base-corps">
            <div>
              <div className="joueur-valeur" style={{ textAlign: 'left' }}>{t('base.equipped', { n: etat.pets.length, max: MAX_PETS })} · {t('base.raw')}: {formater(base)}{t('trade.perSec')}</div>
              <div className="cases base-cases">
                {Array.from({ length: MAX_PETS }, (_, k) => {
                  const l = etat.pets[k];
                  if (l) return <CartePet key={l.id} l={l} revenu onClick={() => setEdition(l.id)} />;
                  if (k === etat.pets.length) return <button key={k} className="case-vide plus" onClick={() => setEdition('nouveau')} aria-label={t('trade.addPet')}>+</button>;
                  return <div key={k} className="case-vide" />;
                })}
              </div>
            </div>

            <div className="base-reglages">
              <label className="champ">
                <span className="lbl-mini">♻️ {t('base.rebirth')}</span>
                <select value={etat.rebirth} onChange={e => maj({ rebirth: Number(e.target.value) })}>
                  <option value={0}>0 (x1)</option>
                  {JEU.rebirths.map(r => <option key={r.niveau} value={r.niveau}>{r.niveau} (x{r.argent})</option>)}
                </select>
              </label>
              <div className="base-boosts">
                <Bascule actif={etat.nourriture} onClick={() => maj({ nourriture: !etat.nourriture })} txt={`🍖 ${t('base.food')} x${B.nourriture}`} />
                <Bascule actif={etat.gamepass} onClick={() => maj({ gamepass: !etat.gamepass })} txt={`💎 ${t('base.gamepass')} x${B.gamepass}`} />
                <Bascule actif={etat.adminAbuse} onClick={() => maj({ adminAbuse: !etat.adminAbuse })} txt={`👑 ${t('base.adminAbuse')} x${B.adminAbuse}`} />
              </div>
              <label className="champ">
                <span className="lbl-mini">👥 {t('base.friends')} : {etat.amis} (+{Math.round(B.amiBonus * etat.amis * 100)} %)</span>
                <input type="range" min={0} max={B.amisMax} value={etat.amis} onChange={e => maj({ amis: Number(e.target.value) })} />
              </label>
              <p className="sous" style={{ margin: 0 }}>{t('base.total')} : <strong style={{ color: 'var(--jaune)' }}>{xTxt(mult)}</strong>{' '}
                ({boosts.filter(b => b.actif).map(b => `${b.nom} ${xTxt(b.x)}`).join(' × ') || t('base.none')})</p>
            </div>
          </div>

          <div className="base-resultats">
            {[['base.perSec', 1], ['base.perMin', 60], ['base.perHour', 3600], ['base.perDay', 86400]].map(([cle, s]) => (
              <div key={cle as string} className="base-resultat"><span className="sous">{t(cle as 'base.perSec')}</span><strong>{formater(parSec * (s as number))}</strong></div>
            ))}
          </div>
          <div className="verdict-texte" style={{ padding: '0 22px 20px' }}>
            {suivant
              ? t('base.next', { n: suivant.niveau, pet: suivant.pet, prix: formater(suivant.prix), d: parSec > 0 ? duree(suivant.prix / parSec) : '∞', r: suivant.robux, x: suivant.argent })
              : t('base.maxed')}
          </div>
        </div>

        <details className="carte" style={{ marginTop: 20 }}>
          <summary style={{ cursor: 'pointer', fontFamily: 'var(--titre)', fontWeight: 600 }}>{t('trade.formula')}</summary>
          <p style={{ marginTop: 12 }}>{t('base.formulaTxt')}</p>
        </details>
      </div>

      {edition && (
        <Editeur
          sansSerie
          initiale={ligneEditee}
          onFermer={() => setEdition(null)}
          onValider={l => { enregistrer(l); setEdition(null); }}
          onSupprimer={ligneEditee ? () => { maj({ pets: etat.pets.filter(x => x.id !== ligneEditee.id) }); setEdition(null); } : undefined}
        />
      )}
    </section>
  );
}

function Bascule({ actif, onClick, txt }: { actif: boolean; onClick: () => void; txt: string }) {
  return <button type="button" className="bascule-boost" aria-pressed={actif} onClick={onClick}>{actif ? '☑' : '☐'} {txt}</button>;
}
