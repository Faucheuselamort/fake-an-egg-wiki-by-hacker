import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource-variable/inter';
import Oeuf from '@/components/Oeuf';
import Nav from '@/components/Nav';
import Compte from '@/components/Compte';
import CONFIG from '../site.config.json';

export const metadata: Metadata = {
  title: { default: 'Fake an Egg · Communauté FR', template: '%s · Fake an Egg FR' },
  description: 'Stock des shops et météo en direct, wiki et bot Discord de la communauté française de Fake an Egg (Roblox).',
};

export default function Racine({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <header className="entete">
          <div className="conteneur">
            <Link href="/" className="logo"><Oeuf /> Fake an Egg <span style={{ color: 'var(--jaune)' }}>FR</span></Link>
            <Nav />
            <div className="droite">
              <Compte />
            </div>
          </div>
        </header>
        <main>{children}</main>
        <footer className="pied">
          <div className="conteneur">
            <span>Site de fans, non affilié à Slime Time Studios ni à Roblox.</span>
            <span>
              <Link href="/commandes">Commandes du bot</Link> · <Link href="/invite/">Ajouter le bot</Link>
              {CONFIG.inviteServeur ? <> · <a href={CONFIG.inviteServeur}>Rejoindre le Discord</a></> : null}
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
