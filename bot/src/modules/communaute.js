// Sondages, rappels, infos (membre/serveur/avatar), messages embed, commandes personnalisées, /aide.
const { SlashCommandBuilder, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const { db, getConfig, env } = require('../config');
const { embed, ok, erreur, parseDuree, formatDuree, remplir, repondre, nombre } = require('../outils');

const commandes = [
  new SlashCommandBuilder().setName('sondage').setDescription('Créer un sondage')
    .addStringOption(o => o.setName('question').setDescription('Question').setRequired(true).setMaxLength(300))
    .addStringOption(o => o.setName('choix').setDescription('Choix séparés par ; (vide = Oui / Non)').setMaxLength(500))
    .addIntegerOption(o => o.setName('heures').setDescription('Durée en heures (1 à 768, défaut 24)').setMinValue(1).setMaxValue(768))
    .addBooleanOption(o => o.setName('plusieurs').setDescription('Autoriser plusieurs réponses')),
  new SlashCommandBuilder().setName('rappel').setDescription('Programmer un rappel')
    .addStringOption(o => o.setName('dans').setDescription('ex : 10m, 2h, 1j').setRequired(true))
    .addStringOption(o => o.setName('texte').setDescription('De quoi te rappeler').setRequired(true).setMaxLength(500)),
  new SlashCommandBuilder().setName('userinfo').setDescription('Infos sur un membre').addUserOption(o => o.setName('membre').setDescription('Membre')),
  new SlashCommandBuilder().setName('serverinfo').setDescription('Infos sur le serveur'),
  new SlashCommandBuilder().setName('avatar').setDescription('Afficher un avatar').addUserOption(o => o.setName('membre').setDescription('Membre')),
  new SlashCommandBuilder().setName('embed').setDescription('Envoyer un message embed (staff)').setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  new SlashCommandBuilder().setName('dire').setDescription('Faire parler le bot (staff)').setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption(o => o.setName('texte').setDescription('Texte').setRequired(true).setMaxLength(2000)),
  new SlashCommandBuilder().setName('dashboard').setDescription('Gérer qui peut ouvrir le dashboard du site').setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(s => s.setName('ajouter').setDescription('Donner l\'accès au dashboard').addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)))
    .addSubcommand(s => s.setName('retirer').setDescription('Retirer l\'accès').addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)))
    .addSubcommand(s => s.setName('liste').setDescription('Qui a accès ?')),
  new SlashCommandBuilder().setName('aide').setDescription('Liste des commandes du bot'),
];

async function envoyerRappels(client) {
  try {
    const { data } = await db().from('rappels').select('*').eq('envoye', false).lte('quand', new Date().toISOString()).limit(50);
    for (const r of data || []) {
      await db().from('rappels').update({ envoye: true }).eq('id', r.id);
      const salon = await client.channels.fetch(r.salon_id).catch(() => null);
      const texte = `⏰ <@${r.user_id}>, rappel : ${r.texte}`;
      if (salon?.isTextBased()) await salon.send({ content: texte, allowedMentions: { users: [r.user_id] } }).catch(() => {});
      else { const u = await client.users.fetch(r.user_id).catch(() => null); if (u) await u.send(texte).catch(() => {}); }
    }
  } catch (e) { console.error('[rappels]', e.message); }
}

const executer = {
  async sondage(i, conf) {
    const choix = (i.options.getString('choix') || 'Oui;Non').split(';').map(s => s.trim()).filter(Boolean).slice(0, 10);
    if (choix.length < 2) return repondre(i, { embeds: [erreur('Il faut au moins 2 choix.')], ephemeral: true });
    await i.reply({
      poll: {
        question: { text: i.options.getString('question') },
        answers: choix.map(c => ({ text: c.slice(0, 55) })),
        duration: i.options.getInteger('heures') || 24,
        allowMultiselect: !!i.options.getBoolean('plusieurs'),
      },
    });
  },
  async rappel(i, conf) {
    const ms = parseDuree(i.options.getString('dans'));
    if (!ms || ms < 30_000 || ms > 365 * 864e5) return repondre(i, { embeds: [erreur('Durée invalide (entre 30 s et 1 an, ex : 10m, 2h, 3j).')], ephemeral: true });
    await db().from('rappels').insert({ guild_id: i.guild?.id, salon_id: i.channel.id, user_id: i.user.id, texte: i.options.getString('texte'), quand: new Date(Date.now() + ms).toISOString() });
    return repondre(i, { embeds: [ok(conf, `Je te le rappelle dans ${formatDuree(ms)} (<t:${Math.floor((Date.now() + ms) / 1000)}:f>).`)], ephemeral: true });
  },
  async userinfo(i, conf) {
    const user = i.options.getUser('membre') || i.user;
    const m = await i.guild.members.fetch(user.id).catch(() => null);
    const { count } = await db().from('sanctions').select('id', { count: 'exact', head: true }).eq('guild_id', i.guild.id).eq('user_id', user.id);
    return repondre(i, { embeds: [embed(conf, {
      titre: user.tag, miniature: user.displayAvatarURL({ size: 256 }),
      champs: [
        { nom: 'ID', valeur: user.id, inline: true },
        { nom: 'Compte créé', valeur: `<t:${Math.floor(user.createdTimestamp / 1000)}:R>`, inline: true },
        { nom: 'Arrivé', valeur: m ? `<t:${Math.floor(m.joinedTimestamp / 1000)}:R>` : '—', inline: true },
        { nom: 'Sanctions', valeur: String(count || 0), inline: true },
        { nom: 'Rôles', valeur: m ? (m.roles.cache.filter(r => r.id !== i.guild.id).sort((a, b) => b.position - a.position).map(r => `${r}`).slice(0, 20).join(' ') || 'aucun') : '—' },
      ],
    })] });
  },
  async serverinfo(i, conf) {
    const g = i.guild;
    return repondre(i, { embeds: [embed(conf, {
      titre: g.name, miniature: g.iconURL({ size: 256 }),
      champs: [
        { nom: 'Propriétaire', valeur: `<@${g.ownerId}>`, inline: true },
        { nom: 'Membres', valeur: nombre(g.memberCount), inline: true },
        { nom: 'Créé', valeur: `<t:${Math.floor(g.createdTimestamp / 1000)}:D>`, inline: true },
        { nom: 'Salons', valeur: String(g.channels.cache.size), inline: true },
        { nom: 'Rôles', valeur: String(g.roles.cache.size), inline: true },
        { nom: 'Boosts', valeur: `${g.premiumSubscriptionCount || 0} (niveau ${g.premiumTier})`, inline: true },
      ],
    })] });
  },
  async avatar(i, conf) {
    const user = i.options.getUser('membre') || i.user;
    return repondre(i, { embeds: [embed(conf, { titre: `Avatar de ${user.username}`, image: user.displayAvatarURL({ size: 1024 }) })] });
  },
  async embed(i) {
    const modal = new ModalBuilder().setCustomId('embed_modal').setTitle('Message embed').addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('titre').setLabel('Titre').setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(256)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('texte').setLabel('Texte').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(4000)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('couleur').setLabel('Couleur (ex : #F5B82E)').setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(7)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('image').setLabel('Lien d\'une image (optionnel)').setStyle(TextInputStyle.Short).setRequired(false)),
    );
    return i.showModal(modal);
  },
  async dire(i, conf) {
    await i.channel.send({ content: i.options.getString('texte'), allowedMentions: { parse: [] } });
    return repondre(i, { embeds: [ok(conf, 'Envoyé.')], ephemeral: true });
  },
  async dashboard(i, conf) {
    const sub = i.options.getSubcommand();
    if (sub === 'liste') {
      const { data } = await db().from('admins').select('discord_id, nom').order('ajoute');
      return repondre(i, { embeds: [embed(conf, { titre: '🔑 Accès au dashboard', description: (data || []).map(a => `• <@${a.discord_id}> (${a.nom || a.discord_id})`).join('\n') || 'Personne.', pied: env.siteUrl || undefined })], ephemeral: true });
    }
    const user = i.options.getUser('membre');
    if (sub === 'ajouter') await db().from('admins').upsert({ discord_id: user.id, nom: user.username });
    else await db().from('admins').delete().eq('discord_id', user.id);
    return repondre(i, { embeds: [ok(conf, `${user} ${sub === 'ajouter' ? 'peut maintenant ouvrir' : 'ne peut plus ouvrir'} le dashboard.`)], ephemeral: true });
  },
  async aide(i, conf) {
    const lignes = [
      ['🛡️ Modération', '/ban /unban /kick /mute /unmute /warn /sanctions /clear /slowmode /lock /unlock'],
      ['🏆 Niveaux', '/rang /classement /xp'],
      ['💰 Économie', '/solde /daily /travail /payer /boutique /acheter /inventaire /eco'],
      ['🎫 Tickets', '/ticket ouvrir · fermer · ajouter · retirer · panneau'],
      ['🎁 Giveaways', '/giveaway lancer · terminer · reroll · liste'],
      ['🗳️ Communauté', '/sondage /rappel /userinfo /serverinfo /avatar /embed /dire /dashboard'],
      ['🥚 Fake an Egg', '/stock /meteo /ask /fae (staff)'],
    ];
    if (conf.commandesPerso.actif && conf.commandesPerso.commandes.length) lignes.push(['✨ Commandes du serveur', conf.commandesPerso.commandes.map(c => `${conf.general.prefixe}${c.nom}`).join(' ')]);
    return repondre(i, { embeds: [embed(conf, {
      titre: '📖 Aide', champs: lignes.map(([nom, valeur]) => ({ nom, valeur })),
      description: env.siteUrl ? `Dashboard et infos du jeu : ${env.siteUrl}` : undefined,
    })], ephemeral: true });
  },
};

module.exports = {
  nom: 'communaute', commandes, executer,
  minuteur: { intervalle: 20_000, fn: envoyerRappels },
  modals: {
    embed_modal: async (i, conf) => {
      const c = i.fields.getTextInputValue('couleur');
      const e = embed(conf, { titre: i.fields.getTextInputValue('titre') || undefined, description: i.fields.getTextInputValue('texte'), image: /^https?:\/\//.test(i.fields.getTextInputValue('image')) ? i.fields.getTextInputValue('image') : undefined });
      if (/^#?[0-9a-f]{6}$/i.test(c)) e.setColor(parseInt(c.replace('#', ''), 16));
      await i.channel.send({ embeds: [e] });
      return i.reply({ embeds: [ok(conf, 'Embed envoyé.')], ephemeral: true });
    },
  },
  evenements: {
    // Commandes personnalisées : !nom
    messageCreate: async (client, msg) => {
      if (!msg.guild || msg.author.bot || msg._automod) return;
      const conf = await getConfig(msg.guild.id);
      const cp = conf.commandesPerso;
      const pre = conf.general.prefixe || '!';
      if (!cp.actif || !msg.content.startsWith(pre)) return;
      const nom = msg.content.slice(pre.length).split(/\s+/)[0].toLowerCase();
      const cmd = cp.commandes.find(c => c.nom?.toLowerCase() === nom);
      if (!cmd) return;
      const texte = remplir(cmd.reponse, { membre: `${msg.author}`, pseudo: msg.author.username, serveur: msg.guild.name, nombre: msg.guild.memberCount });
      if (cmd.embed) await msg.channel.send({ embeds: [embed(conf, { description: texte })] });
      else await msg.channel.send({ content: texte, allowedMentions: { parse: [] } });
    },
  },
  actions: {
    // Message envoyé depuis le dashboard
    async envoyer_message(client, guild, conf, p) {
      const salon = guild.channels.cache.get(p.salon);
      if (!salon?.isTextBased()) throw new Error('Salon introuvable');
      const e = p.embed ? embed(conf, { titre: p.titre || undefined, description: p.texte, image: p.image || undefined }) : null;
      if (e && /^#[0-9a-f]{6}$/i.test(p.couleur || '')) e.setColor(parseInt(p.couleur.slice(1), 16));
      const m = await salon.send(e ? { embeds: [e] } : { content: p.texte, allowedMentions: { parse: ['roles', 'users'] } });
      return { messageId: m.id };
    },
  },
};
