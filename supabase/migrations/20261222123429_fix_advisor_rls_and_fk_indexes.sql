-- Correcciones seguras de hallazgos de Supabase Performance Advisors
-- (2026-12-22): índices de soporte para 28 FKs, initplan en las políticas de
-- incidente_creation_requests y separación de la política ALL de teachers para
-- eliminar políticas permisivas duplicadas en SELECT.
--
-- No cambia reglas de acceso: mantiene tenant, rol y actor originales.
-- La prueba de catálogo está en supabase/tests/advisory_rls_performance.sql.

-- 1) Índices para FKs de public sin índice de soporte.
create index if not exists idx_bulk_pdf_import_claims_course_id
  on public.bulk_pdf_import_claims (course_id);
create index if not exists idx_causas_incidente_id
  on public.causas (incidente_id);
create index if not exists idx_checklist_progress_entries_incidente_id
  on public.checklist_progress_entries (incidente_id);
create index if not exists idx_expediente_documents_causa_id
  on public.expediente_documents (causa_id);
create index if not exists idx_expediente_documents_event_id
  on public.expediente_documents (event_id);
create index if not exists idx_expediente_documents_hecho_id
  on public.expediente_documents (hecho_id);
create index if not exists idx_expediente_documents_incidente_id
  on public.expediente_documents (incidente_id);
create index if not exists idx_expediente_documents_incorporated_by
  on public.expediente_documents (incorporated_by);
create index if not exists idx_expediente_documents_invalidated_by
  on public.expediente_documents (invalidated_by);
create index if not exists idx_expediente_events_causa_id
  on public.expediente_events (causa_id);
create index if not exists idx_expediente_events_hecho_id
  on public.expediente_events (hecho_id);
create index if not exists idx_expediente_events_incidente_id
  on public.expediente_events (incidente_id);
create index if not exists idx_expediente_events_previous_event_id
  on public.expediente_events (previous_event_id);
create index if not exists idx_expediente_events_recorded_by
  on public.expediente_events (recorded_by);
create index if not exists idx_gmail_imports_reviewed_by
  on public.gmail_imports (reviewed_by);
create index if not exists idx_hecho_evidencias_causa_id
  on public.hecho_evidencias (causa_id);
create index if not exists idx_hechos_causa_id
  on public.hechos (causa_id);
create index if not exists idx_hechos_incidente_id
  on public.hechos (incidente_id);
create index if not exists idx_incidentes_tenant_id
  on public.incidentes (tenant_id);
create index if not exists idx_makeup_exams_created_by
  on public.makeup_exams (created_by);
create index if not exists idx_makeup_exams_source_absence_id
  on public.makeup_exams (source_absence_id);
create index if not exists idx_makeup_exams_student_id
  on public.makeup_exams (student_id);
create index if not exists idx_makeup_exams_test_id
  on public.makeup_exams (test_id);
create index if not exists idx_makeup_exams_updated_by
  on public.makeup_exams (updated_by);
create index if not exists idx_reconsideraciones_causa_id
  on public.reconsideraciones (causa_id);
create index if not exists idx_reconsideraciones_incidente_id
  on public.reconsideraciones (incidente_id);
create index if not exists idx_seguimiento_planes_causa_id
  on public.seguimiento_planes (causa_id);
create index if not exists idx_seguimiento_planes_incidente_id
  on public.seguimiento_planes (incidente_id);

-- 2) auth_rls_initplan: envuelve auth.uid() en subconsulta para evaluarlo una
--    vez por consulta. Las condiciones de tenant, actor y rol no cambian.
drop policy if exists incidente_requests_select
  on public.incidente_creation_requests;
create policy incidente_requests_select
  on public.incidente_creation_requests
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and actor_user_id = (select auth.uid())
    and public.current_convivencia_role() is not null
  );

drop policy if exists incidente_requests_insert
  on public.incidente_creation_requests;
create policy incidente_requests_insert
  on public.incidente_creation_requests
  for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and actor_user_id = (select auth.uid())
    and public.current_convivencia_role() in (
      'superadmin',
      'admin',
      'direccion',
      'convivencia',
      'inspectoria',
      'inspector',
      'staff'
    )
  );

-- 3) Políticas permisivas duplicadas en teachers: teachers_write (ALL)
--    solapaba con teachers_select en SELECT. Se mantiene teachers_select y se
--    divide la escritura por comando con las mismas condiciones originales.
drop policy if exists teachers_write on public.teachers;
drop policy if exists teachers_insert on public.teachers;
drop policy if exists teachers_update on public.teachers;
drop policy if exists teachers_delete on public.teachers;

create policy teachers_insert on public.teachers
  for insert to authenticated
  with check (
    public.current_app_role() = 'superadmin'
    or (
      tenant_id = public.current_tenant_id()
      and public.current_app_role() in ('admin', 'direccion')
    )
  );

create policy teachers_update on public.teachers
  for update to authenticated
  using (
    public.current_app_role() = 'superadmin'
    or (
      tenant_id = public.current_tenant_id()
      and public.current_app_role() in ('admin', 'direccion')
    )
  )
  with check (
    public.current_app_role() = 'superadmin'
    or (
      tenant_id = public.current_tenant_id()
      and public.current_app_role() in ('admin', 'direccion')
    )
  );

create policy teachers_delete on public.teachers
  for delete to authenticated
  using (
    public.current_app_role() = 'superadmin'
    or (
      tenant_id = public.current_tenant_id()
      and public.current_app_role() in ('admin', 'direccion')
    )
  );
