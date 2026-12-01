'use client'

import { type ReactNode, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Clock, FileText, Headphones, Lock, Play } from 'lucide-react'
import { type Corso, type Lezione, lezioneAperta } from '@/lib/contenuti'
import type { Media } from '@/lib/contenuti-server/media'
import LettoreAudio from '@/components/contenuti/LettoreAudio'
import { segnaLezione } from '../actions'

const Icona = ({ l, aperta }: { l: Lezione; aperta: boolean }) =>
  aperta && l.finita ? (
    <Check className="h-4 w-4 shrink-0 text-meetoo-accent-light" />
  ) : l.inAttesa ? (
    <Clock className="h-4 w-4 shrink-0 text-meetoo-accent-dark/40" />
  ) : !aperta ? (
    <Lock className="h-4 w-4 shrink-0 text-meetoo-accent-dark/40" />
  ) : l.tipo === 'audio' ? (
    <Headphones className="h-4 w-4 shrink-0 text-meetoo-accent-dark/60" />
  ) : l.tipo === 'testo' ? (
    <FileText className="h-4 w-4 shrink-0 text-meetoo-accent-dark/60" />
  ) : (
    <Play className="h-4 w-4 shrink-0 text-meetoo-accent-dark/60" fill="currentColor" />
  )

/**
 * In alto la lezione scelta (video, audio o testo), sotto l'elenco. Si parte dalla prima
 * lezione che si puo' aprire: nei corsi a pagamento e' l'introduzione libera.
 * I file arrivano dal server solo per le lezioni aperte.
 */
export default function Lezioni({ corso, media, copertina, intestazione }: { corso: Corso; media: Record<string, Media>; copertina: string | null; intestazione: ReactNode }) {
  const prima = corso.lezioni.find((l) => lezioneAperta(corso, l)) ?? corso.lezioni[0]
  const [scelta, setScelta] = useState(prima?.id ?? '')
  const lezione = corso.lezioni.find((l) => l.id === scelta)
  const n = corso.lezioni.findIndex((l) => l.id === scelta) + 1
  const aperta = !!lezione && lezioneAperta(corso, lezione)
  const m = lezione ? media[lezione.id] : undefined
  const router = useRouter()
  const [segno, parti] = useTransition()
  const segna = (id: string, finita: boolean) =>
    parti(async () => {
      await segnaLezione(id, finita)
      router.refresh()
    })
  const dopo = lezione ? corso.lezioni[corso.lezioni.findIndex((l) => l.id === lezione.id) + 1] : undefined

  const fondo = (
    <>
      {copertina && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={copertina} alt="" className={`absolute inset-0 h-full w-full object-cover ${aperta ? '' : 'opacity-60'}`} />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
    </>
  )
  const titoloSopra = lezione && (
    <p className="absolute bottom-3 left-4 right-4 font-inter text-sm font-medium text-white">
      {n}. {lezione.titolo}
      {lezione.durata_min ? <span className="font-light text-white/75"> · {lezione.durata_min} min</span> : null}
    </p>
  )

  let riquadro: ReactNode
  if (aperta && m?.tipo === 'video') {
    riquadro = (
      <div className="relative mt-4 aspect-[16/9] overflow-hidden rounded-2xl bg-black shadow-sm">
        <iframe key={m.url} src={m.url} title={lezione?.titolo} className="absolute inset-0 h-full w-full" allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="origin" />
      </div>
    )
  } else if (aperta && m?.tipo === 'audio') {
    riquadro = <LettoreAudio key={m.url} url={m.url} copertina={fondo} titolo={titoloSopra} onFine={() => lezione && !lezione.finita && segna(lezione.id, true)} />
  } else if (aperta && m?.tipo === 'testo') {
    riquadro = (
      <div className="mt-4 rounded-2xl border border-white/80 bg-white/80 px-5 py-5 shadow-sm">
        <p className="font-inter text-[11px] font-semibold uppercase tracking-[0.2em] text-meetoo-accent-light">
          Lezione {n}
        </p>
        <p className="mt-1 font-inter text-lg font-semibold text-meetoo-accent-dark">{lezione?.titolo}</p>
        <div className="mt-3 whitespace-pre-line font-inter text-[15px] font-light leading-relaxed text-meetoo-accent-dark/85">{m.testo}</div>
      </div>
    )
  } else {
    const manca = aperta && m?.tipo === 'manca'
    riquadro = (
      <div className="relative mt-4 aspect-[16/9] overflow-hidden rounded-2xl bg-meetoo-accent-dark shadow-sm">
        {fondo}
        {manca ? (
          <p className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-white/90 px-4 py-2 font-inter text-xs font-medium text-meetoo-accent-dark shadow">
            Questa lezione arriva a breve
          </p>
        ) : (
          <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-lg">
            {aperta ? <Play className="h-7 w-7 translate-x-[2px] text-[#2c2c2c]" fill="currentColor" /> : <Lock className="h-6 w-6 text-[#2c2c2c]" />}
          </span>
        )}
        {titoloSopra}
      </div>
    )
  }

  return (
    <>
      {riquadro}
      {aperta && lezione && (corso.a_goccia || lezione.finita) && (
        <div className="mt-3 flex items-center justify-between gap-3">
          {lezione.finita ? (
            <>
              <span className="inline-flex items-center gap-1.5 font-inter text-sm text-meetoo-accent-dark">
                <Check className="h-4 w-4 text-meetoo-accent-light" /> Lezione finita
              </span>
              {dopo?.aperta ? (
                <button type="button" onClick={() => setScelta(dopo.id)} className="rounded-full bg-meetoo-accent-dark px-4 py-2 font-inter text-[11px] uppercase tracking-widest text-meetoo-bg-light">
                  Lezione dopo
                </button>
              ) : (
                <button type="button" disabled={segno} onClick={() => segna(lezione.id, false)} className="font-inter text-[11px] uppercase tracking-widest text-meetoo-accent-dark/50">
                  Togli il segno
                </button>
              )}
            </>
          ) : (
            <button type="button" disabled={segno} onClick={() => segna(lezione.id, true)} className="w-full rounded-full border border-meetoo-accent-dark/30 bg-white/70 py-3 font-inter text-[11px] uppercase tracking-widest text-meetoo-accent-dark disabled:opacity-50">
              {segno ? 'Un momento…' : 'Ho finito questa lezione'}
            </button>
          )}
        </div>
      )}
      {intestazione}

      <ol className="mt-5 space-y-2">
        {corso.lezioni.map((l, i) => {
          const on = l.id === scelta
          const ok = lezioneAperta(corso, l)
          return (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => ok && setScelta(l.id)}
                className={`flex w-full items-center gap-4 rounded-2xl border px-4 py-3 text-left shadow-sm transition-colors ${
                  on && ok ? 'border-meetoo-accent-dark bg-white' : 'border-white/80 bg-white/60'
                }`}
              >
                <span className="w-5 shrink-0 font-inter text-sm font-semibold text-meetoo-accent-dark/40">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-inter text-sm font-medium text-meetoo-accent-dark">{l.titolo}</span>
                  <span className="block font-inter text-xs font-light text-meetoo-accent-dark/50">
                    {[l.durata_min ? `${l.durata_min} minuti` : null, l.tipo === 'audio' ? 'audio' : l.tipo === 'testo' ? 'da leggere' : null, l.inAttesa ? 'dopo la precedente' : null].filter(Boolean).join(' · ')}
                    {l.libera && !corso.sbloccato && (
                      <span className="ml-1.5 font-semibold text-meetoo-accent-light">
                        · {l.tipo === 'audio' ? 'ascolta gratis' : l.tipo === 'testo' ? 'leggi gratis' : 'guarda gratis'}
                      </span>
                    )}
                  </span>
                </span>
                <Icona l={l} aperta={ok} />
              </button>
            </li>
          )
        })}
      </ol>
    </>
  )
}
