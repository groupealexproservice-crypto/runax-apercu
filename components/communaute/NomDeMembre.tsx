import { Lien } from '@/components/i18n/Langue';

/** Nom d'un membre : un lien vers son profil s'il s'ouvre à qui lit la page, sinon son pseudo seul. */
export function NomDeMembre({ pseudo, profilOuvert }: { pseudo: string; profilOuvert: boolean }) {
  if (!profilOuvert) return <span>{pseudo}</span>;
  return <Lien href={`/communaute/membres/${encodeURIComponent(pseudo)}`}>{pseudo}</Lien>;
}
