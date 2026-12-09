'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { useT, type Cle } from '@/lib/i18n';
import { useAdmin } from './Compte';

// « Trade » est un menu : Trade calculator ou Trading Plaza
export const SOUS_TRADE: { href: string; cle: Cle; icone: string }[] = [
  { href: '/trade/', cle: 'nav.tradeCalc', icone: '⇄' },
  { href: '/echanges/', cle: 'nav.plaza', icone: '🤝' },
  { href: '/scammers/', cle: 'nav.scammers', icone: '🚨' },
];
type Lien = { href: string; cle: Cle; menu?: typeof SOUS_TRADE };
const LIENS: Lien[] = [
  { href: '/wiki/', cle: 'nav.wiki' },
  { href: '#trade', cle: 'nav.trade', menu: SOUS_TRADE },
  { href: '/base/', cle: 'nav.base' },
  { href: '/leaderboard/', cle: 'nav.leaderboard' },
  { href: '/stock/', cle: 'nav.stock' },
];
const actif = (p: string, href: string) => p.startsWith(href.replace(/\/$/, ''));

export default function Nav() {
  const p = usePathname();
  const t = useT();
  const { admin } = useAdmin();
  const liens = admin ? [...LIENS, { href: '/collection/', cle: 'nav.collection' as Cle }] : LIENS;
  const [ouvert, setOuvert] = useState<{ x: number; y: number } | null>(null);
  const bouton = useRef<HTMLButtonElement>(null);

  // Sur téléphone, la barre défile : on fait apparaître le lien de la page ouverte
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    setOuvert(null);
    const nav = ref.current, a = nav?.querySelector<HTMLElement>('[aria-current=page]');
    if (nav && a && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
  }, [p]);
  // Le menu se ferme en cliquant ailleurs, avec Échap ou en faisant défiler
  useEffect(() => {
    if (!ouvert) return;
    const fermer = (e: Event) => { if (!(e.target as Element)?.closest?.('.nav-menu, .nav-deroulant')) setOuvert(null); };
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(null); };
    // Défilement : le menu suit son bouton (barre qui défile sur téléphone), et se ferme si la page défile vraiment
    const y0 = window.scrollY;
    const suivre = () => { if (Math.abs(window.scrollY - y0) > 40) return setOuvert(null); placer(); };
    document.addEventListener('pointerdown', fermer); document.addEventListener('keydown', echap);
    window.addEventListener('scroll', suivre, { passive: true }); ref.current?.addEventListener('scroll', suivre, { passive: true });
    const nav = ref.current;
    return () => { document.removeEventListener('pointerdown', fermer); document.removeEventListener('keydown', echap); window.removeEventListener('scroll', suivre); nav?.removeEventListener('scroll', suivre); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!ouvert]);

  const placer = () => {
    const r = bouton.current?.getBoundingClientRect();
    if (r) setOuvert({ x: Math.max(8, Math.min(r.left, window.innerWidth - 230)), y: r.bottom + 6 });
  };
  const basculer = () => (ouvert ? setOuvert(null) : placer());

  return (
    <nav className="nav" ref={ref}>
      {liens.map(l => l.menu ? (
        <button key={l.href} ref={bouton} type="button" className="nav-deroulant" aria-expanded={!!ouvert} aria-haspopup="menu"
          aria-current={l.menu.some(s => actif(p, s.href)) ? 'page' : undefined} onClick={basculer}>
          {t(l.cle)} <span aria-hidden className="nav-chevron">▾</span>
        </button>
      ) : (
        <Link key={l.href} href={l.href} aria-current={actif(p, l.href) ? 'page' : undefined}>{l.href === '/collection/' ? '🔒 ' : ''}{t(l.cle)}</Link>
      ))}
      {/* rendu dans <body> : sinon le masque de la barre (téléphone) et l'en-tête le couperaient */}
      {ouvert && createPortal(
        <div className="nav-menu" role="menu" style={{ left: ouvert.x, top: ouvert.y }}>
          {SOUS_TRADE.map(s => (
            <Link key={s.href} href={s.href} role="menuitem" aria-current={actif(p, s.href) ? 'page' : undefined} onClick={() => setOuvert(null)}>
              <span aria-hidden>{s.icone}</span> {t(s.cle)}
            </Link>
          ))}
        </div>,
        document.body,
      )}
    </nav>
  );
}

// Onglets en haut des deux pages de trade, pour passer de l'une à l'autre (et revenir)
export function OngletsTrade() {
  const p = usePathname();
  const t = useT();
  return (
    <div className="onglets-trade" role="tablist">
      {SOUS_TRADE.map(s => (
        <Link key={s.href} href={s.href} role="tab" aria-selected={actif(p, s.href)}>
          <span aria-hidden>{s.icone}</span> {t(s.cle)}
        </Link>
      ))}
    </div>
  );
}
