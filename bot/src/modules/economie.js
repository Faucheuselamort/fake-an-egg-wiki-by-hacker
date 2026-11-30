// Économie : solde, daily, travail, payer, boutique (rôles ou objets), inventaire, gestion admin.
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { db } = require('../config');
const { embed, ok, erreur, nombre, hasard, formatDuree, repondre } = require('../outils');

const METIERS = [
  'Tu as gardé l\'enclos d\'un voisin', 'Tu as fait éclore une portée d\'œufs Bunny', 'Tu as repéré un faux œuf au Scanner',
  'Tu as nettoyé la Fuse Machine', 'Tu as livré de la nourriture pour pets', 'Tu as aidé un nouveau à faire sa 1re renaissance',
  'Tu as réparé la Weather Machine', 'Tu as surveillé le requin en cage',
];

async function compte(guildId, user) {
  const { data } = await db().from('economie').select('*').eq('guild_id', guildId).eq('user_id', user.id).maybeSingle();
  return data || { solde: 0, banque: 0, dernier_daily: null, dernier_travail: null };
}
async function ajouter(guildId, user, montant) {
  const { data, error } = await db().rpc('ajouter_argent', { p_guild: guildId, p_user: user.id, p_tag: user.tag, p_montant: montant });
  if (error) throw error;
  return Number(data);
}

const commandes = [
  new SlashCommandBuilder().setName('solde').setDescription('Voir ton argent').addUserOption(o => o.setName('membre').setDescription('Membre')),
  new SlashCommandBuilder().setName('daily').setDescription('Récupérer ta récompense quotidienne'),
  new SlashCommandBuilder().setName('travail').setDescription('Travailler pour gagner de l\'argent'),
  new SlashCommandBuilder().setName('payer').setDescription('Donner de l\'argent à un membre')
    .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)).addIntegerOption(o => o.setName('montant').setDescription('Montant').setRequired(true).setMinValue(1)),
  new SlashCommandBuilder().setName('boutique').setDescription('Voir la boutique du serveur'),
  new SlashCommandBuilder().setName('acheter').setDescription('Acheter un article de la boutique')
    .addStringOption(o => o.setName('article').setDescription('Article').setRequired(true).setAutocomplete(true)),
  new SlashCommandBuilder().setName('inventaire').setDescription('Voir ton inventaire').addUserOption(o => o.setName('membre').setDescription('Membre')),
  new SlashCommandBuilder().setName('eco').setDescription('Gérer l\'économie (admin)').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand(s => s.setName('donner').setDescription('Donner de l\'argent').addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)).addIntegerOption(o => o.setName('montant').setDescription('Montant').setRequired(true).setMinValue(1)))
    .addSubcommand(s => s.setName('retirer').setDescription('Retirer de l\'argent').addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)).addIntegerOption(o => o.setName('montant').setDescription('Montant').setRequired(true).setMinValue(1)))
    .addSubcommand(s => s.setName('reset').setDescription('Remettre un membre à zéro').addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))),
];

const actifOuErreur = (i, conf) => (conf.economie.actif ? null : repondre(i, { embeds: [erreur('L\'économie est désactivée sur ce serveur.')], ephemeral: true }));
const m = (conf, n) => `**${nombre(n)}** ${conf.economie.symbole}`;

const executer = {
  async solde(i, conf) {
    if (!conf.economie.actif) return actifOuErreur(i, conf);
    const user = i.options.getUser('membre') || i.user;
    const c = await compte(i.guild.id, user);
    return repondre(i, { embeds: [embed(conf, { titre: `Porte-monnaie de ${user.username}`, champs: [{ nom: 'Solde', valeur: m(conf, c.solde), inline: true }] })] });
  },
  async daily(i, conf) {
    if (!conf.economie.actif) return actifOuErreur(i, conf);
    const c = await compte(i.guild.id, i.user);
    const depuis = c.dernier_daily ? Date.now() - new Date(c.dernier_daily).getTime() : Infinity;
    if (depuis < 864e5) return repondre(i, { embeds: [erreur(`Reviens dans ${formatDuree(864e5 - depuis)}.`)], ephemeral: true });
    const solde = await ajouter(i.guild.id, i.user, conf.economie.daily);
    await db().from('economie').update({ dernier_daily: new Date().toISOString() }).eq('guild_id', i.guild.id).eq('user_id', i.user.id);
    return repondre(i, { embeds: [ok(conf, `Tu récupères ${m(conf, conf.economie.daily)} ! Solde : ${m(conf, solde)}.`)] });
  },
  async travail(i, conf) {
    const e = conf.economie;
    if (!e.actif) return actifOuErreur(i, conf);
    const c = await compte(i.guild.id, i.user);
    const cd = e.travailCooldown * 6e4;
    const depuis = c.dernier_travail ? Date.now() - new Date(c.dernier_travail).getTime() : Infinity;
    if (depuis < cd) return repondre(i, { embeds: [erreur(`Tu es fatigué, reviens dans ${formatDuree(cd - depuis)}.`)], ephemeral: true });
    const gain = hasard(e.travailMin, Math.max(e.travailMin, e.travailMax));
    const solde = await ajouter(i.guild.id, i.user, gain);
    await db().from('economie').update({ dernier_travail: new Date().toISOString() }).eq('guild_id', i.guild.id).eq('user_id', i.user.id);
    return repondre(i, { embeds: [ok(conf, `${METIERS[hasard(0, METIERS.length - 1)]} et tu gagnes ${m(conf, gain)}. Solde : ${m(conf, solde)}.`)] });
  },
  async payer(i, conf) {
    if (!conf.economie.actif) return actifOuErreur(i, conf);
    const cible = i.options.getUser('membre'); const montant = i.options.getInteger('montant');
    if (cible.bot || cible.id === i.user.id) return repondre(i, { embeds: [erreur('Destinataire invalide.')], ephemeral: true });
    const c = await compte(i.guild.id, i.user);
    if (c.solde < montant) return repondre(i, { embeds: [erreur(`Il te manque ${m(conf, montant - c.solde)}.`)], ephemeral: true });
    await ajouter(i.guild.id, i.user, -montant);
    await ajouter(i.guild.id, cible, montant);
    return repondre(i, { embeds: [ok(conf, `Tu as donné ${m(conf, montant)} à ${cible}.`)] });
  },
  async boutique(i, conf) {
    if (!conf.economie.actif) return actifOuErreur(i, conf);
    const b = conf.economie.boutique || [];
    if (!b.length) return repondre(i, { embeds: [embed(conf, { description: 'La boutique est vide pour l\'instant.' })] });
    return repondre(i, { embeds: [embed(conf, {
      titre: '🛒 Boutique',
      champs: b.slice(0, 25).map(a => ({ nom: `${a.nom} — ${nombre(a.prix)} ${conf.economie.symbole}`, valeur: `${a.description || ''}${a.role ? `\nDonne le rôle <@&${a.role}>` : ''}` || '—' })),
      pied: 'Achète avec /acheter',
    })] });
  },
  async acheter(i, conf) {
    if (!conf.economie.actif) return actifOuErreur(i, conf);
    const id = i.options.getString('article');
    const a = (conf.economie.boutique || []).find(x => x.id === id || x.nom.toLowerCase() === id.toLowerCase());
    if (!a) return repondre(i, { embeds: [erreur('Article introuvable.')], ephemeral: true });
    if (a.role && i.member.roles.cache.has(a.role)) return repondre(i, { embeds: [erreur('Tu as déjà ce rôle.')], ephemeral: true });
    const c = await compte(i.guild.id, i.user);
    if (c.solde < a.prix) return repondre(i, { embeds: [erreur(`Il te manque ${m(conf, a.prix - c.solde)}.`)], ephemeral: true });
    if (a.role) {
      const role = i.guild.roles.cache.get(a.role);
      if (!role || role.position >= i.guild.members.me.roles.highest.position) return repondre(i, { embeds: [erreur('Je ne peux pas donner ce rôle, préviens un admin.')], ephemeral: true });
    }
    await ajouter(i.guild.id, i.user, -a.prix);
    if (a.role) await i.member.roles.add(a.role, 'Achat boutique');
    else {
      const { data } = await db().from('inventaire').select('quantite').eq('guild_id', i.guild.id).eq('user_id', i.user.id).eq('item_id', a.id).maybeSingle();
      await db().from('inventaire').upsert({ guild_id: i.guild.id, user_id: i.user.id, item_id: a.id, quantite: (data?.quantite || 0) + 1 });
    }
    return repondre(i, { embeds: [ok(conf, `Tu as acheté **${a.nom}** pour ${m(conf, a.prix)}.`)] });
  },
  async inventaire(i, conf) {
    const user = i.options.getUser('membre') || i.user;
    const { data } = await db().from('inventaire').select('*').eq('guild_id', i.guild.id).eq('user_id', user.id);
    const noms = Object.fromEntries((conf.economie.boutique || []).map(a => [a.id, a.nom]));
    const lignes = (data || []).filter(x => x.quantite > 0).map(x => `• ${noms[x.item_id] || x.item_id} ×${x.quantite}`);
    return repondre(i, { embeds: [embed(conf, { titre: `🎒 Inventaire de ${user.username}`, description: lignes.join('\n') || 'Vide.' })] });
  },
  async eco(i, conf) {
    const sub = i.options.getSubcommand(); const user = i.options.getUser('membre');
    if (sub === 'reset') { await db().from('economie').delete().eq('guild_id', i.guild.id).eq('user_id', user.id); return repondre(i, { embeds: [ok(conf, `${user} remis à zéro.`)] }); }
    const montant = i.options.getInteger('montant') * (sub === 'retirer' ? -1 : 1);
    const solde = await ajouter(i.guild.id, user, montant);
    if (solde < 0) await db().from('economie').update({ solde: 0 }).eq('guild_id', i.guild.id).eq('user_id', user.id);
    return repondre(i, { embeds: [ok(conf, `Nouveau solde de ${user} : ${m(conf, Math.max(0, solde))}.`)] });
  },
};

module.exports = {
  nom: 'economie', commandes, executer,
  autocompletion: {
    acheter: async (i, conf) => {
      const q = i.options.getFocused().toLowerCase();
      return (conf.economie.boutique || []).filter(a => a.nom.toLowerCase().includes(q)).slice(0, 25).map(a => ({ name: `${a.nom} (${a.prix})`.slice(0, 100), value: a.id }));
    },
  },
};
