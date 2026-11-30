import EtatLive from '@/components/EtatLive';
import JEU from '../../../shared/jeu.json';

export const metadata = { title: 'Stock & météo en direct' };

export default function Stock() {
  return (
    <section className="section">
      <div className="conteneur">
        <h1 style={{ fontSize: '2.2rem' }}>Stock & météo en direct</h1>
        <p className="intro">La page se met à jour toute seule toutes les 10 secondes. Pour être pingué, prends les rôles dans le salon des rôles du Discord.</p>
        <div className="grille g2" style={{ gap: 20 }}>
          <EtatLive />
          <div className="carte">
            <h3>Multiplicateurs des météos</h3>
            <p className="sous">Pendant une météo, les œufs avec le trait correspondant rapportent plus.</p>
            <table className="tableau">
              <thead><tr><th>Météo</th><th>Trait</th><th>Bonus</th></tr></thead>
              <tbody>
                {JEU.meteos.map(m => (
                  <tr key={m.nom}><td>{m.emoji} {m.nomFr}</td><td>{m.trait}</td><td style={{ color: 'var(--jaune)', fontWeight: 700 }}>x{m.multiplicateur}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
