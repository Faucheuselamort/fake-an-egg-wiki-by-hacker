// Journal du serveur : messages supprimés/modifiés, arrivées/départs, rôles, vocal, sanctions.
const { AuditLogEvent } = require('discord.js');
const { getConfig } = require('../config');
const { embed } = require('../outils');

async function journaliser(guild, type, contenu) {
  try {
    const conf = await getConfig(guild.id);
    const l = conf.logs;
    if (!l.actif || !l.salon || l[type] === false) return;
    const salon = guild.channels.cache.get(l.salon);
    if (!salon?.isTextBased()) return;
    await salon.send({ embeds: [embed(conf, { ...contenu, pied: contenu.pied || new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' }) })] });
  } catch (e) { console.error('[logs]', e.message); }
}

const coupe = (t, n = 1000) => (t ? (t.length > n ? t.slice(0, n) + '…' : t) : '*(vide)*');

module.exports = {
  nom: 'logs',
  journaliser,
  evenements: {
    messageDelete: async (client, msg) => {
      if (!msg.guild || msg.author?.bot) return;
      await journaliser(msg.guild, 'messages', {
        titre: '🗑️ Message supprimé',
        description: `**Auteur :** ${msg.author ? `${msg.author} (${msg.author.tag})` : 'inconnu'}\n**Salon :** ${msg.channel}\n\n${coupe(msg.content)}`,
      });
    },
    messageUpdate: async (client, avant, apres) => {
      if (!apres.guild || apres.author?.bot || avant.content === apres.content || avant.content == null) return;
      await journaliser(apres.guild, 'messages', {
        titre: '✏️ Message modifié',
        description: `**Auteur :** ${apres.author} · ${apres.channel} · [aller au message](${apres.url})`,
        champs: [{ nom: 'Avant', valeur: coupe(avant.content) }, { nom: 'Après', valeur: coupe(apres.content) }],
      });
    },
    guildMemberAdd: async (client, m) => {
      const age = Math.floor((Date.now() - m.user.createdTimestamp) / 864e5);
      await journaliser(m.guild, 'membres', {
        titre: '📥 Arrivée', miniature: m.user.displayAvatarURL(),
        description: `${m} (${m.user.tag})\nCompte créé il y a **${age} jour(s)**${age < 7 ? ' ⚠️' : ''}\nMembres : ${m.guild.memberCount}`,
      });
    },
    guildMemberRemove: async (client, m) => {
      await journaliser(m.guild, 'membres', {
        titre: '📤 Départ', miniature: m.user.displayAvatarURL(),
        description: `${m.user.tag} (${m.id})\nRôles : ${m.roles.cache.filter(r => r.id !== m.guild.id).map(r => r.name).join(', ') || 'aucun'}`,
      });
    },
    guildMemberUpdate: async (client, avant, apres) => {
      const ajoutes = apres.roles.cache.filter(r => !avant.roles.cache.has(r.id));
      const retires = avant.roles.cache.filter(r => !apres.roles.cache.has(r.id));
      if (ajoutes.size || retires.size) {
        await journaliser(apres.guild, 'roles', {
          titre: '🎭 Rôles modifiés',
          description: `${apres}\n${ajoutes.map(r => `➕ ${r}`).join('\n')}\n${retires.map(r => `➖ ${r}`).join('\n')}`.trim(),
        });
      }
      if (avant.nickname !== apres.nickname) {
        await journaliser(apres.guild, 'membres', { titre: '🏷️ Pseudo modifié', description: `${apres} : ${avant.nickname || avant.user.username} → ${apres.nickname || apres.user.username}` });
      }
    },
    voiceStateUpdate: async (client, avant, apres) => {
      const m = apres.member || avant.member; if (!m || avant.channelId === apres.channelId) return;
      let d;
      if (!avant.channelId) d = `🔊 ${m} a rejoint ${apres.channel}`;
      else if (!apres.channelId) d = `🔇 ${m} a quitté ${avant.channel}`;
      else d = `🔀 ${m} : ${avant.channel} → ${apres.channel}`;
      await journaliser(m.guild, 'vocal', { description: d });
    },
    guildBanAdd: async (client, ban) => {
      // Les bans faits par le bot sont déjà journalisés par le module modération.
      try {
        const logs = await ban.guild.fetchAuditLogs({ type: AuditLogEvent.MemberBanAdd, limit: 1 });
        const e = logs.entries.first();
        if (e?.executor?.id === client.user.id) return;
        await journaliser(ban.guild, 'moderation', { titre: '🔨 Bannissement (manuel)', description: `${ban.user.tag} par ${e?.executor ?? 'inconnu'}\nRaison : ${e?.reason || ban.reason || '—'}` });
      } catch { /* pas la permission de lire l'audit log */ }
    },
  },
};
