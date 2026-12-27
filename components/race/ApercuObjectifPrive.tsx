'use client';

import { useId, useState } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { DISTANCES_CALCUL, libelleDistance } from '@/lib/domain/riegel';
import { formaterTemps } from '@/lib/domain/temps';
import { intlLocale } from '@/lib/i18n/locales';
import { DISTANCES_OBJECTIF_IDS, type ResultatObjectif } from '@/lib/race-strategy/objectifs';
import { objectifDepuisSaisie, saisieObjectifVierge, type SaisieObjectif } from '@/lib/race-strategy/saisie-objectifs';

const T = {
  fr: {
    titre: 'Aperçu de passages — essai fictif',
    note: 'Uniquement un objectif déclaré par vous. Aucun plan appliqué, aucune sauvegarde, prédiction de forme ni promesse de chrono.',
    distance: 'Distance choisie',
    duree: 'Durée objectif déclarée',
    exemple: 'Exemple fictif : 40:00, 1:30:00 ou 2400 (secondes).',
    pas: 'Taille du segment (m)',
    pasAide: 'Entier de 100 à 5 000 m. Dernière fraction exacte.',
    profil: 'Répartition choisie',
    regulier: 'Régulière',
    progressif: 'Variation progressive',
    decalage: 'Variation choisie (%)',
    decalageAide: 'Entier de −20 à +20. Positif : départ plus lent ; négatif : inverse. Zéro : régulier.',
    calculer: 'Calculer les passages',
    effacer: 'Effacer l’aperçu',
    vide: 'Aucun résultat calculé.',
    total: 'Total de l’objectif déclaré',
    noteAllure: 'Allures arithmétiques arrondies pour affichage, pas des allures recommandées.',
  },
  en: {
    titre: 'Split preview — fictional trial',
    note: 'Only a goal you declare. No applied plan, saving, fitness prediction or promised finish time.',
    distance: 'Chosen distance',
    duree: 'Declared goal duration',
    exemple: 'Fictional example: 40:00, 1:30:00 or 2400 (seconds).',
    pas: 'Segment length (m)',
    pasAide: 'Whole number from 100 to 5,000 m. Exact final partial segment.',
    profil: 'Chosen distribution',
    regulier: 'Even',
    progressif: 'Progressive variation',
    decalage: 'Chosen variation (%)',
    decalageAide: 'Whole number from −20 to +20. Positive: slower start; negative: reverse. Zero: even.',
    calculer: 'Calculate splits',
    effacer: 'Clear preview',
    vide: 'No calculated result.',
    total: 'Declared goal total',
    noteAllure: 'Arithmetic paces rounded for display, not recommended paces.',
  },
} as const;

/** État purement local et éphémère. Pas de formulaire envoyé, serveur/action/API ou stockage navigateur. */
export function ApercuObjectifPrive() {
  const langue = useLangue();
  const t = T[langue];
  const id = useId();
  const [saisie, setSaisie] = useState(saisieObjectifVierge);
  const [resultat, setResultat] = useState<ResultatObjectif | null>(null);
  const erreur = resultat?.statut === 'invalide' ? resultat : null;
  const calcul = resultat?.statut === 'calcule' ? resultat : null;
  const numero = new Intl.NumberFormat(intlLocale[langue], { maximumFractionDigits: 1 });
  const allure = new Intl.NumberFormat(intlLocale[langue], { maximumFractionDigits: 2 });
  const distances = DISTANCES_CALCUL.filter((d) => (DISTANCES_OBJECTIF_IDS as readonly string[]).includes(d.id));

  function modifier(champ: keyof SaisieObjectif, valeur: string) {
    setSaisie((avant) => ({
      ...avant,
      [champ]: valeur,
      ...(champ === 'profil' ? { decalage: '' } : {}),
    }));
    // Un ancien tableau ne doit jamais passer pour le résultat d'une nouvelle saisie.
    setResultat(null);
  }
  const erreurId = `${id}-erreur`;
  const descrit = (aide: string, invalide: boolean) => `${id}-${aide}${invalide ? ` ${erreurId}` : ''}`;

  return (
    <section className="outil" aria-labelledby={`${id}-titre`} data-testid="race-apercu-essai">
      <h2 id={`${id}-titre`}>{t.titre}</h2>
      <p>{t.note}</p>
      <div className="outil__grille">
        <label className="field">
          <span>{t.distance}</span>
          <select
            className="select"
            value={saisie.distanceId}
            onChange={(e) => modifier('distanceId', e.target.value)}
            aria-invalid={erreur?.motif === 'distance'}
            aria-describedby={erreur?.motif === 'distance' ? erreurId : undefined}
          >
            {distances.map((d) => (
              <option key={d.id} value={d.id}>
                {libelleDistance(d, langue)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t.duree}</span>
          <input
            className="input"
            type="text"
            inputMode="text"
            autoComplete="off"
            value={saisie.duree}
            onChange={(e) => modifier('duree', e.target.value)}
            aria-invalid={erreur?.motif === 'duree' || erreur?.motif === 'arrondi'}
            aria-describedby={descrit('exemple', erreur?.motif === 'duree' || erreur?.motif === 'arrondi')}
          />
          <small className="field__hint" id={`${id}-exemple`}>
            {t.exemple}
          </small>
        </label>
        <label className="field">
          <span>{t.pas}</span>
          <input
            className="input"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={saisie.pas}
            onChange={(e) => modifier('pas', e.target.value)}
            aria-invalid={erreur?.motif === 'pas'}
            aria-describedby={descrit('pas-aide', erreur?.motif === 'pas')}
          />
          <small className="field__hint" id={`${id}-pas-aide`}>
            {t.pasAide}
          </small>
        </label>
        <label className="field">
          <span>{t.profil}</span>
          <select
            className="select"
            value={saisie.profil}
            onChange={(e) => modifier('profil', e.target.value)}
            aria-invalid={erreur?.motif === 'profil'}
            aria-describedby={erreur?.motif === 'profil' ? erreurId : undefined}
          >
            <option value="regulier">{t.regulier}</option>
            <option value="progressif">{t.progressif}</option>
          </select>
        </label>
        {saisie.profil === 'progressif' ? (
          <label className="field">
            <span>{t.decalage}</span>
            <input
              className="input"
              type="text"
              inputMode="text"
              autoComplete="off"
              value={saisie.decalage}
              onChange={(e) => modifier('decalage', e.target.value)}
              aria-invalid={erreur?.motif === 'decalage'}
              aria-describedby={descrit('decalage-aide', erreur?.motif === 'decalage')}
            />
            <small className="field__hint" id={`${id}-decalage-aide`}>
              {t.decalageAide}
            </small>
          </label>
        ) : null}
      </div>
      <div className="outil__actions">
        <button
          className="btn btn--primary"
          type="button"
          onClick={() => setResultat(objectifDepuisSaisie(saisie, langue))}
        >
          {t.calculer}
        </button>
        <button
          className="btn btn--ghost"
          type="button"
          onClick={() => {
            setSaisie(saisieObjectifVierge());
            setResultat(null);
          }}
        >
          {t.effacer}
        </button>
      </div>
      {erreur ? (
        <p id={erreurId} className="form-status form-status--error" role="alert">
          {erreur.message}
        </p>
      ) : null}
      <p role="status" className="small">
        {calcul ? `${t.total} : ${calcul.libelles.distanceChoisie} · ${formaterTemps(calcul.objectifS)}` : t.vide}
      </p>
      {calcul ? (
        <>
          <p className="small">{calcul.libelles.avertissement}</p>
          <div className="table-wrap" role="region" aria-labelledby={`${id}-tableau`} tabIndex={0}>
            <table className="table">
              <caption id={`${id}-tableau`}>{calcul.libelles.titre}</caption>
              <thead>
                <tr>
                  <th scope="col">{calcul.libelles.segment}</th>
                  <th scope="col">{calcul.libelles.distance}</th>
                  <th scope="col">{calcul.libelles.duree}</th>
                  <th scope="col">{calcul.libelles.cumul}</th>
                  <th scope="col">{calcul.libelles.allure}</th>
                </tr>
              </thead>
              <tbody>
                {calcul.segments.map((s) => (
                  <tr key={s.rang}>
                    <td>{numero.format(s.distanceSegmentM)}</td>
                    <td>{numero.format(s.distanceCumuleeM)}</td>
                    <td>{numero.format(s.dureeSegmentS)}</td>
                    <td>{numero.format(s.tempsCumuleS)}</td>
                    <td>{allure.format(s.allureSegmentSKm)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">{t.noteAllure}</p>
        </>
      ) : null}
    </section>
  );
}
