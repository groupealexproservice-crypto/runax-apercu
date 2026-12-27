import 'server-only';
import { politiqueAAccepter } from '@/lib/domain/comptes';
import { doublonsParmi } from '@/lib/domain/doublons';
import { usageIaAutorise } from '@/lib/domain/sorties';
import { dateDuJour } from '@/lib/domain/validation';
import { adapterDepuisDomaine } from '@/lib/science';
import { serialiserRapportChargeVolume } from '@/lib/science/reports/charge-volume';
import { stockageDeInstance } from './depots';
import { empreinteJeton } from './sessions';

/** Raccord réservé aux deux verrous explicites du harnais de tests ; aucune valeur implicite. */
export function rapportsEssaiActifs(): boolean {
  return process.env.RUNAX_ENVIRONNEMENT === 'essai' && process.env.RUNAX_REPORTS_ESSAI === '1';
}

/** Domaine réservé aux fixtures, jamais une permission commerciale ni une preuve d'anonymisation. */
export function compteRapportEssai(courriel: string): boolean {
  return rapportsEssaiActifs() && /^[^@\s]+@example\.test$/i.test(courriel);
}

/**
 * Lecture du rapport du seul propriétaire de la session. Pas d'identifiant de compte fourni par le client.
 * Garde ordinaire appliquée par la route ; session, politique et compte d'essai sont relus
 * dans le même snapshot que les seules sorties de cet usager. Aucun bilan ni donnée de santé ne sont calculés.
 */
export async function lireRapportChargeVolumePrive(jeton: string | undefined): Promise<string | null> {
  if (!rapportsEssaiActifs() || !jeton || jeton.length > 128) return null;
  const maintenant = new Date();
  return stockageDeInstance().lire(async (d) => {
    const session = await d.sessions.parEmpreinte(empreinteJeton(jeton));
    if (
      !session ||
      !Number.isFinite(Date.parse(session.expireLe)) ||
      Date.parse(session.expireLe) <= maintenant.getTime()
    )
      return null;
    const usager = await d.usagers.parId(session.usagerId);
    if (!usager || politiqueAAccepter(usager.politiqueVersion) || !compteRapportEssai(usager.courriel)) return null;

    // Projection de dépôt dédiée, sans ligne complète. Strava est éliminé au dépôt AVANT
    // dédoublonnage ; la règle canonique est également appliquée ici en défense supplémentaire.
    const autorisees = (await d.sorties.pourRapportChargeVolumeDe(usager.id)).filter((s) => usageIaAutorise(s.origine));
    const doublons = doublonsParmi(autorisees);
    const seances = autorisees.map((s) => ({
      date: s.date,
      distanceM: s.distanceM,
      dureeS: s.dureeS,
      rpe: s.rpe,
      doublonDe: doublons.get(s.id) ?? null,
      sport: s.sport,
      origine: s.origine,
    }));
    return serialiserRapportChargeVolume(adapterDepuisDomaine(seances, dateDuJour(maintenant)));
  });
}
