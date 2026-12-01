'use client';
import { useEffect, useState } from 'react';
import { useT, useLangue } from '@/lib/i18n';
import { sb } from '@/lib/supa';

// Classements du jeu (Top Time, Top Earners, Top Steals), recopiés chaque jour à 00h00 (heure de Paris).
type Ligne = { rang: number; joueur: string; valeur: string };
type Classement = { classement: 'temps' | 'gains' | 'vols'; lignes: Ligne[]; maj: string };
const ORDRE: { cle: Classement['classement']; icone: string; titre: 'lb.time' | 'lb.earners' | 'lb.steals' }[] = [
  { cle: 'temps', icone: '⏱️', titre: 'lb.time' },
  { cle: 'gains', icone: '💰', titre: 'lb.earners' },
  { cle: 'vols', icone: '🦹', titre: 'lb.steals' },
];
const MOI = 'Faucheuselamort';
const TROPHEES = ['🥇', '🥈', '🥉'];

export default function Leaderboard() {
  const t = useT();
  const { langue } = useLangue();
  const [donnees, setDonnees] = useState<Classement[] | null>(null);
  const [erreur, setErreur] = useState(false);
  const [q, setQ] = useState('');

  useEffect(() => {
    Promise.resolve(sb().from('leaderboard').select('classement, lignes, maj')).then(({ data, error }) => {
      if (error) setErreur(true); else setDonnees((data || []) as Classement[]);
    });
  }, []);

  const maj = donnees?.reduce<string | null>((m, c) => (!m || c.maj > m ? c.maj : m), null);
  const recherche = q.trim().toLowerCase();

  return (
    <section className="section">
      <div className="conteneur">
        <h1>🏆 {t('lb.title')}</h1>
        <p className="sous">{t('lb.lead')}</p>
        <div className="lb-barre">
          <span className="pastille-maj">🕛 {t('lb.daily')}{maj && <> · {t('lb.last')} {new Date(maj).toLocaleString(langue === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Paris' })}</>}</span>
          <input type="text" value={q} onChange={e => setQ(e.target.value)} placeholder={t('lb.search')} />
        </div>
        {erreur && <p className="vide">{t('lb.error')}</p>}
        {!donnees && !erreur && <p className="sous">…</p>}
        <div className="lb-grille">
          {ORDRE.map(o => {
            const c = donnees?.find(x => x.classement === o.cle);
            if (!c) return null;
            const lignes = recherche ? c.lignes.filter(l => l.joueur.toLowerCase().includes(recherche)) : c.lignes;
            return (
              <div key={o.cle} className="lb-panneau">
                <h2>{o.icone} {t(o.titre)}</h2>
                <ol className="lb-liste">
                  {lignes.map(l => (
                    <li key={l.rang} className={`${l.rang <= 3 ? `podium p${l.rang}` : ''} ${l.joueur === MOI ? 'moi' : ''}`}>
                      <span className="lb-rang">{TROPHEES[l.rang - 1] || l.rang}</span>
                      <span className="lb-joueur">{l.joueur}{l.joueur === MOI && ' 👑'}</span>
                      <span className="lb-valeur">{l.valeur}</span>
                    </li>
                  ))}
                  {!lignes.length && <li className="sous">{t('wiki.noResult')}</li>}
                </ol>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
