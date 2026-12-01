'use client'

import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronRight, Plus } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import FoglioModifica from '@/components/FoglioModifica'
import { euro, urlCopertina } from '@/lib/contenuti'
import { campo, chiaro, etichetta, preparaFoto, scelta, scheda, scuro } from '@/components/contenuti/stile'
import { eliminaSezione, salvaCorso, salvaSezione } from './actions'

export type RigaSezione = { id: string; nome: string; slug: string; immagine: string | null; ordine: number; pubblicata: boolean }
export type RigaCorso = { id: string; sezione: string; titolo: string; gratuito: boolean; prezzo: number | null; pubblicato: boolean; lezioni: number }

type BozzaSezione = { id?: string; nome: string; immagine: string | null; pubblicata: boolean; ordine: number }

/** Elenco delle specialita' (con la scheda per crearle e cambiarle) e dei corsi divisi per specialita'. */
export default function ContenutiManager({ studioId, sezioni, corsi, video, avvisoVideo }: { studioId: string; sezioni: RigaSezione[]; corsi: RigaCorso[]; video: boolean; avvisoVideo?: string | null }) {
  const router = useRouter()
  const foto = useRef<HTMLInputElement>(null)
  const [sez, setSez] = useState<BozzaSezione | null>(null)
  const [nuovo, setNuovo] = useState<{ sezione: string; titolo: string } | null>(null)
  const [carica, setCarica] = useState(false)
  const [nota, setNota] = useState<{ ok: boolean; testo: string } | null>(null)
  const [inCorso, parti] = useTransition()

  async function scegliFoto(file: File) {
    setCarica(true)
    setNota(null)
    try {
      const percorso = `${studioId}/sezioni/${Date.now()}.jpg`
      const { error } = await createClient().storage.from('contenuti-copertine').upload(percorso, await preparaFoto(file), { contentType: 'image/jpeg' })
      if (error) throw error
      setSez((b) => (b ? { ...b, immagine: percorso } : b))
    } catch {
      setNota({ ok: false, testo: 'Non è stato possibile caricare la foto. Riprova con un’altra immagine.' })
    } finally {
      setCarica(false)
    }
  }

  return (
    <div className="space-y-8">
      {avvisoVideo && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 font-inter text-sm font-light text-red-800">{avvisoVideo}</div>
      )}
      {!video && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 font-inter text-sm font-light text-amber-900">
          Lo spazio dei video non è ancora collegato: per ora puoi caricare lezioni audio, testi e materiali. I video si aggiungono appena è attivo.
        </div>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-inter text-[11px] font-semibold uppercase tracking-[0.25em] text-meetoo-accent-dark/60">Specialità</h2>
          <button type="button" className={chiaro} onClick={() => { setNota(null); setSez({ nome: '', immagine: null, pubblicata: true, ordine: sezioni.length + 1 }) }}>
            Nuova
          </button>
        </div>
        {/* una riga per specialita': nella parte dello studio tutto deve stare in una schermata */}
        <div className="space-y-2">
          {sezioni.map((s) => (
            <button key={s.id} type="button" onClick={() => { setNota(null); setSez({ ...s }) }} className={`${scheda} flex w-full items-center gap-3 text-left`}>
              <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-meetoo-bg-dark/30">
                {s.immagine && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urlCopertina(s.immagine) ?? ''} alt="" className="absolute inset-0 h-full w-full object-cover" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-inter text-sm font-medium text-meetoo-accent-dark">{s.nome}</span>
                <span className="block font-inter text-xs font-light text-meetoo-accent-dark/55">
                  {(() => { const n = corsi.filter((c) => c.sezione === s.nome).length; return n === 0 ? 'nessun corso' : `${n} ${n === 1 ? 'corso' : 'corsi'}` })()} · {s.pubblicata ? 'visibile' : 'nascosta'}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-meetoo-accent-dark/40" />
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-inter text-[11px] font-semibold uppercase tracking-[0.25em] text-meetoo-accent-dark/60">Corsi</h2>
          <button type="button" disabled={sezioni.length === 0} className={chiaro} onClick={() => { setNota(null); setNuovo({ sezione: sezioni[0]?.nome ?? '', titolo: '' }) }}>
            <span className="inline-flex items-center gap-1"><Plus className="h-3.5 w-3.5" /> Nuovo corso</span>
          </button>
        </div>
        {sezioni.map((s) => {
          const qui = corsi.filter((c) => c.sezione === s.nome)
          if (qui.length === 0) return null
          return (
            <div key={s.id} className="mb-4">
              <p className="mb-2 font-inter text-sm font-semibold text-meetoo-accent-dark">{s.nome}</p>
              <div className="space-y-2">
                {qui.map((c) => (
                  <Link key={c.id} href={`/admin/contenuti/${c.id}`} className={`${scheda} flex items-center justify-between gap-3`}>
                    <span className="min-w-0">
                      <span className="block font-inter text-sm font-medium text-meetoo-accent-dark">{c.titolo}</span>
                      <span className="block font-inter text-xs font-light text-meetoo-accent-dark/55">
                        {c.lezioni} {c.lezioni === 1 ? 'lezione' : 'lezioni'} · {c.gratuito ? 'libero' : euro(c.prezzo ?? 0)} · {c.pubblicato ? 'pubblicato' : 'bozza, le clienti non lo vedono'}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-meetoo-accent-dark/40" />
                  </Link>
                ))}
              </div>
            </div>
          )
        })}
        {corsi.length === 0 && <p className="font-inter text-sm font-light text-meetoo-accent-dark/60">Ancora nessun corso.</p>}
      </section>

      <FoglioModifica aperto={!!sez} onChiudi={() => setSez(null)}>
        {sez && (
          <div className="space-y-4">
            <h2 className="font-inter text-xl font-extrabold text-meetoo-accent-dark">{sez.id ? 'Modifica specialità' : 'Nuova specialità'}</h2>
            <label className="block">
              <span className={etichetta}>Nome</span>
              <input className={campo} value={sez.nome} maxLength={40} onChange={(e) => setSez({ ...sez, nome: e.target.value })} placeholder="Per esempio Pilates Mat" />
            </label>
            <div>
              <span className={etichetta}>Immagine della carta</span>
              <div className="flex items-center gap-3">
                {sez.immagine && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urlCopertina(sez.immagine) ?? ''} alt="" className="h-20 w-16 rounded-xl object-cover" />
                )}
                <button type="button" className={chiaro} disabled={carica} onClick={() => foto.current?.click()}>
                  {carica ? 'Carico…' : sez.immagine ? 'Cambia foto' : 'Scegli foto'}
                </button>
                <input ref={foto} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && scegliFoto(e.target.files[0])} />
              </div>
            </div>
            <div>
              <span className={etichetta}>Le clienti la vedono?</span>
              <div className="flex gap-2">
                <button type="button" className={scelta(sez.pubblicata)} onClick={() => setSez({ ...sez, pubblicata: true })}>Sì</button>
                <button type="button" className={scelta(!sez.pubblicata)} onClick={() => setSez({ ...sez, pubblicata: false })}>Non ancora</button>
              </div>
            </div>
            {nota && <p className={`font-inter text-sm ${nota.ok ? 'text-meetoo-accent-dark' : 'text-red-700'}`}>{nota.testo}</p>}
            <button
              type="button"
              className={scuro}
              disabled={inCorso || carica}
              onClick={() =>
                parti(async () => {
                  const r = await salvaSezione(sez)
                  setNota({ ok: r.ok, testo: r.messaggio ?? '' })
                  if (r.ok) { setSez(null); router.refresh() }
                })
              }
            >
              Salva
            </button>
            {sez.id && (
              <button
                type="button"
                className="w-full font-inter text-xs uppercase tracking-widest text-red-700"
                disabled={inCorso}
                onClick={() =>
                  confirm('Eliminare questa specialità?') &&
                  parti(async () => {
                    const r = await eliminaSezione(sez.id!)
                    setNota({ ok: r.ok, testo: r.messaggio ?? '' })
                    if (r.ok) { setSez(null); router.refresh() }
                  })
                }
              >
                Elimina specialità
              </button>
            )}
          </div>
        )}
      </FoglioModifica>

      <FoglioModifica aperto={!!nuovo} onChiudi={() => setNuovo(null)}>
        {nuovo && (
          <div className="space-y-4">
            <h2 className="font-inter text-xl font-extrabold text-meetoo-accent-dark">Nuovo corso</h2>
            <div>
              <span className={etichetta}>Specialità</span>
              <div className="flex flex-wrap gap-2">
                {sezioni.map((s) => (
                  <button key={s.id} type="button" className={scelta(nuovo.sezione === s.nome)} onClick={() => setNuovo({ ...nuovo, sezione: s.nome })}>{s.nome}</button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className={etichetta}>Titolo</span>
              <input className={campo} value={nuovo.titolo} maxLength={120} onChange={(e) => setNuovo({ ...nuovo, titolo: e.target.value })} />
            </label>
            <p className="font-inter text-xs font-light text-meetoo-accent-dark/60">Il corso nasce come bozza: le clienti lo vedono solo quando lo pubblichi.</p>
            {nota && <p className={`font-inter text-sm ${nota.ok ? 'text-meetoo-accent-dark' : 'text-red-700'}`}>{nota.testo}</p>}
            <button
              type="button"
              className={scuro}
              disabled={inCorso}
              onClick={() =>
                parti(async () => {
                  const r = await salvaCorso({ sezione: nuovo.sezione, titolo: nuovo.titolo, descrizione: '', copertina: null, gratuito: true, prezzo: '', pubblicato: false })
                  setNota({ ok: r.ok, testo: r.messaggio ?? '' })
                  if (r.ok && r.id) router.push(`/admin/contenuti/${r.id}`)
                })
              }
            >
              Crea e continua
            </button>
          </div>
        )}
      </FoglioModifica>
    </div>
  )
}
