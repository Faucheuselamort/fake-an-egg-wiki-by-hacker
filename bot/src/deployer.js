// Enregistre les commandes slash auprès de Discord : npm run commandes
// Avec DISCORD_GUILD_ID dans .env, les commandes apparaissent tout de suite sur ce serveur ;
// sans, elles sont globales (jusqu'à 1 h pour apparaître partout).
const { REST, Routes } = require('discord.js');
const { env } = require('./config');
const modules = require('./modules');

const corps = modules.flatMap(m => (m.commandes || []).map(c => c.toJSON()));
const noms = corps.map(c => c.name);
const doublons = noms.filter((n, k) => noms.indexOf(n) !== k);
if (doublons.length) { console.error('Commandes en double :', doublons); process.exit(1); }

if (require.main === module) {
  if (!env.token || !env.clientId) { console.error('DISCORD_TOKEN et DISCORD_CLIENT_ID sont obligatoires dans .env'); process.exit(1); }
  const rest = new REST().setToken(env.token);
  const route = env.guildTest ? Routes.applicationGuildCommands(env.clientId, env.guildTest) : Routes.applicationCommands(env.clientId);
  rest.put(route, { body: corps })
    .then(() => console.log(`✅ ${corps.length} commandes enregistrées ${env.guildTest ? 'sur le serveur de test' : 'globalement'}.`))
    .catch(e => {
      if (/Missing Access/i.test(e.message) && env.guildTest) console.error(`❌ Le bot n'est pas encore sur le serveur ${env.guildTest} (ou l'ID est faux).\n   Invite-le avec : https://discord.com/oauth2/authorize?client_id=${env.clientId}&permissions=564049734003926&scope=bot%20applications.commands\n   puis relance LANCER-BOT.bat.`);
      else console.error('❌', e.message);
      process.exit(1);
    });
}

module.exports = { corps };
