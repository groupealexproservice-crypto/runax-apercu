import { pourCent } from './ComparerSorties';
import { ComparerChoix, ComparerTableau } from './ComparerTableau';
import { valeurLisible } from './RapportLibelles';
import { formaterKm } from '@/lib/domain/formats';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { formaterJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesComparer } from '@/lib/i18n/textes/lab-comparer';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import { libelleProtocole } from '@/lib/i18n/textes/performance';
import { comparerTests, type TestCompare } from '@/lib/performance-lab/comparateur';

/** Deux tests du laboratoire. Le site lit le protocole, la distance et le temps ; les conditions se relisent. */
export function ComparerTests({ tests, a, b, langue }: { tests: TestCompare[]; a: string; b: string; langue: Locale }) {
  const textes = textesComparer[langue];
  const { tests: t, rien } = textes;
  const [premier, second] = [a, b].map((id) => tests.find((test) => test.id === id));
  const nommer = ({ date, protocole, distanceM, dureeS }: TestCompare) =>
    remplir(t.option, {
      date: formaterJour(date, langue),
      protocole: libelleProtocole(protocole, langue),
      km: formaterKm(distanceM, langue),
      temps: formaterTemps(dureeS),
    });
  return (
    <>
      <section className="pile" aria-labelledby="choix-titre">
        <h2 id="choix-titre">{t.titre}</h2>
        {tests.length < 2 ? (
          <p>{t.vide}</p>
        ) : (
          <ComparerChoix
            quoi="tests"
            champs={[
              { nom: 'a', label: t.premier, defaut: premier?.id ?? '' },
              { nom: 'b', label: t.second, defaut: second?.id ?? '' },
            ]}
            options={tests.map((test) => ({ valeur: test.id, libelle: nommer(test) }))}
            choisir={textes.choisir}
            voir={textes.voir}
          />
        )}
        {(a && !premier) || (b && !second) ? (
          <div className="callout callout--warn">
            <p>{t.introuvable}</p>
          </div>
        ) : null}
      </section>
      {premier && second ? <Resultat un={premier} autre={second} langue={langue} rien={rien} /> : null}
    </>
  );
}

function Resultat({ un, autre, langue, rien }: { un: TestCompare; autre: TestCompare; langue: Locale; rien: string }) {
  const textes = textesComparer[langue];
  const { tests: t } = textes;
  const { natures, rapport } = textesRapports[langue];
  const { avant, apres, refus, ecart } = comparerTests(un, autre);
  const ligne = (cle: keyof typeof t.lignes, valeur: (test: TestCompare) => string, nature?: string) => ({
    cle,
    libelle: t.lignes[cle],
    nature,
    valeurs: [valeur(avant) || rien, valeur(apres) || rien] as const,
  });
  return (
    <section className="panel pile" id="resultat" aria-labelledby="resultat-titre">
      <h2 id="resultat-titre">{refus === null ? t.comparables : t.nonComparables}</h2>
      {refus === null ? null : <p>{t.refus[refus]}</p>}
      {ecart ? (
        <>
          <p>
            <strong>
              {ecart.sens === 'habituel'
                ? textes.habituel
                : remplir(t.ecarts[ecart.sens], { pct: pourCent(ecart.vitessePct, langue) })}
            </strong>
          </p>
          <p>{t.sur[ecart.sur]}</p>
          {avant.valideHumain && apres.valideHumain ? null : <p>{t.nonValide}</p>}
          <p>{t.conditions}</p>
        </>
      ) : null}
      <ComparerTableau
        legende={t.legende}
        mesure={textes.mesure}
        colonnes={[formaterJour(avant.date, langue), formaterJour(apres.date, langue)]}
        lignes={[
          ligne('protocole', ({ protocole }) => libelleProtocole(protocole, langue)),
          ligne('distance', ({ distanceM }) => valeurLisible('metres', distanceM, langue), natures.declaree),
          ligne('duree', ({ dureeS }) => formaterTemps(dureeS), natures.declaree),
          ligne('allure', ({ dureeS, distanceM }) => formaterAllure(dureeS / (distanceM / 1000)), natures.declaree),
          ligne('contexte', ({ contexte }) => contexte),
          ligne('relu', ({ valideHumain }) => (valideHumain ? rapport.valide : rapport.aValider)),
        ]}
      />
    </section>
  );
}
