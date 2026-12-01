'use client';
import Link from 'next/link';
import { useT } from '@/lib/i18n';
import { LienStaff } from './Compte';
import Signature from './Signature';
import CONFIG from '../site.config.json';
import JEU from '../../shared/jeu.json';

export default function Pied() {
  const t = useT();
  return (
    <footer className="pied">
      <div className="conteneur">
        <span style={{ display: 'grid', gap: 6 }}><Signature /><span>{t('foot.disclaimer')}</span></span>
        <span style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          <Link href="/wiki/">{t('nav.wiki')}</Link>
          <Link href="/trade/">{t('nav.trade')}</Link>
          <Link href="/stock/">{t('nav.stock')}</Link>
          <a href={JEU.jeu.lienRoblox}>Roblox</a>
          {CONFIG.inviteServeur ? <a href={CONFIG.inviteServeur}>Discord</a> : null}
          <LienStaff />
        </span>
      </div>
    </footer>
  );
}
