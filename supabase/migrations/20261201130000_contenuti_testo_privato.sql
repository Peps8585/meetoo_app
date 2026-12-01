-- Il testo delle lezioni scritte sta con i file, nella tabella che il browser non legge:
-- in contenuti_lezioni lo vedrebbero anche le clienti che non hanno sbloccato il corso.
begin;
alter table public.contenuti_media add column if not exists testo text;
alter table public.contenuti_media drop constraint if exists contenuti_media_check;
alter table public.contenuti_media add constraint contenuti_media_check
  check (bunny_video is not null or audio_path is not null or testo is not null);
alter table public.contenuti_lezioni drop column if exists testo;
commit;
