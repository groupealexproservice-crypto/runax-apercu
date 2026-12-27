import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { formaterKm } from '@/lib/domain/formats';
import { nomDuFuseau } from '@/lib/domain/fuseaux';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCalendrier } from '@/lib/i18n/textes/calendrier';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { calendrierDe, type EntreeCalendrier } from '@/lib/serveur/calendrier';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesCalendrier[await langueDeLaRequete()].metaTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/calendrier');
  const langue = await langueDeLaRequete();
  const t = textesCalendrier[langue];
  const entrees = await calendrierDe(usager.id);
  const jours = [...new Set(entrees.map((e) => e.date))];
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
          {jours.length === 0 ? <p className="callout">{t.vide}</p> : null}
          {jours.map((jour) => (
            <section key={jour} className="pile" aria-labelledby={`jour-${jour}`}>
              <h2 id={`jour-${jour}`} className="carte-titre">
                <time dateTime={jour}>{formaterDateLongue(jour, langue)}</time>
              </h2>
              <ul>
                {entrees
                  .filter((e) => e.date === jour)
                  .map((e) => (
                    <li key={`${e.type}-${e.id}`}>
                      <Entree entree={e} langue={langue} />
                    </li>
                  ))}
              </ul>
            </section>
          ))}
          <h2>{t.liens}</h2>
          <div className="btn-row">
            <Lien className="btn btn--ghost" href="/mon-espace/performance">
              {t.laboratoire}
            </Lien>
            <Lien className="btn btn--ghost" href="/communaute/evenements">
              {t.evenements}
            </Lien>
            <Lien className="btn btn--ghost" href="/clubs">
              {t.clubs}
            </Lien>
          </div>
          <p className="small">{t.note}</p>
        </div>
      </section>
    </>
  );
}

function Entree({ entree, langue }: { entree: EntreeCalendrier; langue: Locale }) {
  const t = textesCalendrier[langue];
  const km = (metres: number) => remplir(t.courseLigne, { km: formaterKm(metres, langue) });
  if (entree.type === 'course') {
    const objectif = entree.objectifS === null ? null : remplir(t.objectif, { temps: formaterTemps(entree.objectifS) });
    return (
      <>
        <strong>{t.course}</strong> · {[km(entree.distanceM), objectif].filter(Boolean).join(' · ')}
      </>
    );
  }
  if (entree.type === 'seance') {
    const distance = entree.distanceM === null ? null : km(entree.distanceM);
    return (
      <>
        <strong>{t.seance}</strong> · {[formaterTemps(entree.dureeS), distance].filter(Boolean).join(' · ')}
      </>
    );
  }
  const heure =
    entree.heure === null ? null : remplir(t.heure, { heure: entree.heure, ville: nomDuFuseau(entree.fuseau, langue) });
  const nature = entree.club === null ? t.evenement : remplir(t.sortieClub, { club: entree.club });
  return (
    <>
      <Lien href={entree.href}>{entree.titre}</Lien> · {[nature, entree.lieu, heure].filter(Boolean).join(' · ')}
      {entree.annule ? (
        <>
          {' '}
          <Badge variant="confirm">{t.annule}</Badge>
        </>
      ) : entree.peutEtre ? (
        <> · {t.peutEtre}</>
      ) : null}
    </>
  );
}
