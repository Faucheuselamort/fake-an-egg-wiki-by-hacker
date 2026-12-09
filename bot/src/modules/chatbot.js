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

// Réponse en embed, avec les liens vers le site si SITE_URL est réglé
function construire(conf, question) {
  const r = repondre(question);
  const liens = env.siteUrl && r.liens.length ? '\n\n' + r.liens.map(l => `[${l.texte} →](${env.siteUrl}${l.chemin})`).join(' · ') : '';
  return embed(conf, { titre: `🤖 ${question.slice(0, 200)}`, description: r.texte + liens, pied: r.langue === 'fr' ? 'Wiki Fake an Egg · /ask' : 'Fake an Egg Wiki · /ask' });
}

// Anti-spam : 1 question toutes les 3 secondes par membre
const derniere = new Map();
const tropVite = id => { const t = Date.now(); if (t - (derniere.get(id) || 0) < 3000) return true; derniere.set(id, t); return false; };

module.exports = {
  nom: 'chatbot', commandes,
  executer: {
    ask: async (i, conf) => {
      const q = i.options.getString('question', true);
      return i.reply({ embeds: [construire(conf, q)], allowedMentions: { parse: [] } });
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
      await msg.reply({ embeds: [construire(conf, q || 'help')], allowedMentions: { repliedUser: false, parse: [] } });
    },
  },
};
