import type { ReactNode } from 'react';
import type { CleEspaceMembre } from '@/lib/navigation-membre';

const ICONES: Record<CleEspaceMembre | 'plus', ReactNode> = {
  aujourdhui: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </>
  ),
  entrainement: (
    <>
      <rect x="5" y="4" width="14" height="16" rx="2" />
      <path d="M8 9h8M8 13h8M8 17h5" />
    </>
  ),
  activites: <path d="M4 16l5-6 4 4 7-8" />,
  analyse: <path d="M5 19V9M12 19V5M19 19v-7" />,
  communaute: (
    <path d="M7 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM17 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 20v-3a5 5 0 0 1 10 0v3M12 20v-3a5 5 0 0 1 10 0v3" />
  ),
  plus: <path d="M5 7h14M5 12h14M5 17h14" />,
};

/** Le trait d'un espace des membres, ou de « Plus ». Un décor : le nom est écrit à côté. */
export function Icone({ de }: { de: keyof typeof ICONES }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      {ICONES[de]}
    </svg>
  );
}
