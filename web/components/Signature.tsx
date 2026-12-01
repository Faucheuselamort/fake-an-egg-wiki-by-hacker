'use client';
import { useT } from '@/lib/i18n';

// Signature du créateur du site
export default function Signature({ grande = false }: { grande?: boolean }) {
  const t = useT();
  return (
    <span className={`signature ${grande ? 'grande' : ''}`}>
      {t('credit.by')} <strong className="pseudo-hacker" data-texte="@Hacker">@Hacker</strong>
      <span className="badge-top">👑 {t('credit.top')}</span>
    </span>
  );
}
