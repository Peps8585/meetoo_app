-- Contenuti, seconda parte (Mattia 01/12/2026, «procedi»):
-- - ogni corso puo' avere una lezione introduttiva sempre libera, anche nei corsi a pagamento;
-- - una lezione e' un video (Bunny), un audio o un testo;
-- - a ogni corso si allegano schede, PDF e bonus;
-- - i corsi a pagamento si sbloccano con Stripe, come i pacchetti.
-- Video, audio e allegati non si leggono mai dal browser: il server li consegna con un
-- indirizzo a tempo solo a chi puo' vederli.

begin;

alter table public.contenuti_lezioni
  add column if not exists tipo text not null default 'video' check (tipo in ('video', 'audio', 'testo')),
  add column if not exists libera boolean not null default false,
  add column if not exists testo text;

-- il file di ogni lezione: video su Bunny oppure audio nello spazio «contenuti».
-- Sostituisce contenuti_video (mai usata: la sezione non e' ancora online).
create table if not exists public.contenuti_media (
  lezione_id uuid primary key references public.contenuti_lezioni(id) on delete cascade,
  bunny_video text,
  audio_path text,
  check (bunny_video is not null or audio_path is not null)
);
alter table public.contenuti_media enable row level security;
revoke all on public.contenuti_media from anon, authenticated;
drop table if exists public.contenuti_video;

create table if not exists public.contenuti_allegati (
  id uuid primary key default gen_random_uuid(),
  corso_id uuid not null references public.contenuti_corsi(id) on delete cascade,
  titolo text not null,
  file_path text not null,          -- nello spazio «contenuti», mai pubblico
  ordine int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.contenuti_allegati enable row level security;
-- titoli visibili a tutte le clienti dello studio (sanno cosa c'e' nel corso), il file no
drop policy if exists contenuti_allegati_lettura on public.contenuti_allegati;
create policy contenuti_allegati_lettura on public.contenuti_allegati for select to authenticated
  using (exists (select 1 from public.contenuti_corsi c where c.id = corso_id
                 and c.studio_id = public.get_user_studio_id()
                 and (c.pubblicato or public.get_user_role() = 'admin')));
drop policy if exists contenuti_allegati_studio on public.contenuti_allegati;
create policy contenuti_allegati_studio on public.contenuti_allegati for all to authenticated
  using (public.get_user_role() = 'admin' and exists (select 1 from public.contenuti_corsi c where c.id = corso_id and c.studio_id = public.get_user_studio_id()))
  with check (public.get_user_role() = 'admin' and exists (select 1 from public.contenuti_corsi c where c.id = corso_id and c.studio_id = public.get_user_studio_id()));

create table if not exists public.contenuti_ordini (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id),
  client_id uuid not null references public.profiles(id),
  corso_id uuid not null references public.contenuti_corsi(id),
  titolo text not null,
  price numeric(10,2) not null,
  stamp_duty numeric(10,2) not null default 0,
  status text not null default 'pending' check (status in ('pending', 'paid', 'void')),
  stripe_session_id text unique,
  stripe_payment_intent text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists contenuti_ordini_client_idx on public.contenuti_ordini (client_id, created_at desc);
alter table public.contenuti_ordini enable row level security;
drop policy if exists contenuti_ordini_lettura on public.contenuti_ordini;
create policy contenuti_ordini_lettura on public.contenuti_ordini for select to authenticated
  using (client_id = auth.uid() or (public.get_user_role() = 'admin' and studio_id = public.get_user_studio_id()));
revoke insert, update, delete on public.contenuti_ordini from anon, authenticated;

-- Sblocca un corso pagato: lo chiama solo il server, dopo aver riletto il pagamento da Stripe.
-- Chi arriva secondo non fa niente: il passaggio pending -> paid fa da lucchetto.
create or replace function public.sblocca_ordine_contenuto(p_order uuid, p_payment_intent text)
returns boolean
language plpgsql security definer set search_path to 'public'
as $$
declare v_ord contenuti_ordini%rowtype;
begin
  update contenuti_ordini
     set status = 'paid', paid_at = now(), stripe_payment_intent = p_payment_intent
   where id = p_order and status = 'pending'
  returning * into v_ord;
  if not found then return false; end if;
  insert into contenuti_accessi (client_id, corso_id, origine)
  values (v_ord.client_id, v_ord.corso_id, 'acquisto')
  on conflict (client_id, corso_id) do nothing;
  return true;
end;
$$;
revoke all on function public.sblocca_ordine_contenuto(uuid, text) from public, anon, authenticated;
grant execute on function public.sblocca_ordine_contenuto(uuid, text) to service_role;

-- spazio dei file: «contenuti» privato (audio e allegati), «contenuti-copertine» pubblico (immagini).
-- Caricano solo le admin, nella cartella del loro studio.
insert into storage.buckets (id, name, public, file_size_limit)
values ('contenuti', 'contenuti', false, 52428800)
on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('contenuti-copertine', 'contenuti-copertine', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists contenuti_file_insert on storage.objects;
create policy contenuti_file_insert on storage.objects for insert to authenticated
  with check (
    bucket_id in ('contenuti', 'contenuti-copertine') and public.get_user_role() = 'admin'
    and (storage.foldername(name))[1] = public.get_user_studio_id()::text
  );
drop policy if exists contenuti_file_delete on storage.objects;
create policy contenuti_file_delete on storage.objects for delete to authenticated
  using (
    bucket_id in ('contenuti', 'contenuti-copertine') and public.get_user_role() = 'admin'
    and (storage.foldername(name))[1] = public.get_user_studio_id()::text
  );

commit;
