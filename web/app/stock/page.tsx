'use client';
import Link from 'next/link';
import { useEtat, Meteo, Shop } from '@/components/EtatLive';
import { useT } from '@/lib/i18n';
import CompteARebours from '@/components/CompteARebours';
import JEU from '../../../shared/jeu.json';

const PALIERS = [5000, 10000];

// 4 fenêtres : Météo + Admin Egg Hatch (fines, en haut), puis les 2 shops (nourriture, scanners).
export default function Stock() {
  const t = useT();
  const etat = useEtat();
  return (
    <section className="section">
      <div className="conteneur">
        <div className="etiquette">fae://live</div>
        <h1 style={{ fontSize: '2.2rem' }}>{t('stock.title')}</h1>
        <p className="intro">{t('stock.lead')}</p>

        <div className="live-grille">
          <div className="carte live-fenetre fine">
            <div className="live-tete"><span className="point-live" /> 🌦️ {t('live.weatherTitle')}</div>
            <Meteo etat={etat} />
            <Link href="/wiki/#traits" className="lien-discret">{t('live.multiLink')}</Link>
          </div>

          <div className="carte live-fenetre fine">
            <div className="live-tete"><span className="point-live" /> 👑 {t('live.adminTitle')}</div>
            <AdminEgg hatch={etat?.admin_egg?.hatch} />
            <p className="sous aa-horaire">🛡️ {t('live.aaWhen')}</p>
            <CompteARebours jour={JEU.adminAbuse.jour} heure={JEU.adminAbuse.heure} fuseau={JEU.adminAbuse.fuseau} texte={`⏳ ${t('live.aaNext')}`} />
          </div>

          <div className="carte live-fenetre">
            <div className="live-tete"><span className="point-live" /> 🍖 {t('live.eggShop')}</div>
            <Shop titre="" data={etat?.shop_oeufs} />
          </div>

          <div className="carte live-fenetre">
            <div className="live-tete"><span className="point-live" /> 📡 {t('live.gearShop')}</div>
            <Shop titre="" data={etat?.shop_gear} />
          </div>
        </div>
      </div>
    </section>
  );
}

function AdminEgg({ hatch }: { hatch?: number }) {
  const t = useT();
  if (hatch == null) return <div className="admin-egg"><span className="admin-chiffre">—</span><p className="vide" style={{ margin: 0 }}>{t('live.adminUnknown')}</p></div>;
  const prochain = PALIERS.find(p => hatch < p);
  const debut = prochain === 10000 ? 5000 : 0;
  const pct = prochain ? Math.min(100, ((hatch - debut) / (prochain - debut)) * 100) : 100;
  return (
    <div className="admin-egg">
      <span className="admin-chiffre">{hatch.toLocaleString()}</span>
      <div className="admin-barre"><div style={{ width: `${pct}%` }} /><span>{debut ? `${debut / 1000}K` : '0'}</span><span>{prochain ? `${prochain / 1000}K` : '10K ✓'}</span></div>
      <p className="sous" style={{ margin: 0 }}>{prochain ? t('live.adminNext', { n: prochain.toLocaleString() }) : t('live.adminDone')}</p>
    </div>
  );
}
