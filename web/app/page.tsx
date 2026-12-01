'use client';
import Link from 'next/link';
import EtatLive from '@/components/EtatLive';
import Signature from '@/components/Signature';
import { useT, type Cle } from '@/lib/i18n';
import CONFIG from '../site.config.json';
import JEU from '../../shared/jeu.json';

const CARTES: { href: string; icone: string; titre: Cle; texte: Cle }[] = [
  { href: '/wiki/#pets', icone: '🐾', titre: 'home.cardEggs', texte: 'home.cardEggsTxt' },
  { href: '/wiki/#weather', icone: '🌪️', titre: 'home.cardWeather', texte: 'home.cardWeatherTxt' },
  { href: '/wiki/#rebirths', icone: '♻️', titre: 'home.cardGuide', texte: 'home.cardGuideTxt' },
  { href: '/trade/', icone: '⚖️', titre: 'home.cardTrade', texte: 'home.cardTradeTxt' },
  { href: '/stock/', icone: '📡', titre: 'home.cardStock', texte: 'home.cardStockTxt' },
];
const BASES: [Cle, Cle][] = [['home.b1t', 'home.b1'], ['home.b2t', 'home.b2'], ['home.b3t', 'home.b3'], ['home.b4t', 'home.b4']];

export default function Accueil() {
  const t = useT();
  return (
    <>
      <section className="conteneur hero">
        <div>
          <div className="etiquette">{t('home.tag')}</div>
          <div style={{ marginBottom: 14 }}><Signature grande /></div>
          <h1 className="titre-hacker">
            <span className="glitch" data-texte={t('home.title1')}>{t('home.title1')}</span><br />
            <span className="vert">{t('home.title2')}</span>
          </h1>
          <p className="terminal-ligne"><b>$</b> ./wiki --pets {JEU.categories.reduce((n, c) => n + c.pets.length, 0) + JEU.meteos.reduce((n, m) => n + (m.pets?.length || 0), 0)} --traits {JEU.traits.length} --rebirths {JEU.rebirths.length} --max-bonus x{Math.max(...JEU.traits.map(m => m.multiplicateur))}</p>
          <p className="chapo">{t('home.lead')}</p>
          <div className="actions">
            <Link className="btn principal" href="/wiki/">{t('home.ctaWiki')}</Link>
            <Link className="btn" href="/stock/">{t('home.ctaStock')}</Link>
            {CONFIG.inviteServeur ? <a className="btn" href={CONFIG.inviteServeur}>{t('home.ctaDiscord')}</a> : <a className="btn" href={JEU.jeu.lienRoblox}>{t('home.ctaPlay')}</a>}
          </div>
        </div>
        <EtatLive compact />
      </section>

      <section className="section">
        <div className="conteneur">
          <h2>{t('home.explore')}</h2>
          <div className="grille g3">
            {CARTES.map((c, k) => (
              <Link key={c.href} href={c.href} className="carte fonction">
                <div className="numero">0{k + 1}</div>
                <div className="icone">{c.icone}</div>
                <h3>{t(c.titre)}</h3>
                <p className="sous" style={{ margin: 0 }}>{t(c.texte)}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section ancre" id="guide">
        <div className="conteneur">
          <h2>{t('home.basics')}</h2>
          <div className="grille deux">
            {BASES.map(([titre, texte], k) => (
              <div key={titre} className="carte">
                <div className="numero">[{k + 1}/4]</div>
                <h3>{t(titre)}</h3>
                <p className="sous" style={{ margin: 0 }}>{t(texte)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
