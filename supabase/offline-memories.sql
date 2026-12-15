-- Base de dados para o Arquivo Vivo offline-first.
-- Permite lembranças sem texto e anexos de vários formatos.
begin;

alter table public.archive_entries alter column title drop not null;
alter table public.archive_entries alter column body_html drop not null;

alter table public.archive_media add column if not exists file_name text;
alter table public.archive_media add column if not exists mime_type text;
alter table public.archive_media add column if not exists file_size bigint;

do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.archive_media'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%media_type%'
  loop
    execute format('alter table public.archive_media drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.archive_media
  add constraint archive_media_type_check
  check (media_type in ('image','video','music','audio','document','file'));

update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array[
      'image/jpeg','image/png','image/webp','image/gif',
      'video/mp4','video/webm','video/quicktime',
      'audio/mpeg','audio/mp4','audio/wav','audio/ogg','audio/webm',
      'application/pdf','text/plain','text/markdown',
      'application/zip','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ]
where id = 'archive-media';

commit;

select column_name, is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'archive_entries'
  and column_name in ('entry_date','title','body_html')
order by column_name;
