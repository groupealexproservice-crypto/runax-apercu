'use client';

import { useActionState, useId } from 'react';
import { ChampCase, ChampChoix, ChampZone, MessageForm } from '@/components/ui/Champs';
import { appliquerDecision } from '@/lib/actions/administration';
import { EXPLICATION_MAX, REGLES_COMMUNAUTE } from '@/lib/domain/moderation';
import type { DecisionSignalement } from '@/lib/serveur/communaute';
import type { LangueCourriel } from '@/lib/serveur/modele';
import { IndicePourAuteur } from './IndicePourAuteur';

const LIBELLES: Record<DecisionSignalement, string> = {
  masquer: 'Masquer le contenu',
  retablir: 'Rétablir le contenu',
  classer: 'Classer sans suite',
};

/**
 * Décisions de l'équipe sur un signalement. Le bouton cliqué transmet sa décision. Masquer exige la règle enfreinte
 * et l'explication que l'auteur lira dans Mon espace (exposé des motifs, conformité C2).
 *
 * Profil signalé (`profil`) : « masquer » devient « Appliquer les mesures » et demande, en plus, au moins une mesure :
 * remplacer le pseudo par un pseudo neutre, retirer la présentation (proposé seulement si le profil en a une).
 *
 * `langueAuteur` : langue des courriels de la personne visée, pour écrire l'explication dans une langue qu'elle comprend.
 */
export function FormulaireDecision({
  signalementId,
  decisions,
  profil,
  langueAuteur,
}: {
  signalementId: string;
  decisions: readonly DecisionSignalement[];
  profil?: { presentation: boolean };
  langueAuteur: LangueCourriel;
}) {
  const [etat, action, enCours] = useActionState(appliquerDecision, {});
  const id = useId();
  const e = etat.erreurs ?? {};
  const avecMotifs = decisions.includes('masquer') && !etat.reussi;
  const pour = profil ? 'pour une mesure' : 'pour masquer';
  const erreurMesures = e.mesures;

  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="signalementId" value={signalementId} />
      {profil ? <input type="hidden" name="profil" value="1" /> : null}
      <MessageForm etat={etat} id={`${id}-message`} />
      {avecMotifs && profil ? (
        <fieldset
          className="field"
          style={{ border: 0, margin: 0, padding: 0 }}
          aria-describedby={erreurMesures ? `${id}-mesures-indice ${id}-mesures-erreur` : `${id}-mesures-indice`}
        >
          <legend style={{ fontWeight: 700, marginBottom: 8 }}>Mesures sur le profil (au moins une)</legend>
          <p id={`${id}-mesures-indice`} className="field__hint">
            Le profil reste en ligne. La personne peut choisir aussitôt un autre pseudo ou une autre présentation ; le
            pseudo retiré ne peut plus être pris tant que la décision est en vigueur.
          </p>
          {erreurMesures ? (
            <p id={`${id}-mesures-erreur`} className="field__error">
              {erreurMesures}
            </p>
          ) : null}
          <ChampCase
            id={`${id}-pseudo`}
            nom="pseudo"
            label="Remplacer le pseudo par un pseudo neutre"
            defaut={etat.valeurs?.pseudo === 'on'}
          />
          {profil.presentation ? (
            <ChampCase
              id={`${id}-presentation`}
              nom="presentation"
              label="Retirer la présentation"
              defaut={etat.valeurs?.presentation === 'on'}
            />
          ) : (
            <p className="small">Ce profil n’a pas de présentation.</p>
          )}
        </fieldset>
      ) : null}
      {avecMotifs ? (
        <>
          <ChampChoix
            id={`${id}-regle`}
            nom="regle"
            label={`Règle enfreinte (${pour})`}
            defaut={etat.valeurs?.regle ?? ''}
            erreur={e.regle}
            options={[
              { valeur: '', libelle: 'Choisissez la règle enfreinte' },
              ...REGLES_COMMUNAUTE.map((r) => ({ valeur: r.id, libelle: r.libelle })),
            ]}
          />
          <ChampZone
            id={`${id}-explication`}
            nom="explication"
            label={`Explication pour l’auteur (${pour})`}
            indice={
              <IndicePourAuteur
                texte={
                  profil
                    ? 'La personne lit ce texte avec la règle citée et peut contester. Décrivez ce qui pose problème dans le pseudo ou la présentation, sans nommer la personne qui a signalé.'
                    : 'L’auteur lit ce texte avec la règle citée et peut contester. Décrivez ce qui pose problème dans ce contenu, sans nommer la personne qui a signalé.'
                }
                langue={langueAuteur}
              />
            }
            lang={langueAuteur === 'en' ? 'en' : undefined}
            defaut={etat.valeurs?.explication ?? ''}
            erreur={e.explication}
            maxLength={EXPLICATION_MAX}
            rows={3}
          />
        </>
      ) : null}
      {etat.reussi ? null : (
        <div className="btn-row">
          {decisions.map((d) => (
            <button
              key={d}
              type="submit"
              name="decision"
              value={d}
              className={`btn btn--sm ${d === 'masquer' ? 'btn--primary' : 'btn--ghost'}`}
              disabled={enCours}
            >
              {profil && d === 'masquer' ? 'Appliquer les mesures' : LIBELLES[d]}
            </button>
          ))}
        </div>
      )}
    </form>
  );
}
