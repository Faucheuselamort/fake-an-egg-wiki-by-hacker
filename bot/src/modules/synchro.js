// Lien avec le dashboard : publie salons/rôles de chaque serveur et exécute les actions demandées depuis le site.
const { ChannelType } = require('discord.js');
const { db, getConfig, oublierConfig } = require('../config');

const enAttente = new Map();

function photo(guild) {
  const salons = guild.channels.cache
    .filter(c => [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum].includes(c.type))
    .sort((a, b) => a.rawPosition - b.rawPosition)
    .map(c => ({ id: c.id, nom: c.name, parent: c.parent?.name || null }));
  const categories = guild.channels.cache.filter(c => c.type === ChannelType.GuildCategory).sort((a, b) => a.rawPosition - b.rawPosition).map(c => ({ id: c.id, nom: c.name }));
  const maxPos = guild.members.me?.roles.highest.position ?? 0;
  const roles = guild.roles.cache.filter(r => r.id !== guild.id && !r.managed).sort((a, b) => b.position - a.position)
    .map(r => ({ id: r.id, nom: r.name, couleur: r.hexColor, gerable: r.position < maxPos }));
  return { guild_id: guild.id, nom: guild.name, icone: guild.iconURL({ size: 128 }) || null, membres: guild.memberCount, salons, categories, roles, present: true, updated_at: new Date().toISOString() };
}

// Regroupe les changements rapprochés (création de 10 rôles = 1 seule écriture)
function synchroniser(guild, delai = 3000) {
  if (!guild) return;
  clearTimeout(enAttente.get(guild.id));
  enAttente.set(guild.id, setTimeout(async () => {
    enAttente.delete(guild.id);
    const { error } = await db().from('bot_guilds').upsert(photo(guild));
    if (error) console.error('[synchro]', guild.name, error.message);
  }, delai));
}

async function traiterActions(client, handlers) {
  let actions;
  try {
    const { data, error } = await db().from('actions').select('*').eq('statut', 'en_attente').order('id').limit(20);
    if (error) throw error;
    actions = data || [];
  } catch (e) { return console.error('[actions]', e.message); }
  for (const a of actions) {
    const guild = client.guilds.cache.get(a.guild_id);
    if (!guild) continue; // une autre instance du bot ? on laisse
    let statut = 'ok', erreurTxt = null;
    try {
      if (a.type === 'config') oublierConfig(a.guild_id);
      else {
        const h = handlers[a.type];
        if (!h) throw new Error(`Action inconnue : ${a.type}`);
        oublierConfig(a.guild_id); // toujours la config la plus récente
        await h(client, guild, await getConfig(a.guild_id), a.payload || {});
      }
    } catch (e) { statut = 'erreur'; erreurTxt = e.message?.slice(0, 500); }
    await db().from('actions').update({ statut, erreur: erreurTxt, traite_at: new Date().toISOString() }).eq('id', a.id);
  }
}

module.exports = {
  nom: 'synchro', photo, synchroniser, traiterActions,
  evenements: {
    guildCreate: (c, g) => synchroniser(g, 0),
    guildDelete: async (c, g) => { await db().from('bot_guilds').update({ present: false }).eq('guild_id', g.id); },
    guildUpdate: (c, a, g) => synchroniser(g),
    channelCreate: (c, ch) => synchroniser(ch.guild),
    channelDelete: (c, ch) => synchroniser(ch.guild),
    channelUpdate: (c, a, ch) => synchroniser(ch.guild),
    roleCreate: (c, r) => synchroniser(r.guild),
    roleDelete: (c, r) => synchroniser(r.guild),
    roleUpdate: (c, a, r) => synchroniser(r.guild),
    guildMemberAdd: (c, m) => synchroniser(m.guild, 60_000),
    guildMemberRemove: (c, m) => synchroniser(m.guild, 60_000),
  },
};
