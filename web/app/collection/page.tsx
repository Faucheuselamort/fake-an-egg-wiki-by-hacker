'use client';
// Tableau privé (admins), en lecture seule : les n° de série d'Extinct possédés.
// Pour en ajouter ou en retirer, ça se fait directement dans la base (table collection_series).
import { useEffect, useMemo, useState } from 'react';
import JEU from '../../../shared/jeu.json';
import { sb, connexion } from '@/lib/supa';
import { useAdmin } from '@/components/Compte';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const imagePet = (n: string) => `${BASE}/pets/${n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.webp`;
const EXTINCTS = JEU.categories.find(c => c.rarete === 'Extinct')!.pets.map(p => p.nom);

// Colonnes : #1 à #100, puis les centaines pile et les numéros « magnifiques » (111, 222…)
const CENTAINES = [200, 300, 400, 500, 600, 700, 800, 900, 1000];
const REPETES = [111, 222, 333, 444, 555, 666, 777, 888, 999];
const SPECIAUX = [...CENTAINES, ...REPETES].sort((a, b) => a - b);
const COLONNES = [...Array.from({ length: 100 }, (_, k) => k + 1), ...SPECIAUX];
const typeSerie = (n: number) => (REPETES.includes(n) ? 'repete' : CENTAINES.includes(n) || n === 100 ? 'centaine' : n <= 9 ? 'top' : n <= 99 ? 'rare' : '');
const cle = (pet: string, n: number) => `${pet}#${n}`;

export default function Collection() {
  const { user, admin } = useAdmin();
  const [possedes, setPossedes] = useState<Set<string> | null>(null);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    if (!admin) return;
    sb().from('collection_series').select('pet, serie').eq('possede', true).then(({ data, error }) => {
      if (error) return setErreur(error.message);
      setPossedes(new Set((data || []).map(r => cle(r.pet, r.serie))));
    });
  }, [admin]);

  const parPet = useMemo(() => Object.fromEntries(EXTINCTS.map(p => [p, COLONNES.filter(n => possedes?.has(cle(p, n))).length])), [possedes]);
  const total = Object.values(parPet).reduce((a, b) => a + b, 0);
  // Seulement les colonnes où au moins une série est possédée
  const colonnes = possedes ? COLONNES.filter(n => EXTINCTS.some(p => possedes.has(cle(p, n)))) : [];

  function exporter() {
    const lignes = [['Extinct', ...COLONNES.map(n => `#${n}`), 'Total'], ...EXTINCTS.map(p => [p, ...COLONNES.map(n => (possedes?.has(cle(p, n)) ? 'X' : '')), String(parPet[p])])];
    const csv = '﻿' + lignes.map(l => l.join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'series-extinct.csv'; a.click(); URL.revokeObjectURL(a.href);
  }

  if (user === undefined || (user && admin === null)) return <Boite><p className="vide">Chargement…</p></Boite>;
  if (!user) return <Boite><h1 style={{ fontSize: '1.4rem', margin: 0 }}>🔒 Page privée</h1><button className="btn discord" onClick={() => connexion('/collection/')}>Connexion avec Discord</button></Boite>;
  if (!admin) return <Boite><h1 style={{ fontSize: '1.4rem', margin: 0 }}>🔒 Page privée</h1><p className="sous" style={{ margin: 0 }}>Cette page n'est pas accessible avec ce compte.</p></Boite>;

  return (
    <section className="section">
      <div className="conteneur-large">
        <div className="etiquette">fae://serials · privé</div>
        <h1 style={{ fontSize: '2rem' }}>🔒 Séries des Extinct</h1>
        <p className="intro">Toutes tes séries d'Extinct. Toi seul vois cette page.</p>

        <div className="collection-barre">
          <span className="stat" style={{ fontSize: '1.2rem' }}>{total} <span className="sous" style={{ fontFamily: 'var(--font-texte)', fontSize: '.9rem' }}>séries possédées</span></span>
          <span className="legende"><i className="l-top" /> #1-9 <i className="l-centaine" /> centaines <i className="l-repete" /> 111, 222…</span>
          <button className="btn petit" onClick={exporter} disabled={!possedes}>Exporter (Excel)</button>
        </div>
        {erreur && <p className="alerte err" style={{ marginBottom: 12 }}>{erreur}</p>}

        {!possedes ? <p className="vide">Chargement du tableau…</p> : !colonnes.length ? <p className="vide">Aucune série enregistrée pour l'instant.</p> : (
          <div className="tableur">
            <table>
              <thead>
                <tr>
                  <th className="coin">Extinct</th>
                  {colonnes.map(n => <th key={n} className={`t-${typeSerie(n)}`}>#{n}</th>)}
                </tr>
              </thead>
              <tbody>
                {EXTINCTS.map(p => (
                  <tr key={p}>
                    <th className="nom-pet">
                      <img src={imagePet(p)} alt="" />
                      <span>{p}<small>{parPet[p] ? `${parPet[p]} série${parPet[p] > 1 ? 's' : ''}` : 'aucune'}</small></span>
                    </th>
                    {colonnes.map(n => {
                      const ok = possedes.has(cle(p, n));
                      return (
                        <td key={n} className={`t-${typeSerie(n)}`}>
                          <span className={`case ${ok ? 'oui' : ''}`} title={ok ? `${p} #${n}` : undefined}>{ok ? '✓' : ''}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

function Boite({ children }: { children: React.ReactNode }) {
  return <section className="section"><div className="conteneur" style={{ maxWidth: 560 }}><div className="carte" style={{ display: 'grid', gap: 14 }}>{children}</div></div></section>;
}
