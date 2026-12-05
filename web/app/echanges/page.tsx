'use client';
// Bourse d'échanges : chaque joueur connecté avec Discord publie jusqu'à 5 trades.
// Les autres peuvent les accepter ; le bot Discord prévient alors les deux joueurs en message privé.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useT, useLangue } from '@/lib/i18n';
import { OngletsTrade } from '@/components/Nav';
import { sb, connexion } from '@/lib/supa';
import { useUtilisateur } from '@/components/Compte';
import { CartePet, Editeur, nouvelleLigne } from '@/components/PetEditeur';
import { valeurLigne, formater, verdict, type Ligne } from '@/lib/valeur';

const MAX_TRADES = 5;
const MAX_PETS = 4; // comme en jeu : 4 pets maximum par côté
type Offre = {
  id: string; auteur: string; auteur_nom: string | null; auteur_avatar: string | null; auteur_roblox: string | null;
  donne: Omit<Ligne, 'id'>[]; veut: Omit<Ligne, 'id'>[]; note: string | null;
  statut: 'ouvert' | 'accepte' | 'annule'; accepteur: string | null; accepteur_nom: string | null; accepteur_roblox: string | null;
  accepte_le: string | null; created_at: string;
};
const avecId = (ls: Omit<Ligne, 'id'>[]): Ligne[] => ls.map((l, k) => ({ ...nouvelleLigne(), ...l, id: `x${k}` }));
const total = (ls: Omit<Ligne, 'id'>[]) => ls.reduce((s, l) => s + (valeurLigne({ ...nouvelleLigne(), ...l }).valeur ?? 0), 0);
const sansId = (ls: Ligne[]) => ls.map(({ id, ...r }) => r);
const CLE_ROBLOX = 'fae-roblox';

// Lien d'invitation du serveur Discord (créé et publié par le bot)
function useInvitation() {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    Promise.resolve(sb().from('fae_etat').select('valeur').eq('cle', 'invite_serveur').maybeSingle())
      .then(({ data }) => setUrl((data?.valeur as { url?: string } | null)?.url || null));
  }, []);
  return url;
}

// Bandeau « rejoins le serveur » avec le bouton d'invitation
function Rejoindre({ invite, texte }: { invite: string | null; texte: string }) {
  const t = useT();
  return (
    <div className="carte ech-rejoindre">
      <p style={{ margin: 0 }}>🔒 {texte}</p>
      {invite ? <a className="btn principal" href={invite} target="_blank" rel="noreferrer">{t('ech.joinBtn')}</a> : <span className="sous">{t('ech.noInvite')}</span>}
    </div>
  );
}

export default function Echanges() {
  const t = useT();
  const user = useUtilisateur();
  const [offres, setOffres] = useState<Offre[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [creation, setCreation] = useState(false);
  const [accepter, setAccepter] = useState<Offre | null>(null);
  const [filtre, setFiltre] = useState('');
  const invite = useInvitation();
  // null = on ne sait pas encore ; false = pas sur le serveur Discord (ni publier ni accepter)
  const [membre, setMembre] = useState<boolean | null>(null);
  useEffect(() => {
    if (!user) return;
    const verifier = () => Promise.resolve(sb().rpc('suis_membre')).then(({ data, error }) => setMembre(error ? null : !!data));
    verifier();
    window.addEventListener('focus', verifier); // il revient sur l'onglet après avoir rejoint le serveur
    return () => window.removeEventListener('focus', verifier);
  }, [user]);

  const charger = useCallback(async () => {
    const { data, error } = await sb().from('trade_offres').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) setErreur(t('ech.loadError')); else { setErreur(null); setOffres(data as Offre[]); }
  }, [t]);
  useEffect(() => { if (user !== undefined) charger(); }, [user, charger]);
  useEffect(() => { const id = setInterval(charger, 30_000); return () => clearInterval(id); }, [charger]);

  const moi = user?.id;
  const miens = (offres || []).filter(o => o.auteur === moi && o.statut !== 'annule');
  const ouverts = miens.filter(o => o.statut === 'ouvert').length;
  const acceptesParMoi = (offres || []).filter(o => o.accepteur === moi && o.statut === 'accepte');
  const q = filtre.trim().toLowerCase();
  const autres = (offres || []).filter(o => o.statut === 'ouvert' && o.auteur !== moi)
    .filter(o => !q || [...o.donne, ...o.veut].some(l => (l.pet || '').toLowerCase().includes(q)) || (o.auteur_nom || '').toLowerCase().includes(q));

  const annuler = async (o: Offre) => {
    if (!confirm(t('ech.cancelConfirm'))) return;
    const { error } = await sb().rpc('annuler_trade', { p_id: o.id });
    if (error) alert(error.message); else charger();
  };

  return (
    <section className="section">
      <div className="conteneur">
        <OngletsTrade />
        <div className="etiquette">fae://trades</div>
        <h1>🤝 {t('ech.title')}</h1>
        <p className="intro">{t('ech.lead')}</p>

        {user === null && (
          <div className="carte ech-connexion">
            <p style={{ margin: 0 }}>{t('ech.loginLead')}</p>
            <button className="btn principal" onClick={() => connexion('/echanges/')}>{t('ech.login')}</button>
          </div>
        )}

        {user && membre === false && <Rejoindre invite={invite} texte={t('ech.joinToPost')} />}

        {user && (
          <div className="ech-mes">
            <div className="ech-entete">
              <h2>{t('ech.mine')} <span className="sous">({ouverts}/{MAX_TRADES})</span></h2>
              <button className="btn principal" disabled={ouverts >= MAX_TRADES || membre === false} onClick={() => setCreation(true)}>+ {t('ech.new')}</button>
            </div>
            {ouverts >= MAX_TRADES && <p className="sous">{t('ech.max')}</p>}
            {miens.length || acceptesParMoi.length ? (
              <div className="ech-grille">
                {miens.map(o => <CarteOffre key={o.id} o={o} vue="auteur" onAnnuler={() => annuler(o)} />)}
                {acceptesParMoi.map(o => <CarteOffre key={o.id} o={o} vue="accepteur" />)}
              </div>
            ) : <p className="vide">{t('ech.noneMine')}</p>}
          </div>
        )}

        <div className="ech-entete" style={{ marginTop: 30 }}>
          <h2>{t('ech.open')} {offres && <span className="sous">({autres.length})</span>}</h2>
          <input type="text" value={filtre} onChange={e => setFiltre(e.target.value)} placeholder={t('ech.search')} style={{ maxWidth: 260 }} />
        </div>
        {erreur && <p className="vide">{erreur}</p>}
        {!offres && !erreur && <p className="sous">…</p>}
        {offres && !autres.length && <p className="vide">{t('ech.noneOpen')}</p>}
        <div className="ech-grille">
          {autres.map(o => <CarteOffre key={o.id} o={o} vue="visiteur" onAccepter={() => (user ? setAccepter(o) : connexion('/echanges/'))} connecte={!!user} />)}
        </div>
      </div>

      {creation && <Creation onFermer={() => setCreation(false)} onPublie={() => { setCreation(false); charger(); }} />}
      {accepter && <Accepter o={accepter} invite={invite} onFermer={() => setAccepter(null)} onFini={() => { setAccepter(null); charger(); }} />}
    </section>
  );
}

function Personne({ nom, avatar, roblox }: { nom: string | null; avatar?: string | null; roblox?: string | null }) {
  return (
    <div className="ech-personne">
      {avatar ? <img src={avatar} alt="" className="avatar" /> : <span className="avatar" />}
      <div><strong>{nom || 'Discord'}</strong>{roblox && <div className="sous">Roblox : {roblox}</div>}</div>
    </div>
  );
}

// Une offre : ce que l'auteur donne ⇄ ce qu'il veut. Le visiteur voit le verdict de SON point de vue.
function CarteOffre({ o, vue, onAnnuler, onAccepter, connecte }: { o: Offre; vue: 'auteur' | 'accepteur' | 'visiteur'; onAnnuler?: () => void; onAccepter?: () => void; connecte?: boolean }) {
  const t = useT();
  const td = total(o.donne), tv = total(o.veut);
  // Pour l'accepteur : il donne « veut » et reçoit « donne »
  const v = vue === 'auteur' ? verdict(td, tv) : verdict(tv, td);
  return (
    <article className={`fenetre-trade ech-offre ${o.statut}`}>
      <div className="ech-offre-haut">
        <Personne nom={o.auteur_nom} avatar={o.auteur_avatar} roblox={o.auteur_roblox} />
        <span className="sous">{new Date(o.created_at).toLocaleDateString()}</span>
      </div>
      <div className="ech-cotes">
        <Cote titre={vue === 'auteur' ? t('ech.iGive') : t('ech.theyGive')} lignes={o.donne} valeur={td} />
        <span className="ech-fleche" aria-hidden>⇄</span>
        <Cote titre={vue === 'auteur' ? t('ech.iWant') : t('ech.theyWant')} lignes={o.veut} valeur={tv} />
      </div>
      {o.note && <p className="ech-note">💬 {o.note}</p>}
      <div className="ech-offre-bas">
        {o.statut === 'ouvert' && v && <span className={`ech-verdict ${v}`}>{vue === 'auteur' ? t('ech.forYou') : t('ech.ifAccept')} {v === 'gagne' ? t('trade.win') : v === 'perd' ? t('trade.lose') : t('trade.fair')}</span>}
        {o.statut === 'accepte' && (
          <span className="ech-accepte">✅ {vue === 'auteur'
            ? t('ech.acceptedBy', { n: o.accepteur_nom || 'Discord' }) + (o.accepteur_roblox ? ` · Roblox : ${o.accepteur_roblox}` : '')
            : t('ech.youAccepted')}</span>
        )}
        {vue === 'auteur' && o.statut === 'ouvert' && <button className="btn petit" onClick={onAnnuler}>{t('ech.cancel')}</button>}
        {vue === 'visiteur' && <button className="btn petit principal" onClick={onAccepter}>{connecte ? t('ech.accept') : t('ech.loginToAccept')}</button>}
      </div>
    </article>
  );
}

function Cote({ titre, lignes, valeur }: { titre: string; lignes: Omit<Ligne, 'id'>[]; valeur: number }) {
  const t = useT();
  return (
    <div className="ech-cote">
      <div className="joueur-nom">{titre}</div>
      <div className="joueur-valeur">{formater(valeur)}{t('trade.perSec')}</div>
      <div className="cases ech-cases">{avecId(lignes).map(l => <CartePet key={l.id} l={l} />)}</div>
    </div>
  );
}

// Fenêtre de création : même principe que le Trade (cases « + » et choix des pets)
function Creation({ onFermer, onPublie }: { onFermer: () => void; onPublie: () => void }) {
  const t = useT();
  const { langue } = useLangue();
  const [donne, setDonne] = useState<Ligne[]>([]);
  const [veut, setVeut] = useState<Ligne[]>([]);
  const [roblox, setRoblox] = useState('');
  const [note, setNote] = useState('');
  const [edition, setEdition] = useState<{ cote: 'donne' | 'veut'; id: string | null } | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { try { setRoblox(localStorage.getItem(CLE_ROBLOX) || ''); } catch { } }, []);
  useEffect(() => {
    const html = document.documentElement, avant = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => { html.style.overflow = avant; };
  }, []);

  const listes = { donne, veut };
  const setters = { donne: setDonne, veut: setVeut };
  const ligneEditee = edition?.id ? listes[edition.cote].find(l => l.id === edition.id) || null : null;
  const v = useMemo(() => verdict(total(sansId(donne)), total(sansId(veut))), [donne, veut]);
  const pret = donne.length > 0 && veut.length > 0 && donne.every(l => l.pet) && veut.every(l => l.pet);

  const publier = async () => {
    setEnvoi(true); setErr(null);
    try { localStorage.setItem(CLE_ROBLOX, roblox.trim()); } catch { }
    const { error } = await sb().from('trade_offres').insert({ donne: sansId(donne), veut: sansId(veut), auteur_roblox: roblox.trim() || null, note: note.trim() || null, auteur_langue: langue });
    setEnvoi(false);
    if (error) setErr(/NOT_MEMBER/.test(error.message) ? t('ech.joinToPost') : /Maximum/.test(error.message) ? t('ech.max') : error.message); else onPublie();
  };

  const colonne = (cote: 'donne' | 'veut', titre: string) => (
    <div className="joueur">
      <div className="joueur-nom">{titre}</div>
      <div className="joueur-valeur">{formater(total(sansId(listes[cote])))}{t('trade.perSec')}</div>
      <div className="cases">
        {Array.from({ length: Math.min(MAX_PETS, Math.max(4, listes[cote].length + 1 + ((listes[cote].length + 1) % 2))) }, (_, k) => {
          const l = listes[cote][k];
          if (l) return <CartePet key={l.id} l={l} onClick={() => setEdition({ cote, id: l.id })} />;
          if (k === listes[cote].length) return <button key={k} className="case-vide plus" onClick={() => setEdition({ cote, id: null })} aria-label={t('trade.addPet')}>+</button>;
          return <div key={k} className="case-vide" />;
        })}
      </div>
    </div>
  );

  return (
    <div className="modale-fond" onClick={e => { if (e.target === e.currentTarget) onFermer(); }}>
      <div className="modale fenetre-trade ech-creation">
        <div className="fenetre-titre">
          <span className="fenetre-icone">🤝</span>
          <h1>{t('ech.new')}</h1>
          <button className="fenetre-x" onClick={onFermer} aria-label="✕">✕</button>
        </div>
        <div className="modale-corps">
          <div className="fenetre-corps" style={{ padding: 0 }}>
            {colonne('donne', t('ech.iGive'))}
            <div className="fleches" aria-hidden="true"><span className="f1">➜</span><span className="f2">➜</span></div>
            {colonne('veut', t('ech.iWant'))}
          </div>
          <div className="ech-champs">
            <label className="champ"><span className="lbl-mini">{t('ech.roblox')}</span>
              <input type="text" maxLength={40} value={roblox} onChange={e => setRoblox(e.target.value)} placeholder="Hacker" /></label>
            <label className="champ"><span className="lbl-mini">{t('ech.note')}</span>
              <input type="text" maxLength={200} value={note} onChange={e => setNote(e.target.value)} placeholder={t('ech.notePh')} /></label>
          </div>
          {v && <p className={`ech-verdict ${v}`} style={{ margin: '12px 0 0' }}>{t('ech.forYou')} {v === 'gagne' ? t('trade.win') : v === 'perd' ? t('trade.lose') : t('trade.fair')}</p>}
          {err && <p style={{ color: '#ffb4b6' }}>{err}</p>}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
            <button className="btn" onClick={onFermer}>{t('ech.close')}</button>
            <button className="btn principal" disabled={!pret || envoi} onClick={publier}>{envoi ? '…' : t('ech.publish')}</button>
          </div>
        </div>
      </div>
      {edition && (
        <Editeur
          initiale={ligneEditee}
          onFermer={() => setEdition(null)}
          onValider={l => { setters[edition.cote](ls => ls.some(x => x.id === l.id) ? ls.map(x => (x.id === l.id ? l : x)) : [...ls, l]); setEdition(null); }}
          onSupprimer={ligneEditee ? () => { setters[edition.cote](ls => ls.filter(x => x.id !== ligneEditee.id)); setEdition(null); } : undefined}
        />
      )}
    </div>
  );
}

// Confirmation avant d'accepter : on demande le pseudo Roblox pour que l'autre te retrouve en jeu
function Accepter({ o, invite, onFermer, onFini }: { o: Offre; invite: string | null; onFermer: () => void; onFini: () => void }) {
  const t = useT();
  const { langue } = useLangue();
  const [roblox, setRoblox] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fait, setFait] = useState(false);
  const [pasMembre, setPasMembre] = useState(false);
  useEffect(() => { try { setRoblox(localStorage.getItem(CLE_ROBLOX) || ''); } catch { } }, []);
  const valider = async () => {
    setEnvoi(true); setErr(null);
    try { localStorage.setItem(CLE_ROBLOX, roblox.trim()); } catch { }
    const { error } = await sb().rpc('accepter_trade', { p_id: o.id, p_roblox: roblox.trim() || null, p_langue: langue });
    setEnvoi(false);
    setPasMembre(false);
    if (!error) return setFait(true);
    // Pas sur le serveur : le trade n'est PAS accepté ; il faut rejoindre puis ré-accepter
    if (/AUTHOR_NOT_MEMBER/.test(error.message)) setErr(t('ech.authorLeft'));
    else if (/NOT_MEMBER/.test(error.message)) setPasMembre(true);
    else setErr(/plus disponible/.test(error.message) ? t('ech.gone') : error.message);
  };
  return (
    <div className="modale-fond" onClick={e => { if (e.target === e.currentTarget) (fait ? onFini : onFermer)(); }}>
      <div className="modale fenetre-trade" style={{ maxWidth: 480 }}>
        <div className="fenetre-titre"><span className="fenetre-icone">✅</span><h1>{t('ech.accept')}</h1></div>
        <div className="modale-corps">
          {fait ? (
            <>
              <p>{t('ech.done', { n: o.auteur_nom || 'Discord' })}</p>
              <div style={{ textAlign: 'right' }}><button className="btn principal" onClick={onFini}>OK</button></div>
            </>
          ) : (
            <>
              <p>{t('ech.acceptLead', { n: o.auteur_nom || 'Discord' })}</p>
              <label className="champ"><span className="lbl-mini">{t('ech.roblox')}</span>
                <input type="text" maxLength={40} value={roblox} onChange={e => setRoblox(e.target.value)} placeholder="Hacker" autoFocus /></label>
              {err && <p style={{ color: '#ffb4b6' }}>{err}</p>}
              {pasMembre && <Rejoindre invite={invite} texte={t('ech.joinToAccept')} />}
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
                <button className="btn" onClick={onFermer}>{t('ech.close')}</button>
                <button className="btn principal" disabled={envoi} onClick={valider}>{envoi ? '…' : pasMembre ? t('ech.acceptAgain') : t('ech.confirm')}</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
