'use client';

import { useActionState, useId } from 'react';
import { ChampCase, ChampChoix, ChampTexte, GroupeDeCases, MessageForm } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { VoletDeGeste } from '@/components/ui/GesteConfirme';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import {
  enregistrerReglesConcours,
  enregistrerValidation,
  gererConcours,
  suivrePersonne,
} from '@/lib/actions/concours-equipe';
import {
  DELAI_REPONSE_MAX_JOURS,
  LIBELLES_VALIDATION,
  type ReglesConcours,
  type ValidationConcours,
} from '@/lib/domain/concours';
import { REFERENCE_MAX } from '@/lib/domain/partenaires';

/** Formulaires et gestes de l'équipe sur le concours d'un challenge. En français seulement. */

export function FormulaireReglesConcours({
  campagneId,
  regles,
  nombreDeSemaines,
  territoires,
}: {
  campagneId: string;
  regles: ReglesConcours;
  nombreDeSemaines: number;
  territoires: readonly { code: string; nom: string }[];
}) {
  const coches = Object.fromEntries(
    territoires.map(({ code }) => [`territoire-${code}`, regles.territoires.includes(code) ? 'on' : '']),
  );
  const { cadre, id, v, e } = useFormulaire(enregistrerReglesConcours, {
    ...coches,
    exclusion: regles.exclusion as string,
    semainesFinal: String(regles.semainesFinal),
    delaiReponseJours: String(regles.delaiReponseJours),
  });
  const valeurs: Readonly<Record<string, string>> = v;
  return (
    <Cadre cadre={cadre} libelle="Enregistrer les règles">
      <input type="hidden" name="campagneId" value={campagneId} />
      <ChampChoix
        id={`${id}-exclusion`}
        nom="exclusion"
        label="Combien de fois une personne peut gagner"
        defaut={v.exclusion}
        erreur={e.exclusion}
        options={[
          { valeur: 'une-fois', libelle: 'Une fois dans tout le challenge' },
          { valeur: 'semaines', libelle: 'Un lot de semaine au plus, puis le tirage final' },
        ]}
      />
      <ChampChoix
        id={`${id}-semaines`}
        nom="semainesFinal"
        label="Semaines validées pour le tirage final"
        defaut={v.semainesFinal}
        erreur={e.semainesFinal}
        options={Array.from({ length: nombreDeSemaines }, (_, place) => ({
          valeur: String(place + 1),
          libelle: String(place + 1),
        }))}
      />
      <ChampTexte
        id={`${id}-delai`}
        nom="delaiReponseJours"
        label="Jours laissés pour répondre"
        indice={`De 1 à ${DELAI_REPONSE_MAX_JOURS}, à partir du jour où l’équipe a vérifié la personne.`}
        inputMode="numeric"
        defaut={v.delaiReponseJours}
        erreur={e.delaiReponseJours}
        requis
      />
      <GroupeDeCases
        id={`${id}-territoires`}
        legende="Territoires admis"
        indice="D’après le pays déclaré à l’inscription. Aucune case : tous, pour un essai seulement."
        erreur={e.territoires}
      >
        <div className="cases-en-colonnes">
          {territoires.map(({ code, nom }) => (
            <ChampCase
              key={code}
              id={`${id}-${code}`}
              nom={`territoire-${code}`}
              label={nom}
              defaut={valeurs[`territoire-${code}`] === 'on'}
            />
          ))}
        </div>
      </GroupeDeCases>
    </Cadre>
  );
}

/** Une validation écrite : ce qu'on attend, et la référence du document une fois qu'il existe. */
export function ValidationEcrite({
  campagneId,
  type,
  notee,
}: {
  campagneId: string;
  type: ValidationConcours;
  /** « Notée le 9 décembre 2026 : Avis no 4 » ; null si elle manque. */
  notee: string | null;
}) {
  const { cadre, id, v, e } = useFormulaire(enregistrerValidation, { reference: '' });
  const [retrait, retirer, enRetrait] = useActionState(gererConcours, {});
  const { titre, attendu } = LIBELLES_VALIDATION[type];
  return (
    <li>
      <div>
        <h3>{titre}</h3>
        <p>{attendu}</p>
        <p className="small">{notee ?? 'Pas encore notée.'}</p>
        <ReponseDeListe etat={retrait} />
      </div>
      {notee === null ? null : (
        <form action={retirer}>
          <input type="hidden" name="campagneId" value={campagneId} />
          <input type="hidden" name="type" value={type} />
          <button
            className="btn btn--ghost btn--sm"
            type="submit"
            name="geste"
            value="retirer-validation"
            disabled={enRetrait}
            aria-label={`Retirer (${titre})`}
          >
            Retirer
          </button>
        </form>
      )}
      <details className="signalement">
        <summary>
          {notee === null ? 'Noter cette validation' : 'Changer la référence'}
          <span className="visually-hidden"> ({titre})</span>
        </summary>
        <Cadre cadre={cadre} libelle="Enregistrer">
          <input type="hidden" name="campagneId" value={campagneId} />
          <input type="hidden" name="type" value={type} />
          <ChampTexte
            id={`${id}-reference`}
            nom="reference"
            label="Référence du document"
            indice="Qui l’a signé, et où l’équipe le garde."
            defaut={v.reference}
            erreur={e.reference}
            maxLength={REFERENCE_MAX}
            requis
          />
        </Cadre>
      </details>
    </li>
  );
}

export function OuvertureDuConcours({ campagneId }: { campagneId: string }) {
  const [etat, envoyer, enCours] = useActionState(gererConcours, {});
  return (
    <VoletDeGeste
      envoyer={envoyer}
      enCours={enCours}
      etat={etat}
      champs={{ campagneId, geste: 'ouvrir' }}
      titre="Ouvrir le concours"
      avertissement="Les lots et les règles s’affichent sur la page du challenge. Dès ce moment, ses règles et ses lots ne changeront plus."
      bouton="Ouvrir maintenant"
    />
  );
}

/** Essai et tirage réel d'une semaine, ou du final. La réponse reste au-dessus du résultat qu'elle annonce. */
export function LancerUnTirage({
  campagneId,
  semaine,
  nom,
  essai,
  reel,
}: {
  campagneId: string;
  semaine: number;
  /** « Semaine 1 », « Tirage final ». */
  nom: string;
  essai: boolean;
  reel: boolean;
}) {
  const [etat, envoyer, enCours] = useActionState(gererConcours, {});
  const champs = { campagneId, semaine: String(semaine) };
  return (
    <>
      <ReponseDeListe etat={etat} />
      {essai ? (
        <form action={envoyer}>
          <input type="hidden" name="campagneId" value={campagneId} />
          <input type="hidden" name="semaine" value={semaine} />
          <button
            className="btn btn--ghost"
            type="submit"
            name="geste"
            value="simuler"
            disabled={enCours}
            aria-label={`Lancer un essai (${nom})`}
          >
            Lancer un essai
          </button>
        </form>
      ) : null}
      {reel ? (
        <VoletDeGeste
          envoyer={envoyer}
          enCours={enCours}
          champs={{ ...champs, geste: 'tirer' }}
          titre="Tirer au sort pour de vrai"
          avertissement="Ce tirage ne se refait pas. Il ne prévient personne : l’équipe vérifie chaque personne, puis lui écrit elle-même."
          bouton="Tirer au sort maintenant"
        />
      ) : null}
    </>
  );
}

/** Refait un tirage depuis sa clé, sans rien changer, et dit s'il donne les mêmes personnes. */
export function RefaireLeTirage({ campagneId, tirageId }: { campagneId: string; tirageId: string }) {
  const [etat, envoyer, enCours] = useActionState(gererConcours, {});
  const id = useId();
  return (
    <form action={envoyer} className="form">
      <input type="hidden" name="campagneId" value={campagneId} />
      <input type="hidden" name="tirageId" value={tirageId} />
      <MessageForm etat={etat} id={id} />
      <div className="btn-row">
        <button className="btn btn--ghost btn--sm" type="submit" name="geste" value="verifier" disabled={enCours}>
          Refaire et comparer
        </button>
      </div>
    </form>
  );
}

/** Étape suivante d'une personne tirée au sort. Sa réponse se lit encore quand il n'y a plus d'étape. */
export function EtapeSuivante({
  campagneId,
  tirageId,
  rang,
  nom,
  etapes,
}: {
  campagneId: string;
  tirageId: string;
  rang: number;
  nom: string;
  etapes: readonly { valeur: string; libelle: string }[];
}) {
  const [etat, envoyer, enCours] = useActionState(suivrePersonne, {});
  const id = useId();
  if (etapes.length === 0) return <ReponseDeListe etat={etat} />;
  return (
    <details className="signalement" open={etat.message ? true : undefined}>
      <summary>
        Étape suivante<span className="visually-hidden"> ({nom})</span>
      </summary>
      <form action={envoyer} className="form">
        <input type="hidden" name="campagneId" value={campagneId} />
        <input type="hidden" name="tirageId" value={tirageId} />
        <input type="hidden" name="rang" value={rang} />
        <ChampChoix
          id={`${id}-suite`}
          nom="suite"
          label="Ce qui s’est passé"
          defaut={etat.valeurs?.suite}
          options={etapes}
        />
        <MessageForm etat={etat} id={`${id}-message`} />
        <div className="btn-row">
          <button className="btn btn--ghost btn--sm" type="submit" disabled={enCours}>
            Enregistrer
          </button>
        </div>
      </form>
    </details>
  );
}
