import { periodeEnClair } from '@/components/campagnes/libelles';
import {
  EtapeSuivante,
  FormulaireReglesConcours,
  LancerUnTirage,
  OuvertureDuConcours,
  RefaireLeTirage,
  ValidationEcrite,
} from './FormulairesConcours';
import { ETAT_GAGNANT, nomDuTirage, RAISON } from './libelles';
import {
  ecartPossible,
  phrasesDuConcours,
  RAISONS_ECART,
  TIRAGE_FINAL,
  VALIDATIONS_CONCOURS,
  type StatutGagnant,
} from '@/lib/domain/concours';
import { formaterDateHeure, formaterDateLongue, formaterJour } from '@/lib/domain/validation';
import { accorder } from '@/lib/i18n/remplir';
import {
  nomDuManque,
  type FicheConcours,
  type PersonneTiree,
  type TirageDuConcours,
  type TirageLu,
} from '@/lib/serveur/concours';

/** Parties de la page du concours d'un challenge, pour l'équipe (docs/partenaires.md). En français seulement. */

type Fiche = { fiche: FicheConcours };

export function EtatDuConcours({ fiche }: Fiche) {
  const { campagne, ouvertLe, manques } = fiche;
  return (
    <section aria-labelledby="concours-titre">
      <h2 id="concours-titre">Concours réel</h2>
      {campagne.demonstration ? (
        <p className="callout">Ce challenge est un exemple : seuls des essais y sont possibles.</p>
      ) : ouvertLe ? (
        <p>
          Ouvert depuis le {formaterJour(ouvertLe, 'fr')}. Ses lots s’affichent sur la page du challenge ; ses règles et
          ses lots ne changent plus.
        </p>
      ) : (
        <>
          <p>Aucun concours réel n’est ouvert : la page du challenge n’annonce aucun lot.</p>
          {manques.length > 0 ? (
            <>
              <p>Avant de l’ouvrir, il manque :</p>
              <ul className="liste-regles">
                {manques.map((manque) => (
                  <li key={manque}>{nomDuManque(manque)}</li>
                ))}
              </ul>
            </>
          ) : (
            <OuvertureDuConcours campagneId={campagne.id} />
          )}
        </>
      )}
    </section>
  );
}

export function ReglesDuConcours({
  fiche,
  territoires,
}: Fiche & { territoires: readonly { code: string; nom: string }[] }) {
  const { campagne, regles, ouvertLe, tirages } = fiche;
  const noms = territoires.filter(({ code }) => regles.territoires.includes(code)).map(({ nom }) => nom);
  return (
    <section aria-labelledby="regles-titre">
      <h2 id="regles-titre">Règles du tirage</h2>
      <ul className="liste-regles">
        {phrasesDuConcours(regles, 'fr', noms).map((phrase) => (
          <li key={phrase}>{phrase}</li>
        ))}
      </ul>
      {ouvertLe ? null : (
        <FormulaireReglesConcours
          campagneId={campagne.id}
          regles={regles}
          nombreDeSemaines={tirages.filter((tirage) => tirage.semaine !== TIRAGE_FINAL).length}
          territoires={territoires}
        />
      )}
    </section>
  );
}

export function ValidationsDuConcours({ fiche }: Fiche) {
  const { campagne, validations } = fiche;
  return (
    <section aria-labelledby="validations-titre">
      <h2 id="validations-titre">Validations écrites</h2>
      <p>
        Chacune s’appuie sur un document que l’équipe garde. Le site n’en juge pas : il refuse seulement d’ouvrir un
        concours tant qu’il en manque une.
      </p>
      <ul className="liste-gestion">
        {VALIDATIONS_CONCOURS.map((type) => {
          const notee = validations.find((validation) => validation.type === type);
          return (
            <ValidationEcrite
              key={type}
              campagneId={campagne.id}
              type={type}
              notee={notee ? `Notée le ${formaterJour(notee.valideeLe, 'fr')} : ${notee.reference}` : null}
            />
          );
        })}
      </ul>
    </section>
  );
}

/** Étapes offertes après celle-ci, avec les seules raisons d'écarter qui y conviennent. */
function etapesDe({ statut, suites }: PersonneTiree): { valeur: string; libelle: string }[] {
  const nom: Partial<Record<StatutGagnant, string>> = {
    verifie: 'Vérifié : cette personne peut participer',
    accepte: 'A accepté le lot',
    remis: 'A reçu le lot',
  };
  return suites.flatMap((suite) =>
    suite === 'ecarte'
      ? RAISONS_ECART.filter((raison) => ecartPossible(statut, raison)).map((raison) => ({
          valeur: `ecarte:${raison}`,
          libelle: `À écarter : ${RAISON[raison]}`,
        }))
      : [{ valeur: suite, libelle: nom[suite] ?? suite }],
  );
}

function etatDeLaPersonne({ statut, raison, repondreAvant }: PersonneTiree): string {
  if (statut === 'ecarte') return `Écarté${raison ? ` : ${RAISON[raison]}` : ''}`;
  if (statut !== 'verifie' || !repondreAvant) return ETAT_GAGNANT[statut];
  return `${ETAT_GAGNANT.verifie}. Réponse attendue jusqu’au ${formaterDateLongue(repondreAvant, 'fr')}`;
}

function ResultatDuTirage({ campagneId, tirage, reel }: { campagneId: string; tirage: TirageLu; reel: boolean }) {
  const { personnes, restants } = tirage;
  return (
    <>
      <h3>
        {reel ? 'Tirage réel' : 'Essai'} du {formaterJour(tirage.faitLe, 'fr')}
      </h3>
      <p>
        {accorder(
          { un: '{n} personne dans la liste.', plusieurs: '{n} personnes dans la liste.' },
          tirage.candidats,
          'fr',
        )}{' '}
        {reel ? 'Personne n’est prévenu par le site.' : 'Aucun lot n’est donné, et personne n’est prévenu.'}
      </p>
      {personnes.length > 0 ? (
        <ol className="liste-gestion">
          {personnes.map((personne) => (
            <li key={personne.rang}>
              <div>
                <p>
                  <span className="num">{personne.rang}</span> <strong>{personne.pseudo ?? 'Compte supprimé'}</strong>
                </p>
                <p>{personne.lot}</p>
                <p className="small">{etatDeLaPersonne(personne)}</p>
              </div>
              <EtapeSuivante
                campagneId={campagneId}
                tirageId={tirage.id}
                rang={personne.rang}
                nom={personne.pseudo ?? `rang ${personne.rang}`}
                etapes={etapesDe(personne)}
              />
            </li>
          ))}
        </ol>
      ) : null}
      {restants.length > 0 ? (
        <p>Il reste sans gagnant : {restants.map(({ titre, quantite }) => `${quantite} × ${titre}`).join(', ')}.</p>
      ) : null}
      <details className="signalement">
        <summary>Preuve du tirage</summary>
        <dl className="preuve">
          <dt>Fait le</dt>
          <dd>{formaterDateHeure(tirage.faitLe, 'fr')} (heure de Montréal)</dd>
          <dt>Clé de l’ordre</dt>
          <dd className="num">{tirage.graine}</dd>
          <dt>Empreinte de la liste</dt>
          <dd className="num">{tirage.empreinte}</dd>
        </dl>
        <RefaireLeTirage campagneId={campagneId} tirageId={tirage.id} />
      </details>
    </>
  );
}

export function TirageDeSemaine({ fiche, tirage }: Fiche & { tirage: TirageDuConcours }) {
  const { campagne, ouvertLe } = fiche;
  const { semaine, debut, fin, close, lots, essai, reel } = tirage;
  const nom = nomDuTirage(semaine);
  const id = `tirage-${semaine}`;
  const possible = close && lots.length > 0;
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>{nom}</h2>
      {debut && fin ? <p>{periodeEnClair({ debut, fin }, 'fr')}</p> : null}
      {lots.length === 0 ? (
        <p>Aucun lot pour ce tirage.</p>
      ) : (
        <ul className="liste-regles">
          {lots.map((lot) => (
            <li key={lot.id}>
              {lot.quantite} × {lot.titreFr}, {lot.marque}
              {lot.confirme ? '' : ' (à confirmer)'}
            </li>
          ))}
        </ul>
      )}
      {close ? null : (
        <p>
          {semaine === TIRAGE_FINAL
            ? 'Ce tirage attend que toutes les semaines soient closes.'
            : 'La semaine n’est pas encore close : le tirage attend les corrections.'}
        </p>
      )}
      <LancerUnTirage
        campagneId={campagne.id}
        semaine={semaine}
        nom={nom}
        essai={possible && reel === null}
        reel={possible && reel === null && ouvertLe !== null}
      />
      {reel ? <ResultatDuTirage campagneId={campagne.id} tirage={reel} reel /> : null}
      {essai && !reel ? <ResultatDuTirage campagneId={campagne.id} tirage={essai} reel={false} /> : null}
    </section>
  );
}
