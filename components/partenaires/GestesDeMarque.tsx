'use client';

import { useActionState } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { useFormulaire } from '@/components/ui/Formulaire';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { confirmerDisponibilite, enregistrerUtilisations } from '@/lib/actions/partenaires';
import { textesPartenaires } from '@/lib/i18n/textes/partenaires';

/** La marque dit qu'un lot ou un code est disponible, ou revient dessus. */
export function Confirmation({
  type,
  id,
  titre,
  confirme,
}: {
  type: 'lot' | 'avantage';
  id: string;
  titre: string;
  confirme: boolean;
}) {
  const [etat, envoyer, enCours] = useActionState(confirmerDisponibilite, {});
  const t = textesPartenaires[useLangue()].espace.confirmation;
  const libelle = confirme ? t.retirer : t.confirmer;
  return (
    <div>
      <form action={envoyer}>
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="id" value={id} />
        <button
          className={`btn btn--sm ${confirme ? 'btn--ghost' : 'btn--primary'}`}
          type="submit"
          name="geste"
          value={confirme ? 'retirer' : 'confirmer'}
          disabled={enCours}
          aria-label={`${libelle} (${titre})`}
        >
          {libelle}
        </button>
      </form>
      <ReponseDeListe etat={etat} />
    </div>
  );
}

/** Nombre d'utilisations d'un code, que seule la marque connaît. */
export function Utilisations({ avantageId, titre, nombre }: { avantageId: string; titre: string; nombre: string }) {
  const {
    cadre: { etat, envoyer, enCours, id },
    v,
    e,
  } = useFormulaire(enregistrerUtilisations, { utilisations: nombre });
  const textes = textesPartenaires[useLangue()].espace;
  return (
    <form action={envoyer} className="form utilisations" noValidate>
      <input type="hidden" name="avantageId" value={avantageId} />
      <ChampTexte
        id={`${id}-utilisations`}
        nom="utilisations"
        label={textes.codes.utilisations}
        indice={textes.codes.note}
        inputMode="numeric"
        defaut={v.utilisations}
        erreur={e.utilisations}
      />
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button
          className="btn btn--ghost btn--sm"
          type="submit"
          disabled={enCours}
          aria-label={`${textes.enregistrer} (${titre})`}
        >
          {textes.enregistrer}
        </button>
      </div>
    </form>
  );
}
