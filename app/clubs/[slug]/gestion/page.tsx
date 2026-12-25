import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireClub, FormulaireSortieClub } from '@/components/clubs/FormulairesClub';
import { Invitations } from '@/components/clubs/Invitations';
import { libelleRole } from '@/components/clubs/libelles';
import { Exclus, Membres } from '@/components/clubs/Membres';
import { GesteConfirme } from '@/components/ui/GesteConfirme';
import { PageHero } from '@/components/ui/PageHero';
import { actionSupprimerClub } from '@/lib/actions/clubs';
import { peutChangerRole, ROLES_CLUB, type RangClub } from '@/lib/domain/clubs';
import { jourDans } from '@/lib/domain/fuseaux';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import { textesSocial } from '@/lib/i18n/textes/social';
import { gestionClub } from '@/lib/serveur/clubs';
import { exigerUsager } from '@/lib/serveur/vue';

const RANG_MEMBRE: RangClub = 0;

/** Page traduite (lib/i18n/pages.ts), réservée à l'encadrement du club. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesClubs[await langueDeLaRequete()].gestion.metaTitre,
    robots: { index: false, follow: false },
  };
}

/**
 * Tout ce qui fait vivre un club : proposer une sortie, inviter ; et, pour l'administration, les rôles, les retraits et
 * les réglages. Seule la personne à qui il appartient peut le supprimer.
 */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const usager = await exigerUsager(`/clubs/${slug}/gestion`);
  const vue = await gestionClub(usager.id, slug);
  if (!vue) notFound();
  const langue = await langueDeLaRequete();
  const textes = textesClubs[langue];
  const t = textes.gestion;
  const { club } = vue;
  const cible = { id: club.id, slug: club.slug };
  const leJour = (instant: string) => formaterDateLongue(jourDans(instant, club.fuseau), langue);
  return (
    <>
      <PageHero
        kicker={club.nom}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/clubs', label: textes.catalogue.metaTitre },
          { href: `/clubs/${club.slug}`, label: club.nom },
          { label: t.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <section aria-labelledby="proposer">
            <h2 id="proposer">{t.sortie.titre}</h2>
            <p>{t.sortie.lead}</p>
            <FormulaireSortieClub club={cible} fuseau={club.fuseau} />
          </section>
          <section aria-labelledby="inviter">
            <h2 id="inviter">{t.invitations.titre}</h2>
            <p>{t.invitations.lead}</p>
            <Invitations
              club={cible}
              invitations={vue.invitations.map((invitation) => ({
                id: invitation.id,
                pseudo: invitation.pseudo,
                etat: invitation.etat,
                ligne: remplir(t.invitations.ligne, {
                  utilisees: invitation.utilisees,
                  places: invitation.places,
                  date: leJour(invitation.expireLe),
                }),
              }))}
            />
          </section>
          {vue.administre ? (
            <>
              <section aria-labelledby="membres">
                <h2 id="membres">{t.membres.titre}</h2>
                <p>{t.membres.lead}</p>
                <Membres
                  club={cible}
                  membres={vue.membres.map((membre) => ({
                    usagerId: membre.usagerId,
                    pseudo: membre.pseudo,
                    role: membre.role,
                    libelle: libelleRole(membre, langue),
                    estMoi: membre.usagerId === usager.id,
                    modifiable: membre.modifiable,
                  }))}
                  roles={ROLES_CLUB.filter((role) => peutChangerRole(vue.rang, RANG_MEMBRE, role))}
                />
              </section>
              <Exclus
                club={cible}
                exclus={vue.exclus.map((exclu) => ({
                  usagerId: exclu.usagerId,
                  pseudo: exclu.pseudo,
                  ligne: remplir(t.exclus.ligne, { date: leJour(exclu.excluLe) }),
                }))}
              />
              <section aria-labelledby="reglages">
                <h2 id="reglages">{t.reglages.titre}</h2>
                <p>{t.reglages.adresse}</p>
                <FormulaireClub club={club} />
                {vue.estCreateur ? (
                  <GesteConfirme
                    action={actionSupprimerClub}
                    champs={{ clubId: club.id, slug: club.slug }}
                    titre={t.supprimer.titre}
                    avertissement={t.supprimer.texte}
                    bouton={textesSocial[langue].supprimerBouton}
                  />
                ) : null}
              </section>
            </>
          ) : null}
        </div>
      </section>
    </>
  );
}
