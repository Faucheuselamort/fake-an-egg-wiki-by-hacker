'use client';
import { useState } from 'react';
import JEU from '../../shared/jeu.json';
import { useEtat, Meteo } from './EtatLive';
import { sb } from '@/lib/supa';
import { journaliser, type Ctx } from './Formulaire';

// Saisie manuelle de l'état du jeu (en attendant une source automatique)
export default function SaisieFae({ ctx }: { ctx: Ctx }) {
  const etat = useEtat();
  const [meteo, setMeteo] = useState('Clear');
  const [minutes, setMinutes] = useState(5);
  const [shop, setShop] = useState<'shop_oeufs' | 'shop_gear'>('shop_oeufs');
  const [stock, setStock] = useState('');
  const [hatch, setHatch] = useState('');
  const [msg, setMsg] = useState('');

  async function envoyer(cle: string, valeur: Record<string, unknown>) {
    setMsg('Envoi…');
    let v: Record<string, unknown> = valeur;
    if (cle === 'meteo') v = valeur.nom === 'Clear' ? { nom: 'Clear' } : { nom: valeur.nom, debut: new Date().toISOString(), fin: Number(valeur.minutes) > 0 ? new Date(Date.now() + Math.min(Number(valeur.minutes), 600) * 6e4).toISOString() : null };
    if (cle === 'admin_egg') v = { hatch: Math.max(0, Math.round(Number(valeur.hatch)) || 0) };
    const { error } = await sb().from('fae_etat').upsert({ cle, valeur: v, source: `dashboard:${ctx.moi.id}`, updated_at: new Date().toISOString() });
    if (!error) await journaliser(ctx, `Fake an Egg : ${cle} mis à jour`);
    setMsg(error ? `❌ ${error.message}` : '✅ Enregistré : le bot annonce dans les 10 secondes.');
  }
  const items = stock.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).map(s => {
    const m = s.match(/^(.*?)\s*[x×*]\s*(\d+)$/i);
    return m ? { nom: m[1].slice(0, 60), quantite: Number(m[2]) } : { nom: s.slice(0, 60), quantite: null };
  });

  return (
    <div className="carte formulaire">
      <h3 style={{ margin: 0 }}>Saisie en direct</h3>
      <p className="sous" style={{ margin: 0 }}>Pas d'API publique pour le jeu : le staff peut annoncer ici (ou avec <code>/fae</code> sur Discord). Une source automatique peut aussi envoyer les données (fonction <code>maj_fae</code>, voir le README).</p>
      <Meteo etat={etat} />
      <div className="grille g3" style={{ alignItems: 'end' }}>
        <div className="champ"><span className="lbl">Météo</span>
          <select value={meteo} onChange={e => setMeteo(e.target.value)}>
            <option value="Clear">☀️ Aucune (fin de météo)</option>
            {JEU.meteos.map(m => <option key={m.nom} value={m.nom}>{m.emoji} {m.nomFr}</option>)}
          </select>
        </div>
        <div className="champ"><span className="lbl">Durée restante (min)</span><input type="number" min={1} max={240} value={minutes} onChange={e => setMinutes(Number(e.target.value))} /></div>
        <button type="button" className="btn principal" onClick={() => envoyer('meteo', { nom: meteo, minutes })}>Annoncer la météo</button>
      </div>
      <div className="grille" style={{ gridTemplateColumns: '180px 1fr auto', alignItems: 'end', gap: 12 }}>
        <div className="champ"><span className="lbl">Shop</span>
          <select value={shop} onChange={e => setShop(e.target.value as 'shop_oeufs')}><option value="shop_oeufs">🍖 Nourriture</option><option value="shop_gear">📡 Scanners</option></select>
        </div>
        <div className="champ"><span className="lbl">Stock</span><input type="text" placeholder="Wolf Egg x2, Cat Egg x5" value={stock} onChange={e => setStock(e.target.value)} /></div>
        <button type="button" className="btn principal" disabled={!items.length} onClick={() => envoyer(shop, { items })}>Publier le stock</button>
      </div>
      <div className="grille" style={{ gridTemplateColumns: '1fr auto', alignItems: 'end', gap: 12 }}>
        <div className="champ"><span className="lbl">Compteur admin egg (hatch)</span><input type="number" min={0} value={hatch} onChange={e => setHatch(e.target.value)} placeholder={etat?.admin_egg?.hatch != null ? String(etat.admin_egg.hatch) : '0'} /></div>
        <button type="button" className="btn principal" disabled={hatch === ''} onClick={() => envoyer('admin_egg', { hatch: Number(hatch) })}>Mettre à jour</button>
      </div>
      {msg ? <p className="sous" style={{ margin: 0 }}>{msg}</p> : null}
    </div>
  );
}
