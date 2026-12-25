import type { Metadata } from 'next';
import { cache, type ReactNode } from 'react';
import { AccepterInvitation } from '@/components/clubs/AccepterInvitation';
import { EtapeAvantDentrer, peutEntrer } from '@/components/clubs/EntreeClub';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { PageHero } from '@/components/ui/PageHero';
import { estJetonInvitation } from '@/lib/domain/clubs';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import { lireInvitation } from '@/lib/serveur/clubs';
import { usagerConnecte } from '@/lib/serveur/vue';

type Parametres = { params: Promise<{ jeton: string }> };

const lire = cache(async (jeton: string) => {
  const compte = await usagerConnecte();
  const lecteurId = compte?.politiqueAJour ? compte.id : null;
  return { compte, invitation: estJetonInvitation(jeton) ? await lireInvitation(lecteurId, jeton) : null };
});

/**
 * Page traduite (lib/i18n/pages.ts), hors indexation. Le lien est une clé : son adresse n'est ni gardée en cache, ni
 * transmise au site où l'on va ensuite (next.config.ts), et l'aperçu d'une messagerie ne nomme pas le club.
 */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesClubs[await langueDeLaRequete()].invitation.metaTitre,
    robots: { index: false, follow: false },
  };
}

/** L'ouvrir n'inscrit personne : la personne lit de quel club il s'agit, puis choisit. */
export default async function Page({ params }: Parametres) {
  const { jeton } = await params;
  const { compte, invitation } = await lire(jeton);
  const langue = await langueDeLaRequete();
  const textes = textesClubs[langue];
  const t = textes.invitation;
  const valable = invitation?.etat === 'valable';

  const versLesClubs = (
    <div className="btn-row">
      <Lien className="btn btn--ghost" href="/clubs">
        {t.clubs}
      </Lien>
    </div>
  );
  const messages: Record<Exclude<NonNullable<typeof invitation>['etat'], 'valable' | 'deja'>, string> = {
    expiree: t.expiree,
    complete: t.complete,
    exclu: textes.page.exclu,
  };
  let suite: ReactNode;
  if (!invitation) {
    suite = (
      <>
        <p>{t.inconnue}</p>
        {versLesClubs}
      </>
    );
  } else if (invitation.etat === 'deja') {
    suite = (
      <>
        <p>{t.deja}</p>
        <div className="btn-row">
          <Lien className="btn btn--primary" href={`/clubs/${invitation.slug}`}>
            {t.ouvrir}
          </Lien>
        </div>
      </>
    );
  } else if (invitation.etat !== 'valable') {
    suite = (
      <>
        <p>{messages[invitation.etat]}</p>
        {versLesClubs}
      </>
    );
  } else {
    suite = (
      <>
        <p>{t.visible}</p>
        {peutEntrer(compte) ? (
          <AccepterInvitation jeton={jeton} />
        ) : (
          <>
            {compte ? null : <p>{t.visiteur}</p>}
            <EtapeAvantDentrer compte={compte} suite={`/clubs/invitation/${jeton}`} langue={langue} />
          </>
        )}
      </>
    );
  }

  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={invitation ? texteRiche(t.titreClub, { nom: () => invitation.club.nom }) : t.titre}
        lead={valable ? t.lead : undefined}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/clubs', label: textes.catalogue.metaTitre },
          { label: t.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {valable && invitation.club.description ? <p className="texte-libre">{invitation.club.description}</p> : null}
          {suite}
        </div>
      </section>
    </>
  );
}
