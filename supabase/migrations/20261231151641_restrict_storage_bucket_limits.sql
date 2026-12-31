-- Restringe tamaño y tipos MIME de los buckets Storage heredados.
-- `documents` es compartido con Inasistencias: 5 MB, PDF, Word e imágenes.
-- `anotaciones` es legacy de convivencia: 10 MB, PDF, Markdown y texto plano.
-- Se usa upsert para que el estado sea reproducible en bases locales nuevas.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'anotaciones',
  'anotaciones',
  false,
  10485760,
  ARRAY['application/pdf', 'text/markdown', 'text/plain']::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'documents',
  'documents',
  false,
  5242880,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png'
  ]::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
