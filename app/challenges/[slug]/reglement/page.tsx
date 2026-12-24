import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Lien } from '@/components/i18n/Langue';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { phrasesDuReglement, textesDuChallenge } from '@/lib/domain/campagnes';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCampagnes } from '@/lib/i18n/textes/campagnes';
import { campagneParAdresse } from '@/lib/serveur/campagnes';
import { usagerConnecte, vueDe } from '@/lib/serveur/vue';

type Parametres = { params: Promise<{ slug: string }> };

const lire = async (slug: string) => campagneParAdresse(slug, vueDe(await usagerConnecte()));

/** Page traduite (lib/i18n/pages.ts). */
export async function generateMetadata({ params }: Parametres): Promise<Metadata> {
  const { slug } = await params;
  const challenge = await lire(slug);
  if (!challenge) return {};
  const langue = await langueDeLaRequete();
  const t = textesCampagnes[langue].reglement;
  const prive = challenge.statut === 'brouillon' || challenge.demonstration;
  return {
    title: remplir(t.metaTitre, { titre: textesDuChallenge(challenge, langue).titre }),
    description: t.lead,
    alternates: alternatesDe(`/challenges/${slug}/reglement`, langue, config.langues),
    ...(prive ? { robots: { index: false, follow: false } } : {}),
  };
}

/** Toutes les versions du règlement, la plus récente d'abord ; ses phrases viennent des paramètres appliqués. */
export default async function Page({ params }: Parametres) {
  const { slug } = await params;
  const challenge = await lire(slug);
  if (!challenge) notFound();
  const langue = await langueDeLaRequete();
  const textes = textesCampagnes[langue];
  const t = textes.reglement;
  const { titre } = textesDuChallenge(challenge, langue);
  const enVigueur = challenge.reglement.find((version) => version.enVigueur)?.version ?? 0;
  const versions = [...challenge.reglement].sort((a, b) => b.version - a.version);

  return (
    <>
      <PageHero
        kicker={titre}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/challenges', label: textes.catalogue.metaTitre },
          { href: `/challenges/${slug}`, label: titre },
          { label: t.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {versions.map((version) => {
            const resume = langue === 'en' ? version.resumeEn : version.resumeFr;
            return (
              <section key={version.version} aria-labelledby={`version-${version.version}`}>
                <h2 id={`version-${version.version}`}>{remplir(t.versionTitre, { n: version.version })}</h2>
                <p>
                  <Badge variant={version.enVigueur ? 'solid' : 'neutral'}>
                    {version.enVigueur
                      ? t.etats.enVigueur
                      : version.version > enVigueur
                        ? t.etats.aVenir
                        : t.etats.remplacee}
                  </Badge>{' '}
                  {remplir(t.effet, { date: formaterDateLongue(version.effetLe, langue) })}
                </p>
                {resume === '' ? null : (
                  <p className="callout">
                    <strong>{t.change}</strong> {resume}
                  </p>
                )}
                <ul className="liste-regles">
                  {phrasesDuReglement(version.regles, challenge, langue).map((phrase) => (
                    <li key={phrase}>{phrase}</li>
                  ))}
                </ul>
              </section>
            );
          })}
          <p>
            <Lien href={`/challenges/${slug}`}>{t.retour}</Lien>
          </p>
        </div>
      </section>
    </>
  );
}
