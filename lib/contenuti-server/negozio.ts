import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { getStripe } from '@/lib/stripe'
import { avvisaTelegram } from '@/lib/telegram'
import { sendEmail } from '@/lib/email/send'
import { getStudioContact } from '@/lib/gift/data'
import { appUrl } from '@/lib/gift/fulfill'
import { acquirente } from '@/lib/pacchetti/negozio'

/**
 * Corsi online a pagamento (Mattia 01/12/2026). Stesso giro dei pacchetti: ordine in attesa,
 * pagamento Stripe, e il corso si sblocca quando il pagamento risulta riuscito, sia dalla
 * pagina di ritorno sia dall'avviso di Stripe (chi arriva secondo non fa niente).
 * Ricevuta e fattura le fa lo studio su Aruba: l'avviso porta i dati della cliente.
 */
export async function chiudiOrdineContenuto(sessionId: string): Promise<{ stato: 'pagato' | 'in_attesa' | 'sconosciuto'; titolo?: string; corsoId?: string }> {
  const db = createAdminClient()
  const { data: ordine } = await db
    .from('contenuti_ordini')
    .select('id, studio_id, client_id, corso_id, titolo, price, stamp_duty, status')
    .eq('stripe_session_id', sessionId)
    .maybeSingle()
  if (!ordine) return { stato: 'sconosciuto' }
  if (ordine.status === 'paid') return { stato: 'pagato', titolo: ordine.titolo, corsoId: ordine.corso_id }

  const session = await getStripe().checkout.sessions.retrieve(sessionId)
  if (session.payment_status !== 'paid') return { stato: 'in_attesa', titolo: ordine.titolo, corsoId: ordine.corso_id }

  const pi = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null
  const { data: sbloccato, error } = await db.rpc('sblocca_ordine_contenuto', { p_order: ordine.id, p_payment_intent: pi })
  if (error) {
    console.error('[contenuti] sblocco:', error.message)
    await avvisaTelegram(`⚠️ Corso pagato ma non sbloccato: ${ordine.titolo}, ordine ${ordine.id}. Controllare.`)
    return { stato: 'in_attesa', titolo: ordine.titolo, corsoId: ordine.corso_id }
  }
  if (sbloccato) await avvisaStudio(ordine, session.customer_details?.email ?? session.customer_email ?? null)
  return { stato: 'pagato', titolo: ordine.titolo, corsoId: ordine.corso_id }
}

const euro = (n: number) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(n)

async function avvisaStudio(
  ordine: { client_id: string; studio_id: string; titolo: string; price: number; stamp_duty: number },
  email: string | null,
) {
  const c = await acquirente(ordine.client_id)
  const nome = [c?.first_name, c?.last_name].filter(Boolean).join(' ') || 'Cliente'
  const bollo = Number(ordine.stamp_duty)
  const righe = [
    `Corso online: ${ordine.titolo}`,
    `Pagato: ${euro(Number(ordine.price) + bollo)}${bollo > 0 ? ` (di cui ${euro(bollo)} di bollo)` : ''}`,
    `Cliente: ${nome}`,
    email ? `Email: ${email}` : null,
    c?.phone ? `Telefono: ${c.phone}` : null,
    `Codice fiscale: ${c?.fiscal_code || 'non inserito'}`,
  ].filter(Boolean) as string[]

  await avvisaTelegram(`🎬 Corso online acquistato dall'app!\n\n${righe.join('\n')}\n\nIl corso è già sbloccato nel suo account. Ricordatevi la ricevuta su Aruba.`)
  const { email: studioEmail } = await getStudioContact(ordine.studio_id)
  if (!studioEmail) return
  const html =
    `<p>Una cliente ha acquistato un corso online dall'app. È già sbloccato nel suo account.</p>` +
    `<p>${righe.map((r) => r.replace(/&/g, '&amp;').replace(/</g, '&lt;')).join('<br>')}</p>` +
    `<p>Ricordatevi di fare la ricevuta o la fattura su Aruba Fatture.</p>` +
    `<p><a href="${appUrl()}/admin/contenuti">Apri i contenuti</a></p>`
  await sendEmail({ to: studioEmail, subject: `Corso online acquistato: ${ordine.titolo}, ${nome}`, html })
}

/** Rimborso totale dal pannello di Stripe: ordine annullato e corso di nuovo chiuso per quella cliente. */
export async function annullaOrdineContenutoRimborsato(paymentIntent: string): Promise<void> {
  const db = createAdminClient()
  const { data } = await db
    .from('contenuti_ordini')
    .update({ status: 'void' })
    .eq('stripe_payment_intent', paymentIntent)
    .eq('status', 'paid')
    .select('client_id, corso_id, titolo')
  if (!data?.length) return
  const o = data[0]
  await db.from('contenuti_accessi').delete().eq('client_id', o.client_id).eq('corso_id', o.corso_id).eq('origine', 'acquisto')
  await avvisaTelegram(`↩️ Rimborsato un corso online (${o.titolo}): l'accesso della cliente è stato tolto.`)
}
