import type { ReactNode } from 'react';
import { MiseEnPageMembre } from '@/components/espace/MiseEnPageMembre';

/** Clubs : la page publique pour un visiteur, avec le menu des membres pour une personne connectée. */
export default function LayoutClubs({ children }: { children: ReactNode }) {
  return <MiseEnPageMembre publique>{children}</MiseEnPageMembre>;
}
