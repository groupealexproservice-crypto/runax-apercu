import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { MesuresGardees } from '@/components/performance/FormulairesSeuils';
import { TestsTerrain } from '@/components/performance/FormulairesTerrain';
import {
  essaisEnTexte,
  formaterDecimal,
  ZoneEssais,
  ZonesDesSeuils,
  ZoneTest30,
} from '@/components/performance/ZonesAllure';
import { PageHero } from '@/components/ui/PageHero';
import { formaterKm } from '@/lib/domain/formats';
import { dateDuJour, formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesZones } from '@/lib/i18n/textes/zones';
import { VITESSE_MAX_KMH, VITESSE_MIN_KMH } from '@/lib/performance-lab/seuils';
import { lireEssais } from '@/lib/performance-lab/zones-terrain';
import { bornes30, mesuresLabDe, texteDuRefus } from '@/lib/serveur/mesures-lab';
import { testsTerrainDe } from '@/lib/serveur/tests-terrain';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesZones[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/zones');
  const langue = await langueDeLaRequete();
  const t = textesZones[langue];
  const [{ seuils, autres }, tests] = await Promise.all([mesuresLabDe(usager.id), testsTerrainDe(usager.id)]);
  const aujourdhui = dateDuJour(new Date());
  const vitesse = (kmH: number) => formaterDecimal(kmH, langue);
  const bornes = { min: vitesse(VITESSE_MIN_KMH), max: vitesse(VITESSE_MAX_KMH) };
  const { kmMin, kmMax } = bornes30(langue);
  const lus = tests.map((test) => {
    const lecture = test.methode === 'test30' ? null : lireEssais(test.essais);
    return { ...test, refus: lecture && 'refus' in lecture ? lecture.refus : null };
  });
  // La mesure la plus récente de chaque méthode ; les plus anciennes restent dans les listes.
  const [recents] = seuils;
  const test30 = lus.find((test) => test.methode === 'test30');
  const serie = lus.find((test) => test.methode === 'vitesseCritique' && test.refus === null);
  const methodes = [recents, test30, serie].filter((mesure) => mesure !== undefined).length;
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
            {methodes === 0 ? <p>{t.zones.vide}</p> : null}
            {methodes > 1 ? <p>{t.zones.plusieurs}</p> : null}
            {recents ? <ZonesDesSeuils seuils={recents} aujourdhui={aujourdhui} langue={langue} /> : null}
            {test30 ? <ZoneTest30 test={test30} aujourdhui={aujourdhui} langue={langue} /> : null}
            {serie ? <ZoneEssais test={serie} aujourdhui={aujourdhui} langue={langue} /> : null}
            <p className="small">{t.zones.limite}</p>
          </section>
          <section aria-labelledby="terrain-titre" className="pile">
            <h2 id="terrain-titre">{t.terrain.titre}</h2>
            <p>{t.terrain.intro}</p>
            <h3>{t.terrain.abstenirTitre}</h3>
            <ul>
              {t.terrain.abstenir.map((raison) => (
                <li key={raison}>{raison}</li>
              ))}
            </ul>
            <p>
              {t.terrain.doute} {t.terrain.arreter}
            </p>
            <p>{t.terrain.preparer}</p>
            <p className="small">{t.terrain.relecture}</p>
            <p>{t.terrain.coach}</p>
            <TestsTerrain
              bornes={{ min: kmMin, max: kmMax }}
              tests={lus.map((test) => {
                const date = formaterDateLongue(test.date, langue);
                const de30 = test.methode === 'test30';
                return {
                  id: test.id,
                  ligne: de30
                    ? remplir(t.terrain.ligne30, { date, km: formaterKm(test.essais[0]?.distanceM ?? 0, langue) })
                    : remplir(t.terrain.ligneEssais, { date, essais: essaisEnTexte(test.essais, langue) }),
                  refus: test.refus ? texteDuRefus(test.refus, langue) : null,
                  supprimer: remplir(de30 ? t.terrain.supprimer30 : t.terrain.supprimerEssais, { date }),
                };
              })}
            />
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
