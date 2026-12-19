import type { ReactNode } from 'react';

type Variant = 'example' | 'confirm' | 'neutral' | 'solid';

/** Étiquette de vérité : « Exemple », « À confirmer », « Vidéo BENEX ATHLETIC à produire »… */
export function Badge({
  variant = 'neutral',
  children,
  className = '',
}: {
  variant?: Variant;
  children: ReactNode;
  className?: string;
}) {
  return <span className={`badge badge--${variant} ${className}`.trim()}>{children}</span>;
}
