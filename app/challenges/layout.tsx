import type { ReactNode } from 'react';
import { MiseEnPageMembre } from '@/components/espace/MiseEnPageMembre';

/** Challenges : la page publique pour un visiteur, avec le menu des membres pour une personne connectée. */
export default function LayoutChallenges({ children }: { children: ReactNode }) {
  return <MiseEnPageMembre publique>{children}</MiseEnPageMembre>;
}
