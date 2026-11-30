'use client';
import { useEffect, useState } from 'react';
import JEU from '../../shared/jeu.json';
import { sb } from '@/lib/supa';

type Item = { nom: string; quantite: number | null };
type Etat = {
  shop_oeufs?: { items?: Item[]; prochain?: string; maj?: string };
  shop_gear?: { items?: Item[]; prochain?: string; maj?: string };
  meteo?: { nom?: string; fin?: string | null; maj?: string };
  admin_egg?: { hatch?: number; maj?: string };
};

function depuis(iso?: string) {
  if (!iso) return '';
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `il y a ${Math.max(s, 0)} s`;
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  return `le ${new Date(iso).toLocaleDateString('fr-FR')}`;
}
function dans(iso?: string | null) {
  if (!iso) return '';
  const s = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  if (s <= 0) return 'bientôt terminée';
  return s < 60 ? `encore ${s} s` : `encore ${Math.ceil(s / 60)} min`;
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
  const nom = etat?.meteo?.nom;
  const info = JEU.meteos.find(m => m.nom === nom);
  const calme = !nom || nom === 'Clear';
  return (
    <div className="meteo-actu">
      <span className="grosse">{calme ? '☀️' : info?.emoji || '🌦️'}</span>
      <div>
        <strong>{etat === null ? 'Chargement…' : calme ? 'Pas de météo spéciale' : info ? info.nomFr : nom}</strong>
        <span className="sous" style={{ color: 'var(--doux)', fontSize: '.88rem' }}>
          {calme ? 'Garde un œil ici, ça change vite.' : `Trait ${info?.trait || '?'} · ${dans(etat?.meteo?.fin) || depuis(etat?.meteo?.maj)}`}
        </span>
      </div>
      {!calme && info ? <span className="multi">x{info.multiplicateur}</span> : null}
    </div>
  );
}

export function Shop({ titre, data }: { titre: string; data?: { items?: Item[]; maj?: string; prochain?: string } }) {
  return (
    <div>
      <h3>{titre}</h3>
      {data?.items?.length ? (
        <ul className="items">{data.items.map((it, k) => <li key={k}><span>{it.nom}</span><span>{it.quantite != null ? `×${it.quantite}` : ''}</span></li>)}</ul>
      ) : <p className="vide">Stock pas encore connu.</p>}
      {data?.maj && data?.items?.length ? <p className="maj">Mis à jour {depuis(data.maj)}</p> : null}
    </div>
  );
}

export default function EtatLive({ compact = false }: { compact?: boolean }) {
  const etat = useEtat();
  return (
    <div className="carte live">
      <div className="etiquette"><span className="point-live" /> En direct</div>
      <Meteo etat={etat} />
      <div className="grille g2" style={{ gap: 18 }}>
        <Shop titre="🥚 Shop d'œufs" data={etat?.shop_oeufs} />
        {!compact && <Shop titre="🛠️ Shop de gear" data={etat?.shop_gear} />}
      </div>
      {etat?.admin_egg?.hatch != null && (
        <p className="maj" style={{ marginTop: 14 }}>👑 Compteur admin egg : <strong style={{ color: 'var(--texte)' }}>{etat.admin_egg.hatch.toLocaleString('fr-FR')}</strong> hatch</p>
      )}
    </div>
  );
}
