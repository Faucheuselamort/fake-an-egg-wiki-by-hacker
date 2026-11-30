'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { sb, connexion } from '@/lib/supa';

export function useUtilisateur() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    sb().auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data } = sb().auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return user;
}

export default function Compte() {
  const user = useUtilisateur();
  if (user === undefined) return null;
  if (!user) return <button className="btn petit discord" onClick={() => connexion()}>Connexion Discord</button>;
  const avatar = user.user_metadata?.avatar_url as string | undefined;
  return (
    <>
      <Link href="/dashboard/" className="btn petit principal">Dashboard</Link>
      {avatar ? <img src={avatar} alt="" className="avatar" /> : <span className="avatar" />}
      <button className="btn petit" title="Se déconnecter" onClick={async () => { await sb().auth.signOut(); location.reload(); }}>↩</button>
    </>
  );
}
