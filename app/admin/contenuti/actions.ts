'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getAdminStaff } from '@/lib/gift/staff'
import { cancellaVideoBunny, creaVideoBunny } from '@/lib/contenuti-server/bunny'

// Contenuti online, lato studio (Mattia 01/12/2026): specialita', corsi, lezioni e materiali.
// Chi puo' scrivere lo decidono le regole del database (solo admin dello studio); qui si
// controllano i campi. File di lezioni e allegati stanno in tabelle che solo il server legge.

export type Esito = { ok: boolean; messaggio?: string; id?: string }

const FOTO_DEL_SITO = /^https:\/\/www\.meetoopilates\.com\/foto\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$/

function aggiorna(corsoId?: string) {
  revalidatePath('/admin/contenuti')
  revalidatePath('/contenuti', 'layout')
  if (corsoId) revalidatePath(`/admin/contenuti/${corsoId}`)
}

const slugDi = (nome: string) =>
  nome
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

function immagineValida(v: string | null, studioId: string) {
  return !v || v.startsWith(`${studioId}/`) || FOTO_DEL_SITO.test(v)
}

/** Il corso e' di questo studio? (serve prima di scrivere nelle tabelle che solo il server legge) */
async function corsoDelloStudio(corsoId: string, studioId: string) {
  const { data } = await createAdminClient().from('contenuti_corsi').select('id').eq('id', corsoId).eq('studio_id', studioId).maybeSingle()
  return !!data
}
async function lezioneDelloStudio(lezioneId: string, studioId: string): Promise<{ corso_id: string } | null> {
  const { data } = await createAdminClient()
    .from('contenuti_lezioni')
    .select('corso_id, corso:contenuti_corsi!inner(studio_id)')
    .eq('id', lezioneId)
    .maybeSingle()
  const corso = data?.corso as unknown as { studio_id: string } | null
  return data && corso?.studio_id === studioId ? { corso_id: data.corso_id } : null
}

// ── specialita' ──────────────────────────────────────────────────────────────

export async function salvaSezione(v: { id?: string; nome: string; immagine: string | null; pubblicata: boolean; ordine: number }): Promise<Esito> {
  const staff = await getAdminStaff()
  if (!staff) return { ok: false, messaggio: 'Solo lo studio può farlo.' }
  const nome = v.nome.trim()
  if (!nome || nome.length > 40) return { ok: false, messaggio: 'Scrivi un nome breve per la specialità.' }
  if (!immagineValida(v.immagine, staff.studioId)) return { ok: false, messaggio: 'L’immagine non è valida.' }
  const supabase = await createClient()
  const riga = { nome, slug: slugDi(nome), immagine: v.immagine, pubblicata: v.pubblicata, ordine: v.ordine }
  if (v.id) {
    const { data: prima } = await supabase.from('contenuti_sezioni').select('nome').eq('id', v.id).maybeSingle()
    const { error } = await supabase.from('contenuti_sezioni').update(riga).eq('id', v.id)
    if (error) return { ok: false, messaggio: 'Non è stato possibile salvare. Il nome forse c’è già.' }
    // se cambia il nome, i corsi la seguono
    if (prima && prima.nome !== nome) await supabase.from('contenuti_corsi').update({ sezione: nome }).eq('sezione', prima.nome)
  } else {
    const { error } = await supabase.from('contenuti_sezioni').insert({ ...riga, studio_id: staff.studioId })
    if (error) return { ok: false, messaggio: 'Non è stato possibile salvare. Il nome forse c’è già.' }
  }
  aggiorna()
  return { ok: true, messaggio: 'Salvata.' }
}

export async function eliminaSezione(id: string): Promise<Esito> {
  const staff = await getAdminStaff()
  if (!staff) return { ok: false, messaggio: 'Solo lo studio può farlo.' }
  const supabase = await createClient()
  const { data: s } = await supabase.from('contenuti_sezioni').select('nome').eq('id', id).maybeSingle()
  if (!s) return { ok: false, messaggio: 'Specialità non trovata.' }
  const { count } = await supabase.from('contenuti_corsi').select('id', { count: 'exact', head: true }).eq('sezione', s.nome)
  if (count) return { ok: false, messaggio: 'Dentro ci sono ancora dei corsi: spostali o eliminali prima.' }
  await supabase.from('contenuti_sezioni').delete().eq('id', id)
  aggiorna()
  return { ok: true, messaggio: 'Eliminata.' }
}

// ── corsi ────────────────────────────────────────────────────────────────────

export type DatiCorso = {
  id?: string
  sezione: string
  titolo: string
  descrizione: string
  copertina: string | null
  gratuito: boolean
  prezzo: string // «19» o «19,50»
  pubblicato: boolean
  a_goccia?: boolean
}

export async function salvaCorso(v: DatiCorso): Promise<Esito> {
  const staff = await getAdminStaff()
  if (!staff) return { ok: false, messaggio: 'Solo lo studio può farlo.' }
  const titolo = v.titolo.trim()
  if (!titolo || titolo.length > 120) return { ok: false, messaggio: 'Scrivi il titolo del corso.' }
  if (v.descrizione.length > 2000) return { ok: false, messaggio: 'La descrizione è troppo lunga.' }
  if (!v.sezione) return { ok: false, messaggio: 'Scegli la specialità.' }
  if (!immagineValida(v.copertina, staff.studioId)) return { ok: false, messaggio: 'La copertina non è valida.' }
  const prezzo = v.gratuito ? null : Number(v.prezzo.replace(',', '.'))
  if (!v.gratuito && (!prezzo || prezzo <= 0 || prezzo > 1000)) return { ok: false, messaggio: 'Indica il prezzo in euro, per esempio 19.' }
  const supabase = await createClient()
  const riga = { sezione: v.sezione, titolo, descrizione: v.descrizione.trim() || null, copertina: v.copertina, gratuito: v.gratuito, prezzo, pubblicato: v.pubblicato, a_goccia: !!v.a_goccia }
  if (v.id) {
    const { error } = await supabase.from('contenuti_corsi').update(riga).eq('id', v.id)
    if (error) return { ok: false, messaggio: 'Non è stato possibile salvare. Riprova.' }
    aggiorna(v.id)
    return { ok: true, messaggio: 'Salvato.', id: v.id }
  }
  const { data, error } = await supabase.from('contenuti_corsi').insert({ ...riga, studio_id: staff.studioId, ordine: 99 }).select('id').single()
  if (error || !data) return { ok: false, messaggio: 'Non è stato possibile salvare. Riprova.' }
  aggiorna(data.id)
  return { ok: true, messaggio: 'Corso creato.', id: data.id }
}

export async function eliminaCorso(id: string): Promise<Esito> {
  const staff = await getAdminStaff()
  if (!staff || !(await corsoDelloStudio(id, staff.studioId))) return { ok: false, messaggio: 'Solo lo studio può farlo.' }
  const db = createAdminClient()
  const { count } = await db.from('contenuti_ordini').select('id', { count: 'exact', head: true }).eq('corso_id', id).eq('status', 'paid')
  if (count) return { ok: false, messaggio: 'Qualcuno ha già comprato questo corso: invece di eliminarlo, toglilo dalla pubblicazione.' }
  const { data: lez } = await db.from('contenuti_lezioni').select('id').eq('corso_id', id)
  for (const l of lez ?? []) await eliminaFileLezione(l.id)
  const { data: all } = await db.from('contenuti_allegati').select('file_path').eq('corso_id', id)
  if (all?.length) await db.storage.from('contenuti').remove(all.map((a) => a.file_path))
  await db.from('contenuti_ordini').delete().eq('corso_id', id).neq('status', 'paid')
  await db.from('contenuti_corsi').delete().eq('id', id)
  aggiorna()
  return { ok: true, messaggio: 'Eliminato.' }
}

// ── lezioni ──────────────────────────────────────────────────────────────────

export type DatiLezione = {
  id?: string
  corsoId: string
  titolo: string
  tipo: 'video' | 'audio' | 'testo'
  durata: string
  libera: boolean
  testo?: string
}

export async function salvaLezione(v: DatiLezione): Promise<Esito> {
  const staff = await getAdminStaff()
  if (!staff || !(await corsoDelloStudio(v.corsoId, staff.studioId))) return { ok: false, messaggio: 'Solo lo studio può farlo.' }
  const titolo = v.titolo.trim()
  if (!titolo || titolo.length > 120) return { ok: false, messaggio: 'Scrivi il titolo della lezione.' }
  const durata = v.durata.trim() ? Math.round(Number(v.durata)) : null
  if (durata !== null && (!Number.isFinite(durata) || durata < 1 || durata > 600)) return { ok: false, messaggio: 'La durata va in minuti, per esempio 12.' }
  if (v.tipo === 'testo' && v.testo !== undefined && v.testo.length > 20000) return { ok: false, messaggio: 'Il testo è troppo lungo.' }
  const supabase = await createClient()
  const riga = { titolo, tipo: v.tipo, durata_min: durata, libera: v.libera }
  let id = v.id
  if (id) {
    const { error } = await supabase.from('contenuti_lezioni').update(riga).eq('id', id).eq('corso_id', v.corsoId)
    if (error) return { ok: false, messaggio: 'Non è stato possibile salvare. Riprova.' }
  } else {
    const { data: ultima } = await supabase.from('contenuti_lezioni').select('ordine').eq('corso_id', v.corsoId).order('ordine', { ascending: false }).limit(1).maybeSingle()
    const { data, error } = await supabase.from('contenuti_lezioni').insert({ ...riga, corso_id: v.corsoId, ordine: (ultima?.ordine ?? 0) + 1 }).select('id').single()
    if (error || !data) return { ok: false, messaggio: 'Non è stato possibile salvare. Riprova.' }
    id = data.id
  }
  // lezione da leggere: il testo prende il posto di un eventuale video o audio di prima
  if (v.tipo === 'testo' && v.testo !== undefined && id) {
    await eliminaFileLezione(id)
    if (v.testo.trim()) await createAdminClient().from('contenuti_media').insert({ lezione_id: id, testo: v.testo.trim() })
  }
  aggiorna(v.corsoId)
  return { ok: true, messaggio: 'Salvata.', id }
}

async function eliminaFileLezione(lezioneId: string) {
  const db = createAdminClient()
  const { data: m } = await db.from('contenuti_media').select('bunny_video, audio_path').eq('lezione_id', lezioneId).maybeSingle()
  if (m?.bunny_video) await cancellaVideoBunny(m.bunny_video)
  if (m?.audio_path) await db.storage.from('contenuti').remove([m.audio_path])
  await db.from('contenuti_media').delete().eq('lezione_id', lezioneId)
}

export async function eliminaLezione(lezioneId: string): Promise<Esito> {
  const staff = await getAdminStaff()
  const l = staff ? await lezioneDelloStudio(lezioneId, staff.studioId) : null
  if (!l) return { ok: false, messaggio: 'Solo lo studio può farlo.' }
  await eliminaFileLezione(lezioneId)
  await createAdminClient().from('contenuti_lezioni').delete().eq('id', lezioneId)
  aggiorna(l.corso_id)
  return { ok: true, messaggio: 'Eliminata.' }
}

/** Sposta una lezione su o giu' di un posto. */
export async function spostaLezione(lezioneId: string, verso: -1 | 1): Promise<Esito> {
  const staff = await getAdminStaff()
  const l = staff ? await lezioneDelloStudio(lezioneId, staff.studioId) : null
  if (!l) return { ok: false, messaggio: 'Solo lo studio può farlo.' }
  const supabase = await createClient()
  const { data: tutte } = await supabase.from('contenuti_lezioni').select('id, ordine').eq('corso_id', l.corso_id).order('ordine')
  const lista = tutte ?? []
  const i = lista.findIndex((x) => x.id === lezioneId)
  const j = i + verso
  if (i < 0 || j < 0 || j >= lista.length) return { ok: true }
  ;[lista[i], lista[j]] = [lista[j], lista[i]]
  for (const [k, x] of lista.entries()) await supabase.from('contenuti_lezioni').update({ ordine: k + 1 }).eq('id', x.id)
  aggiorna(l.corso_id)
  return { ok: true }
}

/** Dopo il caricamento di un audio nello spazio «contenuti»: si lega alla lezione (e si toglie quello di prima). */
export async function collegaAudio(lezioneId: string, percorso: string): Promise<Esito> {
  const staff = await getAdminStaff()
  const l = staff ? await lezioneDelloStudio(lezioneId, staff.studioId) : null
  if (!l || !staff || !percorso.startsWith(`${staff.studioId}/`)) return { ok: false, messaggio: 'Solo lo studio può farlo.' }
  await eliminaFileLezione(lezioneId)
  await createAdminClient().from('contenuti_media').insert({ lezione_id: lezioneId, audio_path: percorso })
  aggiorna(l.corso_id)
  return { ok: true, messaggio: 'Audio caricato.' }
}

/** Prima del caricamento di un video: Bunny prepara il posto e da' la firma per mandarlo. */
export async function preparaVideo(lezioneId: string): Promise<{ ok: true; videoId: string; libreria: string; scade: number; firma: string } | { ok: false; messaggio: string }> {
  const staff = await getAdminStaff()
  const l = staff ? await lezioneDelloStudio(lezioneId, staff.studioId) : null
  if (!l) return { ok: false, messaggio: 'Solo lo studio può farlo.' }
  const { data: lez } = await createAdminClient().from('contenuti_lezioni').select('titolo').eq('id', lezioneId).maybeSingle()
  const v = await creaVideoBunny(lez?.titolo ?? 'Lezione')
  if (!v) return { ok: false, messaggio: 'Lo spazio dei video non è ancora collegato all’app.' }
  return { ok: true, ...v }
}

/** Video arrivato a Bunny: si lega alla lezione (e si cancella quello di prima). */
export async function collegaVideo(lezioneId: string, videoId: string): Promise<Esito> {
  const staff = await getAdminStaff()
  const l = staff ? await lezioneDelloStudio(lezioneId, staff.studioId) : null
  if (!l || !/^[0-9a-f-]{36}$/.test(videoId)) return { ok: false, messaggio: 'Solo lo studio può farlo.' }
  await eliminaFileLezione(lezioneId)
  await createAdminClient().from('contenuti_media').insert({ lezione_id: lezioneId, bunny_video: videoId })
  aggiorna(l.corso_id)
  return { ok: true, messaggio: 'Video caricato. Sarà pronto da guardare tra qualche minuto.' }
}

// ── materiali (schede, PDF, bonus) ───────────────────────────────────────────

export async function aggiungiAllegato(corsoId: string, titolo: string, percorso: string): Promise<Esito> {
  const staff = await getAdminStaff()
  if (!staff || !(await corsoDelloStudio(corsoId, staff.studioId)) || !percorso.startsWith(`${staff.studioId}/`)) return { ok: false, messaggio: 'Solo lo studio può farlo.' }
  const t = titolo.trim()
  if (!t || t.length > 120) return { ok: false, messaggio: 'Scrivi il nome del materiale.' }
  const supabase = await createClient()
  const { count } = await supabase.from('contenuti_allegati').select('id', { count: 'exact', head: true }).eq('corso_id', corsoId)
  const { error } = await supabase.from('contenuti_allegati').insert({ corso_id: corsoId, titolo: t, file_path: percorso, ordine: (count ?? 0) + 1 })
  if (error) return { ok: false, messaggio: 'Non è stato possibile salvare. Riprova.' }
  aggiorna(corsoId)
  return { ok: true, messaggio: 'Materiale aggiunto.' }
}

export async function eliminaAllegato(id: string): Promise<Esito> {
  const staff = await getAdminStaff()
  if (!staff) return { ok: false, messaggio: 'Solo lo studio può farlo.' }
  const db = createAdminClient()
  const { data: a } = await db.from('contenuti_allegati').select('corso_id, file_path').eq('id', id).maybeSingle()
  if (!a || !(await corsoDelloStudio(a.corso_id, staff.studioId))) return { ok: false, messaggio: 'Materiale non trovato.' }
  await db.storage.from('contenuti').remove([a.file_path])
  await db.from('contenuti_allegati').delete().eq('id', id)
  aggiorna(a.corso_id)
  return { ok: true, messaggio: 'Eliminato.' }
}
