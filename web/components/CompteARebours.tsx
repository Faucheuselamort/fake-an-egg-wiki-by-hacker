'use client';
import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n';

// Temps restant avant la prochaine heure H (par défaut minuit) dans un fuseau donné (par défaut Paris).
function msAvant(heure: number, fuseau: string) {
  const maintenant = new Date();
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: fuseau, hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(maintenant).filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
  const ecoule = ((parts.hour % 24) * 3600 + parts.minute * 60 + parts.second) * 1000;
  let reste = heure * 3600000 - ecoule;
  if (reste <= 0) reste += 86400000;
  return reste;
}

export default function CompteARebours({ heure = 0, fuseau = 'Europe/Paris' }: { heure?: number; fuseau?: string }) {
  const t = useT();
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => { const f = () => setMs(msAvant(heure, fuseau)); f(); const id = setInterval(f, 1000); return () => clearInterval(id); }, [heure, fuseau]);
  if (ms == null) return null;
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return <span className="pastille-maj">🔒 {t('wiki.labNext')} {h}h {String(m).padStart(2, '0')}m {String(sec).padStart(2, '0')}s</span>;
}
