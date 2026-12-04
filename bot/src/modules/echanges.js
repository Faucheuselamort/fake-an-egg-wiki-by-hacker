// Trading Plaza du site : quand un joueur accepte le trade d'un autre,
// 1. le bot ouvre un « ticket de trade » : un salon privé rien que pour les deux joueurs (différent des tickets de support) ;
// 2. il prévient les deux joueurs en message privé, avec le lien du ticket (et dans un salon de secours si les MP sont fermés).
// Dans le ticket : chacun clique « Trade done » une fois le trade fait en jeu (le ticket se ferme quand les deux ont confirmé),
// « Call staff » pour appeler un modérateur, ou « Cancel » pour annuler. Un ticket inactif se ferme tout seul.
const { ChannelType, PermissionFlagsBits: P, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } = require('discord.js');
const { db, getConfig } = require('../config');
const { embed, erreur } = require('../outils');
const JEU = require('../../../shared/jeu.json');
const CONFIG_SITE = (() => { try { return require('../../../web/site.config.json'); } catch { return {}; } })();

const SITE = (process.env.SITE_URL || CONFIG_SITE.urlSite || 'https://faucheuselamort.github.io/fake-an-egg-wiki-by-hacker').replace(/\/$/, '').replace(/^(?!https?:\/\/)/, 'https://');
const TRAITS = Object.fromEntries(JEU.traits.map(t => [t.nom, t]));
const VERT = 0x39FF6A, ROUGE = 0xE5484D, JAUNE = 0xF5C542;

// Une ligne de pet lisible : « 2× Hacked Peafowl (#7) · 🌑 Eclipse »
function lignePet(l) {
  const qte = Number(l.quantite) > 1 ? `${l.quantite}× ` : '';
  const mut = l.mutation && l.mutation !== 'Normal' ? `${l.mutation} ` : '';
  const traits = (l.traits || []).map(n => `${TRAITS[n]?.emoji || ''} ${n}`.trim()).join(', ');
  const serie = l.serie ? ` (#${l.serie})` : '';
  return `• ${qte}${mut}**${l.pet || '?'}**${serie}${traits ? ` · ${traits}` : ''}`;
}
const liste = (ls) => (Array.isArray(ls) && ls.length ? ls.map(lignePet).join('\n') : '—').slice(0, 1024);
const qui = (nom, discord, roblox) => `<@${discord}>${nom ? ` (${nom})` : ''}${roblox ? `\nRoblox: **${roblox}**` : ''}`;

// Textes des MP, dans la langue que chaque joueur utilisait sur le site (anglais par défaut)
const TXT = {
  en: {
    tAuteur: '🤝 Your trade was accepted!', dAuteur: (q) => `${q}\naccepted your trade on the site. Meet in game to do it.`,
    tAccepteur: '✅ Trade accepted', dAccepteur: (q) => `You accepted the trade of ${q}.\nThey have just been notified. Meet in game to do it.`,
    donnes: '📤 You give', recois: '📥 You get', pied: 'Fake an Egg · Trading Plaza', mpFermes: '(your DMs are closed)',
    ticket: (s) => `💬 Your private trade ticket: ${s}`,
  },
  fr: {
    tAuteur: '🤝 Ton trade a été accepté !', dAuteur: (q) => `${q}\na accepté ton trade sur le site. Retrouvez-vous en jeu pour le faire.`,
    tAccepteur: '✅ Trade accepté', dAccepteur: (q) => `Tu as accepté le trade de ${q}.\nIl vient d'être prévenu. Retrouvez-vous en jeu pour le faire.`,
    donnes: '📤 Tu donnes', recois: '📥 Tu reçois', pied: 'Fake an Egg · Trading Plaza', mpFermes: '(vos MP sont fermés)',
    ticket: (s) => `💬 Ton ticket de trade privé : ${s}`,
  },
};
const txt = (l) => TXT[l] || TXT.en;

async function envoyerMP(client, idDiscord, contenu) {
  if (!idDiscord) return false;
  try { const u = await client.users.fetch(idDiscord); await u.send(contenu); return true; } catch { return false; }
}

// Premier serveur où les tickets de trade sont activés ET où les deux joueurs sont membres
async function serveurDuTicket(client, o) {
  for (const g of client.guilds.cache.values()) {
    const conf = await getConfig(g.id).catch(() => null);
    if (!conf?.ticketsTrade?.actif) continue;
    const [a, b] = await Promise.all([g.members.fetch(o.auteur_discord).catch(() => null), g.members.fetch(o.accepteur_discord).catch(() => null)]);
    if (a && b) return { g, conf, a, b };
  }
  return null;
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

const nomSalon = (a, b) => `🤝・trade-${a}-${b}`.toLowerCase().replace(/[^\p{L}\p{N}🤝・_-]+/gu, '').slice(0, 90);
const boutons = (id, staffAppele) => new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId(`tt_ok:${id}`).setLabel('Trade done').setEmoji('✅').setStyle(ButtonStyle.Success),
  new ButtonBuilder().setCustomId(`tt_staff:${id}`).setLabel(staffAppele ? 'Staff called' : 'Call staff').setEmoji('🛡️').setStyle(ButtonStyle.Secondary).setDisabled(!!staffAppele),
  new ButtonBuilder().setCustomId(`tt_annuler:${id}`).setLabel('Cancel trade').setEmoji('✖️').setStyle(ButtonStyle.Danger),
);
const etatConfirmations = (o) => `${o.auteur_ok ? '✅' : '⏳'} <@${o.auteur_discord}>\n${o.accepteur_ok ? '✅' : '⏳'} <@${o.accepteur_discord}>`;

function embedTicket(o, t) {
  return embed({}, {
    titre: '🤝 Trade ticket',
    description: [
      `Private room for ${qui(o.auteur_nom, o.auteur_discord, o.auteur_roblox)}\nand ${qui(o.accepteur_nom, o.accepteur_discord, o.accepteur_roblox)}`,
      '',
      '**How it works**',
      '1. Agree on a time and meet in game.',
      '2. Check every pet, mutation, trait and serial **in the in-game trade window** before accepting.',
      '3. Once the trade is done, **both** click ✅ *Trade done*: the ticket closes.',
      '',
      '⚠️ Never give a pet first "to trust", never share your password. Any problem: 🛡️ *Call staff*.',
    ].join('\n'),
    champs: [
      { nom: `📤 ${o.auteur_nom || 'Player 1'} gives`, valeur: liste(o.donne), inline: true },
      { nom: `📤 ${o.accepteur_nom || 'Player 2'} gives`, valeur: liste(o.veut), inline: true },
      { nom: 'Confirmations', valeur: etatConfirmations(o) },
    ],
    pied: `Trading Plaza · ticket closes after ${t.heuresInactivite || 24} h without messages`,
  }).setColor(VERT);
}

// Ouvre le salon privé du trade. Renvoie le salon, ou null si les tickets de trade sont désactivés / impossibles.
async function ouvrirTicket(client, o) {
  const s = await serveurDuTicket(client, o);
  if (!s) return null;
  const { g, conf, a, b } = s;
  const t = conf.ticketsTrade;
  const staff = (t.rolesStaff || []).filter(r => g.roles.cache.has(r));
  const lecture = [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AttachFiles, P.EmbedLinks];
  const salon = await g.channels.create({
    name: nomSalon(a.user.username, b.user.username), type: ChannelType.GuildText,
    parent: t.categorie && g.channels.cache.has(t.categorie) ? t.categorie : null,
    topic: `Trading Plaza · ${a.user.tag} ⇄ ${b.user.tag} · trade ${o.id}`,
    permissionOverwrites: [
      { id: g.roles.everyone.id, deny: [P.ViewChannel] },
      { id: a.id, allow: lecture }, { id: b.id, allow: lecture },
      { id: client.user.id, allow: [...lecture, P.ManageChannels] },
      ...(t.staffVoit ? staff.map(r => ({ id: r, allow: lecture })) : []),
    ],
    reason: 'Trading Plaza : trade accepté',
  });
  await db().from('trade_offres').update({ ticket_guild: g.id, ticket_salon: salon.id, ticket_statut: 'ouvert' }).eq('id', o.id);
  await salon.send({ content: `${a} ${b}`, embeds: [embedTicket(o, t)], components: [boutons(o.id, false)], allowedMentions: { users: [a.id, b.id] } });
  return salon;
}

async function notifierTrades(client) {
  const { data, error } = await db().from('trade_offres').select('*').eq('statut', 'accepte').eq('notifie', false).limit(20);
  if (error) { if (!/trade_offres/.test(error.message)) console.error('[echanges]', error.message); return; }
  for (const o of data || []) {
    // On marque d'abord, pour ne jamais prévenir deux fois même si Discord est lent
    const { data: pris } = await db().from('trade_offres').update({ notifie: true }).eq('id', o.id).eq('notifie', false).select('id');
    if (!pris?.length) continue;
    const salon = await ouvrirTicket(client, o).catch(e => { console.error('[echanges] ticket', e.message); return null; });
    const A = txt(o.auteur_langue), B = txt(o.accepteur_langue);
    const lien = `${SITE}/echanges/`;
    const pourAuteur = embed({}, {
      titre: A.tAuteur,
      description: A.dAuteur(qui(o.accepteur_nom, o.accepteur_discord, o.accepteur_roblox)) + (salon ? `\n\n${A.ticket(salon)}` : ''),
      champs: [{ nom: A.donnes, valeur: liste(o.donne), inline: true }, { nom: A.recois, valeur: liste(o.veut), inline: true }],
      pied: A.pied,
    });
    const pourAccepteur = embed({}, {
      titre: B.tAccepteur,
      description: B.dAccepteur(qui(o.auteur_nom, o.auteur_discord, o.auteur_roblox)) + (salon ? `\n\n${B.ticket(salon)}` : ''),
      champs: [{ nom: B.donnes, valeur: liste(o.veut), inline: true }, { nom: B.recois, valeur: liste(o.donne), inline: true }],
      pied: B.pied,
    });
    const okA = await envoyerMP(client, o.auteur_discord, { embeds: [pourAuteur], content: lien });
    const okB = await envoyerMP(client, o.accepteur_discord, { embeds: [pourAccepteur] });
    // Pas besoin du salon de secours si le ticket est ouvert : les deux y sont déjà mentionnés
    if ((!okA || !okB) && !salon) {
      const s = await salonSecours(client);
      const mentions = [!okA && o.auteur_discord, !okB && o.accepteur_discord].filter(Boolean).map(id => `<@${id}>`).join(' ');
      if (s) await s.c.send({ content: `${mentions} ${(okA ? B : A).mpFermes}`, embeds: [okA ? pourAccepteur : pourAuteur], allowedMentions: { users: [o.auteur_discord, o.accepteur_discord].filter(Boolean) } }).catch(() => {});
    }
    console.log(`[echanges] trade ${o.id} accepté : ticket ${salon ? salon.name : 'non'}, MP auteur ${okA ? 'ok' : 'échec'}, MP accepteur ${okB ? 'ok' : 'échec'}`);
  }
}

// Ferme un ticket de trade : transcription dans le salon de logs, puis suppression du salon
async function fermerTicket(salon, o, statut, raison) {
  await db().from('trade_offres').update({ ticket_statut: statut }).eq('id', o.id);
  const conf = await getConfig(salon.guild.id).catch(() => ({}));
  const msgs = await salon.messages.fetch({ limit: 100 }).catch(() => null);
  const transcript = msgs ? [...msgs.values()].reverse().map(m => `[${new Date(m.createdTimestamp).toISOString().slice(0, 16).replace('T', ' ')}] ${m.author.tag}: ${m.content}${m.embeds.length ? ' [embed]' : ''}${m.attachments.size ? ` [${m.attachments.map(a => a.url).join(' ')}]` : ''}`).join('\n') : '';
  const logs = conf.ticketsTrade?.salonLogs && salon.guild.channels.cache.get(conf.ticketsTrade.salonLogs);
  const couleur = statut === 'termine' ? VERT : statut === 'annule' ? ROUGE : JAUNE;
  if (logs?.isTextBased()) {
    await logs.send({
      embeds: [embed(conf, { titre: `🤝 ${salon.name} closed`, description: `<@${o.auteur_discord}> ⇄ <@${o.accepteur_discord}>\n${raison}`, champs: [{ nom: `${o.auteur_nom || 'Player 1'} gives`, valeur: liste(o.donne), inline: true }, { nom: `${o.accepteur_nom || 'Player 2'} gives`, valeur: liste(o.veut), inline: true }] }).setColor(couleur)],
      files: transcript ? [new AttachmentBuilder(Buffer.from(transcript, 'utf8'), { name: `${salon.name}.txt` })] : [],
    }).catch(() => {});
  }
  setTimeout(() => salon.delete(`Ticket de trade : ${statut}`).catch(() => {}), 10_000);
}

async function offreDuSalon(i, id) {
  const { data: o } = await db().from('trade_offres').select('*').eq('id', id).maybeSingle();
  if (!o || o.ticket_salon !== i.channel.id || o.ticket_statut !== 'ouvert') { await i.reply({ embeds: [erreur('This trade ticket is already closed.')], ephemeral: true }); return null; }
  return o;
}
const estJoueur = (o, userId) => userId === o.auteur_discord || userId === o.accepteur_discord;
const estStaffTrade = (i, conf) => i.member.permissions.has(P.ManageChannels) || (conf.ticketsTrade?.rolesStaff || []).some(r => i.member.roles.cache.has(r));

const composants = {
  // ✅ Chaque joueur confirme ; quand les deux ont confirmé, le ticket se ferme
  async tt_ok(i, conf, [id]) {
    const o = await offreDuSalon(i, id); if (!o) return;
    if (!estJoueur(o, i.user.id)) return i.reply({ embeds: [erreur('Only the two traders can confirm.')], ephemeral: true });
    const champ = i.user.id === o.auteur_discord ? 'auteur_ok' : 'accepteur_ok';
    const { data: maj } = await db().from('trade_offres').update({ [champ]: true }).eq('id', o.id).select('*').single();
    const fini = maj.auteur_ok && maj.accepteur_ok;
    await i.update({ embeds: [embedTicket(maj, conf.ticketsTrade || {})], components: fini ? [] : [boutons(o.id, maj.staff_appele)] });
    if (fini) {
      await i.channel.send({ embeds: [embed(conf, { description: '🎉 **Trade completed!** Thanks for using the Trading Plaza. This ticket closes in 10 seconds.' }).setColor(VERT)] });
      await fermerTicket(i.channel, maj, 'termine', '✅ Trade completed (confirmed by both players).');
    } else {
      await i.channel.send({ content: `✅ ${i.user} confirmed. Waiting for <@${champ === 'auteur_ok' ? o.accepteur_discord : o.auteur_discord}>.`, allowedMentions: { users: [champ === 'auteur_ok' ? o.accepteur_discord : o.auteur_discord] } });
    }
  },
  // 🛡️ Appelle le staff une seule fois (et lui ouvre le salon s'il ne le voyait pas)
  async tt_staff(i, conf, [id]) {
    const o = await offreDuSalon(i, id); if (!o) return;
    if (!estJoueur(o, i.user.id)) return i.reply({ embeds: [erreur('Only the two traders can call the staff.')], ephemeral: true });
    const staff = (conf.ticketsTrade?.rolesStaff || []).filter(r => i.guild.roles.cache.has(r));
    for (const r of staff) await i.channel.permissionOverwrites.edit(r, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true }).catch(() => {});
    const { data: maj } = await db().from('trade_offres').update({ staff_appele: true }).eq('id', o.id).select('*').single();
    await i.update({ components: [boutons(o.id, true)] });
    await i.channel.send({
      content: `🛡️ ${i.user} needs help. ${staff.map(r => `<@&${r}>`).join(' ') || '(no staff role set in the dashboard)'}`,
      allowedMentions: { roles: staff },
    });
    return maj;
  },
  // ✖️ Un joueur (ou le staff) annule : on demande confirmation
  async tt_annuler(i, conf, [id]) {
    const o = await offreDuSalon(i, id); if (!o) return;
    if (!estJoueur(o, i.user.id) && !estStaffTrade(i, conf)) return i.reply({ embeds: [erreur('Only the traders or the staff can cancel.')], ephemeral: true });
    return i.reply({
      embeds: [embed(conf, { description: 'Cancel this trade and close the ticket?' }).setColor(ROUGE)],
      components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`tt_annuler_oui:${id}`).setLabel('Yes, cancel').setStyle(ButtonStyle.Danger))],
      ephemeral: true,
    });
  },
  async tt_annuler_oui(i, conf, [id]) {
    const o = await offreDuSalon(i, id); if (!o) return;
    await i.update({ embeds: [embed(conf, { description: 'Trade cancelled.' })], components: [] });
    await i.channel.send({ embeds: [embed(conf, { description: `✖️ ${i.user} cancelled the trade. This ticket closes in 10 seconds.` }).setColor(ROUGE)] });
    await fermerTicket(i.channel, o, 'annule', `✖️ Cancelled by ${i.user}.`);
  },
};

// Ferme les tickets sans message depuis X heures (réglable dans le dashboard)
async function fermerInactifs(client) {
  const { data } = await db().from('trade_offres').select('*').eq('ticket_statut', 'ouvert').limit(50);
  for (const o of data || []) {
    const g = client.guilds.cache.get(o.ticket_guild); if (!g) continue;
    const salon = await g.channels.fetch(o.ticket_salon).catch(() => null);
    if (!salon) { await db().from('trade_offres').update({ ticket_statut: 'expire' }).eq('id', o.id); continue; }
    const conf = await getConfig(g.id).catch(() => ({}));
    const heures = conf.ticketsTrade?.heuresInactivite || 24;
    const dernier = (await salon.messages.fetch({ limit: 1 }).catch(() => null))?.first()?.createdTimestamp || salon.createdTimestamp;
    if (Date.now() - dernier > heures * 3600_000) {
      await salon.send({ embeds: [embed(conf, { description: `⏰ No message for ${heures} h: this ticket closes in 10 seconds.` }).setColor(JAUNE)] }).catch(() => {});
      await fermerTicket(salon, o, 'expire', `⏰ Closed after ${heures} h without messages.`);
    }
  }
}

module.exports = {
  nom: 'echanges', lignePet, composants,
  minuteurs: [{ intervalle: 10_000, fn: notifierTrades }, { intervalle: 10 * 60_000, fn: fermerInactifs }],
};
