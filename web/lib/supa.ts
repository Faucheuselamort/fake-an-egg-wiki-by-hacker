'use client';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import CONFIG from '../site.config.json';

export { CONFIG };
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

let client: SupabaseClient | null = null;
export function sb() {
  client ||= createClient(CONFIG.supabaseUrl, CONFIG.supabaseClePublique, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } });
  return client;
}

export function connexion(retour = '/dashboard/') {
  return sb().auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: `${window.location.origin}${BASE}${retour}`, scopes: 'identify' } });
}

export const lienInvitationBot = () =>
  `https://discord.com/oauth2/authorize?client_id=${CONFIG.discordClientId}&permissions=564049734003926&scope=bot%20applications.commands`;
