// Types du chatbot (le code est en JS pour être partagé avec le bot Discord)
export type LienChat = { texte: string; chemin: string };
export type ContexteChat = { pet: string; mutation?: string | null; traits?: string[]; serie?: number | null; quantite?: number };
export type ReponseChat = { texte: string; liens: LienChat[]; langue: 'en' | 'fr'; contexte: ContexteChat | null };
export function repondre(question: string, options?: { langue?: 'en' | 'fr'; langueParDefaut?: 'en' | 'fr'; contexte?: ContexteChat | null; plateforme?: 'site' | 'discord'; maintenant?: Date }): ReponseChat;
export function exemples(langue: 'en' | 'fr'): string[];
export function accueil(langue: 'en' | 'fr'): string;
export function devinerLangue(question: string, defaut?: 'en' | 'fr'): 'en' | 'fr';
