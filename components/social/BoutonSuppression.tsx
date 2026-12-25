'use client';

import { useLangue } from '@/components/i18n/Langue';
import { GesteConfirme } from '@/components/ui/GesteConfirme';
import type { EtatForm } from '@/lib/actions/formulaire';
import { textesSocial } from '@/lib/i18n/textes/social';

/** Suppression par la personne qui a créé le contenu, en deux gestes comme pour une sortie ou un plan. */
export function BoutonSuppression({
  action,
  champ,
  id,
  titre,
  avertissement,
}: {
  action: (etat: EtatForm, formData: FormData) => Promise<EtatForm>;
  champ: 'clubId' | 'challengeId' | 'evenementId';
  id: string;
  titre: string;
  avertissement: string;
}) {
  return (
    <GesteConfirme
      action={action}
      champs={{ [champ]: id }}
      titre={titre}
      avertissement={avertissement}
      bouton={textesSocial[useLangue()].supprimerBouton}
    />
  );
}
