'use client';
import Link from 'next/link';

type Lien = { href: string; label: string; emoji: string; groupe: string; actif?: boolean; id: string };

export default function Cote({ serveur, liens, actuel }: { serveur: { nom: string; icone: string | null }; liens: Lien[]; actuel: string }) {
  const groupes = [...new Set(liens.map(l => l.groupe))];
  return (
    <aside className="cote">
      <div className="serveur">
        {serveur.icone ? <img src={serveur.icone} alt="" /> : <span className="icone-serveur">{serveur.nom.slice(0, 2)}</span>}
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{serveur.nom}</span>
      </div>
      {groupes.map(g => (
        <div key={g} style={{ display: 'contents' }}>
          {g ? <div className="groupe">{g}</div> : null}
          {liens.filter(l => l.groupe === g).map(l => (
            <Link key={l.href} href={l.href} aria-current={actuel === l.id ? 'page' : undefined}>
              <span>{l.emoji}</span>{l.label}
              {l.actif !== undefined ? <span className={`etat ${l.actif ? 'on' : ''}`} title={l.actif ? 'Activé' : 'Désactivé'} /> : null}
            </Link>
          ))}
        </div>
      ))}
      <Link href="/dashboard/" style={{ marginTop: 14 }}>← Mes serveurs</Link>
    </aside>
  );
}
