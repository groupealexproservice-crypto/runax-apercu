import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CeQuElleVoit } from '@/components/organisations/CeQuElleVoit';
import {
  InvitationsEnAttente,
  InviterPersonne,
  MembresOrganisation,
  RenommerOrganisation,
} from '@/components/organisations/Gestion';
import { MessageForm } from '@/components/ui/Champs';
import { GesteConfirme } from '@/components/ui/GesteConfirme';
import { PageHero } from '@/components/ui/PageHero';
import { actionQuitterOrganisation } from '@/lib/actions/organisations';
import { administre, administreSeul, agitSur, ROLES_ORGANISATION } from '@/lib/domain/organisations';
import { formaterDateHeure, formaterJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesOrganisations } from '@/lib/i18n/textes/organisations';
import { organisationsOuvertes, pageOrganisation, type PageOrganisation } from '@/lib/serveur/organisations';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation. Son titre ne nomme pas l'organisation. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesOrganisations[await langueDeLaRequete()].detail.metaTitre,
    robots: { index: false, follow: false },
  };
}

function Journal({ lignes, langue }: { lignes: NonNullable<PageOrganisation['journal']>; langue: Locale }) {
  const { roles, detail } = textesOrganisations[langue];
  const t = detail.journal;
  return (
    <section aria-labelledby="journal">
      <h2 id="journal">{t.titre}</h2>
      <p>{t.lead}</p>
      {lignes.length === 0 ? (
        <p>{t.aucun}</p>
      ) : (
        <ul className="liste-gestion">
          {lignes.map(({ geste, acteur, cible, role, creeLe }, rang) => (
            <li key={`${creeLe}-${rang}`}>
              <p>
                {remplir(t.gestes[geste], {
                  acteur: acteur ?? t.supprime,
                  cible: cible ?? t.supprime,
                  role: role ? roles[role].nom : '',
                })}{' '}
                <span className="liste-gestion__role">{formaterDateHeure(creeLe, langue)}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Une organisation, selon le rôle de la personne : un membre y lit qui l'administre et ce qu'elle sait de lui ; la gestion,
 * les membres et les invitations ; l'administration, les rôles, le nom et le journal. Le serveur ne donne à chacun que sa part.
 */
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ avis?: string | string[] }>;
}) {
  // Espace fermé : la page n'existe pas, même pour un visiteur qu'on enverrait se connecter.
  if (!organisationsOuvertes()) notFound();
  const { id } = await params;
  const usager = await exigerUsager(`/organisations/${id}`);
  const organisation = await pageOrganisation(usager.id, id);
  if (!organisation) notFound();
  const langue = await langueDeLaRequete();
  const textes = textesOrganisations[langue];
  const t = textes.detail;
  const { role, membres, invitations, journal } = organisation;
  const nomDuRole = (r: typeof role) => textes.roles[r].nom;
  const seul = membres !== null && administreSeul(membres, usager.id);
  return (
    <>
      <PageHero
        kicker={textes.page.metaTitre}
        title={organisation.nom}
        lead={remplir(t.lead, { role: nomDuRole(role), date: formaterJour(organisation.rejointLe, langue) })}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/organisations', label: textes.page.metaTitre },
          { label: organisation.nom },
        ]}
      />
      <section className="sec sec--tight">
        <div className="wrap wrap--narrow pile">
          {(await searchParams).avis === 'bienvenue' ? (
            <MessageForm etat={{ reussi: true, message: textes.reponses.bienvenue }} id="avis-organisation" />
          ) : null}
          <section aria-labelledby="administration">
            <h2 id="administration">{t.administration.titre}</h2>
            <p>
              {organisation.administration.length > 0
                ? remplir(t.administration.liste, { noms: organisation.administration.join(', ') })
                : t.administration.personne}
            </p>
          </section>
          {membres ? (
            <section aria-labelledby="membres">
              <h2 id="membres">{t.membres.titre}</h2>
              <p>{accorder(t.membres.effectif, membres.length, langue)}</p>
              <MembresOrganisation
                organisationId={organisation.id}
                roles={administre(role) ? ROLES_ORGANISATION.toReversed() : []}
                membres={membres.map((membre) => ({
                  usagerId: membre.usagerId,
                  pseudo: membre.pseudo,
                  role: membre.role,
                  ligne: remplir(t.membres.ligne, {
                    role: nomDuRole(membre.role),
                    date: formaterJour(membre.rejointLe, langue),
                  }),
                  estMoi: membre.usagerId === usager.id,
                  retirable: membre.usagerId !== usager.id && agitSur(role, membre.role),
                }))}
              />
            </section>
          ) : null}
          {invitations ? (
            <>
              <section aria-labelledby="inviter">
                <h2 id="inviter">{t.inviter.titre}</h2>
                <InviterPersonne
                  organisationId={organisation.id}
                  roles={ROLES_ORGANISATION.toReversed().filter((vise) => agitSur(role, vise))}
                />
              </section>
              <section aria-labelledby="attente">
                <h2 id="attente">{t.attente.titre}</h2>
                <InvitationsEnAttente
                  organisationId={organisation.id}
                  invitations={invitations.map((invitation) => ({
                    usagerId: invitation.usagerId,
                    pseudo: invitation.pseudo,
                    ligne: remplir(t.attente.ligne, {
                      role: nomDuRole(invitation.role),
                      date: formaterDateHeure(invitation.expireLe, langue),
                    }),
                    retirable: agitSur(role, invitation.role),
                  }))}
                />
              </section>
            </>
          ) : null}
          {administre(role) ? (
            <section aria-labelledby="nom">
              <h2 id="nom">{t.nom.titre}</h2>
              <RenommerOrganisation organisationId={organisation.id} nom={organisation.nom} />
            </section>
          ) : null}
          {journal ? <Journal lignes={journal} langue={langue} /> : null}
          <section aria-labelledby="voit">
            <h2 id="voit">{textes.voit.titre}</h2>
            <CeQuElleVoit langue={langue} />
          </section>
          <section aria-labelledby="partir">
            <h2 id="partir">{t.depart.titre}</h2>
            {seul && membres.length > 1 ? (
              <p>{t.depart.bloque}</p>
            ) : (
              <GesteConfirme
                action={actionQuitterOrganisation}
                champs={{ organisationId: organisation.id }}
                titre={t.depart.bouton}
                avertissement={[seul ? t.depart.seul : '', t.depart.texte].filter(Boolean).join(' ')}
                bouton={t.depart.bouton}
              />
            )}
          </section>
        </div>
      </section>
    </>
  );
}
