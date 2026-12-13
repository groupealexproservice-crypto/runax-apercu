'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * Avis en haut de chaque page pour un compte qui n'a pas accepté la version en vigueur de la politique de
 * confidentialité. Absent de la page du nouvel accord elle-même.
 */
export function AvisPolitique() {
  const chemin = usePathname();
  if (chemin === '/compte/politique') return null;
  return (
    <div className="wrap">
      <p className="callout callout--warn">
        La politique de confidentialité a changé. Pour continuer à utiliser votre compte,{' '}
        <Link href={`/compte/politique?suite=${encodeURIComponent(chemin)}`}>lisez ce qui change et acceptez-la</Link>.
      </p>
    </div>
  );
}
