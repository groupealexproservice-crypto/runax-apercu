/** Temps visé réparti selon le dénivelé : le tableau, ce qu'il ne sait pas, et le formulaire. Rendu serveur, sans script. */
import { Explication } from '@/components/performance/Explication';
import { ImportParcours } from '@/components/performance/ImportParcours';
import { ProfilParcours } from '@/components/performance/ProfilParcours';
import { formaterDecimal } from '@/components/performance/ZonesAllure';
import { ChampChoix, ChampTexte } from '@/components/ui/Champs';
import { formaterEntier } from '@/lib/domain/formats';
import { formaterTemps } from '@/lib/domain/temps';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesStrategie } from '@/lib/i18n/textes/strategie';
import { VITESSE_MAX_KMH } from '@/lib/performance-lab/seuils';
import {
  LIGNES_STRATEGIE,
  MONTEE_ARRIVEE,
  PENTE_MAX_PCT,
  RAPPORTS_MONTEE,
  repartirTemps,
  TERRAINS_STRATEGIE,
  TRONCONS_MAX,
  type Plage,
  type RefusStrategie,
  type StrategieLue,
} from '@/lib/performance-lab/strategie';
import type { Comparaison } from '@/lib/performance-lab/strategies-gardees';

/** Kilomètres au mètre près, comme la personne les a écrits : « 42,195 ». */
function formaterKm(distanceM: number, langue: Locale): string {
  return new Intl.NumberFormat(intlLocale[langue], { maximumFractionDigits: 3 }).format(distanceM / 1000);
}

export function Repartition({ course, langue }: { course: StrategieLue; langue: Locale }) {
  const { form, resultat: t } = textesStrategie[langue];
  const { troncons, platSKm } = repartirTemps(course.troncons, course.tempsS, course.terrain);
  const montee = troncons.reduce((somme, { monteeM }) => somme + monteeM, 0);
  const { bas, haut } = RAPPORTS_MONTEE[course.terrain];
  const entre = ({ min, max }: Plage) => {
    const [a, b] = [formaterTemps(min), formaterTemps(max)];
    return a === b ? a : remplir(t.entre, { min: a, max: b });
  };
  return (
    <section className="panel pile" aria-labelledby="strategie-titre">
      <h2 id="strategie-titre">{t.titre}</h2>
      <p>
        {remplir(t.resume, {
          km: formaterKm(course.distanceM, langue),
          temps: formaterTemps(course.tempsS),
          montee: formaterEntier(montee, langue),
          terrain: form.terrains[course.terrain],
        })}
      </p>
      {course.profil ? <ProfilParcours profil={course.profil} troncons={course.troncons} langue={langue} /> : null}
      <div className="table-wrap" tabIndex={0} role="region" aria-label={t.legende}>
        <table className="table table--dates">
          <caption className="visually-hidden">{t.legende}</caption>
          <thead>
            <tr>
              <th scope="col">{t.troncon}</th>
              <th scope="col">{t.allure}</th>
              <th scope="col">{t.cumul}</th>
            </tr>
          </thead>
          <tbody>
            {troncons.map(({ distanceM, monteeM, finM, allureSKm, cumulS }) => (
              <tr key={finM}>
                <th scope="row">
                  {remplir(t.ligne, { debut: formaterKm(finM - distanceM, langue), fin: formaterKm(finM, langue) })}
                  <br />
                  <span className="small">{`+${formaterEntier(monteeM, langue)}\u00a0m`}</span>
                </th>
                <td>{entre(allureSKm)}</td>
                <td>{entre(cumulS)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {montee > 0 ? (
        <>
          <p>{remplir(t.plat, { allure: entre(platSKm) })}</p>
          <p>{remplir(t.rapport, { bas: formaterDecimal(bas, langue), haut: formaterDecimal(haut, langue) })}</p>
        </>
      ) : null}
      <p>{t.limitesTitre}</p>
      <ul>
        {t.limites.map((limite) => (
          <li key={limite}>{limite}</li>
        ))}
      </ul>
      <Explication
        titre={t.details}
        faits={[
          { nom: t.sourceNom, valeur: t.source[course.terrain] },
          { nom: t.methodeNom, valeur: t.methode },
          { nom: t.relectureNom, valeur: t.relecture },
        ]}
      />
    </section>
  );
}

/** Après la course : le prévu à côté du réalisé, tronçon par tronçon si la sortie le permet, sinon le total et pourquoi. */
export function PrevuRealise({ comparaison, langue }: { comparaison: Comparaison; langue: Locale }) {
  const { resultat, fiche } = textesStrategie[langue];
  const t = fiche.realise;
  if (comparaison === 'avant') return <p>{t.attente}</p>;
  if (comparaison === 'autreDistance') return <p>{t.autreDistance}</p>;
  const { totalS, ecartS, source, troncons, raison } = comparaison;
  const explication = raison === null ? null : t.raisons[raison];
  if (totalS === null || ecartS === null) return <p>{remplir(t.sansTemps, { raison: explication ?? '' })}</p>;
  const sens = ecartS === 0 ? t.ecart.aucun : ecartS > 0 ? t.ecart.plus : t.ecart.moins;
  const entre = ({ min, max }: Plage) => {
    const [a, b] = [formaterTemps(min), formaterTemps(max)];
    return a === b ? a : remplir(resultat.entre, { min: a, max: b });
  };
  return (
    <>
      <div className="table-wrap" tabIndex={0} role="region" aria-label={t.legende}>
        <table className="table table--dates">
          <caption className="visually-hidden">{t.legende}</caption>
          <thead>
            <tr>
              <th scope="col">{t.troncon}</th>
              <th scope="col">{t.prevu}</th>
              <th scope="col">{t.realise}</th>
            </tr>
          </thead>
          <tbody>
            {troncons?.map(({ finM, distanceM, prevuS, realiseS }) => (
              <tr key={finM}>
                <th scope="row">
                  {remplir(resultat.ligne, {
                    debut: formaterKm(finM - distanceM, langue),
                    fin: formaterKm(finM, langue),
                  })}
                </th>
                <td>{entre(prevuS)}</td>
                <td>{formaterTemps(realiseS)}</td>
              </tr>
            ))}
            <tr>
              <th scope="row">{t.arrivee}</th>
              <td>{formaterTemps(totalS - ecartS)}</td>
              <td>{formaterTemps(totalS)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        {remplir(sens, { ecart: formaterTemps(Math.abs(ecartS)) })} {t.constat}
      </p>
      <p>
        {explication ? `${remplir(t.totalSeul, { raison: explication })} ` : null}
        {troncons && source === 'saisie' ? t.deuxSources : t.source[source]}
        {troncons ? ` ${t.mesure}` : null}
      </p>
    </>
  );
}

/** Le calcul se demande par l'adresse de la page : rien ne s'enregistre, et le lien gardé redonne la même saisie. */
export function FormulaireStrategie({
  champs,
  erreurs,
  langue,
}: {
  champs: Readonly<Record<string, string | undefined>>;
  erreurs: Readonly<Record<string, RefusStrategie>>;
  langue: Locale;
}) {
  const { form: t, refus } = textesStrategie[langue];
  const champ = (nom: string, label: string) => {
    const erreur = erreurs[nom];
    return {
      id: `strategie-${nom}`,
      nom,
      label,
      defaut: champs[nom],
      erreur: erreur && remplir(refus[erreur], { max: erreur === 'pente' ? PENTE_MAX_PCT : VITESSE_MAX_KMH }),
    };
  };
  return (
    <form method="get" action="#resultat" className="form" noValidate>
      <div className="champs-cote-a-cote">
        <ChampTexte
          {...champ('distance', t.distance)}
          indice={t.distanceIndice}
          inputMode="decimal"
          autoComplete="off"
          requis
        />
        <ChampTexte {...champ('temps', t.temps)} indice={t.tempsIndice} autoComplete="off" requis />
      </div>
      <ChampChoix
        {...champ('terrain', t.terrain)}
        requis
        options={[
          { valeur: '', libelle: t.choisir },
          ...TERRAINS_STRATEGIE.map((terrain) => ({ valeur: terrain, libelle: t.terrains[terrain] })),
        ]}
      />
      <h3>{t.tronconsTitre}</h3>
      <p>{remplir(t.tronconsAide, { max: TRONCONS_MAX })}</p>
      <ImportParcours />
      <input type="hidden" name="profil" defaultValue={champs.profil ?? ''} />
      {LIGNES_STRATEGIE.map((n) => (
        <div className="champs-cote-a-cote" key={n}>
          <ChampTexte {...champ(`fin${n}`, remplir(t.fin, { n }))} inputMode="decimal" autoComplete="off" />
          <ChampTexte {...champ(`montee${n}`, remplir(t.montee, { n }))} inputMode="numeric" autoComplete="off" />
        </div>
      ))}
      <ChampTexte {...champ(MONTEE_ARRIVEE, t.monteeArrivee)} inputMode="numeric" autoComplete="off" requis />
      <button type="submit" className="btn btn--primary">
        {t.calculer}
      </button>
      <p className="small">{t.adresse}</p>
    </form>
  );
}
