'use client';

import type { ReactNode } from 'react';
import { Lien, useLangue, usePagePublique } from '@/components/i18n/Langue';
import { textesEspace } from '@/lib/i18n/textes/espace';

/** Les cinq onglets. `sections` : pages rangées sous l'onglet, avec toutes celles qui en dépendent. */
const ONGLETS: {
  href: string;
  cle: 'aujourdhui' | 'activites' | 'analyse' | 'entrainement' | 'communaute';
  sections: readonly string[];
  icone: ReactNode;
}[] = [
  {
    href: '/mon-espace',
    cle: 'aujourdhui',
    sections: [],
    icone: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v4l3 2" />
      </>
    ),
  },
  {
    href: '/mon-espace/plans',
    cle: 'entrainement',
    sections: [
      '/mon-espace/plans',
      '/mon-espace/calendrier',
      '/mon-espace/coaching',
      '/mon-espace/coach',
      '/mon-espace/messages',
    ],
    icone: (
      <>
        <rect x="5" y="4" width="14" height="16" rx="2" />
        <path d="M8 9h8M8 13h8M8 17h5" />
      </>
    ),
  },
  {
    href: '/mon-espace/sorties',
    cle: 'activites',
    sections: ['/mon-espace/sorties', '/mon-espace/equipement'],
    icone: <path d="M4 16l5-6 4 4 7-8" />,
  },
  {
    href: '/mon-espace/performance',
    cle: 'analyse',
    sections: ['/mon-espace/performance', '/mon-espace/intelligence', '/mon-espace/pilotage', '/mon-espace/recap'],
    icone: <path d="M5 19V9M12 19V5M19 19v-7" />,
  },
  {
    href: '/communaute',
    cle: 'communaute',
    sections: ['/communaute', '/clubs', '/challenges'],
    icone: (
      <path d="M7 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM17 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 20v-3a5 5 0 0 1 10 0v3M12 20v-3a5 5 0 0 1 10 0v3" />
    ),
  },
];

/** Les autres pages : dans le volet « Plus » sur un grand écran, en bas de page sur un petit. */
const AUTRES = [
  { href: '/mon-espace/sorties/nouvelle', cle: 'nouvelle' },
  { href: '/mon-espace/sorties/direct', cle: 'direct' },
  { href: '/mon-espace/recap', cle: 'recap' },
  { href: '/mon-espace/pilotage', cle: 'pilotage' },
  { href: '/mon-espace/intelligence', cle: 'intelligence' },
  { href: '/mon-espace/coaching', cle: 'suiviCoach' },
  { href: '/mon-espace/messages', cle: 'messages' },
  { href: '/mon-espace/calendrier', cle: 'calendrier' },
  { href: '/mon-espace/equipement', cle: 'equipement' },
  { href: '/mon-espace/academie', cle: 'academie' },
  { href: '/clubs', cle: 'clubs' },
  { href: '/mon-espace/notifications', cle: 'notifications' },
  { href: '/mon-espace/carriere', cle: 'carriere' },
  { href: '/mon-espace/profil', cle: 'profil' },
  { href: '/mon-espace/onboarding', cle: 'coureur' },
  { href: '/mon-espace/connexions', cle: 'connexions' },
  { href: '/mon-espace/confidentialite', cle: 'confidentialite' },
  { href: '/mon-espace/moderation', cle: 'moderation' },
  { href: '/mon-espace/securite', cle: 'securite' },
  { href: '/mon-espace/partenaire', cle: 'partenaire' },
] as const;

const navigationRunax = {
  fr: {
    entrainement: 'Plan',
    activites: 'Activités',
    analyse: 'Analyse',
    suiviCoach: 'Mon coaching',
    messages: 'Messages',
    carriere: 'Carrière',
  },
  en: {
    entrainement: 'Training',
    activites: 'Activities',
    analyse: 'Insights',
    suiviCoach: 'My coaching',
    messages: 'Messages',
    carriere: 'Career',
  },
} as const;

const ESPACE_COACH = { href: '/mon-espace/coach', cle: 'espaceCoach' } as const;

function dansLaSection(page: string, racine: string): boolean {
  return page === racine || page.startsWith(`${racine}/`);
}

/** Liste des autres pages, avec l'espace coach en premier pour les coachs. */
function ListeDesAutresPages({ coach }: { coach: boolean }) {
  const langue = useLangue();
  const t = { ...textesEspace[langue].menu, ...navigationRunax[langue] };
  const { page } = usePagePublique();
  return (
    <ul>
      {(coach ? [ESPACE_COACH, ...AUTRES] : AUTRES).map((lien) => (
        <li key={lien.href}>
          <Lien href={lien.href} aria-current={page === lien.href ? 'page' : undefined}>
            {t[lien.cle]}
          </Lien>
        </li>
      ))}
    </ul>
  );
}

/**
 * Menu de Mon espace, dans la langue de la page (lib/i18n/textes/espace.ts) : cinq onglets, puis les autres pages. Les
 * liens suivent la langue (Lien) et signalent une page qui n'existe qu'en français. La page en cours se reconnaît à son
 * chemin français, que l'adresse soit « /en/mon-espace » ou « /mon-espace » ; sur une page rangée sous un onglet (une
 * sortie du journal, par exemple), l'onglet reste marqué comme section en cours.
 */
export function MenuEspace({ coach = false }: { coach?: boolean }) {
  const langue = useLangue();
  const t = { ...textesEspace[langue].menu, ...navigationRunax[langue] };
  const { page } = usePagePublique();
  return (
    <nav aria-label={t.nom} className="menu-espace">
      <ul>
        {ONGLETS.map((onglet) => (
          <li key={onglet.href}>
            <Lien
              href={onglet.href}
              aria-current={
                page === onglet.href
                  ? 'page'
                  : onglet.sections.some((racine) => dansLaSection(page, racine))
                    ? 'true'
                    : undefined
              }
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                {onglet.icone}
              </svg>
              {t[onglet.cle]}
            </Lien>
          </li>
        ))}
      </ul>
      <details className="menu-plus" open>
        <summary>{t.plus}</summary>
        <ListeDesAutresPages coach={coach} />
      </details>
    </nav>
  );
}

/** Sur un petit écran, le volet « Plus » n'est pas affiché : les mêmes liens sont en bas de chaque page. */
export function AutresPagesEspace({ coach = false }: { coach?: boolean }) {
  const langue = useLangue();
  const t = { ...textesEspace[langue].menu, ...navigationRunax[langue] };
  return (
    <nav className="espace-plus-mobile wrap" aria-label={t.autres}>
      <ListeDesAutresPages coach={coach} />
    </nav>
  );
}
