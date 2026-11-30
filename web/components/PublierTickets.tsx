'use client';
import { useState } from 'react';
import { BoutonAction, ChampEdit, Ctx } from './Formulaire';

export default function PublierTickets({ ctx }: { ctx: Ctx }) {
  const [salon, setSalon] = useState('');
  return (
    <div className="carte formulaire">
      <h3 style={{ margin: 0 }}>Panneau des tickets</h3>
      <ChampEdit champ={{ cle: 'salon', type: 'salon', label: 'Salon où publier le panneau' }} valeur={salon} onChange={v => setSalon(String(v))} ctx={ctx} />
      <BoutonAction ctx={ctx} type="publier_panneau_tickets" payload={{ salon }} label="Publier sur Discord" desactive={!salon} note="Tu peux aussi taper /ticket panneau dans le salon." />
    </div>
  );
}
