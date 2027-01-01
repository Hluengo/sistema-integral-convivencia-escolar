-- The authenticated database identity, not client-supplied form data, is the
-- authoritative actor for a newly recorded expediente event.
create or replace function public.enforce_expediente_event_actor()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
begin
  if actor_id is null then
    raise exception 'authenticated actor is required for expediente event';
  end if;
  new.recorded_by := actor_id;
  return new;
end;
$$;

drop trigger if exists expediente_events_set_actor on public.expediente_events;
create trigger expediente_events_set_actor
  before insert on public.expediente_events
  for each row execute function public.enforce_expediente_event_actor();

revoke execute on function public.enforce_expediente_event_actor() from public;
