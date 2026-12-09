'use client';
import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n';

// Temps restant avant la prochaine heure H (par défaut minuit) dans un fuseau donné (par défaut Paris).
// jour (0 = dimanche … 6 = samedi) : seulement ce jour-là de la semaine (ex. Admin Abuse le dimanche à 15h).
const JOURS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
function msAvant(heure: number, fuseau: string, jour?: number) {
  const maintenant = new Date();
  const brut = new Intl.DateTimeFormat('en-GB', { timeZone: fuseau, hourCycle: 'h23', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(maintenant);
  const parts = Object.fromEntries(brut.filter(p => p.type !== 'literal' && p.type !== 'weekday').map(p => [p.type, Number(p.value)]));
  const jourActuel = JOURS[brut.find(p => p.type === 'weekday')?.value || 'Sun'];
  const ecoule = ((parts.hour % 24) * 3600 + parts.minute * 60 + parts.second) * 1000;
  let reste = heure * 3600000 - ecoule;
  if (jour == null) { if (reste <= 0) reste += 86400000; return reste; }
  reste += ((jour - jourActuel + 7) % 7) * 86400000;
  if (reste <= 0) reste += 7 * 86400000;
  return reste;
}

export default function CompteARebours({ heure = 0, fuseau = 'Europe/Paris', jour, texte }: { heure?: number; fuseau?: string; jour?: number; texte?: string }) {
  const t = useT();
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => { const f = () => setMs(msAvant(heure, fuseau, jour)); f(); const id = setInterval(f, 1000); return () => clearInterval(id); }, [heure, fuseau, jour]);
  if (ms == null) return null;
  const s = Math.floor(ms / 1000), j = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return <span className="pastille-maj">{texte ?? `🔒 ${t('wiki.labNext')}`} {j > 0 ? `${j}${t('cd.days')} ` : ''}{h}h {String(m).padStart(2, '0')}m {String(sec).padStart(2, '0')}s</span>;
}
