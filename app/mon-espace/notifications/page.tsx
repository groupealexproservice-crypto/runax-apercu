import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { periodeEnClair } from '@/components/campagnes/libelles';
import { ReglagesDesAvis, ToutMarquerCommeLu } from '@/components/clubs/Notifications';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { departEnClair } from '@/lib/domain/clubs';
import { formaterDateHeure } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesAvis } from '@/lib/i18n/textes/avis';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesOrganisations } from '@/lib/i18n/textes/organisations';
import { avisDe, reglagesDe, type AvisAffiche } from '@/lib/serveur/avis';
import { mesOrganisations } from '@/lib/serveur/organisations';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesAvis[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

/** La phrase d'un avis. Noms et titres sont rendus à part : ils viennent d'une personne ou de l'équipe. */
function phraseDe({ type, club, sortie, challenge }: AvisAffiche, langue: Locale): ReactNode {
  const semaine = challenge?.semaine;
  const texte = remplir(textesAvis[langue].phrases[type], {
    ...(sortie ? { depart: departEnClair(sortie, langue) } : {}),
    ...(semaine ? { semaine: periodeEnClair(semaine, langue) } : {}),
  });
  const page = `/challenges/${challenge?.slug}`;
  return texteRiche(texte, {
    club: () => (club?.slug ? <Lien href={`/clubs/${club.slug}`}>{club.nom}</Lien> : <strong>{club?.nom}</strong>),
    sortie: () => (sortie ? <Lien href={`/communaute/evenements/${sortie.id}`}>{sortie.titre}</Lien> : null),
    challenge: () =>
      challenge ? <Lien href={page}>{langue === 'en' ? challenge.titreEn : challenge.titreFr}</Lien> : null,
    reglement: (contenu) => <Lien href={`${page}/reglement`}>{contenu}</Lien>,
  });
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/notifications');
  const langue = await langueDeLaRequete();
  const t = textesAvis[langue];
  const avis = await avisDe(usager.id);
  const reglages = await reglagesDe(usager.id);
  // Espace des organisations fermé (docs/organisations.md) : aucune invitation, rien ne s'affiche.
  const { invitations } = await mesOrganisations(usager.id);
  const { rappel } = textesOrganisations[langue].accueil.invitations;
  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.metaTitre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.metaTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {invitations.length > 0 ? (
            <p className="callout">
              {texteRiche(accorder(rappel, invitations.length, langue), {
                lien: (contenu) => <Lien href="/organisations">{contenu}</Lien>,
              })}
            </p>
          ) : null}
          <ToutMarquerCommeLu nonLus={avis.some((a) => !a.lu)} />
          {avis.length === 0 ? (
            <div className="callout">
              <p>{t.aucun}</p>
              <div className="btn-row">
                <Lien className="btn btn--ghost" href="/clubs">
                  {t.aucunClubs}
                </Lien>
                <Lien className="btn btn--ghost" href="/challenges">
                  {t.aucunChallenges}
                </Lien>
              </div>
            </div>
          ) : (
            <ul className="liste-avis">
              {avis.map((a) => (
                <li key={a.id} className={a.lu ? undefined : 'est-nouveau'}>
                  <p>{phraseDe(a, langue)}</p>
                  <p className="liste-avis__quand">
                    {a.lu ? null : <Badge variant="example">{t.nouveau}</Badge>} {formaterDateHeure(a.creeLe, langue)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <section aria-labelledby="reglages">
            <h2 id="reglages">{t.reglages.titre}</h2>
            <p>{t.reglages.lead}</p>
            <ReglagesDesAvis reglages={reglages} />
          </section>
        </div>
      </section>
    </>
  );
}
