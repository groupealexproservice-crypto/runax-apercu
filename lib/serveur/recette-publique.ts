import 'server-only';
import { headers } from 'next/headers';
import { config } from '@/lib/config';

export async function apercuPublicRecette(): Promise<boolean> {
  return (
    process.env.RUNAX_RECETTE_PUBLIC_APERCU === 'true' &&
    config.siteUrlPresentation === 'https://runax.ca' &&
    config.siteUrl !== config.siteUrlPresentation &&
    (await headers()).get('x-runax-recette-public') === '1'
  );
}
