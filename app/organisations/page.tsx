import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { CeQuElleVoit } from '@/components/organisations/CeQuElleVoit';
import { InvitationsRecues } from '@/components/organisations/InvitationsRecues';
import { GesteConfirme } from '@/components/ui/GesteConfirme';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { actionQuitterOrganisation } from '@/lib/actions/organisations';
import { config } from '@/lib/config';
import { ROLES_ORGANISATION } from '@/lib/domain/organisations';
import { formaterDateHeure, formaterJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesOrganisations } from '@/lib/i18n/textes/organisations';
import { mesOrganisations, organisationsOuvertes, type MesOrganisations } from '@/lib/serveur/organisations';
import { usagerCourant } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation, que l'espace soit ouvert ou non. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const { page, accueil } = textesOrganisations[langue];
  return {
    title: page.metaTitre,
    description: organisationsOuvertes() ? accueil.description : page.description,
    alternates: alternatesDe('/organisations', langue, config.langues),
    robots: { index: false, follow: true },
  };
}

function Cadre({
  langue,
  kicker,
  lead,
  children,
}: {
  langue: Locale;
  kicker: string;
  lead: string;
  children: ReactNode;
}) {
  const { metaTitre } = textesOrganisations[langue].page;
  return (
    <>
      <PageHero
        kicker={kicker}
        title={metaTitre}
        lead={lead}
        crumbs={[{ href: '/', label: getT(langue)('nav.home') }, { label: metaTitre }]}
      />
      <section className="sec sec--tight">
        <div className="wrap wrap--narrow pile">{children}</div>
      </section>
    </>
  );
}

/** Ce qu'un groupe peut déjà faire ici, que l'espace soit ouvert ou non. */
function DejaPossible({ langue }: { langue: Locale }) {
  const { titre, liens } = textesOrganisations[langue].page.maintenant;
  return (
    <>
      <h2>{titre}</h2>
      <ul className="liste-regles">
        {liens.map(({ href, libelle, texte }) => (
          <li key={href}>
            <Lien href={href}>{libelle}</Lien>. {texte}
          </li>
        ))}
      </ul>
    </>
  );
}

/** L'espace n'est pas ouvert : la page le dit d'abord, puis mène à ce qui sert déjà. Ni formulaire, ni inscription. */
function PasEncoreOuvert({ langue }: { langue: Locale }) {
  const t = textesOrganisations[langue].page;
  const liste = (points: readonly string[]) => (
    <ul className="liste-regles">
      {points.map((point) => (
        <li key={point}>{point}</li>
      ))}
    </ul>
  );
  return (
    <Cadre langue={langue} kicker={t.kicker} lead={t.lead}>
      <h2>{t.jamais.titre}</h2>
      <p>{t.jamais.texte}</p>
      <p>{t.jamais.connait}</p>
      <h2>{t.prevu.titre}</h2>
      {liste(t.prevu.points)}
      <h2>{t.avant.titre}</h2>
      {liste(t.avant.points)}
      <DejaPossible langue={langue} />
    </Cadre>
  );
}

/** Les organisations de la personne : ouvertes, suspendues après une reprise, ou fermées, qu'elle peut toujours quitter. */
function MesOrganisationsListe({ miennes, langue }: { miennes: MesOrganisations; langue: Locale }) {
  const textes = textesOrganisations[langue];
  const { miennes: t, fermees } = textes.accueil;
  const partir = (id: string, nom: string) => (
    <GesteConfirme
      action={actionQuitterOrganisation}
      champs={{ organisationId: id }}
      titre={`${textes.detail.depart.bouton} (${nom})`}
      avertissement={textes.detail.depart.texte}
      bouton={textes.detail.depart.bouton}
    />
  );
  return (
    <>
      <h2>{t.titre}</h2>
      {miennes.membre.length === 0 ? (
        <p>{t.aucune}</p>
      ) : (
        <ul className="liste-gestion">
          {miennes.membre.map(({ id, nom, role, rejointLe, suspendu }) => (
            <li key={id}>
              <div>
                <p>
                  {suspendu ? <strong>{nom}</strong> : <Lien href={`/organisations/${id}`}>{nom}</Lien>}{' '}
                  <span className="liste-gestion__role">
                    {remplir(t.ligne, { role: textes.roles[role].nom, date: formaterJour(rejointLe, langue) })}
                  </span>
                </p>
                {suspendu ? <p>{t.suspendue}</p> : null}
              </div>
              {suspendu ? partir(id, nom) : null}
            </li>
          ))}
        </ul>
      )}
      {miennes.fermees.length > 0 ? (
        <>
          <h2>{fermees.titre}</h2>
          <p>{fermees.texte}</p>
          <ul className="liste-gestion">
            {miennes.fermees.map(({ id, nom }) => (
              <li key={id}>
                <p>
                  <strong>{nom}</strong>
                </p>
                {partir(id, nom)}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ avis?: string | string[] }> }) {
  const langue = await langueDeLaRequete();
  if (!organisationsOuvertes()) return <PasEncoreOuvert langue={langue} />;
  const textes = textesOrganisations[langue];
  const t = textes.accueil;
  const usager = await usagerCourant();
  const miennes = usager ? await mesOrganisations(usager.id) : null;
  const parti = miennes !== null && (await searchParams).avis === 'parti';
  return (
    <Cadre langue={langue} kicker={t.kicker} lead={t.lead}>
      {parti ? <MessageForm etat={{ reussi: true, message: textes.reponses.parti }} id="avis-organisation" /> : null}
      {usager && miennes ? (
        <>
          <h2>{t.invitations.titre}</h2>
          <InvitationsRecues
            invitations={miennes.invitations.map(({ organisationId, nom, role, expireLe }) => ({
              organisationId,
              nom,
              role,
              expire: formaterDateHeure(expireLe, langue),
            }))}
            adresseConfirmee={usager.adresseConfirmee}
          />
          <MesOrganisationsListe miennes={miennes} langue={langue} />
        </>
      ) : (
        <p>
          {texteRiche(t.visiteur, {
            lien: (contenu) => <Lien href="/compte/connexion?suite=%2Forganisations">{contenu}</Lien>,
          })}
        </p>
      )}
      <h2>{textes.voit.titre}</h2>
      <CeQuElleVoit langue={langue} />
      <h2>{t.roles}</h2>
      <ul className="liste-regles">
        {ROLES_ORGANISATION.map((role) => (
          <li key={role}>
            <strong>{textes.roles[role].nom}</strong>. {textes.roles[role].permet}
          </li>
        ))}
      </ul>
      <p>{t.creation}</p>
      <DejaPossible langue={langue} />
    </Cadre>
  );
}
