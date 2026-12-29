-- Stage 1: suggest, review and support categories.
-- Tables have no grants on purpose: they are only reachable through the functions below.

create type public.category_kind as enum ('person', 'moment');
create type public.category_origin as enum ('required', 'optional');
create type public.category_status as enum ('suggested', 'approved', 'rejected', 'selected', 'discarded');

-- The only place these numbers live. The web reads them from here.
--   total: how many categories an edition ends up with.
create function public.category_rules()
returns table (total integer, title_min integer, title_max integer, description_max integer)
language sql immutable set search_path = '' as $$ select 15, 3, 80, 300 $$;

create function private.category_target() returns integer
language sql immutable set search_path = '' as $$ select total from public.category_rules() $$;

create function private.tidy(p_text text) returns text
language sql immutable set search_path = '' as $$
  select nullif(btrim(regexp_replace(normalize(p_text, nfc), '\s+', ' ', 'g')), '')
$$;

-- Two titles with the same key are the same category. Accents are ignored; ñ is not an accent.
create function private.title_key(p_title text) returns text
language sql immutable set search_path = '' as $$
  select translate(lower(private.tidy(p_title)), 'áàäâéèëêíìïîóòöôúùüû', 'aaaaeeeeiiiioooouuuu')
$$;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  title text not null, -- lengths: private.check_category_text
  title_key text not null,
  description text,
  kind public.category_kind,
  origin public.category_origin not null,
  status public.category_status not null,
  suggested_by uuid references public.members (id),
  position integer,
  created_at timestamptz not null default now(),
  unique (edition_id, title_key),
  check (kind is not null or status in ('suggested', 'rejected'))
);

create table public.category_supports (
  category_id uuid not null references public.categories (id) on delete cascade,
  member_id uuid not null references public.members (id),
  created_at timestamptz not null default now(),
  primary key (category_id, member_id)
);
create index on public.category_supports (member_id);

alter table public.categories enable row level security;
alter table public.category_supports enable row level security;

create function private.check_category_text(p_title text, p_description text) returns void
language plpgsql immutable set search_path = '' as $$
declare
  v_rules record;
begin
  select * into v_rules from public.category_rules();
  if p_title is null or char_length(p_title) not between v_rules.title_min and v_rules.title_max then
    raise exception 'invalid_title';
  end if;
  if char_length(p_description) > v_rules.description_max then
    raise exception 'invalid_description';
  end if;
end $$;

-- Raises if another category of the edition already has this title.
create function private.assert_title_free(p_edition_id uuid, p_title text, p_except uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_status public.category_status;
begin
  select status into v_status from public.categories
   where edition_id = p_edition_id and title_key = private.title_key(p_title) and id is distinct from p_except;
  -- These two are not in the lists that members see, so the error says where they are.
  if v_status = 'rejected' then
    raise exception 'already_rejected';
  elsif v_status = 'suggested' then
    raise exception 'already_suggested';
  elsif v_status is not null then
    raise exception 'duplicate_title';
  end if;
end $$;

-- Raises if there is no place for one more required category. Needs private.lock_stage first, so that
-- two admins cannot take the last place at once.
create function private.assert_required_fits(p_edition_id uuid, p_except uuid default null) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select count(*) from public.categories
       where edition_id = p_edition_id and origin = 'required' and status = 'approved'
         and id is distinct from p_except) >= private.category_target() then
    raise exception 'too_many_required';
  end if;
end $$;

-- Members -------------------------------------------------------------------------

create function public.list_categories() returns table (
  id uuid, title text, description text,
  kind public.category_kind, origin public.category_origin, status public.category_status,
  supports integer, supported_by_me boolean, suggested_by_me boolean, suggested_by_name text
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
  v_is_admin boolean := private.is_admin();
begin
  return query
    select c.id, c.title, c.description, c.kind, c.origin, c.status,
           (select count(*)::integer from public.category_supports s where s.category_id = c.id),
           exists (select 1 from public.category_supports s where s.category_id = c.id and s.member_id = v_me),
           c.suggested_by is not distinct from v_me,
           case when v_is_admin then m.display_name end
      from public.categories c
      left join public.members m on m.id = c.suggested_by
     where c.edition_id = (
             select e.id from public.editions e order by e.stage = 'finished', e.year desc limit 1
           )
       and (v_is_admin or c.suggested_by = v_me or c.status in ('approved', 'selected', 'discarded'))
     order by c.origin, c.position nulls last, c.created_at, c.id;
end $$;

create function public.suggest_category(p_title text, p_description text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
  v_edition_id uuid := private.require_open_stage('categories');
  v_title text := private.tidy(p_title);
  v_description text := nullif(btrim(p_description), '');
  v_id uuid;
begin
  perform private.check_category_text(v_title, v_description);
  perform private.assert_title_free(v_edition_id, v_title);
  insert into public.categories (edition_id, title, title_key, description, origin, status, suggested_by)
  values (v_edition_id, v_title, private.title_key(v_title), v_description, 'optional', 'suggested', v_me)
  returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'duplicate_title';
end $$;

-- Returns the new total. Repeating the same choice changes nothing.
create function public.set_category_support(p_category uuid, p_supported boolean) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
  v_edition_id uuid := private.require_open_stage('categories');
begin
  if not exists (
    select 1 from public.categories
     where id = p_category and edition_id = v_edition_id and origin = 'optional' and status = 'approved'
  ) then
    raise exception 'not_supportable';
  end if;

  if p_supported then
    insert into public.category_supports (category_id, member_id) values (p_category, v_me)
    on conflict do nothing;
  else
    delete from public.category_supports where category_id = p_category and member_id = v_me;
  end if;

  return (select count(*)::integer from public.category_supports where category_id = p_category);
end $$;

-- Admins, for as long as the edition is in this stage -------------------------------

create function public.admin_create_required(
  p_title text, p_description text, p_kind public.category_kind
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_edition public.editions := private.lock_stage('categories');
  v_title text := private.tidy(p_title);
  v_description text := nullif(btrim(p_description), '');
  v_id uuid;
begin
  perform private.check_category_text(v_title, v_description);
  if p_kind is null then
    raise exception 'kind_required';
  end if;
  perform private.assert_required_fits(v_edition.id);
  perform private.assert_title_free(v_edition.id, v_title);
  insert into public.categories (edition_id, title, title_key, description, kind, origin, status, suggested_by)
  values (v_edition.id, v_title, private.title_key(v_title), v_description, p_kind, 'required', 'approved', v_admin)
  returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'duplicate_title';
end $$;

create function public.admin_review_category(
  p_category uuid, p_approve boolean, p_title text, p_kind public.category_kind
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
  v_title text := private.tidy(p_title);
begin
  perform private.require_admin();
  v_edition := private.lock_stage('categories');
  if not exists (select 1 from public.categories where id = p_category and edition_id = v_edition.id) then
    raise exception 'category_not_found';
  end if;

  if not p_approve then
    update public.categories set status = 'rejected' where id = p_category;
    return;
  end if;

  if exists (select 1 from public.categories where id = p_category and origin = 'required') then
    perform private.assert_required_fits(v_edition.id, p_category);
  end if;
  perform private.check_category_text(v_title, null);
  if p_kind is null then
    raise exception 'kind_required';
  end if;
  perform private.assert_title_free(v_edition.id, v_title, p_category);
  update public.categories
     set status = 'approved', kind = p_kind, title = v_title, title_key = private.title_key(v_title)
   where id = p_category;
exception
  when unique_violation then
    raise exception 'duplicate_title';
end $$;

create function public.admin_delete_category(p_category uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
begin
  perform private.require_admin();
  v_edition := private.require_stage('categories');
  delete from public.categories where id = p_category and edition_id = v_edition.id;
  if not found then
    raise exception 'category_not_found';
  end if;
end $$;

grant execute on function
  public.category_rules(),
  public.list_categories(),
  public.suggest_category(text, text),
  public.set_category_support(uuid, boolean),
  public.admin_create_required(text, text, public.category_kind),
  public.admin_review_category(uuid, boolean, text, public.category_kind),
  public.admin_delete_category(uuid)
to authenticated;
