import { headers } from 'next/headers';
import { serialiserJsonLd } from '@/lib/donnees-structurees';

/**
 * Un bloc de données structurées (JSON-LD). Le script de données porte le nonce du CSP posé par proxy.ts,
 * comme les autres scripts du site. Son contenu est sérialisé sans pouvoir fermer le script.
 */
export async function DonneesStructurees({ donnees }: { donnees: object }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: serialiserJsonLd(donnees) }} />
  );
}
