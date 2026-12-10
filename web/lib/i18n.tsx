'use client';
// Site en anglais par défaut, traduit en français (bouton EN/FR, choix mémorisé).
import { createContext, useContext, useEffect, useState } from 'react';

export type Langue = 'en' | 'fr';

const TEXTES = {
  en: {
    'nav.stock': 'Stock & Weather', 'nav.wiki': 'Wiki', 'nav.eggs': 'Eggs', 'nav.weather': 'Weather', 'nav.guide': 'Guide',
    'nav.collection': 'Serials', 'nav.dashboard': 'Dashboard', 'nav.staff': 'Staff login', 'nav.logout': 'Log out',
    'home.tag': 'Unofficial wiki · Roblox',
    'home.title1': 'Fake an Egg', 'home.title2': 'Wiki',
    'home.lead': 'Eggs, weather multipliers, tips and the live shop stock & weather. Everything you need to climb the Top Earners board.',
    'home.ctaStock': 'Live stock & weather', 'home.ctaWiki': 'Open the wiki', 'home.ctaDiscord': 'Join the Discord', 'home.ctaPlay': 'Play on Roblox',
    'home.explore': 'Explore the wiki',
    'home.cardEggs': 'Pets', 'home.cardEggsTxt': 'All 148 pets: 14 categories and the weather pets.',
    'home.cardWeather': 'Weather & traits', 'home.cardWeatherTxt': 'Every weather, its pets, and every trait with its multiplier.',
    'home.cardGuide': 'Rebirths & bats', 'home.cardGuideTxt': 'The 35 rebirths, the pet each one needs, and every bat reward.',
    'home.cardStock': 'Live stock', 'home.cardStockTxt': 'Weather, admin egg counter, food shop and scanner shop, updated in real time.',
    'home.basics': 'The basics',
    'home.b1t': 'Hatch & earn', 'home.b1': 'Buy eggs, hatch them and place your pets in your pen: they earn money every second, even while you are offline.',
    'home.b2t': 'Fake an egg', 'home.b2': 'Disguise yourself as an egg to sneak into other players\' bases and steal their pets. Use a Scanner to spot fakers.',
    'home.b3t': 'Ride the weather', 'home.b3': 'Special weathers give a trait to eggs and bring their own pets. Eggs with the matching trait earn up to x7 more.',
    'home.b4t': 'Rebirth & fuse', 'home.b4': 'Each rebirth asks you to hatch a specific pet. Use the Fuse Machine to merge duplicate pets and roll a mutation.',
    'live.badge': 'Live', 'live.loading': 'Loading…', 'live.calm': 'No special weather', 'live.calmSub': 'Keep an eye here, it changes fast.',
    'live.trait': 'Trait', 'live.eggShop': 'Food shop', 'live.gearShop': 'Scanner shop', 'live.weatherTitle': 'Weather', 'live.adminTitle': 'Admin Egg Hatch', 'live.adminNext': 'Next admin egg at {n} hatches', 'live.adminDone': 'Both admin eggs reached!', 'live.adminUnknown': 'Counter not known yet.', 'live.aaWhen': 'Admin Abuse: every Sunday at 15:00 (Paris time), income x2', 'live.aaNext': 'Next Admin Abuse in', 'cd.days': 'd', 'live.multiLink': 'See all multipliers →', 'live.unknown': 'Stock not known yet.',
    'live.updated': 'Updated', 'live.adminEgg': 'Admin egg counter', 'live.hatches': 'hatches',
    'live.ago.s': '{n}s ago', 'live.ago.m': '{n} min ago', 'live.ago.h': '{n}h ago', 'live.left': '{n} min left', 'live.endingSoon': 'ending soon',
    'stock.title': 'Live stock & weather', 'stock.lead': 'This page refreshes by itself every 10 seconds.',
    'stock.multi': 'Weather multipliers', 'stock.multiLead': 'During a weather, eggs with the matching trait earn more.',
    'th.weather': 'Weather', 'th.trait': 'Trait', 'th.bonus': 'Bonus', 'th.egg': 'Egg', 'th.rarity': 'Rarity', 'th.price': 'Price', 'th.timer': 'Timer', 'th.note': 'Note',
    'wiki.title': 'Fake an Egg Wiki',
    'wiki.lead': '{jeu} is a Roblox game by {studio}: hatch eggs, let your pets earn money in your pen, and disguise yourself as an egg to steal other players\' pets.',
    'wiki.play': 'Play on Roblox →', 'wiki.eggs': 'Eggs', 'wiki.weather': 'Weather', 'wiki.tips': 'Tips',
    'wiki.rarities': 'Known rarities: {r}. The Index has 83 species.', 'wiki.weatherNote': 'Weathers happen on their own or can be bought at the Weather Machine.',
    'wiki.help': 'Missing info? Tell us on the Discord and we will add it.',
    'wiki.pets': 'Pets', 'wiki.traits': 'Traits', 'wiki.rebirths': 'Rebirths', 'wiki.bats': 'Bats',
    'wiki.search': 'Search a pet…', 'wiki.all': 'All', 'wiki.weatherPets': 'Weather pets', 'wiki.noResult': 'No pet found.', 'wiki.petsUnknown': 'Pets not listed yet.',
    'wiki.petsLead': '{n} pets in {c} categories, with their base income per second (Normal, no trait). Complete a category to unlock its bat.',
    'wiki.batReward': 'Bat reward', 'wiki.noBat': 'No bat', 'wiki.from': 'From weather {m}', 'wiki.fromSource': 'From {m}',
    'wiki.noTrait': 'No trait', 'wiki.unknownTrait': 'Trait not known yet', 'wiki.event': 'Event',
    'wiki.weatherPetsLead': 'Each weather has 4 pets, from Rare to Mythic.',
    'wiki.traitsLead': 'A trait multiplies what an egg earns. Weather traits come with their weather, others only during events.',
    'wiki.howToGet': 'How to get', 'wiki.duringWeather': 'During {m}', 'wiki.duringEvent': 'During {e}',
    'wiki.rebirthsLead': 'To rebirth, hatch the pet shown and earn the money shown. Each rebirth adds x0.5 money and x0.05 hatch speed. You can also skip with Robux.',
    'th.level': 'Rebirth', 'th.petToHatch': 'Pet to hatch', 'th.cost': 'Cost', 'th.multi': 'Multiplier', 'th.category': 'Category', 'th.bat': 'Bat',
    'wiki.batsLead': 'Complete every pet of a category to earn its bat. Basic is the starting bat.', 'wiki.startBat': 'Starting bat',
    'nav.trade': 'Trade',
    'nav.base': 'Base income',
    'base.title': 'Base income', 'base.clear': 'Empty the base', 'base.equipped': '{n}/{max} pets', 'base.raw': 'pets only',
    'base.rebirth': 'Rebirth', 'base.food': 'Food', 'base.gamepass': '2x Money gamepass', 'base.adminAbuse': 'Admin Abuse', 'base.friends': 'Friends in server',
    'base.total': 'Total boost', 'base.none': 'no boost',
    'base.perSec': 'Per second', 'base.perMin': 'Per minute', 'base.perHour': 'Per hour', 'base.perDay': 'Per day',
    'base.next': 'Next rebirth ({n}): hatch a {pet} and earn {prix} → about {d} at this rate. Money multiplier x{x}. Skip: {r} Robux.',
    'base.maxed': 'You are at the last rebirth (35). 👑',
    'base.formulaTxt': 'Money/s = sum of your equipped pets (price × mutation × traits, serial bonus not counted) × rebirth multiplier × food x1.5 × 2x Money gamepass × Admin Abuse x2 × (1 + 10% per friend, up to 9). Every boost multiplies the others. Your base is saved in this browser.',
    'th.money': 'Money', 'th.hatch': 'Hatch speed', 'th.unlocks': 'Unlocks', 'th.skip': 'Skip',
    'wiki.eggTitle': 'Disguise yourself as an egg', 'wiki.eggLead': 'Rebirth needed for the player to disguise as an egg of each rarity.', 'wiki.eggRobux': 'Robux only ({r})',
    'nav.leaderboard': 'Leaderboard',
    'lb.title': 'Leaderboard', 'lb.lead': 'The top 50 players of Fake an Egg on the 3 in-game boards.', 'lb.daily': 'Updated every Monday at 00:00 (Paris time)', 'lb.last': 'last update', 'lb.search': 'Find a player…', 'lb.error': 'Could not load the leaderboard.',
    'lb.time': 'Top Time', 'lb.earners': 'Top Earners', 'lb.steals': 'Top Steals',
    'wiki.labs': 'Labs', 'wiki.labsLead': 'Event labs: give the pets asked and get a special pet. Christmas Lab pets always have Santa and no other trait; Mr Egg Lab pets have no trait at all.',
    'wiki.labGive': 'Give', 'wiki.labGet': 'You get', 'wiki.labSoon': 'Recipes coming soon.', 'wiki.labUnknown': 'Reward not known yet', 'wiki.removed': 'removed from the game', 'wiki.labNext': 'Next floor in', 'wiki.labNoTrait': 'No trait (these pets lost Mr Egg)', 'wiki.labCount': '{n} {e}s',
    'wiki.halloween': 'Halloween', 'wiki.mrEggLab': 'Mr Egg Lab', 'wiki.christmasLab': 'Christmas Lab', 'wiki.halloweenSoon': 'Halloween pets are coming soon.', 'wiki.halloweenLead': 'Pets from the Halloween event. They can get mutations and every trait except Mr Egg and Santa.', 'wiki.halloweenEvent': 'Halloween event', 'wiki.onlyAdminAbuse': 'only when Admin Abuse',
    'wiki.indexCount': '{n} pets', 'wiki.countTraits': '{n} traits', 'wiki.countRebirths': '{n} rebirths', 'wiki.countBats': '{n} bats', 'wiki.rewards': 'Info', 'wiki.included': 'included',
    'nav.tradeCalc': 'Trade calculator', 'nav.plaza': 'Trading Plaza',
    'ech.title': 'Trading Plaza', 'ech.lead': 'Post up to 5 trades. Other players can accept them, and the Discord bot then messages you both so you can meet in game.',
    'ech.loginLead': 'Log in with Discord to post your own trades or accept someone else\'s.', 'ech.login': 'Log in with Discord', 'ech.loginToAccept': 'Log in to accept',
    'ech.mine': 'My trades', 'ech.new': 'New trade', 'ech.max': 'You already have 5 open trades: cancel one to post another.', 'ech.noneMine': 'You have no trade yet.',
    'ech.open': 'Open trades', 'ech.search': 'Find a pet or a player…', 'ech.noneOpen': 'No open trade right now.', 'ech.loadError': 'Could not load the trades.',
    'ech.iGive': 'I give', 'ech.iWant': 'I want', 'ech.theyGive': 'They give', 'ech.theyWant': 'They want',
    'ech.forYou': 'For you:', 'ech.ifAccept': 'If you accept:', 'ech.acceptedBy': 'Accepted by {n}', 'ech.youAccepted': 'You accepted this trade',
    'ech.cancel': 'Cancel', 'ech.cancelConfirm': 'Cancel this trade?', 'ech.accept': 'Accept', 'ech.confirm': 'Accept the trade',
    'ech.roblox': 'Your Roblox name (so the other player finds you)', 'ech.note': 'Note (optional)', 'ech.notePh': 'e.g. online every evening', 'ech.close': 'Close', 'ech.publish': 'Post the trade',
    'ech.acceptLead': 'Accept the trade of {n}? The bot will message you both on Discord.', 'ech.done': 'Trade accepted! The bot is messaging you and {n} on Discord.', 'ech.gone': 'This trade is no longer available.',
    'ech.joinBtn': 'Join the Discord server', 'ech.noInvite': 'Invite link not available yet.',
    'ech.joinToPost': 'You must be a member of our Discord server to post or accept trades.',
    'ech.joinToAccept': 'You need to join our Discord server to accept this trade. Once you have joined, accept the trade again.',
    'ech.acceptAgain': 'I joined, accept again', 'ech.authorLeft': 'The author of this trade is no longer on the Discord server.',
    'nav.scammers': 'Scammer List',
    'scam.title': 'Scammer List', 'scam.lead': 'Players reported for scamming in Fake an Egg, checked by the staff with proof. Look up a name before you trade.',
    'scam.warning': 'Not on the list does not mean safe. Never give a pet first and always check the in-game trade window. Got scammed? Report it in a ticket on our Discord with screenshots or a video.',
    'scam.report': 'Report a scammer', 'scam.listed': 'Reported players', 'scam.search': 'Search a Roblox or Discord name…',
    'scam.error': 'Could not load the list.', 'scam.notFound': 'No reported player with this name.', 'scam.empty': 'No scammer listed yet.',
    'scam.proof': 'Proof', 'scam.delete': 'Remove', 'scam.deleteConfirm': 'Remove {n} from the list?',
    'scam.add': 'Add a scammer (admin)', 'scam.reason': 'What happened', 'scam.proofs': 'Proof links (screenshots, videos), separated by spaces', 'scam.addBtn': 'Add to the list',
    'trade.title': 'Trade calculator', 'trade.lead': 'Add the pets on each side and see instantly if the trade is worth it.',
    'trade.give': 'You give', 'trade.get': 'You get', 'trade.addPet': '+ Add a pet', 'trade.pet': 'Pet', 'trade.choosePet': 'Type a pet name…',
    'trade.mutation': 'Mutation', 'trade.traits': 'Traits', 'trade.serial': 'Serial #', 'trade.qty': 'Qty', 'trade.remove': 'Remove',
    'trade.price': 'Pet value', 'trade.priceUnknown': 'Value not known yet: type it (e.g. 1.5M)', 'trade.unknownPet': 'Unknown pet',
    'trade.noMutation': 'This pet cannot have a mutation.', 'trade.traitsLimit': 'Max 3 traits + Haunted', 'trade.traitsAll': 'Up to all {n} traits', 'trade.traitsLab': 'Lab pet: always {t}, no other trait', 'trade.traitsNone': 'Mr Egg Lab pet: no trait possible',
    'trade.serialHelp': 'The lower the number, the bigger the bonus added', 'trade.total': 'Total', 'trade.empty': 'No pet yet.',
    'trade.win': 'WIN', 'trade.fair': 'FAIR', 'trade.lose': 'LOSE', 'trade.winTxt': 'You get {p} more than you give.', 'trade.fairTxt': 'Both sides are about the same ({p}).', 'trade.loseTxt': 'You give {p} more than you get.',
    'trade.missing': '{n} pet(s) without a value are not counted.', 'trade.share': 'Copy link', 'trade.copied': 'Link copied!', 'trade.reset': 'Clear',
    'trade.formula': 'How values are calculated', 'trade.formulaTxt': 'Value = pet value × mutation × (sum of traits). No trait = ×1. Extinct pets get a serial bonus added on top.',
    'trade.serialTable': 'Extinct serial bonus (no trait)', 'trade.serialMut': 'The serial bonus is multiplied by the mutation:',
    'trade.lbMoinsGagne': 'Win in value, but not for the leaderboard: you can only equip 16 pets, and each pet you get earns less ({b}/s per pet vs {a}/s, serial bonus not counted).',
    'trade.lbMoins': 'Not good for the leaderboard: you can only equip 16 pets, and each pet you get earns less ({b}/s per pet vs {a}/s, serial bonus not counted).',
    'trade.lbMieuxPerd': 'Loss in value, but good for the leaderboard: you can only equip 16 pets, and each pet you get earns more ({b}/s per pet vs {a}/s, serial bonus not counted).',
    'trade.lbMieux': 'Good for the leaderboard: you can only equip 16 pets, and each pet you get earns more ({b}/s per pet vs {a}/s, serial bonus not counted).',
    'trade.serieRare': 'You would lose your {pet} #{n}, one of the rarest pets in the game. Even if the numbers look fine, it is not necessarily the best choice.', 'trade.lbCourtMoins': 'but not for leaderboard', 'trade.lbCourtMieux': 'but good for leaderboard', 'trade.serialRange': '#{de} to #{a}', 'trade.serialFrom': '#{de} and more',
    'trade.prixLibre': 'Extinct with a serial AND traits: the price depends on the buyer, use this value as a starting point.', 'trade.prixLibreCourt': 'Free price',
    'trade.accumulation': 'Careful: players usually want 1 big pet. Several small pets rarely add up to their total ({cote} side is probably worth less than shown).',
    'trade.rulesMut': 'Mutations', 'trade.rulesTraits': 'Common → Celestial can have all 13 traits. Admin → Extinct and weather pets: 3 traits max, plus Haunted as a 4th. Halloween pets: mutations allowed, every trait except Mr Egg and Santa. Christmas Lab pets: always Santa, and no other trait. Mr Egg Lab pets: no trait at all (they lost their Mr Egg trait in the December update).',
    'trade.you': 'You', 'trade.them': 'Them', 'trade.value': 'Trade value', 'trade.noItems': 'No items', 'trade.pickTitle': 'Choose a pet', 'trade.editTitle': 'Edit pet',
    'trade.done': 'Done', 'trade.back': '← Back', 'trade.selecting': 'Selecting…', 'trade.perSec': '/s',
    'home.cardTrade': 'Trade calculator', 'home.cardTradeTxt': 'Check if a trade is a win, fair or a loss, with mutations, traits and serials.',
    'credit.by': 'Made by', 'credit.top': '#1 Top Earner',
    'foot.disclaimer': 'Fan-made wiki, not affiliated with Slime Time Studios or Roblox.',
  },
  fr: {
    'nav.stock': 'Stock & météo', 'nav.wiki': 'Wiki', 'nav.eggs': 'Œufs', 'nav.weather': 'Météo', 'nav.guide': 'Guide',
    'nav.collection': 'Séries', 'nav.dashboard': 'Dashboard', 'nav.staff': 'Connexion staff', 'nav.logout': 'Déconnexion',
    'home.tag': 'Wiki non officiel · Roblox',
    'home.title1': 'Fake an Egg', 'home.title2': 'Wiki',
    'home.lead': 'Œufs, multiplicateurs des météos, astuces, et le stock des shops et la météo en direct. Tout pour grimper dans le classement Top Earners.',
    'home.ctaStock': 'Stock & météo en direct', 'home.ctaWiki': 'Ouvrir le wiki', 'home.ctaDiscord': 'Rejoindre le Discord', 'home.ctaPlay': 'Jouer sur Roblox',
    'home.explore': 'Explorer le wiki',
    'home.cardEggs': 'Pets', 'home.cardEggsTxt': 'Les 148 pets : 14 catégories et les pets météo.',
    'home.cardWeather': 'Météos & traits', 'home.cardWeatherTxt': 'Chaque météo, ses pets, et tous les traits avec leur multiplicateur.',
    'home.cardGuide': 'Renaissances & bats', 'home.cardGuideTxt': 'Les 35 renaissances, le pet demandé pour chacune, et toutes les bats.',
    'home.cardStock': 'Stock en direct', 'home.cardStockTxt': 'Météo, compteur admin egg, shop de nourriture et shop de scanners, en temps réel.',
    'home.basics': 'Les bases',
    'home.b1t': 'Éclore et gagner', 'home.b1': 'Achète des œufs, fais-les éclore et place tes pets dans ton enclos : ils rapportent de l\'argent chaque seconde, même déconnecté.',
    'home.b2t': 'Se faire passer pour un œuf', 'home.b2': 'Déguise-toi en œuf pour entrer chez les autres et voler leurs pets. Le Scanner sert à repérer les faux œufs.',
    'home.b3t': 'Profiter de la météo', 'home.b3': 'Les météos spéciales donnent un trait aux œufs et ont leurs propres pets. Un œuf avec le bon trait rapporte jusqu\'à x7.',
    'home.b4t': 'Renaissance et fusion', 'home.b4': 'Chaque renaissance demande de faire éclore un pet précis. La Fuse Machine fusionne tes pets en double et peut ajouter une mutation.',
    'live.badge': 'En direct', 'live.loading': 'Chargement…', 'live.calm': 'Pas de météo spéciale', 'live.calmSub': 'Garde un œil ici, ça change vite.',
    'live.trait': 'Trait', 'live.eggShop': 'Shop de nourriture', 'live.gearShop': 'Shop de scanners', 'live.weatherTitle': 'Météo', 'live.adminTitle': 'Admin Egg Hatch', 'live.adminNext': 'Prochain admin egg à {n} hatch', 'live.adminDone': 'Les deux admin eggs sont atteints !', 'live.adminUnknown': 'Compteur pas encore connu.', 'live.aaWhen': 'Admin Abuse : chaque dimanche à 15h (heure de Paris), revenu x2', 'live.aaNext': 'Prochain Admin Abuse dans', 'cd.days': 'j', 'live.multiLink': 'Voir tous les multiplicateurs →', 'live.unknown': 'Stock pas encore connu.',
    'live.updated': 'Mis à jour', 'live.adminEgg': 'Compteur admin egg', 'live.hatches': 'hatch',
    'live.ago.s': 'il y a {n} s', 'live.ago.m': 'il y a {n} min', 'live.ago.h': 'il y a {n} h', 'live.left': 'encore {n} min', 'live.endingSoon': 'bientôt terminée',
    'stock.title': 'Stock & météo en direct', 'stock.lead': 'La page se met à jour toute seule toutes les 10 secondes.',
    'stock.multi': 'Multiplicateurs des météos', 'stock.multiLead': 'Pendant une météo, les œufs avec le trait correspondant rapportent plus.',
    'th.weather': 'Météo', 'th.trait': 'Trait', 'th.bonus': 'Bonus', 'th.egg': 'Œuf', 'th.rarity': 'Rareté', 'th.price': 'Prix', 'th.timer': 'Timer', 'th.note': 'Note',
    'wiki.title': 'Wiki Fake an Egg',
    'wiki.lead': '{jeu} est un jeu Roblox de {studio} : fais éclore des œufs, laisse tes pets rapporter de l\'argent dans ton enclos, et déguise-toi en œuf pour voler les pets des autres.',
    'wiki.play': 'Jouer sur Roblox →', 'wiki.eggs': 'Œufs', 'wiki.weather': 'Météos', 'wiki.tips': 'Astuces',
    'wiki.rarities': 'Raretés connues : {r}. L\'Index compte 83 espèces.', 'wiki.weatherNote': 'Les météos arrivent toutes seules ou s\'achètent à la Weather Machine.',
    'wiki.help': 'Une info manque ? Dis-le sur le Discord et on l\'ajoute.',
    'wiki.pets': 'Pets', 'wiki.traits': 'Traits', 'wiki.rebirths': 'Renaissances', 'wiki.bats': 'Bats',
    'wiki.search': 'Chercher un pet…', 'wiki.all': 'Tous', 'wiki.weatherPets': 'Pets météo', 'wiki.noResult': 'Aucun pet trouvé.', 'wiki.petsUnknown': 'Pets pas encore répertoriés.',
    'wiki.petsLead': '{n} pets dans {c} catégories, avec leur revenu de base par seconde (Normal, sans trait). Complète une catégorie pour débloquer sa bat.',
    'wiki.batReward': 'Bat en récompense', 'wiki.noBat': 'Pas de bat', 'wiki.from': 'Météo {m}', 'wiki.fromSource': 'Obtenu avec {m}',
    'wiki.noTrait': 'Pas de trait', 'wiki.unknownTrait': 'Trait pas encore connu', 'wiki.event': 'Événement',
    'wiki.weatherPetsLead': 'Chaque météo a 4 pets, de Rare à Mythic.',
    'wiki.traitsLead': 'Un trait multiplie ce que rapporte un œuf. Les traits météo arrivent avec leur météo, les autres seulement pendant des événements.',
    'wiki.howToGet': 'Comment l\'obtenir', 'wiki.duringWeather': 'Pendant {m}', 'wiki.duringEvent': 'Pendant {e}',
    'wiki.rebirthsLead': 'Pour faire une renaissance, fais éclore le pet indiqué et gagne l\'argent demandé. Chaque renaissance ajoute x0.5 d\'argent et x0.05 de vitesse d\'éclosion. Tu peux aussi passer avec des Robux.',
    'th.level': 'Renaissance', 'th.petToHatch': 'Pet à faire éclore', 'th.cost': 'Prix', 'th.multi': 'Multiplicateur', 'th.category': 'Catégorie', 'th.bat': 'Bat',
    'wiki.batsLead': 'Complète tous les pets d\'une catégorie pour gagner sa bat. Basic est la bat de départ.', 'wiki.startBat': 'Bat de départ',
    'nav.trade': 'Trade',
    'nav.base': 'Revenu de base',
    'base.title': 'Revenu de base', 'base.clear': 'Vider la base', 'base.equipped': '{n}/{max} pets', 'base.raw': 'pets seuls',
    'base.rebirth': 'Renaissance', 'base.food': 'Nourriture', 'base.gamepass': 'Gamepass x2 argent', 'base.adminAbuse': 'Admin Abuse', 'base.friends': 'Amis dans le serveur',
    'base.total': 'Boost total', 'base.none': 'aucun boost',
    'base.perSec': 'Par seconde', 'base.perMin': 'Par minute', 'base.perHour': 'Par heure', 'base.perDay': 'Par jour',
    'base.next': 'Prochaine renaissance ({n}) : fais éclore un {pet} et gagne {prix} → environ {d} à ce rythme. Multiplicateur d\'argent x{x}. Passer : {r} Robux.',
    'base.maxed': 'Tu es à la dernière renaissance (35). 👑',
    'base.formulaTxt': 'Argent/s = somme de tes pets équipés (prix × mutation × traits, bonus de série non compté) × multiplicateur de renaissance × nourriture x1.5 × gamepass x2 argent × Admin Abuse x2 × (1 + 10 % par ami, jusqu\'à 9). Tous les boosts se multiplient entre eux. Ta base est gardée dans ce navigateur.',
    'th.money': 'Argent', 'th.hatch': 'Vitesse d\'éclosion', 'th.unlocks': 'Débloque', 'th.skip': 'Passer',
    'wiki.eggTitle': 'Se déguiser en œuf', 'wiki.eggLead': 'Renaissance nécessaire pour que le joueur se déguise en œuf de chaque rareté.', 'wiki.eggRobux': 'Robux uniquement ({r})',
    'nav.leaderboard': 'Classement',
    'lb.title': 'Classement', 'lb.lead': 'Le top 50 des joueurs de Fake an Egg sur les 3 panneaux du jeu.', 'lb.daily': 'Actualisé chaque lundi à 00h00 (heure de Paris)', 'lb.last': 'dernière mise à jour', 'lb.search': 'Chercher un joueur…', 'lb.error': 'Impossible de charger le classement.',
    'lb.time': 'Top Temps', 'lb.earners': 'Top Gains', 'lb.steals': 'Top Vols',
    'wiki.labs': 'Labos', 'wiki.labsLead': 'Les labos d\'événement : donne les pets demandés et obtiens un pet spécial. Les pets du Labo de Noël ont toujours Santa et aucun autre trait ; ceux du Mr Egg Lab n\'ont aucun trait.',
    'wiki.labGive': 'À donner', 'wiki.labGet': 'Tu obtiens', 'wiki.labSoon': 'Recettes bientôt.', 'wiki.labUnknown': 'Récompense pas encore connue', 'wiki.removed': 'retiré du jeu', 'wiki.labNext': 'Prochain étage dans', 'wiki.labNoTrait': 'Aucun trait (ces pets ont perdu Mr Egg)', 'wiki.labCount': '{n} {e}s',
    'wiki.halloween': 'Halloween', 'wiki.mrEggLab': 'Mr Egg Lab', 'wiki.christmasLab': 'Labo de Noël', 'wiki.halloweenSoon': 'Les pets d\'Halloween arrivent bientôt.', 'wiki.halloweenLead': 'Les pets de l\'événement Halloween. Ils peuvent avoir des mutations et tous les traits sauf Mr Egg et Santa.', 'wiki.halloweenEvent': 'Événement Halloween', 'wiki.onlyAdminAbuse': 'uniquement pendant les Admin Abuse',
    'wiki.indexCount': '{n} pets', 'wiki.countTraits': '{n} traits', 'wiki.countRebirths': '{n} renaissances', 'wiki.countBats': '{n} bats', 'wiki.rewards': 'Infos', 'wiki.included': 'compris',
    'nav.tradeCalc': 'Calculateur de trade', 'nav.plaza': 'Trading Plaza',
    'ech.title': 'Trading Plaza', 'ech.lead': 'Publie jusqu\'à 5 trades. Les autres joueurs peuvent les accepter, et le bot Discord vous envoie alors un message à tous les deux pour vous retrouver en jeu.',
    'ech.loginLead': 'Connecte-toi avec Discord pour publier tes trades ou accepter ceux des autres.', 'ech.login': 'Se connecter avec Discord', 'ech.loginToAccept': 'Se connecter pour accepter',
    'ech.mine': 'Mes trades', 'ech.new': 'Nouveau trade', 'ech.max': 'Tu as déjà 5 trades ouverts : annules-en un pour en publier un autre.', 'ech.noneMine': 'Tu n\'as encore aucun trade.',
    'ech.open': 'Trades ouverts', 'ech.search': 'Chercher un pet ou un joueur…', 'ech.noneOpen': 'Aucun trade ouvert pour le moment.', 'ech.loadError': 'Impossible de charger les trades.',
    'ech.iGive': 'Je donne', 'ech.iWant': 'Je veux', 'ech.theyGive': 'Il donne', 'ech.theyWant': 'Il veut',
    'ech.forYou': 'Pour toi :', 'ech.ifAccept': 'Si tu acceptes :', 'ech.acceptedBy': 'Accepté par {n}', 'ech.youAccepted': 'Tu as accepté ce trade',
    'ech.cancel': 'Annuler', 'ech.cancelConfirm': 'Annuler ce trade ?', 'ech.accept': 'Accepter', 'ech.confirm': 'Accepter le trade',
    'ech.roblox': 'Ton pseudo Roblox (pour que l\'autre te retrouve)', 'ech.note': 'Note (facultatif)', 'ech.notePh': 'ex. connecté tous les soirs', 'ech.close': 'Fermer', 'ech.publish': 'Publier le trade',
    'ech.acceptLead': 'Accepter le trade de {n} ? Le bot vous enverra un message à tous les deux sur Discord.', 'ech.done': 'Trade accepté ! Le bot vous prévient sur Discord, toi et {n}.', 'ech.gone': 'Ce trade n\'est plus disponible.',
    'ech.joinBtn': 'Rejoindre le serveur Discord', 'ech.noInvite': 'Lien d\'invitation pas encore disponible.',
    'ech.joinToPost': 'Tu dois être membre de notre serveur Discord pour publier ou accepter des trades.',
    'ech.joinToAccept': 'Tu dois rejoindre notre serveur Discord pour accepter ce trade. Une fois que tu l\'as rejoint, accepte de nouveau le trade.',
    'ech.acceptAgain': 'J\'ai rejoint, accepter de nouveau', 'ech.authorLeft': 'L\'auteur de ce trade n\'est plus sur le serveur Discord.',
    'nav.scammers': 'Scammer List',
    'scam.title': 'Scammer List', 'scam.lead': 'Les joueurs signalés pour arnaque sur Fake an Egg, vérifiés par le staff avec preuves. Cherche un pseudo avant de trader.',
    'scam.warning': 'Ne pas être sur la liste ne veut pas dire fiable. Ne donne jamais un pet en premier et vérifie toujours la fenêtre de trade en jeu. Tu t\'es fait arnaquer ? Signale-le dans un ticket sur notre Discord avec captures ou vidéo.',
    'scam.report': 'Signaler un scammer', 'scam.listed': 'Joueurs signalés', 'scam.search': 'Chercher un pseudo Roblox ou Discord…',
    'scam.error': 'Impossible de charger la liste.', 'scam.notFound': 'Aucun joueur signalé avec ce nom.', 'scam.empty': 'Aucun scammer dans la liste pour le moment.',
    'scam.proof': 'Preuve', 'scam.delete': 'Retirer', 'scam.deleteConfirm': 'Retirer {n} de la liste ?',
    'scam.add': 'Ajouter un scammer (admin)', 'scam.reason': 'Ce qui s\'est passé', 'scam.proofs': 'Liens des preuves (captures, vidéos), séparés par des espaces', 'scam.addBtn': 'Ajouter à la liste',
    'trade.title': 'Calculateur de trade', 'trade.lead': 'Ajoute les pets de chaque côté et vois tout de suite si le trade vaut le coup.',
    'trade.give': 'Tu donnes', 'trade.get': 'Tu reçois', 'trade.addPet': '+ Ajouter un pet', 'trade.pet': 'Pet', 'trade.choosePet': 'Tape le nom d\'un pet…',
    'trade.mutation': 'Mutation', 'trade.traits': 'Traits', 'trade.serial': 'N° de série', 'trade.qty': 'Qté', 'trade.remove': 'Retirer',
    'trade.price': 'Valeur du pet', 'trade.priceUnknown': 'Valeur pas encore connue : tape-la (ex. 1.5M)', 'trade.unknownPet': 'Pet inconnu',
    'trade.noMutation': 'Ce pet ne peut pas avoir de mutation.', 'trade.traitsLimit': '3 traits max + Haunted', 'trade.traitsAll': 'Jusqu\'aux {n} traits', 'trade.traitsLab': 'Pet de labo : toujours {t}, aucun autre trait', 'trade.traitsNone': 'Pet du Mr Egg Lab : aucun trait possible',
    'trade.serialHelp': 'Plus le numéro est petit, plus le bonus ajouté est grand', 'trade.total': 'Total', 'trade.empty': 'Aucun pet pour l\'instant.',
    'trade.win': 'GAGNANT', 'trade.fair': 'ÉQUITABLE', 'trade.lose': 'PERDANT', 'trade.winTxt': 'Tu reçois {p} de plus que ce que tu donnes.', 'trade.fairTxt': 'Les deux côtés se valent à peu près ({p}).', 'trade.loseTxt': 'Tu donnes {p} de plus que ce que tu reçois.',
    'trade.missing': '{n} pet(s) sans valeur ne sont pas comptés.', 'trade.share': 'Copier le lien', 'trade.copied': 'Lien copié !', 'trade.reset': 'Tout effacer',
    'trade.formula': 'Comment la valeur est calculée', 'trade.formulaTxt': 'Valeur = valeur du pet × mutation × (somme des traits). Sans trait = ×1. Les Extinct ont en plus un bonus de n° de série ajouté.',
    'trade.serialTable': 'Bonus de n° de série des Extinct (sans trait)', 'trade.serialMut': 'Le bonus de série est multiplié selon la mutation :',
    'trade.lbMoinsGagne': 'Gagnant en valeur, mais pas pour le leaderboard : on ne peut équiper que 16 pets, et chaque pet reçu rapporte moins ({b}/s par pet contre {a}/s, sans compter le bonus de série).',
    'trade.lbMoins': 'Pas terrible pour le leaderboard : on ne peut équiper que 16 pets, et chaque pet reçu rapporte moins ({b}/s par pet contre {a}/s, sans compter le bonus de série).',
    'trade.lbMieuxPerd': 'Perdant en valeur, mais gagnant pour le leaderboard : on ne peut équiper que 16 pets, et chaque pet reçu rapporte plus ({b}/s par pet contre {a}/s, sans compter le bonus de série).',
    'trade.lbMieux': 'Bon pour le leaderboard : on ne peut équiper que 16 pets, et chaque pet reçu rapporte plus ({b}/s par pet contre {a}/s, sans compter le bonus de série).',
    'trade.serieRare': 'Tu perdrais ton {pet} #{n}, l\'un des pets les plus rares du jeu. Même si les chiffres semblent bons, ce n\'est pas forcément le meilleur choix.', 'trade.lbCourtMoins': 'mais pas pour le leaderboard', 'trade.lbCourtMieux': 'mais gagnant pour le leaderboard', 'trade.serialRange': '#{de} à #{a}', 'trade.serialFrom': '#{de} et plus',
    'trade.prixLibre': 'Extinct avec n° de série ET traits : le prix dépend de l\'acheteur, prends cette valeur comme point de départ.', 'trade.prixLibreCourt': 'Prix libre',
    'trade.accumulation': 'Attention : les joueurs veulent en général 1 gros pet. Plusieurs petits pets valent rarement leur total (le côté {cote} vaut sûrement moins qu\'affiché).',
    'trade.rulesMut': 'Mutations', 'trade.rulesTraits': 'De Common à Celestial : jusqu\'aux 13 traits. D\'Admin à Extinct et pets météo : 3 traits max, plus Haunted en 4e. Pets d\'Halloween : mutations possibles, tous les traits sauf Mr Egg et Santa. Pets du Labo de Noël : toujours Santa, et aucun autre trait. Pets du Mr Egg Lab : aucun trait (ils ont perdu leur trait Mr Egg à la mise à jour de décembre).',
    'trade.you': 'Toi', 'trade.them': 'L\'autre', 'trade.value': 'Valeur du trade', 'trade.noItems': 'Aucun pet', 'trade.pickTitle': 'Choisis un pet', 'trade.editTitle': 'Modifier le pet',
    'trade.done': 'Valider', 'trade.back': '← Retour', 'trade.selecting': 'Sélection…', 'trade.perSec': '/s',
    'home.cardTrade': 'Calculateur de trade', 'home.cardTradeTxt': 'Vérifie si un trade est gagnant, équitable ou perdant, avec mutations, traits et séries.',
    'credit.by': 'Fait par', 'credit.top': 'Top 1 du classement',
    'foot.disclaimer': 'Wiki de fans, non affilié à Slime Time Studios ni à Roblox.',
  },
} as const;

export type Cle = keyof typeof TEXTES.en;

const Ctx = createContext<{ langue: Langue; setLangue: (l: Langue) => void }>({ langue: 'en', setLangue: () => {} });

export function LangueProvider({ children }: { children: React.ReactNode }) {
  const [langue, setL] = useState<Langue>('en');
  useEffect(() => {
    let l: Langue | null = null;
    try { l = localStorage.getItem('langue') as Langue | null; } catch { }
    if (l === 'en' || l === 'fr') setL(l);
  }, []);
  useEffect(() => { document.documentElement.lang = langue; }, [langue]);
  const setLangue = (l: Langue) => { setL(l); try { localStorage.setItem('langue', l); } catch { } };
  return <Ctx.Provider value={{ langue, setLangue }}>{children}</Ctx.Provider>;
}

export function useLangue() { return useContext(Ctx); }

export function useT() {
  const { langue } = useContext(Ctx);
  return (cle: Cle, vars: Record<string, string | number> = {}) =>
    String(TEXTES[langue][cle] ?? TEXTES.en[cle]).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
}

// Choisit le champ traduit d'une donnée du jeu (ex. nomFr / nom)
export function useNomJeu() {
  const { langue } = useContext(Ctx);
  return <T extends Record<string, unknown>>(o: T, champ: string) => String((langue === 'fr' ? o[`${champ}Fr`] : o[`${champ}En`]) ?? o[champ] ?? '');
}

export function BoutonLangue() {
  const { langue, setLangue } = useLangue();
  return (
    <div className="langue" role="group" aria-label="Language">
      {(['en', 'fr'] as const).map(l => (
        <button key={l} type="button" aria-pressed={langue === l} onClick={() => setLangue(l)}>{l.toUpperCase()}</button>
      ))}
    </div>
  );
}
