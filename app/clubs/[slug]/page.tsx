import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { cache } from 'react';
import { EntreeClub } from '@/components/clubs/EntreeClub';
import { libelleRole } from '@/components/clubs/libelles';
import { MonAdhesion } from '@/components/clubs/MonAdhesion';
import { Nouvelles } from '@/components/clubs/Nouvelles';
import { Sorties } from '@/components/clubs/Sorties';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { NomDeMembre } from '@/components/communaute/NomDeMembre';
import { Lien } from '@/components/i18n/Langue';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { SEUIL_PUBLIC } from '@/lib/domain/campagnes';
import { peutPublier, SEMAINES_REGULARITE } from '@/lib/domain/clubs';
import { nomDuFuseau } from '@/lib/domain/fuseaux';
import { avisSocial } from '@/lib/domain/social';
import { formaterDateHeure, formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import { apercuDePartage } from '@/lib/seo';
import { adresseDuClub, pageClub, type PageClub } from '@/lib/serveur/clubs';
import { exigerUsager, usagerConnecte } from '@/lib/serveur/vue';

type Parametres = { params: Promise<{ slug: string }> };

/** Lu une fois par requête, pour les métadonnées et pour la page. Sans accord à la politique en vigueur : un visiteur. */
const lire = cache(async (slug: string) => {
  const compte = await usagerConnecte();
  const lecteurId = compte?.politiqueAJour ? compte.id : null;
  return { compte, lecteurId, vue: await pageClub(lecteurId, slug) };
});

/**
 * Page traduite (lib/i18n/pages.ts), hors indexation : la présentation d'un club est écrite par ses membres. L'aperçu de
 * partage ne montre que ce que lit un visiteur ; un club fermé n'en a aucun.
 */
export async function generateMetadata({ params }: Parametres): Promise<Metadata> {
  const { slug } = await params;
  const langue = await langueDeLaRequete();
  const t = textesClubs[langue].page;
  const club = (await lire(slug)).vue?.club;
  const robots = { index: false, follow: false };
  if (!club) return { title: t.kicker, robots };
  if (club.acces !== 'public') return { title: club.nom, robots };
  const description = club.description || t.sansPresentation;
  const { canonical } = alternatesDe(`/clubs/${slug}`, langue, config.langues);
  return {
    title: club.nom,
    description,
    robots,
    openGraph: { ...apercuDePartage(langue), title: club.nom, description, url: canonical },
  };
}

/** Semaines avec une course partagée, sur les quatre dernières : quatre repères, et la même chose en toutes lettres. */
function Regularite({ rangs, langue }: { rangs: PageClub['regularite']; langue: Locale }) {
  const t = textesClubs[langue].regularite;
  if (rangs.length === 0) return <p>{t.aucune}</p>;
  return (
    <ul className="regularite">
      {rangs.map((rang) => (
        <li key={rang.pseudo}>
          <NomDeMembre pseudo={rang.pseudo} profilOuvert={rang.profilOuvert} />
          <span className="regularite__semaines" aria-hidden="true">
            {Array.from({ length: SEMAINES_REGULARITE }, (_, i) => (
              <i key={i} className={i < rang.semaines ? 'est-courue' : undefined} />
            ))}
          </span>
          <span>{remplir(accorder(t.semaines, rang.semaines, langue), { total: SEMAINES_REGULARITE })}</span>
        </li>
      ))}
    </ul>
  );
}

/** Ce que seul un membre lit, à côté des sorties et des nouvelles. */
function ColonneDesMembres({ vue, langue }: { vue: PageClub; langue: Locale }) {
  const textes = textesClubs[langue];
  const { club } = vue;
  return (
    <div className="pile">
      <section aria-labelledby="regularite">
        <h2 id="regularite">{textes.regularite.titre}</h2>
        <p className="small">{textes.regularite.lead}</p>
        <Regularite rangs={vue.regularite} langue={langue} />
      </section>
      {vue.challenges.length > 0 ? (
        <section aria-labelledby="challenges">
          <h2 id="challenges">{textes.challenges.titre}</h2>
          <ul className="liste-club">
            {vue.challenges.map((challenge) => (
              <li key={challenge.id}>
                <Lien href={`/communaute/challenges/${challenge.id}`}>{challenge.titre}</Lien>{' '}
                <span>
                  {remplir(textes.challenges.periode, {
                    debut: formaterDateLongue(challenge.debut, langue),
                    fin: formaterDateLongue(challenge.fin, langue),
                  })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section aria-labelledby="membres">
        <h2 id="membres">{textes.membres.titre}</h2>
        <ul className="liste-club">
          {vue.membres.map((membre) => (
            <li key={membre.pseudo}>
              <NomDeMembre pseudo={membre.pseudo} profilOuvert={membre.profilOuvert} />
              {membre.role === 'membre' && !membre.estCreateur ? null : <span>{libelleRole(membre, langue)}</span>}
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="adhesion">
        <h2 id="adhesion">{textes.adhesion.titre}</h2>
        <MonAdhesion
          club={{ id: club.id, slug: club.slug }}
          avis={vue.avis}
          depart={vue.estSeulMembre ? 'seul' : vue.estCreateur ? 'responsable' : null}
        />
      </section>
    </div>
  );
}

export default async function Page({
  params,
  searchParams,
}: Parametres & { searchParams: Promise<{ avis?: string | string[] }> }) {
  const { slug } = await params;
  const { compte, lecteurId, vue } = await lire(slug);
  if (!vue) {
    // Un ancien lien porte l'identifiant du club : il mène à son adresse.
    const adresse = await adresseDuClub(lecteurId, slug);
    if (adresse) permanentRedirect(await adresseDansLaLangue(`/clubs/${adresse}`));
    // Un club fermé répond à un visiteur comme un club qui n'existe pas : par la connexion.
    await exigerUsager(`/clubs/${slug}`);
    notFound();
  }
  const langue = await langueDeLaRequete();
  const textes = textesClubs[langue];
  const t = textes.page;
  const { club, estMembre } = vue;
  const code = (await searchParams).avis;
  // L'adresse garde le code après coup : un départ ne se redit pas à qui est revenu, ni une bienvenue à qui est parti.
  const perime = code === (estMembre ? 'club-quitte' : 'bienvenue');
  const avis = perime ? null : avisSocial(code, langue);
  const role = vue.membres.find((membre) => membre.pseudo === compte?.pseudo);

  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={club.nom}
        lead={<p className="texte-libre">{club.description || t.sansPresentation}</p>}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/clubs', label: textes.catalogue.metaTitre },
          { label: club.nom },
        ]}
      >
        {avis ? <MessageForm etat={{ reussi: true, message: avis }} id="avis-social" /> : null}
        <dl className="faits">
          <div>
            <dt>{t.faits.acces}</dt>
            <dd>{textes.acces[club.acces]}</dd>
          </div>
          <div>
            <dt>{t.faits.membres}</dt>
            <dd>{vue.effectif ?? remplir(t.effectifMasque, { n: SEUIL_PUBLIC })}</dd>
          </div>
          <div>
            <dt>{t.faits.heure}</dt>
            <dd>{nomDuFuseau(club.fuseau, langue)}</dd>
          </div>
          {role ? (
            <div>
              <dt>{t.faits.role}</dt>
              <dd>{libelleRole(role, langue)}</dd>
            </div>
          ) : null}
        </dl>
        <EntreeClub vue={vue} compte={compte} langue={langue} />
      </PageHero>
      <section className="sec sec--tight">
        <div className="wrap pile">
          <div className={estMembre ? 'club' : undefined}>
            <div className="pile">
              <section aria-labelledby="sorties">
                <h2 id="sorties">{textes.sorties.titre}</h2>
                {vue.sorties.length === 0 ? (
                  <p>{textes.sorties.aucune}</p>
                ) : (
                  <Sorties sorties={vue.sorties} langue={langue} />
                )}
                {estMembre ? null : <p>{textes.sorties.reserve}</p>}
              </section>
              {estMembre ? (
                <section aria-labelledby="nouvelles">
                  <h2 id="nouvelles">{textes.nouvelles.titre}</h2>
                  <Nouvelles
                    club={{ id: club.id, slug: club.slug }}
                    nouvelles={vue.publications.map((nouvelle) => ({
                      ...nouvelle,
                      le: formaterDateHeure(nouvelle.creeLe, langue),
                    }))}
                    peutPublier={peutPublier(vue.rang, club.publication)}
                  />
                </section>
              ) : null}
              {lecteurId !== null && !vue.estCreateur ? (
                <FormulaireSignalement cibleType="club" cibleId={club.id} />
              ) : null}
            </div>
            {estMembre ? <ColonneDesMembres vue={vue} langue={langue} /> : null}
          </div>
        </div>
      </section>
    </>
  );
}
