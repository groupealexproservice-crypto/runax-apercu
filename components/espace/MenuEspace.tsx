'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LIENS = [
  { href: '/mon-espace', label: 'Tableau de bord' },
  { href: '/mon-espace/sorties', label: 'Mon journal' },
  { href: '/mon-espace/sorties/nouvelle', label: 'Nouvelle sortie' },
  { href: '/mon-espace/performance', label: 'Performance' },
  { href: '/mon-espace/pilotage', label: 'Poste de pilotage' },
  { href: '/mon-espace/academie', label: 'Académie' },
  { href: '/mon-espace/profil', label: 'Mon profil' },
  { href: '/mon-espace/connexions', label: 'Connexions' },
  { href: '/mon-espace/confidentialite', label: 'Confidentialité' },
  { href: '/mon-espace/moderation', label: 'Modération' },
  { href: '/mon-espace/securite', label: 'Sécurité' },
  { href: '/communaute', label: 'Communauté' },
];

export function MenuEspace() {
  const chemin = usePathname();
  return (
    <nav aria-label="Mon espace" className="menu-espace">
      <ul>
        {LIENS.map((lien) => (
          <li key={lien.href}>
            <Link href={lien.href} aria-current={chemin === lien.href ? 'page' : undefined}>
              {lien.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
