// Niveaux : XP par message, annonces, rôles récompenses, /rang, /classement, /xp (admin).
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { db, getConfig } = require('../config');
const { embed, ok, erreur, remplir, nombre, hasard, repondre } = require('../outils');

// XP pour passer du niveau n au niveau n+1 (même courbe que les bots connus)
const xpPourNiveau = n => 5 * n * n + 50 * n + 100;
function niveauDepuisXp(xp) {
  let n = 0, reste = Number(xp);
  while (reste >= xpPourNiveau(n)) { reste -= xpPourNiveau(n); n++; }
  return { niveau: n, xpDansNiveau: reste, xpRequis: xpPourNiveau(n) };
}

const cooldowns = new Map();

async function appliquerRecompenses(membre, conf, niveau) {
  const r = (conf.niveaux.recompenses || []).filter(x => x.role && Number(x.niveau) <= niveau).sort((a, b) => a.niveau - b.niveau);
  if (!r.length) return;
  const aDonner = conf.niveaux.cumulerRecompenses ? r.map(x => x.role) : [r[r.length - 1].role];
  const aRetirer = conf.niveaux.cumulerRecompenses ? [] : r.slice(0, -1).map(x => x.role);
  const me = membre.guild.members.me;
  const ok = id => { const role = membre.guild.roles.cache.get(id); return role && role.position < me.roles.highest.position; };
  const add = aDonner.filter(id => ok(id) && !membre.roles.cache.has(id));
  const rem = aRetirer.filter(id => ok(id) && membre.roles.cache.has(id));
  if (add.length) await membre.roles.add(add, `Niveau ${niveau}`).catch(() => {});
  if (rem.length) await membre.roles.remove(rem, `Niveau ${niveau}`).catch(() => {});
}

async function definirXp(guild, user, xp) {
  const { niveau } = niveauDepuisXp(xp);
  await db().from('niveaux').upsert({ guild_id: guild.id, user_id: user.id, user_tag: user.tag, xp, niveau });
  return niveau;
}

const commandes = [
  new SlashCommandBuilder().setName('rang').setDescription('Voir ton niveau (ou celui d\'un membre)').addUserOption(o => o.setName('membre').setDescription('Membre')),
  new SlashCommandBuilder().setName('classement').setDescription('Classement du serveur')
    .addStringOption(o => o.setName('type').setDescription('Niveaux ou argent').addChoices({ name: 'Niveaux', value: 'xp' }, { name: 'Argent', value: 'argent' }))
    .addIntegerOption(o => o.setName('page').setDescription('Page').setMinValue(1)),
  new SlashCommandBuilder().setName('xp').setDescription('Gérer l\'XP (admin)').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand(s => s.setName('ajouter').setDescription('Ajouter de l\'XP').addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)).addIntegerOption(o => o.setName('quantite').setDescription('XP').setRequired(true).setMinValue(1)))
    .addSubcommand(s => s.setName('retirer').setDescription('Retirer de l\'XP').addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)).addIntegerOption(o => o.setName('quantite').setDescription('XP').setRequired(true).setMinValue(1)))
    .addSubcommand(s => s.setName('niveau').setDescription('Fixer le niveau').addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true)).addIntegerOption(o => o.setName('niveau').setDescription('Niveau').setRequired(true).setMinValue(0).setMaxValue(500)))
    .addSubcommand(s => s.setName('reset').setDescription('Remettre à zéro').addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))),
];

function barre(p, n = 14) { const plein = Math.round(p * n); return '▰'.repeat(plein) + '▱'.repeat(n - plein); }

const executer = {
  async rang(i, conf) {
    if (!conf.niveaux.actif) return repondre(i, { embeds: [erreur('Le système de niveaux est désactivé sur ce serveur.')], ephemeral: true });
    const user = i.options.getUser('membre') || i.user;
    const { data } = await db().from('niveaux').select('xp, messages').eq('guild_id', i.guild.id).eq('user_id', user.id).maybeSingle();
    const xp = Number(data?.xp || 0);
    const { count } = await db().from('niveaux').select('user_id', { count: 'exact', head: true }).eq('guild_id', i.guild.id).gt('xp', xp);
    const n = niveauDepuisXp(xp);
    return repondre(i, { embeds: [embed(conf, {
      titre: `Rang de ${user.displayName ?? user.username}`, miniature: user.displayAvatarURL(),
      champs: [
        { nom: 'Niveau', valeur: `**${n.niveau}**`, inline: true },
        { nom: 'Position', valeur: `#${(count || 0) + 1}`, inline: true },
        { nom: 'Messages', valeur: nombre(data?.messages), inline: true },
        { nom: 'Progression', valeur: `${barre(n.xpDansNiveau / n.xpRequis)}\n${nombre(n.xpDansNiveau)} / ${nombre(n.xpRequis)} XP · total ${nombre(xp)}` },
      ],
    })] });
  },
  async classement(i, conf) {
    const type = i.options.getString('type') || 'xp';
    const page = (i.options.getInteger('page') || 1) - 1;
    const table = type === 'xp' ? 'niveaux' : 'economie';
    const col = type === 'xp' ? 'xp' : 'solde';
    const { data } = await db().from(table).select(`user_id, user_tag, ${col}${type === 'xp' ? '' : ', banque'}`).eq('guild_id', i.guild.id).order(col, { ascending: false }).range(page * 10, page * 10 + 9);
    if (!data?.length) return repondre(i, { embeds: [embed(conf, { description: 'Personne dans le classement pour l\'instant.' })] });
    const medailles = ['🥇', '🥈', '🥉'];
    const lignes = data.map((r, k) => {
      const pos = page * 10 + k;
      const val = type === 'xp' ? `niv. **${niveauDepuisXp(r.xp).niveau}** · ${nombre(r.xp)} XP` : `**${nombre(r.solde)}** ${conf.economie.symbole}`;
      return `${medailles[pos] || `\`${pos + 1}.\``} <@${r.user_id}> — ${val}`;
    });
    return repondre(i, { embeds: [embed(conf, { titre: type === 'xp' ? '🏆 Classement des niveaux' : `💰 Classement ${conf.economie.nomMonnaie}`, description: lignes.join('\n'), pied: `Page ${page + 1}` })], allowedMentions: { parse: [] } });
  },
  async xp(i, conf) {
    const sub = i.options.getSubcommand();
    const user = i.options.getUser('membre');
    const { data } = await db().from('niveaux').select('xp').eq('guild_id', i.guild.id).eq('user_id', user.id).maybeSingle();
    let xp = Number(data?.xp || 0);
    if (sub === 'ajouter') xp += i.options.getInteger('quantite');
    if (sub === 'retirer') xp = Math.max(0, xp - i.options.getInteger('quantite'));
    if (sub === 'reset') xp = 0;
    if (sub === 'niveau') { const cible = i.options.getInteger('niveau'); xp = 0; for (let k = 0; k < cible; k++) xp += xpPourNiveau(k); }
    const niveau = await definirXp(i.guild, user, xp);
    const membre = await i.guild.members.fetch(user.id).catch(() => null);
    if (membre) await appliquerRecompenses(membre, conf, niveau);
    return repondre(i, { embeds: [ok(conf, `${user} est maintenant niveau **${niveau}** (${nombre(xp)} XP).`)] });
  },
};

module.exports = {
  nom: 'niveaux', commandes, executer, niveauDepuisXp, xpPourNiveau,
  evenements: {
    messageCreate: async (client, msg) => {
      if (!msg.guild || msg.author.bot || msg._automod) return;
      const conf = await getConfig(msg.guild.id);
      const n = conf.niveaux;
      if (!n.actif || n.salonsSansXp?.includes(msg.channel.id) || n.rolesSansXp?.some(r => msg.member?.roles.cache.has(r))) return;
      const cle = `${msg.guild.id}:${msg.author.id}`;
      if (Date.now() - (cooldowns.get(cle) || 0) < n.cooldown * 1000) return;
      cooldowns.set(cle, Date.now());
      const gain = hasard(n.xpMin, Math.max(n.xpMin, n.xpMax));
      try {
        const { data, error } = await db().rpc('ajouter_xp', { p_guild: msg.guild.id, p_user: msg.author.id, p_tag: msg.author.tag, p_xp: gain });
        if (error) throw error;
        const ligne = Array.isArray(data) ? data[0] : data;
        const nouveau = niveauDepuisXp(ligne.xp).niveau;
        if (nouveau > ligne.niveau) {
          await db().from('niveaux').update({ niveau: nouveau }).eq('guild_id', msg.guild.id).eq('user_id', msg.author.id);
          await appliquerRecompenses(msg.member, conf, nouveau);
          const salon = (n.salonAnnonce && msg.guild.channels.cache.get(n.salonAnnonce)) || msg.channel;
          await salon.send({ content: remplir(n.message, { membre: `${msg.author}`, pseudo: msg.author.username, niveau: nouveau, serveur: msg.guild.name }), allowedMentions: { users: [msg.author.id] } }).catch(() => {});
        }
      } catch (e) { console.error('[niveaux]', e.message); }
    },
  },
};
