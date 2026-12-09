// Types du chatbot (le code est en JS pour être partagé avec le bot Discord)
export type LienChat = { texte: string; chemin: string };
export type ReponseChat = { texte: string; liens: LienChat[]; langue: 'en' | 'fr' };
export function repondre(question: string, options?: { langue?: 'en' | 'fr' }): ReponseChat;
export function exemples(langue: 'en' | 'fr'): string[];
export function accueil(langue: 'en' | 'fr'): string;
export function devinerLangue(question: string): 'en' | 'fr';
