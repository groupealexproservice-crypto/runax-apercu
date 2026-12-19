'use client';

import { useActionState, useId } from 'react';
import { ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import { enregistrerProgrammeCoach } from '@/lib/actions/coaching';

/**
 * Création d'un programme (brouillon) ou modification d'un programme existant. Le texte est libre :
 * il ne contient ni allure confirmée ni avis médical.
 *
 * Une modification transmet la version lue avec la page (`version`, date de modification du programme) : si le
 * programme a changé entre-temps, le serveur refuse au lieu d'écraser la version la plus récente.
 */
export function FormulaireProgramme({
  affectationId,
  programme,
}: {
  affectationId: string;
  programme?: { id: string; titre: string; contenu: string; version: string };
}) {
  const [etat, action, enCours] = useActionState(enregistrerProgrammeCoach, {});
  const id = useId();

  return (
    <form action={action} className="form">
      <input type="hidden" name="affectationId" value={affectationId} />
      {programme ? (
        <>
          <input type="hidden" name="programmeId" value={programme.id} />
          <input type="hidden" name="versionLue" value={programme.version} />
        </>
      ) : null}
      <ChampTexte
        id={`${id}-titre`}
        nom="titre"
        label="Titre du programme"
        requis
        maxLength={120}
        autoComplete="off"
        defaut={etat.valeurs?.titre ?? programme?.titre}
      />
      <ChampZone
        id={`${id}-contenu`}
        nom="contenu"
        label="Contenu"
        requis
        rows={10}
        maxLength={4000}
        indice="Texte libre : séances, consignes, durées. Il ne remplace pas un avis médical."
        defaut={etat.valeurs?.contenu ?? programme?.contenu}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary btn--sm" disabled={enCours}>
          {programme ? 'Enregistrer les modifications' : 'Créer le brouillon'}
        </button>
      </div>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}
