import { NextResponse } from 'next/server';
import { csvDesMesures } from '@/lib/domain/lab-csv';
import { dateDuJour } from '@/lib/domain/validation';
import { textesLab } from '@/lib/i18n/textes/lab';
import { fichierCsv, langueDemandee, refusSansSession } from '@/lib/serveur/fichiers';
import { mesuresDe } from '@/lib/serveur/lab';
import { usagerConnecte } from '@/lib/serveur/vue';

/** Historique des mesures de la personne connectée, pour un tableur. */
export async function GET(requete: Request): Promise<NextResponse> {
  const usager = await usagerConnecte();
  if (!usager) return refusSansSession();
  const langue = langueDemandee(requete);
  const nom = `${textesLab[langue].csv.fichierMesures}-${dateDuJour(new Date())}.csv`;
  return fichierCsv(csvDesMesures(await mesuresDe(usager.id), langue), nom);
}
