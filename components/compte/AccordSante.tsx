'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampCase, MessageForm } from '@/components/ui/Champs';
import { donnerAccordSante, retirerAccordSante } from '@/lib/actions/consentements';
import { TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesConfidentialite } from '@/lib/i18n/textes/confidentialite';

/** Une heure anglaise finit par l'abréviation « a.m. » ou « p.m. » : son point termine aussi la phrase. */
function unSeulPoint(phrase: string): string {
  return phrase.replace(/\.\.$/, '.');
}

/**
 * Accord « sante » (fréquence cardiaque des sorties importées) : texte complet, case à cocher, puis retrait possible à
 * tout moment. Le retrait efface les valeurs gardées. Le texte présenté est celui de la langue de la page, la même que
 * l'action enregistre avec l'accord (lib/actions/consentements.ts) ; les autres textes suivent cette langue aussi
 * (lib/i18n/textes/confidentialite.ts).
 */
export function AccordSante({
  accordeLe,
  aJour,
  sortiesConcernees,
}: {
  /** Date et heure lisibles de l'accord actif, dans la langue de la page, ou null. */
  accordeLe: string | null;
  /** L'accord actif porte sur la version actuelle du texte. */
  aJour: boolean;
  /** Nombre de sorties qui portent une fréquence cardiaque. */
  sortiesConcernees: number;
}) {
  const id = useId();
  const langue = useLangue();
  const t = textesConfidentialite[langue].accordSante;
  const texte = TEXTES_CONSENTEMENT.sante.textes[langue];
  const [etatAccord, actionAccord, accordEnCours] = useActionState(donnerAccordSante, {});
  const [etatRetrait, actionRetrait, retraitEnCours] = useActionState(retirerAccordSante, {});
  const e = etatAccord.erreurs ?? {};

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
          <strong>{unSeulPoint(remplir(t.donne, { date: accordeLe }))}</strong>{' '}
          {sortiesConcernees > 0 ? accorder(t.sorties, sortiesConcernees, langue) : t.aucuneSortie}
        </p>
      ) : (
        <p>
          <strong>{t.aucun}</strong> {t.aucunSuite}
        </p>
      )}

      {accordeLe && !aJour ? <p className="callout callout--warn">{t.texteChange}</p> : null}

      {!accordeLe || !aJour ? (
        <form action={actionAccord} className="form">
          <ChampCase id={`${id}-accord`} nom="accord" label={t.caseAccord} erreur={e.accord} />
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
