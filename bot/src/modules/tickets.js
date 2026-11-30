// Tickets : panneau avec bouton, salon privé par ticket, fermeture avec transcription.
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } = require('discord.js');
const { db } = require('../config');
const { embed, ok, erreur, remplir, repondre } = require('../outils');
const { journaliser } = require('./logs');

const P = PermissionFlagsBits;

function panneau(conf) {
  const t = conf.tickets;
  return {
    embeds: [embed(conf, { titre: t.titrePanneau, description: t.messagePanneau })],
    components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_ouvrir').setLabel('Ouvrir un ticket').setEmoji('🎫').setStyle(ButtonStyle.Primary))],
  };
}

async function ouvrir(i, conf, sujet = null) {
  const t = conf.tickets;
  if (!t.actif) return repondre(i, { embeds: [erreur('Les tickets sont désactivés.')], ephemeral: true });
  const { data: ouverts } = await db().from('tickets').select('salon_id').eq('guild_id', i.guild.id).eq('user_id', i.user.id).eq('statut', 'ouvert');
  const encore = (ouverts || []).filter(x => i.guild.channels.cache.has(x.salon_id));
  if (encore.length >= (t.maxParMembre || 1)) return repondre(i, { embeds: [erreur(`Tu as déjà un ticket ouvert : <#${encore[0].salon_id}>`)], ephemeral: true });
  await i.deferReply({ ephemeral: true });
  const { data: ticket } = await db().from('tickets').insert({ guild_id: i.guild.id, user_id: i.user.id, sujet }).select('id').single();
  const num = String(ticket?.id || Date.now()).padStart(4, '0');
  const perms = [
    { id: i.guild.roles.everyone.id, deny: [P.ViewChannel] },
    { id: i.user.id, allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AttachFiles, P.EmbedLinks] },
    { id: i.client.user.id, allow: [P.ViewChannel, P.SendMessages, P.ManageChannels, P.ReadMessageHistory] },
    ...(t.rolesStaff || []).filter(r => i.guild.roles.cache.has(r)).map(r => ({ id: r, allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AttachFiles] })),
  ];
  const salon = await i.guild.channels.create({
    name: `ticket-${num}`, type: ChannelType.GuildText,
    parent: t.categorie && i.guild.channels.cache.has(t.categorie) ? t.categorie : null,
    topic: `Ticket de ${i.user.tag} (${i.user.id})${sujet ? ` · ${sujet}` : ''}`, permissionOverwrites: perms,
  });
  if (ticket?.id) await db().from('tickets').update({ salon_id: salon.id }).eq('id', ticket.id);
  await salon.send({
    content: `${i.user} ${(t.rolesStaff || []).map(r => `<@&${r}>`).join(' ')}`,
    embeds: [embed(conf, { titre: `Ticket #${num}`, description: remplir(t.messageOuverture, { membre: `${i.user}`, pseudo: i.user.username }) + (sujet ? `\n\n**Sujet :** ${sujet}` : '') })],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ticket_fermer').setLabel('Fermer').setEmoji('🔒').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('ticket_prendre').setLabel('Prendre en charge').setEmoji('🙋').setStyle(ButtonStyle.Secondary),
    )],
  });
  await journaliser(i.guild, 'moderation', { titre: '🎫 Ticket ouvert', description: `${salon} par ${i.user}` });
  return i.editReply({ embeds: [ok(conf, `Ton ticket est ouvert : ${salon}`)] });
}

async function fermer(i, conf) {
  const { data: ticket } = await db().from('tickets').select('*').eq('salon_id', i.channel.id).eq('statut', 'ouvert').maybeSingle();
  if (!ticket) return repondre(i, { embeds: [erreur('Ce salon n\'est pas un ticket ouvert.')], ephemeral: true });
  const staff = i.member.permissions.has(P.ManageChannels) || (conf.tickets.rolesStaff || []).some(r => i.member.roles.cache.has(r));
  if (!staff && ticket.user_id !== i.user.id) return repondre(i, { embeds: [erreur('Tu ne peux pas fermer ce ticket.')], ephemeral: true });
  await repondre(i, { embeds: [embed(conf, { description: '🔒 Fermeture du ticket dans 5 secondes…' })] });
  const msgs = await i.channel.messages.fetch({ limit: 100 });
  const transcript = [...msgs.values()].reverse().map(m => `[${new Date(m.createdTimestamp).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}] ${m.author.tag} : ${m.content}${m.embeds.length ? ' [embed]' : ''}${m.attachments.size ? ` [${m.attachments.map(a => a.url).join(' ')}]` : ''}`).join('\n');
  await db().from('tickets').update({ statut: 'ferme', ferme_par: i.user.id, transcript, closed_at: new Date().toISOString() }).eq('id', ticket.id);
  const fichier = () => new AttachmentBuilder(Buffer.from(transcript, 'utf8'), { name: `${i.channel.name}.txt` });
  const logs = conf.tickets.salonLogs && i.guild.channels.cache.get(conf.tickets.salonLogs);
  if (logs?.isTextBased()) await logs.send({ embeds: [embed(conf, { titre: `🔒 ${i.channel.name} fermé`, description: `Ouvert par <@${ticket.user_id}> · fermé par ${i.user}` })], files: [fichier()] }).catch(() => {});
  const auteur = await i.client.users.fetch(ticket.user_id).catch(() => null);
  if (auteur) await auteur.send({ embeds: [embed(conf, { description: `Ton ticket sur **${i.guild.name}** a été fermé. Voici la transcription.` })], files: [fichier()] }).catch(() => {});
  setTimeout(() => i.channel.delete('Ticket fermé').catch(() => {}), 5000);
}

const commandes = [
  new SlashCommandBuilder().setName('ticket').setDescription('Tickets de support')
    .addSubcommand(s => s.setName('ouvrir').setDescription('Ouvrir un ticket').addStringOption(o => o.setName('sujet').setDescription('Sujet').setMaxLength(100)))
    .addSubcommand(s => s.setName('fermer').setDescription('Fermer ce ticket'))
    .addSubcommand(s => s.setName('ajouter').setDescription('Ajouter un membre au ticket').addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)))
    .addSubcommand(s => s.setName('retirer').setDescription('Retirer un membre du ticket').addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)))
    .addSubcommand(s => s.setName('panneau').setDescription('Publier le panneau des tickets ici (admin)')),
];

const executer = {
  async ticket(i, conf) {
    const sub = i.options.getSubcommand();
    if (sub === 'ouvrir') return ouvrir(i, conf, i.options.getString('sujet'));
    if (sub === 'fermer') return fermer(i, conf);
    if (sub === 'panneau') {
      if (!i.member.permissions.has(P.ManageGuild)) return repondre(i, { embeds: [erreur('Réservé aux admins.')], ephemeral: true });
      await i.channel.send(panneau(conf));
      return repondre(i, { embeds: [ok(conf, 'Panneau publié.')], ephemeral: true });
    }
    const { data: ticket } = await db().from('tickets').select('id').eq('salon_id', i.channel.id).eq('statut', 'ouvert').maybeSingle();
    if (!ticket) return repondre(i, { embeds: [erreur('Ce salon n\'est pas un ticket.')], ephemeral: true });
    const user = i.options.getUser('membre');
    if (sub === 'ajouter') await i.channel.permissionOverwrites.edit(user.id, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true });
    else await i.channel.permissionOverwrites.delete(user.id);
    return repondre(i, { embeds: [ok(conf, `${user} ${sub === 'ajouter' ? 'ajouté au' : 'retiré du'} ticket.`)] });
  },
};

module.exports = {
  nom: 'tickets', commandes, executer,
  composants: {
    ticket_ouvrir: (i, conf) => ouvrir(i, conf),
    ticket_fermer: (i, conf) => fermer(i, conf),
    ticket_prendre: async (i, conf) => {
      const staff = i.member.permissions.has(P.ManageChannels) || (conf.tickets.rolesStaff || []).some(r => i.member.roles.cache.has(r));
      if (!staff) return i.reply({ embeds: [erreur('Réservé au staff.')], ephemeral: true });
      return i.reply({ embeds: [embed(conf, { description: `🙋 ${i.user} prend en charge ce ticket.` })] });
    },
  },
  actions: {
    async publier_panneau_tickets(client, guild, conf, payload) {
      const salon = guild.channels.cache.get(payload.salon);
      if (!salon?.isTextBased()) throw new Error('Salon introuvable');
      await salon.send(panneau(conf));
    },
  },
};
