'use client';
import { useEffect, useState } from 'react';
import JEU from '../../shared/jeu.json';
import { sb } from '@/lib/supa';
import { useT, useLangue } from '@/lib/i18n';

type Item = { nom: string; quantite: number | null };
type Etat = {
  shop_oeufs?: { items?: Item[]; prochain?: string; maj?: string };
  shop_gear?: { items?: Item[]; prochain?: string; maj?: string };
  meteo?: { nom?: string; fin?: string | null; maj?: string };
  admin_egg?: { hatch?: number; maj?: string };
};

function useDepuis() {
  const t = useT();
  return (iso?: string) => {
    if (!iso) return '';
    const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
    if (s < 60) return t('live.ago.s', { n: s });
    if (s < 3600) return t('live.ago.m', { n: Math.floor(s / 60) });
    if (s < 86400) return t('live.ago.h', { n: Math.floor(s / 3600) });
    return new Date(iso).toLocaleDateString();
  };
}

export function useEtat() {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [, tic] = useState(0);
  useEffect(() => {
    let actif = true;
    const charger = () => Promise.resolve(sb().from('fae_etat').select('cle, valeur, updated_at')).then(({ data }) => {
      if (actif && data) setEtat(Object.fromEntries(data.map(l => [l.cle, { ...l.valeur, maj: l.updated_at }])));
    }).catch(() => {});
    charger();
    const a = setInterval(charger, 10_000), b = setInterval(() => tic(x => x + 1), 1000);
    return () => { actif = false; clearInterval(a); clearInterval(b); };
  }, []);
  return etat;
}

export function Meteo({ etat }: { etat: Etat | null }) {
  const t = useT();
  const { langue } = useLangue();
  const depuis = useDepuis();
  const nom = etat?.meteo?.nom;
  const info = JEU.meteos.find(m => m.nom === nom);
  const calme = !nom || nom === 'Clear';
  let sous = t('live.calmSub');
  if (!calme) {
    const fin = etat?.meteo?.fin ? Math.round((new Date(etat.meteo.fin).getTime() - Date.now()) / 1000) : null;
    sous = `${info?.trait ? `${t('live.trait')} ${info.trait} · ` : ''}${fin === null ? depuis(etat?.meteo?.maj) : fin <= 0 ? t('live.endingSoon') : t('live.left', { n: Math.ceil(fin / 60) })}`;
  }
  return (
    <div className="meteo-actu">
      <span className="grosse">{calme ? '☀️' : info?.emoji || '🌦️'}</span>
      <div>
        <strong>{etat === null ? t('live.loading') : calme ? t('live.calm') : info ? (langue === 'fr' ? info.nomFr : info.nom) : nom}</strong>
        <span style={{ color: 'var(--doux)', fontSize: '.88rem' }}>{sous}</span>
      </div>
      {!calme && info?.multiplicateur ? <span className="multi">x{info.multiplicateur}</span> : null}
    </div>
  );
}

export function Shop({ titre, data }: { titre: string; data?: { items?: Item[]; maj?: string } }) {
  const t = useT();
  const depuis = useDepuis();
  return (
    <div>
      {titre ? <h3>{titre}</h3> : null}
      {data?.items?.length ? (
        <ul className="items">{data.items.map((it, k) => <li key={k}><span>{it.nom}</span><span>{it.quantite != null ? `×${it.quantite}` : ''}</span></li>)}</ul>
      ) : <p className="vide">{t('live.unknown')}</p>}
      {data?.maj && data?.items?.length ? <p className="maj">{t('live.updated')} {depuis(data.maj)}</p> : null}
    </div>
  );
}

export default function EtatLive({ compact = false }: { compact?: boolean }) {
  const etat = useEtat();
  const t = useT();
  return (
    <div className="carte live">
      <div className="etiquette"><span className="point-live" /> {t('live.badge')}</div>
      <Meteo etat={etat} />
      <div className="grille g2" style={{ gap: 18 }}>
        <Shop titre={`🍖 ${t('live.eggShop')}`} data={etat?.shop_oeufs} />
        {!compact && <Shop titre={`📡 ${t('live.gearShop')}`} data={etat?.shop_gear} />}
      </div>
      {etat?.admin_egg?.hatch != null && (
        <p className="maj" style={{ marginTop: 14 }}>👑 {t('live.adminEgg')} : <strong style={{ color: 'var(--texte)' }}>{etat.admin_egg.hatch.toLocaleString()}</strong> {t('live.hatches')}</p>
      )}
    </div>
  );
}
