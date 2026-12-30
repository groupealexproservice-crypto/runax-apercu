'use client';

import { useActionState, useId, type ReactNode } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampCase, MessageForm } from '@/components/ui/Champs';
import { donnerAccordRecuperation, retirerAccordRecuperation } from '@/lib/actions/consentements';
import { TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesConfidentialite } from '@/lib/i18n/textes/confidentialite';
import { typographierPour } from '@/lib/i18n/typographie';

/**
 * Accord « recuperation » (bilans de récupération et alertes de santé, migration 0019), sur le modèle de l'accord
 * « sante » : texte complet dans la langue de la page, case à cocher, puis retrait possible à tout moment. Le retrait
 * efface les bilans, les alertes de santé et les messages automatiques qui les citent.
 *
 * Sur Mon espace, `suite` (le bilan du jour) prend la place de l'accord une fois donné : le composant reste monté, et la
 * réponse à la case cochée reste affichée au-dessus.
 */
export function AccordRecuperation({
  accordeLe,
  aJour,
  bilansGardes,
  suite,
}: {
  /** Date et heure lisibles de l'accord actif, dans la langue de la page, ou null. */
  accordeLe: string | null;
  /** L'accord actif porte sur la version actuelle du texte. */
  aJour: boolean;
  /** Nombre de bilans gardés. */
  bilansGardes: number;
  suite?: ReactNode;
}) {
  const id = useId();
  const langue = useLangue();
  const t = textesConfidentialite[langue].accordRecuperation;
  const texte = typographierPour(langue, TEXTES_CONSENTEMENT.recuperation.textes[langue]);
  const [etatAccord, actionAccord, accordEnCours] = useActionState(donnerAccordRecuperation, {});
  const [etatRetrait, actionRetrait, retraitEnCours] = useActionState(retirerAccordRecuperation, {});
  const e = etatAccord.erreurs ?? {};

  if (suite && accordeLe && aJour) {
    return (
      <>
        <MessageForm etat={etatAccord} id={`${id}-message-accord`} />
        {suite}
      </>
    );
  }
  return (
    <div className="outil">
      <section className="callout" aria-labelledby={`${id}-texte`}>
        <h3 id={`${id}-texte`} style={{ margin: 0 }}>
          {texte.titre}
        </h3>
        <p className="small" style={{ marginBottom: 0 }}>
          {texte.texte}
        </p>
      </section>

      {accordeLe ? (
        <p>
          <strong>{remplir(t.donne, { date: accordeLe })}</strong>{' '}
          {bilansGardes > 0 ? accorder(t.bilans, bilansGardes, langue) : t.aucunBilan}
        </p>
      ) : (
        <p>
          <strong>{t.aucun}</strong> {t.aucunSuite}
        </p>
      )}

      {accordeLe && !aJour ? <p className="callout callout--warn">{t.texteChange}</p> : null}

      {!accordeLe || !aJour ? (
        <form action={actionAccord} className="form">
          <ChampCase
            id={`${id}-accord`}
            nom="accord"
            label={t.caseAccord}
            defaut={etatAccord.valeurs?.accord === 'on'}
            erreur={e.accord}
          />
          <div className="btn-row">
            <button type="submit" className="btn btn--primary" disabled={accordEnCours}>
              {t.donner}
            </button>
          </div>
          <MessageForm etat={etatAccord} id={`${id}-message-accord`} />
        </form>
      ) : (
        <MessageForm etat={etatAccord} id={`${id}-message-accord`} />
      )}

      {accordeLe ? (
        <form action={actionRetrait} className="form">
          <p className="small">{t.retraitTexte}</p>
          <div className="btn-row">
            <button type="submit" className="btn btn--ghost" disabled={retraitEnCours}>
              {t.retirer}
            </button>
          </div>
          <MessageForm etat={etatRetrait} id={`${id}-message-retrait`} />
        </form>
      ) : (
        <MessageForm etat={etatRetrait} id={`${id}-message-retrait`} />
      )}
    </div>
  );
}
