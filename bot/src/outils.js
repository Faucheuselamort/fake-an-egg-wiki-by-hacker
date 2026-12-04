const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');

function couleur(conf) {
  const c = conf?.general?.couleur || '#F5B82E';
  return parseInt(c.replace('#', ''), 16) || 0xF5B82E;
}

function embed(conf, { titre, description, champs, pied, image, miniature } = {}) {
  const e = new EmbedBuilder().setColor(couleur(conf));
  if (titre) e.setTitle(String(titre).slice(0, 256));
  if (description) e.setDescription(String(description).slice(0, 4096));
  if (champs?.length) e.addFields(champs.slice(0, 25).map(c => ({ name: String(c.nom).slice(0, 256), value: String(c.valeur ?? '—').slice(0, 1024), inline: !!c.inline })));
  if (pied) e.setFooter({ text: String(pied).slice(0, 2048) });
  if (image) e.setImage(image);
  if (miniature) e.setThumbnail(miniature);
  return e;
}

const ok = (conf, texte) => embed(conf, { description: `✅ ${texte}` });
const erreur = (texte) => new EmbedBuilder().setColor(0xE5484D).setDescription(`❌ ${texte}`);

// Remplace {membre}, {pseudo}, {serveur}, {nombre}, {niveau}… (les noms anglais marchent aussi : {member}, {server}…)
const ALIAS_VARS = { member: 'membre', user: 'membre', mention: 'membre', username: 'pseudo', name: 'pseudo', server: 'serveur', guild: 'serveur', number: 'nombre', count: 'nombre', membercount: 'nombre', level: 'niveau' };
function remplir(modele, vars) {
  return String(modele || '').replace(/\{(\w+)\}/g, (m, k) => {
    const cle = vars[k] !== undefined ? k : ALIAS_VARS[k.toLowerCase()];
    return cle && vars[cle] !== undefined ? String(vars[cle]) : m;
  });
}

// "10m", "2h", "1j", "1d", "30s", "1sem" -> millisecondes
function parseDuree(txt) {
  if (!txt) return null;
  const re = /(\d+)\s*(sem|w|j|d|h|m|min|s)/gi;
  let total = 0, trouve = false, m;
  const unites = { s: 1e3, m: 6e4, min: 6e4, h: 36e5, j: 864e5, d: 864e5, w: 6048e5, sem: 6048e5 };
  while ((m = re.exec(txt))) { trouve = true; total += Number(m[1]) * unites[m[2].toLowerCase()]; }
  if (!trouve && /^\d+$/.test(String(txt).trim())) return Number(txt) * 6e4; // nombre seul = minutes
  return trouve ? total : null;
}

function formatDuree(ms) {
  if (!ms) return '—';
  const p = [];
  const j = Math.floor(ms / 864e5); if (j) p.push(`${j} j`);
  const h = Math.floor(ms / 36e5) % 24; if (h) p.push(`${h} h`);
  const m = Math.floor(ms / 6e4) % 60; if (m) p.push(`${m} min`);
  const s = Math.floor(ms / 1e3) % 60; if (s && !j) p.push(`${s} s`);
  return p.join(' ') || '0 s';
}

function nombre(n) { return Number(n || 0).toLocaleString('fr-FR'); }

// Le membre est-il staff ? (permission Discord ou rôle listé dans le dashboard)
function estStaff(membre, rolesConf = [], perm = PermissionFlagsBits.ManageMessages) {
  if (!membre) return false;
  if (membre.permissions?.has?.(PermissionFlagsBits.Administrator)) return true;
  if (perm && membre.permissions?.has?.(perm)) return true;
  return rolesConf.some(r => membre.roles?.cache?.has(r));
}

// Le bot peut-il agir sur ce membre (hiérarchie des rôles) ?
function peutSanctionner(auteur, cible, moi) {
  if (!cible) return 'Membre introuvable sur le serveur.';
  if (cible.id === auteur.id) return 'Tu ne peux pas te sanctionner toi-même.';
  if (cible.id === cible.guild.ownerId) return 'Impossible de sanctionner le propriétaire du serveur.';
  if (auteur.id !== auteur.guild.ownerId && cible.roles.highest.position >= auteur.roles.highest.position)
    return 'Ce membre a un rôle égal ou supérieur au tien.';
  if (cible.roles.highest.position >= moi.roles.highest.position)
    return 'Mon rôle est en dessous de celui de ce membre : monte le rôle du bot dans les paramètres du serveur.';
  return null;
}

async function repondre(interaction, contenu) {
  const payload = typeof contenu === 'string' ? { content: contenu } : contenu;
  try {
    if (interaction.deferred || interaction.replied) return await interaction.followUp(payload);
    return await interaction.reply(payload);
  } catch (e) { console.error('[repondre]', e.message); }
}

const hasard = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

module.exports = { embed, ok, erreur, remplir, parseDuree, formatDuree, nombre, estStaff, peutSanctionner, repondre, couleur, hasard };
