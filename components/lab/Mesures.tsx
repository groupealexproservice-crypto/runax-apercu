'use client';

import { useActionState } from 'react';
import { GrapheLab } from './GrapheLab';
import { ecartDeMesure } from './libelles';
import { Nombre } from './Nature';
import { Lien, useLangue } from '@/components/i18n/Langue';
import { VoletDeGeste } from '@/components/ui/GesteConfirme';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { effacerMaMesure, retirerMaMesure } from '@/lib/actions/lab';
import { axeDesJours, axeRond, numeroDuJour } from '@/lib/domain/graphe';
import {
  comparerMesures,
  formaterMesure,
  INDICATEURS,
  MOIS_AVANT_CONFIRMATION,
  moisDepuis,
  nombreSeul,
  precedenteComparable,
  uniteDe,
  type Indicateur,
  type Mesure,
} from '@/lib/domain/mesures';
import { formaterDateLongue, formaterJour, formaterJourBref } from '@/lib/domain/validation';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesLab } from '@/lib/i18n/textes/lab';

/** Valeurs montrées d'emblée ; le graphique porte les autres, et une liste repliée les détaille. */
const MONTREES = 3;

const parDate = (a: Mesure, b: Mesure) => b.mesureLe.localeCompare(a.mesureLe) || b.creeLe.localeCompare(a.creeLe);

/** « Avec un capteur, le 2 juin 2026 », avec la méthode et la personne si elles sont dites. */
function Provenance({ mesure }: { mesure: Mesure }) {
  const langue = useLangue();
  const { provenance, mesures: t } = textesLab[langue];
  return (
    <>
      <p>{remplir(provenance[mesure.source], { date: formaterDateLongue(mesure.mesureLe, langue) })}</p>
      {mesure.methode || mesure.realisePar ? (
        <dl className="mesure__details">
          {mesure.methode ? (
            <div>
              <dt>{t.methode}</dt>
              <dd>{mesure.methode}</dd>
            </div>
          ) : null}
          {mesure.realisePar ? (
            <div>
              <dt>{t.par}</dt>
              <dd>{mesure.realisePar}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      {mesure.note ? <p className="texte-libre">{mesure.note}</p> : null}
    </>
  );
}

/** L'écart avec la dernière mesure faite de la même façon ; sans elle, pourquoi il n'y en a pas. */
function Evolution({ mesure, precedentes }: { mesure: Mesure; precedentes: readonly Mesure[] }) {
  const langue = useLangue();
  const t = textesLab[langue].mesures;
  const avant = precedenteComparable(mesure, precedentes) ?? precedentes[0];
  if (!avant) return null;
  const { ecart, raisons } = comparerMesures(avant, mesure);
  const [raison] = raisons;
  if (raison && raison !== 'indicateur') return <p className="muted">{t.incomparable[raison]}</p>;
  if (ecart === null) return null;
  const date = formaterDateLongue(avant.mesureLe, langue);
  return (
    <p>
      {ecart === 0
        ? remplir(t.egal, { date })
        : remplir(t.ecart, { ecart: ecartDeMesure(mesure.indicateur, ecart, langue), date })}
    </p>
  );
}

function Serie({ indicateur, mesures }: { indicateur: Indicateur; mesures: Mesure[] }) {
  const langue = useLangue();
  const { indicateurs, provenance, mesures: t } = textesLab[langue];
  if (mesures.length < 2) return null;
  const nom = indicateurs[indicateur].nom;
  const surPlusieursAnnees = new Set(mesures.map(({ mesureLe }) => mesureLe.slice(0, 4))).size > 1;
  return (
    <GrapheLab
      titre={remplir(t.graphe, { nom })}
      unite={uniteDe(indicateur, langue)}
      inverse={uniteDe(indicateur, langue) === '/km'}
      axeX={axeDesJours(
        mesures.map((mesure) => mesure.mesureLe),
        (jour) => formaterJourBref(jour, langue, surPlusieursAnnees),
      )}
      axeY={axeRond(
        mesures.map((mesure) => mesure.valeur),
        (valeur) => nombreSeul(indicateur, valeur, langue),
        { temps: uniteDe(indicateur, langue) === '/km' },
      )}
      series={[
        {
          nom,
          points: mesures.map((mesure) => ({
            x: numeroDuJour(mesure.mesureLe),
            y: mesure.valeur,
            nature: mesure.nature,
            groupe: `${mesure.nature} ${mesure.source} ${mesure.methode.trim().toLowerCase()}`,
            texte: `${formaterMesure(indicateur, mesure.valeur, langue)}. ${remplir(provenance[mesure.source], {
              date: formaterDateLongue(mesure.mesureLe, langue),
            })}`,
          })),
        },
      ]}
    />
  );
}

/** Toutes les mesures de la personne, par indicateur, la plus récente d'abord ; les anciennes valeurs restent lisibles. */
export function Mesures({ mesures, aujourdhui }: { mesures: Mesure[]; aujourdhui: string }) {
  const langue = useLangue();
  const { indicateurs, mesures: t } = textesLab[langue];
  const [retrait, retirer, retraitEnCours] = useActionState(retirerMaMesure, {});
  const [effacement, effacer, effacementEnCours] = useActionState(effacerMaMesure, {});
  const enCours = retraitEnCours || effacementEnCours;
  const effacerVolet = (mesure: Mesure) => (
    <VoletDeGeste
      envoyer={effacer}
      enCours={enCours}
      champs={{ mesureId: mesure.id }}
      titre={t.effacer.titre}
      avertissement={t.effacer.texte}
      bouton={t.effacer.bouton}
    />
  );
  return (
    <>
      <ReponseDeListe etat={retrait} />
      <ReponseDeListe etat={effacement} />
      {mesures.length === 0 ? <p>{t.vide}</p> : null}
      {INDICATEURS.map((indicateur) => {
        const toutes = mesures.filter((mesure) => mesure.indicateur === indicateur).sort(parDate);
        if (toutes.length === 0) return null;
        const actuelles = toutes.filter((mesure) => mesure.retireeLe === null);
        const anciennes = toutes.filter((mesure) => mesure.retireeLe !== null);
        const ligne = (mesure: Mesure, rang: number) => (
          <li key={mesure.id}>
            <p className="mesure__valeur">
              <Nombre nature={mesure.nature} langue={langue}>
                {formaterMesure(indicateur, mesure.valeur, langue)}
              </Nombre>
            </p>
            <div className="mesure__texte">
              <Provenance mesure={mesure} />
              <Evolution mesure={mesure} precedentes={actuelles.slice(rang + 1)} />
              {rang === 0 && moisDepuis(mesure.mesureLe, aujourdhui) >= MOIS_AVANT_CONFIRMATION ? (
                <p>{t.vieille}</p>
              ) : null}
              <details className="signalement">
                <summary>{t.changer}</summary>
                <p>
                  <Lien href={`/mon-espace/lab/mesures?corriger=${mesure.id}`}>{t.corrigerLien}</Lien>
                </p>
                <VoletDeGeste
                  envoyer={retirer}
                  enCours={enCours}
                  champs={{ mesureId: mesure.id }}
                  titre={t.retirer.titre}
                  avertissement={t.retirer.texte}
                  bouton={t.retirer.bouton}
                />
                {effacerVolet(mesure)}
              </details>
            </div>
          </li>
        );
        return (
          <section key={indicateur} aria-labelledby={`mesure-${indicateur}`} className="indicateur-lab">
            <h2 id={`mesure-${indicateur}`}>{indicateurs[indicateur].nom}</h2>
            <p className="muted">{indicateurs[indicateur].aide}</p>
            <Serie indicateur={indicateur} mesures={actuelles} />
            {actuelles.length > 0 ? (
              <ul className="liste-mesures">
                {actuelles.slice(0, MONTREES).map((mesure, rang) => ligne(mesure, rang))}
              </ul>
            ) : null}
            {actuelles.length > MONTREES ? (
              <details>
                <summary>{accorder(t.precedentes, actuelles.length - MONTREES, langue)}</summary>
                <ul className="liste-mesures liste-mesures--suite">
                  {actuelles.slice(MONTREES).map((mesure, rang) => ligne(mesure, rang + MONTREES))}
                </ul>
              </details>
            ) : null}
            {anciennes.length > 0 ? (
              <details>
                <summary>{accorder(t.anciennes, anciennes.length, langue)}</summary>
                <ul className="liste-mesures liste-mesures--anciennes">
                  {anciennes.map((mesure) => (
                    <li key={mesure.id}>
                      <p className="mesure__valeur">
                        <Nombre nature={mesure.nature} langue={langue}>
                          {formaterMesure(indicateur, mesure.valeur, langue)}
                        </Nombre>
                      </p>
                      <div className="mesure__texte">
                        <Provenance mesure={mesure} />
                        <p>
                          {remplir(mesure.motifRetrait === 'corrigee' ? t.corrigee : t.retiree, {
                            date: formaterJour(mesure.retireeLe ?? mesure.creeLe, langue),
                          })}
                        </p>
                        {effacerVolet(mesure)}
                      </div>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </section>
        );
      })}
    </>
  );
}
