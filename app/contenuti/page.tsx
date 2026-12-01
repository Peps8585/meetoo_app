import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Play } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { utenteDaSessione } from '@/lib/supabase/utente'
import { corsi, sezioniStudio, urlCopertina } from '@/lib/contenuti'

// Contenuti online dello studio. Finche' non c'e' nessun corso pubblicato resta la pagina che
// li annuncia (Mattia 24/11/2026); poi diventa l'elenco, una sezione alla volta (01/12/2026).
export default async function ContenutiPage() {
  const supabase = await createClient()
  const utente = await utenteDaSessione(supabase)
  if (!utente) redirect('/login')
  const [lista, sezioni] = await Promise.all([corsi(supabase, utente.id), sezioniStudio(supabase)])

  // pagina d'ingresso: una carta per specialita' con la sua immagine (Mattia 01/12/2026)
  if (sezioni.length > 0) {
    return (
      <main className="min-h-screen bg-meetoo-bg-light px-4 py-8 sm:px-6 sm:py-12">
        <div className="mx-auto max-w-2xl">
          <p className="font-inter text-[11px] font-semibold uppercase tracking-[0.3em] text-meetoo-accent-dark/50">Mee Too Pilates</p>
          <h1 className="font-inter text-3xl font-extrabold uppercase tracking-wide text-meetoo-accent-dark">Contenuti</h1>
          <p className="mb-6 mt-2 font-inter text-sm font-light leading-relaxed text-meetoo-accent-dark/70">
            Lezioni e pratiche da fare a casa, quando hai un momento. Scegli da cosa vuoi partire.
          </p>
          <div className="grid grid-cols-2 gap-3">
            {sezioni.map((s) => {
              const n = lista.filter((c) => c.sezione === s.nome).length
              return (
                <Link key={s.id} href={`/contenuti/s/${s.slug}`} className="relative block aspect-[4/5] overflow-hidden rounded-2xl bg-meetoo-bg-dark/30 shadow-sm">
                  {s.immagine && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={urlCopertina(s.immagine) ?? ''} alt="" className="absolute inset-0 h-full w-full object-cover" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
                  <div className="absolute inset-x-3 bottom-3">
                    <p className="font-inter text-lg font-bold leading-tight text-white">{s.nome}</p>
                    <p className="mt-0.5 font-inter text-[11px] font-light uppercase tracking-widest text-white/80">
                      {n === 0 ? 'In arrivo' : `${n} ${n === 1 ? 'corso' : 'corsi'}`}
                    </p>
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-meetoo-bg-light">
      <div className="relative h-[58vh] min-h-[340px] overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/apertura/4.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_35%]" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-meetoo-bg-light" />
        <Link
          href="/dashboard"
          className="absolute left-4 top-6 rounded-full bg-white/80 px-4 py-2 font-inter text-[11px] uppercase tracking-widest text-meetoo-accent-dark backdrop-blur-sm"
        >
          ← Home
        </Link>
      </div>

      <div className="relative -mt-16 px-4 pb-12 sm:px-6">
        <div className="mx-auto max-w-2xl rounded-3xl border border-white/80 bg-white/70 px-6 py-7 shadow-sm backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-meetoo-accent-dark">
              <Play className="h-4 w-4 text-white" />
            </span>
            <span className="rounded-full bg-amber-50 px-3 py-1 font-inter text-[10px] font-semibold uppercase tracking-widest text-amber-800">
              In arrivo
            </span>
          </div>
          <h1 className="mt-4 font-inter text-2xl font-extrabold leading-tight text-meetoo-accent-dark">
            I nostri contenuti, anche a casa
          </h1>
          <p className="mt-3 font-inter text-[15px] font-light leading-relaxed text-meetoo-accent-dark/80">
            Qui troverai dei contenuti che prepareremo per te e potranno esserti utili per integrare il lavoro in studio:
            potrai guardarli da casa o da dove preferisci, quando hai un momento libero.
          </p>
          <p className="mt-3 font-inter text-[15px] font-light leading-relaxed text-meetoo-accent-dark/80">
            Stiamo preparando questa sezione con cura. Appena sarà pronta la troverai qui, dentro l&apos;app, e ti avviseremo noi!
          </p>
          <Link
            href="/dashboard"
            className="mt-6 block rounded-full bg-meetoo-accent-dark py-3.5 text-center font-inter text-[11px] uppercase tracking-widest text-white"
          >
            Torna alla home
          </Link>
        </div>
      </div>
    </main>
  )
}
