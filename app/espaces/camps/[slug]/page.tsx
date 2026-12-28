import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { DemandeInteret } from '@/components/stages/DemandeInteret';
import { ecrit, libellePhase, periodeDuStage } from '@/components/stages/libelles';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { libelleNiveau } from '@/lib/domain/camps-interet';
import { nomDuFuseau } from '@/lib/domain/fuseaux';
import { joursDuStage } from '@/lib/domain/stages';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesStages } from '@/lib/i18n/textes/stages';
import { apercuDePartage } from '@/lib/seo';
import { stagePour } from '@/lib/serveur/stages';
import { usagerConnecte, vueDe } from '@/lib/serveur/vue';

type Parametres = { params: Promise<{ slug: string }> };

/** Lu une fois par requête, pour les métadonnées et pour la page. */
const lire = cache(async (slug: string) => {
  const compte = await usagerConnecte();
  return { compte, stage: await stagePour(slug, vueDe(compte)) };
});

export async function generateMetadata({ params }: Parametres): Promise<Metadata> {
  const { slug } = await params;
  const { stage } = await lire(slug);
  if (!stage) return {};
  const langue = await langueDeLaRequete();
  const title = ecrit(stage, 'titre', langue);
  const description = ecrit(stage, 'resume', langue);
  const alternates = alternatesDe(`/espaces/camps/${slug}`, langue, config.langues);
  const prive = stage.phase === 'brouillon' || stage.phase === 'archive';
  return {
    title,
    description,
    alternates,
    openGraph: { ...apercuDePartage(langue), title, description, url: alternates.canonical },
    ...(prive ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function Page({ params }: Parametres) {
  const { slug } = await params;
  const { compte, stage } = await lire(slug);
  if (!stage) notFound();
  const langue = await langueDeLaRequete();
  const t = textesStages[langue];
  const titre = ecrit(stage, 'titre', langue);
  const prive = stage.phase === 'brouillon' || stage.phase === 'archive';
  const jours = joursDuStage(stage);
  const faits = [
    [t.fiche.quand, `${periodeDuStage(stage, langue)} (${accorder(t.duree, jours.length, langue)})`],
    [t.fiche.ou, ecrit(stage, 'lieu', langue)],
    [t.fiche.niveau, libelleNiveau(stage.niveau, langue)],
    ...(stage.places === null ? [] : [[t.fiche.places, accorder(t.places, stage.places, langue)]]),
    [t.fiche.fuseau, nomDuFuseau(stage.fuseau, langue)],
  ];

  return (
    <>
      <PageHero
        title={titre}
        lead={ecrit(stage, 'resume', langue)}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/espaces/camps', label: t.titre },
          { label: titre },
        ]}
      >
        {prive ? (
          <p className="callout callout--warn" role="note" lang="fr-CA">
            {libellePhase(stage.phase, langue)} : seule l’équipe voit cette page.{' '}
            <Lien href={`/administration/stages/${stage.id}`}>Ouvrir sa fiche</Lien>
          </p>
        ) : (
          <p>
            <Badge variant={stage.phase === 'ouvert' ? 'solid' : 'neutral'}>{libellePhase(stage.phase, langue)}</Badge>
          </p>
        )}
        <dl className="faits">
          {faits.map(([nom, valeur]) => (
            <div key={nom}>
              <dt>{nom}</dt>
              <dd>{valeur}</dd>
            </div>
          ))}
        </dl>
        {stage.phase === 'ouvert' && !stage.moi ? (
          <div className="btn-row">
            <a className="btn btn--primary" href="#demande">
              {t.demande.bouton}
            </a>
          </div>
        ) : null}
      </PageHero>

      <div className="sec sec--tight">
        <div className="wrap pile">
          <section aria-labelledby="stage-titre">
            <h2 id="stage-titre">{t.fiche.description}</h2>
            <p className="texte-libre">{ecrit(stage, 'description', langue)}</p>
          </section>
          <section aria-labelledby="programme-titre">
            <h2 id="programme-titre">{t.fiche.programme}</h2>
            <ol className="grid grid--2 liste-simple">
              {jours.map((date, i) => {
                const jour = stage.jours.find((j) => j.numero === i + 1);
                const quand = { n: i + 1, date: formaterDateLongue(date, langue) };
                return (
                  <li key={date} className="card">
                    <h3>
                      {jour
                        ? remplir(t.fiche.jourTitre, { ...quand, titre: ecrit(jour, 'titre', langue) })
                        : remplir(t.fiche.jour, quand)}
                    </h3>
                    <p className="texte-libre">{jour ? ecrit(jour, 'texte', langue) : t.fiche.jourVide}</p>
                  </li>
                );
              })}
            </ol>
          </section>
          <section aria-labelledby="encadrement-titre">
            <h2 id="encadrement-titre">{t.fiche.encadrement}</h2>
            <p className="texte-libre">{ecrit(stage, 'encadrement', langue)}</p>
          </section>
          <section aria-labelledby="conditions-titre">
            <h2 id="conditions-titre">{t.fiche.conditions}</h2>
            <p className="texte-libre">{ecrit(stage, 'conditions', langue)}</p>
          </section>
          {stage.contact ? (
            <section aria-labelledby="contact-titre">
              <h2 id="contact-titre">{t.fiche.contact}</h2>
              <p>
                {texteRiche(remplir(t.fiche.contactTexte, { adresse: stage.contact }), {
                  lien: (adresse) => <a href={`mailto:${adresse}`}>{adresse}</a>,
                })}
              </p>
            </section>
          ) : null}
          <DemandeInteret stage={stage} compte={compte} langue={langue} />
          <p>
            <Lien href="/espaces/camps">{t.fiche.retour}</Lien>
          </p>
        </div>
      </div>
    </>
  );
}
