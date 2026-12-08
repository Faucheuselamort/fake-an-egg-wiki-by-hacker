'use client';
// Wiki présenté comme l'Index du jeu : onglets à gauche, cartes de pets au centre, fiche du pet choisi à droite.
import { useEffect, useMemo, useState } from 'react';
import { useT, useLangue } from '@/lib/i18n';
import JEU from '../../../shared/jeu.json';
import { formater } from '@/lib/valeur';
import { fondCarte, imagePet } from '@/components/PetEditeur';
import CompteARebours from '@/components/CompteARebours';

// ---------- Données ----------
type Fiche = { nom: string; rarete: string; valeur: number | null; meteo?: string; lab?: string; trait?: string; bat?: string | null; halloween?: boolean; source?: string };
type Lab = (typeof JEU.labs)[number] & { deblocage?: { heure: number; fuseau: string }; etapeNom?: { en: string; fr: string }; sansTraits?: boolean };
type Recette = { etape: number; date?: string; ingredients: string[] | null; pet: string | null; note?: { en: string; fr: string }; rarete?: string | null; valeur?: number | null };
const LABS = JEU.labs as Lab[];
const traitDe = (nom?: string | null) => JEU.traits.find(x => x.nom === nom);

const PETS_CLASSIQUES: Fiche[] = JEU.categories.flatMap(c => c.pets.map((p: { nom: string; valeur?: number }) => ({ nom: p.nom, rarete: c.rarete, valeur: p.valeur ?? null, bat: c.bat })));
const PETS_METEO: Fiche[] = JEU.meteos.flatMap(m => (m.pets || []).map((p: { nom: string; rarete: string; valeur?: number }) => ({ nom: p.nom, rarete: p.rarete, valeur: p.valeur ?? null, meteo: m.nom })));
// Valeur d'un pet de labo telle que l'Index l'affiche : avec le trait du labo s'il en a un
const petsDuLab = (lab: Lab): Fiche[] => (lab.recettes as Recette[]).filter(r => r.pet).map(r => ({
  nom: r.pet as string, rarete: r.rarete || lab.nom, lab: lab.nom, trait: lab.trait || undefined,
  valeur: r.valeur != null ? r.valeur * (traitDe(lab.trait)?.multiplicateur ?? 1) : null,
}));
const PETS_HALLOWEEN: Fiche[] = JEU.halloween.pets.map(p => ({ nom: p.nom, rarete: p.rarete, valeur: p.valeur, halloween: true, source: (p as { source?: string }).source }));
const TOUTES: Fiche[] = [...PETS_CLASSIQUES, ...PETS_METEO, ...PETS_HALLOWEEN, ...LABS.flatMap(petsDuLab)];

// ---------- Onglets (comme les boutons à gauche de l'Index) ----------
const ONGLETS = [
  { id: 'pets', cle: 'wiki.pets', icone: '🐾' },
  { id: 'weather', cle: 'wiki.weather', icone: '🌪️' },
  { id: 'traits', cle: 'wiki.traits', icone: '✨' },
  { id: 'rebirth', cle: 'wiki.rebirths', icone: '♻️' },
  { id: 'bats', cle: 'wiki.bats', icone: '🏏' },
  { id: 'halloween', cle: 'wiki.halloween', icone: '🎃' },
  { id: 'mr-egg-lab', cle: 'wiki.mrEggLab', icone: '🥚' },
  { id: 'christmas-lab', cle: 'wiki.christmasLab', icone: '🎄' },
] as const;
type IdOnglet = (typeof ONGLETS)[number]['id'];
// Anciens liens (#rebirths, #labs…) vers le bon onglet
const ALIAS: Record<string, IdOnglet> = { rebirths: 'rebirth', labs: 'christmas-lab', tips: 'pets' };
const AVEC_FICHE: IdOnglet[] = ['pets', 'weather', 'halloween', 'mr-egg-lab', 'christmas-lab'];

// ---------- Petits composants ----------
const RAINBOW = 'linear-gradient(90deg,#ff4d4d,#ffb84d,#f5ff4d,#4dff88,#4dc3ff,#b84dff)';
const CLAIRS = ['Common', 'Uncommon', 'Divine', 'Hacker', 'Ancient', 'Mythic'];
function styleRarete(r: string): React.CSSProperties {
  const c = JEU.raretes.find(x => x.nom === r)?.couleur || '#2a3d2c';
  return { background: c === 'rainbow' ? RAINBOW : c, color: CLAIRS.includes(r) ? '#021004' : '#fff', border: r === 'Secret' ? '1px solid #8a8a8a' : 0 };
}
const Rarete = ({ r }: { r: string }) => <span className="pastille" style={styleRarete(r)}>{r}</span>;
const Image = ({ nom, className }: { nom: string; className: string }) => (
  <img className={className} src={imagePet(nom)} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />
);

function Tuile({ f, actif, onClick }: { f: Fiche; actif: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`carte-pet idx-tuile${actif ? ' actif' : ''}`} style={{ background: fondCarte({ nom: f.nom, rarete: f.rarete, prix: null, meteo: null }, 'Normal') }} onClick={onClick} aria-pressed={actif}>
      <Image nom={f.nom} className="cp-image" />
      <span className="cp-nom">{f.nom}</span>
    </button>
  );
}

// Bandeau de section, comme « Common ……… EQUIP » dans l'Index
function Bandeau({ titre, couleur, droite }: { titre: React.ReactNode; couleur?: React.CSSProperties; droite?: React.ReactNode }) {
  return <div className="idx-bandeau" style={couleur}><span>{titre}</span>{droite && <span className="idx-bandeau-droite">{droite}</span>}</div>;
}

export default function Wiki() {
  const t = useT();
  const { langue } = useLangue();
  const fr = langue === 'fr';
  const [onglet, setOnglet] = useState<IdOnglet>('pets');
  const [choisi, setChoisi] = useState<Fiche>(PETS_CLASSIQUES[0]);
  const [q, setQ] = useState('');
  const nomMeteo = (nom: string) => { const m = JEU.meteos.find(x => x.nom === nom); return m ? (fr ? m.nomFr : m.nom) : nom; };

  // L'onglet suit l'adresse (#traits, #christmas-lab…) pour pouvoir partager un lien
  const choisirOnglet = (id: IdOnglet) => {
    setOnglet(id);
    const premier = id === 'weather' ? PETS_METEO[0] : id === 'halloween' ? PETS_HALLOWEEN[0] : id === 'mr-egg-lab' ? petsDuLab(LABS[1])[0] : id === 'christmas-lab' ? petsDuLab(LABS[0])[0] : id === 'pets' ? PETS_CLASSIQUES[0] : null;
    if (premier) setChoisi(premier);
  };
  useEffect(() => {
    const lire = () => {
      const h = decodeURIComponent(location.hash.slice(1));
      const id = (ALIAS[h] || h) as IdOnglet;
      if (ONGLETS.some(o => o.id === id)) choisirOnglet(id);
    };
    lire();
    window.addEventListener('hashchange', lire);
    return () => window.removeEventListener('hashchange', lire);
  }, []);
  const ouvrir = (id: IdOnglet) => {
    choisirOnglet(id);
    history.replaceState(null, '', `#${id}`);
  };

  const recherche = q.trim().toLowerCase();
  const resultats = useMemo(() => TOUTES.filter(p => p.nom.toLowerCase().includes(recherche)), [recherche]);
  const avecFiche = AVEC_FICHE.includes(onglet);

  // Sur téléphone la fiche est en haut de la fenêtre : on la ramène à l'écran quand on touche un pet
  const voir = (f: Fiche) => {
    setChoisi(f);
    if (window.matchMedia('(max-width: 860px)').matches) document.querySelector('.idx-fiche')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const grille = (liste: Fiche[]) => (
    <div className="idx-grille">{liste.map(f => <Tuile key={`${f.nom}-${f.lab || f.meteo || ''}`} f={f} actif={choisi.nom === f.nom} onClick={() => voir(f)} />)}</div>
  );

  // Compteur en haut de la fenêtre : ce que contient l'onglet ouvert
  const compteur = () => {
    switch (onglet) {
      case 'pets': return t('wiki.indexCount', { n: PETS_CLASSIQUES.length });
      case 'weather': return t('wiki.indexCount', { n: PETS_METEO.length });
      case 'traits': return t('wiki.countTraits', { n: JEU.traits.length });
      case 'rebirth': return t('wiki.countRebirths', { n: JEU.rebirths.length });
      case 'bats': return t('wiki.countBats', { n: 1 + JEU.categories.filter(c => c.bat).length });
      case 'halloween': return t('wiki.indexCount', { n: PETS_HALLOWEEN.length });
      case 'mr-egg-lab': return t('wiki.indexCount', { n: petsDuLab(LABS[1]).length });
      case 'christmas-lab': return t('wiki.indexCount', { n: petsDuLab(LABS[0]).length });
    }
  };

  // ---------- Contenu de chaque onglet ----------
  const contenu = () => {
    switch (onglet) {
      case 'pets':
        return (
          <>
            <input className="idx-recherche" type="text" value={q} onChange={e => setQ(e.target.value)} placeholder={t('wiki.search')} aria-label={t('wiki.search')} />
            {recherche ? (resultats.length ? grille(resultats) : <p className="vide">{t('wiki.noResult')}</p>)
              : JEU.categories.map(c => (
                <section key={c.rarete} className="idx-section">
                  <Bandeau titre={c.rarete} couleur={{ background: styleRarete(c.rarete).background }} droite={c.bat ? `🏏 ${c.bat}` : t('wiki.noBat')} />
                  {grille(PETS_CLASSIQUES.filter(p => p.rarete === c.rarete))}
                </section>
              ))}
          </>
        );
      case 'weather':
        return (
          <>
            <p className="sous idx-texte">{t('wiki.weatherPetsLead')} {t('wiki.weatherNote')}</p>
            {JEU.meteos.map(m => (
              <section key={m.nom} className="idx-section">
                <Bandeau titre={<>{m.emoji} {fr ? m.nomFr : m.nom}{(m as { adminAbuse?: boolean }).adminAbuse && <span className="idx-note"> ({t('wiki.onlyAdminAbuse')})</span>}</>} />
                {m.pets?.length ? grille(PETS_METEO.filter(p => p.meteo === m.nom)) : <p className="vide">{t('wiki.petsUnknown')}</p>}
              </section>
            ))}
          </>
        );
      case 'traits':
        return (
          <>
            <p className="sous idx-texte">{t('wiki.traitsLead')}</p>
            <div className="idx-traits">
              {JEU.traits.map(tr => (
                <div key={tr.nom} className="idx-trait">
                  <span className="idx-trait-emoji">{tr.emoji}</span>
                  <strong>{tr.nom}</strong>
                  <span className="idx-trait-x">x{tr.multiplicateur}</span>
                  <span className="sous">
                    {'source' in tr && tr.source ? t('wiki.duringWeather', { m: nomMeteo(tr.source) })
                      : <>{fr ? (tr as { evenementFr?: string }).evenementFr : (tr as { evenement?: string }).evenement}</>}
                  </span>
                </div>
              ))}
            </div>
          </>
        );
      case 'rebirth':
        return (
          <>
            <p className="sous idx-texte">{t('wiki.rebirthsLead')}</p>
            <div className="idx-tableau">
              <table className="tableau">
                <thead><tr><th>{t('th.level')}</th><th>{t('th.petToHatch')}</th><th>{t('th.cost')}</th><th>{t('th.money')}</th><th>{t('th.hatch')}</th><th>{t('th.unlocks')}</th><th>{t('th.skip')}</th></tr></thead>
                <tbody>
                  {JEU.rebirths.map(r => (
                    <tr key={r.niveau}>
                      <td className="numero" style={{ fontSize: '.9rem' }}>{r.niveau - 1} → {r.niveau}</td>
                      <td style={{ fontWeight: 600 }}>{r.pet} <Rarete r={r.rarete} /></td>
                      <td style={{ color: 'var(--jaune)', fontWeight: 700 }}>{formater(r.prix)}</td>
                      <td style={{ color: 'var(--jaune)', fontWeight: 700 }}>x{r.argent}</td>
                      <td>x{r.incubation}</td>
                      <td className="sous">{(r.debloque as { en: string; fr: string }[]).map(d => d[langue]).join(', ') || '—'}</td>
                      <td className="sous">{r.robux} R$</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Bandeau titre={<>🥚 {t('wiki.eggTitle')}</>} />
            <p className="sous idx-texte">{t('wiki.eggLead')}</p>
            <div className="idx-tableau">
              <table className="tableau" style={{ maxWidth: 460 }}>
                <thead><tr><th>{t('th.rarity')}</th><th>{t('th.level')}</th></tr></thead>
                <tbody>
                  {JEU.transformationOeuf.map(x => (
                    <tr key={x.rarete}><td><Rarete r={x.rarete} /></td><td className="numero" style={{ fontSize: '.9rem' }}>{x.rebirth ?? t('wiki.eggRobux', { r: `${(x as { robux?: number }).robux} R$` })}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        );
      case 'bats':
        return (
          <>
            <p className="sous idx-texte">{t('wiki.batsLead')}</p>
            <div className="idx-traits">
              <div className="idx-trait"><span className="idx-trait-emoji">🏏</span><strong>{JEU.batDepart}</strong><span className="sous">{t('wiki.startBat')}</span></div>
              {JEU.categories.filter(c => c.bat).map(c => (
                <div key={c.bat} className="idx-trait"><span className="idx-trait-emoji">🏏</span><strong>{c.bat}</strong><Rarete r={c.rarete} /></div>
              ))}
            </div>
          </>
        );
      case 'halloween':
        return (
          <>
            <p className="sous idx-texte">{t('wiki.halloweenLead')}</p>
            {[...new Set(PETS_HALLOWEEN.map(p => p.rarete))].map(r => (
              <section key={r} className="idx-section">
                <Bandeau titre={<>🎃 {r}</>} couleur={{ background: styleRarete(r).background }} />
                {grille(PETS_HALLOWEEN.filter(p => p.rarete === r))}
              </section>
            ))}
          </>
        );
      case 'mr-egg-lab':
      case 'christmas-lab':
        return <ContenuLab lab={onglet === 'mr-egg-lab' ? LABS[1] : LABS[0]} grille={grille} />;
    }
  };

  return (
    <section className="section">
      <div className="conteneur">
        <div className="etiquette">fae://wiki</div>
        <h1 style={{ fontSize: '2.4rem' }}>{t('wiki.title')}</h1>
        <p className="intro">
          {t('wiki.lead', { jeu: JEU.jeu.nom, studio: JEU.jeu.studio })}{' '}
          <a href={JEU.jeu.lienRoblox} style={{ color: 'var(--jaune)' }}>{t('wiki.play')}</a>
        </p>

        <div className="idx">
          <nav className="idx-onglets" aria-label={t('wiki.title')}>
            {ONGLETS.map(o => (
              <button key={o.id} type="button" className="idx-onglet" aria-pressed={onglet === o.id} onClick={() => ouvrir(o.id)}>
                <span aria-hidden>{o.icone}</span> {t(o.cle)}
              </button>
            ))}
          </nav>

          <div className="fenetre-trade idx-fenetre">
            <div className="fenetre-titre">
              <span className="fenetre-icone">📘</span>
              <h1>Index</h1>
              <span className="idx-compte">{compteur()}</span>
            </div>
            <div className={`idx-corps${avecFiche ? '' : ' sans-fiche'}`}>
              <div className="idx-contenu">{contenu()}</div>
              {avecFiche && <FichePet f={choisi} nomMeteo={nomMeteo} />}
            </div>
          </div>
        </div>

        <div className="carte" style={{ marginTop: 22 }}>
          <h3 style={{ marginTop: 0 }}>💡 {t('wiki.tips')}</h3>
          <ul style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 8 }}>
            {(fr ? JEU.astucesFr : JEU.astucesEn).map(a => <li key={a}>{a}</li>)}
          </ul>
          <p className="maj">{t('wiki.help')}</p>
        </div>
      </div>
    </section>
  );
}

// Fiche à droite : nom, rareté, grande image et $/s, comme dans l'Index
function FichePet({ f, nomMeteo }: { f: Fiche; nomMeteo: (n: string) => string }) {
  const t = useT();
  const { langue } = useLangue();
  const lab = LABS.find(l => l.nom === f.lab);
  const trait = traitDe(f.trait);
  return (
    <aside className="idx-fiche">
      <div className="idx-fiche-haut" style={{ background: fondCarte({ nom: f.nom, rarete: f.rarete, prix: null, meteo: null }, 'Normal') }}>
        <strong className="idx-fiche-nom">{f.nom}</strong>
        <span className="idx-fiche-rarete">{f.rarete}</span>
        <div className="idx-fiche-image">
          <Image nom={f.nom} className="idx-fiche-img" />
          <span className="idx-fiche-valeur">{f.valeur != null ? `$${formater(f.valeur).replace(/^\$/, '')}/s` : '?'}</span>
        </div>
      </div>
      <div className="idx-fiche-bas">
        <span className="idx-fiche-titre">{t('wiki.rewards')}</span>
        {f.bat !== undefined && <span>🏏 {f.bat ? f.bat : t('wiki.noBat')}</span>}
        {f.meteo && <span>🌪️ {t('wiki.from', { m: nomMeteo(f.meteo) })}</span>}
        {f.halloween && <span>🎃 {t('wiki.halloweenEvent')}</span>}
        {f.source && <span>🍬 {t('wiki.fromSource', { m: f.source })}</span>}
        {lab && <span>{lab.emoji} {langue === 'fr' ? lab.nomFr : lab.nom}</span>}
        {trait && <span>{trait.emoji} {trait.nom} x{trait.multiplicateur} ({t('wiki.included')})</span>}
        {lab?.sansTraits && <span className="sous">{t('wiki.labNoTrait')}</span>}
      </div>
    </aside>
  );
}

function ContenuLab({ lab, grille }: { lab: Lab; grille: (l: Fiche[]) => React.ReactNode }) {
  const t = useT();
  const { langue } = useLangue();
  const fr = langue === 'fr';
  const trait = traitDe(lab.trait);
  const recettes = lab.recettes as Recette[];
  return (
    <>
      <Bandeau titre={<>{lab.emoji} {fr ? lab.nomFr : lab.nom}{lab.total ? ` · ${t('wiki.labCount', { n: lab.total, e: fr ? lab.etapeFr : lab.etape })}` : ''}</>}
        droite={trait ? `${trait.emoji} ${trait.nom} x${trait.multiplicateur}` : t('wiki.labNoTrait')} />
      <p className="sous idx-texte">{t('wiki.labsLead')}</p>
      {lab.deblocage && (
        <p className="idx-texte" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <span className="sous">{lab.etapeNom?.[langue]}</span>
          <CompteARebours heure={lab.deblocage.heure} fuseau={lab.deblocage.fuseau} />
        </p>
      )}
      {recettes.length ? (
        <>
          {grille(petsDuLab(lab))}
          <div className="idx-tableau" style={{ marginTop: 14 }}>
            <table className="tableau">
              <thead><tr><th>{fr ? lab.etapeFr : lab.etape}</th><th>{t('wiki.labGive')}</th><th>{t('wiki.labGet')}</th></tr></thead>
              <tbody>
                {recettes.map(r => (
                  <tr key={r.etape}>
                    <td className="numero" style={{ fontSize: '.9rem' }}>{r.date ? new Date(r.date).toLocaleDateString(fr ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long' }) : r.etape}</td>
                    <td>{r.ingredients?.length ? r.ingredients.join(' + ') : <span className="sous">{r.note ? '—' : '?'}</span>}</td>
                    <td style={{ fontWeight: 600 }}>{r.pet ? <>{r.pet}</> : r.note ? <span style={{ color: '#ffb84d' }}>{r.note[langue]}</span> : <span className="sous">{t('wiki.labUnknown')}</span>}{r.rarete && <> <Rarete r={r.rarete} /></>}{r.valeur != null && <span className="sous" style={{ fontWeight: 400 }}> · {formater(r.valeur * (trait?.multiplicateur ?? 1))}/s</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : <p className="vide">{t('wiki.labSoon')}</p>}
    </>
  );
}
