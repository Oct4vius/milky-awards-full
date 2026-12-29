-- End of stage 1: decide which categories make it, and open nominations.

-- The cut. Preview and closing both read it, so what an admin sees is what happens.
--   in: has a place. out: does not. tied: more categories with the same supports than places left.
create function private.category_cut(p_edition_id uuid) returns table (
  category_id uuid, title text, origin public.category_origin, supports integer,
  created_at timestamptz, outcome text, open_places integer
)
language sql stable security definer set search_path = '' as $$
  with approved as (
    select c.id, c.title, c.origin, c.created_at,
           (select count(*)::integer from public.category_supports s where s.category_id = c.id) as supports
      from public.categories c
     where c.edition_id = p_edition_id and c.status = 'approved'
  ),
  places as (
    select greatest(private.category_target() - count(*), 0) as total from approved where origin = 'required'
  ),
  ranked as (
    select a.*,
           rank() over (order by a.supports desc) as best,
           count(*) over (partition by a.supports) as same
      from approved a where a.origin = 'optional'
  ),
  judged as (
    select id, title, origin, supports, created_at, 'in' as outcome from approved where origin = 'required'
    union all
    select r.id, r.title, r.origin, r.supports, r.created_at,
           case when r.best > p.total then 'out' when r.best + r.same - 1 <= p.total then 'in' else 'tied' end
      from ranked r, places p
  )
  select j.id, j.title, j.origin, j.supports, j.created_at, j.outcome,
         case when bool_or(j.outcome = 'tied') over ()
              then ((select total from places) - count(*) filter (where j.origin = 'optional' and j.outcome = 'in') over ())::integer
              else 0 end
    from judged j
$$;

create function public.admin_preview_cut() returns table (
  category_id uuid, title text, origin public.category_origin, supports integer, outcome text, open_places integer
)
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
begin
  perform private.require_admin();
  v_edition := private.require_stage('categories');
  return query
    select c.category_id, c.title, c.origin, c.supports, c.outcome, c.open_places
      from private.category_cut(v_edition.id) c
     order by c.origin, c.supports desc, c.created_at, c.category_id;
end $$;

create function public.admin_close_categories(p_tiebreak uuid[], p_nominations_close_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
  v_chosen uuid[];
  v_open_places integer;
begin
  perform private.require_admin();
  -- Wait for changes being saved, then keep everyone else out.
  perform 1 from public.editions where stage <> 'finished' for update;
  v_edition := private.require_stage('categories');

  if coalesce(private.stage_deadline(v_edition) > now(), false) then
    raise exception 'stage_still_open';
  end if;
  if exists (select 1 from public.categories where edition_id = v_edition.id and status = 'suggested') then
    raise exception 'pending_suggestions';
  end if;
  perform private.require_future(p_nominations_close_at);

  select max(open_places) into v_open_places from private.category_cut(v_edition.id);
  if v_open_places is null then
    raise exception 'no_categories';
  end if;

  select coalesce(array_agg(distinct id), '{}') into v_chosen from unnest(p_tiebreak) id;
  if exists (
    select 1 from unnest(v_chosen) id
     where id not in (select category_id from private.category_cut(v_edition.id) where outcome = 'tied')
  ) or cardinality(v_chosen) > v_open_places then
    raise exception 'invalid_tiebreak';
  end if;
  if cardinality(v_chosen) < v_open_places then
    raise exception 'tiebreak_required';
  end if;

  with selected as (
    select category_id, row_number() over (order by origin, supports desc, created_at, category_id) as place
      from private.category_cut(v_edition.id)
     where outcome = 'in' or category_id = any (v_chosen)
  )
  update public.categories c
     set status = case when s.place is null then 'discarded' else 'selected' end::public.category_status,
         position = s.place
    from public.categories source
    left join selected s on s.category_id = source.id
   where c.id = source.id and c.edition_id = v_edition.id and c.status = 'approved';

  update public.editions
     set stage = 'nominations', nominations_close_at = p_nominations_close_at
   where id = v_edition.id;
end $$;

grant execute on function
  public.admin_preview_cut(),
  public.admin_close_categories(uuid[], timestamptz)
to authenticated;
