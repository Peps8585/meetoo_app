-- Contenuti online dello studio (Mattia 01/12/2026): corsi con lezioni video, alcuni gratuiti
-- e altri a pagamento, sul modello del player LUMA ma dentro l'app.
--
-- Cosa vede chi: le clienti dello studio leggono corsi e lezioni pubblicati (titoli, durate,
-- copertine) anche quando sono a pagamento, cosi' sanno cosa c'e' dentro. Il codice del video
-- invece sta in una tabella a parte che il browser non legge mai: lo consegna il server solo
-- se il corso e' gratuito o se la cliente l'ha sbloccato.

begin;

create table if not exists public.contenuti_corsi (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id),
  sezione text not null,                 -- es. Pilates Mat, Meditazione, Respiro
  titolo text not null,
  descrizione text,
  copertina text,                        -- indirizzo dell'immagine
  gratuito boolean not null default false,
  prezzo numeric(10,2),                  -- solo se non gratuito
  ordine int not null default 0,
  pubblicato boolean not null default false,
  created_at timestamptz not null default now(),
  check (gratuito or prezzo is not null)
);

create table if not exists public.contenuti_lezioni (
  id uuid primary key default gen_random_uuid(),
  corso_id uuid not null references public.contenuti_corsi(id) on delete cascade,
  titolo text not null,
  descrizione text,
  durata_min int,
  ordine int not null default 0,
  created_at timestamptz not null default now()
);

-- il video vero (Bunny): mai letto dal browser
create table if not exists public.contenuti_video (
  lezione_id uuid primary key references public.contenuti_lezioni(id) on delete cascade,
  bunny_libreria text not null,
  bunny_video text not null
);

-- chi ha sbloccato quale corso (acquisto o regalo dello studio)
create table if not exists public.contenuti_accessi (
  client_id uuid not null references public.profiles(id),
  corso_id uuid not null references public.contenuti_corsi(id) on delete cascade,
  origine text not null default 'acquisto' check (origine in ('acquisto', 'studio')),
  created_at timestamptz not null default now(),
  primary key (client_id, corso_id)
);

create index if not exists contenuti_lezioni_corso_idx on public.contenuti_lezioni (corso_id, ordine);

alter table public.contenuti_corsi enable row level security;
alter table public.contenuti_lezioni enable row level security;
alter table public.contenuti_video enable row level security;
alter table public.contenuti_accessi enable row level security;

drop policy if exists contenuti_corsi_lettura on public.contenuti_corsi;
create policy contenuti_corsi_lettura on public.contenuti_corsi for select to authenticated
  using (studio_id = public.get_user_studio_id() and (pubblicato or public.get_user_role() = 'admin'));
drop policy if exists contenuti_corsi_studio on public.contenuti_corsi;
create policy contenuti_corsi_studio on public.contenuti_corsi for all to authenticated
  using (public.get_user_role() = 'admin' and studio_id = public.get_user_studio_id())
  with check (public.get_user_role() = 'admin' and studio_id = public.get_user_studio_id());

drop policy if exists contenuti_lezioni_lettura on public.contenuti_lezioni;
create policy contenuti_lezioni_lettura on public.contenuti_lezioni for select to authenticated
  using (exists (select 1 from public.contenuti_corsi c where c.id = corso_id
                 and c.studio_id = public.get_user_studio_id()
                 and (c.pubblicato or public.get_user_role() = 'admin')));
drop policy if exists contenuti_lezioni_studio on public.contenuti_lezioni;
create policy contenuti_lezioni_studio on public.contenuti_lezioni for all to authenticated
  using (public.get_user_role() = 'admin' and exists (select 1 from public.contenuti_corsi c where c.id = corso_id and c.studio_id = public.get_user_studio_id()))
  with check (public.get_user_role() = 'admin' and exists (select 1 from public.contenuti_corsi c where c.id = corso_id and c.studio_id = public.get_user_studio_id()));

-- contenuti_video: nessuna policy, quindi dal browser non si legge ne' si scrive (solo il server)
revoke all on public.contenuti_video from anon, authenticated;

drop policy if exists contenuti_accessi_lettura on public.contenuti_accessi;
create policy contenuti_accessi_lettura on public.contenuti_accessi for select to authenticated
  using (client_id = auth.uid() or (public.get_user_role() = 'admin' and exists (
    select 1 from public.contenuti_corsi c where c.id = corso_id and c.studio_id = public.get_user_studio_id())));
revoke insert, update, delete on public.contenuti_accessi from anon, authenticated;

commit;
