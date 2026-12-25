import type { RoleClub } from '@/lib/domain/clubs';
import type { Locale } from '@/lib/i18n/locales';
import { textesClubs } from '@/lib/i18n/textes/clubs';

/** Rôle d'une personne dans un club ; « Responsable » pour celle à qui le club appartient. */
export function libelleRole(membre: { role: RoleClub; estCreateur: boolean }, langue: Locale): string {
  const t = textesClubs[langue];
  return membre.estCreateur ? t.responsable : t.roles[membre.role];
}
