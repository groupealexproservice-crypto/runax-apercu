'use client';

import { useActionState } from 'react';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { useLangue } from '@/components/i18n/Langue';
import { VoletDeGeste } from '@/components/ui/GesteConfirme';
import { actionAnnulerSortie, actionSupprimerSortie } from '@/lib/actions/sorties-club';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import { textesSocial } from '@/lib/i18n/textes/social';

/**
 * Annuler une sortie à venir ; annulée ou passée, la supprimer. Les deux volets partagent une place : la réponse d'une
 * annulation reste lisible quand le second remplace le premier, et il s'ouvre toujours fermé.
 */
export function GestesDeSortie({ evenementId, aVenir }: { evenementId: string; aVenir: boolean }) {
  const [annulee, annuler, annulation] = useActionState(actionAnnulerSortie, {});
  const [supprimee, supprimer, suppression] = useActionState(actionSupprimerSortie, {});
  const langue = useLangue();
  const t = textesClubs[langue].sortie;
  return (
    <>
      <ReponseDeListe etat={annulee} />
      {aVenir ? (
        <VoletDeGeste
          key="annuler"
          envoyer={annuler}
          enCours={annulation}
          champs={{ evenementId }}
          titre={t.annuler}
          avertissement={t.annulerTexte}
          bouton={t.annuler}
        />
      ) : (
        <VoletDeGeste
          key="supprimer"
          envoyer={supprimer}
          enCours={suppression}
          etat={supprimee}
          champs={{ evenementId }}
          titre={t.supprimer}
          avertissement={t.supprimerTexte}
          bouton={textesSocial[langue].supprimerBouton}
        />
      )}
    </>
  );
}
