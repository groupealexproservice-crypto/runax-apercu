'use client';

import { useActionState, useId, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { enregistrerMonObjectif, noterMonResultat, relierMaSortie } from '@/lib/actions/objectifs';
import { fuseauDeLAppareil, FUSEAUX_PROPOSES, nomDuFuseau } from '@/lib/domain/fuseaux';
import {
  AUTRE_DISTANCE,
  DISTANCES_COURSE,
  libelleDistance,
  NATURES_OBJECTIF,
  NOTE_OBJECTIF_MAX,
  PRIORITES_OBJECTIF,
  TITRE_OBJECTIF_MAX,
  type ObjectifSaisi,
} from '@/lib/domain/objectifs';
import { libelleTerrain, TERRAINS_SORTIE } from '@/lib/domain/sorties';
import { remplir } from '@/lib/i18n/remplir';
import { textesObjectifs } from '@/lib/i18n/textes/objectifs';

type Choix = { valeur: string; libelle: string };

const NOUVEAU: Omit<ObjectifSaisi, 'fuseau'> = {
  nature: 'course',
  titre: '',
  date: '',
  distance: '',
  autreDistance: '',
  priorite: 'A',
  temps: '',
  terrain: '',
  note: '',
};

const sansAbonnement = () => () => {};

/**
 * Fuseau de l'appareil dès que la page est vivante ; avant, celui du site, comme le serveur l'a rendu. Un navigateur
 * réglé sur Montréal répond « Toronto », l'autre nom du même fuseau : Montréal est proposé, et les deux sont au choix.
 */
function useFuseauDeLAppareil(): string {
  const pret = useSyncExternalStore(
    sansAbonnement,
    () => true,
    () => false,
  );
  return useMemo(() => {
    const fuseau = pret ? fuseauDeLAppareil() : 'America/Montreal';
    return fuseau === 'America/Toronto' ? 'America/Montreal' : fuseau;
  }, [pret]);
}

/** Ajoute un objectif, ou modifie celui qui est donné. */
export function FormulaireObjectif({
  objectif,
}: {
  objectif?: { id: string; version: string; saisie: ObjectifSaisi };
}) {
  const langue = useLangue();
  const t = textesObjectifs[langue].champs;
  const fuseau = useFuseauDeLAppareil();
  const { cadre, id, v, e } = useFormulaire(
    enregistrerMonObjectif,
    objectif ? { ...objectif.saisie } : { ...NOUVEAU, fuseau },
  );
  const fuseaux = FUSEAUX_PROPOSES.includes(v.fuseau) ? FUSEAUX_PROPOSES : [v.fuseau, ...FUSEAUX_PROPOSES];
  return (
    <Cadre cadre={cadre} libelle={objectif ? t.enregistrer : t.ajouter}>
      {objectif ? (
        <>
          <input type="hidden" name="id" value={objectif.id} />
          <input type="hidden" name="version" value={objectif.version} />
        </>
      ) : null}
      <div className="champs-cote-a-cote">
        <ChampChoix
          id={`${id}-nature`}
          nom="nature"
          label={t.nature}
          options={NATURES_OBJECTIF.map((nature) => ({ valeur: nature, libelle: t.choixNature[nature] }))}
          defaut={v.nature}
          erreur={e.nature}
        />
        <ChampChoix
          id={`${id}-priorite`}
          nom="priorite"
          label={t.priorite}
          options={PRIORITES_OBJECTIF.map((priorite) => ({ valeur: priorite, libelle: t.choixPriorite[priorite] }))}
          defaut={v.priorite}
          erreur={e.priorite}
        />
      </div>
      <ChampTexte
        id={`${id}-titre`}
        nom="titre"
        label={t.titre}
        indice={t.titreIndice}
        maxLength={TITRE_OBJECTIF_MAX}
        autoComplete="off"
        defaut={v.titre}
        erreur={e.titre}
      />
      <div className="champs-cote-a-cote">
        <ChampTexte
          id={`${id}-date`}
          nom="date"
          type="date"
          label={t.date}
          indice={t.dateIndice}
          requis
          defaut={v.date}
          erreur={e.date}
        />
        <ChampChoix
          id={`${id}-distance`}
          nom="distance"
          label={t.distance}
          indice={t.distanceIndice}
          options={[
            { valeur: '', libelle: t.sansDistance },
            ...DISTANCES_COURSE.map(({ metres }) => ({
              valeur: String(metres),
              libelle: libelleDistance(metres, langue),
            })),
            { valeur: AUTRE_DISTANCE, libelle: t.autre },
          ]}
          defaut={v.distance}
          erreur={e.distance}
        />
      </div>
      <div className="champ-autre-distance">
        <ChampTexte
          id={`${id}-autre`}
          nom="autreDistance"
          label={t.autreDistance}
          indice={t.autreDistanceIndice}
          inputMode="decimal"
          autoComplete="off"
          defaut={v.autreDistance}
          erreur={e.autreDistance}
        />
      </div>
      <div className="champs-cote-a-cote">
        <ChampTexte
          id={`${id}-temps`}
          nom="temps"
          label={t.temps}
          indice={t.tempsIndice}
          autoComplete="off"
          defaut={v.temps}
          erreur={e.temps}
        />
        <ChampChoix
          id={`${id}-terrain`}
          nom="terrain"
          label={t.terrain}
          options={[
            { valeur: '', libelle: t.sansTerrain },
            ...TERRAINS_SORTIE.map((terrain) => ({ valeur: terrain, libelle: libelleTerrain(terrain, langue) })),
          ]}
          defaut={v.terrain}
          erreur={e.terrain}
        />
      </div>
      <ChampChoix
        id={`${id}-fuseau`}
        nom="fuseau"
        label={t.fuseau}
        indice={t.fuseauIndice}
        options={fuseaux.map((valeur) => ({ valeur, libelle: nomDuFuseau(valeur, langue) }))}
        defaut={v.fuseau}
        erreur={e.fuseau}
      />
      <ChampZone
        id={`${id}-note`}
        nom="note"
        label={t.note}
        indice={remplir(t.noteIndice, { max: NOTE_OBJECTIF_MAX })}
        maxLength={NOTE_OBJECTIF_MAX}
        defaut={v.note}
        erreur={e.note}
      />
    </Cadre>
  );
}

/**
 * Résultat d'un objectif : à noter, ou noté (`children`, rendu par la page) et modifiable dans un volet. Un seul composant
 * pour les deux, pour que la confirmation reste lue quand la page se met à jour sous elle.
 */
export function ResultatObjectif({
  objectif,
  note,
  temps,
  sortieId,
  candidates,
  avecTemps,
  children,
}: {
  objectif: { id: string; version: string };
  note: boolean;
  temps: string;
  sortieId: string;
  candidates: Choix[];
  /** Un but sans distance n'a pas de temps officiel à comparer. */
  avecTemps: boolean;
  children: ReactNode;
}) {
  const t = textesObjectifs[useLangue()].resultat;
  const { cadre, id, v, e } = useFormulaire(noterMonResultat, { temps, sortieId });
  const reussi = cadre.etat.reussi === true;
  const formulaire = (
    <Cadre cadre={reussi ? { ...cadre, etat: {} } : cadre} libelle={avecTemps ? t.enregistrer : t.atteint}>
      <input type="hidden" name="id" value={objectif.id} />
      <input type="hidden" name="version" value={objectif.version} />
      {candidates.length > 0 ? (
        <ChampChoix
          id={`${id}-sortie`}
          nom="sortieId"
          label={t.sortie}
          options={[{ valeur: '', libelle: t.sansSortie }, ...candidates]}
          defaut={v.sortieId}
        />
      ) : null}
      {avecTemps ? (
        <ChampTexte
          id={`${id}-temps`}
          nom="temps"
          label={t.temps}
          indice={t.tempsIndice}
          autoComplete="off"
          defaut={v.temps}
          erreur={e.temps}
        />
      ) : null}
    </Cadre>
  );
  if (!note) return formulaire;
  return (
    <>
      {reussi ? <MessageForm etat={cadre.etat} id={`${id}-note`} /> : null}
      {children}
      <details className="signalement">
        <summary>{t.changer}</summary>
        {formulaire}
      </details>
    </>
  );
}

/** Sur la page d'une sortie : la relier à une course prévue ce jour-là. `question` la nomme, juste au-dessus du bouton. */
export function RelierSortie({
  objectif,
  sortieId,
  question,
}: {
  objectif: { id: string; version: string };
  sortieId: string;
  question: ReactNode;
}) {
  const t = textesObjectifs[useLangue()].sortie;
  const [etat, envoyer, enCours] = useActionState(relierMaSortie, {});
  const id = useId();
  return (
    <form action={envoyer} className="form">
      <p id={`${id}-question`}>{question}</p>
      <input type="hidden" name="id" value={objectif.id} />
      <input type="hidden" name="version" value={objectif.version} />
      <input type="hidden" name="sortieId" value={sortieId} />
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button className="btn btn--ghost" type="submit" disabled={enCours} aria-describedby={`${id}-question`}>
          {t.relier}
        </button>
      </div>
    </form>
  );
}
