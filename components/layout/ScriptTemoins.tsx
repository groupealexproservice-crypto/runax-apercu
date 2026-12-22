import { headers } from 'next/headers';
import { SCRIPT_BANDEAU } from '@/lib/domain/temoins';

/**
 * Montre le bandeau de témoins dès la lecture de la page, sans attendre l'application (lib/domain/temoins.ts). À poser
 * juste après le bandeau. Porte le nonce du CSP posé par proxy.ts, comme les autres scripts du site.
 */
export async function ScriptTemoins() {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: SCRIPT_BANDEAU }} />;
}
