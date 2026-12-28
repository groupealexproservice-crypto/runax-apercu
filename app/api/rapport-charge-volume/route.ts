import { cookies } from 'next/headers';
import {
  compteRapportEssai,
  lireRapportChargeVolumePrive,
  rapportsEssaiActifs,
} from '@/lib/serveur/rapport-charge-volume-prive';
import { NOM_COOKIE } from '@/lib/serveur/sessions';
import { usagerCourant } from '@/lib/serveur/vue';

const ENTETES = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
const CORPS = new TextEncoder().encode('rapport=charge-volume');

function erreur(code: string, status: number, entetes?: Record<string, string>): Response {
  return Response.json({ erreur: code }, { status, headers: { ...ENTETES, ...entetes } });
}

/** Formulaire natif à un seul champ constant, sans identité, période, URL arbitraire ni payload JSON. */
async function demandeValide(requete: Request): Promise<boolean> {
  const url = new URL(requete.url);
  if (
    url.search !== '' ||
    requete.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/x-www-form-urlencoded'
  )
    return false;
  const longueur = requete.headers.get('content-length');
  if (longueur !== null && longueur !== String(CORPS.length)) return false;
  const lecteur = requete.body?.getReader();
  if (!lecteur) return false;
  let i = 0;
  try {
    for (;;) {
      const { value, done } = await lecteur.read();
      if (done) return i === CORPS.length;
      for (const octet of value) {
        if (i >= CORPS.length || octet !== CORPS[i++]) {
          await lecteur.cancel();
          return false;
        }
      }
    }
  } catch {
    return false;
  } finally {
    lecteur.releaseLock();
  }
}

export async function POST(requete: Request): Promise<Response> {
  // Fermer avant toute lecture de session hors du harnais explicitement autorisé.
  if (!rapportsEssaiActifs()) return erreur('indisponible', 404);
  const origine = new URL(requete.url).origin;
  // Un POST de formulaire natif même origine envoie les deux en-têtes. Refus fermé sans eux.
  if (requete.headers.get('origin') !== origine || requete.headers.get('sec-fetch-site') !== 'same-origin') {
    return erreur('refus', 403);
  }
  if (!(await demandeValide(requete))) return erreur('demande-invalide', 400);
  try {
    const usager = await usagerCourant();
    if (!usager) return erreur('connexion', 401);
    if (!compteRapportEssai(usager.courriel)) return erreur('indisponible', 404);
    const jeton = (await cookies()).get(NOM_COOKIE)?.value;
    const rapport = await lireRapportChargeVolumePrive(jeton);
    if (rapport === null) return erreur('connexion', 401);
    return new Response(rapport, {
      headers: {
        ...ENTETES,
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="runax-charge-volume.json"',
      },
    });
  } catch {
    // Ni détails pilotes, ni identifiant, ni données de journal dans la réponse.
    return erreur('indisponible', 503);
  }
}

function methodeRefusee(): Response {
  return rapportsEssaiActifs() ? erreur('methode', 405, { Allow: 'POST' }) : erreur('indisponible', 404);
}

export const GET = methodeRefusee;
export const PUT = methodeRefusee;
export const PATCH = methodeRefusee;
export const DELETE = methodeRefusee;
export const OPTIONS = methodeRefusee;
export function HEAD(): Response {
  const r = methodeRefusee();
  return new Response(null, { status: r.status, headers: r.headers });
}
