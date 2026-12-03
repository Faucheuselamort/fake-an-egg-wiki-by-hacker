'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useT, type Cle } from '@/lib/i18n';
import { useAdmin } from './Compte';

const LIENS: { href: string; cle: Cle }[] = [
  { href: '/wiki/', cle: 'nav.wiki' },
  { href: '/trade/', cle: 'nav.trade' },
  { href: '/echanges/', cle: 'nav.trades' },
  { href: '/base/', cle: 'nav.base' },
  { href: '/leaderboard/', cle: 'nav.leaderboard' },
  { href: '/stock/', cle: 'nav.stock' },
];

export default function Nav() {
  const p = usePathname();
  const t = useT();
  const { admin } = useAdmin();
  const liens = admin ? [...LIENS, { href: '/collection/', cle: 'nav.collection' as Cle }] : LIENS;
  // Sur téléphone, la barre défile : on fait apparaître le lien de la page ouverte
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = ref.current, a = nav?.querySelector<HTMLElement>('[aria-current=page]');
    if (nav && a && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
  }, [p]);
  return (
    <nav className="nav" ref={ref}>
      {liens.map(l => <Link key={l.href} href={l.href} aria-current={p.startsWith(l.href.replace(/\/$/, '')) ? 'page' : undefined}>{l.href === '/collection/' ? '🔒 ' : ''}{t(l.cle)}</Link>)}
    </nav>
  );
}
