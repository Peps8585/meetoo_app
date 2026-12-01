import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { utenteDaSessione } from '@/lib/supabase/utente'
import { Download, Lock } from 'lucide-react'
import { bolloDi } from '@/lib/pacchetti/negozio'
import { corsi, durataTotale, euro, sezioniStudio, urlCopertina } from '@/lib/contenuti'
import { allegatiDelCorso, mediaDelCorso } from '@/lib/contenuti-server/media'
import Lezioni from './Lezioni'
import Sblocca from './Sblocca'

// Un corso: in alto il video della lezione scelta, sotto l'elenco delle lezioni.
// Se il corso e' a pagamento e non e' ancora suo, la cliente vede cosa contiene e in basso
// il pulsante per sbloccarlo (01/12/2026: l'acquisto si collega dopo il si' di Mattia).
export default async function CorsoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sbloccato?: string }> }) {
  const { id } = await params
  const { sbloccato: appenaSbloccato } = await searchParams
  const supabase = await createClient()
  const utente = await utenteDaSessione(supabase)
  if (!utente) redirect('/login')
  const corso = (await corsi(supabase, utente.id)).find((c) => c.id === id)
  if (!corso) notFound()
  const sezione = (await sezioniStudio(supabase)).find((s) => s.nome === corso.sezione)
  const indietro = sezione ? `/contenuti/s/${sezione.slug}` : '/contenuti'
  const [media, allegati] = await Promise.all([mediaDelCorso(corso), allegatiDelCorso(corso)])
  const totale = (corso.prezzo ?? 0) + bolloDi(corso.prezzo ?? 0)

  return (
    <main className={`min-h-screen bg-meetoo-bg-light px-4 py-6 sm:px-6 sm:py-10 ${corso.sbloccato ? '' : 'pb-36'}`}>
      <div className="mx-auto max-w-2xl">
        {appenaSbloccato && corso.sbloccato && (
          <p className="mb-3 rounded-2xl bg-meetoo-accent-dark px-4 py-3 font-inter text-sm text-meetoo-bg-light">
            Corso sbloccato, buona pratica! Lo ritrovi sempre qui, nei Contenuti.
          </p>
        )}
        <Link href={indietro} className="font-inter text-[11px] uppercase tracking-widest text-meetoo-accent-dark/60">
          ← {sezione?.nome ?? 'Contenuti'}
        </Link>

        <Lezioni
          corso={corso}
          media={media}
          copertina={urlCopertina(corso.copertina)}
          intestazione={
            <>
            <div className="mt-5 flex items-center gap-2">
                  <p className="font-inter text-[11px] font-semibold uppercase tracking-[0.25em] text-meetoo-accent-light">{corso.sezione}</p>
                  {!corso.pubblicato && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-inter text-[10px] font-semibold uppercase tracking-widest text-amber-900">Bozza, le clienti non lo vedono</span>
                  )}
                  {corso.pubblicato && corso.sbloccato && !corso.gratuito && (
                    <span className="rounded-full bg-meetoo-accent-dark px-2.5 py-0.5 font-inter text-[10px] font-semibold uppercase tracking-widest text-meetoo-bg-light">Tuo</span>
                  )}
                </div>
            <h1 className="mt-1 font-inter text-2xl font-extrabold leading-tight text-meetoo-accent-dark">{corso.titolo}</h1>
            <p className="mt-1 font-inter text-xs font-light text-meetoo-accent-dark/55">
              {corso.lezioni.length} lezioni · {durataTotale(corso)} minuti{corso.gratuito ? ' · libero' : ''}
                  {corso.lezioni.some((l) => l.finita) && (
                    <span className="font-semibold text-meetoo-accent-light"> · {corso.lezioni.filter((l) => l.finita).length} di {corso.lezioni.length} fatte</span>
                  )}
            </p>
            {corso.descrizione && (
              <p className="mt-3 font-inter text-[15px] font-light leading-relaxed text-meetoo-accent-dark/80">{corso.descrizione}</p>
            )}
            </>
          }
        />

        {allegati.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-2 font-inter text-[11px] font-semibold uppercase tracking-[0.25em] text-meetoo-accent-dark/60">Materiali del corso</h2>
            <div className="space-y-2">
              {allegati.map((a) =>
                a.url ? (
                  <a key={a.id} href={a.url} className="flex items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/70 px-4 py-3 shadow-sm">
                    <span className="font-inter text-sm font-medium text-meetoo-accent-dark">{a.titolo}</span>
                    <Download className="h-4 w-4 shrink-0 text-meetoo-accent-dark/60" />
                  </a>
                ) : (
                  <div key={a.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/50 px-4 py-3 shadow-sm">
                    <span className="font-inter text-sm font-medium text-meetoo-accent-dark/70">{a.titolo}</span>
                    <Lock className="h-4 w-4 shrink-0 text-meetoo-accent-dark/40" />
                  </div>
                ),
              )}
            </div>
          </section>
        )}
      </div>

      {!corso.sbloccato && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-meetoo-accent-dark/10 bg-meetoo-bg-light px-4 pb-[calc(88px+env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto max-w-2xl">
            <Sblocca corsoId={corso.id} etichetta={`Sblocca il corso · ${euro(totale)}`} />
            <p className="mt-2 text-center font-inter text-[11px] font-light text-meetoo-accent-dark/55">
              Paghi una volta con carta o Apple Pay e il corso resta nel tuo account.{bolloDi(corso.prezzo ?? 0) > 0 ? ' Il prezzo comprende 2 € di marca da bollo.' : ''}
            </p>
          </div>
        </div>
      )}
    </main>
  )
}
