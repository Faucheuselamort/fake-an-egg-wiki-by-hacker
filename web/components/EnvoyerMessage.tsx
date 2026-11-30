'use client';
import { useState } from 'react';
import { BoutonAction, ChampEdit, Ctx } from './Formulaire';

export default function EnvoyerMessage({ ctx }: { ctx: Ctx }) {
  const [v, setV] = useState({ salon: '', embed: true, titre: '', texte: '', couleur: '#F5B82E', image: '' });
  const maj = (k: string) => (x: unknown) => setV(o => ({ ...o, [k]: x }));
  return (
    <div className="grille g2" style={{ gap: 20 }}>
      <div className="carte formulaire">
        <ChampEdit champ={{ cle: 'salon', type: 'salon', label: 'Salon' }} valeur={v.salon} onChange={maj('salon')} ctx={ctx} />
        <ChampEdit champ={{ cle: 'embed', type: 'interrupteur', label: 'Message embed' }} valeur={v.embed} onChange={maj('embed')} ctx={ctx} />
        {v.embed && <ChampEdit champ={{ cle: 'titre', type: 'texte', label: 'Titre', max: 256 }} valeur={v.titre} onChange={maj('titre')} ctx={ctx} />}
        <ChampEdit champ={{ cle: 'texte', type: 'textarea', label: 'Texte', max: 4000, aide: 'Markdown Discord accepté : **gras**, *italique*, <@&id_du_role> pour pinguer' }} valeur={v.texte} onChange={maj('texte')} ctx={ctx} />
        {v.embed && <ChampEdit champ={{ cle: 'couleur', type: 'couleur', label: 'Couleur' }} valeur={v.couleur} onChange={maj('couleur')} ctx={ctx} />}
        {v.embed && <ChampEdit champ={{ cle: 'image', type: 'texte', label: 'Image (lien)', max: 500 }} valeur={v.image} onChange={maj('image')} ctx={ctx} />}
        <BoutonAction ctx={ctx} type="envoyer_message" payload={{ ...v, image: /^https?:\/\//.test(v.image) ? v.image : '' }} label="Envoyer" desactive={!v.salon || !v.texte.trim()} />
      </div>
      <div>
        <div className="sous" style={{ marginBottom: 8 }}>Aperçu</div>
        <div className="carte" style={{ background: '#313338', borderColor: '#3f4147' }}>
          {v.embed ? (
            <div style={{ borderLeft: `4px solid ${v.couleur}`, background: '#2b2d31', borderRadius: 6, padding: '10px 14px' }}>
              {v.titre && <strong style={{ display: 'block', marginBottom: 6 }}>{v.titre}</strong>}
              <div style={{ whiteSpace: 'pre-wrap', fontSize: '.95rem' }}>{v.texte || <span className="vide">Ton texte ici…</span>}</div>
              {/^https?:\/\//.test(v.image) && <img src={v.image} alt="" style={{ maxWidth: '100%', borderRadius: 6, marginTop: 10 }} />}
            </div>
          ) : <div style={{ whiteSpace: 'pre-wrap' }}>{v.texte || <span className="vide">Ton texte ici…</span>}</div>}
        </div>
      </div>
    </div>
  );
}
