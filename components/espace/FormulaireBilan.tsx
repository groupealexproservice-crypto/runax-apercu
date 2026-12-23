'use client';

import { useActionState, useId } from 'react';
import { useLangue, useT } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import { enregistrerBilan } from '@/lib/actions/recuperation';
import {
  NIVEAUX_FATIGUE,
  NIVEAUX_SOMMEIL,
  NOTE_BILAN_MAX,
  formaterDureeSommeil,
  type BilanRecuperation,
} from '@/lib/domain/recuperation';
import { remplir } from '@/lib/i18n/remplir';
import { textesEspace } from '@/lib/i18n/textes/espace';

/**
 * Bilan de récupération du jour, facultatif. `bilan` : celui déjà enregistré aujourd'hui ; le formulaire sert alors à
 * le corriger, dans un volet fermé. Le composant garde la même place dans la page : le message de réussite reste
 * affiché après l'enregistrement. Textes dans la langue de la page (lib/i18n/textes/espace.ts).
 */
export function FormulaireBilan({ bilan }: { bilan: BilanRecuperation | null }) {
  const [etat, action, enCours] = useActionState(enregistrerBilan, {});
  const id = useId();
  const langue = useLangue();
  const t = textesEspace[langue].tableau.bilan;
  const tr = useT();
  const e = etat.erreurs ?? {};
  const v = etat.valeurs;
  const choix = (niveaux: readonly string[]) => [
    { valeur: '', libelle: t.sansReponse },
    ...niveaux.map((niveau, index) => ({ valeur: String(index + 1), libelle: `${index + 1} · ${niveau}` })),
  ];
  const nombre = (valeur: number | null | undefined) => (valeur === null || valeur === undefined ? '' : String(valeur));
  const duree = bilan?.sommeilMin ?? null;

  const formulaire = (
    <form action={action} className="form" noValidate>
      <ChampChoix
        id={`${id}-fatigue`}
        nom="fatigue"
        label={t.fatigue}
        options={choix(NIVEAUX_FATIGUE[langue])}
        defaut={v?.fatigue ?? nombre(bilan?.fatigue)}
        erreur={e.fatigue}
      />
      <ChampChoix
        id={`${id}-qualite`}
        nom="qualite"
        label={t.qualite}
        options={choix(NIVEAUX_SOMMEIL[langue])}
        defaut={v?.qualite ?? nombre(bilan?.qualiteSommeil)}
        erreur={e.qualite}
      />
      <ChampTexte
        id={`${id}-sommeil`}
        nom="sommeil"
        label={t.duree}
        indice={t.dureeIndice}
        autoComplete="off"
        maxLength={20}
        defaut={v?.sommeil ?? (duree === null ? '' : formaterDureeSommeil(duree, langue))}
        erreur={e.sommeil}
      />
      <ChampZone
        id={`${id}-note`}
        nom="note"
        label={t.note}
        indice={remplir(t.noteIndice, { max: NOTE_BILAN_MAX })}
        rows={3}
        maxLength={NOTE_BILAN_MAX}
        defaut={v?.note ?? bilan?.note ?? ''}
        erreur={e.note}
      />
      <div className="btn-row">
        <button className="btn btn--primary" type="submit" disabled={enCours}>
          {enCours ? tr('run.form.saving') : t.bouton}
        </button>
      </div>
    </form>
  );

  return (
    <>
      <MessageForm etat={etat} id={`${id}-message`} />
      {bilan ? (
        <details className="signalement">
          <summary>{t.corriger}</summary>
          {formulaire}
        </details>
      ) : (
        formulaire
      )}
    </>
  );
}
