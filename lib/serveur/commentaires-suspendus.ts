/**
 * Commentaires suspendus par la reprise d'une sauvegarde (sauvegarde/fermeture.ts). La copie ne dit pas lesquels leur
 * auteur avait supprimés depuis : lui seul les lit encore, et décide pour tous d'un geste. Les deux gestes passent aussi
 * quand la sortie est redevenue privée, puisqu'ils ne l'ouvrent pas.
 */
import { stockageDe, type OptionsStockage } from './depots';

export async function commentairesSuspendusDe(usagerId: string, options?: OptionsStockage): Promise<number> {
  return stockageDe(options).lire((d) => d.sorties.compterCommentaires({ suspendus: true, auteurId: usagerId }));
}

/** Les remet tous. Un masquage de l'équipe et un blocage restent : la règle de lecture les vérifie à chaque fois. */
export async function remettreMesCommentaires(usagerId: string, options?: OptionsStockage): Promise<number> {
  return stockageDe(options).transaction((d) => d.sorties.remettreCommentairesDe(usagerId));
}

/** Les efface tous, et eux seuls. Comme pour une suppression à l'unité, leurs signalements gardent la trace du retrait. */
export async function effacerMesCommentairesSuspendus(usagerId: string, options?: OptionsStockage): Promise<number> {
  return stockageDe(options).transaction(async (d) => {
    const effaces = await d.sorties.supprimerCommentairesSuspendusDe(usagerId);
    if (effaces.length > 0) await d.signalements.marquerCiblesSupprimees({ commentaires: effaces });
    return effaces.length;
  });
}
