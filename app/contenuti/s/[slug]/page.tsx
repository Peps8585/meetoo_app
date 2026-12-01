import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { utenteDaSessione } from '@/lib/supabase/utente'
import { corsi, sezioniStudio } from '@/lib/contenuti'
import ElencoCorsi from '@/components/contenuti/ElencoCorsi'

// Una specialita': in alto le altre, per passare dall'una all'altra senza tornare indietro;
// sotto i suoi corsi (Mattia 01/12/2026).
export default async function SezionePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const supabase = await createClient()
  const utente = await utenteDaSessione(supabase)
  if (!utente) redirect('/login')
  const [lista, sezioni] = await Promise.all([corsi(supabase, utente.id), sezioniStudio(supabase)])
  const sezione = sezioni.find((s) => s.slug === slug)
  if (!sezione) notFound()
  const qui = lista.filter((c) => c.sezione === sezione.nome)

  return (
    <main className="min-h-screen bg-meetoo-bg-light px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-2xl">
        <Link href="/contenuti" className="font-inter text-[11px] uppercase tracking-widest text-meetoo-accent-dark/60">
          ← Contenuti
        </Link>
        <nav aria-label="Specialità" className="-mx-4 mt-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {sezioni.map((s) => (
            <Link
              key={s.id}
              href={`/contenuti/s/${s.slug}`}
              aria-current={s.slug === slug ? 'page' : undefined}
              className={`shrink-0 rounded-full px-3 py-2 font-inter text-[10px] uppercase tracking-wider ${
                s.slug === slug ? 'bg-meetoo-accent-dark text-meetoo-bg-light' : 'border border-meetoo-accent-dark/15 bg-white/60 text-meetoo-accent-dark'
              }`}
            >
              {s.nome}
            </Link>
          ))}
        </nav>
        <h1 className="mb-5 mt-5 font-inter text-3xl font-extrabold uppercase tracking-wide text-meetoo-accent-dark">{sezione.nome}</h1>
        {qui.length > 0 ? (
          <ElencoCorsi corsi={qui} />
        ) : (
          <div className="rounded-2xl border border-white/80 bg-white/60 px-5 py-6 text-center shadow-sm">
            <p className="font-inter text-sm font-light leading-relaxed text-meetoo-accent-dark/70">
              Stiamo preparando i contenuti di questa sezione. Appena sono pronti li trovi qui e ti avvisiamo noi!
            </p>
          </div>
        )}
      </div>
    </main>
  )
}
