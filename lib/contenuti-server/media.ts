import 'server-only'
import { createHash } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { type Corso, lezioneAperta } from '@/lib/contenuti'

/**
 * Cosa si consegna al telefono per ogni lezione che la cliente puo' aprire:
 * - video: l'indirizzo del lettore di Bunny con un gettone che scade (chi lo copia non lo riusa);
 * - audio: un indirizzo firmato dello spazio «contenuti», valido due ore;
 * - testo: il testo.
 * Le lezioni chiuse non ricevono niente.
 */
export type Media = { tipo: 'video'; url: string } | { tipo: 'audio'; url: string } | { tipo: 'testo'; testo: string } | { tipo: 'manca' }

const DUE_ORE = 2 * 60 * 60

/** Lettore Bunny con token: sha256(chiave + id video + scadenza), in esadecimale. */
export function urlBunny(videoId: string): string | null {
  const lib = process.env.BUNNY_STREAM_LIBRARY_ID
  const chiave = process.env.BUNNY_STREAM_TOKEN_KEY
  if (!lib) return null
  const base = `https://iframe.mediadelivery.net/embed/${lib}/${videoId}?autoplay=false&preload=true&responsive=true`
  if (!chiave) return base
  const scade = Math.floor(Date.now() / 1000) + DUE_ORE
  const token = createHash('sha256').update(chiave + videoId + scade).digest('hex')
  return `${base}&token=${token}&expires=${scade}`
}

export async function mediaDelCorso(corso: Corso): Promise<Record<string, Media>> {
  const aperte = corso.lezioni.filter((l) => lezioneAperta(corso, l))
  if (aperte.length === 0) return {}
  const db = createAdminClient()
  const { data } = await db
    .from('contenuti_media')
    .select('lezione_id, bunny_video, audio_path, testo')
    .in('lezione_id', aperte.map((l) => l.id))
  const righe = new Map((data ?? []).map((r) => [r.lezione_id as string, r]))
  const esito: Record<string, Media> = {}
  for (const l of aperte) {
    const r = righe.get(l.id)
    if (l.tipo === 'testo' && r?.testo) esito[l.id] = { tipo: 'testo', testo: r.testo }
    else if (l.tipo === 'video' && r?.bunny_video) {
      const url = urlBunny(r.bunny_video)
      esito[l.id] = url ? { tipo: 'video', url } : { tipo: 'manca' }
    } else if (l.tipo === 'audio' && r?.audio_path) {
      const { data: f } = await db.storage.from('contenuti').createSignedUrl(r.audio_path, DUE_ORE)
      esito[l.id] = f?.signedUrl ? { tipo: 'audio', url: f.signedUrl } : { tipo: 'manca' }
    } else esito[l.id] = { tipo: 'manca' }
  }
  return esito
}

/** Gli allegati del corso, con l'indirizzo firmato solo se il corso e' suo o libero. */
export async function allegatiDelCorso(corso: Corso): Promise<{ id: string; titolo: string; url: string | null }[]> {
  if (corso.allegati.length === 0) return []
  if (!corso.sbloccato) return corso.allegati.map((a) => ({ id: a.id, titolo: a.titolo, url: null }))
  const db = createAdminClient()
  const { data } = await db.from('contenuti_allegati').select('id, file_path').in('id', corso.allegati.map((a) => a.id))
  const percorsi = new Map((data ?? []).map((r) => [r.id as string, r.file_path as string]))
  return Promise.all(
    corso.allegati.map(async (a) => {
      const p = percorsi.get(a.id)
      const { data: f } = p ? await db.storage.from('contenuti').createSignedUrl(p, DUE_ORE, { download: true }) : { data: null }
      return { id: a.id, titolo: a.titolo, url: f?.signedUrl ?? null }
    }),
  )
}
