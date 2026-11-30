'use client';
import { useT, useLangue } from '@/lib/i18n';
import JEU from '../../../shared/jeu.json';

const couleur = (r: string) => JEU.raretes.find(x => x.nom === r)?.couleur || '#2a3d2c';
const prix = (n: number | null) => (n == null ? '—' : `$${n >= 1e6 ? `${(n / 1e6).toLocaleString()}M` : n >= 1e3 ? `${(n / 1e3).toLocaleString()}K` : n}`);

export default function Wiki() {
  const t = useT();
  const { langue } = useLangue();
  const fr = langue === 'fr';
  const astuces = fr ? JEU.astucesFr : JEU.astucesEn;
  return (
    <section className="section">
      <div className="conteneur">
        <div className="etiquette">fae://wiki</div>
        <h1 style={{ fontSize: '2.4rem' }}>{t('wiki.title')}</h1>
        <p className="intro">
          {t('wiki.lead', { jeu: JEU.jeu.nom, studio: JEU.jeu.studio })}{' '}
          <a href={JEU.jeu.lienRoblox} style={{ color: 'var(--jaune)' }}>{t('wiki.play')}</a>
        </p>
        <nav className="wiki-nav">
          <a href="#eggs">🥚 {t('wiki.eggs')}</a>
          <a href="#weather">🌪️ {t('wiki.weather')}</a>
          <a href="#tips">💡 {t('wiki.tips')}</a>
        </nav>

        <div className="grille" style={{ gap: 20 }}>
          <div className="carte ancre" id="eggs" style={{ overflowX: 'auto' }}>
            <h2 style={{ fontSize: '1.4rem' }}>🥚 {t('wiki.eggs')}</h2>
            <table className="tableau">
              <thead><tr><th>{t('th.egg')}</th><th>{t('th.rarity')}</th><th>{t('th.price')}</th><th>{t('th.timer')}</th><th>{t('th.note')}</th></tr></thead>
              <tbody>
                {JEU.oeufs.map(o => (
                  <tr key={o.nom}>
                    <td style={{ fontWeight: 600 }}>{o.nom}</td>
                    <td>{o.rarete ? <span className="pastille" style={{ background: couleur(o.rarete), color: ['Divine', 'Common'].includes(o.rarete) ? '#021004' : 'white', border: o.rarete === 'Secret' ? '1px solid #39ff6a' : 0 }}>{o.rarete}</span> : '—'}</td>
                    <td>{prix(o.prix)}</td>
                    <td>{o.timer ? `${o.timer}s` : '—'}</td>
                    <td style={{ color: 'var(--doux)' }}>{(fr ? (o as { noteFr?: string }).noteFr : (o as { noteEn?: string }).noteEn) || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="maj">{t('wiki.rarities', { r: JEU.raretes.map(r => r.nom).join(', ') })}</p>
          </div>

          <div className="grille g2">
            <div className="carte ancre" id="weather">
              <h2 style={{ fontSize: '1.4rem' }}>🌪️ {t('wiki.weather')}</h2>
              <ul className="items">
                {JEU.meteos.map(m => <li key={m.nom}><span>{m.emoji} {fr ? m.nomFr : m.nom} <span style={{ color: 'var(--doux)' }}>· {m.trait}</span></span><span>x{m.multiplicateur}</span></li>)}
              </ul>
              <p className="maj">{t('wiki.weatherNote')}</p>
            </div>
            <div className="carte ancre" id="tips">
              <h2 style={{ fontSize: '1.4rem' }}>💡 {t('wiki.tips')}</h2>
              <ul style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 8 }}>
                {astuces.map(a => <li key={a}>{a}</li>)}
              </ul>
              <p className="maj">{t('wiki.help')}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
