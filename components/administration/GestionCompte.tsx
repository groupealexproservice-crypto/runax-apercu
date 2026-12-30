'use client';

import { useActionState, useId } from 'react';
import { ChampCase, ChampTexte, MessageForm } from '@/components/ui/Champs';
import { chercherCompteEquipe, supprimerCompteEquipe } from '@/lib/actions/administration';
import type { EtatForm, EtatRechercheCompte } from '@/lib/actions/formulaire';
import { formaterJour } from '@/lib/domain/validation';
import type { CompteTrouve } from '@/lib/serveur/equipe';

const RECHERCHE_INITIALE: EtatRechercheCompte = {};
const SUPPRESSION_INITIALE: EtatForm = {};

/**
 * Recherche exacte d'un compte par l'équipe, puis suppression confirmée par le pseudo retapé. Aucune adresse n'est
 * affichée : l'équipe ne voit que ce qui sert à vérifier qu'il s'agit du bon compte.
 */
export function GestionCompte() {
  const [recherche, chercher, rechercheEnCours] = useActionState(chercherCompteEquipe, RECHERCHE_INITIALE);
  const id = useId();

  return (
    <>
      <form action={chercher} className="form" noValidate>
        <ChampTexte
          id={`${id}-recherche`}
          nom="recherche"
          label="Pseudo ou adresse courriel du compte"
          requis
          maxLength={254}
          autoComplete="off"
          indice="Écrivez le pseudo ou l’adresse en entier : aucune recherche partielle, aucune liste."
          defaut={recherche.valeurs?.recherche}
        />
        <div className="btn-row">
          <button type="submit" className="btn btn--primary btn--sm" disabled={rechercheEnCours}>
            {rechercheEnCours ? 'Recherche…' : 'Chercher le compte'}
          </button>
        </div>
        <MessageForm etat={recherche} id={`${id}-recherche-message`} />
      </form>
      {recherche.compte ? <FicheCompte key={recherche.compte.id} compte={recherche.compte} /> : null}
    </>
  );
}

function FicheCompte({ compte }: { compte: CompteTrouve }) {
  const [etat, supprimer, enCours] = useActionState(supprimerCompteEquipe, SUPPRESSION_INITIALE);
  const id = useId();
  const e = etat.erreurs ?? {};

  return (
    <section className="carte-sortie" aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`} className="carte-sortie__titre">
        Compte trouvé : {compte.pseudo}
      </h2>
      <ul className="liste-regles">
        <li>Créé le {formaterJour(compte.creeLe, 'fr')}</li>
        <li>
          Pays déclaré : {compte.pays ?? 'non demandé (compte créé avant le choix du pays)'} ; âge minimal appliqué :{' '}
          {compte.ageMinimum} ans
        </li>
        <li>Sorties enregistrées : {compte.nbSorties}</li>
        <li>Rôle coach : {compte.estCoach ? 'oui (ses suivis prendront fin)' : 'non'}</li>
      </ul>
      {compte.estAdministrateur ? (
        <p className="callout callout--warn" role="note">
          Ce compte fait partie de l’équipe. Retirez d’abord son adresse de RUNAX_ADMIN_EMAILS et redémarrez le serveur
          ; la suppression sera ensuite possible.
        </p>
      ) : (
        <form action={supprimer} className="form" noValidate>
          <input type="hidden" name="compteId" value={compte.id} />
          <MessageForm etat={etat} id={`${id}-message`} />
          <ChampTexte
            id={`${id}-confirmation`}
            nom="confirmation"
            label="Retapez le pseudo du compte pour confirmer"
            defaut={etat.valeurs?.confirmation}
            requis
            maxLength={24}
            autoComplete="off"
            indice="Le compte, ses sorties, ses commentaires, ses bravos, ses accords et ses données de coaching seront effacés. Cette action est définitive."
          />
          <ChampCase
            id={`${id}-registre`}
            nom="registre"
            label="La demande et son motif (âge minimal non atteint, ou demande de la personne dont l’identité a été vérifiée) sont consignés dans le registre des demandes."
            defaut={etat.valeurs?.registre === 'on'}
            erreur={e.registre}
          />
          <div className="btn-row">
            <button type="submit" className="btn btn--ghost" disabled={enCours}>
              {enCours ? 'Suppression…' : 'Supprimer ce compte'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
