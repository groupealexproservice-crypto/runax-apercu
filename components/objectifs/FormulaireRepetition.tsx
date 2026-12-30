'use client';

import { useActionState, type ReactNode } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampCase, ChampChoix, ChampZone, GroupeDeCases } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { VoletDeGeste } from '@/components/ui/GesteConfirme';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { noterMaRepetition, supprimerMaRepetition } from '@/lib/actions/repetitions-course';
import { textesRepetitions } from '@/lib/i18n/textes/repetitions';
import {
  champEssai,
  ESSAIS,
  REPETITION_TEXTE_MAX,
  type NotesRepetition,
} from '@/lib/performance-lab/repetitions-bornes';

const VIDES: NotesRepetition = { essais: [], ravitaillement: '', bilan: '' };

/** Note une sortie comme répétition, ou change les notes de celle qui est donnée. */
export function FormulaireRepetition({
  objectifId,
  candidates = [],
  repetition,
}: {
  objectifId: string;
  candidates?: readonly { valeur: string; libelle: string }[];
  repetition?: NotesRepetition & { id: string; version: string };
}) {
  const { form: t, essais: noms } = textesRepetitions[useLangue()];
  const { essais, ravitaillement, bilan } = repetition ?? VIDES;
  const { cadre, id, v, e } = useFormulaire<Record<string, string>>(noterMaRepetition, {
    ...{ sortieId: '', ravitaillement, bilan },
    ...Object.fromEntries(ESSAIS.map((essai) => [champEssai(essai), essais.includes(essai) ? 'on' : ''])),
  });
  return (
    <Cadre cadre={cadre} libelle={t.enregistrer}>
      <input type="hidden" name="objectifId" value={objectifId} />
      {repetition ? (
        <>
          <input type="hidden" name="id" value={repetition.id} />
          <input type="hidden" name="version" value={repetition.version} />
        </>
      ) : (
        <ChampChoix
          id={`${id}-sortie`}
          nom="sortieId"
          label={t.sortie}
          options={[{ valeur: '', libelle: t.choisir }, ...candidates]}
          defaut={v.sortieId}
          requis
        />
      )}
      <GroupeDeCases id={`${id}-essais`} legende={t.essais}>
        {ESSAIS.map((essai) => (
          <ChampCase
            key={essai}
            // Le champ « ravitaillement » a son propre identifiant : la case porte celui de son envoi.
            id={`${id}-${champEssai(essai)}`}
            nom={champEssai(essai)}
            label={noms[essai]}
            defaut={v[champEssai(essai)] !== ''}
          />
        ))}
      </GroupeDeCases>
      <ChampZone
        id={`${id}-ravitaillement`}
        nom="ravitaillement"
        label={t.pris}
        indice={t.prisIndice}
        erreur={e.ravitaillement}
        defaut={v.ravitaillement}
        rows={2}
        maxLength={REPETITION_TEXTE_MAX}
      />
      <ChampZone
        id={`${id}-bilan`}
        nom="bilan"
        label={t.bilan}
        indice={t.bilanIndice}
        erreur={e.bilan}
        defaut={v.bilan}
        rows={2}
        maxLength={REPETITION_TEXTE_MAX}
      />
    </Cadre>
  );
}

/** Les répétitions d'une course. Un effacement emporte sa ligne : la réponse se lit au-dessus de la liste. */
export function ListeRepetitions({
  objectifId,
  lignes,
}: {
  objectifId: string;
  lignes: readonly { id: string; contenu: ReactNode }[];
}) {
  const [etat, envoyer, enCours] = useActionState(supprimerMaRepetition, {});
  const t = textesRepetitions[useLangue()];
  return (
    <>
      <ReponseDeListe etat={etat} />
      {lignes.length === 0 ? (
        <p>{t.vide}</p>
      ) : (
        <ul className="liste-sorties">
          {lignes.map((ligne) => (
            <li key={ligne.id}>
              <article className="carte-sortie">
                {ligne.contenu}
                <VoletDeGeste
                  envoyer={envoyer}
                  enCours={enCours}
                  champs={{ id: ligne.id, objectifId }}
                  titre={t.supprimer}
                  avertissement={t.supprimerIndice}
                  bouton={t.supprimerBouton}
                />
              </article>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
