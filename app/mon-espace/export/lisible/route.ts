import { telechargementSousPanne } from '@/lib/actions/telechargement';
import { ExportLisibleIncompatible, POLITIQUE_EXPORT_LISIBLE, rendreExportLisible } from '@/lib/export/lisible';
import { textesExportLisible } from '@/lib/i18n/textes/export-lisible';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { usagerConnecte } from '@/lib/serveur/vue';

const ENTETES_PRIVEES = {
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie',
  'Content-Security-Policy': POLITIQUE_EXPORT_LISIBLE,
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
};

export async function GET(requete: Request): Promise<Response> {
  const parametres = new URL(requete.url).searchParams;
  const langue = parametres.get('lang') === 'en' ? 'en' : 'fr';
  const contenuLangue = { ...ENTETES_PRIVEES, 'Content-Language': langue === 'fr' ? 'fr-CA' : 'en-CA' };
  const t = textesExportLisible[langue];
  return telechargementSousPanne(async () => {
    const usager = await usagerConnecte();
    if (!usager) return new Response(t.connexion, { status: 401, headers: contenuLangue });
    if (
      [...parametres.keys()].some((cle) => cle !== 'lang') ||
      parametres.getAll('lang').length > 1 ||
      (parametres.has('lang') && parametres.get('lang') !== langue)
    ) {
      return new Response(t.requete, { status: 400, headers: contenuLangue });
    }

    let html: string;
    try {
      const donnees = await exporterDonnees(usager.id);
      // Même projection que le téléchargement JSON, notamment pour les propriétés facultatives absentes.
      html = rendreExportLisible(JSON.parse(JSON.stringify(donnees)) as Record<string, unknown>, langue);
    } catch (erreur) {
      if (!(erreur instanceof ExportLisibleIncompatible)) throw erreur;
      return new Response(t.indisponible, { status: 503, headers: contenuLangue });
    }
    const fichier = langue === 'fr' ? 'runax-mes-donnees.html' : 'runax-my-data.html';
    return new Response(html, {
      headers: {
        ...contenuLangue,
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `attachment; filename="${fichier}"`,
      },
    });
  }, [langue]);
}
