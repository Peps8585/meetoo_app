'use client'

import { type ReactNode, useState } from 'react'
import { Lock, Play } from 'lucide-react'
import type { Corso } from '@/lib/contenuti'

/**
 * Il riquadro del video in alto e l'elenco delle lezioni sotto: si tocca una lezione e il
 * riquadro passa a quella. Il video vero (Bunny) lo consegna il server solo a chi puo'
 * guardarlo; finche' i video non sono caricati il riquadro mostra la copertina.
 */
export default function Lezioni({ corso, intestazione }: { corso: Corso; intestazione: ReactNode }) {
  const [scelta, setScelta] = useState(corso.lezioni[0]?.id ?? '')
  const lezione = corso.lezioni.find((l) => l.id === scelta)
  const n = corso.lezioni.findIndex((l) => l.id === scelta) + 1

  return (
    <>
      <div className="relative mt-4 aspect-[16/9] overflow-hidden rounded-2xl bg-meetoo-accent-dark shadow-sm">
        {corso.copertina && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={corso.copertina} alt="" className={`absolute inset-0 h-full w-full object-cover ${corso.sbloccato ? '' : 'opacity-60'}`} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
        <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-lg">
          {corso.sbloccato ? (
            <Play className="h-7 w-7 translate-x-[2px] text-[#2c2c2c]" fill="currentColor" />
          ) : (
            <Lock className="h-6 w-6 text-[#2c2c2c]" />
          )}
        </span>
        {lezione && (
          <p className="absolute bottom-3 left-4 right-4 font-inter text-sm font-medium text-white">
            {n}. {lezione.titolo}
            {lezione.durata_min ? <span className="font-light text-white/75"> · {lezione.durata_min} min</span> : null}
          </p>
        )}
      </div>

      {intestazione}

      <ol className="mt-5 space-y-2">
        {corso.lezioni.map((l, i) => {
          const on = l.id === scelta
          return (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => corso.sbloccato && setScelta(l.id)}
                className={`flex w-full items-center gap-4 rounded-2xl border px-4 py-3 text-left shadow-sm transition-colors ${
                  on && corso.sbloccato ? 'border-meetoo-accent-dark bg-white' : 'border-white/80 bg-white/60'
                }`}
              >
                <span className="w-5 shrink-0 font-inter text-sm font-semibold text-meetoo-accent-dark/40">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-inter text-sm font-medium text-meetoo-accent-dark">{l.titolo}</span>
                  {l.durata_min ? <span className="block font-inter text-xs font-light text-meetoo-accent-dark/50">{l.durata_min} minuti</span> : null}
                </span>
                {corso.sbloccato ? (
                  <Play className="h-4 w-4 shrink-0 text-meetoo-accent-dark/60" fill="currentColor" />
                ) : (
                  <Lock className="h-4 w-4 shrink-0 text-meetoo-accent-dark/40" />
                )}
              </button>
            </li>
          )
        })}
      </ol>
    </>
  )
}
