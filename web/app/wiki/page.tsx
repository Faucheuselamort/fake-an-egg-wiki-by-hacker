'use client';
import { useMemo, useState } from 'react';
import { useT, useLangue } from '@/lib/i18n';
import JEU from '../../../shared/jeu.json';
import { formater } from '@/lib/valeur';
import CompteARebours from '@/components/CompteARebours';

type Pet = { nom: string; prix?: number; timer?: number; valeur?: number };
const parSec = (v?: number) => (v != null ? `${formater(v)}/s` : null);
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const imagePet = (n: string) => `${BASE}/pets/${n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.webp`;
const Vignette = ({ nom }: { nom: string }) => <img className="vignette-pet" src={imagePet(nom)} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />;

// Pastille de rareté aux couleurs du jeu
const RAINBOW = 'linear-gradient(90deg,#ff4d4d,#ffb84d,#f5ff4d,#4dff88,#4dc3ff,#b84dff)';
const CLAIRS = ['Common', 'Uncommon', 'Divine', 'Hacker', 'Ancient', 'Mythic'];
function styleRarete(r: string): React.CSSProperties {
  const c = JEU.raretes.find(x => x.nom === r)?.couleur || '#2a3d2c';
  return { background: c === 'rainbow' ? RAINBOW : c, color: CLAIRS.includes(r) ? '#021004' : '#fff', border: r === 'Secret' ? '1px solid #8a8a8a' : 0 };
}
function Rarete({ r }: { r: string }) {
  return <span className="pastille" style={styleRarete(r)}>{r}</span>;
}

const TOUS_PETS = [
  ...JEU.categories.flatMap(c => c.pets.map((p: Pet) => ({ ...p, rarete: c.rarete, meteo: null as string | null }))),
  ...JEU.meteos.flatMap(m => (m.pets || []).map(p => ({ nom: p.nom, rarete: p.rarete, meteo: m.nom }))),
  ...JEU.labs.flatMap(lab => (lab.recettes as { pet: string }[]).map(r => ({ nom: r.pet, rarete: (r as { rarete?: string }).rarete || lab.nom, meteo: null as string | null }))),
];

export default function Wiki() {
  const t = useT();
  const { langue } = useLangue();
  const fr = langue === 'fr';
  const [q, setQ] = useState('');
  const [filtre, setFiltre] = useState<string>('');
  const nomMeteo = (nom: string) => { const m = JEU.meteos.find(x => x.nom === nom); return m ? (fr ? m.nomFr : m.nom) : nom; };

  const recherche = q.trim().toLowerCase();
  const resultats = useMemo(() => TOUS_PETS.filter(p => p.nom.toLowerCase().includes(recherche)), [recherche]);
  const totalPets = TOUS_PETS.length;

  return (
    <section className="section">
      <div className="conteneur">
        <div className="etiquette">fae://wiki</div>
        <h1 style={{ fontSize: '2.4rem' }}>{t('wiki.title')}</h1>
        <p className="intro">
          {t('wiki.lead', { jeu: JEU.jeu.nom, studio: JEU.jeu.studio })}{' '}
          <a href={JEU.jeu.lienRoblox} style={{ color: 'var(--jaune)' }}>{t('wiki.play')}</a>
        </p>
        <nav className="wiki-nav wiki-nav-colle">
          <a href="#pets">🐾 {t('wiki.pets')}</a>
          <a href="#weather">🌪️ {t('wiki.weather')}</a>
          <a href="#traits">✨ {t('wiki.traits')}</a>
          <a href="#labs">🧪 {t('wiki.labs')}</a>
          <a href="#rebirths">♻️ {t('wiki.rebirths')}</a>
          <a href="#bats">🏏 {t('wiki.bats')}</a>
          <a href="#tips">💡 {t('wiki.tips')}</a>
        </nav>

        {/* ---------- PETS ---------- */}
        <div className="ancre bloc-wiki" id="pets">
          <h2>🐾 {t('wiki.pets')}</h2>
          <p className="sous">{t('wiki.petsLead', { n: totalPets, c: JEU.categories.length })}</p>
          <div className="filtres">
            <input type="text" value={q} onChange={e => setQ(e.target.value)} placeholder={t('wiki.search')} aria-label={t('wiki.search')} />
            <div className="puces-filtre">
              <button type="button" aria-pressed={filtre === ''} onClick={() => setFiltre('')}>{t('wiki.all')}</button>
              {JEU.categories.map(c => <button key={c.rarete} type="button" aria-pressed={filtre === c.rarete} onClick={() => setFiltre(c.rarete)}>{c.rarete}</button>)}
              <button type="button" aria-pressed={filtre === 'meteo'} onClick={() => setFiltre('meteo')}>{t('wiki.weatherPets')}</button>
            </div>
          </div>

          {recherche ? (
            resultats.length ? (
              <div className="grille-pets">
                {resultats.map(p => (
                  <div key={p.nom} className="tuile-pet">
                    <Vignette nom={p.nom} />
                    <strong>{p.nom}</strong>
                    <Rarete r={p.rarete} />
                    {p.meteo ? <span className="sous">{t('wiki.from', { m: nomMeteo(p.meteo) })}</span> : null}
                  </div>
                ))}
              </div>
            ) : <p className="vide">{t('wiki.noResult')}</p>
          ) : filtre === 'meteo' ? (
            <MeteosPets fr={fr} />
          ) : (
            <div className="grille deux">
              {JEU.categories.filter(c => !filtre || c.rarete === filtre).map(c => (
                <div key={c.rarete} className="carte categorie">
                  <div className="bandeau-rarete" style={styleRarete(c.rarete)}>
                    <span>{c.rarete}</span>
                    <span className="bat-badge">{c.bat ? `🏏 ${c.bat}` : t('wiki.noBat')}</span>
                  </div>
                  <div className="grille-pets">
                    {c.pets.map((p: Pet) => (
                      <div key={p.nom} className="tuile-pet">
                        <Vignette nom={p.nom} />
                        <strong>{p.nom}</strong>
                        {p.valeur != null && <span className="valeur-pet">{parSec(p.valeur)}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ---------- MÉTÉOS ---------- */}
        <div className="ancre bloc-wiki" id="weather">
          <h2>🌪️ {t('wiki.weather')}</h2>
          <p className="sous">{t('wiki.weatherPetsLead')} {t('wiki.weatherNote')}</p>
          <MeteosPets fr={fr} />
        </div>

        {/* ---------- TRAITS ---------- */}
        <div className="ancre bloc-wiki" id="traits">
          <h2>✨ {t('wiki.traits')}</h2>
          <p className="sous">{t('wiki.traitsLead')}</p>
          <div className="carte" style={{ overflowX: 'auto' }}>
            <table className="tableau">
              <thead><tr><th>{t('th.trait')}</th><th>{t('th.multi')}</th><th>{t('wiki.howToGet')}</th></tr></thead>
              <tbody>
                {JEU.traits.map(tr => (
                  <tr key={tr.nom}>
                    <td style={{ fontWeight: 600, opacity: (tr as { retire?: boolean }).retire ? .55 : 1 }}>{tr.emoji} {tr.nom}{(tr as { retire?: boolean }).retire && <span className="sous" style={{ fontWeight: 400 }}> · {t('wiki.removed')}</span>}</td>
                    <td style={{ color: 'var(--jaune)', fontWeight: 700 }}>x{tr.multiplicateur}</td>
                    <td style={{ color: 'var(--doux)' }}>
                      {'source' in tr && tr.source ? t('wiki.duringWeather', { m: nomMeteo(tr.source) })
                        : <><span className="pastille evenement">{t('wiki.event')}</span> {fr ? (tr as { evenementFr?: string }).evenementFr : (tr as { evenement?: string }).evenement}</>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ---------- RENAISSANCES ---------- */}
        <div className="ancre bloc-wiki" id="labs">
          <h2>🧪 {t('wiki.labs')}</h2>
          <p className="sous">{t('wiki.labsLead')}</p>
          {JEU.labs.map(lab => {
            const trait = JEU.traits.find(x => x.nom === lab.trait);
            return (
              <div key={lab.nom} className="carte" style={{ marginBottom: 16, overflowX: 'auto' }}>
                <h3 style={{ marginTop: 0 }}>{lab.emoji} {fr ? lab.nomFr : lab.nom}
                  {lab.total && <span className="sous" style={{ fontWeight: 400 }}> · {t('wiki.labCount', { n: lab.total, e: fr ? lab.etapeFr : lab.etape })}</span>}
                  {trait ? <span className="pastille" style={{ marginLeft: 10 }}>{trait.emoji} {trait.nom} x{trait.multiplicateur}</span> : <span className="sous" style={{ marginLeft: 10, fontWeight: 400, fontSize: '.85rem' }}>{t('wiki.labNoTrait')}</span>}
                </h3>
                {(lab as { deblocage?: { heure: number; fuseau: string } }).deblocage && (
                  <p style={{ margin: '0 0 12px', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                    <span className="sous">{(lab as { etapeNom?: { en: string; fr: string } }).etapeNom?.[langue]}</span>
                    <CompteARebours heure={(lab as { deblocage: { heure: number } }).deblocage.heure} fuseau={(lab as { deblocage: { fuseau: string } }).deblocage.fuseau} />
                  </p>
                )}
                {lab.recettes.length ? (
                  <table className="tableau">
                    <thead><tr><th>{fr ? lab.etapeFr : lab.etape}</th><th>{t('wiki.labGive')}</th><th>{t('wiki.labGet')}</th></tr></thead>
                    <tbody>
                      {(lab.recettes as { etape: number; date?: string; ingredients: string[] | null; pet: string; rarete?: string | null; valeur?: number | null }[]).map(r => (
                        <tr key={r.etape}>
                          <td className="numero" style={{ fontSize: '.9rem' }}>{r.date ? new Date(r.date).toLocaleDateString(fr ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long' }) : r.etape}</td>
                          <td>{r.ingredients?.length ? r.ingredients.join(' + ') : <span className="sous">?</span>}</td>
                          <td style={{ fontWeight: 600 }}>{r.pet} {trait?.emoji}{r.rarete && <> <Rarete r={r.rarete} /></>}{r.valeur != null && <span className="sous" style={{ fontWeight: 400 }}> · {formater(r.valeur * (trait?.multiplicateur ?? 1))}/s</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : <p className="sous" style={{ margin: 0 }}>{t('wiki.labSoon')}</p>}
              </div>
            );
          })}
        </div>

        <div className="ancre bloc-wiki" id="rebirths">
          <h2>♻️ {t('wiki.rebirths')}</h2>
          <p className="sous">{t('wiki.rebirthsLead')}</p>
          <div className="carte" style={{ overflowX: 'auto' }}>
            <table className="tableau">
              <thead><tr><th>{t('th.level')}</th><th>{t('th.petToHatch')}</th><th>{t('th.cost')}</th><th>{t('th.money')}</th><th>{t('th.hatch')}</th><th>{t('th.unlocks')}</th><th>{t('th.skip')}</th></tr></thead>
              <tbody>
                {JEU.rebirths.map(r => (
                  <tr key={r.niveau}>
                    <td className="numero" style={{ fontSize: '.9rem' }}>{r.niveau - 1} → {r.niveau}</td>
                    <td style={{ fontWeight: 600 }}>{r.pet} <Rarete r={r.rarete} /></td>
                    <td style={{ color: 'var(--jaune)', fontWeight: 700 }}>{formater(r.prix)}</td>
                    <td style={{ color: 'var(--vert, #39ff6a)', fontWeight: 700 }}>x{r.argent}</td>
                    <td>x{r.incubation}</td>
                    <td className="sous">{(r.debloque as { en: string; fr: string }[]).map(d => d[langue]).join(', ') || '—'}</td>
                    <td className="sous">{r.robux} R$</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 style={{ marginTop: 22 }}>🥚 {t('wiki.eggTitle')}</h3>
          <p className="sous">{t('wiki.eggLead')}</p>
          <div className="carte" style={{ overflowX: 'auto' }}>
            <table className="tableau" style={{ maxWidth: 460 }}>
              <thead><tr><th>{t('th.rarity')}</th><th>{t('th.level')}</th></tr></thead>
              <tbody>
                {JEU.transformationOeuf.map(x => (
                  <tr key={x.rarete}><td><Rarete r={x.rarete} /></td><td className="numero" style={{ fontSize: '.9rem' }}>{x.rebirth ?? t('wiki.eggRobux', { r: `${(x as { robux?: number }).robux} R$` })}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ---------- BATS ---------- */}
        <div className="ancre bloc-wiki" id="bats">
          <h2>🏏 {t('wiki.bats')}</h2>
          <p className="sous">{t('wiki.batsLead')}</p>
          <div className="grille-pets">
            <div className="tuile-pet"><strong>🏏 {JEU.batDepart}</strong><span className="sous">{t('wiki.startBat')}</span></div>
            {JEU.categories.filter(c => c.bat).map(c => (
              <div key={c.bat} className="tuile-pet"><strong>🏏 {c.bat}</strong><Rarete r={c.rarete} /></div>
            ))}
          </div>
        </div>

        {/* ---------- ASTUCES ---------- */}
        <div className="ancre bloc-wiki" id="tips">
          <h2>💡 {t('wiki.tips')}</h2>
          <div className="carte">
            <ul style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 8 }}>
              {(fr ? JEU.astucesFr : JEU.astucesEn).map(a => <li key={a}>{a}</li>)}
            </ul>
            <p className="maj">{t('wiki.help')}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function MeteosPets({ fr }: { fr: boolean }) {
  const t = useT();
  return (
    <div className="grille deux">
      {JEU.meteos.map(m => (
        <div key={m.nom} className="carte">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <span style={{ fontSize: '1.6rem' }}>{m.emoji}</span>
            <div>
              <strong style={{ fontFamily: 'var(--titre)', fontSize: '1.05rem' }}>{fr ? m.nomFr : m.nom}</strong>
              <div className="sous">
                {m.trait ? <>{t('th.trait')} {m.trait}</> : m.nom === 'Black Hole' ? t('wiki.noTrait') : t('wiki.unknownTrait')}
                {m.evenement ? <> · <span className="pastille evenement">{fr ? m.evenementFr : m.evenement}</span></> : null}
              </div>
            </div>
            {m.multiplicateur ? <span className="multi" style={{ marginLeft: 'auto' }}>x{m.multiplicateur}</span> : null}
          </div>
          {m.pets?.length ? (
            <div className="grille-pets quatre">
              {m.pets.map(p => <div key={p.nom} className="tuile-pet"><Vignette nom={p.nom} /><strong>{p.nom}</strong><Rarete r={p.rarete} />{'valeur' in p && <span className="valeur-pet">{parSec((p as { valeur?: number }).valeur)}</span>}</div>)}
            </div>
          ) : <p className="vide" style={{ margin: 0 }}>{t('wiki.petsUnknown')}</p>}
        </div>
      ))}
    </div>
  );
}
