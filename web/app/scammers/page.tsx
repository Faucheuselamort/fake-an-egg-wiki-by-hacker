'use client';
// Scammer List : joueurs signalés pour arnaque (ajoutés seulement par les admins, avec preuves).
import { useCallback, useEffect, useState } from 'react';
import { useT } from '@/lib/i18n';
import { sb } from '@/lib/supa';
import { useAdmin } from '@/components/Compte';
import { OngletsTrade } from '@/components/Nav';

type Scammer = { id: string; roblox: string; discord: string | null; raison: string; preuves: string[]; created_at: string };

export default function Scammers() {
  const t = useT();
  const { admin } = useAdmin();
  const [liste, setListe] = useState<Scammer[] | null>(null);
  const [erreur, setErreur] = useState(false);
  const [q, setQ] = useState('');
  const [invite, setInvite] = useState<string | null>(null);

  const charger = useCallback(async () => {
    const { data, error } = await sb().from('scammers').select('*').order('created_at', { ascending: false });
    if (error) setErreur(true); else setListe(data as Scammer[]);
  }, []);
  useEffect(() => { charger(); }, [charger]);
  useEffect(() => {
    Promise.resolve(sb().from('fae_etat').select('valeur').eq('cle', 'invite_serveur').maybeSingle())
      .then(({ data }) => setInvite((data?.valeur as { url?: string } | null)?.url || null));
  }, []);

  const r = q.trim().toLowerCase();
  const filtres = (liste || []).filter(s => !r || s.roblox.toLowerCase().includes(r) || (s.discord || '').toLowerCase().includes(r));
  const supprimer = async (s: Scammer) => {
    if (!confirm(t('scam.deleteConfirm', { n: s.roblox }))) return;
    const { error } = await sb().from('scammers').delete().eq('id', s.id);
    if (error) alert(error.message); else charger();
  };

  return (
    <section className="section">
      <div className="conteneur">
        <OngletsTrade />
        <div className="etiquette">fae://scammers</div>
        <h1>🚨 {t('scam.title')}</h1>
        <p className="intro">{t('scam.lead')}</p>

        <div className="carte scam-alerte">
          <p style={{ margin: 0 }}>⚠️ {t('scam.warning')}</p>
          {invite && <a className="btn principal" href={invite} target="_blank" rel="noreferrer">{t('scam.report')}</a>}
        </div>

        {admin && <Ajout onAjoute={charger} />}

        <div className="ech-entete">
          <h2 style={{ margin: 0 }}>{t('scam.listed')} {liste && <span className="sous">({liste.length})</span>}</h2>
          <input type="text" value={q} onChange={e => setQ(e.target.value)} placeholder={t('scam.search')} style={{ maxWidth: 280 }} />
        </div>
        {erreur && <p className="vide">{t('scam.error')}</p>}
        {!liste && !erreur && <p className="sous">…</p>}
        {liste && !filtres.length && <p className="vide">{r ? t('scam.notFound') : t('scam.empty')}</p>}
        <div className="scam-grille">
          {filtres.map(s => (
            <article key={s.id} className="scam-carte">
              <div className="scam-haut">
                <span className="scam-tampon">SCAMMER</span>
                <span className="sous">{new Date(s.created_at).toLocaleDateString()}</span>
              </div>
              <strong className="scam-nom">{s.roblox}</strong>
              {s.discord && <span className="sous">Discord : {s.discord}</span>}
              <p className="scam-raison">{s.raison}</p>
              {s.preuves.length > 0 && (
                <div className="scam-preuves">
                  {s.preuves.map((p, k) => <a key={p} href={p} target="_blank" rel="noreferrer noopener">📎 {t('scam.proof')} {k + 1}</a>)}
                </div>
              )}
              {admin && <button className="btn petit" onClick={() => supprimer(s)}>{t('scam.delete')}</button>}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

// Formulaire réservé aux admins
function Ajout({ onAjoute }: { onAjoute: () => void }) {
  const t = useT();
  const [roblox, setRoblox] = useState('');
  const [discord, setDiscord] = useState('');
  const [raison, setRaison] = useState('');
  const [preuves, setPreuves] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ajouter = async () => {
    setEnvoi(true); setErr(null);
    const liens = preuves.split(/\s+/).map(x => x.trim()).filter(x => /^https?:\/\//.test(x)).slice(0, 10);
    const { error } = await sb().from('scammers').insert({ roblox: roblox.trim(), discord: discord.trim() || null, raison: raison.trim(), preuves: liens });
    setEnvoi(false);
    if (error) return setErr(error.message);
    setRoblox(''); setDiscord(''); setRaison(''); setPreuves(''); onAjoute();
  };
  return (
    <div className="carte scam-ajout">
      <h3 style={{ marginTop: 0 }}>🔒 {t('scam.add')}</h3>
      <div className="ech-champs">
        <label className="champ"><span className="lbl-mini">Roblox *</span><input type="text" maxLength={40} value={roblox} onChange={e => setRoblox(e.target.value)} /></label>
        <label className="champ"><span className="lbl-mini">Discord</span><input type="text" maxLength={60} value={discord} onChange={e => setDiscord(e.target.value)} /></label>
      </div>
      <label className="champ" style={{ marginTop: 10 }}><span className="lbl-mini">{t('scam.reason')} *</span><textarea maxLength={500} rows={2} value={raison} onChange={e => setRaison(e.target.value)} /></label>
      <label className="champ" style={{ marginTop: 10 }}><span className="lbl-mini">{t('scam.proofs')}</span><textarea rows={2} value={preuves} onChange={e => setPreuves(e.target.value)} placeholder="https://… https://…" /></label>
      {err && <p style={{ color: '#ffb4b6' }}>{err}</p>}
      <div style={{ textAlign: 'right', marginTop: 10 }}><button className="btn principal" disabled={!roblox.trim() || !raison.trim() || envoi} onClick={ajouter}>{envoi ? '…' : t('scam.addBtn')}</button></div>
    </div>
  );
}
