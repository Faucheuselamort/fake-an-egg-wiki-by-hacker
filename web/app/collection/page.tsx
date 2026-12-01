'use client';
// Tableau privé (admins) : quels n° de série de chaque Extinct sont possédés.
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
  const [envoi, setEnvoi] = useState<Set<string>>(new Set());
  const [erreur, setErreur] = useState('');
  const [seulement, setSeulement] = useState(false);

  useEffect(() => {
    if (!admin) return;
    sb().from('collection_series').select('pet, serie').eq('possede', true).then(({ data, error }) => {
      if (error) return setErreur(error.message);
      setPossedes(new Set((data || []).map(r => cle(r.pet, r.serie))));
    });
  }, [admin]);

  const parPet = useMemo(() => Object.fromEntries(EXTINCTS.map(p => [p, COLONNES.filter(n => possedes?.has(cle(p, n))).length])), [possedes]);
  const total = Object.values(parPet).reduce((a, b) => a + b, 0);
  const colonnes = seulement && possedes ? COLONNES.filter(n => EXTINCTS.some(p => possedes.has(cle(p, n)))) : COLONNES;

  async function basculer(pet: string, n: number) {
    if (!possedes) return;
    const k = cle(pet, n);
    const avant = possedes.has(k);
    const suivant = new Set(possedes); avant ? suivant.delete(k) : suivant.add(k);
    setPossedes(suivant); setEnvoi(e => new Set(e).add(k)); setErreur('');
    const { error } = avant
      ? await sb().from('collection_series').delete().eq('pet', pet).eq('serie', n)
      : await sb().from('collection_series').upsert({ pet, serie: n, possede: true, updated_at: new Date().toISOString() });
    setEnvoi(e => { const x = new Set(e); x.delete(k); return x; });
    if (error) { setErreur(`Pas enregistré (${pet} #${n}) : ${error.message}`); setPossedes(p => { const x = new Set(p); avant ? x.add(k) : x.delete(k); return x; }); }
  }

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
        <p className="intro">Clique sur une case pour la cocher ou la décocher : c'est enregistré tout de suite. Toi seul vois cette page.</p>

        <div className="collection-barre">
          <span className="stat" style={{ fontSize: '1.2rem' }}>{total} <span className="sous" style={{ fontFamily: 'var(--font-texte)', fontSize: '.9rem' }}>séries possédées</span></span>
          <label className="collection-filtre"><input type="checkbox" checked={seulement} onChange={e => setSeulement(e.target.checked)} /> Seulement les colonnes cochées</label>
          <span className="legende"><i className="l-top" /> #1-9 <i className="l-centaine" /> centaines <i className="l-repete" /> 111, 222…</span>
          <button className="btn petit" onClick={exporter} disabled={!possedes}>Exporter (Excel)</button>
        </div>
        {erreur && <p className="alerte err" style={{ marginBottom: 12 }}>{erreur}</p>}

        {!possedes ? <p className="vide">Chargement du tableau…</p> : (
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
                      <span>{p}<small>{parPet[p]} / {COLONNES.length}</small></span>
                    </th>
                    {colonnes.map(n => {
                      const k = cle(p, n); const ok = possedes.has(k);
                      return (
                        <td key={n} className={`t-${typeSerie(n)}`}>
                          <button type="button" className={`case ${ok ? 'oui' : ''} ${envoi.has(k) ? 'envoi' : ''}`} aria-pressed={ok} title={`${p} #${n}`} onClick={() => basculer(p, n)}>{ok ? '✓' : ''}</button>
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
