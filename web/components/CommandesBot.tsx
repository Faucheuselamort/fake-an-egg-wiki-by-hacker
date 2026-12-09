const GROUPES: { titre: string; cmds: [string, string][] }[] = [
  { titre: '🥚 Fake an Egg', cmds: [['/stock', 'Stock actuel des deux shops'], ['/meteo', 'Météo en cours et multiplicateurs'], ['/ask · @bot', 'Chatbot du wiki : pets, traits, météos, rebirths, labos'], ['/fae meteo · shop · adminegg', 'Saisir la météo, le stock ou le compteur de hatch (staff)']] },
  { titre: '🛡️ Modération', cmds: [['/ban', 'Bannir (définitif ou temporaire)'], ['/unban', 'Débannir'], ['/kick', 'Expulser'], ['/mute · /unmute', 'Rendre muet pour une durée'], ['/warn', 'Avertir'], ['/sanctions voir · supprimer · effacer', 'Historique des sanctions'], ['/clear', 'Supprimer jusqu\'à 100 messages'], ['/slowmode', 'Mode lent'], ['/lock · /unlock', 'Verrouiller un salon']] },
  { titre: '🏆 Niveaux', cmds: [['/rang', 'Ton niveau et ta progression'], ['/classement', 'Top niveaux ou argent'], ['/xp', 'Ajouter, retirer, fixer l\'XP (admin)']] },
  { titre: '💰 Économie', cmds: [['/solde', 'Ton argent'], ['/daily', 'Récompense quotidienne'], ['/travail', 'Gagner de l\'argent'], ['/payer', 'Donner à un membre'], ['/boutique · /acheter', 'Acheter des rôles ou objets'], ['/inventaire', 'Tes objets'], ['/eco', 'Gérer l\'argent (admin)']] },
  { titre: '🎫 Tickets & events', cmds: [['/ticket', 'Ouvrir, fermer, ajouter un membre, publier le panneau'], ['/giveaway', 'Lancer, terminer, reroll, liste'], ['/sondage', 'Sondage natif Discord'], ['/rappel', 'Programmer un rappel']] },
  { titre: '🧰 Utilitaires', cmds: [['/userinfo · /serverinfo · /avatar', 'Infos'], ['/embed', 'Écrire un message embed (staff)'], ['/dire', 'Faire parler le bot (staff)'], ['/aide', 'Liste des commandes'], ['/dashboard ajouter · retirer · liste', 'Qui peut ouvrir ce dashboard (admin)'], ['!commande', 'Tes commandes personnalisées']] },
];

export default function CommandesBot() {
  return (
    <>
      <div className="titre-page"><span className="emoji">⌨️</span><div><h1>Commandes du bot</h1><p>Tape <code>/</code> dans Discord. Celles du staff n'apparaissent qu'aux membres qui ont la permission.</p></div></div>
        <div className="grille g2">
          {GROUPES.map(g => (
            <div key={g.titre} className="carte">
              <h3>{g.titre}</h3>
              <table className="tableau"><tbody>{g.cmds.map(([c, d]) => <tr key={c}><td><code>{c}</code></td><td className="sous" style={{ color: 'var(--doux)' }}>{d}</td></tr>)}</tbody></table>
            </div>
          ))}
        </div>
    </>
  );
}
