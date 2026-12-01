-- =====================================================================
--  2e partie (déjà appliquée sur ton projet) : accès du site statique.
--  Le site n'utilise que la clé publique. Seuls les comptes Discord inscrits
--  dans "admins" peuvent lire/modifier le dashboard. Le direct (fae_etat)
--  est lisible par tout le monde. Le bot inscrit tout seul le propriétaire
--  de l'application Discord dans "admins".
-- =====================================================================
create table if not exists admins (discord_id text primary key, nom text, ajoute timestamptz not null default now());
create table if not exists parametres (cle text primary key, valeur text not null);
alter table admins enable row level security;
alter table parametres enable row level security;

create or replace function discord_id() returns text
language sql stable set search_path = public as $$
  select coalesce(auth.jwt() -> 'user_metadata' ->> 'provider_id', auth.jwt() -> 'user_metadata' ->> 'sub')
$$;
create or replace function est_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where discord_id = discord_id())
$$;
revoke execute on function est_admin() from public, anon;
grant execute on function est_admin() to authenticated;
revoke execute on function discord_id() from public, anon;
grant execute on function discord_id() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['admins','guild_config','bot_guilds','sanctions','niveaux','economie','inventaire','tickets','giveaways','rappels','actions','journal_dashboard','fae_etat'] loop
    execute format('drop policy if exists "admins" on %I', t);
    execute format('create policy "admins" on %I for all to authenticated using (est_admin()) with check (est_admin())', t);
  end loop;
end $$;
drop policy if exists "lecture publique" on fae_etat;
create policy "lecture publique" on fae_etat for select to anon, authenticated using (true);

-- Source automatique : POST {SUPABASE_URL}/rest/v1/rpc/maj_fae
create or replace function maj_fae(p_cle text, p_valeur jsonb, p_cle_api text) returns boolean
language plpgsql security definer set search_path = public as $$
declare attendu text; v jsonb := p_valeur;
begin
  select valeur into attendu from parametres where cle = 'fae_api';
  if attendu is null or p_cle_api is distinct from attendu then raise exception 'Clé invalide'; end if;
  if p_cle not in ('shop_oeufs', 'shop_gear', 'meteo', 'admin_egg') then raise exception 'cle inconnue'; end if;
  if length(p_valeur::text) > 8000 then raise exception 'trop long'; end if;
  if p_cle = 'meteo' then
    if coalesce(v->>'nom', 'Clear') ~* '^(clear|aucune|none)$' then v := '{"nom":"Clear"}';
    else v := jsonb_build_object('nom', left(v->>'nom', 40), 'debut', now(),
      'fin', case when (v->>'minutes') ~ '^\d+$' then now() + make_interval(mins => least((v->>'minutes')::int, 600)) else null end);
    end if;
  end if;
  insert into fae_etat (cle, valeur, source, updated_at) values (p_cle, v, 'api', now())
  on conflict (cle) do update set valeur = excluded.valeur, source = 'api', updated_at = now();
  return true;
end $$;
revoke execute on function maj_fae(text, jsonb, text) from public;
grant execute on function maj_fae(text, jsonb, text) to anon, authenticated;
insert into parametres (cle, valeur) values ('fae_api', encode(gen_random_bytes(24), 'hex')) on conflict (cle) do nothing;

do $$ begin
  begin execute 'alter publication supabase_realtime add table actions'; exception when others then null; end;
  begin execute 'alter publication supabase_realtime add table fae_etat'; exception when others then null; end;
end $$;

-- Collection personnelle des n° de série d'Extinct (admins seulement)
create table if not exists collection_series (
  pet text not null, serie int not null check (serie >= 1), possede boolean not null default true,
  note text, updated_at timestamptz not null default now(), primary key (pet, serie)
);
alter table collection_series enable row level security;
drop policy if exists "admins" on collection_series;
create policy "admins" on collection_series for all to authenticated using (est_admin()) with check (est_admin());
