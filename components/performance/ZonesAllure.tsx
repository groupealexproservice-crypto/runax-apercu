/** Zones d'allure de la page des zones : une carte par méthode, jamais mélangées. Rendu serveur, déjà dans la langue. */
import { Explication, type FaitExplique } from '@/components/performance/Explication';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesZones } from '@/lib/i18n/textes/zones';
import { joursEntre } from '@/lib/intelligence/dates';
import {
  alluresDesSeuils,
  JOURS_MESURE_ANCIENNE,
  mesureAncienne,
  type SeuilsSaisis,
} from '@/lib/performance-lab/seuils';
import {
  ERREUR_RESERVE_M,
  lireEssais,
  lireTest30,
  type Essai,
  type LimiteAllure,
} from '@/lib/performance-lab/zones-terrain';

interface Lecture {
  langue: Locale;
  aujourdhui: string;
}

interface TestLu extends Lecture {
  test: { date: string; essais: readonly Essai[]; conditions: string; valide: boolean };
}

/** Vitesse en km/h ou en m/s, deux décimales au plus, à la manière de la langue : « 12,5 », « 12.5 ». */
export function formaterDecimal(valeur: number, langue: Locale): string {
  return formaterKm(valeur * 1000, langue);
}

/** « 1 200 m en 4:03, 2 400 m en 8:49 ». */
export function essaisEnTexte(essais: readonly Essai[], langue: Locale): string {
  return essais
    .map(({ distanceM, dureeS }) =>
      remplir(textesZones[langue].limite.essai, {
        distance: formaterEntier(distanceM, langue),
        temps: formaterTemps(dureeS),
      }),
    )
    .join(', ');
}

function Age({ date, aujourdhui, langue }: Lecture & { date: string }) {
  const t = textesZones[langue].zones;
  const jours = joursEntre(date, aujourdhui) ?? 0;
  return (
    <p>
      {mesureAncienne(date, aujourdhui) ? <strong>{t.ancienne} · </strong> : null}
      {jours === 0 ? t.jourMeme : accorder(t.age, jours, langue)}
    </p>
  );
}

export function ZonesDesSeuils({ seuils, aujourdhui, langue }: Lecture & { seuils: SeuilsSaisis }) {
  const t = textesZones[langue].zones;
  const { seuil1SKm, seuil2SKm } = alluresDesSeuils(seuils);
  // Une allure « 4:48 /km » ne se coupe pas en fin de ligne.
  const surSaLigne = (allure: number) => formaterAllure(allure).replaceAll(' ', '\u00a0');
  const [a1, a2] = [surSaLigne(seuil1SKm), surSaLigne(seuil2SKm)];
  return (
    <article className="panel pile">
      <h3>{t.titreSeuils}</h3>
      <p>
        {remplir(t.source, {
          date: formaterDateLongue(seuils.date, langue),
          v1: formaterDecimal(seuils.seuil1KmH, langue),
          v2: formaterDecimal(seuils.seuil2KmH, langue),
        })}
      </p>
      <Age date={seuils.date} aujourdhui={aujourdhui} langue={langue} />
      <ul>
        <li>{remplir(t.zone1, { a1 })}</li>
        <li>{remplir(t.zone2, { a1, a2 })}</li>
        <li>{remplir(t.zone3, { a2 })}</li>
      </ul>
      <p>{t.largeur}</p>
      <Explication
        titre={t.details}
        faits={[
          { nom: t.methodeNom, valeur: remplir(t.methode, { jours: JOURS_MESURE_ANCIENNE }) },
          { nom: t.lectureNom, valeur: t.lecture },
        ]}
      />
    </article>
  );
}

/** Une limite et trois plages : le test ne tranche pas entre les deux bords de sa marge. */
function CarteLimite({
  titre,
  source,
  limite,
  test,
  details,
  faits,
  aujourdhui,
  langue,
}: TestLu & { titre: string; source: string; limite: LimiteAllure; details: string; faits: FaitExplique[] }) {
  const t = textesZones[langue].limite;
  const [allure, lente, rapide] = [limite.allureSKm, limite.lenteSKm, limite.rapideSKm].map(formaterAllure) as [
    string,
    string,
    string,
  ];
  return (
    <article className="panel pile">
      <h3>{titre}</h3>
      <p>{source}</p>
      <Age date={test.date} aujourdhui={aujourdhui} langue={langue} />
      <p>{remplir(t.estimee, { allure, lente, rapide })}</p>
      <ul>
        <li>{remplir(t.sous, { lente })}</li>
        <li>{remplir(t.autour, { lente, rapide })}</li>
        <li>{remplir(t.dessus, { rapide })}</li>
      </ul>
      {test.conditions ? <p>{remplir(t.conditions, { texte: test.conditions })}</p> : null}
      <p>{test.valide ? t.valide : t.nonValide}</p>
      <Explication titre={details} faits={faits} />
    </article>
  );
}

export function ZoneTest30(lecture: TestLu) {
  const { test, langue } = lecture;
  const t = textesZones[langue].limite;
  const distanceM = test.essais[0]?.distanceM ?? Number.NaN;
  const limite = lireTest30(distanceM);
  if (!limite) return null;
  return (
    <CarteLimite
      {...lecture}
      titre={t.titre30}
      limite={limite}
      source={remplir(t.source30, {
        date: formaterDateLongue(test.date, langue),
        km: formaterKm(distanceM, langue),
        vitesse: formaterDecimal(limite.vitesseMS * 3.6, langue),
      })}
      details={t.details30}
      faits={[
        { nom: t.methodeNom, valeur: t.methode30 },
        { nom: t.margeNom, valeur: remplir(t.marge30, { erreur: formaterDecimal(limite.erreurMS, langue) }) },
        { nom: t.limitesNom, valeur: remplir(t.limites30, { jours: JOURS_MESURE_ANCIENNE }) },
      ]}
    />
  );
}

export function ZoneEssais(lecture: TestLu) {
  const { test, langue } = lecture;
  const t = textesZones[langue].limite;
  const limite = lireEssais(test.essais);
  if ('refus' in limite) return null;
  return (
    <CarteLimite
      {...lecture}
      titre={t.titreEssais}
      limite={limite}
      source={remplir(t.sourceEssais, {
        date: formaterDateLongue(test.date, langue),
        essais: essaisEnTexte(test.essais, langue),
      })}
      details={t.detailsEssais}
      faits={[
        { nom: t.methodeNom, valeur: t.methodeEssais },
        { nom: t.margeNom, valeur: remplir(t.margeEssais, { erreur: formaterDecimal(limite.erreurMS, langue) }) },
        {
          nom: t.reserveNom,
          valeur: remplir(t.reserve, {
            reserve: formaterEntier(limite.reserveM, langue),
            erreur: formaterEntier(ERREUR_RESERVE_M, langue),
          }),
        },
        { nom: t.limitesNom, valeur: remplir(t.limitesEssais, { jours: JOURS_MESURE_ANCIENNE }) },
      ]}
    />
  );
}
