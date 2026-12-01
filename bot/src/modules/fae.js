// Notifications Fake an Egg : renouvellement des 2 shops (nourriture et scanners ; clés internes shop_oeufs / shop_gear), météo (ping par météo), admin egg à 5 000 et 10 000 hatch.
// Sources possibles pour l'état du jeu (table fae_etat) :
//   - le staff via /fae ou le dashboard ;
//   - une source automatique via l'API du site (POST /api/fae/etat avec la clé FAE_API_KEY) ;
//   - à défaut, le bot pingue quand même au rythme des refresh des shops (pingsAuTimer).
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { db, getConfig } = require('../config');
const { embed, ok, erreur, estStaff, repondre, nombre } = require('../outils');
const JEU = require('../../../shared/jeu.json');

const SHOPS = {
  shop_oeufs: { nom: 'Shop de nourriture', emoji: '🍖', role: 'roleShopOeufs', intervalle: 'intervalleOeufs' },
  shop_gear: { nom: 'Shop de scanners', emoji: '📡', role: 'roleShopGear', intervalle: 'intervalleGear' },
};
const PALIERS = [5000, 10000];

const traitTxt = m => (m?.trait ? `${m.trait} x${m.multiplicateur}` : 'pas de trait connu');
const petsTxt = m => (m?.pets?.length ? `\nPets : ${m.pets.map(p => p.nom).join(', ')}` : '');
const infoMeteo = nom => JEU.meteos.find(m => m.nom.toLowerCase() === String(nom || '').toLowerCase());
const estCalme = nom => !nom || /^(clear|aucune|none|normal|calme)$/i.test(nom);

// "Wolf Egg x2, Cat Egg x5" -> [{ nom, quantite }]
function parseItems(txt) {
  return String(txt || '').split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).map(s => {
    const m = s.match(/^(.*?)\s*[x×*]\s*(\d+)$/i) || s.match(/^(\d+)\s*[x×*]?\s+(.*)$/i);
    if (!m) return { nom: s, quantite: null };
    return /^\d+$/.test(m[1]) ? { nom: m[2].trim(), quantite: Number(m[1]) } : { nom: m[1].trim(), quantite: Number(m[2]) };
  });
}
const formatItems = items => (items?.length ? items.map(it => `• **${it.nom}**${it.quantite != null ? ` ×${it.quantite}` : ''}`).join('\n') : null);

// Quel palier d'admin egg vient d'être franchi entre deux valeurs ?
function paliersFranchis(avant, apres) {
  if (apres == null || avant == null) return [];
  if (apres < avant) avant = 0; // le compteur a été remis à zéro
  return PALIERS.filter(p => avant < p && apres >= p);
}

// --- état interne ---
const vu = { maj: {}, meteo: null, hatch: null, initialise: false };
const posts = {}; // `${guild}:${shop}` -> { bucket, messageId, salonId }

async function guildsActives(client) {
  const out = [];
  for (const g of client.guilds.cache.values()) {
    const conf = await getConfig(g.id);
    if (conf.fae.actif) out.push({ g, conf });
  }
  return out;
}

async function posterShop(client, cle, valeur, depuisTimer) {
  const shop = SHOPS[cle];
  for (const { g, conf } of await guildsActives(client)) {
    const f = conf.fae;
    const salon = g.channels.cache.get(f.salonShops);
    if (!salon?.isTextBased()) continue;
    const intervalle = Math.max(1, Number(f[shop.intervalle]) || 5) * 6e4;
    const bucket = Math.floor(Date.now() / intervalle);
    const k = `${g.id}:${cle}`;
    const items = formatItems(valeur?.items);
    const prochain = (bucket + 1) * intervalle;
    const e = embed(conf, {
      titre: `${shop.emoji} ${shop.nom} renouvelé !`,
      description: (items || '*Stock pas encore connu, il s\'affichera ici dès qu\'il arrive.*') + `\n\nProchain refresh <t:${Math.floor((valeur?.prochain ? new Date(valeur.prochain).getTime() : prochain) / 1000)}:R>`,
    });
    const role = f[shop.role];
    try {
      // Le stock arrive peu après le ping au timer : on complète le même message au lieu de repinguer.
      if (!depuisTimer && posts[k]?.bucket === bucket && posts[k].messageId) {
        const m = await salon.messages.fetch(posts[k].messageId).catch(() => null);
        if (m) { await m.edit({ embeds: [e] }); continue; }
      }
      if (depuisTimer && posts[k]?.bucket === bucket) continue;
      const m = await salon.send({ content: role ? `<@&${role}>` : undefined, embeds: [e], allowedMentions: { roles: role ? [role] : [] } });
      posts[k] = { bucket, messageId: m.id };
    } catch (err) { console.error('[fae shop]', g.name, err.message); }
  }
}

async function posterMeteo(client, valeur) {
  const nom = valeur?.nom;
  const info = infoMeteo(nom);
  for (const { g, conf } of await guildsActives(client)) {
    const f = conf.fae;
    const salon = g.channels.cache.get(f.salonMeteo);
    if (!salon?.isTextBased()) continue;
    if (estCalme(nom)) { await salon.send({ embeds: [embed(conf, { description: '☀️ La météo spéciale est terminée.' })] }).catch(() => {}); continue; }
    const roles = [f.roleMeteoToutes, (f.rolesMeteo || []).find(r => r.meteo?.toLowerCase() === nom.toLowerCase())?.role].filter(Boolean);
    const fin = valeur.fin ? `\nFin <t:${Math.floor(new Date(valeur.fin).getTime() / 1000)}:R>` : '';
    await salon.send({
      content: roles.map(r => `<@&${r}>`).join(' ') || undefined,
      embeds: [embed(conf, {
        titre: `${info?.emoji || '🌦️'} Météo : ${info ? `${info.nomFr} (${info.nom})` : nom}`,
        description: (info?.trait ? `Trait **${info.trait}** · les œufs avec ce trait rapportent **x${info.multiplicateur}** !` : 'Nouvelle météo en cours.') + petsTxt(info) + fin,
      })],
      allowedMentions: { roles },
    }).catch(err => console.error('[fae météo]', g.name, err.message));
  }
}

async function posterAdminEgg(client, palier, hatch) {
  for (const { g, conf } of await guildsActives(client)) {
    const f = conf.fae;
    const salon = g.channels.cache.get(f.salonAdminEgg || f.salonShops);
    if (!salon?.isTextBased()) continue;
    const role = palier >= 10000 ? f.roleAdminEgg10000 : f.roleAdminEgg5000;
    await salon.send({
      content: role ? `<@&${role}>` : undefined,
      embeds: [embed(conf, { titre: `👑 Admin Egg — ${nombre(palier)} hatch !`, description: `Le compteur vient d'atteindre **${nombre(hatch)}** hatch. Fonce en jeu !` })],
      allowedMentions: { roles: role ? [role] : [] },
    }).catch(err => console.error('[fae admin egg]', g.name, err.message));
  }
}

// Lit fae_etat et publie ce qui a changé.
async function verifierEtat(client) {
  let lignes;
  try {
    const { data, error } = await db().from('fae_etat').select('*');
    if (error) throw error;
    lignes = Object.fromEntries((data || []).map(l => [l.cle, l]));
  } catch (e) { return console.error('[fae]', e.message); }
  const premier = !vu.initialise;
  vu.initialise = true;
  for (const cle of Object.keys(SHOPS)) {
    const l = lignes[cle]; if (!l) continue;
    if (!premier && vu.maj[cle] !== l.updated_at && l.valeur?.items?.length) await posterShop(client, cle, l.valeur, false);
    vu.maj[cle] = l.updated_at;
  }
  const meteo = lignes.meteo;
  if (meteo) {
    const sig = `${meteo.valeur?.nom || ''}|${meteo.valeur?.debut || meteo.updated_at}`;
    if (!premier && vu.meteo !== sig && (meteo.valeur?.nom || '') !== (vu.meteoNom || '')) await posterMeteo(client, meteo.valeur);
    vu.meteo = sig; vu.meteoNom = meteo.valeur?.nom || '';
  }
  const ae = lignes.admin_egg;
  if (ae && ae.valeur?.hatch != null) {
    const h = Number(ae.valeur.hatch);
    if (!premier) for (const p of paliersFranchis(vu.hatch, h)) await posterAdminEgg(client, p, h);
    vu.hatch = h;
  }
}

// Ping au rythme des refresh, même sans source de données.
async function minuteurShops(client) {
  for (const cle of Object.keys(SHOPS)) {
    for (const { g, conf } of await guildsActives(client)) {
      if (!conf.fae.pingsAuTimer) continue;
      const intervalle = Math.max(1, Number(conf.fae[SHOPS[cle].intervalle]) || 5) * 6e4;
      const bucket = Math.floor(Date.now() / intervalle);
      const k = `${g.id}:${cle}`;
      if (posts[k]?.bucket === bucket) continue;
      if (posts[k] === undefined) { posts[k] = { bucket }; continue; } // pas de ping au démarrage
      // Petit délai pour laisser une source automatique envoyer le stock d'abord
      if (Date.now() - bucket * intervalle < 15_000) continue;
      const { data } = await db().from('fae_etat').select('valeur, updated_at').eq('cle', cle).maybeSingle();
      const frais = data && Date.now() - new Date(data.updated_at).getTime() < 60_000;
      await posterShopUnique(client, g, conf, cle, frais ? data.valeur : null);
    }
  }
}
// Réutilise posterShop pour un seul serveur
const posterShopUnique = (client, g, conf, cle, valeur) => posterShop({ guilds: { cache: new Map([[g.id, g]]) } }, cle, valeur, true);

async function majEtat(cle, valeur, source) {
  const { error } = await db().from('fae_etat').upsert({ cle, valeur, source, updated_at: new Date().toISOString() });
  if (error) throw error;
}

const commandes = [
  new SlashCommandBuilder().setName('stock').setDescription('Stock actuel des shops de Fake an Egg'),
  new SlashCommandBuilder().setName('meteo').setDescription('Météo actuelle de Fake an Egg et multiplicateurs'),
  new SlashCommandBuilder().setName('fae').setDescription('Mettre à jour Fake an Egg (staff)')
    .addSubcommand(s => s.setName('meteo').setDescription('Annoncer la météo en cours')
      .addStringOption(o => o.setName('nom').setDescription('Météo').setRequired(true).setAutocomplete(true))
      .addIntegerOption(o => o.setName('minutes').setDescription('Durée restante en minutes').setMinValue(1).setMaxValue(240)))
    .addSubcommand(s => s.setName('shop').setDescription('Saisir le stock d\'un shop')
      .addStringOption(o => o.setName('shop').setDescription('Shop').setRequired(true).addChoices({ name: 'Nourriture', value: 'shop_oeufs' }, { name: 'Scanners', value: 'shop_gear' }))
      .addStringOption(o => o.setName('stock').setDescription('ex : Wolf Egg x2, Cat Egg x5').setRequired(true).setMaxLength(1000)))
    .addSubcommand(s => s.setName('adminegg').setDescription('Compteur de hatch pour l\'admin egg')
      .addIntegerOption(o => o.setName('hatch').setDescription('Nombre de hatch actuel').setRequired(true).setMinValue(0))),
];

const executer = {
  async stock(i, conf) {
    const { data } = await db().from('fae_etat').select('*').in('cle', Object.keys(SHOPS));
    const champs = Object.entries(SHOPS).map(([cle, s]) => {
      const l = (data || []).find(x => x.cle === cle);
      const items = formatItems(l?.valeur?.items);
      return { nom: `${s.emoji} ${s.nom}`, valeur: items ? `${items}\n*maj <t:${Math.floor(new Date(l.updated_at) / 1000)}:R>*` : 'Pas encore connu.', inline: true };
    });
    return repondre(i, { embeds: [embed(conf, { titre: '🛒 Stock Fake an Egg', champs })] });
  },
  async meteo(i, conf) {
    const { data } = await db().from('fae_etat').select('*').eq('cle', 'meteo').maybeSingle();
    const nom = data?.valeur?.nom; const info = infoMeteo(nom);
    const actuelle = estCalme(nom) ? '☀️ Pas de météo spéciale en ce moment.' : `${info?.emoji || '🌦️'} **${info?.nomFr || nom}** en cours${info ? ` · ${traitTxt(info)}` : ''}${data?.valeur?.fin ? ` · fin <t:${Math.floor(new Date(data.valeur.fin) / 1000)}:R>` : ''}`;
    return repondre(i, { embeds: [embed(conf, {
      titre: '🌦️ Météo Fake an Egg', description: actuelle,
      champs: [{ nom: 'Toutes les météos', valeur: JEU.meteos.map(m => `${m.emoji} ${m.nomFr} — ${m.trait ? `${m.trait} **x${m.multiplicateur}**` : '*pas de trait connu*'}${m.evenementFr ? ` (${m.evenementFr})` : ''}`).join('\n') }],
    })] });
  },
  async fae(i, conf) {
    if (!estStaff(i.member, conf.fae.rolesStaffFae)) return repondre(i, { embeds: [erreur('Réservé au staff.')], ephemeral: true });
    const sub = i.options.getSubcommand();
    if (sub === 'meteo') {
      const nom = i.options.getString('nom'); const min = i.options.getInteger('minutes');
      const valeur = estCalme(nom) ? { nom: 'Clear' } : { nom: infoMeteo(nom)?.nom || nom, debut: new Date().toISOString(), fin: min ? new Date(Date.now() + min * 6e4).toISOString() : null };
      await majEtat('meteo', valeur, `discord:${i.user.id}`);
      return repondre(i, { embeds: [ok(conf, `Météo enregistrée : **${valeur.nom}**. L'annonce part dans quelques secondes.`)], ephemeral: true });
    }
    if (sub === 'shop') {
      const items = parseItems(i.options.getString('stock'));
      await majEtat(i.options.getString('shop'), { items }, `discord:${i.user.id}`);
      return repondre(i, { embeds: [ok(conf, `Stock enregistré (${items.length} article(s)).`)], ephemeral: true });
    }
    if (sub === 'adminegg') {
      await majEtat('admin_egg', { hatch: i.options.getInteger('hatch') }, `discord:${i.user.id}`);
      return repondre(i, { embeds: [ok(conf, `Compteur enregistré : ${nombre(i.options.getInteger('hatch'))} hatch.`)], ephemeral: true });
    }
  },
};

module.exports = {
  nom: 'fae', commandes, executer, parseItems, paliersFranchis, infoMeteo, estCalme,
  minuteurs: [
    { intervalle: 10_000, fn: verifierEtat },
    { intervalle: 5_000, fn: minuteurShops },
  ],
  autocompletion: {
    fae: async (i) => {
      const q = i.options.getFocused().toLowerCase();
      return [{ nom: 'Clear', nomFr: 'Aucune (fin de météo)' }, ...JEU.meteos].filter(m => `${m.nom} ${m.nomFr}`.toLowerCase().includes(q)).slice(0, 25).map(m => ({ name: `${m.nomFr} (${m.nom})`, value: m.nom }));
    },
  },
};
