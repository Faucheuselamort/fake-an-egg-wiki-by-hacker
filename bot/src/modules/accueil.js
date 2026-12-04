// Bienvenue / départ / MP d'accueil, autorôles, vérification par bouton, panneaux de rôles à boutons.
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getConfig } = require('../config');
const { embed, remplir, ok, erreur } = require('../outils');

const vars = (m) => ({ membre: `${m}`, pseudo: m.user.username, tag: m.user.tag, serveur: m.guild.name, nombre: m.guild.memberCount, id: m.id });

async function envoyer(salon, conf, texte, avecEmbed, membre) {
  if (!salon?.isTextBased()) return;
  if (avecEmbed) return salon.send({ content: `${membre}`, embeds: [embed(conf, { description: texte, miniature: membre.user.displayAvatarURL() })], allowedMentions: { users: [membre.id] } });
  return salon.send({ content: texte, allowedMentions: { users: [membre.id] } });
}

const STYLES = { bleu: ButtonStyle.Primary, gris: ButtonStyle.Secondary, vert: ButtonStyle.Success, rouge: ButtonStyle.Danger };

function construirePanneau(conf, p) {
  const lignes = [];
  const boutons = (p.boutons || []).filter(b => b.role).slice(0, 25);
  for (let k = 0; k < boutons.length; k += 5) {
    lignes.push(new ActionRowBuilder().addComponents(boutons.slice(k, k + 5).map(b => {
      const btn = new ButtonBuilder().setCustomId(`role:${b.role}`).setStyle(STYLES[b.style] || ButtonStyle.Secondary).setLabel((b.label || 'Rôle').slice(0, 80));
      if (b.emoji) btn.setEmoji(b.emoji);
      return btn;
    })));
  }
  return { embeds: [embed(conf, { titre: p.titre || 'Choisis tes rôles', description: p.description || 'Clique sur un bouton pour ajouter ou retirer le rôle.' })], components: lignes };
}

module.exports = {
  nom: 'accueil', construirePanneau,
  evenements: {
    guildMemberAdd: async (client, m) => {
      const conf = await getConfig(m.guild.id);
      const b = conf.bienvenue;
      if (b.actif && b.salon) await envoyer(m.guild.channels.cache.get(b.salon), conf, remplir(b.message, vars(m)), b.embed, m).catch(e => console.error('[bienvenue]', e.message));
      if (b.actif && b.mpActif) await m.send({ embeds: [embed(conf, { titre: m.guild.name, description: remplir(b.messageMp, vars(m)) })] }).catch(() => {});
      const a = conf.autoroles;
      if (a.actif) {
        const roles = (m.user.bot ? a.rolesBots : a.roles).filter(r => m.guild.roles.cache.has(r));
        if (roles.length) await m.roles.add(roles, 'Autorôle').catch(e => console.error('[autorôles]', e.message));
      }
    },
    guildMemberRemove: async (client, m) => {
      const conf = await getConfig(m.guild.id);
      const b = conf.bienvenue;
      if (b.departActif && (b.salonDepart || b.salon)) {
        const salon = m.guild.channels.cache.get(b.salonDepart || b.salon);
        if (salon?.isTextBased()) await salon.send({ content: remplir(b.messageDepart, vars(m)), allowedMentions: { parse: [] } }).catch(() => {});
      }
    },
  },
  composants: {
    // Bouton de rôle : ajoute ou retire
    role: async (i, conf, [roleId]) => {
      const role = i.guild.roles.cache.get(roleId);
      if (!role) return i.reply({ embeds: [erreur('Ce rôle n\'existe plus.')], ephemeral: true });
      if (role.position >= i.guild.members.me.roles.highest.position) return i.reply({ embeds: [erreur('Je ne peux pas donner ce rôle : il est au-dessus du mien.')], ephemeral: true });
      if (i.member.roles.cache.has(roleId)) { await i.member.roles.remove(roleId, 'Rôle à bouton'); return i.reply({ embeds: [ok(conf, `Rôle ${role} retiré.`)], ephemeral: true }); }
      await i.member.roles.add(roleId, 'Rôle à bouton');
      return i.reply({ embeds: [ok(conf, `Rôle ${role} ajouté.`)], ephemeral: true });
    },
    verifier: async (i, conf) => {
      const v = conf.verification;
      if (!v.actif || !v.role) return i.reply({ embeds: [erreur(v.texteNonConfigure || 'Verification is not set up yet.')], ephemeral: true });
      if (i.member.roles.cache.has(v.role)) return i.reply({ embeds: [ok(conf, v.texteDeja || 'You are already verified.')], ephemeral: true });
      await i.member.roles.add(v.role, 'Verification');
      return i.reply({ embeds: [ok(conf, v.texteOk || 'Welcome! You now have access to the server.')], ephemeral: true });
    },
  },
  actions: {
    // Publié depuis le dashboard
    async publier_panneau_roles(client, guild, conf, payload) {
      const p = (conf.rolesBoutons.panneaux || []).find(x => x.id === payload.id);
      if (!p) throw new Error('Panneau introuvable');
      const salon = guild.channels.cache.get(p.salon);
      if (!salon?.isTextBased()) throw new Error('Salon du panneau introuvable');
      const contenu = construirePanneau(conf, p);
      if (p.messageId) {
        const ancien = await salon.messages.fetch(p.messageId).catch(() => null);
        if (ancien) { await ancien.edit(contenu); return { messageId: p.messageId }; }
      }
      const msg = await salon.send(contenu);
      const { majModule } = require('../config');
      const panneaux = conf.rolesBoutons.panneaux.map(x => (x.id === p.id ? { ...x, messageId: msg.id } : x));
      await majModule(guild.id, 'rolesBoutons', { panneaux });
      return { messageId: msg.id };
    },
    async publier_verification(client, guild, conf) {
      const v = conf.verification;
      const salon = guild.channels.cache.get(v.salon);
      if (!salon?.isTextBased()) throw new Error('Salon de vérification introuvable');
      // Couleur de l'embed et du bouton : réglables dans le dashboard (rouge par défaut)
      const COULEURS = { rouge: 0xE5484D, vert: 0x2ECC71, bleu: 0x5865F2, gris: 0x95A5A6 };
      const e = embed(conf, { titre: v.titre || '✅ Verification', description: v.message });
      if (COULEURS[v.couleur]) e.setColor(COULEURS[v.couleur]);
      await salon.send({
        embeds: [e],
        components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('verifier').setLabel((v.bouton || 'Verify me').slice(0, 80)).setStyle(STYLES[v.couleur] || ButtonStyle.Danger).setEmoji('✅'))],
      });
    },
  },
};
