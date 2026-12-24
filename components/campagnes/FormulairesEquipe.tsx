'use client';

import { useActionState, useId, type ReactNode } from 'react';
import { ChampCase, ChampChoix, ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import {
  creerPiloteMontreal,
  enregistrerChallenge,
  enregistrerReglement,
  gererChallenge,
} from '@/lib/actions/campagnes-equipe';
import {
  ACCROCHE_CAMPAGNE_MAX,
  DESCRIPTION_CAMPAGNE_MAX,
  RESUME_REGLES_MAX,
  SLUG_MAX,
  TITRE_CAMPAGNE_MAX,
  type SaisieCampagne,
  type SaisieReglement,
} from '@/lib/domain/campagnes';
import { libelleSport, libelleTerrain, SPORTS_SORTIE, TERRAINS_SORTIE } from '@/lib/domain/sorties';

/** Formulaires de l'équipe pour les challenges collectifs. Pages d'administration en français seulement. */

const FIGES = ['slug', 'debut', 'fin', 'fuseau'] as const;

/** Textes, dates et objectif. Publié, un challenge garde son adresse, ses dates et son fuseau : ils ne sont plus demandés. */
export function FormulaireChallenge({
  campagneId,
  valeurs,
  fige = false,
}: {
  campagneId?: string;
  valeurs: SaisieCampagne;
  fige?: boolean;
}) {
  const [etat, envoyer, enCours] = useActionState(enregistrerChallenge, {});
  const id = useId();
  const v = { ...valeurs, ...etat.valeurs };
  const e = etat.erreurs ?? {};
  return (
    <form action={envoyer} className="form" noValidate>
      {campagneId ? <input type="hidden" name="campagneId" value={campagneId} /> : null}
      {fige ? (
        FIGES.map((nom) => <input key={nom} type="hidden" name={nom} value={valeurs[nom]} />)
      ) : (
        <>
          <ChampTexte
            id={`${id}-slug`}
            nom="slug"
            label="Adresse de la page"
            indice={`Elle suit « /challenges/ » : lettres sans accent, chiffres et traits d’union, ${SLUG_MAX} caractères au plus. Vide, elle vient du titre français.`}
            defaut={v.slug}
            erreur={e.slug}
            maxLength={SLUG_MAX}
          />
          <div className="grid grid--2">
            <ChampTexte
              id={`${id}-debut`}
              nom="debut"
              type="date"
              label="Premier jour"
              defaut={v.debut}
              erreur={e.debut}
              requis
            />
            <ChampTexte
              id={`${id}-fin`}
              nom="fin"
              type="date"
              label="Dernier jour"
              defaut={v.fin}
              erreur={e.fin}
              requis
            />
          </div>
          <ChampTexte
            id={`${id}-fuseau`}
            nom="fuseau"
            label="Fuseau horaire"
            indice="Nom IANA, par exemple America/Montreal."
            defaut={v.fuseau}
            erreur={e.fuseau}
            requis
          />
        </>
      )}
      <ChampTexte
        id={`${id}-objectif`}
        nom="objectifKm"
        label="Objectif commun, en kilomètres"
        indice="Vide : la page montre le total, sans objectif."
        inputMode="decimal"
        defaut={v.objectifKm}
        erreur={e.objectifKm}
      />
      {(['Fr', 'En'] as const).map((langue) => {
        const nomDeLangue = langue === 'Fr' ? 'français' : 'anglais';
        const lang = langue === 'En' ? 'en' : undefined;
        return (
          <fieldset key={langue} className="form">
            <legend className="carte-titre">Textes en {nomDeLangue}</legend>
            <ChampTexte
              id={`${id}-titre${langue}`}
              nom={`titre${langue}`}
              label={`Titre en ${nomDeLangue}`}
              lang={lang}
              defaut={v[`titre${langue}`]}
              erreur={e[`titre${langue}`]}
              maxLength={TITRE_CAMPAGNE_MAX}
              requis={langue === 'Fr'}
            />
            <ChampTexte
              id={`${id}-accroche${langue}`}
              nom={`accroche${langue}`}
              label={`Accroche en ${nomDeLangue}`}
              indice="Une phrase, sous le titre et dans les résultats de recherche."
              lang={lang}
              defaut={v[`accroche${langue}`]}
              erreur={e[`accroche${langue}`]}
              maxLength={ACCROCHE_CAMPAGNE_MAX}
            />
            <ChampZone
              id={`${id}-description${langue}`}
              nom={`description${langue}`}
              label={`Description en ${nomDeLangue}`}
              lang={lang}
              defaut={v[`description${langue}`]}
              erreur={e[`description${langue}`]}
              maxLength={DESCRIPTION_CAMPAGNE_MAX}
              rows={5}
            />
          </fieldset>
        );
      })}
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button className="btn btn--primary" type="submit" disabled={enCours}>
          {campagneId ? 'Enregistrer' : 'Créer le brouillon'}
        </button>
      </div>
    </form>
  );
}

function GroupeDeCases({
  id,
  legende,
  indice,
  erreur,
  children,
}: {
  id: string;
  legende: string;
  indice?: string;
  erreur?: string;
  children: ReactNode;
}) {
  const decrit = [indice ? `${id}-indice` : null, erreur ? `${id}-erreur` : null].filter(Boolean).join(' ');
  return (
    <fieldset className="field groupe-cases" aria-describedby={decrit || undefined}>
      <legend className="legend">{legende}</legend>
      {indice ? (
        <p id={`${id}-indice`} className="field__hint">
          {indice}
        </p>
      ) : null}
      {children}
      {erreur ? (
        <p id={`${id}-erreur`} className="field__error">
          {erreur}
        </p>
      ) : null}
    </fieldset>
  );
}

/**
 * Règlement. Un brouillon récrit sa première version ; publié, le challenge gagne une version datée, avec ce qui change
 * dans chaque langue.
 */
export function FormulaireReglement({
  campagneId,
  valeurs,
  nouvelleVersion,
}: {
  campagneId: string;
  valeurs: SaisieReglement;
  nouvelleVersion: boolean;
}) {
  const [etat, envoyer, enCours] = useActionState(enregistrerReglement, {});
  const id = useId();
  const e = etat.erreurs ?? {};
  const texte = (nom: 'distanceMinKm' | 'depuis' | 'plafondJourKm' | 'delaiCorrectionJours') =>
    etat.valeurs?.[nom] ?? valeurs[nom];
  // Une case décochée revient vide : elle ne reprend pas sa valeur de départ.
  const cochee = (nom: string, depart: boolean) =>
    etat.valeurs?.[nom] === undefined ? depart : etat.valeurs[nom] === 'on';
  return (
    <form action={envoyer} className="form" noValidate>
      <input type="hidden" name="campagneId" value={campagneId} />
      <ChampTexte
        id={`${id}-distance`}
        nom="distanceMinKm"
        label="Distance minimale d’une sortie, en kilomètres"
        inputMode="decimal"
        defaut={texte('distanceMinKm')}
        erreur={e.distanceMinKm}
        requis
      />
      <GroupeDeCases id={`${id}-sports`} legende="Activités acceptées" erreur={e.sports}>
        {SPORTS_SORTIE.map((sport) => (
          <ChampCase
            key={sport}
            id={`${id}-sport-${sport}`}
            nom={`sport-${sport}`}
            label={libelleSport(sport, 'fr')}
            defaut={cochee(`sport-${sport}`, valeurs.sports.includes(sport))}
          />
        ))}
      </GroupeDeCases>
      <GroupeDeCases
        id={`${id}-terrains`}
        legende="Terrains acceptés"
        indice="Aucune case cochée : tous les terrains comptent."
        erreur={e.terrains}
      >
        {TERRAINS_SORTIE.map((terrain) => (
          <ChampCase
            key={terrain}
            id={`${id}-terrain-${terrain}`}
            nom={`terrain-${terrain}`}
            label={libelleTerrain(terrain, 'fr')}
            defaut={cochee(`terrain-${terrain}`, valeurs.terrains.includes(terrain))}
          />
        ))}
      </GroupeDeCases>
      <ChampCase
        id={`${id}-saisie`}
        nom="saisieManuelle"
        label="Une sortie écrite à la main compte"
        defaut={cochee('saisieManuelle', valeurs.saisieManuelle)}
      />
      <ChampChoix
        id={`${id}-depuis`}
        nom="depuis"
        label="Les sorties comptent"
        defaut={texte('depuis')}
        erreur={e.depuis}
        options={[
          { valeur: 'inscription', libelle: 'depuis le jour de l’inscription' },
          { valeur: 'debut', libelle: 'depuis le premier jour du challenge' },
        ]}
      />
      <ChampTexte
        id={`${id}-plafond`}
        nom="plafondJourKm"
        label="Plafond par personne et par jour, en kilomètres"
        indice="Vide : sans plafond."
        inputMode="decimal"
        defaut={texte('plafondJourKm')}
        erreur={e.plafondJourKm}
      />
      <ChampTexte
        id={`${id}-delai`}
        nom="delaiCorrectionJours"
        label="Jours laissés pour corriger une sortie après la fin de sa semaine"
        indice="De 0 à 14. La semaine se clôt ensuite."
        inputMode="numeric"
        defaut={texte('delaiCorrectionJours')}
        erreur={e.delaiCorrectionJours}
        requis
      />
      {nouvelleVersion ? (
        <>
          <ChampTexte
            id={`${id}-effet`}
            nom="effetLe"
            type="date"
            label="Date d’effet"
            indice="Demain au plus tôt : une sortie déjà faite garde les règles de son jour."
            defaut={etat.valeurs?.effetLe ?? ''}
            requis
          />
          <ChampZone
            id={`${id}-resumeFr`}
            nom="resumeFr"
            label="Ce qui change, en français"
            defaut={etat.valeurs?.resumeFr ?? ''}
            maxLength={RESUME_REGLES_MAX}
            rows={2}
            requis
          />
          <ChampZone
            id={`${id}-resumeEn`}
            nom="resumeEn"
            label="Ce qui change, en anglais"
            lang="en"
            defaut={etat.valeurs?.resumeEn ?? ''}
            maxLength={RESUME_REGLES_MAX}
            rows={2}
            requis
          />
        </>
      ) : null}
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button className="btn btn--primary" type="submit" disabled={enCours}>
          {nouvelleVersion ? 'Publier cette version' : 'Enregistrer le règlement'}
        </button>
      </div>
    </form>
  );
}

/** Un geste de l'équipe. Avec `confirmation`, il demande un second clic, sous une phrase qui dit ce qu'il change. */
export function GesteChallenge({
  geste,
  campagneId,
  libelle,
  confirmation,
}: {
  geste: 'publier' | 'archiver' | 'recalculer' | 'supprimer';
  campagneId: string;
  libelle: string;
  confirmation?: { titre: string; texte: string };
}) {
  const [etat, envoyer, enCours] = useActionState(gererChallenge, {});
  const id = useId();
  const formulaire = (
    <form action={envoyer} className="form">
      <input type="hidden" name="campagneId" value={campagneId} />
      {confirmation ? <p id={`${id}-texte`}>{confirmation.texte}</p> : null}
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button
          className={geste === 'publier' ? 'btn btn--primary' : 'btn btn--ghost'}
          type="submit"
          name="geste"
          value={geste}
          disabled={enCours}
          aria-describedby={confirmation ? `${id}-texte` : undefined}
        >
          {libelle}
        </button>
      </div>
    </form>
  );
  if (!confirmation) return formulaire;
  return (
    <details className="signalement">
      <summary>{confirmation.titre}</summary>
      {formulaire}
    </details>
  );
}

/** Clôture d'une semaine, dans sa ligne : la réponse s'y lit encore une fois la semaine close. */
export function ClotureSemaine({
  campagneId,
  periodeId,
  texte,
  cloturable,
}: {
  campagneId: string;
  periodeId: string;
  texte: string;
  cloturable: boolean;
}) {
  const [etat, envoyer, enCours] = useActionState(gererChallenge, {});
  const id = useId();
  return (
    <>
      {texte}
      <MessageForm etat={etat} id={id} />
      {cloturable ? (
        <form action={envoyer}>
          <input type="hidden" name="campagneId" value={campagneId} />
          <input type="hidden" name="periodeId" value={periodeId} />
          <button className="btn btn--ghost btn--sm" type="submit" name="geste" value="clore" disabled={enCours}>
            Clore maintenant
          </button>
        </form>
      ) : null}
    </>
  );
}

export function BoutonPilote() {
  const [etat, envoyer, enCours] = useActionState(creerPiloteMontreal, {});
  const id = useId();
  return (
    <form action={envoyer}>
      <button className="btn btn--ghost" type="submit" disabled={enCours}>
        Préparer le pilote de Montréal
      </button>
      <MessageForm etat={etat} id={id} />
    </form>
  );
}
