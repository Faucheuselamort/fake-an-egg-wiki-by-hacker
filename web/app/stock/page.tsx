'use client';
import EtatLive from '@/components/EtatLive';
import { useT, useLangue } from '@/lib/i18n';
import JEU from '../../../shared/jeu.json';

export default function Stock() {
  const t = useT();
  const { langue } = useLangue();
  return (
    <section className="section">
      <div className="conteneur">
        <div className="etiquette">fae://live</div>
        <h1 style={{ fontSize: '2.2rem' }}>{t('stock.title')}</h1>
        <p className="intro">{t('stock.lead')}</p>
        <div className="grille g2" style={{ gap: 20 }}>
          <EtatLive />
          <div className="carte">
            <h3>{t('stock.multi')}</h3>
            <p className="sous">{t('stock.multiLead')}</p>
            <table className="tableau">
              <thead><tr><th>{t('th.weather')}</th><th>{t('th.trait')}</th><th>{t('th.bonus')}</th></tr></thead>
              <tbody>
                {JEU.meteos.filter(m => m.trait).map(m => (
                  <tr key={m.nom}><td>{m.emoji} {langue === 'fr' ? m.nomFr : m.nom}</td><td>{m.trait}</td><td style={{ color: 'var(--jaune)', fontWeight: 700 }}>x{m.multiplicateur}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
