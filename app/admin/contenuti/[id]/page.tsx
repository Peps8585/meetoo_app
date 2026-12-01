import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getAdminStaff } from '@/lib/gift/staff'
import { bunnyAttivo } from '@/lib/contenuti-server/bunny'
import EditorCorso, { type FileLezione } from './EditorCorso'

// Un corso, lato studio: dati, lezioni (video, audio o testo) e materiali da scaricare.
export default async function AdminCorsoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const staff = await getAdminStaff()
  if (!staff) redirect(`/login?next=/admin/contenuti/${id}`)
  const supabase = await createClient()
  const [{ data: corso }, { data: sezioni }] = await Promise.all([
    supabase
      .from('contenuti_corsi')
      .select('id, sezione, titolo, descrizione, copertina, gratuito, prezzo, pubblicato, a_goccia, lezioni:contenuti_lezioni(id, titolo, durata_min, ordine, tipo, libera), allegati:contenuti_allegati(id, titolo, ordine)')
      .eq('id', id)
      .eq('studio_id', staff.studioId)
      .maybeSingle(),
    supabase.from('contenuti_sezioni').select('nome').eq('studio_id', staff.studioId).order('ordine'),
  ])
  if (!corso) notFound()

  // cosa c'e' gia' caricato per ogni lezione (tabella letta solo dal server)
  const lezioni = [...(corso.lezioni ?? [])].sort((a, b) => a.ordine - b.ordine)
  const { data: media } = lezioni.length
    ? await createAdminClient().from('contenuti_media').select('lezione_id, bunny_video, audio_path, testo').in('lezione_id', lezioni.map((l) => l.id))
    : { data: [] }
  const file: Record<string, FileLezione> = {}
  for (const m of media ?? []) file[m.lezione_id] = m.bunny_video ? { tipo: 'video' } : m.audio_path ? { tipo: 'audio' } : { tipo: 'testo', testo: m.testo ?? '' }

  return (
    <div className="max-w-2xl p-5 sm:p-8">
      <Link href="/admin/contenuti" className="font-inter text-[11px] uppercase tracking-widest text-meetoo-accent-dark/60">
        ← Contenuti
      </Link>
      <h1 className="mb-6 mt-2 font-inter text-2xl font-extrabold text-meetoo-accent-dark">{corso.titolo}</h1>
      <EditorCorso
        studioId={staff.studioId}
        corso={{ ...corso, prezzo: corso.prezzo == null ? null : Number(corso.prezzo), lezioni, allegati: [...(corso.allegati ?? [])].sort((a, b) => a.ordine - b.ordine) }}
        sezioni={(sezioni ?? []).map((s) => s.nome)}
        file={file}
        video={bunnyAttivo()}
      />
    </div>
  )
}
