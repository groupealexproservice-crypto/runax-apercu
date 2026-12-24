'use client';

import { useActionState, useId } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import { deciderReception } from '@/lib/actions/connexions';
import { formaterDateHeure } from '@/lib/domain/validation';
import type { FileReceptions } from '@/lib/serveur/receptions';

const GESTES = {
  activite: 'Activité créée ou corrigée',
  suppression: 'Activité supprimée chez le fournisseur',
  retrait: 'Accès retiré chez le fournisseur',
} as const;

/**
 * Messages en échec, pour l'équipe. La réponse se lit au-dessus de la liste : le message décidé en sort aussitôt.
 */
export function FileEchecs({ echecs }: { echecs: FileReceptions['echecs'] }) {
  const [etat, envoyer, enCours] = useActionState(deciderReception, {});
  const id = useId();
  return (
    <>
      <MessageForm etat={etat} id={`${id}-reponse`} />
      {echecs.length === 0 ? (
        <p className="callout">Aucun message en échec.</p>
      ) : (
        <ul className="liste-sorties">
          {echecs.map((echec) => (
            <li key={echec.id}>
              <article className="carte-sortie">
                <h3 className="carte-sortie__titre">{GESTES[echec.geste]}</h3>
                <p className="carte-sortie__meta">
                  {`Changement du ${formaterDateHeure(echec.emisLe, 'fr')}, reçu le ${formaterDateHeure(echec.recueLe, 'fr')}. `}
                  {`${echec.essais} essais${echec.traiteeLe ? `, le dernier le ${formaterDateHeure(echec.traiteeLe, 'fr')}` : ''} (heure de Montréal).`}
                </p>
                <form action={envoyer} className="btn-row">
                  <input type="hidden" name="receptionId" value={echec.id} />
                  <button
                    className="btn btn--primary btn--sm"
                    type="submit"
                    name="geste"
                    value="relancer"
                    disabled={enCours}
                  >
                    Relancer
                  </button>
                </form>
                <details className="signalement">
                  <summary>Abandonner</summary>
                  <form action={envoyer} className="form">
                    <input type="hidden" name="receptionId" value={echec.id} />
                    <p className="field__hint" id={`${id}-${echec.id}`}>
                      Son contenu sera effacé. Le fournisseur ne l’enverra pas de nouveau de lui-même.
                    </p>
                    <div className="btn-row">
                      <button
                        className="btn btn--ghost btn--sm"
                        type="submit"
                        name="geste"
                        value="abandonner"
                        disabled={enCours}
                        aria-describedby={`${id}-${echec.id}`}
                      >
                        Abandonner ce message
                      </button>
                    </div>
                  </form>
                </details>
              </article>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
