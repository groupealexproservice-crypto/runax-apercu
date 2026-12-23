/**
 * Outils de l'équipe sur les comptes, prévus par les procédures (docs/procedures/) :
 *
 * - retrouver un compte par son pseudo ou par son adresse exacte, sans jamais lister les adresses ;
 * - supprimer un compte à la place de la personne (enfant sous l'âge minimal, demande dont l'identité a été vérifiée),
 *   avec la même trace qu'une suppression faite par la personne elle-même : entrée « compte.supprimer » du journal de
 *   l'équipe, au nom de l'équipe, et ligne du journal du serveur, réappliquées après la restauration d'une sauvegarde
 *   (lib/serveur/journal-suppressions.ts) ;
 * - révoquer toutes les sessions de tous les comptes (incident de confidentialité), depuis la ligne de commande
 *   (`npm run sessions:revoquer`).
 *
 * Le motif d'une suppression (âge, demande) n'est pas écrit dans le journal de l'équipe, qui ne garde aucun texte : il
 * est consigné dans le registre des demandes, tenu hors du dépôt (docs/procedures/demandes-droits.md).
 */
import { config } from '@/lib/config';
import type { Vue } from '@/lib/domain/communaute';
import { normaliserCourriel, normaliserPseudo } from '@/lib/domain/comptes';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { noterEvenement } from './audit';
import { couperAbonnementStripe, retirerCompte, type OptionsSuppressionCompte } from './comptes';
import { maintenantDe, stockageDe, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { ligneSuppression } from './journal-suppressions';
import type { UsagerStocke } from './modele';

const MESSAGE_EQUIPE = `Accès réservé à l’équipe ${MARQUE}.`;

/** Ce que l'équipe voit d'un compte avant de le supprimer : jamais son adresse ni son mot de passe. */
export interface CompteTrouve {
  id: string;
  pseudo: string;
  creeLe: string;
  /** Code du pays déclaré à l'inscription ; null pour un compte créé avant le choix du pays. */
  pays: string | null;
  ageMinimum: number;
  nbSorties: number;
  estCoach: boolean;
  /** Adresse présente dans RUNAX_ADMIN_EMAILS : la suppression est refusée tant qu'elle y reste. */
  estAdministrateur: boolean;
}

export interface OptionsEquipe extends OptionsSuppressionCompte {
  /** Adresses de l'équipe ; par défaut RUNAX_ADMIN_EMAILS. */
  administrateurs?: readonly string[];
}

function exigerEquipe(vue: Vue): string {
  if (!vue.estAdmin || vue.usagerId === null) throw new ErreurMetier(MESSAGE_EQUIPE);
  return vue.usagerId;
}

/** Même règle que les droits d'administration (lib/serveur/vue.ts) : adresse de l'équipe, et confirmée. */
function faitPartieDeLEquipe(usager: UsagerStocke, options?: OptionsEquipe): boolean {
  const liste = options?.administrateurs ?? config.adminEmails;
  return usager.courrielVerifieLe !== null && liste.includes(normaliserCourriel(usager.courriel));
}

/**
 * Cherche un compte par son pseudo ou par son adresse courriel, écrits en entier : aucune recherche partielle, aucune
 * liste. Une adresse se reconnaît à son « @ ».
 */
export async function chercherCompte(vue: Vue, recherche: string, options?: OptionsEquipe): Promise<CompteTrouve> {
  exigerEquipe(vue);
  const saisie = recherche.trim();
  if (saisie.length === 0) throw new ErreurMetier('Indiquez le pseudo ou l’adresse courriel du compte.');
  if (saisie.length > 254) throw new ErreurMetier('Cette saisie est trop longue pour un pseudo ou une adresse.');
  return stockageDe(options).lire(async (d) => {
    const usager = saisie.includes('@')
      ? await d.usagers.parCourriel(normaliserCourriel(saisie))
      : await d.usagers.parPseudoNormalise(normaliserPseudo(saisie));
    if (!usager) throw new ErreurMetier('Aucun compte ne correspond exactement à cette saisie.');
    const [sorties, coach] = await Promise.all([d.sorties.deAuteur(usager.id), d.coachs.parUsager(usager.id)]);
    return {
      id: usager.id,
      pseudo: usager.pseudo,
      creeLe: usager.creeLe,
      pays: usager.pays,
      ageMinimum: usager.ageMinimum,
      nbSorties: sorties.length,
      estCoach: coach !== null,
      estAdministrateur: faitPartieDeLEquipe(usager, options),
    };
  });
}

/**
 * Suppression d'un compte par l'équipe. La personne de l'équipe retape le pseudo du compte pour confirmer. Refusée
 * pour son propre compte (Mon espace › Confidentialité et données) et pour un compte de l'équipe (retirer d'abord son
 * adresse de RUNAX_ADMIN_EMAILS). Tout ce qui dépend du compte disparaît, comme pour une suppression par la personne.
 * Renvoie le pseudo du compte supprimé.
 */
export async function supprimerCompteParEquipe(
  vue: Vue,
  compteId: string,
  confirmationPseudo: string,
  options?: OptionsEquipe,
): Promise<string> {
  const acteurId = exigerEquipe(vue);
  if (compteId === acteurId) {
    throw new ErreurMetier('Pour supprimer votre propre compte, passez par Mon espace › Confidentialité et données.');
  }
  const apercu = await stockageDe(options).lire((d) => d.usagers.parId(compteId));
  if (!apercu) throw new ErreurMetier('Ce compte n’existe plus.');
  if (faitPartieDeLEquipe(apercu, options)) {
    throw new ErreurMetier(
      'Ce compte fait partie de l’équipe : retirez d’abord son adresse de RUNAX_ADMIN_EMAILS, puis redémarrez.',
    );
  }
  if (normaliserPseudo(confirmationPseudo) !== apercu.pseudoNormalise) {
    throw new ErreurMetier('Le pseudo retapé ne correspond pas à celui du compte : rien n’a été supprimé.');
  }
  await couperAbonnementStripe(compteId, options);
  const maintenant = maintenantDe(options);
  const { pseudo, evenement } = await stockageDe(options).transaction(async (d) => {
    const usager = await d.usagers.parId(compteId, { verrouiller: true });
    if (!usager) throw new ErreurMetier('Ce compte n’existe plus.');
    if (faitPartieDeLEquipe(usager, options)) {
      throw new ErreurMetier(
        'Ce compte fait partie de l’équipe : retirez d’abord son adresse de RUNAX_ADMIN_EMAILS, puis redémarrez.',
      );
    }
    if (normaliserPseudo(confirmationPseudo) !== usager.pseudoNormalise) {
      throw new ErreurMetier('Le pseudo retapé ne correspond pas à celui du compte : rien n’a été supprimé.');
    }
    await retirerCompte(d, compteId);
    const trace = await noterEvenement(
      d,
      {
        action: 'compte.supprimer',
        acteurId,
        acteurRole: 'administrateur',
        cibleType: 'compte',
        cibleId: compteId,
      },
      maintenant,
    );
    return { pseudo: usager.pseudo, evenement: trace };
  });
  (options?.journal ?? console).info(ligneSuppression(evenement));
  return pseudo;
}

/**
 * Révoque toutes les sessions de tous les comptes : chaque personne devra se reconnecter. Réservé à la ligne de
 * commande, en cas d'incident (docs/procedures/incidents-confidentialite.md). Renvoie le nombre de sessions fermées.
 */
export async function revoquerToutesLesSessions(options?: OptionsStockage): Promise<number> {
  return stockageDe(options).transaction((d) => d.sessions.supprimerToutes());
}
