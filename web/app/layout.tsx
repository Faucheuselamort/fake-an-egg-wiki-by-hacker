import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import Oeuf from '@/components/Oeuf';
import Nav from '@/components/Nav';
import Compte from '@/components/Compte';
import Pied from '@/components/Pied';
import FondHacker from '@/components/FondHacker';
import Chatbot from '@/components/Chatbot';
import { Neige, Guirlande, Bonnet } from '@/components/Noel';
import { LangueProvider, BoutonLangue } from '@/lib/i18n';

export const metadata: Metadata = {
  title: { default: 'Fake an Egg Wiki', template: '%s · Fake an Egg Wiki' },
  description: 'Unofficial Fake an Egg (Roblox) wiki: eggs, weather multipliers, tips, live shop stock and weather. English & français.',
};

export default function Racine({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <FondHacker />
        <Neige />
        <LangueProvider>
          <header className="entete">
            <div className="conteneur">
              <Link href="/" className="logo" aria-label="Fake an Egg Wiki"><span className="logo-oeuf"><Oeuf /><Bonnet /></span><span className="texte-logo">Fake an Egg <span className="accent">Wiki</span></span></Link>
              <Nav />
              <div className="droite">
                <BoutonLangue />
                <Compte />
              </div>
            </div>
            <Guirlande />
          </header>
          <main>{children}</main>
          <Pied />
          <Chatbot />
        </LangueProvider>
      </body>
    </html>
  );
}
