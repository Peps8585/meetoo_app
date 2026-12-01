-- Le specialita' dei contenuti, con la loro immagine (Mattia 01/12/2026): la pagina d'ingresso
-- dei Contenuti mostra una carta per ognuna; toccandola si aprono i suoi corsi.
-- Una specialita' senza corsi pubblicati compare come «In arrivo».
begin;

create table if not exists public.contenuti_sezioni (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id),
  nome text not null,                    -- uguale a contenuti_corsi.sezione
  slug text not null,
  immagine text,
  ordine int not null default 0,
  pubblicata boolean not null default false,
  unique (studio_id, slug)
);

alter table public.contenuti_sezioni enable row level security;

drop policy if exists contenuti_sezioni_lettura on public.contenuti_sezioni;
create policy contenuti_sezioni_lettura on public.contenuti_sezioni for select to authenticated
  using (studio_id = public.get_user_studio_id() and (pubblicata or public.get_user_role() = 'admin'));
drop policy if exists contenuti_sezioni_studio on public.contenuti_sezioni;
create policy contenuti_sezioni_studio on public.contenuti_sezioni for all to authenticated
  using (public.get_user_role() = 'admin' and studio_id = public.get_user_studio_id())
  with check (public.get_user_role() = 'admin' and studio_id = public.get_user_studio_id());

commit;
