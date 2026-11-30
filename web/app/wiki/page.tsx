import JEU from '../../../shared/jeu.json';

export const metadata = { title: 'Wiki' };

const couleur = (r: string) => JEU.raretes.find(x => x.nom === r)?.couleur || '#6b6250';
const prix = (n: number | null) => (n == null ? '—' : `$${n >= 1e6 ? `${(n / 1e6).toLocaleString('fr-FR')} M` : n >= 1e3 ? `${(n / 1e3).toLocaleString('fr-FR')} K` : n}`);

export default function Wiki() {
  return (
    <section className="section">
      <div className="conteneur">
        <h1 style={{ fontSize: '2.2rem' }}>Wiki Fake an Egg</h1>
        <p className="intro">
          {JEU.jeu.nom} est un jeu Roblox de {JEU.jeu.studio} : tu fais éclore des œufs, tes pets rapportent de l'argent dans ton enclos,
          et tu peux te déguiser en œuf pour voler les pets des autres. <a href={JEU.jeu.lienRoblox} style={{ color: 'var(--jaune)' }}>Jouer sur Roblox →</a>
        </p>

        <div className="grille" style={{ gap: 20 }}>
          <div className="carte">
            <h2 style={{ fontSize: '1.4rem' }}>🥚 Œufs</h2>
            <table className="tableau">
              <thead><tr><th>Œuf</th><th>Rareté</th><th>Prix</th><th>Timer</th><th>Note</th></tr></thead>
              <tbody>
                {JEU.oeufs.map(o => (
                  <tr key={o.nom}>
                    <td style={{ fontWeight: 600 }}>{o.nom}</td>
                    <td>{o.rarete ? <span className="pastille" style={{ background: couleur(o.rarete), color: o.rarete === 'Divine' ? '#1d1608' : 'white' }}>{o.rarete}</span> : '—'}</td>
                    <td>{prix(o.prix)}</td>
                    <td>{o.timer ? `${o.timer} s` : '—'}</td>
                    <td className="sous" style={{ color: 'var(--doux)' }}>{o.note || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="maj">Raretés connues : {JEU.raretes.map(r => r.nom).join(', ')}. Le jeu compte 83 espèces dans l'Index.</p>
          </div>

          <div className="grille g2">
            <div className="carte">
              <h2 style={{ fontSize: '1.4rem' }}>🌦️ Météos</h2>
              <ul className="items">
                {JEU.meteos.map(m => <li key={m.nom}><span>{m.emoji} {m.nomFr} <span style={{ color: 'var(--doux)' }}>· {m.trait}</span></span><span>x{m.multiplicateur}</span></li>)}
              </ul>
              <p className="maj">Les météos arrivent toutes seules ou s'achètent à la Weather Machine.</p>
            </div>
            <div className="carte">
              <h2 style={{ fontSize: '1.4rem' }}>💡 Astuces</h2>
              <ul style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 8 }}>
                {JEU.astuces.map(a => <li key={a}>{a}</li>)}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
