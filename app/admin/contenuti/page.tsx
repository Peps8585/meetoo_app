import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getAdminStaff } from '@/lib/gift/staff'
import { bunnyAttivo } from '@/lib/contenuti-server/bunny'
import { controlloVideo } from '@/lib/contenuti-server/media'
import ContenutiManager, { type RigaCorso, type RigaSezione } from './ContenutiManager'

// Contenuti online, lato studio (Mattia 01/12/2026): le specialita' con la loro immagine e i corsi.
// Da qui si crea un corso; dentro il corso si aggiungono lezioni e materiali.
export default async function AdminContenutiPage() {
  const staff = await getAdminStaff()
  if (!staff) redirect('/login?next=/admin/contenuti')
  const supabase = await createClient()
  const [{ data: sezioni }, { data: corsi }] = await Promise.all([
    supabase.from('contenuti_sezioni').select('id, nome, slug, immagine, ordine, pubblicata').eq('studio_id', staff.studioId).order('ordine'),
    supabase
      .from('contenuti_corsi')
      .select('id, sezione, titolo, gratuito, prezzo, pubblicato, lezioni:contenuti_lezioni(id)')
      .eq('studio_id', staff.studioId)
      .order('ordine'),
  ])

  const video = bunnyAttivo() ? await controlloVideo() : null
  const avvisoVideo =
    video?.esito === 'rifiutato'
      ? `Lo spazio dei video rifiuta l’app: la chiave del lettore (BUNNY_STREAM_TOKEN_KEY su Vercel) non è quella giusta (${video.dettaglio}).`
      : video?.esito === 'senza-chiave'
        ? `Lo spazio dei video non è configurato del tutto: ${video.dettaglio ?? 'manca una chiave'}.`
        : null

  return (
    <div className="max-w-2xl p-5 sm:p-8">
      <div className="mb-6">
        <p className="mb-1 font-inter text-xs font-normal uppercase tracking-[0.3em] text-meetoo-accent-dark/50">Admin</p>
        <h1 className="font-inter text-3xl font-extrabold uppercase tracking-widest text-meetoo-accent-dark">Contenuti</h1>
        <p className="mt-2 max-w-[60ch] font-inter text-sm font-light text-meetoo-accent-dark/55">
          Le specialità e i corsi che le clienti trovano nell’app, alla voce Contenuti. Un corso si vede solo quando lo pubblichi.
        </p>
      </div>
      <ContenutiManager
        studioId={staff.studioId}
        sezioni={(sezioni ?? []) as RigaSezione[]}
        corsi={((corsi ?? []) as (Omit<RigaCorso, 'lezioni'> & { lezioni: { id: string }[] })[]).map((c) => ({ ...c, prezzo: c.prezzo == null ? null : Number(c.prezzo), lezioni: c.lezioni.length }))}
        video={bunnyAttivo()}
        avvisoVideo={avvisoVideo}
      />
    </div>
  )
}
