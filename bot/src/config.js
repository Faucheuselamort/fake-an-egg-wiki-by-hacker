// Connexion Supabase + lecture des réglages de chaque serveur (avec cache).
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const DEFAUTS = require('../../shared/defauts.json');

const env = {
  token: process.env.DISCORD_TOKEN,
  clientId: process.env.DISCORD_CLIENT_ID,
  guildTest: process.env.DISCORD_GUILD_ID || '',
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseCle: process.env.SUPABASE_SERVICE_ROLE_KEY,
  siteUrl: (process.env.SITE_URL || '').replace(/\/$/, ''),
};

let supabase = null;
function db() {
  if (!supabase) {
    if (!env.supabaseUrl || !env.supabaseCle) throw new Error('SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY manquent dans .env');
    supabase = createClient(env.supabaseUrl, env.supabaseCle, { auth: { persistSession: false } });
  }
  return supabase;
}
// Pour les tests : remplacer la base par un faux client.
function setDb(faux) { supabase = faux; }

// Fusion profonde : les réglages enregistrés écrasent les défauts, les tableaux sont remplacés.
function fusion(base, ajout) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return ajout === undefined ? base : ajout;
  const out = { ...base };
  for (const [k, v] of Object.entries(ajout || {})) {
    out[k] = (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object')
      ? fusion(base[k], v) : v;
  }
  return out;
}

const cache = new Map(); // guildId -> { data, at }
const TTL = 30_000;

async function getConfig(guildId) {
  const c = cache.get(guildId);
  if (c && Date.now() - c.at < TTL) return c.data;
  let modules = {};
  try {
    const { data, error } = await db().from('guild_config').select('modules').eq('guild_id', guildId).maybeSingle();
    if (error) throw error;
    modules = data?.modules || {};
  } catch (e) {
    console.error('[config] lecture impossible', guildId, e.message);
    if (c) return c.data; // on garde l'ancienne version plutôt que rien
  }
  const conf = fusion(DEFAUTS, modules);
  cache.set(guildId, { data: conf, at: Date.now() });
  return conf;
}

function oublierConfig(guildId) { cache.delete(guildId); }

async function majModule(guildId, module, valeurs) {
  const { data } = await db().from('guild_config').select('modules').eq('guild_id', guildId).maybeSingle();
  const modules = data?.modules || {};
  modules[module] = { ...(modules[module] || {}), ...valeurs };
  const { error } = await db().from('guild_config').upsert({ guild_id: guildId, modules, updated_at: new Date().toISOString() });
  if (error) throw error;
  oublierConfig(guildId);
}

module.exports = { env, db, setDb, getConfig, oublierConfig, majModule, fusion, DEFAUTS };
