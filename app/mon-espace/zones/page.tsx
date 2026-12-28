import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { Explication } from '@/components/performance/Explication';
import { MesuresGardees } from '@/components/performance/FormulairesSeuils';
import { PageHero } from '@/components/ui/PageHero';
import { formaterKm } from '@/lib/domain/formats';
import { formaterAllure } from '@/lib/domain/temps';
import { dateDuJour, formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import type { Locale } from '@/lib/i18n/locales';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesZones } from '@/lib/i18n/textes/zones';
import { joursEntre } from '@/lib/intelligence/dates';
import {
  alluresDesSeuils,
  JOURS_MESURE_ANCIENNE,
  mesureAncienne,
  VITESSE_MAX_KMH,
  VITESSE_MIN_KMH,
} from '@/lib/performance-lab/seuils';
import { mesuresLabDe, type SeuilsLab } from '@/lib/serveur/mesures-lab';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesZones[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/zones');
  const langue = await langueDeLaRequete();
  const t = textesZones[langue];
  const { seuils, autres } = await mesuresLabDe(usager.id);
  const aujourdhui = dateDuJour(new Date());
  // Deux décimales au plus, à la manière de la langue : « 12,5 », « 12.5 ».
  const vitesse = (kmH: number) => formaterKm(kmH * 1000, langue);
  const bornes = { min: vitesse(VITESSE_MIN_KMH), max: vitesse(VITESSE_MAX_KMH) };
  const [recents] = seuils;
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.metaTitre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.metaTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <section aria-labelledby="zones-titre" className="pile">
            <h2 id="zones-titre">{t.zones.titre}</h2>
            {recents ? (
              <ZonesDesSeuils seuils={recents} aujourdhui={aujourdhui} langue={langue} vitesse={vitesse} />
            ) : (
              <p>{t.zones.vide}</p>
            )}
            <p className="small">{t.zones.limite}</p>
          </section>
          <section aria-labelledby="seuils-titre" className="pile">
            <h2 id="seuils-titre">{t.seuils.titre}</h2>
            <p>{t.seuils.intro}</p>
            <MesuresGardees
              bornes={bornes}
              seuils={seuils.map((s) => {
                const [date, v1, v2] = [formaterDateLongue(s.date, langue), vitesse(s.seuil1KmH), vitesse(s.seuil2KmH)];
                return {
                  id: s.id,
                  ligne: remplir(t.seuils.ligne, { date, v1, v2 }),
                  corrigee:
                    s.corrigeLe === null
                      ? null
                      : remplir(t.seuils.corrigee, {
                          date: formaterDateLongue(dateDuJour(new Date(s.corrigeLe)), langue),
                        }),
                  date: s.date,
                  dateLongue: date,
                  seuil1KmH: v1,
                  seuil2KmH: v2,
                };
              })}
              autres={autres.map((mesure) => {
                const date = formaterDateLongue(mesure.date, langue);
                return {
                  id: mesure.id,
                  ligne: remplir(t.autres.ligne, {
                    type: mesure.type,
                    valeur: vitesse(mesure.valeur),
                    unite: mesure.unite,
                    provenance: t.autres.provenances[mesure.provenance],
                    date,
                  }),
                  supprimer: remplir(t.autres.supprimer, { type: mesure.type, date }),
                };
              })}
            />
          </section>
          <section aria-labelledby="absents-titre" className="pile">
            <h2 id="absents-titre">{t.absents.titre}</h2>
            <p>{t.absents.texte}</p>
          </section>
          <p>
            <Lien href="/mon-espace/performance">{textesEspace[langue].menu.analyse}</Lien>
          </p>
        </div>
      </section>
    </>
  );
}

function ZonesDesSeuils({
  seuils,
  aujourdhui,
  langue,
  vitesse,
}: {
  seuils: SeuilsLab;
  aujourdhui: string;
  langue: Locale;
  vitesse: (kmH: number) => string;
}) {
  const t = textesZones[langue].zones;
  const { seuil1SKm, seuil2SKm } = alluresDesSeuils(seuils);
  // Une allure « 4:48 /km » ne se coupe pas en fin de ligne.
  const surSaLigne = (allure: number) => formaterAllure(allure).replaceAll(' ', '\u00a0');
  const [a1, a2] = [surSaLigne(seuil1SKm), surSaLigne(seuil2SKm)];
  const jours = joursEntre(seuils.date, aujourdhui) ?? 0;
  return (
    <>
      <p>
        {remplir(t.source, {
          date: formaterDateLongue(seuils.date, langue),
          v1: vitesse(seuils.seuil1KmH),
          v2: vitesse(seuils.seuil2KmH),
        })}
      </p>
      <p>
        {mesureAncienne(seuils.date, aujourdhui) ? <strong>{t.ancienne} · </strong> : null}
        {jours === 0 ? t.jourMeme : accorder(t.age, jours, langue)}
      </p>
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
    </>
  );
}
