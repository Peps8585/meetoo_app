import { Logo } from '@/app/Logo'
import { confermaLink } from './actions'

// Pagina di arrivo dei link nelle email di accesso. Il link non si usa da solo all'apertura:
// alcune caselle (Outlook, Hotmail) aprono i link per controllarli e lo consumerebbero prima
// della persona. Si usa quando si tocca «Continua».
export default async function ConfermaPage({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string; next?: string }> }) {
  const { token_hash = '', type = '', next = '' } = await searchParams
  const testo =
    type === 'recovery' || type === 'invite'
      ? { titolo: type === 'invite' ? 'Benvenuta in Mee Too' : 'Nuova password', frase: 'Tocca «Continua» per scegliere la tua password.' }
      : type === 'email_change'
        ? { titolo: 'Nuovo indirizzo email', frase: 'Tocca «Continua» per confermare il cambio.' }
        : { titolo: 'Benvenuta in Mee Too', frase: 'Tocca «Continua» per entrare nel tuo account.' }

  return (
    <main className="min-h-screen bg-meetoo-bg-light flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md text-center">
        <div className="mb-10">
          <Logo variant="full" className="text-meetoo-accent-dark [--mt-logo-w:180px]" />
        </div>
        <div className="bg-white/60 backdrop-blur-sm rounded-2xl shadow-sm border border-white/80 px-8 py-10">
          <h1 className="font-inter text-2xl font-extrabold text-meetoo-accent-dark">{testo.titolo}</h1>
          <p className="mt-3 font-inter text-[15px] font-light leading-relaxed text-meetoo-accent-dark/75">{testo.frase}</p>
          <form action={confermaLink} className="mt-8">
            <input type="hidden" name="token_hash" value={token_hash} />
            <input type="hidden" name="type" value={type} />
            <input type="hidden" name="next" value={next} />
            <button type="submit" className="w-full rounded-full bg-meetoo-accent-dark py-3.5 font-inter text-xs uppercase tracking-widest text-meetoo-bg-light">
              Continua
            </button>
          </form>
        </div>
      </div>
    </main>
  )
}
