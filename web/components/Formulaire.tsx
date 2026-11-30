'use client';
import { useMemo, useState } from 'react';
import { nettoyer, type Champ } from '@/lib/modules';
import { sb } from '@/lib/supa';

export type Ctx = {
  guildId: string;
  moi: { id: string; nom: string };
  salons: { id: string; nom: string; parent: string | null }[];
  categories: { id: string; nom: string }[];
  roles: { id: string; nom: string; couleur: string; gerable: boolean }[];
};
type Valeurs = Record<string, unknown>;

// ---------- Champs ----------
function Interrupteur({ label, valeur, onChange }: { label: string; valeur: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className="interrupteur" role="switch" aria-checked={valeur} onClick={() => onChange(!valeur)}>
      <span style={{ fontWeight: 600, textAlign: 'left' }}>{label}</span><span className="rail" />
    </button>
  );
}

function SelectSalon({ valeur, onChange, ctx, categorie }: { valeur: string; onChange: (v: string) => void; ctx: Ctx; categorie?: boolean }) {
  if (categorie) return (
    <select value={valeur || ''} onChange={e => onChange(e.target.value)}>
      <option value="">— Aucune —</option>
      {ctx.categories.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
    </select>
  );
  const groupes = new Map<string, Ctx['salons']>();
  for (const s of ctx.salons) { const k = s.parent || 'Sans catégorie'; groupes.set(k, [...(groupes.get(k) || []), s]); }
  return (
    <select value={valeur || ''} onChange={e => onChange(e.target.value)}>
      <option value="">— Aucun —</option>
      {[...groupes].map(([g, ss]) => <optgroup key={g} label={g}>{ss.map(s => <option key={s.id} value={s.id}># {s.nom}</option>)}</optgroup>)}
      {valeur && !ctx.salons.some(s => s.id === valeur) ? <option value={valeur}>Salon supprimé ({valeur})</option> : null}
    </select>
  );
}

function SelectRole({ valeur, onChange, ctx, exclure = [] }: { valeur: string; onChange: (v: string) => void; ctx: Ctx; exclure?: string[] }) {
  return (
    <select value={valeur || ''} onChange={e => onChange(e.target.value)}>
      <option value="">— Aucun —</option>
      {ctx.roles.filter(r => !exclure.includes(r.id) || r.id === valeur).map(r => <option key={r.id} value={r.id}>@{r.nom}{r.gerable ? '' : ' (au-dessus du bot)'}</option>)}
      {valeur && !ctx.roles.some(r => r.id === valeur) ? <option value={valeur}>Rôle supprimé</option> : null}
    </select>
  );
}

function Multi({ valeur, onChange, ctx, type }: { valeur: string[]; onChange: (v: string[]) => void; ctx: Ctx; type: 'roles' | 'salons' }) {
  const liste = valeur || [];
  const nom = (id: string) => (type === 'roles' ? ctx.roles.find(r => r.id === id) : ctx.salons.find(s => s.id === id));
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {liste.length > 0 && (
        <div className="puces">
          {liste.map(id => {
            const o = nom(id) as { nom: string; couleur?: string } | undefined;
            return (
              <span key={id} className="puce">
                {type === 'roles' ? <span className="pastille-role" style={{ background: o?.couleur && o.couleur !== '#000000' ? o.couleur : '#8a7f6a' }} /> : '#'}
                {o?.nom || 'supprimé'}
                <button type="button" aria-label="Retirer" onClick={() => onChange(liste.filter(x => x !== id))}>×</button>
              </span>
            );
          })}
        </div>
      )}
      {type === 'roles'
        ? <SelectRole valeur="" ctx={ctx} exclure={liste} onChange={v => v && onChange([...liste, v])} />
        : <SelectSalon valeur="" ctx={{ ...ctx, salons: ctx.salons.filter(s => !liste.includes(s.id)) }} onChange={v => v && onChange([...liste, v])} />}
    </div>
  );
}

export function ChampEdit({ champ, valeur, onChange, ctx }: { champ: Champ; valeur: unknown; onChange: (v: unknown) => void; ctx: Ctx }) {
  if (champ.type === 'interrupteur') return <Interrupteur label={champ.label} valeur={!!valeur} onChange={onChange} />;
  let input: React.ReactNode;
  switch (champ.type) {
    case 'nombre': input = <input type="number" min={champ.min} max={champ.max} value={valeur as number ?? ''} onChange={e => onChange(e.target.value === '' ? '' : Number(e.target.value))} />; break;
    case 'texte': input = <input type="text" maxLength={champ.max} value={String(valeur ?? '')} onChange={e => onChange(e.target.value)} />; break;
    case 'textarea': input = <textarea maxLength={champ.max} value={String(valeur ?? '')} onChange={e => onChange(e.target.value)} />; break;
    case 'couleur': input = <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="color" value={String(valeur || '#F5B82E')} onChange={e => onChange(e.target.value)} /><code>{String(valeur || '')}</code></div>; break;
    case 'salon': input = <SelectSalon valeur={String(valeur || '')} onChange={onChange} ctx={ctx} />; break;
    case 'categorie': input = <SelectSalon valeur={String(valeur || '')} onChange={onChange} ctx={ctx} categorie />; break;
    case 'role': input = <SelectRole valeur={String(valeur || '')} onChange={onChange} ctx={ctx} />; break;
    case 'roles': case 'salons': input = <Multi valeur={(valeur as string[]) || []} onChange={onChange} ctx={ctx} type={champ.type} />; break;
    case 'liste': input = <textarea value={Array.isArray(valeur) ? valeur.join('\n') : String(valeur ?? '')} onChange={e => onChange(e.target.value.split('\n'))} placeholder="Un élément par ligne" />; break;
    case 'choix': input = <select value={String(valeur ?? '')} onChange={e => onChange(e.target.value)}>{champ.options.map(o => <option key={o.valeur} value={o.valeur}>{o.label}</option>)}</select>; break;
    case 'objets': input = <Objets champ={champ} valeur={(valeur as Valeurs[]) || []} onChange={onChange} ctx={ctx} />; break;
  }
  return (
    <div className="champ">
      <span className="lbl">{champ.label}</span>
      {input}
      {champ.aide ? <span className="aide">{champ.aide}</span> : null}
    </div>
  );
}

function Objets({ champ, valeur, onChange, ctx }: { champ: Extract<Champ, { type: 'objets' }>; valeur: Valeurs[]; onChange: (v: unknown) => void; ctx: Ctx }) {
  const maj = (k: number, o: Valeurs) => onChange(valeur.map((x, j) => (j === k ? o : x)));
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {valeur.map((o, k) => (
        <div key={String(o.id ?? k)} className="objet">
          <div className="objet-tete">
            <strong>{String(o.titre || o.nom || o.label || (o.niveau != null ? `Niveau ${o.niveau}` : '') || o.meteo || `#${k + 1}`)}</strong>
            <button type="button" className="btn petit" disabled={k === 0} onClick={() => { const v = [...valeur]; [v[k - 1], v[k]] = [v[k], v[k - 1]]; onChange(v); }} aria-label="Monter">↑</button>
            <button type="button" className="btn petit danger" style={{ marginLeft: 0 }} onClick={() => onChange(valeur.filter((_, j) => j !== k))}>Supprimer</button>
          </div>
          {champ.sousChamps.map(sc => <ChampEdit key={sc.cle} champ={sc} valeur={o[sc.cle]} ctx={ctx} onChange={v => maj(k, { ...o, [sc.cle]: v })} />)}
          <Extra champ={champ} objet={o} ctx={ctx} />
        </div>
      ))}
      {valeur.length < champ.max && (
        <button type="button" className="btn" onClick={() => onChange([...valeur, { id: Math.random().toString(36).slice(2, 10), ...champ.nouveau }])}>+ Ajouter</button>
      )}
    </div>
  );
}

// Bouton « Publier » sur chaque panneau de rôles
function Extra({ champ, objet, ctx }: { champ: Champ; objet: Valeurs; ctx: Ctx }) {
  if (champ.cle !== 'panneaux') return null;
  return <BoutonAction ctx={ctx} type="publier_panneau_roles" payload={{ id: objet.id }} label={objet.messageId ? 'Mettre à jour sur Discord' : 'Publier sur Discord'} note="Enregistre d'abord tes changements." />;
}

export async function journaliser(ctx: Ctx, action: string) {
  await sb().from('journal_dashboard').insert({ guild_id: ctx.guildId, user_id: ctx.moi.id, user_tag: ctx.moi.nom, action });
}

// ---------- Actions vers le bot ----------
export function BoutonAction({ ctx, type, payload, label, note, desactive }: { ctx: Ctx; type: string; payload: Valeurs; label: string; note?: string; desactive?: boolean }) {
  const [etat, setEtat] = useState<{ t: 'attente' | 'ok' | 'err'; m: string } | null>(null);
  async function lancer() {
    setEtat({ t: 'attente', m: 'Envoyé au bot…' });
    const { data: d, error } = await sb().from('actions').insert({ guild_id: ctx.guildId, type, payload, demande_par: ctx.moi.id }).select('id').single();
    if (error || !d) return setEtat({ t: 'err', m: error?.message || 'Erreur' });
    await journaliser(ctx, `Action : ${type}`);
    for (let k = 0; k < 15; k++) {
      await new Promise(res => setTimeout(res, 1500));
      const { data: s } = await sb().from('actions').select('statut, erreur').eq('id', d.id).maybeSingle();
      if (!s) continue;
      if (s.statut === 'ok') return setEtat({ t: 'ok', m: 'C\'est fait sur Discord ✅' });
      if (s.statut === 'erreur') return setEtat({ t: 'err', m: s.erreur || 'Le bot n\'a pas pu le faire' });
    }
    setEtat({ t: 'err', m: 'Pas de réponse du bot : est-il bien allumé ?' });
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <button type="button" className="btn petit principal" disabled={desactive || etat?.t === 'attente'} onClick={lancer}>{label}</button>
      <span className="aide" style={{ color: etat?.t === 'err' ? '#ff9a9d' : etat?.t === 'ok' ? 'var(--vert)' : 'var(--doux)', fontSize: '.85rem' }}>{etat?.m || note}</span>
    </div>
  );
}

// ---------- Formulaire complet d'un module ----------
export default function Formulaire({ module, nom, champs, initial, ctx, extra }: { module: string; nom: string; champs: Champ[]; initial: Valeurs; ctx: Ctx; extra?: React.ReactNode }) {
  const [valeurs, setValeurs] = useState<Valeurs>(initial);
  const [sauve, setSauve] = useState<Valeurs>(initial);
  const [msg, setMsg] = useState<{ t: 'ok' | 'err' | ''; m: string }>({ t: '', m: '' });
  const [envoi, setEnvoi] = useState(false);
  const modifie = useMemo(() => JSON.stringify(valeurs) !== JSON.stringify(sauve), [valeurs, sauve]);

  async function enregistrer() {
    setEnvoi(true); setMsg({ t: '', m: 'Enregistrement…' });
    try {
      const propre = nettoyer(champs, valeurs);
      const { data, error: e1 } = await sb().from('guild_config').select('modules').eq('guild_id', ctx.guildId).maybeSingle();
      if (e1) throw e1;
      const modules = (data?.modules || {}) as Record<string, Valeurs>;
      modules[module] = { ...(modules[module] || {}), ...propre };
      const { error } = await sb().from('guild_config').upsert({ guild_id: ctx.guildId, modules, updated_at: new Date().toISOString(), updated_by: ctx.moi.id });
      if (error) throw error;
      await sb().from('actions').insert({ guild_id: ctx.guildId, type: 'config', demande_par: ctx.moi.id });
      await journaliser(ctx, `Module « ${nom} » modifié`);
      const fusion = { ...valeurs, ...modules[module] };
      setValeurs(fusion); setSauve(fusion);
      setMsg({ t: 'ok', m: 'Enregistré. Le bot applique les changements en quelques secondes.' });
    } catch (e) { setMsg({ t: 'err', m: (e as Error).message }); } finally { setEnvoi(false); }
  }

  return (
    <div className="formulaire">
      <div className="carte formulaire">
        {champs.map(c => <ChampEdit key={c.cle} champ={c} valeur={valeurs[c.cle]} ctx={ctx} onChange={v => setValeurs(x => ({ ...x, [c.cle]: v }))} />)}
      </div>
      {extra}
      <div className="barre-sauver">
        <span className={`msg ${msg.t}`}>{msg.m || (modifie ? 'Modifications non enregistrées' : 'Tout est à jour')}</span>
        <button type="button" className="btn" disabled={!modifie || envoi} onClick={() => { setValeurs(sauve); setMsg({ t: '', m: '' }); }}>Annuler</button>
        <button type="button" className="btn principal" style={{ marginLeft: 0 }} disabled={!modifie || envoi} onClick={enregistrer}>Enregistrer</button>
      </div>
    </div>
  );
}
