/**
 * Réception webhook / ping des partenaires. Fermé : l’adresse n’existe pas.
 * La signature exigée est celle de la plateforme (HMAC du corps), en attendant le schéma partenaire.
 * Un compte inconnu reçoit 200 et rien n’est gardé, comme le connecteur d’essai.
 */
import { sortieDeSource } from '@/lib/domain/connecteurs';
import { signatureValide } from '@/lib/serveur/signature';
import { retirerDepuisSource } from './consentement';
import { lireEnveloppeFictive, lirePingFictif } from './normalisation';
import { lireConfigPartenaire, partenaireOuvert, type Partenaire } from './partenaires';
import { evenementDejaVu, liaisonParCompte, marquerEvenement } from './stockage';
import { dedoublonnerSources, type SortieImport } from './dedoublonnage';

export interface ResultatReception {
  statut: number;
  corps: string;
  activite?: ReturnType<typeof sortieDeSource>;
  doublon?: boolean;
}

export function recevoirWebhookPartenaire(
  partenaire: Partenaire,
  corps: string,
  signature: string,
  maintenant: Date,
  existantes: readonly SortieImport[] = [],
  env: Record<string, string | undefined> = process.env,
): ResultatReception {
  if (!partenaireOuvert(partenaire, env)) return { statut: 404, corps: 'Introuvable' };
  const secret = lireConfigPartenaire(partenaire, env).secretWebhook;
  if (!signatureValide(secret, signature, corps, maintenant.getTime())) {
    return { statut: 401, corps: 'Signature refusée' };
  }
  let brut: unknown;
  try {
    brut = JSON.parse(corps) as unknown;
  } catch {
    return { statut: 400, corps: 'Message illisible' };
  }
  const lu =
    brut !== null && typeof brut === 'object' && (brut as { type?: unknown }).type === 'ping'
      ? lirePingFictif(partenaire, brut, maintenant)
      : lireEnveloppeFictive(partenaire, brut, maintenant);
  if (!lu.ok) {
    return {
      statut: lu.raison === 'en-attente-acces-partenaire' ? 422 : 400,
      corps: lu.raison === 'en-attente-acces-partenaire' ? 'En attente de l’accès partenaire' : 'Message illisible',
    };
  }
  if (evenementDejaVu(partenaire, lu.evenement.id)) return { statut: 200, corps: 'deja-recu' };
  const liaison = liaisonParCompte(partenaire, lu.evenement.compte);
  marquerEvenement(partenaire, lu.evenement.id);
  if (!liaison) return { statut: 200, corps: 'compte-inconnu' };
  if (lu.evenement.geste === 'retrait') {
    retirerDepuisSource(liaison.usagerId, partenaire, maintenant);
    return { statut: 200, corps: 'retire' };
  }
  if (lu.evenement.geste === 'suppression') return { statut: 200, corps: 'suppression-notee' };
  const sortie = sortieDeSource(lu.evenement.activite, maintenant);
  if (typeof sortie === 'string') return { statut: 200, corps: sortie };
  const candidate: SortieImport = {
    id: `${partenaire}:${lu.evenement.activite.id}`,
    source: partenaire,
    date: sortie.valeur.date,
    distanceM: sortie.valeur.distanceM,
    dureeS: sortie.valeur.dureeS,
    debutLe: sortie.depart.debutLe,
    creeLe: maintenant.toISOString(),
  };
  const doublon = dedoublonnerSources([...existantes, candidate]).doublons.has(candidate.id);
  return { statut: 200, corps: doublon ? 'doublon' : 'normalisee', activite: sortie, doublon };
}
