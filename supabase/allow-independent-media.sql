-- Permite guardar fotografias no Arquivo Vivo sem criar uma lembrança textual.
-- Os registros antigos continuam vinculados normalmente; somente novos itens podem
-- usar entry_id = NULL. A foto continua privada no bucket archive-media.
begin;
alter table public.archive_media alter column entry_id drop not null;
commit;
select column_name, is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'archive_media' and column_name = 'entry_id';
