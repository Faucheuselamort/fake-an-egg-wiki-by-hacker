'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT, type Cle } from '@/lib/i18n';

const LIENS: { href: string; cle: Cle }[] = [
  { href: '/wiki/', cle: 'nav.wiki' },
  { href: '/trade/', cle: 'nav.trade' },
  { href: '/stock/', cle: 'nav.stock' },
];

export default function Nav() {
  const p = usePathname();
  const t = useT();
  return (
    <nav className="nav">
      {LIENS.map(l => <Link key={l.href} href={l.href} aria-current={p.startsWith(l.href.replace(/\/$/, '')) ? 'page' : undefined}>{t(l.cle)}</Link>)}
    </nav>
  );
}
