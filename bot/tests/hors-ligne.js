// Tests sans Discord ni Supabase : npm test
const assert = require('assert');
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'http://localhost';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'x';

let ok = 0;
const t = (nom, fn) => Promise.resolve().then(fn).then(() => { ok++; console.log('✔', nom); }).catch(e => { console.error('✘', nom, '\n ', e.message); process.exitCode = 1; });

const { parseDuree, formatDuree, remplir } = require('../src/outils');
const { fusion, DEFAUTS, setDb } = require('../src/config');
const automod = require('../src/modules/automod');
const niveaux = require('../src/modules/niveaux');
const fae = require('../src/modules/fae');
const { tirer } = require('../src/modules/giveaways');
const { corps } = require('../src/deployer');

(async () => {
  await t('toutes les commandes se construisent', () => {
    assert.ok(corps.length >= 30, `seulement ${corps.length} commandes`);
    for (const c of corps) assert.ok(c.description.length <= 100 && /^[a-z0-9_-]+$/.test(c.name), c.name);
  });
  await t('durées', () => {
    assert.strictEqual(parseDuree('10m'), 600000);
    assert.strictEqual(parseDuree('1h30m'), 5400000);
    assert.strictEqual(parseDuree('2j'), 172800000);
    assert.strictEqual(parseDuree('15'), 900000);
    assert.strictEqual(parseDuree('abc'), null);
    assert.strictEqual(formatDuree(5400000), '1 h 30 min');
  });
  await t('variables des messages', () => {
    assert.strictEqual(remplir('Salut {membre}, {inconnu} #{nombre}', { membre: 'Etan', nombre: 12 }), 'Salut Etan, {inconnu} #12');
  });
  await t('fusion des réglages', () => {
    const c = fusion(DEFAUTS, { automod: { actif: true, motsInterdits: ['nul'] } });
    assert.strictEqual(c.automod.actif, true);
    assert.deepStrictEqual(c.automod.motsInterdits, ['nul']);
    assert.strictEqual(c.automod.spamMessages, 6);
    assert.strictEqual(c.niveaux.xpMin, 15);
  });
  await t('automod', () => {
    const a = { ...DEFAUTS.automod, antiLiens: true, motsInterdits: ['idiot'], antiMajuscules: true };
    const msg = (content, extra = {}) => ({ content, guild: { id: 'g' }, author: { id: 'u' + Math.random() }, mentions: { users: { size: 0 }, roles: { size: 0 } }, ...extra });
    assert.strictEqual(automod.analyser(msg('rejoins discord.gg/abcd'), a), 'Invitation Discord');
    assert.strictEqual(automod.analyser(msg('https://www.roblox.com/games/1'), a), null);
    assert.strictEqual(automod.analyser(msg('https://arnaque.xyz/free'), a), 'Lien non autorisé');
    assert.strictEqual(automod.analyser(msg('t\'es un 1D10T'), a), 'Mot interdit');
    assert.strictEqual(automod.analyser(msg('le wolf egg est idiotement cher'), a), null);
    assert.strictEqual(automod.analyser(msg('POURQUOI PERSONNE NE ME REPOND'), a), 'Trop de majuscules');
    assert.strictEqual(automod.analyser(msg('coucou', { mentions: { users: { size: 7 }, roles: { size: 0 } } }), a), 'Trop de mentions (7)');
    const spam = { ...msg('x'), author: { id: 'spammeur' } };
    let r = null; for (let k = 0; k < 7; k++) r = automod.analyser(spam, a, 1000 + k * 100);
    assert.strictEqual(r, 'Spam');
  });
  await t('courbe d\'XP', () => {
    assert.deepStrictEqual(niveaux.niveauDepuisXp(0), { niveau: 0, xpDansNiveau: 0, xpRequis: 100 });
    assert.strictEqual(niveaux.niveauDepuisXp(100).niveau, 1);
    assert.strictEqual(niveaux.niveauDepuisXp(255).niveau, 2);
  });
  await t('tirage giveaway sans doublon', () => {
    const g = tirer(['a', 'b', 'b', 'c'], 5);
    assert.strictEqual(g.length, 3); assert.strictEqual(new Set(g).size, 3);
  });
  await t('Fake an Egg : lecture du stock', () => {
    assert.deepStrictEqual(fae.parseItems('Wolf Egg x2, Cat Egg ×5; 3 Bunny Egg\nSpinosaurus Egg'), [
      { nom: 'Wolf Egg', quantite: 2 }, { nom: 'Cat Egg', quantite: 5 }, { nom: 'Bunny Egg', quantite: 3 }, { nom: 'Spinosaurus Egg', quantite: null },
    ]);
  });
  await t('Fake an Egg : paliers admin egg', () => {
    assert.deepStrictEqual(fae.paliersFranchis(4990, 5003), [5000]);
    assert.deepStrictEqual(fae.paliersFranchis(4000, 10500), [5000, 10000]);
    assert.deepStrictEqual(fae.paliersFranchis(5003, 5100), []);
    assert.deepStrictEqual(fae.paliersFranchis(10200, 30), []);
    assert.deepStrictEqual(fae.paliersFranchis(null, 6000), []);
    assert.strictEqual(fae.infoMeteo('tornado').multiplicateur, 6.5);
    assert.ok(fae.estCalme('Clear') && !fae.estCalme('Volcano'));
  });

  // Simulation : la météo change dans la base -> un message avec les bons pings part sur Discord
  await t('Fake an Egg : annonce météo + admin egg (simulation)', async () => {
    let etat = [
      { cle: 'meteo', valeur: { nom: 'Clear' }, updated_at: '1' },
      { cle: 'admin_egg', valeur: { hatch: 4900 }, updated_at: '1' },
      { cle: 'shop_oeufs', valeur: {}, updated_at: '1' },
    ];
    const faux = { from: (table) => {
      const q = { select: () => q, eq: () => q, in: () => q, maybeSingle: async () => ({ data: { modules: { fae: { actif: true, salonMeteo: 'm', salonShops: 's', roleMeteoToutes: 'R0', rolesMeteo: [{ meteo: 'Tornado', role: 'R1' }], roleAdminEgg5000: 'A5' } } } }),
        then: (res) => res({ data: table === 'fae_etat' ? etat : [], error: null }) };
      return q;
    } };
    setDb(faux);
    const envoyes = [];
    const salon = id => ({ isTextBased: () => true, send: async (p) => { envoyes.push({ id, ...p }); return { id: 'msg' }; }, messages: { fetch: async () => null } });
    const guild = { id: 'g1', name: 'Test', channels: { cache: { get: salon } } };
    const client = { guilds: { cache: new Map([['g1', guild]]) } };
    const verifier = fae.minuteurs[0].fn;
    await verifier(client);                // 1er passage : mémorise sans rien poster
    assert.strictEqual(envoyes.length, 0);
    etat = [
      { cle: 'meteo', valeur: { nom: 'Tornado', debut: 'x' }, updated_at: '2' },
      { cle: 'admin_egg', valeur: { hatch: 5012 }, updated_at: '2' },
      { cle: 'shop_oeufs', valeur: { items: [{ nom: 'Wolf Egg', quantite: 2 }] }, updated_at: '2' },
    ];
    await verifier(client);
    const meteo = envoyes.find(e => e.id === 'm' && e.embeds[0].data.title.includes('Tornade'));
    assert.ok(meteo, 'annonce météo manquante');
    assert.strictEqual(meteo.content, '<@&R0> <@&R1>');
    const ae = envoyes.find(e => e.embeds[0].data.title.includes('Admin Egg'));
    assert.ok(ae && ae.content === '<@&A5>', 'ping admin egg manquant');
    const shop = envoyes.find(e => e.embeds[0].data.title.includes('Shop de nourriture'));
    assert.ok(shop && shop.embeds[0].data.description.includes('Wolf Egg'), 'annonce shop manquante');
  });

  await t('chatbot : questions variées', () => {
    const { repondre } = require('../../shared/chatbot');
    const maintenant = new Date('2026-12-09T21:00:00Z'); // mercredi 22h à Paris
    const r = (q, o = {}) => repondre(q, { maintenant, ...o });
    const ts = r('What is a value of Titan Scorpion #1');
    assert.ok(ts.texte.includes('$10.1B') && ts.contexte.serie === 1, 'série #1');
    assert.ok(r('and gold?', { contexte: ts.contexte }).texte.includes('Gold Titan Scorpion #1'), 'suite de la question');
    assert.ok(r('Gold Moose for Puffin').texte.includes('WIN'), 'trade');
    assert.ok(r('Moose contre Puffin').texte.includes('GAGNANT'), 'trade en français');
    assert.ok(r('Werewolf vs Lich').texte.includes('**B**'), 'comparaison');
    assert.ok(r('best pets').texte.includes('Behemoth'), 'classement');
    assert.ok(r('when is admin abuse').texte.includes('Sunday 13 December at 15:00'), 'admin abuse');
    assert.ok(r('prochain AA', { plateforme: 'discord' }).texte.includes('<t:1797170400:F>'), 'admin abuse Discord');
    assert.ok(r('behemot hacked').texte.includes('$850M/s'), 'faute de frappe');
    assert.ok(r('titan scorpion eclipse tornado electric meteor').texte.includes('Meteor'), 'limite de traits');
    assert.ok(r('how long to get 1B with 5M/s').texte.includes('3 min'), 'temps');
    assert.ok(r('which rebirth unlocks mythic scanner').texte.includes('Rebirth 12'), 'rebirth débloque');
    assert.ok(r('bats').texte.includes('Bamboo'), 'battes');
    assert.ok(r('blablabla').texte.includes("didn't understand"), 'pas compris');
  });

  console.log(`\n${ok} test(s) réussi(s)`);
})();
