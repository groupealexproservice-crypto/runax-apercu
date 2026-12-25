'use client';

import { Lien, useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { noterConditions } from '@/lib/actions/lab';
import { VENTS, type Vent } from '@/lib/domain/comparateur';
import { textesLab } from '@/lib/i18n/textes/lab';

/** Sur la page d'une sortie : la météo du jour, qui sert à la comparer, puis le lien vers la comparaison. */
export function FormulaireConditions({
  sortieId,
  temperatureC,
  vent,
}: {
  sortieId: string;
  temperatureC: number | null;
  vent: Vent | null;
}) {
  const { conditions: t, vents } = textesLab[useLangue()];
  const { cadre, id, v, e } = useFormulaire(noterConditions, {
    temperature: temperatureC === null ? '' : String(temperatureC).replace('-', '\u2212'),
    vent: vent ?? '',
  });
  return (
    <>
      <p>{t.texte}</p>
      <Cadre cadre={cadre} libelle={t.bouton}>
        <input type="hidden" name="sortieId" value={sortieId} />
        <ChampTexte
          id={`${id}-temperature`}
          nom="temperature"
          label={t.temperature}
          indice={t.temperatureIndice}
          erreur={e.temperature}
          defaut={v.temperature}
          autoComplete="off"
          maxLength={3}
        />
        <ChampChoix
          id={`${id}-vent`}
          nom="vent"
          label={t.vent}
          defaut={v.vent}
          options={[{ valeur: '', libelle: t.nonNote }, ...VENTS.map((nom) => ({ valeur: nom, libelle: vents[nom] }))]}
        />
      </Cadre>
      <p>
        <Lien href={`/mon-espace/lab/comparer?a=${sortieId}`}>{t.comparer}</Lien>
      </p>
    </>
  );
}
