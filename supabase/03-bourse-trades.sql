-- Bourse d'échanges : chaque joueur connecté avec Discord publie jusqu'à 5 trades ouverts ;
-- un autre joueur les accepte, puis le bot prévient les deux en message privé.
create table if not exists public.trade_offres (
  id uuid primary key default gen_random_uuid(),
  auteur uuid not null default auth.uid() references auth.users(id) on delete cascade,
  auteur_discord text, auteur_nom text, auteur_avatar text,
  auteur_roblox text check (char_length(auteur_roblox) <= 40),
  donne jsonb not null default '[]'::jsonb,
  veut jsonb not null default '[]'::jsonb,
  note text check (char_length(note) <= 200),
  statut text not null default 'ouvert' check (statut in ('ouvert','accepte','annule')),
  accepteur uuid references auth.users(id) on delete set null,
  accepteur_discord text, accepteur_nom text, accepteur_avatar text, accepteur_roblox text,
  accepte_le timestamptz,
  notifie boolean not null default false,
  created_at timestamptz not null default now(),
  check (jsonb_typeof(donne) = 'array' and jsonb_typeof(veut) = 'array'
         and jsonb_array_length(donne) between 1 and 8 and jsonb_array_length(veut) between 1 and 8)
);
create index if not exists trade_offres_statut on public.trade_offres (statut, created_at desc);
create index if not exists trade_offres_auteur on public.trade_offres (auteur, statut);
create index if not exists trade_offres_a_notifier on public.trade_offres (notifie) where statut = 'accepte' and notifie = false;

-- Identité Discord lue dans la session (impossible à falsifier depuis le site)
create or replace function public.identite_discord()
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', coalesce(auth.jwt()->'user_metadata'->>'provider_id', auth.jwt()->'user_metadata'->>'sub'),
    'nom', coalesce(auth.jwt()->'user_metadata'->'custom_claims'->>'global_name', auth.jwt()->'user_metadata'->>'full_name', auth.jwt()->'user_metadata'->>'name'),
    'avatar', auth.jwt()->'user_metadata'->>'avatar_url');
$$;

create or replace function public.trade_offres_avant_ajout()
returns trigger language plpgsql security definer set search_path = public as $$
declare i jsonb := public.identite_discord();
begin
  if auth.uid() is null then raise exception 'Connexion Discord requise'; end if;
  if (select count(*) from public.trade_offres where auteur = auth.uid() and statut = 'ouvert') >= 5 then
    raise exception 'Maximum 5 trades ouverts';
  end if;
  new.auteur := auth.uid();
  new.auteur_discord := i->>'id'; new.auteur_nom := i->>'nom'; new.auteur_avatar := i->>'avatar';
  new.statut := 'ouvert'; new.accepteur := null; new.accepteur_discord := null; new.accepteur_nom := null;
  new.accepteur_avatar := null; new.accepteur_roblox := null; new.accepte_le := null; new.notifie := false;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists trade_offres_avant_ajout on public.trade_offres;
create trigger trade_offres_avant_ajout before insert on public.trade_offres
  for each row execute function public.trade_offres_avant_ajout();

create or replace function public.accepter_trade(p_id uuid, p_roblox text default null)
returns public.trade_offres language plpgsql security definer set search_path = public as $$
declare i jsonb := public.identite_discord(); r public.trade_offres;
begin
  if auth.uid() is null then raise exception 'Connexion Discord requise'; end if;
  update public.trade_offres set statut = 'accepte', accepteur = auth.uid(),
    accepteur_discord = i->>'id', accepteur_nom = i->>'nom', accepteur_avatar = i->>'avatar',
    accepteur_roblox = nullif(left(trim(p_roblox), 40), ''), accepte_le = now()
  where id = p_id and statut = 'ouvert' and auteur <> auth.uid()
  returning * into r;
  if r.id is null then raise exception 'Ce trade n''est plus disponible'; end if;
  return r;
end $$;

create or replace function public.annuler_trade(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.trade_offres set statut = 'annule' where id = p_id and auteur = auth.uid() and statut = 'ouvert';
end $$;

revoke all on function public.accepter_trade(uuid, text) from anon;
revoke all on function public.annuler_trade(uuid) from anon;

alter table public.trade_offres enable row level security;
drop policy if exists "voir les trades" on public.trade_offres;
drop policy if exists "publier un trade" on public.trade_offres;
drop policy if exists "supprimer son trade" on public.trade_offres;
create policy "voir les trades" on public.trade_offres for select to anon, authenticated
  using (statut = 'ouvert' or auteur = auth.uid() or accepteur = auth.uid());
create policy "publier un trade" on public.trade_offres for insert to authenticated
  with check (auteur = auth.uid());
create policy "supprimer son trade" on public.trade_offres for delete to authenticated
  using (auteur = auth.uid() and statut <> 'accepte');

-- Langue de chaque joueur (en/fr) : le bot écrit ses messages privés dans la langue du site de chacun
alter table public.trade_offres
  add column if not exists auteur_langue text not null default 'en' check (auteur_langue in ('en','fr')),
  add column if not exists accepteur_langue text check (accepteur_langue in ('en','fr'));
drop function if exists public.accepter_trade(uuid, text);
create or replace function public.accepter_trade(p_id uuid, p_roblox text default null, p_langue text default 'en')
returns public.trade_offres language plpgsql security definer set search_path = public as $$
declare i jsonb := public.identite_discord(); r public.trade_offres;
begin
  if auth.uid() is null then raise exception 'Connexion Discord requise'; end if;
  update public.trade_offres set statut = 'accepte', accepteur = auth.uid(),
    accepteur_discord = i->>'id', accepteur_nom = i->>'nom', accepteur_avatar = i->>'avatar',
    accepteur_roblox = nullif(left(trim(p_roblox), 40), ''), accepte_le = now(),
    accepteur_langue = case when p_langue = 'fr' then 'fr' else 'en' end
  where id = p_id and statut = 'ouvert' and auteur <> auth.uid()
  returning * into r;
  if r.id is null then raise exception 'Ce trade n''est plus disponible'; end if;
  return r;
end $$;
revoke execute on function public.accepter_trade(uuid, text, text) from public, anon;
grant execute on function public.accepter_trade(uuid, text, text) to authenticated;

-- Tickets de trade : salon privé ouvert par le bot pour les deux joueurs quand un trade est accepté
alter table public.trade_offres
  add column if not exists ticket_guild text,
  add column if not exists ticket_salon text,
  add column if not exists ticket_statut text check (ticket_statut in ('ouvert','termine','annule','expire')),
  add column if not exists auteur_ok boolean not null default false,
  add column if not exists accepteur_ok boolean not null default false,
  add column if not exists staff_appele boolean not null default false;
create index if not exists trade_offres_tickets_ouverts on public.trade_offres (ticket_statut) where ticket_statut = 'ouvert';
-- Membres du serveur Discord, recopiés par le bot : sert à vérifier qu'on est sur le serveur pour publier / accepter un trade
create table if not exists public.membres_serveur (
  guild_id text not null,
  user_id text not null,
  primary key (guild_id, user_id)
);
alter table public.membres_serveur enable row level security; -- aucune règle : seul le bot (clé service) y accède

create or replace function public.est_membre(p_discord text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membres_serveur m join public.bot_guilds g on g.guild_id = m.guild_id and g.present
                 where m.user_id = p_discord);
$$;
-- Pour le site : « suis-je sur le serveur ? »
create or replace function public.suis_membre()
returns boolean language sql stable security definer set search_path = public as $$
  select public.est_membre(public.identite_discord()->>'id');
$$;
revoke execute on function public.est_membre(text) from public, anon, authenticated;
revoke execute on function public.suis_membre() from public, anon;
grant execute on function public.suis_membre() to authenticated;

create or replace function public.trade_offres_avant_ajout()
returns trigger language plpgsql security definer set search_path = public as $$
declare i jsonb := public.identite_discord();
begin
  if auth.uid() is null then raise exception 'Connexion Discord requise'; end if;
  if not public.est_membre(i->>'id') then raise exception 'NOT_MEMBER'; end if;
  if (select count(*) from public.trade_offres where auteur = auth.uid() and statut = 'ouvert') >= 5 then
    raise exception 'Maximum 5 trades ouverts';
  end if;
  new.auteur := auth.uid();
  new.auteur_discord := i->>'id'; new.auteur_nom := i->>'nom'; new.auteur_avatar := i->>'avatar';
  new.statut := 'ouvert'; new.accepteur := null; new.accepteur_discord := null; new.accepteur_nom := null;
  new.accepteur_avatar := null; new.accepteur_roblox := null; new.accepte_le := null; new.notifie := false;
  new.created_at := now();
  return new;
end $$;

create or replace function public.accepter_trade(p_id uuid, p_roblox text, p_langue text)
returns public.trade_offres language plpgsql security definer set search_path = public as $$
declare i jsonb := public.identite_discord(); r public.trade_offres; v_auteur text;
begin
  if auth.uid() is null then raise exception 'Connexion Discord requise'; end if;
  if not public.est_membre(i->>'id') then raise exception 'NOT_MEMBER'; end if;
  select t.auteur_discord into v_auteur from public.trade_offres t where t.id = p_id and t.statut = 'ouvert';
  if v_auteur is not null and not public.est_membre(v_auteur) then raise exception 'AUTHOR_NOT_MEMBER'; end if;
  update public.trade_offres set statut = 'accepte', accepteur = auth.uid(),
    accepteur_discord = i->>'id', accepteur_nom = i->>'nom', accepteur_avatar = i->>'avatar',
    accepteur_roblox = nullif(left(trim(p_roblox), 40), ''), accepte_le = now(),
    accepteur_langue = case when p_langue = 'fr' then 'fr' else 'en' end
  where id = p_id and statut = 'ouvert' and auteur <> auth.uid()
  returning * into r;
  if r.id is null then raise exception 'Ce trade n''est plus disponible'; end if;
  return r;
end $$;

alter table public.trade_offres drop constraint if exists trade_offres_ticket_statut_check;
alter table public.trade_offres add constraint trade_offres_ticket_statut_check check (ticket_statut in ('attente','ouvert','termine','annule','expire'));

-- Comme en jeu : 4 pets maximum par côté (vérifié dans le déclencheur d'ajout)
--   if jsonb_array_length(new.donne) > 4 or jsonb_array_length(new.veut) > 4 then raise exception 'Maximum 4 pets par côté'; end if;

-- Scammer List : lecture publique, ajout / modification / suppression par les admins
create table if not exists public.scammers (
  id uuid primary key default gen_random_uuid(),
  roblox text not null check (char_length(roblox) between 1 and 40),
  discord text check (char_length(discord) <= 60),
  raison text not null check (char_length(raison) between 1 and 500),
  preuves text[] not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.scammers enable row level security;
create policy "lecture publique" on public.scammers for select to anon, authenticated using (true);
create policy "admins ajout" on public.scammers for insert to authenticated with check (public.est_admin());
create policy "admins modif" on public.scammers for update to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "admins suppression" on public.scammers for delete to authenticated using (public.est_admin());
