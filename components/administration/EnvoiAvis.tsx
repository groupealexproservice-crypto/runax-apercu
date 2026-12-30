'use client';

import { useActionState, useId } from 'react';
import { ChampCase, ChampTexte, MessageForm } from '@/components/ui/Champs';
import { abandonnerAvisEquipe, envoyerAvisEquipe } from '@/lib/actions/avis-incident';
import type { EtatForm } from '@/lib/actions/formulaire';
import { MOT_CONFIRMATION_AVIS } from '@/lib/domain/avis-incident';

const INITIAL: EtatForm = {};

/**
 * Envoi d'une version relue : la personne de l'équipe confirme que l'incident est inscrit au registre et que son
 * évaluation conclut à un risque de préjudice sérieux, puis écrit ENVOYER. L'abandon retire la version, sans rien
 * envoyer.
 */
export function EnvoiAvis({ avisId, nombre }: { avisId: string; nombre: number }) {
  const [etat, envoyer, envoiEnCours] = useActionState(envoyerAvisEquipe, INITIAL);
  const [etatAbandon, abandonner, abandonEnCours] = useActionState(abandonnerAvisEquipe, INITIAL);
  const id = useId();
  const e = etat.erreurs ?? {};
  const comptes = `${nombre} compte${nombre > 1 ? 's' : ''}`;

  return (
    <>
      <form action={envoyer} className="form" noValidate aria-labelledby={`${id}-titre`}>
        <h2 id={`${id}-titre`} className="carte-titre">
          Envoyer l’avis
        </h2>
        <input type="hidden" name="avisId" value={avisId} />
        <MessageForm etat={etat} id={`${id}-message`} />
        <ChampCase
          id={`${id}-registre`}
          nom="registre"
          label="L’incident est inscrit au registre des incidents, et son évaluation conclut à un risque de préjudice sérieux pour les personnes visées."
          defaut={etat.valeurs?.registre === 'on'}
          erreur={e.registre}
        />
        <ChampTexte
          id={`${id}-confirmation`}
          nom="confirmation"
          label={`Écrivez ${MOT_CONFIRMATION_AVIS} pour confirmer`}
          defaut={etat.valeurs?.confirmation}
          requis
          maxLength={20}
          autoComplete="off"
          indice={`${nombre > 1 ? `Chacun des ${comptes}` : 'Le compte visé'} recevra un courriel, dans la langue de ses courriels. Un avis envoyé ne se modifie plus : une correction passe par un nouvel avis.`}
        />
        <div className="btn-row">
          <button type="submit" className="btn btn--primary" disabled={envoiEnCours}>
            {envoiEnCours ? 'Envoi…' : `Envoyer l’avis à ${comptes}`}
          </button>
        </div>
      </form>
      <form action={abandonner} className="form" noValidate aria-label="Abandonner cette version">
        <input type="hidden" name="avisId" value={avisId} />
        <MessageForm etat={etatAbandon} id={`${id}-abandon-message`} />
        <div className="btn-row">
          <button type="submit" className="btn btn--ghost" disabled={abandonEnCours}>
            {abandonEnCours ? 'Abandon…' : 'Abandonner cette version'}
          </button>
        </div>
      </form>
    </>
  );
}
