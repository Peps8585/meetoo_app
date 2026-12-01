import Link from 'next/link'
import { Lock, Play } from 'lucide-react'
import { type Corso, durataTotale, euro, urlCopertina } from '@/lib/contenuti'

/** Le carte dei corsi di una specialita': copertina, «Libero» o prezzo, play o lucchetto. */
export default function ElencoCorsi({ corsi }: { corsi: Corso[] }) {
  return (
    <div className="space-y-4">
      {corsi.map((c) => (
        <Link key={c.id} href={`/contenuti/${c.id}`} className="block overflow-hidden rounded-2xl border border-white/80 bg-white/70 shadow-sm">
          <div className="relative aspect-[16/9] bg-meetoo-bg-dark/20">
            {c.copertina && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={urlCopertina(c.copertina) ?? ''} alt="" className="absolute inset-0 h-full w-full object-cover" />
            )}
            <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 font-inter text-[10px] font-semibold uppercase tracking-widest text-meetoo-accent-dark">
              {!c.pubblicato ? 'Bozza' : c.gratuito ? 'Libero' : c.sbloccato ? 'Tuo' : euro(c.prezzo ?? 0)}
            </span>
            <span className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 shadow">
              {c.sbloccato ? <Play className="h-5 w-5 translate-x-[1px] text-[#2c2c2c]" fill="currentColor" /> : <Lock className="h-5 w-5 text-[#2c2c2c]" />}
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
  )
}
