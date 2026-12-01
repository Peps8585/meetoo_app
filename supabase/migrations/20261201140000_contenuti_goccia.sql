-- Lezioni a goccia (Mattia 01/12/2026): in un corso «a goccia» la lezione dopo si apre solo
-- quando la cliente ha segnato come finita quella prima. Le lezioni finite le segna lei.
begin;

alter table public.contenuti_corsi add column if not exists a_goccia boolean not null default false;

create table if not exists public.contenuti_progressi (
  client_id uuid not null references public.profiles(id) on delete cascade,
  lezione_id uuid not null references public.contenuti_lezioni(id) on delete cascade,
  finita_at timestamptz not null default now(),
  primary key (client_id, lezione_id)
);
alter table public.contenuti_progressi enable row level security;

-- ognuna legge e segna solo le sue; lo studio le legge tutte (per sapere chi e' arrivata dove)
drop policy if exists contenuti_progressi_lettura on public.contenuti_progressi;
create policy contenuti_progressi_lettura on public.contenuti_progressi for select to authenticated
  using (client_id = auth.uid() or public.get_user_role() = 'admin');
drop policy if exists contenuti_progressi_segna on public.contenuti_progressi;
create policy contenuti_progressi_segna on public.contenuti_progressi for insert to authenticated
  with check (client_id = auth.uid());
drop policy if exists contenuti_progressi_togli on public.contenuti_progressi;
create policy contenuti_progressi_togli on public.contenuti_progressi for delete to authenticated
  using (client_id = auth.uid());

commit;
