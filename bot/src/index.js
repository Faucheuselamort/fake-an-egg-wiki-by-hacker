// Point d'entrée du bot Fake an Egg.
const { Client, GatewayIntentBits, Partials, Events, ActivityType } = require('discord.js');
const { env, getConfig, db } = require('./config');
const { erreur } = require('./outils');
const modules = require('./modules');
const { synchroniser, traiterActions } = require('./modules/synchro');

if (!env.token) { console.error('❌ DISCORD_TOKEN manque dans .env (voir le README).'); process.exit(1); }

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, GatewayIntentBits.GuildModeration, GatewayIntentBits.GuildVoiceStates,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.GuildMember],
});

// Tables de routage
const commandes = {}, autocompl = {}, composants = {}, modals = {}, actions = {}, evenements = {};
for (const m of modules) {
  Object.assign(commandes, m.executer || {});
  Object.assign(autocompl, m.autocompletion || {});
  Object.assign(composants, m.composants || {});
  Object.assign(modals, m.modals || {});
  Object.assign(actions, m.actions || {});
  for (const [ev, fn] of Object.entries(m.evenements || {})) (evenements[ev] ||= []).push({ module: m.nom, fn });
}

for (const [ev, liste] of Object.entries(evenements)) {
  // messageCreate : l'automod passe en premier (il marque les messages supprimés)
  client.on(ev, async (...args) => {
    for (const { module, fn } of liste) {
      try { await fn(client, ...args); } catch (e) { console.error(`[${module}:${ev}]`, e.message); }
    }
  });
}

client.on(Events.InteractionCreate, async (i) => {
  if (!i.guild) { if (i.isRepliable()) return i.reply({ embeds: [erreur('Les commandes marchent uniquement sur un serveur.')], ephemeral: true }); return; }
  const conf = await getConfig(i.guild.id);
  try {
    if (i.isChatInputCommand()) {
      const fn = commandes[i.commandName];
      if (!fn) return i.reply({ embeds: [erreur('Commande inconnue (redéploie les commandes avec `npm run commandes`).')], ephemeral: true });
      return await fn(i, conf);
    }
    if (i.isAutocomplete()) {
      const fn = autocompl[i.commandName];
      return i.respond(fn ? await fn(i, conf) : []);
    }
    if (i.isButton() || i.isAnySelectMenu()) {
      const [nom, ...args] = i.customId.split(':');
      const fn = composants[nom];
      if (fn) return await fn(i, conf, args);
    }
    if (i.isModalSubmit()) {
      const fn = modals[i.customId.split(':')[0]];
      if (fn) return await fn(i, conf);
    }
  } catch (e) {
    console.error(`[interaction ${i.commandName || i.customId}]`, e);
    const msg = e.code === 50013 ? 'Il me manque une permission pour faire ça (vérifie mes rôles).' : 'Une erreur est survenue.';
    try {
      if (i.deferred || i.replied) await i.followUp({ embeds: [erreur(msg)], ephemeral: true });
      else if (i.isRepliable()) await i.reply({ embeds: [erreur(msg)], ephemeral: true });
    } catch { }
  }
});

function boucle(fn, ms) {
  let occupe = false;
  setInterval(async () => {
    if (occupe) return; occupe = true;
    try { await fn(client); } catch (e) { console.error('[minuteur]', e.message); } finally { occupe = false; }
  }, ms);
}

client.once(Events.ClientReady, async () => {
  console.log(`✅ Connecté en tant que ${client.user.tag} sur ${client.guilds.cache.size} serveur(s)`);
  client.user.setActivity('Fake an Egg 🥚', { type: ActivityType.Watching });
  for (const g of client.guilds.cache.values()) synchroniser(g, 0);
  // Le propriétaire de l'application Discord devient admin du dashboard automatiquement
  try {
    const app = await client.application.fetch();
    const proprio = app.owner?.members ? [...app.owner.members.values()].map(m => m.user) : [app.owner].filter(Boolean);
    for (const u of proprio) {
      if (!u?.id) continue;
      const { error } = await db().from('admins').upsert({ discord_id: u.id, nom: u.username }, { onConflict: 'discord_id', ignoreDuplicates: true });
      if (error) console.error('[admins]', error.message); else console.log(`👑 ${u.username} peut ouvrir le dashboard`);
    }
  } catch (e) { console.error('[admins]', e.message); }
  for (const m of modules) {
    if (m.demarrer) m.demarrer(client).catch?.(e => console.error(`[${m.nom}]`, e.message));
    for (const t of [m.minuteur, ...(m.minuteurs || [])].filter(Boolean)) boucle(t.fn, t.intervalle);
  }
  boucle(c => traiterActions(c, actions), 4000);
});

process.on('unhandledRejection', e => { if (!/disallowed intents/i.test(String(e?.message))) console.error('[promesse]', e); });
client.login(env.token).catch(async (e) => {
  if (/disallowed intents/i.test(e.message)) {
    console.error('\n❌ Discord refuse la connexion : active « Server Members Intent » et « Message Content Intent »\n   (Developer Portal > ton application > Bot > Privileged Gateway Intents > Save Changes).\n   Nouvel essai dans 60 secondes…\n');
    await new Promise(r => setTimeout(r, 60_000));
  } else if (/invalid token|TokenInvalid/i.test(e.code || e.message)) {
    console.error('\n❌ Token invalide : recopie DISCORD_TOKEN dans bot/.env (Bot > Reset Token).\n');
    await new Promise(r => setTimeout(r, 60_000));
  } else console.error('❌', e.message);
  process.exit(1);
});
