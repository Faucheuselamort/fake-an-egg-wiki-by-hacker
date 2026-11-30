// Automod : anti-spam, anti-liens, anti-invitations, anti-mentions, anti-majuscules, mots interdits.
const { PermissionFlagsBits } = require('discord.js');
const { getConfig } = require('../config');
const { embed } = require('../outils');

const historique = new Map(); // guild:user -> [timestamps]

function normaliser(t) {
  return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1!]/g, 'i').replace(/0/g, 'o').replace(/\$/g, 's');
}

// Renvoie la raison de l'infraction, ou null si le message est correct.
function analyser(msg, a, maintenant = Date.now()) {
  const contenu = msg.content || '';
  if (a.antiInvites && /(discord\.(gg|io|me|li)|discord(app)?\.com\/invite)\/\S+/i.test(contenu)) return 'Invitation Discord';
  if (a.antiLiens) {
    const liens = contenu.match(/https?:\/\/[^\s<]+/gi) || [];
    const interdit = liens.find(l => {
      let hote = ''; try { hote = new URL(l).hostname.replace(/^www\./, ''); } catch { return true; }
      return !(a.liensAutorises || []).some(d => hote === d || hote.endsWith('.' + d));
    });
    if (interdit) return 'Lien non autorisé';
  }
  if (a.antiMentions) {
    const n = (msg.mentions?.users?.size || 0) + (msg.mentions?.roles?.size || 0) + (msg.mentions?.everyone ? 5 : 0);
    if (n > a.mentionsMax) return `Trop de mentions (${n})`;
  }
  if (a.motsInterdits?.length) {
    const t = ` ${normaliser(contenu).replace(/[^a-z0-9]+/g, ' ')} `;
    const mot = a.motsInterdits.find(m => m && t.includes(` ${normaliser(m).trim()} `));
    if (mot) return 'Mot interdit';
  }
  if (a.antiMajuscules && contenu.length >= 12) {
    const lettres = contenu.replace(/[^a-zA-Z]/g, '');
    if (lettres.length >= 10 && lettres.replace(/[^A-Z]/g, '').length / lettres.length > 0.75) return 'Trop de majuscules';
  }
  if (a.antiSpam) {
    const cle = `${msg.guild.id}:${msg.author.id}`;
    const fenetre = a.spamSecondes * 1000;
    const liste = (historique.get(cle) || []).filter(t => maintenant - t < fenetre);
    liste.push(maintenant);
    historique.set(cle, liste);
    if (liste.length > a.spamMessages) { historique.delete(cle); return 'Spam'; }
  }
  return null;
}

async function sanctionner(msg, conf, raison) {
  const a = conf.automod;
  await msg.delete().catch(() => {});
  const { enregistrer } = require('./moderation');
  const membre = msg.member;
  let action = 'message supprimé';
  if (a.sanction === 'timeout' && membre?.moderatable) {
    await membre.timeout(a.dureeTimeout * 6e4, `Automod : ${raison}`).catch(() => {});
    action = `muet ${a.dureeTimeout} min`;
  } else if (a.sanction === 'kick' && membre?.kickable) {
    await membre.kick(`Automod : ${raison}`).catch(() => {}); action = 'expulsé';
  }
  await enregistrer(msg.guild, msg.author, null, 'automod', `${raison} (${action})`, a.sanction === 'timeout' ? a.dureeTimeout * 6e4 : null);
  const avert = await msg.channel.send({ embeds: [embed(conf, { description: `🤖 ${msg.author}, ton message a été retiré : **${raison}**.` })] }).catch(() => null);
  if (avert) setTimeout(() => avert.delete().catch(() => {}), 6000);
}

module.exports = {
  nom: 'automod', analyser, normaliser,
  evenements: {
    messageCreate: async (client, msg) => {
      if (!msg.guild || msg.author.bot || !msg.member) return;
      const conf = await getConfig(msg.guild.id);
      const a = conf.automod;
      if (!a.actif) return;
      if (msg.member.permissions.has(PermissionFlagsBits.ManageMessages)) return;
      if (a.salonsIgnores?.includes(msg.channel.id) || a.salonsIgnores?.includes(msg.channel.parentId)) return;
      if (a.rolesIgnores?.some(r => msg.member.roles.cache.has(r))) return;
      const raison = analyser(msg, a);
      if (raison) { msg._automod = true; await sanctionner(msg, conf, raison); }
    },
  },
};
