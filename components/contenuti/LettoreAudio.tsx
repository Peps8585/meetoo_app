'use client'

import { useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'

const tempo = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00')

/**
 * Lettore audio nei colori dell'app (DESIGN 01/12/2026): la copertina resta pulita con il
 * cerchio del play, come per i video; toccato il play, sotto compare una barra sottile con
 * play/pausa, tempo e avanzamento. Uguale su iPhone e Android, niente volume (si usano i tasti).
 */
export default function LettoreAudio({ url, copertina, titolo, onFine }: { url: string; copertina: React.ReactNode; titolo: React.ReactNode; onFine?: () => void }) {
  const a = useRef<HTMLAudioElement>(null)
  const [avviato, setAvviato] = useState(false)
  const [suona, setSuona] = useState(false)
  const [t, setT] = useState(0)
  const [durata, setDurata] = useState(0)

  // a ogni lezione nuova il lettore riparte da zero: chi lo usa gli passa key={url}

  const premi = () => {
    const el = a.current
    if (!el) return
    setAvviato(true)
    if (el.paused) el.play().catch(() => {})
    else el.pause()
  }

  return (
    <>
      <div className="relative mt-4 aspect-[16/9] overflow-hidden rounded-2xl bg-meetoo-accent-dark shadow-sm">
        {copertina}
        <button
          type="button"
          onClick={premi}
          aria-label={suona ? 'Pausa' : 'Ascolta'}
          className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-lg"
        >
          {suona ? <Pause className="h-7 w-7 text-[#2c2c2c]" fill="currentColor" /> : <Play className="h-7 w-7 translate-x-[2px] text-[#2c2c2c]" fill="currentColor" />}
        </button>
        {titolo}
      </div>
      <audio
        ref={a}
        src={url}
        preload="metadata"
        onPlay={() => setSuona(true)}
        onPause={() => setSuona(false)}
        onEnded={() => { setSuona(false); onFine?.() }}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDurata(e.currentTarget.duration)}
      />
      {avviato && (
        <div className="mt-2 flex items-center gap-3 rounded-full border border-white/80 bg-white/80 px-3 py-2 shadow-sm">
          <button type="button" onClick={premi} aria-label={suona ? 'Pausa' : 'Riprendi'} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-meetoo-accent-dark">
            {suona ? <Pause className="h-3.5 w-3.5 text-white" fill="currentColor" /> : <Play className="h-3.5 w-3.5 translate-x-[1px] text-white" fill="currentColor" />}
          </button>
          <input
            type="range"
            min={0}
            max={durata || 0}
            step={1}
            value={t}
            aria-label="Avanzamento"
            onChange={(e) => {
              const v = Number(e.target.value)
              if (a.current) a.current.currentTime = v
              setT(v)
            }}
            className="h-1 min-w-0 flex-1 cursor-pointer accent-[#2c2c2c]"
          />
          <span className="shrink-0 font-inter text-[11px] tabular-nums text-meetoo-accent-dark/60">
            {tempo(t)} / {tempo(durata)}
          </span>
        </div>
      )}
    </>
  )
}
