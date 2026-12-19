'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

const ONGLETS: { href: string; label: string; actif: (chemin: string) => boolean; icone: ReactNode }[] = [
  {
    href: '/mon-espace',
    label: 'Aujourd’hui',
    actif: (chemin) => chemin === '/mon-espace',
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M12 8v4l3 2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    href: '/mon-espace/sorties',
    label: 'Activités',
    actif: (chemin) => chemin.startsWith('/mon-espace/sorties') || chemin.startsWith('/outils/import'),
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 16l5-6 4 4 7-8" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    href: '/mon-espace/performance',
    label: 'Perf',
    actif: (chemin) => chemin.startsWith('/mon-espace/performance') || chemin.startsWith('/mon-espace/pilotage'),
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 19V9M12 19V5M19 19v-7" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    href: '/mon-espace/coaching',
    label: 'Plan',
    actif: (chemin) => chemin.startsWith('/mon-espace/coaching') || chemin.startsWith('/mon-espace/plans'),
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="5" y="4" width="14" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 9h8M8 13h8M8 17h5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    href: '/mon-espace/messages',
    label: 'Coach',
    actif: (chemin) => chemin.startsWith('/mon-espace/messages') || chemin.startsWith('/mon-espace/coach'),
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 6h14v9H8l-3 3V6z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
  },
];

const PLUS = [
  { href: '/mon-espace/pilotage', label: 'Poste de pilotage' },
  { href: '/mon-espace/plans', label: 'Plans enregistrés' },
  { href: '/mon-espace/sorties/direct', label: 'Chronomètre et suivi' },
  { href: '/communaute/clubs', label: 'Clubs' },
  { href: '/mon-espace/academie', label: 'Académie' },
  { href: '/mon-espace/profil', label: 'Profil' },
  { href: '/mon-espace/onboarding', label: 'Profil de coureur' },
  { href: '/mon-espace/connexions', label: 'Connexions' },
  { href: '/mon-espace/confidentialite', label: 'Confidentialité' },
  { href: '/mon-espace/moderation', label: 'Modération' },
  { href: '/mon-espace/securite', label: 'Sécurité' },
  { href: '/communaute', label: 'Communauté' },
];

export function MenuEspace({ coach }: { coach: boolean }) {
  const chemin = usePathname();
  const plus = coach ? [{ href: '/mon-espace/coach', label: 'Espace coach' }, ...PLUS] : PLUS;
  return (
    <nav aria-label="Mon espace" className="menu-espace">
      <ul>
        {ONGLETS.map((onglet) => (
          <li key={onglet.href}>
            <Link href={onglet.href} aria-current={onglet.actif(chemin) ? 'page' : undefined}>
              {onglet.icone}
              {onglet.label}
            </Link>
          </li>
        ))}
      </ul>
      <details className="menu-plus" open>
        <summary>Plus</summary>
        <ul>
          {plus.map((lien) => (
            <li key={lien.href}>
              <Link href={lien.href} aria-current={chemin === lien.href ? 'page' : undefined}>
                {lien.label}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
