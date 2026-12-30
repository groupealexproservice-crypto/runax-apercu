import { telechargementSousPanne } from '@/lib/actions/telechargement';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import { csvDuRapport } from '@/lib/performance-lab/rapports-csv';
import { rapportDe } from '@/lib/serveur/lab-rapports';
import { exigerUsager } from '@/lib/serveur/vue';

/** Les chiffres d'un rapport dans un tableur, pour la personne à qui il est et elle seule. La note n'y est pas. */
export async function GET(_requete: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return telechargementSousPanne(async () => {
    const { id } = await params;
    const usager = await exigerUsager(`/mon-espace/performance/rapports/${id}`);
    const rapport = await rapportDe(usager.id, id);
    if (!rapport?.contenu) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    const langue = await langueDeLaRequete();
    return new Response(csvDuRapport({ ...rapport, contenu: rapport.contenu }, langue), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${textesRapports[langue].csv.fichier}-${rapport.debut}.csv"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  });
}
