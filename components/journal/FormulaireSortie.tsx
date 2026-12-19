'use client';

import Link from 'next/link';
import { useActionState, useId } from 'react';
import { ChampChoix, ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import type { EtatForm } from '@/lib/actions/formulaire';
import { NOTES_MAX, RESSENTI_MAX, TITRE_MAX, TYPES_SORTIE, type SaisieSortie } from '@/lib/domain/sorties';

export interface ValeursSortie extends Partial<SaisieSortie> {
  sortieId?: string;
}

type ActionSortie = (etat: EtatForm, formData: FormData) => Promise<EtatForm>;

/** Saisie d'une sortie : création, modification, ou enregistrement d'un résumé importé. */
export function FormulaireSortie({
  action,
  valeurs,
  libelleBouton,
  annulerHref,
  champsCaches,
}: {
  action: ActionSortie;
  valeurs?: ValeursSortie;
  libelleBouton: string;
  annulerHref?: string;
  /** Valeurs envoyées sans saisie (fréquence cardiaque d'un fichier importé, avec l'accord « sante »). */
  champsCaches?: Readonly<Record<string, string>>;
}) {
  const [etat, formAction, enCours] = useActionState(action, {});
  const id = useId();
  const v: ValeursSortie = etat.valeurs ?? valeurs ?? {};
  const e = etat.erreurs ?? {};
  const sortieId = valeurs?.sortieId ?? '';

  return (
    <form action={formAction} className="form" noValidate>
      {sortieId ? <input type="hidden" name="sortieId" value={sortieId} /> : null}
      {Object.entries(champsCaches ?? {}).map(([nom, valeur]) => (
        <input key={nom} type="hidden" name={nom} value={valeur} />
      ))}
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-date`}
        nom="date"
        type="date"
        label="Date de la sortie"
        defaut={v.date ?? ''}
        erreur={e.date}
        requis
      />
      <ChampChoix
        id={`${id}-type`}
        nom="type"
        label="Type de sortie"
        defaut={v.type ?? 'facile'}
        erreur={e.type}
        options={TYPES_SORTIE.map((t) => ({ valeur: t.id, libelle: t.libelle }))}
      />
      <ChampTexte
        id={`${id}-titre`}
        nom="titre"
        label="Titre (facultatif)"
        defaut={v.titre ?? ''}
        erreur={e.titre}
        maxLength={TITRE_MAX}
        indice={`Laissez vide pour un titre automatique. ${TITRE_MAX} caractères au maximum.`}
      />
      <ChampTexte
        id={`${id}-distance`}
        nom="distance"
        label="Distance (km)"
        defaut={v.distance ?? ''}
        erreur={e.distance}
        requis
        inputMode="decimal"
        indice="Par exemple 10,2."
      />
      <ChampTexte
        id={`${id}-duree`}
        nom="duree"
        label="Durée"
        defaut={v.duree ?? ''}
        erreur={e.duree}
        requis
        indice="Format h:mm:ss ou mm:ss, par exemple 52:30."
      />
      <ChampTexte
        id={`${id}-denivele`}
        nom="denivele"
        label="Dénivelé positif en mètres (facultatif)"
        defaut={v.denivele ?? ''}
        erreur={e.denivele}
        inputMode="numeric"
      />
      <ChampTexte
        id={`${id}-rpe`}
        nom="rpe"
        label="Effort ressenti, de 1 à 10 (facultatif)"
        defaut={v.rpe ?? ''}
        erreur={e.rpe}
        inputMode="numeric"
        indice="1 est très facile, 10 est maximal. La charge de la séance est cet effort multiplié par la durée."
      />
      <ChampZone
        id={`${id}-ressenti`}
        nom="ressenti"
        label="Ressenti (facultatif)"
        defaut={v.ressenti ?? ''}
        erreur={e.ressenti}
        maxLength={RESSENTI_MAX}
        rows={3}
        indice="Ce texte reste dans votre journal. Il n’est pas copié dans les notes partagées."
      />
      <ChampZone
        id={`${id}-notes`}
        nom="notes"
        label="Notes (facultatif)"
        defaut={v.notes ?? ''}
        erreur={e.notes}
        maxLength={NOTES_MAX}
        rows={4}
        indice="Ressenti, météo, parcours. Ces notes ne sont visibles que si vous partagez la sortie."
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? 'Enregistrement…' : libelleBouton}
        </button>
        {annulerHref ? (
          <Link className="btn btn--ghost" href={annulerHref}>
            Annuler
          </Link>
        ) : null}
      </div>
    </form>
  );
}
