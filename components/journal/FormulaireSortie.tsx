'use client';

import { useActionState, useId } from 'react';
import { Lien, useLangue, useT } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import type { EtatForm } from '@/lib/actions/formulaire';
import {
  NOTES_MAX,
  RESSENTI_MAX,
  SPORTS_SORTIE,
  TERRAINS_SORTIE,
  TITRE_MAX,
  TYPES_SORTIE,
  libelleSport,
  libelleTerrain,
  libelleType,
  type SaisieSortie,
} from '@/lib/domain/sorties';

export interface ValeursSortie extends Partial<SaisieSortie> {
  sortieId?: string;
}

type ActionSortie = (etat: EtatForm, formData: FormData) => Promise<EtatForm>;

/**
 * Saisie d'une sortie : création, modification, ou enregistrement d'un résumé importé. Textes dans la langue de la
 * page (messages/*.json, « run.form ») : l'import d'une sortie, la nouvelle sortie et sa modification sont traduits.
 */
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
  const langue = useLangue();
  const t = useT();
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
        label={t('run.form.date')}
        defaut={v.date ?? ''}
        erreur={e.date}
        requis
      />
      <ChampChoix
        id={`${id}-type`}
        nom="type"
        label={t('run.form.type')}
        defaut={v.type ?? 'facile'}
        erreur={e.type}
        options={TYPES_SORTIE.map((type) => ({ valeur: type.id, libelle: libelleType(type.id, langue) }))}
      />
      <ChampChoix
        id={`${id}-sport`}
        nom="sport"
        label={t('run.form.sport')}
        defaut={v.sport ?? 'course'}
        erreur={e.sport}
        options={SPORTS_SORTIE.map((sport) => ({ valeur: sport, libelle: libelleSport(sport, langue) }))}
      />
      <ChampChoix
        id={`${id}-terrain`}
        nom="terrain"
        label={t('run.form.terrain')}
        defaut={v.terrain ?? ''}
        erreur={e.terrain}
        options={[
          { valeur: '', libelle: t('run.form.terrainUnknown') },
          ...TERRAINS_SORTIE.map((terrain) => ({ valeur: terrain, libelle: libelleTerrain(terrain, langue) })),
        ]}
      />
      <ChampTexte
        id={`${id}-titre`}
        nom="titre"
        label={t('run.form.title')}
        defaut={v.titre ?? ''}
        erreur={e.titre}
        maxLength={TITRE_MAX}
        indice={t('run.form.titleHint', { max: TITRE_MAX })}
      />
      <ChampTexte
        id={`${id}-distance`}
        nom="distance"
        label={t('run.form.distance')}
        defaut={v.distance ?? ''}
        erreur={e.distance}
        requis
        inputMode="decimal"
        indice={t('run.form.distanceHint')}
      />
      <ChampTexte
        id={`${id}-duree`}
        nom="duree"
        label={t('run.form.duration')}
        defaut={v.duree ?? ''}
        erreur={e.duree}
        requis
        indice={t('run.form.durationHint')}
      />
      <ChampTexte
        id={`${id}-denivele`}
        nom="denivele"
        label={t('run.form.elevation')}
        defaut={v.denivele ?? ''}
        erreur={e.denivele}
        inputMode="numeric"
      />
      <ChampTexte
        id={`${id}-rpe`}
        nom="rpe"
        label={t('run.form.effort')}
        defaut={v.rpe ?? ''}
        erreur={e.rpe}
        inputMode="numeric"
        indice={t('run.form.effortHint')}
      />
      <ChampZone
        id={`${id}-ressenti`}
        nom="ressenti"
        label={t('run.form.feeling')}
        defaut={v.ressenti ?? ''}
        erreur={e.ressenti}
        maxLength={RESSENTI_MAX}
        rows={3}
        indice={t('run.form.feelingHint')}
      />
      <ChampZone
        id={`${id}-notes`}
        nom="notes"
        label={t('run.form.notes')}
        defaut={v.notes ?? ''}
        erreur={e.notes}
        maxLength={NOTES_MAX}
        rows={4}
        indice={t('run.form.notesHint')}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? t('run.form.saving') : libelleBouton}
        </button>
        {annulerHref ? (
          <Lien className="btn btn--ghost" href={annulerHref}>
            {t('run.form.cancel')}
          </Lien>
        ) : null}
      </div>
    </form>
  );
}
