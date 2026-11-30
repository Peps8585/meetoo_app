'use client'

// Video «Come funziona l'app» nella home (Mattia 30/11/2026): una casella con la copertina;
// al tocco il video si apre a tutto schermo e parte con l'audio (il tocco vale come consenso
// del telefono a far partire il suono). Si chiude con la X o a fine video.
import { useRef, useState } from 'react'
import { Play, X } from 'lucide-react'

export default function VideoGuida() {
  const [aperto, setAperto] = useState(false)
  const video = useRef<HTMLVideoElement>(null)

  function apri() {
    setAperto(true)
    // il play va chiamato dentro il tocco (il video e' gia' nella pagina, nascosto),
    // altrimenti iPhone non fa partire l'audio
    video.current?.play().catch(() => {})
  }
  function chiudi() {
    video.current?.pause()
    if (video.current) video.current.currentTime = 0
    setAperto(false)
  }

  return (
    <>
      <button
        type="button"
        onClick={apri}
        className="w-full text-left bg-white/60 backdrop-blur-sm rounded-2xl shadow-sm border border-white/80 p-3 mb-8 flex items-center gap-4 hover:bg-white/80 transition-colors"
      >
        <span className="relative shrink-0 w-[72px] h-[92px] rounded-xl overflow-hidden bg-meetoo-bg-light">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/video/guida-app-copertina.jpg" alt="" className="w-full h-full object-cover" />
          <span className="absolute inset-0 flex items-center justify-center bg-black/15">
            <span className="w-9 h-9 rounded-full bg-white/90 flex items-center justify-center shadow">
              <Play className="w-4 h-4 text-[#2c2c2c] translate-x-[1px]" fill="currentColor" />
            </span>
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-inter font-normal uppercase tracking-widest text-[10px] text-meetoo-accent-dark">
            Come funziona l&apos;app
          </span>
          <span className="mt-1 block font-inter font-light text-sm leading-snug text-meetoo-accent-dark">
            Guarda il video per scoprire come funziona la versione di prova dell&apos;app.
          </span>
          <span className="mt-1 block font-inter font-light text-[11px] text-meetoo-accent-dark/50">Dura meno di 2 minuti</span>
        </span>
      </button>

      <div className={`fixed inset-0 z-[100] bg-black items-center justify-center ${aperto ? 'flex' : 'hidden'}`} role="dialog" aria-label="Video: come funziona l'app" aria-hidden={!aperto}>
          <video
            ref={video}
            src="/video/guida-app.mp4"
            poster="/video/guida-app-poster.jpg"
            className="w-full h-full object-contain"
            controls
            playsInline
            preload="none"
            onEnded={chiudi}
          />
          <button
            type="button"
            onClick={chiudi}
            aria-label="Chiudi il video"
            className="absolute right-4 w-11 h-11 rounded-full bg-white/90 flex items-center justify-center shadow"
            style={{ top: 'calc(env(safe-area-inset-top, 0px) + 16px)' }}
          >
            <X className="w-5 h-5 text-[#2c2c2c]" />
          </button>
      </div>
    </>
  )
}
