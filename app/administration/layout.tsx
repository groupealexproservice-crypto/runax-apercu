import type { ReactNode } from 'react';
import { MiseEnPageMembre } from '@/components/espace/MiseEnPageMembre';

/** Administration : le même rail que l’espace membre, pour une navigation latérale cohérente à l’ordinateur. */
export default function LayoutAdministration({ children }: { children: ReactNode }) {
  return <MiseEnPageMembre>{children}</MiseEnPageMembre>;
}
