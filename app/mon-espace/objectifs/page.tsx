import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { ListeObjectifs } from '@/components/objectifs/Objectifs';
import { PageHero } from '@/components/ui/PageHero';
import { rangerObjectifs } from '@/lib/domain/objectifs';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesObjectifs } from '@/lib/i18n/textes/objectifs';
import { objectifsDe } from '@/lib/serveur/objectifs';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesObjectifs[await langueDeLaRequete()].metaTitre,
    robots: { index: false, follow: false },
  };
}

const GROUPES = ['aVenir', 'aConclure', 'termines', 'abandonnes'] as const;

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/objectifs');
  const langue = await langueDeLaRequete();
  const t = textesObjectifs[langue];
  const maintenant = new Date();
  const { objectifs, sorties, laboratoireId, coach } = await objectifsDe(usager.id);
  const ranges = rangerObjectifs(objectifs, maintenant);
  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.metaTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {objectifs.length === 0 ? <p>{t.vide}</p> : null}
          <div className="btn-row">
            <Lien className="btn btn--primary" href="/mon-espace/objectifs/nouveau">
              {t.ajouter}
            </Lien>
          </div>
          {GROUPES.filter((groupe) => ranges[groupe].length > 0).map((groupe) => (
            <section key={groupe} aria-labelledby={`${groupe}-titre`} className="pile">
              <h2 id={`${groupe}-titre`}>{t.groupes[groupe]}</h2>
              {groupe === 'aConclure' ? <p>{t.aConclureIndice}</p> : null}
              <ListeObjectifs
                objectifs={ranges[groupe]}
                sorties={sorties}
                laboratoireId={laboratoireId}
                langue={langue}
                maintenant={maintenant}
                aVenir={groupe === 'aVenir'}
              />
            </section>
          ))}
          {objectifs.length > 0 ? (
            <p className="small">
              {t.laboratoire.explication} <Lien href="/mon-espace/performance">{t.laboratoire.lien}</Lien>
            </p>
          ) : null}
          {ranges.termines.length > 0 ? (
            <p className="small">
              {t.passeport.explication} <Lien href="/mon-espace/carriere">{t.passeport.lien}</Lien>
            </p>
          ) : null}
          {coach === null ? (
            <p className="small">{t.regards.personne}</p>
          ) : (
            <p className="small">
              {coach.voitLaCourse ? t.regards.coachVoit : t.regards.coachNeVoitPas}{' '}
              <Lien href="/mon-espace/coaching">{t.regards.lien}</Lien>
            </p>
          )}
        </div>
      </section>
    </>
  );
}
