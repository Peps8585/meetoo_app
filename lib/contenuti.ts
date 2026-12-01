import type { SupabaseClient } from '@supabase/supabase-js'

// Contenuti online dello studio (Mattia 01/12/2026): corsi con lezioni video, gratuiti o a
// pagamento. Titoli e durate li vedono tutte le clienti; il video solo chi puo' guardarlo.

export type TipoLezione = 'video' | 'audio' | 'testo'
export type Lezione = {
  id: string
  titolo: string
  durata_min: number | null
  ordine: number
  tipo: TipoLezione
  libera: boolean
  /** si puo' aprire adesso (corso suo o libero, lezione libera, e nei corsi a goccia la precedente e' finita) */
  aperta: boolean
  /** la cliente l'ha segnata come finita */
  finita: boolean
  /** chiusa solo perche' la precedente non e' ancora finita (corso a goccia) */
  inAttesa: boolean
}

export type Corso = {
  id: string
  sezione: string
  titolo: string
  descrizione: string | null
  copertina: string | null
  gratuito: boolean
  prezzo: number | null
  ordine: number
  pubblicato: boolean
  a_goccia: boolean
  lezioni: Lezione[]
  allegati: { id: string; titolo: string; ordine: number }[]
  sbloccato: boolean
}

export const euro = (n: number) =>
  new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0 }).format(n)

export const durataTotale = (c: Pick<Corso, 'lezioni'>) => c.lezioni.reduce((t, l) => t + (l.durata_min ?? 0), 0)

/**
 * I corsi con le loro lezioni, e se chi guarda puo' aprirli. Le clienti vedono solo i corsi
 * pubblicati (lo decidono le regole del database); lo studio vede anche le bozze e apre tutto,
 * cosi' puo' controllare un corso dall'app prima di renderlo visibile.
 */
export async function corsi(supabase: SupabaseClient, userId: string): Promise<Corso[]> {
  const [{ data: righe }, { data: accessi }, { data: chi }, { data: fatte }] = await Promise.all([
    supabase
      .from('contenuti_corsi')
      .select('id, sezione, titolo, descrizione, copertina, gratuito, prezzo, ordine, pubblicato, a_goccia, lezioni:contenuti_lezioni(id, titolo, durata_min, ordine, tipo, libera), allegati:contenuti_allegati(id, titolo, ordine)')
      .order('ordine'),
    supabase.from('contenuti_accessi').select('corso_id').eq('client_id', userId),
    supabase.from('profiles').select('role').eq('id', userId).maybeSingle(),
    supabase.from('contenuti_progressi').select('lezione_id').eq('client_id', userId),
  ])
  const finite = new Set((fatte ?? []).map((f: { lezione_id: string }) => f.lezione_id))
  const studio = chi?.role === 'admin'
  const miei = new Set((accessi ?? []).map((a: { corso_id: string }) => a.corso_id))
  return ((righe ?? []) as (Omit<Corso, 'sbloccato' | 'lezioni'> & { lezioni: Omit<Lezione, 'aperta' | 'finita' | 'inAttesa'>[] })[]).map((c) => {
    const sbloccato = studio || c.gratuito || miei.has(c.id)
    const ordinate = [...(c.lezioni ?? [])].sort((a, b) => a.ordine - b.ordine)
    let precedenteFinita = true
    const lezioni: Lezione[] = ordinate.map((l, i) => {
      const finita = finite.has(l.id)
      const permessa = sbloccato || l.libera
      // a goccia: la prima si apre subito, le altre quando la precedente e' finita (lo studio apre tutto)
      const goccia = c.a_goccia && !studio && i > 0 && !precedenteFinita
      precedenteFinita = finita
      return { ...l, finita, aperta: permessa && !goccia, inAttesa: permessa && goccia }
    })
    return {
      ...c,
      prezzo: c.prezzo == null ? null : Number(c.prezzo),
      lezioni,
      allegati: [...(c.allegati ?? [])].sort((a, b) => a.ordine - b.ordine),
      sbloccato,
    }
  })
}

/** Le sezioni nell'ordine in cui compaiono la prima volta (Pilates Mat, Meditazione, ...). */
export function sezioni(lista: Corso[]): string[] {
  return [...new Set(lista.map((c) => c.sezione))]
}

export type Sezione = { id: string; nome: string; slug: string; immagine: string | null; ordine: number }

/** Le specialita' (alle clienti solo quelle visibili, allo studio tutte), nell'ordine scelto. */
export async function sezioniStudio(supabase: SupabaseClient): Promise<Sezione[]> {
  const { data } = await supabase
    .from('contenuti_sezioni')
    .select('id, nome, slug, immagine, ordine')
    .order('ordine')
  return (data ?? []) as Sezione[]
}

/** Si puo' aprire questa lezione? Si', se il corso e' libero o suo, o se e' la lezione introduttiva. */
export const lezioneAperta = (_c: Pick<Corso, 'sbloccato'>, l: Pick<Lezione, 'aperta'>) => l.aperta

/** La copertina: un indirizzo intero (foto del sito) oppure un file dello spazio pubblico «contenuti-copertine». */
export function urlCopertina(c: string | null): string | null {
  if (!c) return null
  if (/^https?:\/\//.test(c)) return c
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/contenuti-copertine/${c}`
}
