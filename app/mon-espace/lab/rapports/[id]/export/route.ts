import { NextResponse } from 'next/server';
import { csvDuRapport } from '@/lib/domain/lab-csv';
import { textesLab } from '@/lib/i18n/textes/lab';
import { fichierCsv, langueDemandee, refusSansSession } from '@/lib/serveur/fichiers';
import { rapportDe } from '@/lib/serveur/lab';
import { usagerConnecte } from '@/lib/serveur/vue';

/** Chiffres d'un rapport de la personne connectée, pour un tableur. Le rapport d'une autre n'existe pas pour elle. */
export async function GET(requete: Request, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const usager = await usagerConnecte();
  if (!usager) return refusSansSession();
  const rapport = await rapportDe(usager.id, (await params).id);
  if (!rapport) return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const langue = langueDemandee(requete);
  const nom = `${textesLab[langue].csv.fichierRapport}-${rapport.debut}.csv`;
  return fichierCsv(csvDuRapport(rapport.contenu, langue), nom);
}
