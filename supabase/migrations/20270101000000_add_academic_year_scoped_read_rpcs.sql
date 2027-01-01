-- Academic-period variants keep the existing tenant-scoped RPCs intact while
-- making the selected March–December school year explicit at the call site.

create or replace function public.get_student_annotation_summary_for_year(
  p_school_year integer
)
returns table(
  id uuid,
  full_name text,
  course_id uuid,
  teacher_id uuid,
  status text,
  annotations_count bigint,
  positive_annotations_count bigint,
  informative_annotations_count bigint,
  last_annotation_date timestamptz,
  disciplinary_status text,
  rut text,
  apoderado_nombre text,
  course_name text,
  ai_analysis jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_tenant_id uuid := public.current_tenant_id();
  v_start timestamptz := make_timestamptz(p_school_year, 3, 1, 0, 0, 0, 'America/Santiago');
  v_end timestamptz := make_timestamptz(p_school_year + 1, 1, 1, 0, 0, 0, 'America/Santiago');
begin
  if p_school_year is null or p_school_year < 2000 or p_school_year > 2199 then
    raise exception 'El año académico solicitado no es válido.';
  end if;

  return query
  select
    s.id,
    s.full_name,
    s.course_id,
    null::uuid,
    'Activo'::text,
    coalesce(annotation_totals.negativas, 0)::bigint,
    coalesce(annotation_totals.positivas, 0)::bigint,
    coalesce(annotation_totals.informativas, 0)::bigint,
    annotation_totals.last_date,
    case
      when coalesce(annotation_totals.negativas, 0) >= 15 then 'Rojo'
      when coalesce(annotation_totals.negativas, 0) >= 10 then 'Naranja'
      when coalesce(annotation_totals.negativas, 0) >= 5 then 'Amarillo'
      else 'Verde'
    end::text,
    s.rut,
    s.apoderado_nombre,
    c.name,
    latest.analysis_json
  from public.students s
  left join public.courses c
    on c.id = s.course_id
   and c.tenant_id = v_tenant_id
  left join lateral (
    select
      count(*) filter (where ir.type = 'Negativa')::bigint as negativas,
      count(*) filter (where ir.type = 'Positiva')::bigint as positivas,
      count(*) filter (where ir.type = 'Información')::bigint as informativas,
      max(ir.date_time) as last_date
    from public.inspectorate_records ir
    where ir.student_id = s.id
      and ir.tenant_id = v_tenant_id
      and ir.date_time >= v_start
      and ir.date_time < v_end
  ) annotation_totals on true
  left join lateral (
    select jsonb_build_object(
      'negativas', da.negativas,
      'positivas', da.positivas,
      'informativas', da.informativas,
      'analyzed_at', da.analyzed_at
    ) as analysis_json
    from public.document_analyses da
    where da.student_id = s.id
      and da.tenant_id = v_tenant_id
    order by da.analyzed_at desc
    limit 1
  ) latest on true
  where s.tenant_id = v_tenant_id
  order by s.full_name;
end;
$$;

create or replace function public.get_student_annotation_summary_page_for_year(
  p_limit integer default 100,
  p_offset integer default 0,
  p_school_year integer default null
)
returns table(
  id uuid,
  full_name text,
  course_id uuid,
  teacher_id uuid,
  status text,
  annotations_count bigint,
  positive_annotations_count bigint,
  informative_annotations_count bigint,
  last_annotation_date timestamptz,
  disciplinary_status text,
  rut text,
  course_name text,
  ai_analysis jsonb,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_tenant_id uuid := public.current_tenant_id();
  v_start timestamptz;
  v_end timestamptz;
begin
  if p_school_year is null or p_school_year < 2000 or p_school_year > 2199 then
    raise exception 'El año académico solicitado no es válido.';
  end if;
  v_start := make_timestamptz(p_school_year, 3, 1, 0, 0, 0, 'America/Santiago');
  v_end := make_timestamptz(p_school_year + 1, 1, 1, 0, 0, 0, 'America/Santiago');

  return query
  with summary as (
    select
      s.id,
      s.full_name,
      s.course_id,
      null::uuid as teacher_id,
      'Activo'::text as status,
      coalesce(annotation_totals.negativas, 0)::bigint as annotations_count,
      coalesce(annotation_totals.positivas, 0)::bigint as positive_annotations_count,
      coalesce(annotation_totals.informativas, 0)::bigint as informative_annotations_count,
      annotation_totals.last_date as last_annotation_date,
      case
        when coalesce(annotation_totals.negativas, 0) >= 15 then 'Rojo'
        when coalesce(annotation_totals.negativas, 0) >= 10 then 'Naranja'
        when coalesce(annotation_totals.negativas, 0) >= 5 then 'Amarillo'
        else 'Verde'
      end::text as disciplinary_status,
      s.rut,
      c.name as course_name,
      latest.analysis_json as ai_analysis
    from public.students s
    left join public.courses c
      on c.id = s.course_id
     and c.tenant_id = v_tenant_id
    left join lateral (
      select
        count(*) filter (where ir.type = 'Negativa')::bigint as negativas,
        count(*) filter (where ir.type = 'Positiva')::bigint as positivas,
        count(*) filter (where ir.type = 'Información')::bigint as informativas,
        max(ir.date_time) as last_date
      from public.inspectorate_records ir
      where ir.student_id = s.id
        and ir.tenant_id = v_tenant_id
        and ir.date_time >= v_start
        and ir.date_time < v_end
    ) annotation_totals on true
    left join lateral (
      select jsonb_build_object(
        'negativas', da.negativas,
        'positivas', da.positivas,
        'informativas', da.informativas,
        'analyzed_at', da.analyzed_at
      ) as analysis_json
      from public.document_analyses da
      where da.student_id = s.id
        and da.tenant_id = v_tenant_id
      order by da.analyzed_at desc
      limit 1
    ) latest on true
    where s.tenant_id = v_tenant_id
    order by s.full_name
  )
  select summary.*, count(*) over()::bigint
  from summary
  order by summary.full_name
  limit greatest(1, least(coalesce(p_limit, 100), 200))
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create or replace function public.get_annotation_stage_counts_for_year(
  p_school_year integer
)
returns table(
  stage text,
  total_count bigint,
  pending_count bigint,
  processed_count bigint,
  archived_count bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_tenant_id uuid := public.current_tenant_id();
  v_start timestamptz;
  v_end timestamptz;
begin
  if p_school_year is null or p_school_year < 2000 or p_school_year > 2199 then
    raise exception 'El año académico solicitado no es válido.';
  end if;
  v_start := make_timestamptz(p_school_year, 3, 1, 0, 0, 0, 'America/Santiago');
  v_end := make_timestamptz(p_school_year + 1, 1, 1, 0, 0, 0, 'America/Santiago');

  return query
  with negative_counts as (
    select
      s.id as student_id,
      count(ir.id) filter (where ir.type = 'Negativa')::integer as negatives
    from public.students s
    left join public.inspectorate_records ir
      on ir.student_id = s.id
     and ir.tenant_id = v_tenant_id
     and ir.date_time >= v_start
     and ir.date_time < v_end
    where s.tenant_id = v_tenant_id
    group by s.id
  ),
  carta_events_by_student as (
    select
      c.student_id,
      max(case
        when ce.event_type in ('registered', 'printed', 'processed_manually') then
          case
            when c.letter_type in ('Ficha de Derivación', 'Derivación a Convivencia Escolar') then 3
            when c.letter_type = 'Carta de Compromiso Conductual' then 2
            when c.letter_type = 'Amonestación Escrita' then 1
            else 0
          end
        else 0
      end)::integer as processed_rank,
      max(case
        when ce.event_type = 'archived' then
          case
            when c.letter_type in ('Ficha de Derivación', 'Derivación a Convivencia Escolar') then 3
            when c.letter_type = 'Carta de Compromiso Conductual' then 2
            when c.letter_type = 'Amonestación Escrita' then 1
            else 0
          end
        else 0
      end)::integer as archived_rank
    from public.cartas_disciplinarias c
    join public.carta_events ce
      on ce.carta_id = c.id
     and ce.student_id = c.student_id
     and ce.tenant_id = c.tenant_id
     and ce.created_at < v_end
    where c.tenant_id = v_tenant_id
      and coalesce(c.school_year, extract(year from c.emission_date)::integer) = p_school_year
      and not exists (
        select 1
        from public.carta_events annulled
        where annulled.carta_id = c.id
          and annulled.student_id = c.student_id
          and annulled.tenant_id = c.tenant_id
          and annulled.event_type = 'annulled'
          and annulled.created_at < v_end
      )
      and (
        c.status <> 'Anulada'
        or exists (
          select 1
          from public.carta_events annulled_later
          where annulled_later.carta_id = c.id
            and annulled_later.student_id = c.student_id
            and annulled_later.tenant_id = c.tenant_id
            and annulled_later.event_type = 'annulled'
            and annulled_later.created_at >= v_end
        )
      )
    group by c.student_id
  ),
  classified as (
    select
      greatest(
        case
          when nc.negatives >= 15 then 3
          when nc.negatives >= 10 then 2
          when nc.negatives >= 5 then 1
          else 0
        end,
        coalesce(events.processed_rank, 0),
        coalesce(events.archived_rank, 0)
      ) as effective_rank,
      coalesce(events.processed_rank, 0) as processed_rank,
      coalesce(events.archived_rank, 0) as archived_rank
    from negative_counts nc
    left join carta_events_by_student events on events.student_id = nc.student_id
    where nc.negatives > 0
      or coalesce(events.processed_rank, 0) > 0
      or coalesce(events.archived_rank, 0) > 0
  ),
  aggregated as (
    select
      effective_rank,
      count(*)::bigint as total_count,
      count(*) filter (
        where archived_rank = effective_rank and archived_rank > 0
      )::bigint as archived_count,
      count(*) filter (
        where archived_rank <> effective_rank
          and processed_rank = effective_rank
          and processed_rank > 0
      )::bigint as processed_count,
      count(*) filter (
        where archived_rank <> effective_rank
          and processed_rank <> effective_rank
      )::bigint as pending_count
    from classified
    group by effective_rank
  ),
  stage_catalog(stage, stage_rank) as (
    values
      ('sin_carta'::text, 0),
      ('amonestacion'::text, 1),
      ('compromiso'::text, 2),
      ('derivacion'::text, 3)
  )
  select
    catalog.stage,
    coalesce(aggregated.total_count, 0)::bigint,
    coalesce(aggregated.pending_count, 0)::bigint,
    coalesce(aggregated.processed_count, 0)::bigint,
    coalesce(aggregated.archived_count, 0)::bigint
  from stage_catalog catalog
  left join aggregated on aggregated.effective_rank = catalog.stage_rank
  order by catalog.stage_rank;
end;
$$;

create or replace function public.get_teacher_annotation_ranking_for_year(
  p_school_year integer
)
returns table(
  teacher_name text,
  negative_count bigint,
  positive_count bigint,
  informative_count bigint,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_tenant_id uuid := public.current_tenant_id();
  v_start date;
  v_end date;
begin
  if p_school_year is null or p_school_year < 2000 or p_school_year > 2199 then
    raise exception 'El año académico solicitado no es válido.';
  end if;
  v_start := make_date(p_school_year, 3, 1);
  v_end := make_date(p_school_year + 1, 1, 1);

  return query
  select
    min(d.teacher_name)::text,
    count(*) filter (where d.annotation_type = 'Negativa')::bigint,
    count(*) filter (where d.annotation_type = 'Positiva')::bigint,
    count(*) filter (where d.annotation_type = 'Información')::bigint,
    count(*)::bigint
  from public.disciplinary_annotations_detected d
  where d.tenant_id = v_tenant_id
    and d.teacher_name is not null
    and d.teacher_name <> ''
    and coalesce(d.annotation_date, (d.detected_at at time zone 'America/Santiago')::date) >= v_start
    and coalesce(d.annotation_date, (d.detected_at at time zone 'America/Santiago')::date) < v_end
  group by lower(btrim(d.teacher_name))
  having count(*) filter (where d.annotation_type = 'Negativa') > 0
  order by count(*) filter (where d.annotation_type = 'Negativa') desc, min(d.teacher_name) asc
  limit 5;
end;
$$;

create or replace function public.get_student_annotation_ranking_for_year(
  p_school_year integer
)
returns table(
  student_id uuid,
  student_name text,
  course_name text,
  negative_count bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_tenant_id uuid := public.current_tenant_id();
  v_start timestamptz;
  v_end timestamptz;
begin
  if p_school_year is null or p_school_year < 2000 or p_school_year > 2199 then
    raise exception 'El año académico solicitado no es válido.';
  end if;
  v_start := make_timestamptz(p_school_year, 3, 1, 0, 0, 0, 'America/Santiago');
  v_end := make_timestamptz(p_school_year + 1, 1, 1, 0, 0, 0, 'America/Santiago');

  return query
  select
    s.id,
    s.full_name::text,
    coalesce(c.name, 'Sin curso')::text,
    count(*)::bigint
  from public.students s
  join public.inspectorate_records ir
    on ir.student_id = s.id
   and ir.tenant_id = v_tenant_id
   and ir.date_time >= v_start
   and ir.date_time < v_end
   and ir.type = 'Negativa'
  left join public.courses c
    on c.id = s.course_id
   and c.tenant_id = v_tenant_id
  where s.tenant_id = v_tenant_id
  group by s.id, s.full_name, c.name
  order by count(*) desc, s.full_name asc
  limit 12;
end;
$$;

create or replace function public.get_course_carta_ranking_for_year(
  p_school_year integer
)
returns table(
  course_name text,
  amonestacion_count bigint,
  compromiso_count bigint,
  derivacion_count bigint,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_tenant_id uuid := public.current_tenant_id();
begin
  if p_school_year is null or p_school_year < 2000 or p_school_year > 2199 then
    raise exception 'El año académico solicitado no es válido.';
  end if;

  return query
  select
    min(c.course)::text,
    count(*) filter (where c.letter_type = 'Amonestación Escrita')::bigint,
    count(*) filter (where c.letter_type = 'Carta de Compromiso Conductual')::bigint,
    count(*) filter (where c.letter_type = 'Ficha de Derivación')::bigint,
    count(*)::bigint
  from public.cartas_disciplinarias c
  where c.tenant_id = v_tenant_id
    and c.status <> 'Anulada'
    and coalesce(c.school_year, extract(year from c.emission_date)::integer) = p_school_year
  group by lower(btrim(c.course))
  having count(*) > 0
  order by count(*) desc, min(c.course) asc
  limit 12;
end;
$$;

revoke all on function public.get_student_annotation_summary_for_year(integer) from public, anon;
revoke all on function public.get_student_annotation_summary_page_for_year(integer, integer, integer) from public, anon;
revoke all on function public.get_annotation_stage_counts_for_year(integer) from public, anon;
revoke all on function public.get_teacher_annotation_ranking_for_year(integer) from public, anon;
revoke all on function public.get_student_annotation_ranking_for_year(integer) from public, anon;
revoke all on function public.get_course_carta_ranking_for_year(integer) from public, anon;

grant execute on function public.get_student_annotation_summary_for_year(integer) to authenticated, service_role;
grant execute on function public.get_student_annotation_summary_page_for_year(integer, integer, integer) to authenticated, service_role;
grant execute on function public.get_annotation_stage_counts_for_year(integer) to authenticated, service_role;
grant execute on function public.get_teacher_annotation_ranking_for_year(integer) to authenticated, service_role;
grant execute on function public.get_student_annotation_ranking_for_year(integer) to authenticated, service_role;
grant execute on function public.get_course_carta_ranking_for_year(integer) to authenticated, service_role;

comment on function public.get_student_annotation_summary_for_year(integer)
  is 'Tenant-scoped annotation summary for the selected March–December year; student and course fields represent the current roster.';
comment on function public.get_student_annotation_summary_page_for_year(integer, integer, integer)
  is 'Tenant-scoped paginated annotation summary for the selected March–December year; student and course fields represent the current roster.';
comment on function public.get_annotation_stage_counts_for_year(integer)
  is 'Tenant-scoped disciplinary stage counts for the selected March–December year.';
comment on function public.get_teacher_annotation_ranking_for_year(integer)
  is 'Tenant-scoped teacher annotation ranking by annotation date in the selected March–December year.';
comment on function public.get_student_annotation_ranking_for_year(integer)
  is 'Tenant-scoped student ranking by annotation date in the selected March–December year; course is the current course.';
comment on function public.get_course_carta_ranking_for_year(integer)
  is 'Tenant-scoped course ranking from letter course snapshots and school_year in the selected year.';
