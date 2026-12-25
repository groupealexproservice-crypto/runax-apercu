'use client';

import { useLangue } from '@/components/i18n/Langue';
import { Cadre, useFormulaire } from '@/components/social/Formulaires';
import { ChampChoix, ChampTexte, ChampZone } from '@/components/ui/Champs';
import { actionCreerClub, actionModifierClub } from '@/lib/actions/clubs';
import { actionModifierSortie, actionProposerSortie } from '@/lib/actions/sorties-club';
import { ACCES_CLUB, ACCES_PAR_DEFAUT, FUSEAU_CLUB_PAR_DEFAUT, PUBLICATION_CLUB } from '@/lib/domain/clubs';
import { FUSEAUX_PROPOSES, nomDuFuseau } from '@/lib/domain/fuseaux';
import { DESCRIPTION_SOCIALE_MAX, NOM_SOCIAL_MAX } from '@/lib/domain/social';
import { remplir } from '@/lib/i18n/remplir';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import type { PageClub } from '@/lib/serveur/clubs';

/** Nouveau club, ou réglages d'un club existant. Un refus s'affiche sous le champ qu'il vise ; la saisie reste. */
export function FormulaireClub({ club }: { club?: PageClub['club'] }) {
  const { cadre, id, v, e } = useFormulaire(club ? actionModifierClub : actionCreerClub, {
    nom: club?.nom ?? '',
    description: club?.description ?? '',
    acces: club?.acces ?? ACCES_PAR_DEFAUT,
    publication: club?.publication ?? 'equipe',
    fuseau: club?.fuseau ?? FUSEAU_CLUB_PAR_DEFAUT,
  });
  const langue = useLangue();
  const t = textesClubs[langue].champs;
  // Un fuseau choisi autrefois hors de la liste reste proposé : enregistrer le nom ne le change pas.
  const fuseaux = FUSEAUX_PROPOSES.includes(v.fuseau) ? FUSEAUX_PROPOSES : [v.fuseau, ...FUSEAUX_PROPOSES];
  return (
    <Cadre cadre={cadre} libelle={club ? t.enregistrer : t.creer}>
      {club ? (
        <>
          <input type="hidden" name="clubId" value={club.id} />
          <input type="hidden" name="slug" value={club.slug} />
        </>
      ) : null}
      <ChampTexte
        id={`${id}-nom`}
        nom="nom"
        label={t.nom}
        defaut={v.nom}
        erreur={e.nom}
        requis
        maxLength={NOM_SOCIAL_MAX}
        indice={remplir(t.nomIndice, { max: NOM_SOCIAL_MAX })}
      />
      <ChampZone
        id={`${id}-description`}
        nom="description"
        label={t.presentation}
        defaut={v.description}
        erreur={e.description}
        maxLength={DESCRIPTION_SOCIALE_MAX}
        rows={3}
        indice={remplir(t.presentationIndice, { max: DESCRIPTION_SOCIALE_MAX })}
      />
      <ChampChoix
        id={`${id}-acces`}
        nom="acces"
        label={t.acces}
        defaut={v.acces}
        erreur={e.acces}
        options={ACCES_CLUB.map((acces) => ({ valeur: acces, libelle: t.choixAcces[acces] }))}
      />
      <ChampChoix
        id={`${id}-publication`}
        nom="publication"
        label={t.publication}
        defaut={v.publication}
        erreur={e.publication}
        options={PUBLICATION_CLUB.map((choix) => ({ valeur: choix, libelle: t.choixPublication[choix] }))}
      />
      <ChampChoix
        id={`${id}-fuseau`}
        nom="fuseau"
        label={t.fuseau}
        defaut={v.fuseau}
        erreur={e.fuseau}
        options={fuseaux.map((fuseau) => ({ valeur: fuseau, libelle: nomDuFuseau(fuseau, langue) }))}
      />
    </Cadre>
  );
}

/** Sortie proposée au club, ou correction d'une sortie à venir. */
export function FormulaireSortieClub({
  club,
  sortie,
  fuseau,
}: {
  /** Club d'une nouvelle sortie. */
  club?: { id: string; slug: string };
  sortie?: { id: string; titre: string; lieu: string; debutLe: string; heure: string | null; description: string };
  fuseau: string;
}) {
  const { cadre, id, v, e } = useFormulaire(sortie ? actionModifierSortie : actionProposerSortie, {
    titre: sortie?.titre ?? '',
    lieu: sortie?.lieu ?? '',
    debutLe: sortie?.debutLe ?? '',
    heure: sortie?.heure ?? '',
    description: sortie?.description ?? '',
  });
  const langue = useLangue();
  const { champs: t, gestion, sortie: textesSortie } = textesClubs[langue];
  return (
    <Cadre cadre={cadre} libelle={sortie ? textesSortie.enregistrer : gestion.sortie.bouton}>
      {sortie ? <input type="hidden" name="evenementId" value={sortie.id} /> : null}
      {club ? (
        <>
          <input type="hidden" name="clubId" value={club.id} />
          <input type="hidden" name="slug" value={club.slug} />
        </>
      ) : null}
      <ChampTexte
        id={`${id}-titre`}
        nom="titre"
        label={t.titre}
        defaut={v.titre}
        erreur={e.titre}
        requis
        maxLength={NOM_SOCIAL_MAX}
      />
      <ChampTexte
        id={`${id}-lieu`}
        nom="lieu"
        label={t.lieu}
        defaut={v.lieu}
        erreur={e.lieu}
        requis
        maxLength={NOM_SOCIAL_MAX}
        indice={t.lieuIndice}
      />
      <div className="champs-cote-a-cote">
        <ChampTexte
          id={`${id}-jour`}
          nom="debutLe"
          type="date"
          label={t.jour}
          defaut={v.debutLe}
          erreur={e.debutLe}
          requis
        />
        <ChampTexte
          id={`${id}-heure`}
          nom="heure"
          type="time"
          label={t.heure}
          defaut={v.heure}
          erreur={e.heure}
          requis
        />
      </div>
      <p className="field__hint">{remplir(t.heureIndice, { lieu: nomDuFuseau(fuseau, langue) })}</p>
      <ChampZone
        id={`${id}-details`}
        nom="description"
        label={t.details}
        defaut={v.description}
        erreur={e.description}
        maxLength={DESCRIPTION_SOCIALE_MAX}
        rows={3}
        indice={t.detailsIndice}
      />
    </Cadre>
  );
}
