// Chatbot simple (sans IA) : /ask <question>, ou mentionner le bot avec une question.
// Les réponses viennent des données du wiki (shared/jeu.json), via shared/chatbot.js (le même que la bulle 💬 du site).
const { SlashCommandBuilder } = require('discord.js');
const { env, getConfig } = require('../config');
const { embed } = require('../outils');
const { repondre } = require('../../../shared/chatbot');

const commandes = [
  new SlashCommandBuilder().setName('ask').setDescription('Ask the wiki bot about a pet, trait, weather, rebirth…')
    .setDescriptionLocalizations({ fr: 'Poser une question au bot du wiki (pet, trait, météo, rebirth…)' })
    .addStringOption(o => o.setName('question').setDescription('e.g. "Gold Santa Moose", "rebirth 12", "Blood Moon"')
      .setDescriptionLocalizations({ fr: 'ex. « Moose Gold Santa », « rebirth 12 », « Blood Moon »' }).setRequired(true).setMaxLength(200)),
];

// Dernier pet demandé par chaque membre (10 min), pour « et en Gold ? »
const contextes = new Map();
const DUREE_CONTEXTE = 10 * 60 * 1000;

// Réponse en embed, avec les liens vers le site si SITE_URL est réglé
function construire(conf, question, membreId, locale) {
  const avant = contextes.get(membreId);
  const r = repondre(question, {
    langueParDefaut: String(locale || '').startsWith('fr') ? 'fr' : 'en',
    contexte: avant && Date.now() - avant.t < DUREE_CONTEXTE ? avant.c : null,
    plateforme: 'discord',
  });
  if (r.contexte) contextes.set(membreId, { c: r.contexte, t: Date.now() }); else contextes.delete(membreId);
  const url = l => (/^https?:/.test(l.chemin) ? l.chemin : env.siteUrl ? env.siteUrl + l.chemin : null);
  const liens = r.liens.map(l => (url(l) ? `[${l.texte} →](${url(l)})` : null)).filter(Boolean);
  const texte = r.texte.replace(/(^|\s)_(.+?)_(?=\s|$)/g, '$1*$2*'); // italique Discord
  const description = (texte + (liens.length ? '\n\n' + liens.join(' · ') : '')).slice(0, 4000);
  return embed(conf, { titre: `🤖 ${question.slice(0, 200)}`, description, pied: r.langue === 'fr' ? 'Wiki Fake an Egg · /ask' : 'Fake an Egg Wiki · /ask' });
}

// Anti-spam : 1 question toutes les 3 secondes par membre
const derniere = new Map();
const tropVite = id => { const t = Date.now(); if (t - (derniere.get(id) || 0) < 3000) return true; derniere.set(id, t); return false; };

module.exports = {
  nom: 'chatbot', commandes,
  executer: {
    ask: async (i, conf) => {
      const q = i.options.getString('question', true);
      return i.reply({ embeds: [construire(conf, q, i.user.id, i.locale)], allowedMentions: { parse: [] } });
    },
  },
  evenements: {
    // @Bot question
    messageCreate: async (client, msg) => {
      if (!msg.guild || msg.author.bot || msg._automod || !client.user) return;
      if (!msg.mentions.users.has(client.user.id) || msg.mentions.everyone) return;
      const q = msg.content.replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '').trim();
      if (tropVite(msg.author.id)) return;
      const conf = await getConfig(msg.guild.id);
      await msg.reply({ embeds: [construire(conf, q || 'help', msg.author.id, msg.guild.preferredLocale)], allowedMentions: { repliedUser: false, parse: [] } });
    },
  },
};
