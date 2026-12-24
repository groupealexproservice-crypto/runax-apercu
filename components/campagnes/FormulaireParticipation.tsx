'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { MessageForm } from '@/components/ui/Champs';
import { participerAuChallenge } from '@/lib/actions/campagnes';
import { textesCampagnes } from '@/lib/i18n/textes/campagnes';

interface Cible {
  campagneId: string;
  slug: string;
}

function Cible({ campagneId, slug }: Cible) {
  return (
    <>
      <input type="hidden" name="campagneId" value={campagneId} />
      <input type="hidden" name="slug" value={slug} />
    </>
  );
}

/**
 * Rejoindre un challenge, ou y revenir. Le composant reste en place une fois la personne inscrite : la réponse se lit là où
 * elle a cliqué. Il garde aussi cette réponse si elle quitte ensuite le challenge : une réussite ne se montre donc qu'à
 * une personne inscrite.
 */
export function FormulaireParticipation({ statut, ...cible }: Cible & { statut: 'active' | 'quittee' | null }) {
  const [etat, envoyer, enCours] = useActionState(participerAuChallenge, {});
  const idMessage = useId();
  const t = textesCampagnes[useLangue()].rejoindre;
  if (statut === 'active') {
    return etat.reussi ? <MessageForm etat={etat} id={idMessage} /> : <p className="participe">{t.inscrit}</p>;
  }
  const refus = etat.reussi ? {} : etat;
  return (
    <form action={envoyer}>
      <Cible {...cible} />
      <button
        className="btn btn--primary"
        type="submit"
        name="geste"
        value="rejoindre"
        disabled={enCours}
        aria-describedby={refus.message ? idMessage : undefined}
      >
        {statut === 'quittee' ? t.revenir : t.bouton}
      </button>
      <MessageForm etat={refus} id={idMessage} />
    </form>
  );
}

/** Départ en deux gestes : le volet dit d'abord ce que deviennent les kilomètres. Sa réussite se lit une fois partie. */
export function FormulaireDepart({ inscrit, ...cible }: Cible & { inscrit: boolean }) {
  const [etat, envoyer, enCours] = useActionState(participerAuChallenge, {});
  const id = useId();
  const t = textesCampagnes[useLangue()].moi;
  if (!inscrit) return etat.reussi ? <MessageForm etat={etat} id={`${id}-message`} /> : null;
  return (
    <details className="signalement">
      <summary>{t.quitterTitre}</summary>
      <form action={envoyer} className="form">
        <Cible {...cible} />
        <p className="field__hint" id={`${id}-texte`}>
          {t.quitterTexte}
        </p>
        <MessageForm etat={etat.reussi ? {} : etat} id={`${id}-message`} />
        <div className="btn-row">
          <button
            className="btn btn--ghost"
            type="submit"
            name="geste"
            value="quitter"
            disabled={enCours}
            aria-describedby={`${id}-texte`}
          >
            {t.quitterBouton}
          </button>
        </div>
      </form>
    </details>
  );
}
