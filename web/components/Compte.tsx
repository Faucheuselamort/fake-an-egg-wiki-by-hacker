'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { sb, connexion } from '@/lib/supa';
import { useT } from '@/lib/i18n';

export function useUtilisateur() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    sb().auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data } = sb().auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return user;
}

// Admin du bot ? (table admins, via les règles Supabase)
export function useAdmin() {
  const user = useUtilisateur();
  const [admin, setAdmin] = useState<boolean | null>(null);
  useEffect(() => {
    if (user === undefined) return;
    if (!user) { setAdmin(false); return; }
    sb().rpc('est_admin').then(({ data }) => setAdmin(data === true));
  }, [user]);
  return { user, admin };
}

// En-tête : rien pour les visiteurs, le dashboard pour les admins connectés.
export default function Compte() {
  const { user, admin } = useAdmin();
  const t = useT();
  if (!user) return null;
  const avatar = user.user_metadata?.avatar_url as string | undefined;
  return (
    <>
      {admin ? <Link href="/dashboard/" className="btn petit principal">{t('nav.dashboard')}</Link> : null}
      {avatar ? <img src={avatar} alt="" className="avatar" /> : <span className="avatar" />}
      <button className="btn petit" title={t('nav.logout')} onClick={async () => { await sb().auth.signOut(); location.reload(); }}>↩</button>
    </>
  );
}

export function LienStaff() {
  const user = useUtilisateur();
  const t = useT();
  if (user !== null) return null;
  return <button type="button" onClick={() => connexion()} style={{ background: 'none', border: 0, color: 'inherit', font: 'inherit', cursor: 'pointer', padding: 0 }}>{t('nav.staff')}</button>;
}
