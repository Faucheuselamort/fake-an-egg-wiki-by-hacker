// Giveaways : lancer, participer par bouton, tirage automatique à la fin, reroll.
const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { db } = require('../config');
const { embed, ok, erreur, parseDuree, repondre } = require('../outils');
const { getConfig } = require('../config');

function tirer(participants, n) {
  const p = [...new Set(participants)];
  for (let k = p.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [p[k], p[j]] = [p[j], p[k]]; }
  return p.slice(0, n);
}

function contenuGiveaway(conf, g, fini = false) {
  const fin = Math.floor(new Date(g.fin).getTime() / 1000);
  const desc = fini
    ? `**Gagnant(s) :** ${g.resultat?.length ? g.resultat.map(u => `<@${u}>`).join(', ') : 'aucun participant 😢'}\nParticipants : ${g.participants.length}`
    : `Clique sur 🎉 pour participer !\nFin : <t:${fin}:R> (<t:${fin}:f>)\nGagnant(s) : **${g.gagnants}**${g.role_requis ? `\nRôle requis : <@&${g.role_requis}>` : ''}\nOrganisé par <@${g.organisateur}>\nParticipants : **${g.participants.length}**`;
  return {
    embeds: [embed(conf, { titre: `🎁 ${g.prix}`, description: desc, pied: fini ? 'Giveaway terminé' : `Giveaway #${g.id}` })],
    components: fini ? [] : [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`gw:${g.id}`).setEmoji('🎉').setLabel('Participer').setStyle(ButtonStyle.Primary))],
  };
}

async function terminer(client, g, reroll = false) {
  const guild = client.guilds.cache.get(g.guild_id); if (!guild) return;
  const conf = await getConfig(guild.id);
  const gagnants = tirer(g.participants, g.gagnants);
  g.resultat = gagnants; g.termine = true;
  await db().from('giveaways').update({ termine: true, resultat: gagnants }).eq('id', g.id);
  const salon = guild.channels.cache.get(g.salon_id);
  if (!salon?.isTextBased()) return gagnants;
  const msg = g.message_id ? await salon.messages.fetch(g.message_id).catch(() => null) : null;
  if (msg) await msg.edit(contenuGiveaway(conf, g, true)).catch(() => {});
  await salon.send({
    content: gagnants.length ? `🎉 ${reroll ? 'Nouveau tirage ! ' : ''}Bravo ${gagnants.map(u => `<@${u}>`).join(', ')} : vous gagnez **${g.prix}** !` : `Personne n'a participé au giveaway **${g.prix}**.`,
    allowedMentions: { users: gagnants },
  }).catch(() => {});
  return gagnants;
}

async function surveiller(client) {
  try {
    const { data } = await db().from('giveaways').select('*').eq('termine', false).lte('fin', new Date().toISOString());
    for (const g of data || []) if (client.guilds.cache.has(g.guild_id)) await terminer(client, g);
  } catch (e) { console.error('[giveaways]', e.message); }
}

const peutGerer = (i, conf) => i.member.permissions.has(PermissionFlagsBits.ManageGuild) || (conf.giveaways.rolesGestion || []).some(r => i.member.roles.cache.has(r));

const commandes = [
  new SlashCommandBuilder().setName('giveaway').setDescription('Giveaways')
    .addSubcommand(s => s.setName('lancer').setDescription('Lancer un giveaway')
      .addStringOption(o => o.setName('prix').setDescription('Ce qu\'on gagne').setRequired(true).setMaxLength(200))
      .addStringOption(o => o.setName('duree').setDescription('ex : 1h, 2j').setRequired(true))
      .addIntegerOption(o => o.setName('gagnants').setDescription('Nombre de gagnants').setMinValue(1).setMaxValue(20))
      .addChannelOption(o => o.setName('salon').setDescription('Salon (par défaut : ici)'))
      .addRoleOption(o => o.setName('role_requis').setDescription('Rôle obligatoire pour participer')))
    .addSubcommand(s => s.setName('terminer').setDescription('Terminer maintenant').addIntegerOption(o => o.setName('id').setDescription('Numéro du giveaway').setRequired(true)))
    .addSubcommand(s => s.setName('reroll').setDescription('Retirer un gagnant').addIntegerOption(o => o.setName('id').setDescription('Numéro du giveaway').setRequired(true)))
    .addSubcommand(s => s.setName('liste').setDescription('Giveaways en cours')),
];

const executer = {
  async giveaway(i, conf) {
    const sub = i.options.getSubcommand();
    if (sub === 'liste') {
      const { data } = await db().from('giveaways').select('*').eq('guild_id', i.guild.id).eq('termine', false).order('fin');
      return repondre(i, { embeds: [embed(conf, { titre: '🎁 Giveaways en cours', description: (data || []).map(g => `\`#${g.id}\` **${g.prix}** · <#${g.salon_id}> · fin <t:${Math.floor(new Date(g.fin) / 1000)}:R> · ${g.participants.length} participants`).join('\n') || 'Aucun.' })], ephemeral: true });
    }
    if (!peutGerer(i, conf)) return repondre(i, { embeds: [erreur('Tu n\'as pas la permission de gérer les giveaways.')], ephemeral: true });
    if (sub === 'lancer') {
      const duree = parseDuree(i.options.getString('duree'));
      if (!duree || duree < 10_000) return repondre(i, { embeds: [erreur('Durée invalide (ex : 30m, 2h, 3j).')], ephemeral: true });
      const salon = i.options.getChannel('salon') || i.channel;
      if (!salon.isTextBased()) return repondre(i, { embeds: [erreur('Salon invalide.')], ephemeral: true });
      const g = {
        guild_id: i.guild.id, salon_id: salon.id, prix: i.options.getString('prix'), gagnants: i.options.getInteger('gagnants') || 1,
        fin: new Date(Date.now() + duree).toISOString(), organisateur: i.user.id, role_requis: i.options.getRole('role_requis')?.id || null, participants: [],
      };
      const { data, error } = await db().from('giveaways').insert(g).select('*').single();
      if (error) throw error;
      const msg = await salon.send(contenuGiveaway(conf, data));
      await db().from('giveaways').update({ message_id: msg.id }).eq('id', data.id);
      return repondre(i, { embeds: [ok(conf, `Giveaway #${data.id} lancé dans ${salon} !`)], ephemeral: true });
    }
    const { data: g } = await db().from('giveaways').select('*').eq('guild_id', i.guild.id).eq('id', i.options.getInteger('id')).maybeSingle();
    if (!g) return repondre(i, { embeds: [erreur('Giveaway introuvable.')], ephemeral: true });
    if (sub === 'terminer') { if (g.termine) return repondre(i, { embeds: [erreur('Déjà terminé.')], ephemeral: true }); await terminer(i.client, g); return repondre(i, { embeds: [ok(conf, 'Giveaway terminé.')], ephemeral: true }); }
    if (sub === 'reroll') { if (!g.termine) return repondre(i, { embeds: [erreur('Le giveaway n\'est pas encore terminé.')], ephemeral: true }); await terminer(i.client, g, true); return repondre(i, { embeds: [ok(conf, 'Nouveau tirage effectué.')], ephemeral: true }); }
  },
};

module.exports = {
  nom: 'giveaways', commandes, executer, tirer,
  minuteur: { intervalle: 15_000, fn: surveiller },
  composants: {
    gw: async (i, conf, [id]) => {
      const { data: g } = await db().from('giveaways').select('*').eq('id', id).maybeSingle();
      if (!g || g.termine) return i.reply({ embeds: [erreur('Ce giveaway est terminé.')], ephemeral: true });
      if (g.role_requis && !i.member.roles.cache.has(g.role_requis)) return i.reply({ embeds: [erreur(`Il faut le rôle <@&${g.role_requis}> pour participer.`)], ephemeral: true });
      const { data: inscrit } = await db().rpc('rejoindre_giveaway', { p_id: Number(id), p_user: i.user.id });
      const { data: maj } = await db().from('giveaways').select('*').eq('id', id).single();
      await i.update(contenuGiveaway(conf, maj));
      return i.followUp({ embeds: [inscrit ? ok(conf, 'Tu participes ! Bonne chance 🍀') : embed(conf, { description: 'Tu ne participes plus.' })], ephemeral: true });
    },
  },
};
