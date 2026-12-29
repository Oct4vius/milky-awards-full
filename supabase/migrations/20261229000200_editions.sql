-- One edition per year. An admin moves it forward; the clock only closes changes.

create type public.edition_stage as enum ('categories', 'nominations', 'voting', 'gala', 'finished');

create table public.editions (
  id uuid primary key default gen_random_uuid(),
  year integer not null unique check (year between 2000 and 2100),
  stage public.edition_stage not null default 'categories',
  categories_close_at timestamptz,
  nominations_close_at timestamptz,
  voting_close_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index one_active_edition on public.editions ((true)) where stage <> 'finished';

create function private.stage_deadline(p_edition public.editions) returns timestamptz
language sql immutable set search_path = '' as $$
  select case p_edition.stage
    when 'categories' then p_edition.categories_close_at
    when 'nominations' then p_edition.nominations_close_at
    when 'voting' then p_edition.voting_close_at
  end
$$;

-- The active edition, if it is in the given stage. The share lock keeps an admin from
-- moving the edition forward while a change is being saved.
create function private.require_stage(p_stage public.edition_stage) returns public.editions
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
begin
  select * into v_edition from public.editions where stage <> 'finished' for share;
  if v_edition.id is null then
    raise exception 'no_edition';
  end if;
  if v_edition.stage <> p_stage then
    raise exception 'wrong_stage';
  end if;
  return v_edition;
end $$;

-- Like require_stage, but waits for changes being saved and keeps everyone else out until the end.
-- For admin changes that depend on a count. Never call it after require_stage: two admins holding
-- the shared lock would wait for each other forever.
create function private.lock_stage(p_stage public.edition_stage) returns public.editions
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.editions where stage <> 'finished' for update;
  return private.require_stage(p_stage);
end $$;

-- Same, and the deadline has not passed. Every member write goes through here.
create function private.require_open_stage(p_stage public.edition_stage) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions := private.require_stage(p_stage);
begin
  if coalesce(private.stage_deadline(v_edition) <= now(), true) then
    raise exception 'stage_closed';
  end if;
  return v_edition.id;
end $$;

create function private.require_future(p_at timestamptz) returns void
language plpgsql stable set search_path = '' as $$
begin
  if coalesce(p_at <= now(), true) then
    raise exception 'deadline_in_past';
  end if;
end $$;

create function public.admin_create_edition(p_year integer, p_closes_at timestamptz) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform private.require_admin();
  -- The year cannot be changed later, so a typo stops here.
  if p_year is null or abs(p_year - extract(year from now())) > 1 then
    raise exception 'invalid_year';
  end if;
  perform private.require_future(p_closes_at);
  if exists (select 1 from public.editions where stage <> 'finished') then
    raise exception 'edition_in_progress';
  end if;
  if exists (select 1 from public.editions where year = p_year) then
    raise exception 'year_taken';
  end if;
  insert into public.editions (year, categories_close_at) values (p_year, p_closes_at) returning id into v_id;
  return v_id;
end $$;

-- Moves the deadline of the current stage. Null closes it right now.
create function public.admin_set_deadline(p_closes_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
  v_closes_at timestamptz;
begin
  perform private.require_admin();
  select * into v_edition from public.editions where stage <> 'finished' for update;
  if v_edition.id is null then
    raise exception 'no_edition';
  end if;
  if v_edition.stage = 'gala' then
    raise exception 'wrong_stage';
  end if;

  if p_closes_at is null then
    v_closes_at := least(private.stage_deadline(v_edition), now());
  else
    perform private.require_future(p_closes_at);
    v_closes_at := p_closes_at;
  end if;

  update public.editions
     set categories_close_at = case when stage = 'categories' then v_closes_at else categories_close_at end,
         nominations_close_at = case when stage = 'nominations' then v_closes_at else nominations_close_at end,
         voting_close_at = case when stage = 'voting' then v_closes_at else voting_close_at end
   where id = v_edition.id;
end $$;

alter table public.editions enable row level security;

create policy "members read editions" on public.editions for select to authenticated
  using ((select private.current_member_id()) is not null);

grant select on public.editions to authenticated;
grant execute on function
  public.admin_create_edition(integer, timestamptz),
  public.admin_set_deadline(timestamptz)
to authenticated;
