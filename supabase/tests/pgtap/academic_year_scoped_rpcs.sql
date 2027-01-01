-- Verifica el contrato público, grants y validación de las RPC del selector.
-- No crea ni modifica datos institucionales.
begin;
create extension if not exists pgtap;
select plan(24);

select ok(
  to_regprocedure('public.get_student_annotation_summary_for_year(integer)') is not null,
  'existe el resumen anual de estudiantes'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.get_student_annotation_summary_for_year(integer)',
    'EXECUTE'
  ),
  'authenticated puede ejecutar el resumen anual de estudiantes'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.get_student_annotation_summary_for_year(integer)',
    'EXECUTE'
  ),
  'anon no puede ejecutar el resumen anual de estudiantes'
);

select ok(
  to_regprocedure(
    'public.get_student_annotation_summary_page_for_year(integer,integer,integer)'
  ) is not null,
  'existe el resumen anual paginado'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.get_student_annotation_summary_page_for_year(integer,integer,integer)',
    'EXECUTE'
  ),
  'authenticated puede ejecutar el resumen anual paginado'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.get_student_annotation_summary_page_for_year(integer,integer,integer)',
    'EXECUTE'
  ),
  'anon no puede ejecutar el resumen anual paginado'
);

select ok(
  to_regprocedure('public.get_annotation_stage_counts_for_year(integer)') is not null,
  'existe el conteo anual por etapa'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.get_annotation_stage_counts_for_year(integer)',
    'EXECUTE'
  ),
  'authenticated puede ejecutar el conteo anual por etapa'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.get_annotation_stage_counts_for_year(integer)',
    'EXECUTE'
  ),
  'anon no puede ejecutar el conteo anual por etapa'
);

select ok(
  to_regprocedure('public.get_teacher_annotation_ranking_for_year(integer)') is not null,
  'existe el ranking anual de docentes'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.get_teacher_annotation_ranking_for_year(integer)',
    'EXECUTE'
  ),
  'authenticated puede ejecutar el ranking anual de docentes'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.get_teacher_annotation_ranking_for_year(integer)',
    'EXECUTE'
  ),
  'anon no puede ejecutar el ranking anual de docentes'
);

select ok(
  to_regprocedure('public.get_student_annotation_ranking_for_year(integer)') is not null,
  'existe el ranking anual de estudiantes'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.get_student_annotation_ranking_for_year(integer)',
    'EXECUTE'
  ),
  'authenticated puede ejecutar el ranking anual de estudiantes'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.get_student_annotation_ranking_for_year(integer)',
    'EXECUTE'
  ),
  'anon no puede ejecutar el ranking anual de estudiantes'
);

select ok(
  to_regprocedure('public.get_course_carta_ranking_for_year(integer)') is not null,
  'existe el ranking anual de cartas por curso'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.get_course_carta_ranking_for_year(integer)',
    'EXECUTE'
  ),
  'authenticated puede ejecutar el ranking anual de cartas por curso'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.get_course_carta_ranking_for_year(integer)',
    'EXECUTE'
  ),
  'anon no puede ejecutar el ranking anual de cartas por curso'
);

select throws_ok(
  $$select count(*) from public.get_student_annotation_summary_for_year(1999)$$,
  'P0001',
  'El año académico solicitado no es válido.',
  'rechaza un año no admitido en el resumen'
);
select throws_ok(
  $$select count(*) from public.get_student_annotation_summary_page_for_year(100, 0, 1999)$$,
  'P0001',
  'El año académico solicitado no es válido.',
  'rechaza un año no admitido en el resumen paginado'
);
select throws_ok(
  $$select count(*) from public.get_annotation_stage_counts_for_year(1999)$$,
  'P0001',
  'El año académico solicitado no es válido.',
  'rechaza un año no admitido en etapas'
);
select throws_ok(
  $$select count(*) from public.get_teacher_annotation_ranking_for_year(1999)$$,
  'P0001',
  'El año académico solicitado no es válido.',
  'rechaza un año no admitido en el ranking docente'
);
select throws_ok(
  $$select count(*) from public.get_student_annotation_ranking_for_year(1999)$$,
  'P0001',
  'El año académico solicitado no es válido.',
  'rechaza un año no admitido en el ranking de estudiantes'
);
select throws_ok(
  $$select count(*) from public.get_course_carta_ranking_for_year(1999)$$,
  'P0001',
  'El año académico solicitado no es válido.',
  'rechaza un año no admitido en el ranking de cartas'
);

select * from finish();
rollback;
