'use client';

import { useActionState, useId, type ReactNode } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampCase, MessageForm } from '@/components/ui/Champs';
import { donnerAccordLab, retirerAccordLab } from '@/lib/actions/consentements';
import { TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesLab } from '@/lib/i18n/textes/lab';
import { typographierPour } from '@/lib/i18n/typographie';

/**
 * Accord « performance-lab » (migration 0026) : texte complet dans la langue de la page, case à cocher, puis retrait
 * possible à tout moment, qui efface les mesures et les rapports qui en reprennent.
 *
 * Sur la page des mesures, `suite` prend la place de l'accord une fois donné : le composant reste monté, et la réponse à
 * la case cochée reste affichée au-dessus.
 */
export function AccordLab({
  accordeLe,
  aJour,
  mesuresGardees,
  titre: Titre = 'h3',
  suite,
}: {
  /** Date et heure lisibles de l'accord actif, dans la langue de la page, ou null. */
  accordeLe: string | null;
  /** L'accord actif porte sur la version actuelle du texte. */
  aJour: boolean;
  mesuresGardees: number;
  /** Niveau du titre de l'accord : `h2` quand aucun autre titre ne le précède sur la page. */
  titre?: 'h2' | 'h3';
  suite?: ReactNode;
}) {
  const id = useId();
  const langue = useLangue();
  const t = textesLab[langue].accord;
  const texte = typographierPour(langue, TEXTES_CONSENTEMENT['performance-lab'].textes[langue]);
  const [etatAccord, actionAccord, accordEnCours] = useActionState(donnerAccordLab, {});
  const [etatRetrait, actionRetrait, retraitEnCours] = useActionState(retirerAccordLab, {});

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
        <Titre id={`${id}-texte`} className="accord-lab__titre">
          {texte.titre}
        </Titre>
        <p className="small" style={{ marginBottom: 0 }}>
          {texte.texte}
        </p>
      </section>

      {accordeLe ? (
        <p>
          <strong>{remplir(t.donne, { date: accordeLe })}</strong>{' '}
          {mesuresGardees > 0 ? accorder(t.mesures, mesuresGardees, langue) : t.aucune}
        </p>
      ) : (
        <p>
          <strong>{t.aucun}</strong> {t.aucunSuite}
        </p>
      )}

      {accordeLe && !aJour ? <p className="callout callout--warn">{t.texteChange}</p> : null}

      {!accordeLe || !aJour ? (
        <form action={actionAccord} className="form">
          <ChampCase id={`${id}-accord`} nom="accord" label={t.caseAccord} erreur={etatAccord.erreurs?.accord} />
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
