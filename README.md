# Fake an Egg FR : bot Discord + site + dashboard

Un seul projet avec trois parties :

| Dossier | Quoi | Où il tourne |
|---|---|---|
| `bot/` | Le bot Discord (Node.js, discord.js 14) | Ton PC (`LANCER-BOT.bat`), ou un hébergeur gratuit |
| `web/` | Le site public + le dashboard (Next.js exporté en pages statiques) | GitHub Pages, gratuit, publié automatiquement à chaque modification |
| `supabase/` | La base de données partagée | Supabase gratuit (projet `fake-an-egg`, déjà créé) |
| `shared/` | Données du jeu (`jeu.json`) et réglages par défaut, lus par le bot **et** le site | — |

Comme sur le Hub Fan : le site n'utilise que la clé **publique** de Supabase. On se connecte avec Discord (Supabase Auth) et seuls les comptes inscrits dans la table `admins` peuvent ouvrir le dashboard (règles RLS). Le bot y inscrit tout seul le propriétaire de l'application Discord ; `/dashboard ajouter @membre` donne l'accès à quelqu'un d'autre. Le stock et la météo en direct sont lisibles par tout le monde. Le bot utilise la clé secrète, qui ne va jamais sur le site.

Quand tu changes un réglage dans le dashboard, le bot le prend en compte en quelques secondes. Pour publier un panneau ou un message, le site pose une « action » dans la base et le bot l'exécute.

**À faire une seule fois : suis `A-REMPLIR.txt`.**

---

## Ce que fait le bot

- **Notifs Fake an Egg** : ping à chaque refresh du shop d'œufs et du shop de gear, ping à chaque météo spéciale (un rôle pour toutes + un rôle par météo), ping admin egg à 5 000 et 10 000 hatch. `/stock`, `/meteo`, `/fae` (staff).
- **Modération** : `/ban` (définitif ou temporaire), `/unban`, `/kick`, `/mute`, `/unmute`, `/warn`, `/sanctions`, `/clear`, `/slowmode`, `/lock`, `/unlock`. Historique de chaque membre, MP au membre sanctionné, mute automatique tous les X warns.
- **Automod** : anti-spam, anti-invitations, anti-liens (avec liste de sites autorisés), anti-mentions de masse, anti-majuscules, mots interdits (détecte « 1d10t »). Sanction : suppression, mute ou expulsion.
- **Logs** : messages supprimés/modifiés, arrivées/départs (avec alerte compte récent), pseudos, rôles, vocal, sanctions, tickets.
- **Accueil** : bienvenue (texte ou embed avec avatar), départ, MP d'accueil, autorôles (membres et bots), vérification par bouton, **panneaux de rôles à boutons** (parfait pour les rôles de ping météo/shops).
- **Niveaux** : XP par message avec délai, annonce de niveau, rôles récompenses, `/rang`, `/classement`, `/xp`.
- **Économie** : `/solde`, `/daily`, `/travail`, `/payer`, `/boutique`, `/acheter` (rôles ou objets), `/inventaire`, `/eco`.
- **Tickets** : panneau avec bouton, salon privé, prise en charge, fermeture avec transcription envoyée en MP et dans un salon de logs.
- **Giveaways** : bouton de participation, rôle requis, tirage automatique, reroll.
- **Divers** : `/sondage` (sondages natifs Discord), `/rappel`, `/userinfo`, `/serverinfo`, `/avatar`, `/embed`, `/dire`, `/aide`, commandes personnalisées (`!regles`…).

## Ce que fait le site

- **Accueil**, **Stock & météo en direct** (rafraîchi toutes les 10 s), **Wiki** (œufs, météos, astuces), **Commandes du bot**.
- **Dashboard** (connexion avec Discord) : liste de tes serveurs, vue d'ensemble (stats, dernières modifs), un écran par module, la liste des sanctions avec recherche, l'envoi de messages/embeds avec aperçu, la saisie en direct de la météo / du stock / du compteur admin egg.
- Seuls les comptes Discord inscrits comme admins (`/dashboard ajouter`) peuvent ouvrir le dashboard.

---

## Installation

Tout est dans `A-REMPLIR.txt` : 3 valeurs à coller dans `bot/.env`, la connexion Discord à activer dans Supabase, puis double-clic sur `LANCER-BOT.bat`.

- **Site** : chaque modification poussée sur GitHub (`web/`, `shared/`) relance la publication (onglet *Actions*). Le site est sur `https://faucheuselamort.github.io/fake-an-egg-wiki-by-hacker/`. Les infos publiques (adresse Supabase, clé publique, ID de l'application Discord, lien d'invitation du serveur) sont dans `web/site.config.json`.
- **Bot** : `LANCER-BOT.bat` installe ce qu'il faut, enregistre les commandes et relance le bot s'il plante. Le bot s'arrête quand le PC est éteint ; pour du 24 h/24 gratuit, il faudra un hébergeur de bots.
- **Base** : `supabase/schema.sql` puis `supabase/02-acces-site.sql` (déjà appliqués sur ton projet).

---

## Notifs Fake an Egg : d'où viennent les infos ?

Le jeu n'a **pas d'API publique** pour le stock ou la météo. Le bot gère donc trois sources, qui marchent ensemble :

1. **Au rythme des refresh** : si « Pinguer à chaque refresh » est activé, le bot pingue le rôle du shop toutes les X minutes (réglable, 5 par défaut, calé sur l'horloge). Vérifie en jeu que l'intervalle est le bon.
2. **Le staff** : `/fae meteo`, `/fae shop`, `/fae adminegg` sur Discord, ou la carte « Saisie en direct » du dashboard (module Notifs Fake an Egg).
3. **Une source automatique** (un autre bot, un script…) peut envoyer les données directement à Supabase, avec la clé de la table `parametres` (ligne `fae_api`, visible dans Supabase > Table Editor) :
   ```bash
   curl -X POST https://huxmudfzpflnztmnscxe.supabase.co/rest/v1/rpc/maj_fae \
     -H "apikey: sb_publishable_r3xqcsOYpxoiKBxC5vG2Cw_U4LwELYr" -H "Content-Type: application/json" \
     -d '{"p_cle":"meteo","p_valeur":{"nom":"Tornado","minutes":5},"p_cle_api":"LA_CLE"}'
   ```
   Autres valeurs : `"p_cle":"shop_oeufs","p_valeur":{"items":[{"nom":"Wolf Egg","quantite":2}]}` ·
   `"p_cle":"admin_egg","p_valeur":{"hatch":5012}`.

Si le stock arrive juste après un ping « au timer », le bot **complète le même message** au lieu de pinguer deux fois.

Les noms de météo reconnus et les multiplicateurs sont dans `shared/jeu.json`. Le wiki aussi : complète ce fichier quand le jeu évolue, le site et le bot le reprennent tous les deux.

---

## Tests
```bash
cd bot && npm test     # tests hors ligne : automod, durées, XP, stock, admin egg, simulation des annonces
cd web && npm run build
```

## Sécurité
- Les clés secrètes (`service_role`, token Discord, client secret) ne sont jamais sur le site ni sur GitHub (`.gitignore`).
- Les règles RLS de Supabase bloquent tout accès au dashboard pour les comptes qui ne sont pas dans `admins`, même en lisant le code du site.
- Le bot vérifie la hiérarchie des rôles avant chaque sanction.
