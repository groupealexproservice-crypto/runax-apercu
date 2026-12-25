/**
 * Ce qu'un challenge collectif dit de lui-même au tour des tâches : son départ, à qui s'était inscrit avant, et le rappel
 * d'une semaine pas encore validée, à qui l'a demandé. Une semaine validée se dit à sa clôture (./contributions.ts), un
 * nouveau règlement quand l'équipe l'annonce (./campagnes.ts).
 *
 * Chaque annonce part une fois : sa date est gardée dans la même transaction, et deux tours simultanés n'en font qu'une.
 */
import { departAAnnoncer, rappelDeSemaineDu } from '@/lib/domain/avis';
import { debutDuJour } from '@/lib/domain/fuseaux';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { prevenir } from './avis';
import { ouvrirCalcul, semaineDesInscrits } from './contributions';
import { maintenantDe, stockageDe, type OptionsStockage } from './depots';

/** Fait les annonces dues. Renvoie leur nombre : départs et semaines rappelées. */
export async function avertirDesChallenges(options?: OptionsStockage): Promise<number> {
  return (await annoncerDeparts(options)) + (await rappelerSemaines(options));
}

/** Dates voisines d'un instant, en UTC : le jour civil d'un challenge dépend de son fuseau. */
function joursAutour(maintenant: Date, avant: number, apres: number): { min: string; max: string } {
  const jour = maintenant.toISOString().slice(0, 10);
  return { min: ajouterJoursIso(jour, -avant), max: ajouterJoursIso(jour, apres) };
}

async function annoncerDeparts(options?: OptionsStockage): Promise<number> {
  const stockage = stockageDe(options);
  const maintenant = maintenantDe(options);
  const candidats = await stockage.lire((d) =>
    d.campagnes.liste({ statut: 'publiee', departAnnonceLe: null, debut: joursAutour(maintenant, 4, 1) }),
  );
  let annonces = 0;
  for (const { id, debut, fuseau } of candidats) {
    if (!departAAnnoncer(debut, fuseau, maintenant)) continue;
    const annonce = await stockage.transaction(async (d) => {
      const challenge = await d.campagnes.trouver({ id }, { verrouiller: true });
      if (challenge?.statut !== 'publiee' || challenge.departAnnonceLe !== null) return false;
      await d.campagnes.modifier({ id }, { departAnnonceLe: maintenant.toISOString() });
      // Qui rejoint un challenge déjà parti le sait.
      const inscritLe = { max: debutDuJour(debut, fuseau) };
      const inscrits = await d.campagneInscriptions.liste({ campagneId: id, statut: 'active', inscritLe });
      const sujet = { type: 'challenge-depart', campagneId: id, periodeId: null } as const;
      await prevenir(
        d,
        sujet,
        inscrits.map((inscription) => inscription.usagerId),
        maintenant,
      );
      return true;
    });
    if (annonce) annonces += 1;
  }
  return annonces;
}

async function rappelerSemaines(options?: OptionsStockage): Promise<number> {
  const stockage = stockageDe(options);
  const maintenant = maintenantDe(options);
  const candidates = await stockage.lire(async (d) => {
    const fin = joursAutour(maintenant, 1, 2);
    const semaines = await d.campagnePeriodes.liste({ etat: 'ouverte', rappeleeLe: null, fin });
    const publies = await d.campagnes.liste({ id: semaines.map((s) => s.campagneId), statut: 'publiee' });
    const fuseaux = new Map(publies.map((challenge) => [challenge.id, challenge.fuseau]));
    return semaines.filter((semaine) => {
      const fuseau = fuseaux.get(semaine.campagneId);
      return fuseau !== undefined && rappelDeSemaineDu(semaine, fuseau, maintenant);
    });
  });
  let rappels = 0;
  for (const { id, campagneId } of candidates) {
    const rappelee = await stockage.transaction(async (d) => {
      // Le même verrou que l'ajout d'une sortie : une semaine validée à l'instant n'est pas rappelée.
      const calcul = await ouvrirCalcul(d, campagneId);
      const semaine = calcul?.semaines.find((s) => s.id === id);
      if (calcul?.campagne.statut !== 'publiee' || semaine?.etat !== 'ouverte' || semaine.rappeleeLe !== null) {
        return false;
      }
      await d.campagnePeriodes.modifier({ id }, { rappeleeLe: maintenant.toISOString() });
      const lignes = await d.campagneContributions.liste({ campagneId, periodeId: id });
      const enAttente = (await semaineDesInscrits(d, semaine, lignes)).filter((inscrit) => !inscrit.admissible);
      const sujet = { type: 'challenge-rappel', campagneId, periodeId: id } as const;
      await prevenir(
        d,
        sujet,
        enAttente.map((inscrit) => inscrit.usagerId),
        maintenant,
      );
      return true;
    });
    if (rappelee) rappels += 1;
  }
  return rappels;
}
