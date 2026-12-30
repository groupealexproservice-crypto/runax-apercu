/**
 * Effet d'une révocation que le témoin a reçue et que la base n'a pas : la personne l'a demandée, elle est appliquée.
 * Rien n'est jamais rouvert. Un compte dont la suppression a échoué est fermé, pas supprimé : la personne la redemandera.
 */
import { objetSeanceLab, TYPES_CONSENTEMENT_JOURNALISES } from './noter';
import { terminerSuiviDans } from '../coaching';
import { retirerConsentementDans } from '../consentements';
import type { Depots } from '../depots/types';
import { designe, type ClesRevocations, type EntreeRevocation } from './journal';

/** Aucune empreinte scrypt n'a cette forme : aucun mot de passe ne la vérifie. La personne en choisit un nouveau. */
const MOT_DE_PASSE_FERME = 'ferme-revocation-inachevee';

export async function compteDe(d: Depots, cles: ClesRevocations, entree: EntreeRevocation): Promise<string | null> {
  for (const id of await d.usagers.identifiants()) {
    if (designe(cles, 'compte', id, entree.id, entree.compte)) return id;
  }
  return null;
}

export async function appliquerOrpheline(
  d: Depots,
  cles: ClesRevocations,
  entree: EntreeRevocation,
  maintenant: Date,
): Promise<void> {
  const { type } = entree;
  if (type === 'ouverture' || type === 'battement') return;
  const id = await compteDe(d, cles, entree);
  if (id === null) return;
  const estObjet = (candidat: string) => designe(cles, type, candidat, entree.id, entree.objet);
  switch (type) {
    case 'renouvellement-accord': {
      if (!(await d.usagers.verrouiller(id))) return;
      const accord = (await d.consentements.de(id)).find(
        (c) => c.retireLe === null && c.type !== 'avertissement-coaching' && estObjet(c.id),
      );
      if (accord) await d.consentements.retirer(id, accord.type, maintenant.toISOString(), 'renouvellement');
      return;
    }
    case 'sante':
    case 'recuperation': {
      const accords = await d.consentements.de(id);
      if (accords.some((c) => c.type === type && c.retireLe === null && estObjet(c.id))) {
        await retirerConsentementDans(d, id, type, maintenant);
      }
      return;
    }
    case 'suivi':
      for (const a of await d.affectations.deAthlete(id)) {
        if (estObjet(a.id)) await terminerSuiviDans(d, id, a.id, maintenant);
      }
      return;
    case 'partage':
      for (const p of await d.partagesSuivi.liste({ usagerId: id, retireLe: null })) {
        if (estObjet(p.id)) await d.partagesSuivi.modifier({ id: p.id }, { retireLe: maintenant.toISOString() });
      }
      for (const p of await d.labRapportsPartages.liste({ usagerId: id, retireLe: null })) {
        if (estObjet(p.id)) await d.labRapportsPartages.modifier({ id: p.id }, { retireLe: maintenant.toISOString() });
      }
      for (const { sortieId } of await d.labSelection.liste({ usagerId: id })) {
        if (estObjet(objetSeanceLab(sortieId))) await d.labSelection.supprimer({ usagerId: id, sortieId });
      }
      return;
    case 'sortie':
      for (const s of await d.sorties.deAuteur(id)) {
        if (s.partage !== 'prive' && estObjet(s.id)) await d.sorties.definirPartage(s.id, 'prive', null);
      }
      return;
    case 'compte': {
      const usager = await d.usagers.parId(id, { verrouiller: true });
      if (!usager) return;
      // Accords retirés sans rien effacer : l'effacement viendra de la suppression, redemandée par la personne.
      for (const accord of TYPES_CONSENTEMENT_JOURNALISES) {
        await d.consentements.retirer(id, accord, maintenant.toISOString());
      }
      await d.sessions.supprimerDe(id);
      await d.jetons.supprimerDe(id);
      await d.usagers.modifierMotDePasse(id, MOT_DE_PASSE_FERME);
      const { pseudo, pseudoNormalise, biographie } = usager;
      await d.usagers.modifierProfil(id, { pseudo, pseudoNormalise, biographie, profilPublic: false });
      for (const s of await d.sorties.deAuteur(id)) {
        if (s.partage !== 'prive') await d.sorties.definirPartage(s.id, 'prive', null);
      }
      for (const a of await d.affectations.deAthlete(id)) await terminerSuiviDans(d, id, a.id, maintenant);
    }
  }
}
