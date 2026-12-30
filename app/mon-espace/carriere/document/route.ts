import { telechargementSousPanne } from '@/lib/actions/telechargement';
import { documentDuPasseport } from '@/lib/career/document';
import { dateDuJour } from '@/lib/domain/validation';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCarriere } from '@/lib/i18n/textes/carriere';
import { lirePasseport } from '@/lib/serveur/carriere';
import { exigerUsager } from '@/lib/serveur/vue';

/** Passeport de carrière à télécharger, pour la personne connectée et elle seule, dans la langue de la page. */
export async function GET(): Promise<Response> {
  return telechargementSousPanne(async () => {
    const usager = await exigerUsager('/mon-espace/carriere');
    const langue = await langueDeLaRequete();
    const maintenant = new Date();
    const { montrable, horsDocument } = await lirePasseport(usager.id, { maintenant });
    const date = dateDuJour(maintenant);
    return new Response(documentDuPasseport(montrable, { langue, pseudo: usager.pseudo, date, horsDocument }), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `attachment; filename="${textesCarriere[langue].fichier.nom}-${date}.html"`,
        // Ouvert par erreur dans l'onglet, il ne charge ni n'exécute rien.
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
        'Cache-Control': 'no-store',
      },
    });
  });
}
