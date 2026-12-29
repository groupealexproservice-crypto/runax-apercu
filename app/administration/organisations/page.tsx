import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { DesignerAdministration, FormulaireOrganisation } from '@/components/organisations/Equipe';
import { GesteConfirme } from '@/components/ui/GesteConfirme';
import { PageHero } from '@/components/ui/PageHero';
import { actionFermerOrganisation } from '@/lib/actions/organisations-equipe';
import { formaterEntier } from '@/lib/domain/formats';
import { ROLES_ORGANISATION } from '@/lib/domain/organisations';
import { formaterJour } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { textesOrganisations } from '@/lib/i18n/textes/organisations';
import {
  organisationsOuvertes,
  organisationsPourEquipe,
  type OrganisationPourEquipe,
} from '@/lib/serveur/organisations';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Organisations',
  robots: { index: false, follow: false },
};

/** Une organisation vue de l'équipe : des nombres, jamais un pseudo. */
function Fiche({ organisation }: { organisation: OrganisationPourEquipe }) {
  const { id, nom, creeLe, fermeeLe, membres } = organisation;
  const fermee = fermeeLe !== null;
  return (
    <article className="card pile" aria-labelledby={`organisation-${id}`}>
      <h3 id={`organisation-${id}`}>{nom}</h3>
      <p>
        <strong>{fermee ? `Fermée le ${formaterJour(fermeeLe, 'fr')}.` : 'Ouverte.'}</strong> Créée le{' '}
        {formaterJour(creeLe, 'fr')}.
      </p>
      <dl className="facts">
        {ROLES_ORGANISATION.map((role) => (
          <div key={role}>
            <dt>{textesOrganisations.fr.roles[role].nom}</dt>
            <dd>{formaterEntier(membres[role], 'fr')}</dd>
          </div>
        ))}
      </dl>
      {!fermee && membres.administration === 0 ? (
        <>
          <p>Personne ne l’administre encore. La personne invitée doit accepter.</p>
          <DesignerAdministration organisationId={id} nom={nom} />
        </>
      ) : null}
      <GesteConfirme
        action={actionFermerOrganisation}
        champs={{ organisationId: id, geste: fermee ? 'rouvrir' : 'fermer' }}
        titre={`${fermee ? 'Rouvrir' : 'Fermer'} (${nom})`}
        avertissement={
          fermee
            ? 'Ses membres la retrouvent telle quelle. Les invitations d’avant la fermeture ne servent plus.'
            : 'Plus personne ne la lit ni n’y agit, et ses invitations prennent fin. Chacun peut encore la quitter. Vous pourrez la rouvrir.'
        }
        bouton={fermee ? 'Rouvrir l’organisation' : 'Fermer l’organisation'}
      />
    </article>
  );
}

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/organisations');
  // Hors de l'équipe, la page n'existe pas : on ne confirme pas son existence.
  if (!usager.estAdmin) notFound();
  // Espace fermé (docs/organisations.md) : pour l'équipe non plus, elle n'existe pas.
  if (!organisationsOuvertes()) notFound();
  const organisations = await organisationsPourEquipe(vueDe(usager));
  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Organisations"
        lead="Vous créez une organisation et désignez qui l’administre. Vous n’y entrez pas : cette page ne montre que des nombres."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration', label: 'Pilotage' },
          { label: 'Organisations' },
        ]}
      />
      <section className="sec">
        <div className="wrap wrap--narrow pile fiche-equipe">
          <section aria-labelledby="liste-titre">
            <h2 id="liste-titre">Organisations créées</h2>
            {organisations.length === 0 ? <p className="callout">Aucune organisation pour l’instant.</p> : null}
            <div className="pile">
              {organisations.map((organisation) => (
                <Fiche key={organisation.id} organisation={organisation} />
              ))}
            </div>
          </section>
          <section aria-labelledby="nouvelle-titre">
            <h2 id="nouvelle-titre">Nouvelle organisation</h2>
            <p>À créer après un contrat signé. Personne n’en est membre avant d’avoir accepté.</p>
            <FormulaireOrganisation />
          </section>
        </div>
      </section>
    </>
  );
}
