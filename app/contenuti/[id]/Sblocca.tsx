'use client'

import { useState } from 'react'
import { sbloccaCorso } from '../actions'

/** Il pulsante in basso dei corsi a pagamento: apre il pagamento con carta o Apple Pay. */
export default function Sblocca({ corsoId, etichetta }: { corsoId: string; etichetta: string }) {
  const [busy, setBusy] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)
  async function vai() {
    setBusy(true)
    setErrore(null)
    const r = await sbloccaCorso(corsoId)
    if ('url' in r) {
      window.location.href = r.url
      return
    }
    setErrore(r.error)
    setBusy(false)
  }
  return (
    <>
      {errore && <p className="mb-2 font-inter text-xs text-red-700">{errore}</p>}
      <button type="button" disabled={busy} onClick={vai} className="w-full rounded-full bg-meetoo-accent-dark py-3.5 font-inter text-[12px] uppercase tracking-widest text-meetoo-bg-light disabled:opacity-50">
        {busy ? 'Apro il pagamento…' : etichetta}
      </button>
    </>
  )
}
