'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { sb, connexion } from '@/lib/supa';
import { MODULES, defautsModule, trouverModule } from '@/lib/modules';
import { useUtilisateur } from './Compte';
import Cote from './Cote';
import Formulaire, { BoutonAction, Ctx } from './Formulaire';
import PublierTickets from './PublierTickets';
import SaisieFae from './SaisieFae';
import EnvoyerMessage from './EnvoyerMessage';
import CommandesBot from './CommandesBot';

type BotGuild = { guild_id: string; nom: string; icone: string | null; membres: number; salons: Ctx['salons']; categories: Ctx['categories']; roles: Ctx['roles'] };
type Conf = Record<string, Record<string, unknown>>;

const estActif = (id: string, v: Record<string, unknown>) =>
  id === 'general' || id === 'giveaways' ? true : id === 'rolesBoutons' ? ((v.panneaux as unknown[]) || []).length > 0 : !!v.actif;

function Boite({ children }: { children: React.ReactNode }) {
  return <section className="section"><div className="conteneur" style={{ maxWidth: 640 }}><div className="carte" style={{ display: 'grid', gap: 14 }}>{children}</div></div></section>;
}

export default function DashboardApp() {
  const user = useUtilisateur();
  const q = useSearchParams();
  const g = q.get('g') || '';
  const vue = q.get('v') || 'accueil';
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [guilds, setGuilds] = useState<BotGuild[] | null>(null);
  const [conf, setConf] = useState<Conf | null>(null);

  useEffect(() => {
    if (!user) return;
    sb().rpc('est_admin').then(({ data }) => setAdmin(data === true));
  }, [user]);

  useEffect(() => {
    if (!admin) return;
    sb().from('bot_guilds').select('*').eq('present', true).order('nom').then(({ data }) => setGuilds((data || []) as BotGuild[]));
  }, [admin]);

  const chargerConf = useCallback(async () => {
    if (!g) return;
    const { data } = await sb().from('guild_config').select('modules').eq('guild_id', g).maybeSingle();
    const enr = (data?.modules || {}) as Conf;
    setConf(Object.fromEntries(MODULES.map(m => [m.id, { ...defautsModule(m.id), ...(enr[m.id] || {}) }])));
  }, [g]);
  useEffect(() => { setConf(null); chargerConf(); }, [chargerConf, vue]);

  if (user === undefined) return <Boite><p className="vide">Chargement…</p></Boite>;
  if (!user) return (
    <Boite>
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>Dashboard du bot</h1>
      <p className="sous" style={{ margin: 0 }}>Connecte-toi avec Discord pour régler le bot de ton serveur.</p>
      <button className="btn discord" onClick={() => connexion()}>Connexion avec Discord</button>
    </Boite>
  );
  const did = (user.user_metadata?.provider_id || user.user_metadata?.sub || '?') as string;
  if (admin === null || (admin && guilds === null)) return <Boite><p className="vide">Chargement…</p></Boite>;
  if (!admin) return (
    <Boite>
      <h1 style={{ fontSize: '1.4rem', margin: 0 }}>Accès réservé</h1>
      <p style={{ margin: 0 }}>Ton compte Discord (<code>{did}</code>) n'a pas encore accès au dashboard.</p>
      <p className="sous" style={{ margin: 0 }}>Un admin peut te l'ouvrir avec <code>/dashboard ajouter</code> sur Discord. Le propriétaire du bot a accès automatiquement dès que le bot démarre.</p>
    </Boite>
  );

  const liste = guilds!;
  if (!g || !liste.some(x => x.guild_id === g)) return (
    <section className="section"><div className="conteneur">
      <h1 style={{ fontSize: '2rem' }}>Salut {user.user_metadata?.full_name || user.user_metadata?.name || ''} 👋</h1>
      <p className="intro">Choisis un serveur.</p>
      {liste.length === 0 ? <p className="alerte">Le bot n'est sur aucun serveur pour l'instant (ou il n'a pas encore démarré). <Link href="/invite/" style={{ color: 'var(--jaune)' }}>Ajouter le bot</Link></p> : (
        <div className="grille g3">
          {liste.map(x => (
            <div key={x.guild_id} className="carte" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {x.icone ? <img className="icone-serveur" src={x.icone} alt="" style={{ width: 48, height: 48, borderRadius: 14 }} /> : <span className="icone-serveur" style={{ width: 48, height: 48, borderRadius: 14 }}>{x.nom.slice(0, 2)}</span>}
              <div style={{ minWidth: 0, flex: 1 }}><strong style={{ display: 'block' }}>{x.nom}</strong><span className="sous">{x.membres.toLocaleString('fr-FR')} membres</span></div>
              <Link className="btn petit principal" href={`/dashboard/?g=${x.guild_id}`}>Gérer</Link>
            </div>
          ))}
        </div>
      )}
    </div></section>
  );

  const guild = liste.find(x => x.guild_id === g)!;
  const ctx: Ctx = { guildId: g, moi: { id: did, nom: String(user.user_metadata?.full_name || user.user_metadata?.name || did) }, salons: guild.salons, categories: guild.categories, roles: guild.roles };
  const base = `/dashboard/?g=${g}`;
  const liens = [
    { href: `${base}&v=accueil`, label: 'Vue d\'ensemble', emoji: '🏠', groupe: '', id: 'accueil' },
    { href: `${base}&v=sanctions`, label: 'Sanctions', emoji: '📋', groupe: '', id: 'sanctions' },
    { href: `${base}&v=messages`, label: 'Envoyer un message', emoji: '✉️', groupe: '', id: 'messages' },
    { href: `${base}&v=commandes`, label: 'Commandes du bot', emoji: '⌨️', groupe: '', id: 'commandes' },
    ...MODULES.map(m => ({ href: `${base}&v=${m.id}`, label: m.nom, emoji: m.emoji, groupe: m.groupe, id: m.id, actif: m.id === 'general' || !conf ? undefined : estActif(m.id, conf[m.id]) })),
  ];

  let contenu: React.ReactNode = <p className="vide">Chargement…</p>;
  const mod = trouverModule(vue);
  if (vue === 'sanctions') contenu = <Sanctions g={g} />;
  else if (vue === 'commandes') contenu = <><CommandesBot /><p style={{ marginTop: 16 }}><Link className="btn" href="/invite/">Ajouter le bot sur un autre serveur</Link></p></>;
  else if (vue === 'messages') contenu = <><Titre emoji="✉️" titre="Envoyer un message" sous="Annonces, règlement, embeds : le bot le publie pour toi." /><EnvoyerMessage ctx={ctx} /></>;
  else if (mod && conf) {
    let extra: React.ReactNode = null;
    if (mod.id === 'verification') extra = <div className="carte"><h3>Message de vérification</h3><p className="sous">Publie le message avec le bouton dans le salon choisi (après avoir enregistré).</p><BoutonAction ctx={ctx} type="publier_verification" payload={{}} label="Publier sur Discord" /></div>;
    if (mod.id === 'tickets') extra = <PublierTickets ctx={ctx} />;
    if (mod.id === 'fae') extra = <SaisieFae ctx={ctx} />;
    contenu = <><Titre emoji={mod.emoji} titre={mod.nom} sous={mod.description} /><Formulaire key={mod.id} module={mod.id} nom={mod.nom} champs={mod.champs} initial={conf[mod.id]} ctx={ctx} extra={extra} /></>;
  } else if (conf) contenu = <Accueil g={g} guild={guild} conf={conf} base={base} />;

  return (
    <div className="conteneur dash">
      <Cote serveur={{ nom: guild.nom, icone: guild.icone }} liens={liens} actuel={vue} />
      <div style={{ minWidth: 0 }}>{contenu}</div>
    </div>
  );
}

function Titre({ emoji, titre, sous }: { emoji: string; titre: string; sous: string }) {
  return <div className="titre-page"><span className="emoji">{emoji}</span><div><h1>{titre}</h1><p>{sous}</p></div></div>;
}

function Accueil({ g, guild, conf, base }: { g: string; guild: BotGuild; conf: Conf; base: string }) {
  const [s, setS] = useState<{ sanctions: number; tickets: number; giveaways: number; journal: { id: number; action: string; user_tag: string; created_at: string }[] } | null>(null);
  useEffect(() => {
    const c = (t: string) => sb().from(t).select('id', { count: 'exact', head: true }).eq('guild_id', g);
    Promise.all([
      c('sanctions').gte('created_at', new Date(Date.now() - 7 * 864e5).toISOString()),
      c('tickets').eq('statut', 'ouvert'),
      c('giveaways').eq('termine', false),
      sb().from('journal_dashboard').select('*').eq('guild_id', g).order('created_at', { ascending: false }).limit(8),
    ]).then(([a, b, d, j]) => setS({ sanctions: a.count || 0, tickets: b.count || 0, giveaways: d.count || 0, journal: j.data || [] }));
  }, [g]);
  const stats = [['Membres', guild.membres.toLocaleString('fr-FR')], ['Sanctions (7 j)', s?.sanctions ?? '…'], ['Tickets ouverts', s?.tickets ?? '…'], ['Giveaways en cours', s?.giveaways ?? '…']];
  return (
    <>
      <Titre emoji="🏠" titre={guild.nom} sous="Vue d'ensemble du serveur et des modules." />
      <div className="grille g4" style={{ marginBottom: 20 }}>{stats.map(([l, v]) => <div key={l} className="carte"><div className="sous">{l}</div><div className="stat">{v}</div></div>)}</div>
      <h2 style={{ fontSize: '1.2rem', margin: '26px 0 12px' }}>Modules</h2>
      <div className="grille g3">
        {MODULES.filter(m => m.id !== 'general').map(m => {
          const on = estActif(m.id, conf[m.id]);
          return (
            <Link key={m.id} href={`${base}&v=${m.id}`} className="carte" style={{ display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: '1.4rem' }}>{m.emoji}</span><strong>{m.nom}</strong>
                <span className="pastille" style={{ marginLeft: 'auto', background: on ? '#1f3a2c' : '#2d271d', color: on ? 'var(--vert)' : 'var(--doux)' }}>{on ? 'Activé' : 'Désactivé'}</span>
              </div>
              <span className="sous">{m.description}</span>
            </Link>
          );
        })}
      </div>
      <h2 style={{ fontSize: '1.2rem', margin: '26px 0 12px' }}>Dernières modifications</h2>
      <div className="carte">
        {s?.journal.length ? (
          <table className="tableau"><tbody>{s.journal.map(j => <tr key={j.id}><td>{j.action}</td><td className="sous">{j.user_tag}</td><td className="sous" style={{ textAlign: 'right' }}>{new Date(j.created_at).toLocaleString('fr-FR')}</td></tr>)}</tbody></table>
        ) : <p className="vide" style={{ margin: 0 }}>Aucune modification pour l'instant.</p>}
      </div>
    </>
  );
}

const COULEURS: Record<string, string> = { warn: '#a37b16', timeout: '#5b5bd6', untimeout: '#3d6b55', kick: '#b4571b', ban: '#b3343a', unban: '#3d6b55', automod: '#6b6250' };
const duree = (ms: number | null) => { if (!ms) return ''; const m = Math.round(ms / 6e4); return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} j`; };
type Sanction = { id: number; type: string; user_id: string; user_tag: string | null; raison: string | null; moderateur_id: string | null; duree_ms: number | null; created_at: string };

function Sanctions({ g }: { g: string }) {
  const [filtre, setFiltre] = useState({ q: '', type: '' });
  const [data, setData] = useState<Sanction[] | null>(null);
  const charger = useCallback(async () => {
    let r = sb().from('sanctions').select('*').eq('guild_id', g).order('created_at', { ascending: false }).limit(100);
    if (/^\d+$/.test(filtre.q)) r = r.eq('user_id', filtre.q);
    else if (filtre.q) r = r.ilike('user_tag', `%${filtre.q.replace(/[%_]/g, '')}%`);
    if (filtre.type) r = r.eq('type', filtre.type);
    const { data } = await r;
    setData((data || []) as Sanction[]);
  }, [g, filtre]);
  useEffect(() => { charger(); }, [g]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Titre emoji="📋" titre="Sanctions" sous="Les 100 dernières sanctions (commandes et automod)." />
      <form className="carte" style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }} onSubmit={e => { e.preventDefault(); charger(); }}>
        <input type="text" value={filtre.q} onChange={e => setFiltre(f => ({ ...f, q: e.target.value }))} placeholder="Pseudo ou ID du membre" style={{ flex: 1, minWidth: 200 }} />
        <select value={filtre.type} onChange={e => setFiltre(f => ({ ...f, type: e.target.value }))} style={{ width: 180 }}>
          <option value="">Tous les types</option>{Object.keys(COULEURS).map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <button className="btn principal" type="submit">Filtrer</button>
      </form>
      <div className="carte" style={{ overflowX: 'auto' }}>
        {data === null ? <p className="vide" style={{ margin: 0 }}>Chargement…</p> : data.length ? (
          <table className="tableau">
            <thead><tr><th>#</th><th>Type</th><th>Membre</th><th>Raison</th><th>Date</th></tr></thead>
            <tbody>{data.map(s => (
              <tr key={s.id}>
                <td className="sous">{s.id}</td>
                <td><span className="pastille" style={{ background: COULEURS[s.type] || '#444', color: 'white' }}>{s.type}</span> <span className="sous">{duree(s.duree_ms)}</span></td>
                <td>{s.user_tag || s.user_id}<div className="sous" style={{ fontSize: '.78rem' }}>{s.user_id}</div></td>
                <td>{s.raison || '—'}<div className="sous" style={{ fontSize: '.78rem' }}>{s.moderateur_id ? `par ${s.moderateur_id}` : 'Automod'}</div></td>
                <td className="sous" style={{ whiteSpace: 'nowrap' }}>{new Date(s.created_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td>
              </tr>
            ))}</tbody>
          </table>
        ) : <p className="vide" style={{ margin: 0 }}>Aucune sanction.</p>}
      </div>
    </>
  );
}
