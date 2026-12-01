// Stili della pagina Contenuti lato studio: gli stessi della bacheca eventi.
export const scheda = 'rounded-2xl border border-white/80 bg-white/60 px-5 py-4 shadow-sm'
export const etichetta = 'mb-1.5 block font-inter text-[10px] font-normal uppercase tracking-[0.2em] text-meetoo-accent-dark/50'
export const campo =
  'w-full rounded-xl border border-meetoo-accent-dark/15 bg-white/80 px-3.5 py-2.5 font-inter text-[15px] text-meetoo-accent-dark outline-none focus:border-meetoo-accent-light'
export const scuro =
  'w-full rounded-full bg-meetoo-accent-dark py-3.5 font-inter text-xs font-normal uppercase tracking-widest text-meetoo-bg-light transition-colors hover:bg-meetoo-bg-dark disabled:opacity-40'
export const chiaro =
  'rounded-full border border-meetoo-accent-dark/30 px-4 py-2 font-inter text-[11px] font-normal uppercase tracking-widest text-meetoo-accent-dark transition-colors hover:bg-meetoo-accent-dark hover:text-meetoo-bg-light disabled:opacity-40'
export const scelta = (attiva: boolean) =>
  `rounded-full px-4 py-2 font-inter text-sm ${attiva ? 'bg-meetoo-accent-dark text-meetoo-bg-light' : 'border border-meetoo-accent-dark/25 text-meetoo-accent-dark'}`

/** Foto rimpicciolita prima del caricamento (come per gli eventi). */
export async function preparaFoto(file: File): Promise<Blob> {
  const img = await createImageBitmap(file)
  const scala = Math.min(1, 1600 / img.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scala)
  canvas.height = Math.round(img.height * scala)
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('foto'))), 'image/jpeg', 0.85))
}

/** Nome di file sicuro per lo spazio dei contenuti. */
export const nomeFile = (n: string) =>
  n
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9.]+/g, '-')
    .slice(-60)
