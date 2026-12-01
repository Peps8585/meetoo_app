'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, FileText, Headphones, Paperclip, Play, Plus } from 'lucide-react'
import { Upload } from 'tus-js-client'
import { createClient } from '@/lib/supabase/client'
import FoglioModifica from '@/components/FoglioModifica'
import { urlCopertina } from '@/lib/contenuti'
import { campo, chiaro, etichetta, nomeFile, preparaFoto, scelta, scheda, scuro } from '@/components/contenuti/stile'
import {
  aggiungiAllegato,
  collegaAudio,
  collegaVideo,
  eliminaAllegato,
  eliminaCorso,
  eliminaLezione,
  preparaVideo,
  salvaCorso,
  salvaLezione,
  spostaLezione,
} from '../actions'

export type FileLezione = { tipo: 'video' } | { tipo: 'audio' } | { tipo: 'testo'; testo: string }
type Lezione = { id: string; titolo: string; durata_min: number | null; ordine: number; tipo: 'video' | 'audio' | 'testo'; libera: boolean }
type Corso = {
  id: string
  sezione: string
  titolo: string
  descrizione: string | null
  copertina: string | null
  gratuito: boolean
  prezzo: number | null
  pubblicato: boolean
  a_goccia: boolean
  lezioni: Lezione[]
  allegati: { id: string; titolo: string }[]
}
type BozzaLezione = { id?: string; titolo: string; tipo: 'video' | 'audio' | 'testo'; durata: string; libera: boolean; testo: string }

const TIPI = [
  { v: 'video', t: 'Video', I: Play },
  { v: 'audio', t: 'Audio', I: Headphones },
  { v: 'testo', t: 'Da leggere', I: FileText },
] as const

export default function EditorCorso({ studioId, corso, sezioni, file, video }: { studioId: string; corso: Corso; sezioni: string[]; file: Record<string, FileLezione>; video: boolean }) {
  const router = useRouter()
  const [c, setC] = useState({ ...corso, descrizione: corso.descrizione ?? '', prezzo: corso.prezzo == null ? '' : String(corso.prezzo).replace('.', ',') })
  const [lez, setLez] = useState<BozzaLezione | null>(null)
  const [all, setAll] = useState<{ titolo: string; file: File | null } | null>(null)
  const [nota, setNota] = useState<{ ok: boolean; testo: string } | null>(null)
  const [avanzamento, setAvanzamento] = useState<string | null>(null)
  const [inCorso, parti] = useTransition()
  const copertina = useRef<HTMLInputElement>(null)
  const fileLezione = useRef<HTMLInputElement>(null)

  const esito = (r: { ok: boolean; messaggio?: string }) => setNota({ ok: r.ok, testo: r.messaggio ?? (r.ok ? 'Fatto.' : 'Non è andata a buon fine. Riprova.') })

  async function scegliCopertina(f: File) {
    setAvanzamento('Carico la copertina…')
    const percorso = `${studioId}/corsi/${Date.now()}.jpg`
    const { error } = await createClient().storage.from('contenuti-copertine').upload(percorso, await preparaFoto(f), { contentType: 'image/jpeg' })
    setAvanzamento(null)
    if (error) return setNota({ ok: false, testo: 'Non è stato possibile caricare la copertina.' })
    setC((x) => ({ ...x, copertina: percorso }))
  }

  function salvaDati() {
    parti(async () => {
      const r = await salvaCorso({ id: c.id, sezione: c.sezione, titolo: c.titolo, descrizione: c.descrizione, copertina: c.copertina, gratuito: c.gratuito, prezzo: c.prezzo, pubblicato: c.pubblicato, a_goccia: c.a_goccia })
      esito(r)
      router.refresh()
    })
  }

  /** Salva la lezione e, se c'e', carica il suo file (audio nello spazio dell'app, video su Bunny). */
  async function salvaLez(f: File | null) {
    if (!lez) return
    setNota(null)
    const r = await salvaLezione({ id: lez.id, corsoId: c.id, titolo: lez.titolo, tipo: lez.tipo, durata: lez.durata, libera: lez.libera, testo: lez.tipo === 'testo' ? lez.testo : undefined })
    if (!r.ok || !r.id) return esito(r)
    const id = r.id
    if (f && lez.tipo === 'audio') {
      setAvanzamento('Carico l’audio…')
      const percorso = `${studioId}/audio/${id}-${Date.now()}-${nomeFile(f.name)}`
      const { error } = await createClient().storage.from('contenuti').upload(percorso, f, { contentType: f.type || 'audio/mpeg' })
      setAvanzamento(null)
      if (error) return setNota({ ok: false, testo: 'La lezione è salvata, ma l’audio non si è caricato (massimo 50 MB). Riprova.' })
      esito(await collegaAudio(id, percorso))
    } else if (f && lez.tipo === 'video') {
      const p = await preparaVideo(id)
      if (!p.ok) return setNota({ ok: false, testo: p.messaggio })
      await new Promise<void>((fatto) => {
        const up = new Upload(f, {
          endpoint: 'https://video.bunnycdn.com/tusupload',
          retryDelays: [0, 3000, 10000, 30000],
          headers: { AuthorizationSignature: p.firma, AuthorizationExpire: String(p.scade), VideoId: p.videoId, LibraryId: p.libreria },
          metadata: { filetype: f.type, title: lez.titolo },
          onProgress: (a, b) => setAvanzamento(`Carico il video… ${Math.round((a / b) * 100)}%`),
          onError: () => { setAvanzamento(null); setNota({ ok: false, testo: 'Il video non si è caricato. Controlla la connessione e riprova.' }); fatto() },
          onSuccess: async () => { setAvanzamento(null); esito(await collegaVideo(id, p.videoId)); fatto() },
        })
        up.start()
      })
    } else esito(r)
    setLez(null)
    router.refresh()
  }

  async function salvaAll() {
    if (!all?.file) return setNota({ ok: false, testo: 'Scegli il file.' })
    setAvanzamento('Carico il materiale…')
    const percorso = `${studioId}/materiali/${c.id}-${Date.now()}-${nomeFile(all.file.name)}`
    const { error } = await createClient().storage.from('contenuti').upload(percorso, all.file, { contentType: all.file.type || 'application/octet-stream' })
    setAvanzamento(null)
    if (error) return setNota({ ok: false, testo: 'Il file non si è caricato (massimo 50 MB). Riprova.' })
    const r = await aggiungiAllegato(c.id, all.titolo || all.file.name, percorso)
    esito(r)
    if (r.ok) { setAll(null); router.refresh() }
  }

  const statoFile = (l: Lezione) => {
    const f = file[l.id]
    if (!f) return l.tipo === 'testo' ? 'testo da scrivere' : 'manca il file'
    if (f.tipo !== l.tipo) return 'manca il file'
    return f.tipo === 'video' ? 'video caricato' : f.tipo === 'audio' ? 'audio caricato' : 'testo pronto'
  }

  return (
    <div className="space-y-8">
      {nota && <p className={`rounded-xl px-4 py-3 font-inter text-sm ${nota.ok ? 'bg-white/70 text-meetoo-accent-dark' : 'bg-red-50 text-red-700'}`}>{nota.testo}</p>}
      {avanzamento && <p className="rounded-xl bg-amber-50 px-4 py-3 font-inter text-sm text-amber-900">{avanzamento} Non chiudere la pagina.</p>}

      {/* ── dati del corso ── */}
      <section className={`${scheda} space-y-4`}>
        <div>
          <span className={etichetta}>Specialità</span>
          <div className="flex flex-wrap gap-2">
            {sezioni.map((s) => (
              <button key={s} type="button" className={scelta(c.sezione === s)} onClick={() => setC({ ...c, sezione: s })}>{s}</button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className={etichetta}>Titolo</span>
          <input className={campo} value={c.titolo} maxLength={120} onChange={(e) => setC({ ...c, titolo: e.target.value })} />
        </label>
        <label className="block">
          <span className={etichetta}>Descrizione (cosa trova chi lo apre)</span>
          <textarea className={`${campo} min-h-24`} value={c.descrizione} maxLength={2000} onChange={(e) => setC({ ...c, descrizione: e.target.value })} />
        </label>
        <div>
          <span className={etichetta}>Copertina</span>
          <div className="flex items-center gap-3">
            {c.copertina && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={urlCopertina(c.copertina) ?? ''} alt="" className="h-16 w-28 rounded-xl object-cover" />
            )}
            <button type="button" className={chiaro} onClick={() => copertina.current?.click()}>{c.copertina ? 'Cambia' : 'Scegli foto'}</button>
            <input ref={copertina} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && scegliCopertina(e.target.files[0])} />
          </div>
        </div>
        <div>
          <span className={etichetta}>Prezzo</span>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={scelta(c.gratuito)} onClick={() => setC({ ...c, gratuito: true })}>Libero</button>
            <button type="button" className={scelta(!c.gratuito)} onClick={() => setC({ ...c, gratuito: false })}>A pagamento</button>
            {!c.gratuito && (
              <label className="flex items-center gap-2 font-inter text-sm text-meetoo-accent-dark">
                <input className={`${campo} w-24`} inputMode="decimal" value={c.prezzo} onChange={(e) => setC({ ...c, prezzo: e.target.value })} placeholder="19" /> €
              </label>
            )}
          </div>
          {!c.gratuito && <p className="mt-1.5 font-inter text-xs font-light text-meetoo-accent-dark/55">Sopra 77,47 € al pagamento si aggiungono 2 € di marca da bollo, come per i pacchetti.</p>}
        </div>
        <div>
          <span className={etichetta}>Le clienti lo vedono?</span>
          <div className="flex gap-2">
            <button type="button" className={scelta(c.pubblicato)} onClick={() => setC({ ...c, pubblicato: true })}>Pubblicato</button>
            <button type="button" className={scelta(!c.pubblicato)} onClick={() => setC({ ...c, pubblicato: false })}>Bozza</button>
          </div>
        </div>
        <div>
          <span className={etichetta}>Lezioni a goccia</span>
          <div className="flex gap-2">
            <button type="button" className={scelta(!c.a_goccia)} onClick={() => setC({ ...c, a_goccia: false })}>Tutte subito</button>
            <button type="button" className={scelta(c.a_goccia)} onClick={() => setC({ ...c, a_goccia: true })}>Una alla volta</button>
          </div>
          <p className="mt-1.5 font-inter text-xs font-light text-meetoo-accent-dark/55">
            Una alla volta: la lezione dopo si apre quando la cliente tocca «Ho finito questa lezione» su quella prima.
          </p>
        </div>
        <button type="button" className={scuro} disabled={inCorso} onClick={salvaDati}>Salva il corso</button>
      </section>

      {/* ── lezioni ── */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-inter text-[11px] font-semibold uppercase tracking-[0.25em] text-meetoo-accent-dark/60">Lezioni</h2>
          <button type="button" className={chiaro} onClick={() => { setNota(null); setLez({ titolo: '', tipo: 'video', durata: '', libera: c.lezioni.length === 0, testo: '' }) }}>
            <span className="inline-flex items-center gap-1"><Plus className="h-3.5 w-3.5" /> Lezione</span>
          </button>
        </div>
        {!c.gratuito && !c.lezioni.some((l) => l.libera) && c.lezioni.length > 0 && (
          <p className="mb-2 font-inter text-xs font-light text-meetoo-accent-dark/60">Consiglio: segna come libera la lezione introduttiva, così chi non ha ancora il corso può guardarla.</p>
        )}
        <div className="space-y-2">
          {c.lezioni.map((l, i) => {
            const T = TIPI.find((t) => t.v === l.tipo)!
            return (
              <div key={l.id} className={`${scheda} flex items-center gap-3`}>
                <T.I className="h-4 w-4 shrink-0 text-meetoo-accent-dark/50" />
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => { setNota(null); const f = file[l.id]; setLez({ id: l.id, titolo: l.titolo, tipo: l.tipo, durata: l.durata_min ? String(l.durata_min) : '', libera: l.libera, testo: f?.tipo === 'testo' ? f.testo : '' }) }}
                >
                  <span className="block font-inter text-sm font-medium text-meetoo-accent-dark">{i + 1}. {l.titolo}</span>
                  <span className="block font-inter text-xs font-light text-meetoo-accent-dark/55">
                    {[l.durata_min ? `${l.durata_min} min` : null, statoFile(l), l.libera ? 'libera per tutte' : null].filter(Boolean).join(' · ')}
                  </span>
                </button>
                <button type="button" aria-label="Sposta su" disabled={i === 0 || inCorso} className="p-1 disabled:opacity-20" onClick={() => parti(async () => { await spostaLezione(l.id, -1); router.refresh() })}>
                  <ArrowUp className="h-4 w-4 text-meetoo-accent-dark/60" />
                </button>
                <button type="button" aria-label="Sposta giù" disabled={i === c.lezioni.length - 1 || inCorso} className="p-1 disabled:opacity-20" onClick={() => parti(async () => { await spostaLezione(l.id, 1); router.refresh() })}>
                  <ArrowDown className="h-4 w-4 text-meetoo-accent-dark/60" />
                </button>
              </div>
            )
          })}
        </div>
      </section>

      {/* ── materiali ── */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-inter text-[11px] font-semibold uppercase tracking-[0.25em] text-meetoo-accent-dark/60">Materiali (schede, PDF, bonus)</h2>
          <button type="button" className={chiaro} onClick={() => { setNota(null); setAll({ titolo: '', file: null }) }}>
            <span className="inline-flex items-center gap-1"><Plus className="h-3.5 w-3.5" /> Materiale</span>
          </button>
        </div>
        <div className="space-y-2">
          {c.allegati.map((a) => (
            <div key={a.id} className={`${scheda} flex items-center gap-3`}>
              <Paperclip className="h-4 w-4 shrink-0 text-meetoo-accent-dark/50" />
              <span className="min-w-0 flex-1 font-inter text-sm font-medium text-meetoo-accent-dark">{a.titolo}</span>
              <button type="button" className="font-inter text-[11px] uppercase tracking-widest text-red-700" onClick={() => confirm(`Eliminare «${a.titolo}»?`) && parti(async () => { esito(await eliminaAllegato(a.id)); router.refresh() })}>
                Elimina
              </button>
            </div>
          ))}
          {c.allegati.length === 0 && <p className="font-inter text-sm font-light text-meetoo-accent-dark/60">Nessun materiale. Le clienti li scaricano dalla pagina del corso.</p>}
        </div>
      </section>

      <button
        type="button"
        className="w-full font-inter text-xs uppercase tracking-widest text-red-700"
        onClick={() => confirm('Eliminare tutto il corso, con lezioni e materiali?') && parti(async () => { const r = await eliminaCorso(c.id); esito(r); if (r.ok) router.push('/admin/contenuti') })}
      >
        Elimina il corso
      </button>

      <FoglioModifica aperto={!!lez} onChiudi={() => !avanzamento && setLez(null)}>
        {lez && (
          <div className="space-y-4">
            <h2 className="font-inter text-xl font-extrabold text-meetoo-accent-dark">{lez.id ? 'Modifica lezione' : 'Nuova lezione'}</h2>
            <label className="block">
              <span className={etichetta}>Titolo</span>
              <input className={campo} value={lez.titolo} maxLength={120} onChange={(e) => setLez({ ...lez, titolo: e.target.value })} />
            </label>
            <div>
              <span className={etichetta}>Tipo</span>
              <div className="flex flex-wrap gap-2">
                {TIPI.map((t) => (
                  <button key={t.v} type="button" className={scelta(lez.tipo === t.v)} onClick={() => setLez({ ...lez, tipo: t.v })}>{t.t}</button>
                ))}
              </div>
            </div>
            {lez.tipo === 'testo' ? (
              <label className="block">
                <span className={etichetta}>Testo della lezione</span>
                <textarea className={`${campo} min-h-40`} value={lez.testo} maxLength={20000} onChange={(e) => setLez({ ...lez, testo: e.target.value })} />
              </label>
            ) : (
              <div>
                <span className={etichetta}>{lez.tipo === 'video' ? 'File del video' : 'File audio (MP3 o M4A, massimo 50 MB)'}</span>
                {lez.tipo === 'video' && !video ? (
                  <p className="font-inter text-sm font-light text-amber-900">Lo spazio dei video non è ancora collegato: puoi salvare la lezione e aggiungere il video dopo.</p>
                ) : (
                  <input
                    ref={fileLezione}
                    type="file"
                    accept={lez.tipo === 'video' ? 'video/*' : 'audio/*'}
                    className="block w-full font-inter text-sm text-meetoo-accent-dark"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (!f) return
                      // la durata mostrata alle clienti viene dal file vero (DESIGN 01/12)
                      const m = document.createElement(lez.tipo === 'video' ? 'video' : 'audio')
                      m.preload = 'metadata'
                      m.onloadedmetadata = () => {
                        if (Number.isFinite(m.duration)) setLez((x) => (x ? { ...x, durata: String(Math.max(1, Math.round(m.duration / 60))) } : x))
                        URL.revokeObjectURL(m.src)
                      }
                      m.src = URL.createObjectURL(f)
                    }}
                  />
                )}
                {lez.id && file[lez.id]?.tipo === lez.tipo && <p className="mt-1 font-inter text-xs font-light text-meetoo-accent-dark/55">C’è già un file: scegline uno solo se vuoi sostituirlo.</p>}
              </div>
            )}
            <label className="block">
              <span className={etichetta}>Durata in minuti</span>
              <input className={`${campo} w-28`} inputMode="numeric" value={lez.durata} onChange={(e) => setLez({ ...lez, durata: e.target.value })} />
            </label>
            <div>
              <span className={etichetta}>Lezione libera per tutte?</span>
              <div className="flex gap-2">
                <button type="button" className={scelta(lez.libera)} onClick={() => setLez({ ...lez, libera: true })}>Sì, è l’introduzione</button>
                <button type="button" className={scelta(!lez.libera)} onClick={() => setLez({ ...lez, libera: false })}>No</button>
              </div>
            </div>
            <button type="button" className={scuro} disabled={!!avanzamento} onClick={() => salvaLez(fileLezione.current?.files?.[0] ?? null)}>
              {avanzamento ?? 'Salva la lezione'}
            </button>
            {lez.id && (
              <button
                type="button"
                className="w-full font-inter text-xs uppercase tracking-widest text-red-700"
                disabled={!!avanzamento}
                onClick={() => confirm('Eliminare questa lezione e il suo file?') && parti(async () => { esito(await eliminaLezione(lez.id!)); setLez(null); router.refresh() })}
              >
                Elimina lezione
              </button>
            )}
          </div>
        )}
      </FoglioModifica>

      <FoglioModifica aperto={!!all} onChiudi={() => !avanzamento && setAll(null)}>
        {all && (
          <div className="space-y-4">
            <h2 className="font-inter text-xl font-extrabold text-meetoo-accent-dark">Nuovo materiale</h2>
            <label className="block">
              <span className={etichetta}>Nome (come lo vede la cliente)</span>
              <input className={campo} value={all.titolo} maxLength={120} onChange={(e) => setAll({ ...all, titolo: e.target.value })} placeholder="Per esempio Scheda degli esercizi" />
            </label>
            <label className="block">
              <span className={etichetta}>File (PDF, immagine, audio… massimo 50 MB)</span>
              <input type="file" className="block w-full font-inter text-sm text-meetoo-accent-dark" onChange={(e) => setAll({ ...all, file: e.target.files?.[0] ?? null })} />
            </label>
            <button type="button" className={scuro} disabled={!!avanzamento} onClick={salvaAll}>{avanzamento ?? 'Aggiungi'}</button>
          </div>
        )}
      </FoglioModifica>
    </div>
  )
}
