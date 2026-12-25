import Link from 'next/link';
import type { ReactNode } from 'react';
import { ClotureSemaine, FormulaireChallenge, FormulaireReglement, GesteChallenge } from './FormulairesEquipe';
import { jourDuChallenge, periodeEnClair } from './libelles';
import { saisieDeCampagne, saisieDuReglement, SEUIL_PUBLIC } from '@/lib/domain/campagnes';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { formaterDateHeure, formaterDateLongue } from '@/lib/domain/validation';
import { accorder } from '@/lib/i18n/remplir';
import { textesCampagnes } from '@/lib/i18n/textes/campagnes';
import { nomsDesManques, type FicheCampagne } from '@/lib/serveur/campagnes';

/** Parties de la fiche d'un challenge, pour l'équipe (app/administration/challenges/[id]). En français seulement. */

type Fiche = { challenge: FicheCampagne };

/** Tableau de l'équipe : il défile dans son cadre sur un téléphone, au doigt comme au clavier. */
export function Tableau({
  id,
  legende,
  colonnes,
  children,
}: {
  id: string;
  legende: string;
  colonnes: readonly string[];
  children: ReactNode;
}) {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-labelledby={id}>
      <table className="table table--dates table--noms">
        <caption id={id}>{legende}</caption>
        <thead>
          <tr>
            {colonnes.map((colonne) => (
              <th key={colonne} scope="col">
                {colonne}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function PublicationChallenge({ challenge }: Fiche) {
  return (
    <section aria-labelledby="publication-titre">
      <h2 id="publication-titre">Publication</h2>
      {challenge.manque.length > 0 ? (
        <p className="callout">Avant de publier, il manque {nomsDesManques(challenge.manque)}.</p>
      ) : (
        <GesteChallenge
          geste="publier"
          campagneId={challenge.id}
          libelle="Publier maintenant"
          confirmation={{
            titre: 'Publier le challenge',
            texte:
              'La page s’ouvre à tous et les inscriptions commencent. L’adresse, les dates et le fuseau ne changeront plus.',
          }}
        />
      )}
    </section>
  );
}

export function SuiviChallenge({ challenge }: Fiche) {
  const { compteur, exclusions } = challenge;
  const faits = [
    ['Participants', formaterEntier(compteur?.participants ?? 0, 'fr')],
    ['Total', `${formaterKm(compteur?.metres ?? 0, 'fr')} km`],
    ['Départs', formaterEntier(challenge.departs, 'fr')],
  ];
  return (
    <section aria-labelledby="suivi-titre">
      <h2 id="suivi-titre">Suivi</h2>
      <dl className="facts">
        {faits.map(([nom, valeur]) => (
          <div key={nom}>
            <dt>{nom}</dt>
            <dd className="num">{valeur}</dd>
          </div>
        ))}
      </dl>
      <p className="small">
        {compteur ? `Calculé le ${formaterDateHeure(compteur.calculeLe, 'fr')} (heure de Montréal). ` : null}
        {`Le public voit le total à partir de ${SEUIL_PUBLIC} participants.`}
      </p>
      <GesteChallenge geste="recalculer" campagneId={challenge.id} libelle="Vérifier le total" />
      {exclusions.length > 0 ? (
        <Tableau
          id="exclusions-legende"
          legende="Sorties qui ne comptent pas, par raison"
          colonnes={['Raison', 'Sorties']}
        >
          {exclusions.map(({ raison, sorties }) => (
            <tr key={raison}>
              <th scope="row">{textesCampagnes.fr.raisons[raison]}</th>
              <td>{formaterEntier(sorties, 'fr')}</td>
            </tr>
          ))}
        </Tableau>
      ) : null}
    </section>
  );
}

export function SemainesEquipe({ challenge }: Fiche) {
  return (
    <section aria-labelledby="semaines-titre">
      <h2 id="semaines-titre">Semaines</h2>
      <Tableau
        id="semaines-legende"
        legende="Une semaine close garde ses sommes"
        colonnes={['Semaine', 'Total', 'Sorties', 'Semaines validées', 'Clôture']}
      >
        {challenge.semaines.map((semaine) => (
          <tr key={semaine.id}>
            <th scope="row">
              {semaine.numero}. {periodeEnClair(semaine, 'fr')}
            </th>
            {semaine.etat === 'close' ? (
              <>
                <td>{formaterKm(semaine.metres ?? 0, 'fr')} km</td>
                <td>{formaterEntier(semaine.activites ?? 0, 'fr')}</td>
                <td>{accorder({ un: '{n} personne', plusieurs: '{n} personnes' }, semaine.admissibles ?? 0, 'fr')}</td>
              </>
            ) : (
              <td colSpan={3}>Comptée à sa clôture</td>
            )}
            <td>
              {challenge.statut === 'brouillon' ? (
                'Après la publication'
              ) : (
                <ClotureSemaine
                  campagneId={challenge.id}
                  periodeId={semaine.id}
                  cloturable={semaine.cloturable}
                  texte={
                    semaine.closeLe
                      ? `Close le ${jourDuChallenge(semaine.closeLe, challenge, 'fr')}`
                      : `Se clôt le ${formaterDateLongue(semaine.clotureLe, 'fr')}`
                  }
                />
              )}
            </td>
          </tr>
        ))}
      </Tableau>
    </section>
  );
}

export function ReglementEquipe({ challenge }: Fiche) {
  const { versions } = challenge;
  const brouillon = challenge.statut === 'brouillon';
  const derniere = versions.at(-1);
  return (
    <section aria-labelledby="reglement-titre">
      <h2 id="reglement-titre">Règlement</h2>
      <ul className="liste-regles">
        {versions.map((version) => (
          <li key={version.version}>
            Version {version.version}, applicable à partir du {formaterDateLongue(version.effetLe, 'fr')}
            {version.resumeFr === '' ? '' : ` : ${version.resumeFr}`}
          </li>
        ))}
      </ul>
      <p>
        <Link href={`/challenges/${challenge.slug}/reglement`}>Lire le règlement comme un participant</Link>
      </p>
      {derniere && (brouillon || challenge.phase !== 'terminee') ? (
        <>
          <h3>{brouillon ? 'Changer le règlement' : 'Préparer une nouvelle version'}</h3>
          <FormulaireReglement
            campagneId={challenge.id}
            valeurs={saisieDuReglement(derniere.regles)}
            nouvelleVersion={!brouillon}
          />
        </>
      ) : (
        <p className="small">Le challenge est terminé : son règlement ne change plus.</p>
      )}
    </section>
  );
}

export function TextesEquipe({ challenge }: Fiche) {
  const brouillon = challenge.statut === 'brouillon';
  return (
    <section aria-labelledby="textes-titre">
      <h2 id="textes-titre">Textes et objectif</h2>
      {brouillon ? null : (
        <p className="small">
          L’adresse, les dates et le fuseau ne changent plus : des personnes se sont inscrites en les lisant.
        </p>
      )}
      <FormulaireChallenge campagneId={challenge.id} valeurs={saisieDeCampagne(challenge)} fige={!brouillon} />
    </section>
  );
}
