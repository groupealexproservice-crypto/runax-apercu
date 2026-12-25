'use client';

import { useActionState, useId } from 'react';
import { Lien, useLangue } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { MessageForm } from '@/components/ui/Champs';
import { GesteConfirme } from '@/components/ui/GesteConfirme';
import { actionClub, actionEcouterClub } from '@/lib/actions/clubs';
import { textesClubs } from '@/lib/i18n/textes/clubs';

interface Cible {
  id: string;
  slug: string;
}

/**
 * Entrée dans un club ouvert. Le composant reste en place une fois la personne membre : la réponse se lit là où elle a
 * cliqué. Une réussite ne se montre qu'à un membre : elle ne survit pas à un départ.
 */
export function RejoindreClub({ club, estMembre }: { club: Cible; estMembre: boolean }) {
  const [etat, envoyer, enCours] = useActionState(actionClub, {});
  const id = useId();
  const t = textesClubs[useLangue()].page;
  if (estMembre) return etat.reussi ? <MessageForm etat={etat} id={id} /> : null;
  const refus = etat.reussi ? {} : etat;
  return (
    <form action={envoyer} className="form">
      <input type="hidden" name="clubId" value={club.id} />
      <input type="hidden" name="slug" value={club.slug} />
      <div className="btn-row">
        <button
          className="btn btn--primary"
          type="submit"
          name="geste"
          value="rejoindre"
          disabled={enCours}
          aria-describedby={refus.message ? id : undefined}
        >
          {t.rejoindre}
        </button>
      </div>
      <MessageForm etat={refus} id={id} />
    </form>
  );
}

/** Ce qu'un membre règle pour lui : les avis de ce club, et son départ, avec ce qu'il emporte. */
export function MonAdhesion({
  club,
  avis,
  depart,
}: {
  club: Cible;
  avis: boolean;
  /** Ce que devient le club, si ce départ le change. */
  depart: 'seul' | 'responsable' | null;
}) {
  const [etat, envoyer, enCours] = useActionState(actionEcouterClub, {});
  const id = useId();
  const t = textesClubs[useLangue()].adhesion;
  // Le dernier membre emporte le club entier : rien n'y « reste », la phrase commune serait fausse.
  const suite = depart === 'seul' ? [t.departSeul] : [depart && t.departResponsable, t.quitterTexte];
  return (
    <>
      <p>
        {avis
          ? texteRiche(t.avisOuverts, { lien: (contenu) => <Lien href="/mon-espace/notifications">{contenu}</Lien> })
          : t.avisCoupes}
      </p>
      <form action={envoyer} className="form">
        <input type="hidden" name="clubId" value={club.id} />
        <input type="hidden" name="slug" value={club.slug} />
        <div className="btn-row">
          <button
            className="btn btn--ghost btn--sm"
            type="submit"
            name="avis"
            value={avis ? 'non' : 'oui'}
            disabled={enCours}
          >
            {avis ? t.couper : t.retablir}
          </button>
        </div>
        <MessageForm etat={etat} id={id} />
      </form>
      <GesteConfirme
        action={actionClub}
        champs={{ clubId: club.id, slug: club.slug, geste: 'quitter' }}
        titre={t.quitter}
        avertissement={suite.filter(Boolean).join(' ')}
        bouton={t.quitter}
      />
    </>
  );
}
