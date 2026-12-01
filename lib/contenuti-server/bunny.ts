import 'server-only'
import { createHash } from 'node:crypto'

/**
 * Bunny Stream: dove stanno i video dei corsi (account di Mee Too, non quello di LUMA).
 * Variabili su Vercel: BUNNY_STREAM_LIBRARY_ID, BUNNY_STREAM_API_KEY (per caricare e cancellare),
 * BUNNY_STREAM_TOKEN_KEY (per i gettoni del lettore, vedi media.ts).
 * Il video non passa dal nostro server: il telefono o il computer dello studio lo manda
 * direttamente a Bunny, con una firma che vale poche ore e solo per quel video.
 */
export const bunnyAttivo = () => !!(process.env.BUNNY_STREAM_LIBRARY_ID?.trim() && process.env.BUNNY_STREAM_API_KEY?.trim())

export async function creaVideoBunny(titolo: string): Promise<{ videoId: string; libreria: string; scade: number; firma: string } | null> {
  const lib = process.env.BUNNY_STREAM_LIBRARY_ID?.trim()
  const key = process.env.BUNNY_STREAM_API_KEY?.trim()
  if (!lib || !key) return null
  const r = await fetch(`https://video.bunnycdn.com/library/${lib}/videos`, {
    method: 'POST',
    headers: { AccessKey: key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ title: titolo.slice(0, 200) }),
  })
  if (!r.ok) {
    console.error('[bunny] crea video:', r.status, await r.text().catch(() => ''))
    return null
  }
  const { guid } = (await r.json()) as { guid: string }
  const scade = Math.floor(Date.now() / 1000) + 6 * 60 * 60
  // firma del caricamento TUS: sha256(libreria + chiave + scadenza + id video)
  const firma = createHash('sha256').update(lib + key + scade + guid).digest('hex')
  return { videoId: guid, libreria: lib, scade, firma }
}

export async function cancellaVideoBunny(videoId: string): Promise<void> {
  const lib = process.env.BUNNY_STREAM_LIBRARY_ID?.trim()
  const key = process.env.BUNNY_STREAM_API_KEY?.trim()
  if (!lib || !key) return
  await fetch(`https://video.bunnycdn.com/library/${lib}/videos/${videoId}`, { method: 'DELETE', headers: { AccessKey: key } }).catch(() => {})
}
