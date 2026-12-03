// Bourse d'échanges du site : quand un joueur accepte le trade d'un autre,
// le bot prévient les deux joueurs en message privé (et dans un salon si les MP sont fermés).
const { db, getConfig } = require('../config');
const { embed, nombre } = require('../outils');
const JEU = require('../../../shared/jeu.json');
const CONFIG_SITE = (() => { try { return require('../../../web/site.config.json'); } catch { return {}; } })();

const SITE = (process.env.SITE_URL || CONFIG_SITE.urlSite || 'https://faucheuselamort.github.io/fake-an-egg-wiki-by-hacker').replace(/\/$/, '');
const MUT = Object.fromEntries(JEU.mutations.map(m => [m.nom, m.multiplicateur]));
const TRAITS = Object.fromEntries(JEU.traits.map(t => [t.nom, t]));

// Une ligne de pet lisible : « 2× Hacked Peafowl 🌑 Eclipse (#7) »
function lignePet(l) {
  const qte = Number(l.quantite) > 1 ? `${l.quantite}× ` : '';
  const mut = l.mutation && l.mutation !== 'Normal' ? `${l.mutation} ` : '';
  const traits = (l.traits || []).map(n => `${TRAITS[n]?.emoji || ''} ${n}`.trim()).join(', ');
  const serie = l.serie ? ` (#${l.serie})` : '';
  return `• ${qte}${mut}**${l.pet || '?'}**${serie}${traits ? ` · ${traits}` : ''}`;
}
const liste = (ls) => (Array.isArray(ls) && ls.length ? ls.map(lignePet).join('\n') : '—').slice(0, 1024);
const qui = (nom, discord, roblox) => `<@${discord}>${nom ? ` (${nom})` : ''}${roblox ? `\nRoblox : **${roblox}**` : ''}`;

async function envoyerMP(client, idDiscord, contenu) {
  if (!idDiscord) return false;
  try { const u = await client.users.fetch(idDiscord); await u.send(contenu); return true; } catch { return false; }
}

// Salon de secours (MP fermés) : le premier serveur qui en a configuré un
async function salonSecours(client) {
  for (const g of client.guilds.cache.values()) {
    const conf = await getConfig(g.id).catch(() => null);
    const id = conf?.fae?.salonTrades;
    if (!id) continue;
    const c = await g.channels.fetch(id).catch(() => null);
    if (c?.isTextBased()) return { c, conf };
  }
  return null;
}

async function notifierTrades(client) {
  const { data, error } = await db().from('trade_offres').select('*').eq('statut', 'accepte').eq('notifie', false).limit(20);
  if (error) { if (!/trade_offres/.test(error.message)) console.error('[echanges]', error.message); return; }
  for (const o of data || []) {
    // On marque d'abord, pour ne jamais prévenir deux fois même si Discord est lent
    const { data: pris } = await db().from('trade_offres').update({ notifie: true }).eq('id', o.id).eq('notifie', false).select('id');
    if (!pris?.length) continue;
    const conf = {};
    const lien = `${SITE}/echanges/`;
    const pourAuteur = embed(conf, {
      titre: '🤝 Ton trade a été accepté !',
      description: `${qui(o.accepteur_nom, o.accepteur_discord, o.accepteur_roblox)}\na accepté ton trade sur le site. Retrouvez-vous en jeu pour le faire.`,
      champs: [{ nom: '📤 Tu donnes', valeur: liste(o.donne), inline: true }, { nom: '📥 Tu reçois', valeur: liste(o.veut), inline: true }],
      pied: 'Fake an Egg · Bourse d\'échanges',
    });
    const pourAccepteur = embed(conf, {
      titre: '✅ Trade accepté',
      description: `Tu as accepté le trade de ${qui(o.auteur_nom, o.auteur_discord, o.auteur_roblox)}.\nIl vient d'être prévenu. Retrouvez-vous en jeu pour le faire.`,
      champs: [{ nom: '📤 Tu donnes', valeur: liste(o.veut), inline: true }, { nom: '📥 Tu reçois', valeur: liste(o.donne), inline: true }],
      pied: 'Fake an Egg · Bourse d\'échanges',
    });
    const okA = await envoyerMP(client, o.auteur_discord, { embeds: [pourAuteur], content: lien });
    const okB = await envoyerMP(client, o.accepteur_discord, { embeds: [pourAccepteur] });
    if (!okA || !okB) {
      const s = await salonSecours(client);
      const mentions = [!okA && o.auteur_discord, !okB && o.accepteur_discord].filter(Boolean).map(id => `<@${id}>`).join(' ');
      if (s) await s.c.send({ content: `${mentions} (vos MP sont fermés)`, embeds: [okA ? pourAccepteur : pourAuteur], allowedMentions: { users: [o.auteur_discord, o.accepteur_discord].filter(Boolean) } }).catch(() => {});
    }
    console.log(`[echanges] trade ${o.id} accepté : MP auteur ${okA ? 'ok' : 'échec'}, MP accepteur ${okB ? 'ok' : 'échec'}`);
  }
}

module.exports = {
  nom: 'echanges', lignePet,
  minuteurs: [{ intervalle: 10_000, fn: notifierTrades }],
};
