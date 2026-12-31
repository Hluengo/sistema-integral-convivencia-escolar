-- Prueba de catálogo: límites y MIME de los buckets Storage heredados.
-- Solo lectura; ejecutar después de aplicar todas las migraciones.
do $$
declare
  bucket record;
begin
  if current_database() not like 'runbook_audit_%' then
    raise exception 'Prueba restringida a una base aislada del runbook';
  end if;

  select id, public, file_size_limit, allowed_mime_types
    into bucket
  from storage.buckets
  where id = 'anotaciones';
  assert bucket is not null, 'Falta el bucket anotaciones';
  assert bucket.public = false, 'El bucket anotaciones debe ser privado';
  assert bucket.file_size_limit = 10485760,
    format('Límite de anotaciones inesperado: %s', bucket.file_size_limit);
  assert bucket.allowed_mime_types @> ARRAY['application/pdf', 'text/markdown', 'text/plain']::text[]
     and bucket.allowed_mime_types <@ ARRAY['application/pdf', 'text/markdown', 'text/plain']::text[],
    format('MIME de anotaciones inesperados: %s', bucket.allowed_mime_types);

  select id, public, file_size_limit, allowed_mime_types
    into bucket
  from storage.buckets
  where id = 'documents';
  assert bucket is not null, 'Falta el bucket documents';
  assert bucket.public = false, 'El bucket documents debe ser privado';
  assert bucket.file_size_limit = 5242880,
    format('Límite de documents inesperado: %s', bucket.file_size_limit);
  assert bucket.allowed_mime_types @> ARRAY[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/png'
    ]::text[]
     and bucket.allowed_mime_types <@ ARRAY[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/png'
    ]::text[],
    format('MIME de documents inesperados: %s', bucket.allowed_mime_types);
end $$;

select 'storage bucket limits: anotaciones 10 MB (PDF/MD/TXT) y documents 5 MB (PDF/Word/imágenes)' as resultado;
