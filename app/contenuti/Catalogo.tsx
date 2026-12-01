'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Lock, Play } from 'lucide-react'
import { type Corso, durataTotale, euro, sezioni } from '@/lib/contenuti'

/** Una sezione alla volta, come i pacchetti: si sceglie in alto e sotto ci sono i suoi corsi. */
export default function Catalogo({ corsi }: { corsi: Corso[] }) {
  const elenco = sezioni(corsi)
  const [sez, setSez] = useState(elenco[0] ?? '')
  const lista = corsi.filter((c) => c.sezione === sez)

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2">
        {elenco.map((s) => (
          <button
            key={s}
            onClick={() => setSez(s)}
            aria-pressed={s === sez}
            className={`rounded-full px-4 py-2 font-inter text-[11px] uppercase tracking-widest transition-colors ${
              s === sez ? 'bg-meetoo-accent-dark text-meetoo-bg-light' : 'border border-meetoo-accent-dark/15 bg-white/60 text-meetoo-accent-dark'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {lista.map((c) => (
          <Link
            key={c.id}
            href={`/contenuti/${c.id}`}
            className="block overflow-hidden rounded-2xl border border-white/80 bg-white/70 shadow-sm"
          >
            <div className="relative aspect-[16/9] bg-meetoo-bg-dark/20">
              {c.copertina && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.copertina} alt="" className="absolute inset-0 h-full w-full object-cover" />
              )}
              <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 font-inter text-[10px] font-semibold uppercase tracking-widest text-meetoo-accent-dark">
                {c.sbloccato ? (c.gratuito ? 'Libero' : 'Tuo') : euro(c.prezzo ?? 0)}
              </span>
              <span className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 shadow">
                {c.sbloccato ? (
                  <Play className="h-5 w-5 translate-x-[1px] text-[#2c2c2c]" fill="currentColor" />
                ) : (
                  <Lock className="h-5 w-5 text-[#2c2c2c]" />
                )}
              </span>
            </div>
            <div className="px-5 py-4">
              <p className="font-inter text-base font-semibold text-meetoo-accent-dark">{c.titolo}</p>
              <p className="mt-0.5 font-inter text-xs font-light text-meetoo-accent-dark/55">
                {c.lezioni.length} {c.lezioni.length === 1 ? 'lezione' : 'lezioni'} · {durataTotale(c)} minuti
              </p>
            </div>
          </Link>
        ))}
      </div>
    </>
  )
}
