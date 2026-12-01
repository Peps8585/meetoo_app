'use server'

import { redirect } from 'next/navigation'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { destinationForUser } from '@/lib/supabase/destination'

const TIPI: EmailOtpType[] = ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email']

/**
 * Conferma il link arrivato per email (registrazione, invito, nuova password, cambio email).
 * Lavora con il codice scritto nel link, quindi funziona in qualunque browser si apra la mail:
 * il vecchio sistema voleva lo stesso browser da cui si era fatta la richiesta, e dall'app
 * installata sull'iPhone il link risultava «scaduto» (Mattia 01/12/2026).
 */
export async function confermaLink(formData: FormData) {
  const tokenHash = String(formData.get('token_hash') ?? '')
  const tipo = String(formData.get('type') ?? '') as EmailOtpType
  const rawNext = String(formData.get('next') ?? '')
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : null
  if (!tokenHash || !TIPI.includes(tipo)) redirect('/login?error=auth')

  const supabase = await createClient()
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: tipo })
  if (error) redirect(tipo === 'recovery' ? '/password-dimenticata?error=link' : '/login?error=auth')

  // nuova password, o invito dello studio (l'account c'e' ma la password va scelta)
  if (tipo === 'recovery' || tipo === 'invite') redirect('/reimposta-password')
  if (next) redirect(next)
  redirect(data.user ? await destinationForUser(supabase, data.user.id) : '/dashboard')
}
