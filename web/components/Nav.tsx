'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LIENS = [
  { href: '/stock', label: 'Stock & météo' },
  { href: '/wiki', label: 'Wiki' },
  { href: '/commandes', label: 'Commandes du bot' },
];

export default function Nav() {
  const p = usePathname();
  return (
    <nav className="nav">
      {LIENS.map(l => <Link key={l.href} href={l.href} aria-current={p.startsWith(l.href) ? 'page' : undefined}>{l.label}</Link>)}
    </nav>
  );
}
