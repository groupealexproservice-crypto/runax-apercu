'use client';

import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, ChampZone } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { garderMaComparaison, noterMesConditions } from '@/lib/actions/performance-lab';
import { textesComparer } from '@/lib/i18n/textes/lab-comparer';
import { NOTE_COMPARAISON_MAX, VENTS, type Vent } from '@/lib/performance-lab/comparateur-bornes';

/** Température et vent d'une sortie, notés à la main. */
export function ComparerConditions({
  sortieId,
  temperatureC,
  vent,
}: {
  sortieId: string;
  temperatureC: number | null;
  vent: Vent | null;
}) {
  const { conditions: t, sorties } = textesComparer[useLangue()];
  const depart = { temperature: temperatureC === null ? '' : String(temperatureC), vent: vent ?? '' };
  const { cadre, id, v, e } = useFormulaire(noterMesConditions, depart);
  return (
    <Cadre cadre={cadre} libelle={t.enregistrer}>
      <input type="hidden" name="sortieId" value={sortieId} />
      <ChampTexte
        id={`${id}-temperature`}
        nom="temperature"
        label={t.temperature}
        indice={t.temperatureIndice}
        erreur={e.temperature}
        defaut={v.temperature}
        maxLength={3}
        autoComplete="off"
      />
      <ChampChoix
        id={`${id}-vent`}
        nom="vent"
        label={t.vent}
        defaut={v.vent}
        options={[
          { valeur: '', libelle: t.ventInconnu },
          ...VENTS.map((valeur) => ({ valeur, libelle: sorties.vents[valeur] })),
        ]}
      />
    </Cadre>
  );
}

export function ComparerGarder({ a, b, note }: { a: string; b: string; note: string }) {
  const { garder: t } = textesComparer[useLangue()];
  const { cadre, id, v, e } = useFormulaire(garderMaComparaison, { note });
  return (
    <Cadre cadre={cadre} libelle={t.bouton}>
      <input type="hidden" name="a" value={a} />
      <input type="hidden" name="b" value={b} />
      <ChampZone
        id={`${id}-note`}
        nom="note"
        label={t.note}
        indice={t.noteIndice}
        erreur={e.note}
        defaut={v.note}
        rows={3}
        maxLength={NOTE_COMPARAISON_MAX}
      />
    </Cadre>
  );
}
