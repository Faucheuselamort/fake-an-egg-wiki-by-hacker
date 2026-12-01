'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT, type Cle } from '@/lib/i18n';
import { useAdmin } from './Compte';

const LIENS: { href: string; cle: Cle }[] = [
  { href: '/wiki/', cle: 'nav.wiki' },
  { href: '/trade/', cle: 'nav.trade' },
  { href: '/base/', cle: 'nav.base' },
  { href: '/leaderboard/', cle: 'nav.leaderboard' },
  { href: '/stock/', cle: 'nav.stock' },
];

export default function Nav() {
  const p = usePathname();
  const t = useT();
  const { admin } = useAdmin();
  const liens = admin ? [...LIENS, { href: '/collection/', cle: 'nav.collection' as Cle }] : LIENS;
  return (
    <nav className="nav">
      {liens.map(l => <Link key={l.href} href={l.href} aria-current={p.startsWith(l.href.replace(/\/$/, '')) ? 'page' : undefined}>{l.href === '/collection/' ? '🔒 ' : ''}{t(l.cle)}</Link>)}
    </nav>
  );
}
