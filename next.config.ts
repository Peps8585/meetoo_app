import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dal 01/12/2026: chi apre l'app dal vecchio indirizzo (meetoo-app-ntls.vercel.app, per esempio
  // perche' l'ha aggiunta alla schermata Home prima del cambio) viene portato su app.meetoopilates.com.
  // Serve anche ai video: Bunny li mostra solo dentro app.meetoopilates.com.
  // Restano fuori /api (avvisi di Stripe e giri automatici, che non seguono i rimandi) e i file di Next.
  async redirects() {
    return [
      {
        source: '/:path((?!api/|_next/).*)',
        has: [{ type: 'host', value: 'meetoo-app-ntls.vercel.app' }],
        destination: 'https://app.meetoopilates.com/:path',
        permanent: false,
      },
    ]
  },
  experimental: {
    // Le pagine gia' aperte (o preparate in anticipo) restano pronte 30 secondi:
    // tornando indietro o riaprendo una lezione non si aspetta di nuovo il server.
    // Dopo una modifica (aggiungi, togli, presenze) revalidatePath le rinfresca subito.
    staleTimes: { dynamic: 30 },
  },
};

export default nextConfig;
