'use client';

import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, ChampZone } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { creerMonRapport } from '@/lib/actions/performance-lab';
import { accorder } from '@/lib/i18n/remplir';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import { NOTE_RAPPORT_MAX, SEMAINES_PERIODE_MAX, TITRE_RAPPORT_MAX } from '@/lib/performance-lab/rapports-bornes';

export function RapportFormulaire({ debut, semaines }: { debut: string; semaines: number }) {
  const langue = useLangue();
  const { champs: t, creer, semaines: duree } = textesRapports[langue].liste;
  const depart = { titre: '', debut, semaines: String(semaines), note: '' };
  const { cadre, id, v, e } = useFormulaire(creerMonRapport, depart);
  return (
    <Cadre cadre={cadre} libelle={creer}>
      <ChampTexte
        id={`${id}-titre`}
        nom="titre"
        label={t.titre}
        indice={t.titreIndice}
        erreur={e.titre}
        defaut={v.titre}
        maxLength={TITRE_RAPPORT_MAX}
        autoComplete="off"
      />
      <ChampTexte
        id={`${id}-debut`}
        nom="debut"
        type="date"
        label={t.debut}
        indice={t.debutIndice}
        erreur={e.debut}
        defaut={v.debut}
        requis
      />
      <ChampChoix
        id={`${id}-semaines`}
        nom="semaines"
        label={t.semaines}
        erreur={e.semaines}
        defaut={v.semaines}
        options={Array.from({ length: SEMAINES_PERIODE_MAX }, (_, rang) => ({
          valeur: String(rang + 1),
          libelle: accorder(duree, rang + 1, langue),
        }))}
      />
      <ChampZone
        id={`${id}-note`}
        nom="note"
        label={t.note}
        indice={t.noteIndice}
        erreur={e.note}
        defaut={v.note}
        rows={4}
        maxLength={NOTE_RAPPORT_MAX}
      />
    </Cadre>
  );
}
