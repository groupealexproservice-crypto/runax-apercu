'use client';

import { useActionState, useId } from 'react';
import { ChampZone, MessageForm } from '@/components/ui/Champs';
import { repondreAContestation } from '@/lib/actions/administration';
import { REPONSE_MAX } from '@/lib/domain/moderation';
import type { LangueCourriel } from '@/lib/serveur/modele';
import { IndicePourAuteur } from './IndicePourAuteur';

/**
 * Réponse de l'équipe à une contestation : accepter (le contenu est rétabli ; pour un profil, ce qui a été retiré est
 * rendu) ou rejeter, avec une réponse écrite, dans une langue que la personne comprend (`langueAuteur`).
 */
export function FormulaireReponseContestation({
  decisionId,
  profil = false,
  langueAuteur,
}: {
  decisionId: string;
  profil?: boolean;
  langueAuteur: LangueCourriel;
}) {
  const [etat, action, enCours] = useActionState(repondreAContestation, {});
  const id = useId();
  const e = etat.erreurs ?? {};
  if (etat.reussi) return <MessageForm etat={etat} id={`${id}-message`} />;

  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="decisionId" value={decisionId} />
      <MessageForm etat={etat} id={`${id}-message`} />
      <fieldset
        className="field"
        style={{ border: 0, margin: 0, padding: 0 }}
        aria-describedby={e.choix ? `${id}-choix-erreur` : undefined}
      >
        <legend style={{ fontWeight: 700, marginBottom: 8 }}>Suite donnée à la contestation</legend>
        <div className="checks">
          <label className="check">
            <input type="radio" name="choix" value="accepter" defaultChecked={etat.valeurs?.choix === 'accepter'} />
            {profil
              ? 'Accepter : lever la décision et rendre ce qui a été retiré du profil'
              : 'Accepter : lever la décision et rétablir le contenu'}
          </label>
          <label className="check">
            <input type="radio" name="choix" value="rejeter" defaultChecked={etat.valeurs?.choix === 'rejeter'} />
            Rejeter : maintenir la décision
          </label>
        </div>
        {e.choix ? (
          <p id={`${id}-choix-erreur`} className="field__error">
            {e.choix}
          </p>
        ) : null}
      </fieldset>
      <ChampZone
        id={`${id}-reponse`}
        nom="reponse"
        label="Réponse à l’auteur"
        indice={
          <IndicePourAuteur
            texte="L’auteur lit cette réponse dans Mon espace. Expliquez ce qui a été réexaminé."
            langue={langueAuteur}
          />
        }
        lang={langueAuteur === 'en' ? 'en' : undefined}
        defaut={etat.valeurs?.reponse ?? ''}
        erreur={e.reponse}
        maxLength={REPONSE_MAX}
        rows={3}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary btn--sm" disabled={enCours}>
          {enCours ? 'Enregistrement…' : 'Enregistrer la réponse'}
        </button>
      </div>
    </form>
  );
}
