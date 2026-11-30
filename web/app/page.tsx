import Link from 'next/link';
import EtatLive from '@/components/EtatLive';
import CONFIG from '../site.config.json';

const FONCTIONS = [
  { icone: '🥚', titre: 'Notifs Fake an Egg', texte: 'Ping à chaque refresh des shops, à chaque météo spéciale (un rôle par météo) et pour l\'admin egg à 5 000 et 10 000 hatch.' },
  { icone: '🛡️', titre: 'Modération', texte: 'Ban, mute, warn, clear, lock… avec l\'historique de chaque membre et un mute automatique après X avertissements.' },
  { icone: '🤖', titre: 'Automod', texte: 'Anti-spam, anti-liens, anti-invitations, anti-mentions et mots interdits, même écrits « 1d10t ».' },
  { icone: '📜', titre: 'Logs', texte: 'Messages supprimés ou modifiés, arrivées, départs, rôles, vocal et sanctions dans un salon dédié.' },
  { icone: '👋', titre: 'Accueil & rôles', texte: 'Bienvenue, départ, MP, autorôles, vérification par bouton et panneaux de rôles à boutons.' },
  { icone: '🏆', titre: 'Niveaux', texte: 'XP en discutant, /rang, classement et rôles donnés automatiquement aux paliers.' },
  { icone: '💰', titre: 'Économie', texte: '/daily, /travail, /payer et une boutique de rôles réglable depuis le dashboard.' },
  { icone: '🎫', titre: 'Tickets & events', texte: 'Tickets avec transcription, giveaways, sondages, rappels et commandes personnalisées.' },
];

export default function Accueil() {
  return (
    <>
      <section className="conteneur hero">
        <div>
          <div className="etiquette">Communauté française · Roblox</div>
          <h1>Ne rate plus jamais <em>une météo</em> ni un œuf rare.</h1>
          <p className="chapo">Stock des shops et météo de Fake an Egg en direct, un wiki en français, et un bot Discord qui fait tout pour ton serveur, réglable depuis un dashboard.</p>
          <div className="actions">
            {CONFIG.inviteServeur ? <a className="btn principal" href={CONFIG.inviteServeur}>Rejoindre le Discord</a> : null}
            <Link className={`btn ${CONFIG.inviteServeur ? '' : 'principal'}`} href="/stock">Voir le stock en direct</Link>
            <Link className="btn" href="/invite/">Ajouter le bot</Link>
          </div>
        </div>
        <EtatLive compact />
      </section>

      <section className="section">
        <div className="conteneur">
          <h2>Un seul bot pour tout le serveur</h2>
          <p className="intro">Tout ce qu'on attend d'un bot comme DraftBot, plus les alertes Fake an Egg. Chaque module s'active et se règle en quelques clics depuis le dashboard.</p>
          <div className="grille g4">
            {FONCTIONS.map(f => (
              <div key={f.titre} className="carte fonction">
                <div className="icone">{f.icone}</div>
                <h3>{f.titre}</h3>
                <p className="sous" style={{ margin: 0 }}>{f.texte}</p>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 28, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link className="btn principal" href="/dashboard">Ouvrir le dashboard</Link>
            <Link className="btn" href="/commandes">Toutes les commandes</Link>
          </div>
        </div>
      </section>
    </>
  );
}
