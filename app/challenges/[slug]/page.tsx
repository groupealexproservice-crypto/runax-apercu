import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { periodeEnClair } from '@/components/campagnes/libelles';
import { TAILLE_APERCU } from '@/lib/ecosysteme/couleurs-image';
import { MaParticipation } from '@/components/campagnes/MaParticipation';
import { Rejoindre } from '@/components/campagnes/Rejoindre';
import { SemainesDuChallenge } from '@/components/campagnes/SemainesDuChallenge';
import { TotalDuGroupe } from '@/components/campagnes/TotalDuGroupe';
import { Lien } from '@/components/i18n/Langue';
import { SoutiensDuChallenge } from '@/components/partenaires/SoutiensDuChallenge';
import { DonneesStructurees } from '@/components/seo/DonneesStructurees';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { phrasesDuReglement, SEUIL_PUBLIC, textesDuChallenge } from '@/lib/domain/campagnes';
import { formaterKm } from '@/lib/domain/formats';
import { nomDuFuseau } from '@/lib/domain/fuseaux';
import { formaterDateLongue } from '@/lib/domain/validation';
import { challengeJsonLd } from '@/lib/donnees-structurees';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCampagnes } from '@/lib/i18n/textes/campagnes';
import { textesPartenaires } from '@/lib/i18n/textes/partenaires';
import { apercuDePartage } from '@/lib/seo';
import { paysProposes } from '@/lib/serveur/ages';
import { campagneParAdresse } from '@/lib/serveur/campagnes';
import { partenairesDuChallenge } from '@/lib/serveur/partenaires';
import { usagerConnecte, vueDe } from '@/lib/serveur/vue';

type Parametres = { params: Promise<{ slug: string }> };

/** Lu une fois par requête, pour les métadonnées et pour la page. */
const lire = cache(async (slug: string) => {
  const compte = await usagerConnecte();
  return { compte, challenge: await campagneParAdresse(slug, vueDe(compte)) };
});

/** Page traduite (lib/i18n/pages.ts). Un brouillon et une démonstration restent hors indexation. */
export async function generateMetadata({ params }: Parametres): Promise<Metadata> {
  const { slug } = await params;
  const { challenge } = await lire(slug);
  if (!challenge) return {};
  const langue = await langueDeLaRequete();
  const { titre, accroche } = textesDuChallenge(challenge, langue);
  const alternates = alternatesDe(`/challenges/${slug}`, langue, config.langues);
  const prive = challenge.statut === 'brouillon' || challenge.demonstration;
  return {
    title: titre,
    description: accroche,
    alternates,
    openGraph: {
      ...apercuDePartage(langue),
      title: titre,
      description: accroche,
      url: alternates.canonical,
      images: [{ url: `/challenges/${slug}/partage.png?langue=${langue}`, ...TAILLE_APERCU, alt: titre }],
    },
    twitter: { card: 'summary_large_image' },
    ...(prive ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function Page({ params }: Parametres) {
  const { slug } = await params;
  const { compte, challenge } = await lire(slug);
  if (!challenge) notFound();
  const langue = await langueDeLaRequete();
  const t = textesCampagnes[langue];
  const { titre, accroche, description } = textesDuChallenge(challenge, langue);
  const { moi, objectifM } = challenge;
  const soutiens = await partenairesDuChallenge(challenge.id, vueDe(compte));
  const { questionLots } = textesPartenaires[langue].challenge;
  const brouillon = challenge.statut === 'brouillon';
  const version = challenge.reglement.find((v) => v.enVigueur);
  const { questions } = t;
  const avecSaisie = version?.regles.saisieManuelle ?? true;
  // La réponse suit ce que la page montre : aucun lot, des lots d'exemple, ou ceux d'un concours ouvert.
  const lots =
    soutiens.lots.length === 0
      ? questions.lots
      : { q: questions.lots.q, r: challenge.demonstration ? questionLots.exemple : questionLots.avecLots };
  const faq = [
    questions.prix,
    { q: questions.vie.q, r: remplir(questions.vie.r, { n: SEUIL_PUBLIC }) },
    questions.raison,
    { q: questions.montre.q, r: avecSaisie ? questions.montre.avecSaisie : questions.montre.sansSaisie },
    questions.plan,
    questions.correction,
    lots,
    questions.depart,
  ];

  return (
    <>
      {brouillon || challenge.demonstration ? null : (
        <DonneesStructurees donnees={challengeJsonLd(challenge, config.siteUrlPresentation, langue)} />
      )}
      <PageHero
        title={titre}
        lead={accroche}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/challenges', label: t.catalogue.metaTitre },
          { label: titre },
        ]}
      >
        {brouillon ? (
          <p className="callout callout--warn" role="note" lang="fr-CA">
            Brouillon : seule l’équipe voit cette page.{' '}
            <Lien href={`/administration/challenges/${challenge.id}`}>Ouvrir sa fiche</Lien>
          </p>
        ) : null}
        {challenge.demonstration ? (
          <p>
            <Badge variant="example">{t.demonstration.etiquette}</Badge> {t.demonstration.texte}
          </p>
        ) : null}
        <dl className="faits">
          <div>
            <dt>{t.faits.dates}</dt>
            <dd>{periodeEnClair(challenge, langue)}</dd>
          </div>
          <div>
            <dt>{t.faits.heure}</dt>
            <dd>{nomDuFuseau(challenge.fuseau, langue)}</dd>
          </div>
          <div>
            <dt>{t.faits.objectif}</dt>
            <dd>{objectifM === null ? t.faits.sansObjectif : `${formaterKm(objectifM, langue)} km`}</dd>
          </div>
          <div>
            <dt>{t.faits.prix}</dt>
            <dd>{t.faits.gratuit}</dd>
          </div>
        </dl>
        <Rejoindre challenge={challenge} compte={compte} langue={langue} />
      </PageHero>

      <section className="sec sec--tight sec-challenge" aria-labelledby="total-titre">
        <div className="wrap pile">
          <h2 id="total-titre">{t.total.titre}</h2>
          <TotalDuGroupe challenge={challenge} langue={langue} />
        </div>
      </section>

      {moi ? (
        <section className="sec sec--tight sec-challenge" aria-labelledby="moi-titre">
          <div className="wrap pile">
            <h2 id="moi-titre">{t.moi.titre}</h2>
            <MaParticipation challenge={challenge} moi={moi} langue={langue} />
          </div>
        </section>
      ) : null}

      <section className="sec sec--tight sec-challenge" aria-labelledby="semaines-titre">
        <div className="wrap pile">
          <h2 id="semaines-titre">{t.semaines.titre}</h2>
          <p>{t.semaines.lead}</p>
          <SemainesDuChallenge semaines={challenge.semaines} moi={moi} langue={langue} />
        </div>
      </section>

      <section className="sec sec--tight sec-challenge" aria-labelledby="etapes-titre">
        <div className="wrap pile">
          <h2 id="etapes-titre">{t.etapes.titre}</h2>
          <ol className="grid grid--3 etapes-challenge">
            <li>
              <h3>{t.etapes.rejoindre.titre}</h3>
              <p>{t.etapes.rejoindre.texte}</p>
            </li>
            <li>
              <h3>{t.etapes.noter.titre}</h3>
              <p>{avecSaisie ? t.etapes.noter.avecSaisie : t.etapes.noter.sansSaisie}</p>
            </li>
            <li>
              <h3>{t.etapes.valider.titre}</h3>
              <p>{remplir(t.etapes.valider.texte, { km: formaterKm(version?.regles.distanceMinM ?? 0, langue) })}</p>
            </li>
          </ol>
        </div>
      </section>

      {description === '' ? null : (
        <section className="sec sec--tight sec-challenge" aria-labelledby="description-titre">
          <div className="wrap pile">
            <h2 id="description-titre">{t.description}</h2>
            <p className="texte-libre texte-challenge">{description}</p>
          </div>
        </section>
      )}

      <SoutiensDuChallenge
        challenge={challenge}
        soutiens={soutiens}
        inscrit={moi?.statut === 'active'}
        langue={langue}
        territoires={paysProposes(langue)
          .filter(({ code }) => soutiens.regles?.territoires.includes(code))
          .map(({ nom }) => nom)}
      />

      {version ? (
        <section className="sec sec--tight sec-challenge" aria-labelledby="reglement-titre">
          <div className="wrap pile">
            <h2 id="reglement-titre">{t.reglement.titre}</h2>
            <p>
              {remplir(t.reglement.version, {
                n: version.version,
                date: formaterDateLongue(version.effetLe, langue),
              })}
            </p>
            <ul className="liste-regles">
              {phrasesDuReglement(version.regles, challenge, langue).map((phrase) => (
                <li key={phrase}>{phrase}</li>
              ))}
            </ul>
            <p>
              <Lien className="link-arrow" href={`/challenges/${challenge.slug}/reglement`}>
                {t.reglement.lien}
              </Lien>
            </p>
          </div>
        </section>
      ) : null}

      <section className="sec sec--tight sec-challenge" aria-labelledby="questions-titre">
        <div className="wrap pile">
          <h2 id="questions-titre">{questions.titre}</h2>
          <div className="accordion">
            {faq.map(({ q, r }) => (
              <details key={q}>
                <summary>{q}</summary>
                <div>
                  <p>{r}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
