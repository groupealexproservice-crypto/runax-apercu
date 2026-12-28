import type { ReactNode } from 'react';
import { MiseEnPageMembre } from '@/components/espace/MiseEnPageMembre';

/** Espace membre : menu commun aux pages. Chaque page vérifie elle-même la session : cette mise en page ne filtre rien. */
export default function LayoutEspace({ children }: { children: ReactNode }) {
  return <MiseEnPageMembre>{children}</MiseEnPageMembre>;
}
