'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampCase, MessageForm } from '@/components/ui/Champs';
import { gererConnexion } from '@/lib/actions/connexions';
import { accorder } from '@/lib/i18n/remplir';
import { textesReglages } from '@/lib/i18n/textes/reglages';

/**
 * Ce que la personne peut faire d'une connexion, selon son état. Le composant reste en place d'un état à l'autre : la
 * réponse se lit là où elle a cliqué. Retirer l'accès et supprimer des sorties se font en deux gestes.
 */
export function GestesConnexion({
  fournisseur,
  statut,
  sorties,
  ouvert,
}: {
  fournisseur: string;
  statut: 'active' | 'retiree' | null;
  /** Sorties reçues de ce service, encore au journal. */
  sorties: number;
  /** Le connecteur accepte de nouvelles connexions. */
  ouvert: boolean;
}) {
  const [etat, envoyer, enCours] = useActionState(gererConnexion, {});
  const id = useId();
  const langue = useLangue();
  const t = textesReglages[langue].connexions.essai;
  const service = <input type="hidden" name="fournisseur" value={fournisseur} />;
  return (
    <>
      <MessageForm etat={etat} id={`${id}-message`} />
      {statut === 'active' ? (
        <details className="signalement">
          <summary>{t.retirer}</summary>
          <form action={envoyer} className="form">
            {service}
            <p className="field__hint" id={`${id}-retrait`}>
              {t.retirerTexte}
            </p>
            {sorties > 0 ? (
              <ChampCase
                id={`${id}-sorties`}
                nom="avecSorties"
                label={accorder(t.avecSorties, sorties, langue)}
                defaut={etat.valeurs?.avecSorties === 'on'}
              />
            ) : null}
            <div className="btn-row">
              <button
                className="btn btn--ghost"
                type="submit"
                name="geste"
                value="retirer"
                disabled={enCours}
                aria-describedby={`${id}-retrait`}
              >
                {t.retirer}
              </button>
            </div>
          </form>
        </details>
      ) : (
        <>
          {statut === 'retiree' && sorties > 0 ? (
            <details className="signalement">
              <summary>{accorder(t.supprimer, sorties, langue)}</summary>
              <form action={envoyer} className="form">
                {service}
                <input type="hidden" name="avecSorties" value="on" />
                <p className="field__hint" id={`${id}-suppression`}>
                  {t.supprimerTexte}
                </p>
                <div className="btn-row">
                  <button
                    className="btn btn--ghost"
                    type="submit"
                    name="geste"
                    value="retirer"
                    disabled={enCours}
                    aria-describedby={`${id}-suppression`}
                  >
                    {accorder(t.supprimer, sorties, langue)}
                  </button>
                </div>
              </form>
            </details>
          ) : null}
          {ouvert ? (
            <form action={envoyer} className="btn-row">
              {service}
              <button className="btn btn--primary" type="submit" name="geste" value="connecter" disabled={enCours}>
                {statut === null ? t.connecter : t.reconnecter}
              </button>
            </form>
          ) : null}
        </>
      )}
    </>
  );
}
