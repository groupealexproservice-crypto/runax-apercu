import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { Tableau } from '@/components/campagnes/FicheEquipe';
import { periodeEnClair } from '@/components/campagnes/libelles';
import { titreDePeriode } from '@/components/recap/libelles';
import { PageHero } from '@/components/ui/PageHero';
import { formaterEntier } from '@/lib/domain/formats';
import { DEFINITIONS, partDeMessages, partDePersonnes, type NomIndicateur, type Part } from '@/lib/domain/indicateurs';
import { periodeDe } from '@/lib/domain/recap';
import { formaterDateLongue, formaterJour } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { lireIndicateurs, type LectureIndicateurs } from '@/lib/serveur/indicateurs';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Indicateurs',
  robots: { index: false, follow: false },
};

/** Un indicateur : son nom, sa valeur, ce qu'elle compte. Un tableau, quand il y en a un, vient dessous. */
function Indicateur({ nom, valeur, children }: { nom: NomIndicateur; valeur?: string; children?: ReactNode }) {
  const { nom: titre, texte, mesure } = DEFINITIONS[nom];
  const affichee = mesure ? valeur : 'Non mesuré';
  return (
    <article className="indicateur">
      <h3>{titre}</h3>
      {affichee ? <p className={mesure ? 'indicateur-valeur num' : 'indicateur-valeur muted'}>{affichee}</p> : null}
      <p className="indicateur-texte small">{texte}</p>
      {children}
    </article>
  );
}

const partDuMois = (part: Part) => (part.sur === 0 ? 'Pas encore' : partDePersonnes(part));

function Retour({ mois }: { mois: LectureIndicateurs['retour'] }) {
  if (mois.length === 0) return null;
  return (
    <Tableau
      id="retour-legende"
      legende="Par mois d’inscription, le plus récent d’abord"
      colonnes={['Inscription', 'Comptes', '7e au 13e jour', '28e au 34e jour']}
    >
      {mois.map(({ mois: cle, comptes, j7, j28 }) => {
        const periode = periodeDe(cle);
        return (
          <tr key={cle}>
            <th scope="row">{periode ? titreDePeriode(periode, 'fr') : cle}</th>
            <td>{formaterEntier(comptes)}</td>
            <td>{partDuMois(j7)}</td>
            <td>{partDuMois(j28)}</td>
          </tr>
        );
      })}
    </Tableau>
  );
}

function Semaines({ semaines }: { semaines: LectureIndicateurs['semaines'] }) {
  return (
    <Tableau
      id="semaines-legende"
      legende="La dernière semaine close de chaque challenge"
      colonnes={['Challenge', 'Semaine', 'Dates', 'Validée par']}
    >
      {semaines.map(({ campagneId, titre, numero, debut, fin, part }) => (
        <tr key={campagneId}>
          <th scope="row">
            <Link href={`/administration/challenges/${campagneId}`}>{titre}</Link>
          </th>
          <td>{formaterEntier(numero)}</td>
          <td>{periodeEnClair({ debut, fin }, 'fr')}</td>
          <td>{partDePersonnes(part)}</td>
        </tr>
      ))}
    </Tableau>
  );
}

function Codes({ codes }: { codes: LectureIndicateurs['codes'] }) {
  return (
    <Tableau
      id="codes-legende"
      legende="Un code par ligne"
      colonnes={['Marque', 'Avantage', 'Codes lus', 'Utilisations déclarées']}
    >
      {codes.map(({ marqueId, marque, avantage, lus, declares, declaresLe }, rang) => (
        <tr key={`${marqueId}-${rang}`}>
          <th scope="row">
            <Link href={`/administration/partenaires/${marqueId}`}>{marque}</Link>
          </th>
          <td>{avantage}</td>
          <td>{formaterEntier(lus)}</td>
          <td>
            {declares === null || declaresLe === null
              ? 'Pas encore déclarées'
              : `${formaterEntier(declares)}, au ${formaterJour(declaresLe, 'fr')}`}
          </td>
        </tr>
      ))}
    </Tableau>
  );
}

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/indicateurs');
  // Hors de l'équipe, la page n'existe pas : on ne confirme pas son existence.
  if (!usager.estAdmin) notFound();
  const lu = await lireIndicateurs(vueDe(usager));

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Indicateurs"
        lead="Chaque nombre, et ce qu’il compte. Aucun ne dit de qui il s’agit, et une proportion attend cinq comptes pour s’afficher."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration', label: 'Pilotage' },
          { label: 'Indicateurs' },
        ]}
      />
      <section className="sec">
        <div className="wrap pile admin-bureau admin-indicateurs">
          <p>
            {`Au ${formaterDateLongue(lu.leJour)}. Les comptes de l’équipe sont dedans ; un compte supprimé sort de tous les nombres.`}
          </p>
          <section aria-labelledby="comptes-titre">
            <h2 id="comptes-titre">Nouveaux comptes</h2>
            <Indicateur nom="conversion" />
            <Indicateur nom="adresses" valeur={partDePersonnes(lu.adresses)} />
            <Indicateur nom="activation" valeur={partDePersonnes(lu.activation)} />
            <Indicateur
              nom="retour"
              valeur={lu.retour.length === 0 ? partDePersonnes({ nombre: 0, sur: 0 }) : undefined}
            >
              <Retour mois={lu.retour} />
            </Indicateur>
          </section>
          <section aria-labelledby="activite-titre">
            <h2 id="activite-titre">Activité</h2>
            <Indicateur nom="actifs" valeur={partDePersonnes(lu.actifs)} />
            <Indicateur
              nom="semaine"
              valeur={lu.semaines.length === 0 ? 'Aucune semaine close pour l’instant.' : undefined}
            >
              {lu.semaines.length === 0 ? null : <Semaines semaines={lu.semaines} />}
            </Indicateur>
            <Indicateur nom="doublons" valeur={lu.doublons === 0 ? 'Aucune' : formaterEntier(lu.doublons)} />
            <Indicateur nom="imports" valeur={partDeMessages(lu.messages)} />
          </section>
          <section aria-labelledby="partenaires-titre">
            <h2 id="partenaires-titre">Partenaires, partage et coût</h2>
            <Indicateur nom="codes" valeur={lu.codes.length === 0 ? 'Aucun code pour l’instant.' : undefined}>
              {lu.codes.length === 0 ? null : <Codes codes={lu.codes} />}
            </Indicateur>
            <Indicateur nom="partage" />
            <Indicateur nom="cout" />
          </section>
        </div>
      </section>
    </>
  );
}
