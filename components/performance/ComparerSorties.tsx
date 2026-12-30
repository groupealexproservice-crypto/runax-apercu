import type { ReactNode } from 'react';
import { ComparerConditions, ComparerGarder } from './ComparerFormulaires';
import { ComparerChoix, ComparerTableau } from './ComparerTableau';
import { valeurLisible } from './RapportLibelles';
import { BoutonCoaching } from '@/components/coaching/BoutonCoaching';
import { Lien } from '@/components/i18n/Langue';
import { retirerMaComparaison } from '@/lib/actions/performance-lab';
import { uneFois } from '@/lib/domain/comptage';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { libelleTerrain, libelleType } from '@/lib/domain/sorties';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { formaterJour } from '@/lib/domain/validation';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesComparer } from '@/lib/i18n/textes/lab-comparer';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import { sourceDe } from '@/lib/performance-lab/assemblage';
import { comparerSorties, sortiesProches, VARIATION_HABITUELLE } from '@/lib/performance-lab/comparateur';
import type { ComparaisonGardee, SortieDuComparateur } from '@/lib/serveur/lab-comparer';

const SORTIES_PROPOSEES = 100;
const adresse = (a: string, b: string) =>
  `/mon-espace/performance/comparer?${new URLSearchParams({ quoi: 'sorties', a, b })}`;

export const pourCent = (valeur: number, langue: Locale) =>
  new Intl.NumberFormat(intlLocale[langue], { maximumFractionDigits: 1 }).format(Math.abs(valeur));

function nommer({ date, titre, distanceM }: SortieDuComparateur, langue: Locale): string {
  const champs = { date: formaterJour(date, langue), titre, km: formaterKm(distanceM, langue) };
  return remplir(textesComparer[langue].sorties.option, champs);
}

/** Choisir deux sorties, lire ce qui les sépare, noter leurs conditions, garder la comparaison. */
export function ComparerSorties({
  sorties,
  gardees,
  a,
  b,
  langue,
}: {
  sorties: SortieDuComparateur[];
  gardees: ComparaisonGardee[];
  a: string;
  b: string;
  langue: Locale;
}) {
  const textes = textesComparer[langue];
  const { sorties: t } = textes;
  const [premiere, seconde] = [a, b].map((id) => sorties.find((sortie) => sortie.id === id));
  const recentes = uneFois(sorties).slice(0, SORTIES_PROPOSEES);
  const proposees = [...new Set([...recentes, ...[premiere, seconde].flatMap((sortie) => sortie ?? [])])];
  const proches = premiere ? sortiesProches(premiere, sorties) : [];
  const parId = new Map(sorties.map((sortie) => [sortie.id, sortie]));
  return (
    <>
      <section className="pile" aria-labelledby="choix-titre">
        <h2 id="choix-titre">{t.titre}</h2>
        {proposees.length < 2 ? (
          <p>{t.vide}</p>
        ) : (
          <ComparerChoix
            quoi="sorties"
            champs={[
              { nom: 'a', label: t.premiere, defaut: premiere?.id ?? '' },
              { nom: 'b', label: t.seconde, defaut: seconde?.id ?? '' },
            ]}
            options={proposees.map((sortie) => ({ valeur: sortie.id, libelle: nommer(sortie, langue) }))}
            choisir={textes.choisir}
            voir={textes.voir}
          />
        )}
        {sorties.length > SORTIES_PROPOSEES ? (
          <p className="small">{remplir(t.limite, { n: SORTIES_PROPOSEES })}</p>
        ) : null}
        {(a && !premiere) || (b && !seconde) ? (
          <div className="callout callout--warn">
            <p>{t.introuvable}</p>
          </div>
        ) : null}
      </section>
      {premiere && seconde ? (
        <Resultat une={premiere} autre={seconde} gardees={gardees} langue={langue} />
      ) : premiere ? (
        <section className="pile" id="resultat" aria-labelledby="proches-titre">
          <h2 id="proches-titre">{t.proches}</h2>
          {proches.length === 0 ? (
            <p>{t.aucuneProche}</p>
          ) : (
            <ul className="liste-simple">
              {proches.map((sortie) => (
                <li key={sortie.id}>
                  <Lien href={adresse(premiere.id, sortie.id)}>{nommer(sortie, langue)}</Lien>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
      <section className="pile" aria-labelledby="gardees-titre">
        <h2 id="gardees-titre">{textes.gardees.titre}</h2>
        {gardees.length === 0 ? (
          <p>{textes.gardees.vide}</p>
        ) : (
          <ul className="liste-simple">
            {gardees.map(({ id, sortieAId, sortieBId, note }) => {
              const paire = [sortieAId, sortieBId].flatMap((sortieId) => parId.get(sortieId) ?? []);
              const [une, autre] = paire.sort((x, y) => x.date.localeCompare(y.date));
              if (!une || !autre) return null;
              return (
                <li key={id} className="pile">
                  <Lien href={adresse(une.id, autre.id)}>
                    {remplir(textes.gardees.paire, { premiere: nommer(une, langue), seconde: nommer(autre, langue) })}
                  </Lien>
                  {note ? <p className="texte-libre">{note}</p> : null}
                  <div className="btn-row">
                    <BoutonCoaching
                      action={retirerMaComparaison}
                      champs={{ comparaisonId: id }}
                      libelle={textes.gardees.retirer}
                      variante="secondaire"
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

function Resultat({
  une,
  autre,
  gardees,
  langue,
}: {
  une: SortieDuComparateur;
  autre: SortieDuComparateur;
  gardees: ComparaisonGardee[];
  langue: Locale;
}) {
  const textes = textesComparer[langue];
  const { sorties: t, conditions, garder, rien } = textes;
  const { natures } = textesRapports[langue];
  const { avant, apres, niveau, refus, manques, ecart } = comparerSorties(une, autre);
  const ligne = (
    cle: keyof typeof t.lignes,
    valeur: (sortie: SortieDuComparateur) => string | null,
    nature?: string,
  ) => ({
    cle,
    libelle: t.lignes[cle],
    nature,
    valeurs: [valeur(avant) ?? rien, valeur(apres) ?? rien] as const,
  });
  const gardee = gardees.find((c) => [avant.id, apres.id].every((id) => id === c.sortieAId || id === c.sortieBId));
  return (
    <>
      <section className="panel pile" id="resultat" aria-labelledby="resultat-titre">
        <h2 id="resultat-titre">{t.niveaux[niveau]}</h2>
        {refus.length > 0 ? (
          <ul>
            {refus.map((raison) => (
              <li key={raison}>{t.refus[raison]}</li>
            ))}
          </ul>
        ) : manques.length > 0 ? (
          <>
            <p>{t.manque}</p>
            <ul>
              {manques.map((manque) => (
                <li key={manque}>{t.manques[manque]}</li>
              ))}
            </ul>
            <p>{t.completer}</p>
          </>
        ) : null}
        {ecart ? (
          <>
            <p>
              <strong>{ecart.constat === 'rien-de-net' ? textes.habituel : t.constats[ecart.constat]}</strong>
            </p>
            {Math.abs(ecart.allurePct) >= VARIATION_HABITUELLE.allurePct ? (
              <p>
                {remplir(ecart.allurePct < 0 ? t.allure.moins : t.allure.plus, {
                  secondes: Math.abs(ecart.allureSKm),
                  pct: pourCent(ecart.allurePct, langue),
                })}
              </p>
            ) : null}
            {Math.abs(ecart.effort) >= VARIATION_HABITUELLE.effort ? (
              <p>{remplir(ecart.effort < 0 ? t.effort.moins : t.effort.plus, { n: Math.abs(ecart.effort) })}</p>
            ) : null}
            <p>{t.prudence}</p>
          </>
        ) : null}
        <ComparerTableau
          legende={t.legende}
          mesure={textes.mesure}
          colonnes={
            [avant, apres].map((sortie) => (
              <Lien key={sortie.id} href={`/mon-espace/sorties/${sortie.id}`}>
                {`${sortie.titre}, ${formaterJour(sortie.date, langue)}`}
              </Lien>
            )) as [ReactNode, ReactNode]
          }
          lignes={[
            ligne('source', ({ origine }) => natures[sourceDe(origine)]),
            ligne('type', ({ type }) => libelleType(type, langue)),
            ligne('distance', ({ distanceM }) => valeurLisible('metres', distanceM, langue)),
            ligne('duree', ({ dureeS }) => formaterTemps(dureeS)),
            ligne('allure', ({ dureeS, distanceM }) => formaterAllure(dureeS / (distanceM / 1000))),
            ligne('denivele', ({ deniveleM }) =>
              deniveleM === null ? null : `${formaterEntier(deniveleM, langue)}\u00a0m`,
            ),
            ligne('terrain', ({ terrain }) => (terrain === null ? null : libelleTerrain(terrain, langue))),
            ligne(
              'temperature',
              ({ temperatureC }) => (temperatureC === null ? null : `${formaterEntier(temperatureC, langue)}\u00a0°C`),
              natures.declaree,
            ),
            ligne('vent', ({ vent }) => (vent === null ? null : t.vents[vent]), natures.declaree),
            ligne('effort', ({ rpe }) => (rpe === null ? null : `${rpe}/10`), natures.declaree),
          ]}
        />
      </section>
      <section className="pile" aria-labelledby="conditions-titre">
        <h2 id="conditions-titre">{conditions.titre}</h2>
        <p>{conditions.texte}</p>
        {[avant, apres]
          .filter((sortie, rang) => rang === 0 || sortie.id !== avant.id)
          .map((sortie) => (
            <section key={sortie.id} className="pile" aria-labelledby={`conditions-${sortie.id}`}>
              <h3 id={`conditions-${sortie.id}`}>{nommer(sortie, langue)}</h3>
              <ComparerConditions sortieId={sortie.id} temperatureC={sortie.temperatureC} vent={sortie.vent} />
            </section>
          ))}
      </section>
      {refus.includes('meme-sortie') ? null : (
        <section className="pile" aria-labelledby="garder-titre">
          <h2 id="garder-titre">{garder.titre}</h2>
          {gardee ? <p>{remplir(garder.deja, { date: formaterJour(gardee.creeLe, langue) })}</p> : null}
          <ComparerGarder key={gardee?.note ?? ''} a={avant.id} b={apres.id} note={gardee?.note ?? ''} />
        </section>
      )}
    </>
  );
}
