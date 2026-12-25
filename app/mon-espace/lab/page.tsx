import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { AVerifier } from '@/components/lab/AVerifier';
import { BlocsCompares } from '@/components/lab/Blocs';
import { Nombre } from '@/components/lab/Nature';
import { PageLab } from '@/components/lab/PageLab';
import { VosTemps } from '@/components/lab/VosTemps';
import { formaterMesure } from '@/lib/domain/mesures';
import { formaterDateLongue } from '@/lib/domain/validation';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesLab } from '@/lib/i18n/textes/lab';
import { profilPerformance } from '@/lib/serveur/lab';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesLab[await langueDeLaRequete()].nom, robots: { index: false, follow: false } };
}

/**
 * Vue d'ensemble du Performance Lab : l'allure selon la distance, les mesures connues, les quatre dernières semaines et
 * ce qui reste à vérifier. Tout se calcule à la lecture : une sortie corrigée change la page aussitôt.
 */
export default async function Page() {
  const usager = await exigerUsager('/mon-espace/lab');
  const langue = await langueDeLaRequete();
  const { nom, profil: t, indicateurs, provenance, methodes } = textesLab[langue];
  const profil = await profilPerformance(usager.id);
  const { avant, apres, reserves } = profil.blocs;

  return (
    <PageLab langue={langue} titre={nom} lead={t.lead}>
      {profil.sorties === 0 ? (
        <>
          <p>{t.vide}</p>
          <div className="btn-row">
            <Lien className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
              {t.ajouterSortie}
            </Lien>
            <Lien className="btn btn--ghost" href="/outils/import">
              {t.importer}
            </Lien>
          </div>
        </>
      ) : (
        <VosTemps temps={profil.temps} estimation={profil.estimation} langue={langue} />
      )}

      <section aria-labelledby="mesures-titre">
        <h2 id="mesures-titre">{t.mesures.titre}</h2>
        {profil.etats.length > 0 ? (
          <dl className="etats-lab">
            {profil.etats.map(({ indicateur, mesuree, declaree, estimee }) => (
              <div key={indicateur}>
                <dt>{indicateurs[indicateur].nom}</dt>
                {[mesuree, declaree, estimee].map((mesure) =>
                  mesure ? (
                    <dd key={mesure.id}>
                      <strong>
                        <Nombre nature={mesure.nature} langue={langue}>
                          {formaterMesure(indicateur, mesure.valeur, langue)}
                        </Nombre>
                      </strong>
                      <span className="muted">
                        {remplir(provenance[mesure.source], { date: formaterDateLongue(mesure.mesureLe, langue) })}
                      </span>
                    </dd>
                  ) : null,
                )}
              </div>
            ))}
          </dl>
        ) : (
          <p>{profil.accord ? t.mesures.vide : t.mesures.accord}</p>
        )}
        <p>
          <Lien href="/mon-espace/lab/mesures">{t.mesures.lien}</Lien>
        </p>
      </section>

      {profil.sorties > 0 ? (
        <>
          <section aria-labelledby="semaines-titre">
            <h2 id="semaines-titre">{t.semaines.titre}</h2>
            <BlocsCompares avant={avant} apres={apres} reserves={reserves} langue={langue} />
            <p>
              <Lien href="/mon-espace/lab/blocs">{t.semaines.lien}</Lien>
            </p>
          </section>
          <AVerifier examen={profil.examen} ecarts={profil.ecarts} langue={langue} />
        </>
      ) : null}
      <p>
        <Lien href="/performance-lab#methodes">{methodes}</Lien>
      </p>
    </PageLab>
  );
}
