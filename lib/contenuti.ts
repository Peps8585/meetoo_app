import type { SupabaseClient } from '@supabase/supabase-js'

// Contenuti online dello studio (Mattia 01/12/2026): corsi con lezioni video, gratuiti o a
// pagamento. Titoli e durate li vedono tutte le clienti; il video solo chi puo' guardarlo.

export type TipoLezione = 'video' | 'audio' | 'testo'
export type Lezione = { id: string; titolo: string; durata_min: number | null; ordine: number; tipo: TipoLezione; libera: boolean }

export type Corso = {
  id: string
  sezione: string
  titolo: string
  descrizione: string | null
  copertina: string | null
  gratuito: boolean
  prezzo: number | null
  ordine: number
  lezioni: Lezione[]
  allegati: { id: string; titolo: string; ordine: number }[]
  sbloccato: boolean
}

export const euro = (n: number) =>
  new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0 }).format(n)

export const durataTotale = (c: Pick<Corso, 'lezioni'>) => c.lezioni.reduce((t, l) => t + (l.durata_min ?? 0), 0)

/** I corsi pubblicati con le loro lezioni, e se la cliente puo' guardarli. */
export async function corsi(supabase: SupabaseClient, userId: string): Promise<Corso[]> {
  const [{ data: righe }, { data: accessi }] = await Promise.all([
    supabase
      .from('contenuti_corsi')
      .select('id, sezione, titolo, descrizione, copertina, gratuito, prezzo, ordine, lezioni:contenuti_lezioni(id, titolo, durata_min, ordine, tipo, libera), allegati:contenuti_allegati(id, titolo, ordine)')
      .eq('pubblicato', true)
      .order('ordine'),
    supabase.from('contenuti_accessi').select('corso_id').eq('client_id', userId),
  ])
  const miei = new Set((accessi ?? []).map((a: { corso_id: string }) => a.corso_id))
  return ((righe ?? []) as Omit<Corso, 'sbloccato'>[]).map((c) => ({
    ...c,
    prezzo: c.prezzo == null ? null : Number(c.prezzo),
    lezioni: [...(c.lezioni ?? [])].sort((a, b) => a.ordine - b.ordine),
    allegati: [...(c.allegati ?? [])].sort((a, b) => a.ordine - b.ordine),
    sbloccato: c.gratuito || miei.has(c.id),
  }))
}

/** Le sezioni nell'ordine in cui compaiono la prima volta (Pilates Mat, Meditazione, ...). */
export function sezioni(lista: Corso[]): string[] {
  return [...new Set(lista.map((c) => c.sezione))]
}

export type Sezione = { id: string; nome: string; slug: string; immagine: string | null; ordine: number }

/** Le specialita' pubblicate, nell'ordine scelto dallo studio. */
export async function sezioniStudio(supabase: SupabaseClient): Promise<Sezione[]> {
  const { data } = await supabase
    .from('contenuti_sezioni')
    .select('id, nome, slug, immagine, ordine')
    .eq('pubblicata', true)
    .order('ordine')
  return (data ?? []) as Sezione[]
}

/** Si puo' aprire questa lezione? Si', se il corso e' libero o suo, o se e' la lezione introduttiva. */
export const lezioneAperta = (c: Pick<Corso, 'sbloccato'>, l: Pick<Lezione, 'libera'>) => c.sbloccato || l.libera

/** La copertina: un indirizzo intero (foto del sito) oppure un file dello spazio pubblico «contenuti-copertine». */
export function urlCopertina(c: string | null): string | null {
  if (!c) return null
  if (/^https?:\/\//.test(c)) return c
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/contenuti-copertine/${c}`
}
