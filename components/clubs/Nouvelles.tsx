'use client';

import { useActionState, useEffect, useId, useRef } from 'react';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { NomDeMembre } from '@/components/communaute/NomDeMembre';
import { useLangue } from '@/components/i18n/Langue';
import { ChampZone, MessageForm } from '@/components/ui/Champs';
import { VoletDeGeste } from '@/components/ui/GesteConfirme';
import { actionPublier, actionSupprimerPublication } from '@/lib/actions/clubs';
import type { EtatForm } from '@/lib/actions/formulaire';
import { PUBLICATION_MAX } from '@/lib/domain/clubs';
import { remplir } from '@/lib/i18n/remplir';
import { textesClubs } from '@/lib/i18n/textes/clubs';

/**
 * Réponse d'un geste qui retire une ligne de sa liste. La ligne partie, le bouton qui avait le focus n'existe plus : la
 * réponse le reçoit, et se montre à l'écran.
 */
export function ReponseDeListe({ etat }: { etat: EtatForm }) {
  const cadre = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (etat.message) cadre.current?.focus();
  }, [etat]);
  return (
    <div ref={cadre} tabIndex={-1} className="reponse-de-liste">
      <MessageForm etat={etat} id={id} />
    </div>
  );
}

export interface NouvelleAffichee {
  id: string;
  pseudo: string;
  profilOuvert: boolean;
  texte: string;
  /** Jour et heure, déjà écrits dans la langue de la page. */
  le: string;
  estAuteur: boolean;
  supprimable: boolean;
}

/** Nouvelles d'un club, les plus récentes d'abord : lues, écrites, retirées ou signalées par ses membres. */
export function Nouvelles({
  club,
  nouvelles,
  peutPublier,
}: {
  club: { id: string; slug: string };
  nouvelles: readonly NouvelleAffichee[];
  peutPublier: boolean;
}) {
  const [publiee, publier, publication] = useActionState(actionPublier, {});
  const [retiree, retirer, retrait] = useActionState(actionSupprimerPublication, {});
  const id = useId();
  const t = textesClubs[useLangue()].nouvelles;
  return (
    <>
      {peutPublier ? (
        <form action={publier} className="form" noValidate>
          <input type="hidden" name="clubId" value={club.id} />
          <input type="hidden" name="slug" value={club.slug} />
          <ChampZone
            id={`${id}-texte`}
            nom="texte"
            label={t.champ}
            // Publiée, la nouvelle est dans la liste : le champ se vide.
            defaut={publiee.reussi ? '' : (publiee.valeurs?.texte ?? '')}
            erreur={publiee.erreurs?.texte}
            maxLength={PUBLICATION_MAX}
            rows={3}
            indice={remplir(t.indice, { max: PUBLICATION_MAX })}
          />
          <MessageForm etat={publiee} id={`${id}-message`} />
          <div className="btn-row">
            <button className="btn btn--primary" type="submit" disabled={publication}>
              {t.bouton}
            </button>
          </div>
        </form>
      ) : null}
      <ReponseDeListe etat={retiree} />
      {nouvelles.length === 0 ? (
        <p>{t.aucune}</p>
      ) : (
        <ul className="liste-commentaires">
          {nouvelles.map((nouvelle) => (
            <li key={nouvelle.id} className="commentaire">
              <p className="commentaire__entete">
                <strong>
                  <NomDeMembre pseudo={nouvelle.pseudo} profilOuvert={nouvelle.profilOuvert} />
                </strong>{' '}
                <span>{nouvelle.le}</span>
              </p>
              <p className="texte-libre">{nouvelle.texte}</p>
              {nouvelle.supprimable ? (
                <VoletDeGeste
                  envoyer={retirer}
                  enCours={retrait}
                  champs={{ id: nouvelle.id, slug: club.slug }}
                  titre={t.retirer}
                  avertissement={t.retirerTexte}
                  bouton={t.retirerBouton}
                />
              ) : null}
              {nouvelle.estAuteur ? null : <FormulaireSignalement cibleType="publication" cibleId={nouvelle.id} />}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
