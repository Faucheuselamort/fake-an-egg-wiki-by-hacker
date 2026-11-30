'use client';
import { useEffect } from 'react';
import { CONFIG, lienInvitationBot } from '@/lib/supa';

export default function Invite() {
  useEffect(() => { if (CONFIG.discordClientId) window.location.replace(lienInvitationBot()); }, []);
  return (
    <section className="section"><div className="conteneur">
      {CONFIG.discordClientId
        ? <p>Redirection vers Discord… <a style={{ color: 'var(--jaune)' }} href={lienInvitationBot()}>clique ici si rien ne se passe</a>.</p>
        : <p className="alerte">L'ID de l'application Discord n'est pas encore renseigné dans <code>web/site.config.json</code>.</p>}
    </div></section>
  );
}
