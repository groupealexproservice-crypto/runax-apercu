import { GrapheLab } from './GrapheLab';
import { allureSeule, insecable } from './libelles';
import { Nature } from './Nature';
import { estimerTemps, type Performance, type TempsEstime } from '@/lib/domain/estimations';
import { formaterKm } from '@/lib/domain/formats';
import { axeRond, type PointDeGraphe } from '@/lib/domain/graphe';
import { NATURES_MESURE } from '@/lib/domain/mesures';
import { DISTANCES_RECORD, nomDeDistance } from '@/lib/domain/records';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesLab } from '@/lib/i18n/textes/lab';

export const allureSur = (dureeS: number, metres: number) => dureeS / (metres / 1000);

export function pointEstime(metres: number, nom: string, estime: TempsEstime, langue: Locale): PointDeGraphe {
  const [bas, haut] = [allureSur(estime.basse, metres), allureSur(estime.haute, metres)];
  return {
    x: Math.log(metres),
    y: allureSur(estime.centrale, metres),
    bas,
    haut,
    nature: 'estimee',
    texte: remplir(textesLab[langue].profil.temps.pointEstime, {
      distance: nom,
      bas: formaterTemps(estime.basse),
      haut: formaterTemps(estime.haute),
      allureBas: insecable(formaterAllure(bas)),
      allureHaut: insecable(formaterAllure(haut)),
    }),
  };
}

/**
 * L'allure selon la distance : un point par temps couru, une fourchette par temps estimé. L'échelle des distances est
 * logarithmique : du 1 au 5 km, l'allure change autant que du 10 au marathon.
 */
export function GrapheDesTemps({ points, langue }: { points: readonly PointDeGraphe[]; langue: Locale }) {
  const { profil, natures } = textesLab[langue];
  const presentes = NATURES_MESURE.filter((nature) => points.some((point) => point.nature === nature));
  const [courte, longue] = [Math.log(DISTANCES_RECORD[0].metres), Math.log(42_195)];
  const marge = (longue - courte) * 0.06;
  return (
    <>
      <GrapheLab
        titre={profil.temps.graphe}
        unite="min/km"
        inverse
        axeX={{
          min: courte - marge,
          max: longue + marge,
          reperes: DISTANCES_RECORD.map(({ metres }, rang) => ({
            valeur: Math.log(metres),
            texte: rang === 0 ? insecable('1 km') : formaterKm(metres, langue),
          })),
        }}
        axeY={axeRond(
          points.flatMap(({ y, bas, haut }) => [y, bas ?? y, haut ?? y]),
          allureSeule,
          { temps: true },
        )}
        series={[{ nom: profil.temps.graphe, points }]}
      />
      <dl className="legende-natures">
        {presentes.map((nature) => (
          <div key={nature}>
            <dt>
              <Nature nature={nature} langue={langue} />
            </dt>
            <dd>{natures[nature].texte}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

const EXEMPLE: Performance = { distanceM: 10_000, dureeS: 52 * 60 };

/** Exemple de la page publique : une course inventée, et les fourchettes que le Lab en calcule vraiment. */
export function ExempleDeTemps({ langue }: { langue: Locale }) {
  const { exemplePoint } = textesLab[langue].public;
  const points = DISTANCES_RECORD.flatMap(({ id, metres }): PointDeGraphe[] => {
    const nom = nomDeDistance(id, langue);
    if (metres === EXEMPLE.distanceM) {
      const allure = allureSur(EXEMPLE.dureeS, metres);
      const temps = formaterTemps(EXEMPLE.dureeS);
      const texte = remplir(exemplePoint, { distance: nom, temps, allure: insecable(formaterAllure(allure)) });
      return [{ x: Math.log(metres), y: allure, nature: 'mesuree', texte }];
    }
    const estime = estimerTemps(EXEMPLE, metres);
    return estime ? [pointEstime(metres, nom, estime, langue)] : [];
  });
  return <GrapheDesTemps points={points} langue={langue} />;
}
