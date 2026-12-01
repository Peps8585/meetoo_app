'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { utenteDaSessione } from '@/lib/supabase/utente'
import { getStripe } from '@/lib/stripe'
import { appUrl } from '@/lib/gift/fulfill'
import { acquirente, bolloDi } from '@/lib/pacchetti/negozio'

/**
 * Apre il pagamento di un corso online. Dal telefono arriva solo l'id del corso:
 * titolo e prezzo si rileggono qui. Bollo come per i pacchetti (sopra 77,47 euro).
 */
export async function sbloccaCorso(corsoId: string): Promise<{ url: string } | { error: string }> {
  const supabase = await createClient()
  const user = await utenteDaSessione(supabase)
  if (!user) return { error: 'Entra nel tuo account per sbloccare il corso.' }
  const c = await acquirente(user.id)
  if (!c || c.role !== 'client' || !c.studio_id) return { error: 'L’acquisto è riservato alle clienti dello studio.' }

  const db = createAdminClient()
  const { data: corso } = await db
    .from('contenuti_corsi')
    .select('id, titolo, prezzo, gratuito')
    .eq('id', corsoId)
    .eq('studio_id', c.studio_id)
    .eq('pubblicato', true)
    .maybeSingle()
  if (!corso || corso.gratuito || corso.prezzo == null) return { error: 'Questo corso non è in vendita. Ricarica la pagina.' }
  const { data: gia } = await db.from('contenuti_accessi').select('corso_id').eq('client_id', c.id).eq('corso_id', corso.id).maybeSingle()
  if (gia) return { error: 'Questo corso è già tuo.' }

  const price = Number(corso.prezzo)
  const bollo = bolloDi(price)
  const { data: ordine, error } = await db
    .from('contenuti_ordini')
    .insert({ studio_id: c.studio_id, client_id: c.id, corso_id: corso.id, titolo: corso.titolo, price, stamp_duty: bollo })
    .select('id')
    .single()
  if (error || !ordine) {
    console.error('[contenuti] ordine:', error?.message)
    return { error: 'Qualcosa non ha funzionato. Riprova tra poco.' }
  }

  const base = appUrl()
  const righe = [
    { quantity: 1, price_data: { currency: 'eur', unit_amount: Math.round(price * 100), product_data: { name: corso.titolo, description: 'Corso online di Mee Too Pilates' } } },
  ]
  if (bollo > 0) {
    righe.push({ quantity: 1, price_data: { currency: 'eur', unit_amount: Math.round(bollo * 100), product_data: { name: 'Marca da bollo', description: 'Dovuta per legge sopra 77,47 €' } } })
  }
  const session = await getStripe().checkout.sessions.create({
    mode: 'payment',
    locale: 'it',
    customer_email: user.email,
    line_items: righe,
    metadata: { contenuto_order_id: ordine.id, studio_id: c.studio_id },
    payment_intent_data: { description: `Corso online ${corso.titolo}`, metadata: { contenuto_order_id: ordine.id } },
    success_url: `${base}/contenuti/fatto?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/contenuti/${corso.id}`,
  })
  await db.from('contenuti_ordini').update({ stripe_session_id: session.id }).eq('id', ordine.id)
  if (!session.url) return { error: 'Il pagamento non si è aperto. Riprova tra poco.' }
  return { url: session.url }
}

/**
 * La cliente segna una lezione come finita (o toglie il segno). Nei corsi a goccia e' questo
 * che apre la lezione dopo. Si puo' segnare solo una lezione che in questo momento e' aperta.
 */
export async function segnaLezione(lezioneId: string, finita: boolean): Promise<{ ok: boolean }> {
  const supabase = await createClient()
  const user = await utenteDaSessione(supabase)
  if (!user) return { ok: false }
  const { corsi } = await import('@/lib/contenuti')
  const tutte = (await corsi(supabase, user.id)).flatMap((c) => c.lezioni)
  const l = tutte.find((x) => x.id === lezioneId)
  if (!l || (finita && !l.aperta)) return { ok: false }
  if (finita) await supabase.from('contenuti_progressi').upsert({ client_id: user.id, lezione_id: lezioneId }, { ignoreDuplicates: true })
  else await supabase.from('contenuti_progressi').delete().eq('client_id', user.id).eq('lezione_id', lezioneId)
  revalidatePath('/contenuti', 'layout')
  return { ok: true }
}
