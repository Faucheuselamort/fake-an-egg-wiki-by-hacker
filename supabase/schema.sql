-- =====================================================================
--  Fake an Egg : bot communautaire + site + dashboard
--  À coller dans Supabase > SQL Editor > New query > Run (une seule fois)
--  Le bot et le site utilisent la clé "service_role" (côté serveur
--  uniquement) : le RLS est activé sans politique publique, donc
--  personne ne peut lire/écrire ces tables avec la clé "anon".
-- =====================================================================

-- Réglages de chaque serveur (un objet JSON par module)
create table if not exists guild_config (
  guild_id    text primary key,
  modules     jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  updated_by  text
);

-- Infos que le bot publie pour le dashboard (salons, rôles, stats)
create table if not exists bot_guilds (
  guild_id    text primary key,
  nom         text,
  icone       text,
  membres     int default 0,
  salons      jsonb not null default '[]'::jsonb,
  categories  jsonb not null default '[]'::jsonb,
  roles       jsonb not null default '[]'::jsonb,
  present     boolean not null default true,
  updated_at  timestamptz not null default now()
);

-- Historique des sanctions
create table if not exists sanctions (
  id            bigserial primary key,
  guild_id      text not null,
  user_id       text not null,
  user_tag      text,
  moderateur_id text,
  type          text not null,          -- warn | timeout | kick | ban | unban | automod
  raison        text,
  duree_ms      bigint,
  created_at    timestamptz not null default now()
);
create index if not exists sanctions_guild_user on sanctions (guild_id, user_id);

-- Niveaux / XP
create table if not exists niveaux (
  guild_id   text not null,
  user_id    text not null,
  user_tag   text,
  xp         bigint not null default 0,
  niveau     int not null default 0,
  messages   int not null default 0,
  primary key (guild_id, user_id)
);
create index if not exists niveaux_classement on niveaux (guild_id, xp desc);

-- Économie
create table if not exists economie (
  guild_id     text not null,
  user_id      text not null,
  user_tag     text,
  solde        bigint not null default 0,
  banque       bigint not null default 0,
  dernier_daily timestamptz,
  dernier_travail timestamptz,
  primary key (guild_id, user_id)
);
create table if not exists inventaire (
  guild_id  text not null,
  user_id   text not null,
  item_id   text not null,
  quantite  int not null default 1,
  primary key (guild_id, user_id, item_id)
);

-- Tickets
create table if not exists tickets (
  id          bigserial primary key,
  guild_id    text not null,
  salon_id    text,
  user_id     text not null,
  sujet       text,
  statut      text not null default 'ouvert',   -- ouvert | ferme
  ferme_par   text,
  transcript  text,
  created_at  timestamptz not null default now(),
  closed_at   timestamptz
);

-- Giveaways
create table if not exists giveaways (
  id           bigserial primary key,
  guild_id     text not null,
  salon_id     text not null,
  message_id   text,
  prix         text not null,
  gagnants     int not null default 1,
  fin          timestamptz not null,
  organisateur text,
  role_requis  text,
  participants text[] not null default '{}',
  resultat     text[] not null default '{}',
  termine      boolean not null default false,
  created_at   timestamptz not null default now()
);

-- Rappels
create table if not exists rappels (
  id        bigserial primary key,
  guild_id  text,
  salon_id  text not null,
  user_id   text not null,
  texte     text not null,
  quand     timestamptz not null,
  envoye    boolean not null default false
);

-- File d'actions dashboard -> bot (publier un panneau, un message…)
create table if not exists actions (
  id          bigserial primary key,
  guild_id    text not null,
  type        text not null,
  payload     jsonb not null default '{}'::jsonb,
  statut      text not null default 'en_attente',  -- en_attente | ok | erreur
  erreur      text,
  demande_par text,
  created_at  timestamptz not null default now(),
  traite_at   timestamptz
);

-- État en direct de Fake an Egg (shops, météo, admin egg)
create table if not exists fae_etat (
  cle         text primary key,          -- shop_oeufs | shop_gear | meteo | admin_egg
  valeur      jsonb not null default '{}'::jsonb,
  source      text,
  updated_at  timestamptz not null default now()
);
insert into fae_etat (cle, valeur) values
  ('shop_oeufs', '{}'), ('shop_gear', '{}'), ('meteo', '{"nom":"Clear"}'), ('admin_egg', '{}')
on conflict (cle) do nothing;

-- Journal des modifications faites depuis le dashboard
create table if not exists journal_dashboard (
  id         bigserial primary key,
  guild_id   text not null,
  user_id    text not null,
  user_tag   text,
  action     text not null,
  created_at timestamptz not null default now()
);

alter table guild_config      enable row level security;
alter table bot_guilds        enable row level security;
alter table sanctions         enable row level security;
alter table niveaux           enable row level security;
alter table economie          enable row level security;
alter table inventaire        enable row level security;
alter table tickets           enable row level security;
alter table giveaways         enable row level security;
alter table rappels           enable row level security;
alter table actions           enable row level security;
alter table fae_etat          enable row level security;
alter table journal_dashboard enable row level security;

-- Opérations atomiques utilisées par le bot
create or replace function ajouter_xp(p_guild text, p_user text, p_tag text, p_xp int)
returns table (xp bigint, niveau int) language sql as $$
  insert into niveaux (guild_id, user_id, user_tag, xp, messages)
  values (p_guild, p_user, p_tag, p_xp, 1)
  on conflict (guild_id, user_id) do update
    set xp = niveaux.xp + p_xp, messages = niveaux.messages + 1, user_tag = p_tag
  returning niveaux.xp, niveaux.niveau;
$$;

create or replace function ajouter_argent(p_guild text, p_user text, p_tag text, p_montant bigint)
returns bigint language sql as $$
  insert into economie (guild_id, user_id, user_tag, solde)
  values (p_guild, p_user, p_tag, greatest(p_montant, 0))
  on conflict (guild_id, user_id) do update
    set solde = economie.solde + p_montant, user_tag = coalesce(p_tag, economie.user_tag)
  returning solde;
$$;

create or replace function rejoindre_giveaway(p_id bigint, p_user text)
returns int language plpgsql as $$
declare n int;
begin
  update giveaways set participants =
    case when p_user = any(participants) then array_remove(participants, p_user)
         else array_append(participants, p_user) end
  where id = p_id and not termine
  returning case when p_user = any(participants) then 1 else 0 end into n;
  return n;  -- 1 = inscrit, 0 = désinscrit, null = giveaway introuvable/terminé
end $$;
