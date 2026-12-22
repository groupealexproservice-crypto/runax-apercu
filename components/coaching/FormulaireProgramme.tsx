'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import { enregistrerProgrammeCoach } from '@/lib/actions/coaching';
import { CONTENU_PROGRAMME_MAX, TITRE_PROGRAMME_MAX } from '@/lib/domain/coaching';
import { textesEspaceCoach } from '@/lib/i18n/textes/espace-coach';

/**
 * Création d'un programme (brouillon) ou modification d'un programme existant. Le texte est libre :
 * il ne contient ni allure confirmée ni avis médical. Les refus arrivent champ par champ, dans la langue de la page
 * (noValidate : les bulles du navigateur suivraient sa propre langue).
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
  const t = textesEspaceCoach[useLangue()].formulaire;
  const e = etat.erreurs ?? {};

  return (
    <form action={action} className="form" noValidate>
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
        label={t.titre}
        requis
        maxLength={TITRE_PROGRAMME_MAX}
        autoComplete="off"
        defaut={etat.valeurs?.titre ?? programme?.titre}
        erreur={e.titre}
      />
      <ChampZone
        id={`${id}-contenu`}
        nom="contenu"
        label={t.contenu}
        requis
        rows={10}
        maxLength={CONTENU_PROGRAMME_MAX}
        indice={t.indice}
        defaut={etat.valeurs?.contenu ?? programme?.contenu}
        erreur={e.contenu}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary btn--sm" disabled={enCours}>
          {programme ? t.enregistrer : t.creer}
        </button>
      </div>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}
