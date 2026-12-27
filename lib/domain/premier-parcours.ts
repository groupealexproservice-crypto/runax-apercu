/** Orientation locale de Mon espace : les trois indicateurs reflètent uniquement des enregistrements existants. */
export interface EnregistrementsPremierParcours {
  profil: boolean;
  sortie: boolean;
  plan: boolean;
}

export type EtapePremierParcours = 'profil' | 'sortie' | 'plan-facultatif' | 'termine';

/** Le plan est facultatif : son absence n'empêche jamais l'utilisation normale du journal. */
export function etapePremierParcours(enregistrements: EnregistrementsPremierParcours): EtapePremierParcours {
  if (!enregistrements.profil) return 'profil';
  if (!enregistrements.sortie) return 'sortie';
  return enregistrements.plan ? 'termine' : 'plan-facultatif';
}
