'use client';

import { useActionState, useId } from 'react';
import { Lien, useLangue } from '@/components/i18n/Langue';
import { ChampChoix, MessageForm } from '@/components/ui/Champs';
import { VoletDeGeste } from '@/components/ui/GesteConfirme';
import { adopterMaReference, effacerMesReferences } from '@/lib/actions/plans';
import { formaterKm } from '@/lib/domain/formats';
import type { PerformanceDatee, ReferenceDuCompte } from '@/lib/domain/references-allure';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue, formaterJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesSeances } from '@/lib/i18n/textes/seances';

/** Les marques d'une performance : distance, temps et jour. */
export function marquesDe({ distanceM, dureeS, date }: PerformanceDatee, langue: Locale) {
  return {
    km: formaterKm(distanceM, langue),
    duree: formaterTemps(dureeS),
    date: formaterDateLongue(date, langue),
  };
}

/**
 * L'allure de référence : celle en vigueur et d'où elle vient, ce que le journal propose, le choix de la personne et
 * l'historique. Rien ne s'applique sans son geste.
 */
export function ReferenceAllure({ planId, reference }: { planId: string; reference: ReferenceDuCompte }) {
  const [etat, adopter, enCours] = useActionState(adopterMaReference, {});
  const [efface, effacer, effacement] = useActionState(effacerMesReferences, {});
  const id = useId();
  const langue = useLangue();
  const t = textesSeances[langue].reference;
  const { vu, enVigueur, attente, choix, plusRapide, coach, historique } = reference;
  const jour = (instant: string) => formaterJour(instant, langue);
  return (
    <>
      {enVigueur ? (
        <p>
          {remplir(t.enVigueur, {
            ...marquesDe(enVigueur, langue),
            choisie: jour(enVigueur.decideeLe ?? enVigueur.demandeeLe),
          })}{' '}
          {enVigueur.sortieId === null ? (
            t.effacee
          ) : (
            <Lien href={`/mon-espace/journal/${enVigueur.sortieId}`}>{t.voir}</Lien>
          )}
        </p>
      ) : (
        <p>{choix.length === 0 ? t.journalVide : t.aChoisir}</p>
      )}
      {attente ? (
        <p className="callout">
          {remplir(t.attente, { ...marquesDe(attente, langue), demandee: jour(attente.demandeeLe) })}{' '}
          {attente.suiviTermine ? t.attenteSansCoach : null}
        </p>
      ) : plusRapide ? (
        <p className="callout">{remplir(t.plusRapide, marquesDe(plusRapide, langue))}</p>
      ) : null}
      <MessageForm etat={etat.message ? etat : efface} id={`${id}-message`} />
      {choix.length === 0 ? null : (
        <form action={adopter} className="form">
          <input type="hidden" name="planId" value={planId} />
          <input type="hidden" name="vu" value={vu} />
          <ChampChoix
            id={`${id}-source`}
            nom="source"
            label={t.choix}
            indice={t.choixIndice}
            options={choix.map((sortie) => ({
              valeur: `sortie:${sortie.sortieId}`,
              libelle: remplir(t.option, { ...marquesDe(sortie, langue), titre: sortie.titre }),
            }))}
            defaut={etat.valeurs?.source ?? `sortie:${choix[0]?.sortieId ?? ''}`}
            requis
          />
          {coach && enVigueur ? <p className="field__hint">{t.coachVerra}</p> : null}
          <div className="btn-row">
            <button className="btn btn--ghost" type="submit" disabled={enCours}>
              {t.adopter}
            </button>
          </div>
        </form>
      )}
      {historique.length === 0 ? null : (
        <details className="signalement">
          <summary>{t.historique}</summary>
          <ul className="liste-simple">
            {historique.map((ligne) => (
              <li key={ligne.id}>
                {remplir(t.version, { ...marquesDe(ligne, langue), n: ligne.version, statut: t.statuts[ligne.statut] })}
                {ligne.statut === 'remplacee' || ligne.statut === 'refusee' ? (
                  <form action={adopter} className="btn-row">
                    <input type="hidden" name="planId" value={planId} />
                    <input type="hidden" name="vu" value={vu} />
                    <input type="hidden" name="source" value={`version:${ligne.id}`} />
                    <button className="btn btn--ghost" type="submit" disabled={enCours}>
                      {remplir(t.reprendre, { n: ligne.version })}
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
          <VoletDeGeste
            envoyer={effacer}
            enCours={effacement}
            etat={efface.reussi ? {} : efface}
            champs={{ planId }}
            titre={t.effacer}
            avertissement={t.effacerTexte}
            bouton={t.effacerBouton}
          />
        </details>
      )}
    </>
  );
}
