'use client';

import { Lien, useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, GroupeDeCases } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { ajouterPaire, attribuerPaire, definirPaireDeSortie } from '@/lib/actions/equipement';
import { NOM_CHAUSSURE_MAX } from '@/lib/domain/equipement';
import { textesEquipement } from '@/lib/i18n/textes/equipement';

type Choix = { valeur: string; libelle: string };

export function AjouterPaire() {
  const t = textesEquipement[useLangue()];
  const { cadre, id, v, e } = useFormulaire(ajouterPaire, { nom: '', km: '' });
  return (
    <Cadre cadre={cadre} libelle={t.ajouterBouton}>
      <ChampTexte
        id={`${id}-nom`}
        nom="nom"
        label={t.nom}
        indice={t.nomIndice}
        maxLength={NOM_CHAUSSURE_MAX}
        autoComplete="off"
        requis
        defaut={v.nom}
        erreur={e.nom}
      />
      <ChampTexte
        id={`${id}-km`}
        nom="km"
        label={t.km}
        indice={t.kmIndice}
        inputMode="decimal"
        autoComplete="off"
        defaut={v.km}
        erreur={e.km}
      />
    </Cadre>
  );
}

/** Sorties sans paire : plusieurs d'un coup. */
export function AttribuerPaire({ sorties, paires }: { sorties: Choix[]; paires: Choix[] }) {
  const t = textesEquipement[useLangue()];
  const { cadre, id, v, e } = useFormulaire(attribuerPaire, {
    paire: paires.length === 1 ? paires[0]!.valeur : '',
    sorties: '[]',
  });
  const cochees = JSON.parse(v.sorties) as string[];
  return (
    <Cadre cadre={cadre} libelle={t.attribuer}>
      <GroupeDeCases id={`${id}-sorties`} legende={t.sorties} indice={t.sansPaireIndice} erreur={e.sorties}>
        {sorties.map((sortie) => (
          <div className="check" key={sortie.valeur}>
            <input
              id={`${id}-${sortie.valeur}`}
              type="checkbox"
              name="sorties"
              value={sortie.valeur}
              defaultChecked={cochees.includes(sortie.valeur)}
            />
            <label htmlFor={`${id}-${sortie.valeur}`}>{sortie.libelle}</label>
          </div>
        ))}
      </GroupeDeCases>
      <ChampChoix
        id={`${id}-paire`}
        nom="paire"
        label={t.paire}
        options={[{ valeur: '', libelle: t.choisir }, ...paires]}
        defaut={v.paire}
        erreur={e.paire}
      />
    </Cadre>
  );
}

/** Sur la page d'une sortie, pour sa ou son propriétaire seulement. */
export function PaireDeSortie({
  sortieId,
  paire,
  paires,
}: {
  sortieId: string;
  paire: string | null;
  paires: Choix[];
}) {
  const t = textesEquipement[useLangue()];
  const { cadre, id, v } = useFormulaire(definirPaireDeSortie, { paire: paire ?? '' });
  return (
    <section aria-labelledby={`${id}-titre`} className="pile">
      <h2 id={`${id}-titre`}>{t.sortie.titre}</h2>
      {paires.length === 0 ? (
        <p>{t.sortie.vide}</p>
      ) : (
        <Cadre cadre={cadre} libelle={t.sortie.bouton}>
          <input type="hidden" name="sortieId" value={sortieId} />
          <ChampChoix
            id={`${id}-paire`}
            nom="paire"
            label={t.paire}
            options={[{ valeur: '', libelle: t.sortie.aucune }, ...paires]}
            defaut={v.paire}
          />
        </Cadre>
      )}
      <p>
        <Lien href="/mon-espace/equipement">{t.sortie.lien}</Lien>
      </p>
    </section>
  );
}
