// Modération : ban, unban, kick, mute (timeout), unmute, warn, sanctions, clear, slowmode, lock/unlock.
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { db } = require('../config');
const { embed, ok, erreur, parseDuree, formatDuree, peutSanctionner, repondre } = require('../outils');
const { journaliser } = require('./logs');

const P = PermissionFlagsBits;
const raisonOpt = o => o.setName('raison').setDescription('Raison').setMaxLength(500);

const commandes = [
  new SlashCommandBuilder().setName('ban').setDescription('Bannir un membre').setDefaultMemberPermissions(P.BanMembers)
    .addUserOption(o => o.setName('membre').setDescription('Membre à bannir').setRequired(true))
    .addStringOption(raisonOpt)
    .addStringOption(o => o.setName('duree').setDescription('Ban temporaire, ex : 7j, 12h (vide = définitif)'))
    .addIntegerOption(o => o.setName('supprimer_messages').setDescription('Supprimer ses messages des X derniers jours').setMinValue(0).setMaxValue(7)),
  new SlashCommandBuilder().setName('unban').setDescription('Débannir un utilisateur').setDefaultMemberPermissions(P.BanMembers)
    .addStringOption(o => o.setName('id').setDescription('ID de l\'utilisateur').setRequired(true)).addStringOption(raisonOpt),
  new SlashCommandBuilder().setName('kick').setDescription('Expulser un membre').setDefaultMemberPermissions(P.KickMembers)
    .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)).addStringOption(raisonOpt),
  new SlashCommandBuilder().setName('mute').setDescription('Rendre muet (exclusion temporaire)').setDefaultMemberPermissions(P.ModerateMembers)
    .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
    .addStringOption(o => o.setName('duree').setDescription('ex : 10m, 1h, 1j (max 28j)').setRequired(true)).addStringOption(raisonOpt),
  new SlashCommandBuilder().setName('unmute').setDescription('Retirer le mute').setDefaultMemberPermissions(P.ModerateMembers)
    .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)).addStringOption(raisonOpt),
  new SlashCommandBuilder().setName('warn').setDescription('Avertir un membre').setDefaultMemberPermissions(P.ModerateMembers)
    .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)).addStringOption(o => raisonOpt(o).setRequired(true)),
  new SlashCommandBuilder().setName('sanctions').setDescription('Historique des sanctions').setDefaultMemberPermissions(P.ModerateMembers)
    .addSubcommand(s => s.setName('voir').setDescription('Voir les sanctions d\'un membre').addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)))
    .addSubcommand(s => s.setName('supprimer').setDescription('Supprimer une sanction').addIntegerOption(o => o.setName('id').setDescription('Numéro de la sanction').setRequired(true)))
    .addSubcommand(s => s.setName('effacer').setDescription('Effacer tous les avertissements d\'un membre').addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))),
  new SlashCommandBuilder().setName('clear').setDescription('Supprimer des messages').setDefaultMemberPermissions(P.ManageMessages)
    .addIntegerOption(o => o.setName('nombre').setDescription('1 à 100').setRequired(true).setMinValue(1).setMaxValue(100))
    .addUserOption(o => o.setName('membre').setDescription('Seulement les messages de ce membre'))
    .addBooleanOption(o => o.setName('bots').setDescription('Seulement les messages de bots')),
  new SlashCommandBuilder().setName('slowmode').setDescription('Mode lent du salon').setDefaultMemberPermissions(P.ManageChannels)
    .addStringOption(o => o.setName('duree').setDescription('ex : 5s, 1m, 0 pour désactiver').setRequired(true)),
  new SlashCommandBuilder().setName('lock').setDescription('Verrouiller le salon').setDefaultMemberPermissions(P.ManageChannels).addStringOption(raisonOpt),
  new SlashCommandBuilder().setName('unlock').setDescription('Déverrouiller le salon').setDefaultMemberPermissions(P.ManageChannels),
];

async function enregistrer(guild, cible, moderateur, type, raison, dureeMs = null) {
  let id = null;
  try {
    const { data } = await db().from('sanctions').insert({
      guild_id: guild.id, user_id: cible.id, user_tag: cible.tag || cible.user?.tag, moderateur_id: moderateur?.id || null,
      type, raison: raison || null, duree_ms: dureeMs,
    }).select('id').single();
    id = data?.id;
  } catch (e) { console.error('[sanctions]', e.message); }
  const icones = { warn: '⚠️', timeout: '🔇', untimeout: '🔊', kick: '👢', ban: '🔨', unban: '♻️', automod: '🤖' };
  await journaliser(guild, 'moderation', {
    titre: `${icones[type] || '🛡️'} ${type.toUpperCase()}${id ? ` · #${id}` : ''}`,
    description: `**Membre :** ${cible.tag || cible.user?.tag} (${cible.id})\n**Par :** ${moderateur || 'Automod'}\n**Raison :** ${raison || '—'}${dureeMs ? `\n**Durée :** ${formatDuree(dureeMs)}` : ''}`,
  });
  return id;
}

async function prevenirMp(conf, user, guild, type, raison, dureeMs) {
  if (!conf.moderation.mpSanction) return;
  const mots = { warn: 'reçu un avertissement', timeout: 'été rendu muet', kick: 'été expulsé', ban: 'été banni' };
  try {
    await user.send({ embeds: [embed(conf, { titre: guild.name, description: `Tu as ${mots[type] || 'reçu une sanction'} sur **${guild.name}**.\n**Raison :** ${raison || '—'}${dureeMs ? `\n**Durée :** ${formatDuree(dureeMs)}` : ''}` })] });
  } catch { /* MP fermés */ }
}

// Débans programmés (ban temporaire)
const debansEnAttente = new Map();
function programmerDeban(guild, userId, ms) {
  const cle = `${guild.id}:${userId}`;
  clearTimeout(debansEnAttente.get(cle));
  if (ms > 2 ** 31 - 1) return; // > 24 j : rattrapé au redémarrage par verifierBansTemporaires
  debansEnAttente.set(cle, setTimeout(async () => {
    try { await guild.members.unban(userId, 'Fin du ban temporaire'); await enregistrer(guild, { id: userId, tag: userId }, null, 'unban', 'Fin du ban temporaire'); } catch { }
    debansEnAttente.delete(cle);
  }, ms));
}
async function verifierBansTemporaires(client) {
  try {
    const { data } = await db().from('sanctions').select('*').eq('type', 'ban').not('duree_ms', 'is', null).gte('created_at', new Date(Date.now() - 400 * 864e5).toISOString());
    for (const s of data || []) {
      const guild = client.guilds.cache.get(s.guild_id); if (!guild) continue;
      const reste = new Date(s.created_at).getTime() + Number(s.duree_ms) - Date.now();
      const ban = await guild.bans.fetch(s.user_id).catch(() => null);
      if (!ban) continue;
      programmerDeban(guild, s.user_id, Math.max(reste, 1000));
    }
  } catch (e) { console.error('[bans temporaires]', e.message); }
}

const executer = {
  async ban(i, conf) {
    const user = i.options.getUser('membre');
    const raison = i.options.getString('raison') || 'Aucune raison';
    const duree = parseDuree(i.options.getString('duree'));
    const membre = await i.guild.members.fetch(user.id).catch(() => null);
    if (membre) { const pb = peutSanctionner(i.member, membre, i.guild.members.me); if (pb) return repondre(i, { embeds: [erreur(pb)], ephemeral: true }); }
    await prevenirMp(conf, user, i.guild, 'ban', raison, duree);
    await i.guild.members.ban(user.id, { reason: `${raison} — par ${i.user.tag}`, deleteMessageSeconds: (i.options.getInteger('supprimer_messages') || 0) * 86400 });
    const id = await enregistrer(i.guild, user, i.user, 'ban', raison, duree);
    if (duree) programmerDeban(i.guild, user.id, duree);
    return repondre(i, { embeds: [ok(conf, `**${user.tag}** a été banni${duree ? ` pour ${formatDuree(duree)}` : ''}. (sanction #${id ?? '?'})`)] });
  },
  async unban(i, conf) {
    const id = i.options.getString('id').replace(/\D/g, '');
    const raison = i.options.getString('raison') || 'Aucune raison';
    try { await i.guild.members.unban(id, raison); } catch { return repondre(i, { embeds: [erreur('Cet utilisateur n\'est pas banni (ou ID invalide).')], ephemeral: true }); }
    await enregistrer(i.guild, { id, tag: id }, i.user, 'unban', raison);
    return repondre(i, { embeds: [ok(conf, `<@${id}> a été débanni.`)] });
  },
  async kick(i, conf) {
    const membre = i.options.getMember('membre');
    const raison = i.options.getString('raison') || 'Aucune raison';
    const pb = peutSanctionner(i.member, membre, i.guild.members.me); if (pb) return repondre(i, { embeds: [erreur(pb)], ephemeral: true });
    await prevenirMp(conf, membre.user, i.guild, 'kick', raison);
    await membre.kick(`${raison} — par ${i.user.tag}`);
    const id = await enregistrer(i.guild, membre.user, i.user, 'kick', raison);
    return repondre(i, { embeds: [ok(conf, `**${membre.user.tag}** a été expulsé. (sanction #${id ?? '?'})`)] });
  },
  async mute(i, conf) {
    const membre = i.options.getMember('membre');
    const duree = parseDuree(i.options.getString('duree'));
    const raison = i.options.getString('raison') || 'Aucune raison';
    if (!duree || duree > 28 * 864e5) return repondre(i, { embeds: [erreur('Durée invalide (ex : 10m, 2h, 1j — 28 jours maximum).')], ephemeral: true });
    const pb = peutSanctionner(i.member, membre, i.guild.members.me); if (pb) return repondre(i, { embeds: [erreur(pb)], ephemeral: true });
    await membre.timeout(duree, `${raison} — par ${i.user.tag}`);
    await prevenirMp(conf, membre.user, i.guild, 'timeout', raison, duree);
    const id = await enregistrer(i.guild, membre.user, i.user, 'timeout', raison, duree);
    return repondre(i, { embeds: [ok(conf, `**${membre.user.tag}** est muet pour ${formatDuree(duree)}. (sanction #${id ?? '?'})`)] });
  },
  async unmute(i, conf) {
    const membre = i.options.getMember('membre');
    if (!membre?.isCommunicationDisabled()) return repondre(i, { embeds: [erreur('Ce membre n\'est pas muet.')], ephemeral: true });
    await membre.timeout(null, i.options.getString('raison') || `Par ${i.user.tag}`);
    await enregistrer(i.guild, membre.user, i.user, 'untimeout', i.options.getString('raison'));
    return repondre(i, { embeds: [ok(conf, `**${membre.user.tag}** peut de nouveau parler.`)] });
  },
  async warn(i, conf) {
    const membre = i.options.getMember('membre');
    const raison = i.options.getString('raison');
    if (!membre) return repondre(i, { embeds: [erreur('Membre introuvable.')], ephemeral: true });
    const id = await enregistrer(i.guild, membre.user, i.user, 'warn', raison);
    await prevenirMp(conf, membre.user, i.guild, 'warn', raison);
    let extra = '';
    const seuil = conf.moderation.warnsAvantTimeout;
    if (seuil > 0) {
      const { count } = await db().from('sanctions').select('id', { count: 'exact', head: true }).eq('guild_id', i.guild.id).eq('user_id', membre.id).eq('type', 'warn');
      if (count && count % seuil === 0 && membre.moderatable) {
        const d = conf.moderation.dureeTimeoutAuto * 6e4;
        await membre.timeout(d, `${count} avertissements`).catch(() => {});
        await enregistrer(i.guild, membre.user, i.client.user, 'timeout', `${count} avertissements atteints`, d);
        extra = `\n🔇 ${count} avertissements : muet automatiquement pour ${formatDuree(d)}.`;
      }
    }
    return repondre(i, { embeds: [ok(conf, `**${membre.user.tag}** a été averti. (sanction #${id ?? '?'})${extra}`)] });
  },
  async sanctions(i, conf) {
    const sub = i.options.getSubcommand();
    if (sub === 'voir') {
      const user = i.options.getUser('membre');
      const { data } = await db().from('sanctions').select('*').eq('guild_id', i.guild.id).eq('user_id', user.id).order('created_at', { ascending: false }).limit(20);
      if (!data?.length) return repondre(i, { embeds: [embed(conf, { description: `Aucune sanction pour ${user}.` })], ephemeral: true });
      const lignes = data.map(s => `\`#${s.id}\` **${s.type}** · <t:${Math.floor(new Date(s.created_at) / 1000)}:d> · ${s.raison || '—'}${s.duree_ms ? ` (${formatDuree(s.duree_ms)})` : ''}`);
      return repondre(i, { embeds: [embed(conf, { titre: `Sanctions de ${user.tag}`, description: lignes.join('\n'), pied: `${data.length} dernière(s)` })], ephemeral: true });
    }
    if (sub === 'supprimer') {
      const { data } = await db().from('sanctions').delete().eq('guild_id', i.guild.id).eq('id', i.options.getInteger('id')).select('id');
      return repondre(i, { embeds: [data?.length ? ok(conf, 'Sanction supprimée.') : erreur('Sanction introuvable.')], ephemeral: true });
    }
    if (sub === 'effacer') {
      const user = i.options.getUser('membre');
      const { data } = await db().from('sanctions').delete().eq('guild_id', i.guild.id).eq('user_id', user.id).eq('type', 'warn').select('id');
      return repondre(i, { embeds: [ok(conf, `${data?.length || 0} avertissement(s) effacé(s) pour ${user}.`)], ephemeral: true });
    }
  },
  async clear(i, conf) {
    const n = i.options.getInteger('nombre');
    const membre = i.options.getUser('membre');
    const bots = i.options.getBoolean('bots');
    await i.deferReply({ ephemeral: true });
    let msgs = await i.channel.messages.fetch({ limit: 100 });
    msgs = msgs.filter(m => (!membre || m.author.id === membre.id) && (!bots || m.author.bot) && Date.now() - m.createdTimestamp < 14 * 864e5);
    const supprimes = await i.channel.bulkDelete([...msgs.values()].slice(0, n), true);
    await journaliser(i.guild, 'moderation', { titre: '🧹 Clear', description: `${supprimes.size} message(s) supprimé(s) dans ${i.channel} par ${i.user}` });
    return i.editReply({ embeds: [ok(conf, `${supprimes.size} message(s) supprimé(s).${supprimes.size < n ? ' (les messages de plus de 14 jours ne peuvent pas être supprimés en masse)' : ''}`)] });
  },
  async slowmode(i, conf) {
    const txt = i.options.getString('duree');
    const s = txt === '0' ? 0 : Math.round((parseDuree(txt) || 0) / 1000);
    if (s > 21600) return repondre(i, { embeds: [erreur('6 heures maximum.')], ephemeral: true });
    await i.channel.setRateLimitPerUser(s);
    return repondre(i, { embeds: [ok(conf, s ? `Mode lent : ${formatDuree(s * 1000)}.` : 'Mode lent désactivé.')] });
  },
  async lock(i, conf) {
    if (i.channel.type !== ChannelType.GuildText) return repondre(i, { embeds: [erreur('Uniquement dans un salon textuel.')], ephemeral: true });
    await i.channel.permissionOverwrites.edit(i.guild.roles.everyone, { SendMessages: false });
    return repondre(i, { embeds: [ok(conf, `🔒 Salon verrouillé.${i.options.getString('raison') ? ` Raison : ${i.options.getString('raison')}` : ''}`)] });
  },
  async unlock(i, conf) {
    await i.channel.permissionOverwrites.edit(i.guild.roles.everyone, { SendMessages: null });
    return repondre(i, { embeds: [ok(conf, '🔓 Salon déverrouillé.')] });
  },
};

module.exports = {
  nom: 'moderation', commandes, executer, enregistrer,
  demarrer: verifierBansTemporaires,
  actif: conf => conf.moderation.actif,
};
