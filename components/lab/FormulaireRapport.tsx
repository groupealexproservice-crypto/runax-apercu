'use client';

import { CHOIX_DE_SEMAINES } from './libelles';
import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, ChampZone } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { creerMonRapport } from '@/lib/actions/lab';
import { NOTE_RAPPORT_MAX, TITRE_RAPPORT_MAX } from '@/lib/domain/rapports';
import { textesLab } from '@/lib/i18n/textes/lab';

export function FormulaireRapport({ debut, semaines }: { debut: string; semaines: number }) {
  const langue = useLangue();
  const { champs: t, creer } = textesLab[langue].rapports;
  const { indice } = textesLab[langue].blocs;
  const { cadre, id, v, e } = useFormulaire(creerMonRapport, {
    titre: '',
    debut,
    semaines: String(semaines),
    note: '',
  });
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
        indice={indice}
        erreur={e.debut}
        defaut={v.debut}
      />
      <ChampChoix
        id={`${id}-semaines`}
        nom="semaines"
        label={t.semaines}
        erreur={e.semaines}
        defaut={v.semaines}
        options={CHOIX_DE_SEMAINES}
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
