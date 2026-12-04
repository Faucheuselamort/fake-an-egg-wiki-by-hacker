// Description de chaque module du dashboard : sert à afficher les formulaires ET à valider ce qui est enregistré.
import DEFAUTS from '../../shared/defauts.json';
import JEU from '../../shared/jeu.json';

export type Champ =
  | { cle: string; type: 'interrupteur'; label: string; aide?: string }
  | { cle: string; type: 'nombre'; label: string; aide?: string; min: number; max: number }
  | { cle: string; type: 'texte' | 'textarea' | 'couleur'; label: string; aide?: string; max?: number }
  | { cle: string; type: 'salon' | 'categorie' | 'role' | 'salons' | 'roles'; label: string; aide?: string }
  | { cle: string; type: 'liste'; label: string; aide?: string }
  | { cle: string; type: 'choix'; label: string; aide?: string; options: { valeur: string; label: string }[] }
  | { cle: string; type: 'objets'; label: string; aide?: string; sousChamps: Champ[]; max: number; nouveau: Record<string, unknown> };

export type Module = { id: keyof typeof DEFAUTS; nom: string; emoji: string; description: string; champs: Champ[]; groupe: string };

const VARIABLES = 'Variables : {member} {username} {server} {number} (ou en français : {membre} {pseudo} {serveur} {nombre})';

export const MODULES: Module[] = [
  {
    id: 'general', nom: 'Général', emoji: '⚙️', groupe: 'Serveur', description: 'Couleur des messages et préfixe des commandes personnalisées.',
    champs: [
      { cle: 'couleur', type: 'couleur', label: 'Couleur des embeds' },
      { cle: 'prefixe', type: 'texte', label: 'Préfixe des commandes personnalisées', max: 3 },
    ],
  },
  {
    id: 'moderation', nom: 'Modération', emoji: '🛡️', groupe: 'Modération', description: '/ban, /kick, /mute, /warn, /clear… avec historique des sanctions.',
    champs: [
      { cle: 'actif', type: 'interrupteur', label: 'Activer la modération' },
      { cle: 'mpSanction', type: 'interrupteur', label: 'Prévenir le membre en MP quand il est sanctionné' },
      { cle: 'warnsAvantTimeout', type: 'nombre', label: 'Mute automatique tous les X avertissements', aide: '0 = jamais', min: 0, max: 20 },
      { cle: 'dureeTimeoutAuto', type: 'nombre', label: 'Durée de ce mute automatique (minutes)', min: 1, max: 40320 },
    ],
  },
  {
    id: 'automod', nom: 'Automod', emoji: '🤖', groupe: 'Modération', description: 'Supprime le spam, les liens, les invitations et les insultes automatiquement.',
    champs: [
      { cle: 'actif', type: 'interrupteur', label: 'Activer l\'automod' },
      { cle: 'antiSpam', type: 'interrupteur', label: 'Anti-spam' },
      { cle: 'spamMessages', type: 'nombre', label: 'Messages maximum…', min: 2, max: 30 },
      { cle: 'spamSecondes', type: 'nombre', label: '…en combien de secondes', min: 1, max: 60 },
      { cle: 'antiInvites', type: 'interrupteur', label: 'Bloquer les invitations Discord' },
      { cle: 'antiLiens', type: 'interrupteur', label: 'Bloquer les liens' },
      { cle: 'liensAutorises', type: 'liste', label: 'Sites autorisés', aide: 'Un domaine par ligne, ex : roblox.com' },
      { cle: 'antiMentions', type: 'interrupteur', label: 'Anti-mentions de masse' },
      { cle: 'mentionsMax', type: 'nombre', label: 'Mentions maximum par message', min: 1, max: 50 },
      { cle: 'antiMajuscules', type: 'interrupteur', label: 'Anti-majuscules' },
      { cle: 'motsInterdits', type: 'liste', label: 'Mots interdits', aide: 'Un mot par ligne (les variantes 1/i, 0/o, 3/e sont détectées)' },
      { cle: 'sanction', type: 'choix', label: 'Sanction', options: [{ valeur: 'supprimer', label: 'Supprimer le message' }, { valeur: 'timeout', label: 'Supprimer + mute' }, { valeur: 'kick', label: 'Supprimer + expulser' }] },
      { cle: 'dureeTimeout', type: 'nombre', label: 'Durée du mute (minutes)', min: 1, max: 1440 },
      { cle: 'rolesIgnores', type: 'roles', label: 'Rôles ignorés' },
      { cle: 'salonsIgnores', type: 'salons', label: 'Salons ignorés' },
    ],
  },
  {
    id: 'logs', nom: 'Logs', emoji: '📜', groupe: 'Modération', description: 'Garde une trace de tout ce qui se passe sur le serveur.',
    champs: [
      { cle: 'actif', type: 'interrupteur', label: 'Activer les logs' },
      { cle: 'salon', type: 'salon', label: 'Salon des logs' },
      { cle: 'messages', type: 'interrupteur', label: 'Messages supprimés / modifiés' },
      { cle: 'membres', type: 'interrupteur', label: 'Arrivées, départs, pseudos' },
      { cle: 'moderation', type: 'interrupteur', label: 'Sanctions et tickets' },
      { cle: 'roles', type: 'interrupteur', label: 'Rôles ajoutés / retirés' },
      { cle: 'vocal', type: 'interrupteur', label: 'Salons vocaux' },
    ],
  },
  {
    id: 'bienvenue', nom: 'Bienvenue', emoji: '👋', groupe: 'Accueil', description: 'Messages d\'arrivée, de départ et MP d\'accueil.',
    champs: [
      { cle: 'actif', type: 'interrupteur', label: 'Message de bienvenue' },
      { cle: 'salon', type: 'salon', label: 'Salon de bienvenue' },
      { cle: 'message', type: 'textarea', label: 'Message', aide: VARIABLES, max: 1500 },
      { cle: 'embed', type: 'interrupteur', label: 'Afficher dans un embed avec l\'avatar' },
      { cle: 'mpActif', type: 'interrupteur', label: 'Envoyer aussi un MP' },
      { cle: 'messageMp', type: 'textarea', label: 'Message privé', aide: VARIABLES, max: 1500 },
      { cle: 'departActif', type: 'interrupteur', label: 'Message de départ' },
      { cle: 'salonDepart', type: 'salon', label: 'Salon de départ', aide: 'Vide = salon de bienvenue' },
      { cle: 'messageDepart', type: 'textarea', label: 'Message de départ', aide: 'Variables : {pseudo} {serveur} {nombre}', max: 1500 },
    ],
  },
  {
    id: 'autoroles', nom: 'Autorôles', emoji: '🎭', groupe: 'Accueil', description: 'Rôles donnés automatiquement à l\'arrivée.',
    champs: [
      { cle: 'actif', type: 'interrupteur', label: 'Activer' },
      { cle: 'roles', type: 'roles', label: 'Rôles pour les membres' },
      { cle: 'rolesBots', type: 'roles', label: 'Rôles pour les bots' },
    ],
  },
  {
    id: 'verification', nom: 'Vérification', emoji: '✅', groupe: 'Accueil', description: 'Un bouton à cliquer pour accéder au serveur.',
    champs: [
      { cle: 'actif', type: 'interrupteur', label: 'Activer' },
      { cle: 'salon', type: 'salon', label: 'Salon de vérification' },
      { cle: 'role', type: 'role', label: 'Rôle donné après vérification' },
      { cle: 'titre', type: 'texte', label: 'Titre', max: 256 },
      { cle: 'message', type: 'textarea', label: 'Message', max: 1500 },
      { cle: 'bouton', type: 'texte', label: 'Texte du bouton', max: 80 },
      { cle: 'couleur', type: 'choix', label: 'Couleur (bouton et bordure)', options: [{ valeur: 'rouge', label: 'Rouge' }, { valeur: 'vert', label: 'Vert' }, { valeur: 'bleu', label: 'Bleu' }, { valeur: 'gris', label: 'Gris' }] },
      { cle: 'texteOk', type: 'texte', label: 'Réponse après vérification', max: 300 },
      { cle: 'texteDeja', type: 'texte', label: 'Réponse si déjà vérifié', max: 300 },
    ],
  },
  {
    id: 'rolesBoutons', nom: 'Rôles à boutons', emoji: '🔘', groupe: 'Accueil', description: 'Panneaux où les membres choisissent leurs rôles (pings météo, shops…).',
    champs: [
      {
        cle: 'panneaux', type: 'objets', label: 'Panneaux', max: 10, nouveau: { titre: 'Choisis tes rôles', description: '', salon: '', boutons: [] },
        sousChamps: [
          { cle: 'titre', type: 'texte', label: 'Titre', max: 200 },
          { cle: 'description', type: 'textarea', label: 'Description', max: 1500 },
          { cle: 'salon', type: 'salon', label: 'Salon' },
          {
            cle: 'boutons', type: 'objets', label: 'Boutons', max: 25, nouveau: { role: '', label: '', emoji: '', style: 'gris' },
            sousChamps: [
              { cle: 'role', type: 'role', label: 'Rôle' },
              { cle: 'label', type: 'texte', label: 'Texte du bouton', max: 80 },
              { cle: 'emoji', type: 'texte', label: 'Emoji', max: 40 },
              { cle: 'style', type: 'choix', label: 'Couleur', options: [{ valeur: 'gris', label: 'Gris' }, { valeur: 'bleu', label: 'Bleu' }, { valeur: 'vert', label: 'Vert' }, { valeur: 'rouge', label: 'Rouge' }] },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'niveaux', nom: 'Niveaux', emoji: '🏆', groupe: 'Engagement', description: 'XP en écrivant, annonces de niveau et rôles récompenses.',
    champs: [
      { cle: 'actif', type: 'interrupteur', label: 'Activer les niveaux' },
      { cle: 'xpMin', type: 'nombre', label: 'XP minimum par message', min: 1, max: 500 },
      { cle: 'xpMax', type: 'nombre', label: 'XP maximum par message', min: 1, max: 500 },
      { cle: 'cooldown', type: 'nombre', label: 'Délai entre deux gains (secondes)', min: 0, max: 3600 },
      { cle: 'salonAnnonce', type: 'salon', label: 'Salon des annonces', aide: 'Vide = salon où le membre écrit' },
      { cle: 'message', type: 'textarea', label: 'Message de passage de niveau', aide: 'Variables : {membre} {pseudo} {niveau}', max: 1000 },
      { cle: 'recompenses', type: 'objets', label: 'Rôles récompenses', max: 50, nouveau: { niveau: 5, role: '' }, sousChamps: [{ cle: 'niveau', type: 'nombre', label: 'Niveau', min: 1, max: 500 }, { cle: 'role', type: 'role', label: 'Rôle' }] },
      { cle: 'cumulerRecompenses', type: 'interrupteur', label: 'Garder les anciens rôles récompenses' },
      { cle: 'salonsSansXp', type: 'salons', label: 'Salons sans XP' },
      { cle: 'rolesSansXp', type: 'roles', label: 'Rôles sans XP' },
    ],
  },
  {
    id: 'economie', nom: 'Économie', emoji: '💰', groupe: 'Engagement', description: 'Monnaie du serveur, /daily, /travail et boutique.',
    champs: [
      { cle: 'actif', type: 'interrupteur', label: 'Activer l\'économie' },
      { cle: 'symbole', type: 'texte', label: 'Symbole', max: 40 },
      { cle: 'nomMonnaie', type: 'texte', label: 'Nom de la monnaie', max: 30 },
      { cle: 'daily', type: 'nombre', label: 'Gain du /daily', min: 0, max: 1_000_000 },
      { cle: 'travailMin', type: 'nombre', label: 'Gain minimum du /travail', min: 0, max: 1_000_000 },
      { cle: 'travailMax', type: 'nombre', label: 'Gain maximum du /travail', min: 0, max: 1_000_000 },
      { cle: 'travailCooldown', type: 'nombre', label: 'Délai du /travail (minutes)', min: 1, max: 1440 },
      {
        cle: 'boutique', type: 'objets', label: 'Boutique', max: 25, nouveau: { nom: 'Nouvel article', prix: 1000, role: '', description: '' },
        sousChamps: [
          { cle: 'nom', type: 'texte', label: 'Nom', max: 80 }, { cle: 'prix', type: 'nombre', label: 'Prix', min: 0, max: 1_000_000_000 },
          { cle: 'role', type: 'role', label: 'Rôle donné (optionnel)' }, { cle: 'description', type: 'texte', label: 'Description', max: 200 },
        ],
      },
    ],
  },
  {
    id: 'tickets', nom: 'Tickets', emoji: '🎫', groupe: 'Engagement', description: 'Support privé entre un membre et le staff.',
    champs: [
      { cle: 'actif', type: 'interrupteur', label: 'Activer les tickets' },
      { cle: 'categorie', type: 'categorie', label: 'Catégorie des tickets' },
      { cle: 'rolesStaff', type: 'roles', label: 'Rôles du staff' },
      { cle: 'salonLogs', type: 'salon', label: 'Salon des transcriptions' },
      { cle: 'maxParMembre', type: 'nombre', label: 'Tickets ouverts max par membre', min: 1, max: 5 },
      { cle: 'titrePanneau', type: 'texte', label: 'Titre du panneau', max: 200 },
      { cle: 'messagePanneau', type: 'textarea', label: 'Texte du panneau', max: 1500 },
      { cle: 'messageOuverture', type: 'textarea', label: 'Message à l\'ouverture', aide: 'Variables : {membre} {pseudo}', max: 1500 },
    ],
  },
  {
    id: 'ticketsTrade', nom: 'Tickets de trade', emoji: '🤝', groupe: 'Engagement', description: 'Salon privé ouvert automatiquement pour les 2 joueurs quand un trade de la Trading Plaza est accepté.',
    champs: [
      { cle: 'actif', type: 'interrupteur', label: 'Activer les tickets de trade' },
      { cle: 'categorie', type: 'categorie', label: 'Catégorie des tickets de trade', aide: 'Mets-en une différente de celle des tickets de support.' },
      { cle: 'rolesStaff', type: 'roles', label: 'Rôles du staff (bouton « Call staff »)' },
      { cle: 'staffVoit', type: 'interrupteur', label: 'Le staff voit tous les tickets de trade', aide: 'Sinon il ne les voit qu\'après un appel avec « Call staff ».' },
      { cle: 'salonLogs', type: 'salon', label: 'Salon des transcriptions de trade' },
      { cle: 'heuresInactivite', type: 'nombre', label: 'Fermeture auto après X heures sans message', min: 1, max: 168 },
    ],
  },
  {
    id: 'giveaways', nom: 'Giveaways', emoji: '🎁', groupe: 'Engagement', description: '/giveaway lancer, tirage automatique, reroll.',
    champs: [{ cle: 'rolesGestion', type: 'roles', label: 'Rôles autorisés à lancer des giveaways', aide: 'En plus des membres qui ont « Gérer le serveur »' }],
  },
  {
    id: 'commandesPerso', nom: 'Commandes perso', emoji: '✨', groupe: 'Engagement', description: 'Tes propres commandes, ex : !regles, !codes.',
    champs: [
      { cle: 'actif', type: 'interrupteur', label: 'Activer' },
      {
        cle: 'commandes', type: 'objets', label: 'Commandes', max: 50, nouveau: { nom: 'regles', reponse: '', embed: true },
        sousChamps: [{ cle: 'nom', type: 'texte', label: 'Nom (sans le préfixe)', max: 32 }, { cle: 'reponse', type: 'textarea', label: 'Réponse', aide: VARIABLES, max: 2000 }, { cle: 'embed', type: 'interrupteur', label: 'Dans un embed' }],
      },
    ],
  },
  {
    id: 'fae', nom: 'Notifs Fake an Egg', emoji: '🥚', groupe: 'Fake an Egg', description: 'Pings des shops, de la météo et de l\'admin egg.',
    champs: [
      { cle: 'actif', type: 'interrupteur', label: 'Activer les notifications Fake an Egg' },
      { cle: 'salonShops', type: 'salon', label: 'Salon des shops' },
      { cle: 'roleShopOeufs', type: 'role', label: 'Rôle pingué : shop de nourriture' },
      { cle: 'roleShopGear', type: 'role', label: 'Rôle pingué : shop de scanners' },
      { cle: 'pingsAuTimer', type: 'interrupteur', label: 'Pinguer à chaque refresh même sans stock connu' },
      { cle: 'intervalleOeufs', type: 'nombre', label: 'Refresh du shop de nourriture (minutes)', min: 1, max: 180 },
      { cle: 'intervalleGear', type: 'nombre', label: 'Refresh du shop de scanners (minutes)', min: 1, max: 180 },
      { cle: 'salonMeteo', type: 'salon', label: 'Salon météo' },
      { cle: 'roleMeteoToutes', type: 'role', label: 'Rôle pingué pour toutes les météos' },
      {
        cle: 'rolesMeteo', type: 'objets', label: 'Rôle par météo', max: 20, nouveau: { meteo: JEU.meteos[0].nom, role: '' },
        sousChamps: [{ cle: 'meteo', type: 'choix', label: 'Météo', options: JEU.meteos.map(m => ({ valeur: m.nom, label: `${m.emoji} ${m.nomFr}` })) }, { cle: 'role', type: 'role', label: 'Rôle' }],
      },
      { cle: 'salonAdminEgg', type: 'salon', label: 'Salon admin egg', aide: 'Vide = salon des shops' },
      { cle: 'roleAdminEgg5000', type: 'role', label: 'Rôle pingué à 5 000 hatch' },
      { cle: 'roleAdminEgg10000', type: 'role', label: 'Rôle pingué à 10 000 hatch' },
      { cle: 'rolesStaffFae', type: 'roles', label: 'Rôles qui peuvent saisir météo / stock (/fae)' },
      { cle: 'salonTrades', type: 'salon', label: 'Salon de secours de la Trading Plaza', aide: 'Le bot prévient les joueurs en MP quand un trade est accepté ; si leurs MP sont fermés, il les mentionne ici.' },
    ],
  },
];

export const trouverModule = (id: string) => MODULES.find(m => m.id === id);
export const defautsModule = (id: string) => (DEFAUTS as Record<string, Record<string, unknown>>)[id] || {};

// Nettoie une valeur envoyée par le navigateur selon la description du champ.
const ID = /^\d{5,25}$/;
export function nettoyer(champs: Champ[], brut: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const c of champs) {
    const v = brut?.[c.cle];
    if (v === undefined) continue;
    switch (c.type) {
      case 'interrupteur': out[c.cle] = !!v; break;
      case 'nombre': { const n = Math.round(Number(v)); out[c.cle] = Number.isFinite(n) ? Math.min(c.max, Math.max(c.min, n)) : c.min; break; }
      case 'texte': case 'textarea': out[c.cle] = String(v ?? '').slice(0, c.max || 2000); break;
      case 'couleur': out[c.cle] = /^#[0-9a-f]{6}$/i.test(String(v)) ? String(v) : '#F5B82E'; break;
      case 'salon': case 'categorie': case 'role': out[c.cle] = ID.test(String(v)) ? String(v) : ''; break;
      case 'salons': case 'roles': out[c.cle] = Array.isArray(v) ? [...new Set(v.map(String).filter(x => ID.test(x)))].slice(0, 50) : []; break;
      case 'liste': out[c.cle] = (Array.isArray(v) ? v : String(v).split('\n')).map(x => String(x).trim().slice(0, 100)).filter(Boolean).slice(0, 300); break;
      case 'choix': out[c.cle] = c.options.some(o => o.valeur === v) ? v : c.options[0].valeur; break;
      case 'objets': {
        const liste = Array.isArray(v) ? v.slice(0, c.max) : [];
        out[c.cle] = liste.map((o, k) => {
          const propre = nettoyer(c.sousChamps, (o || {}) as Record<string, unknown>);
          const id = typeof (o as Record<string, unknown>)?.id === 'string' ? String((o as Record<string, unknown>).id).slice(0, 40) : `${Date.now().toString(36)}${k}`;
          const messageId = (o as Record<string, unknown>)?.messageId;
          return { id, ...propre, ...(typeof messageId === 'string' && ID.test(messageId) ? { messageId } : {}) };
        });
        break;
      }
    }
  }
  if (out.nom !== undefined && champs.some(c => c.cle === 'reponse')) out.nom = String(out.nom).toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return out;
}

export const ACTIONS_AUTORISEES = ['publier_panneau_roles', 'publier_verification', 'publier_panneau_tickets', 'envoyer_message'] as const;
