'use client';

import { Lien, useLangue, usePagePublique } from '@/components/i18n/Langue';
import { textesEspace } from '@/lib/i18n/textes/espace';

const LIENS = [
  { href: '/mon-espace', cle: 'tableau' },
  { href: '/mon-espace/sorties', cle: 'journal' },
  { href: '/mon-espace/sorties/nouvelle', cle: 'nouvelle' },
  { href: '/mon-espace/profil', cle: 'profil' },
  { href: '/mon-espace/connexions', cle: 'connexions' },
  { href: '/mon-espace/confidentialite', cle: 'confidentialite' },
  { href: '/mon-espace/moderation', cle: 'moderation' },
  { href: '/mon-espace/securite', cle: 'securite' },
  { href: '/communaute', cle: 'communaute' },
] as const;

/**
 * Menu de Mon espace, dans la langue de la page (lib/i18n/textes/espace.ts). Les liens suivent la langue (Lien) : une
 * page de Mon espace pas encore traduite mène à la page française, signalée « FR ». La page en cours se reconnaît à
 * son chemin français, que l'adresse soit « /en/mon-espace » ou « /mon-espace ».
 */
export function MenuEspace() {
  const t = textesEspace[useLangue()].menu;
  const { page } = usePagePublique();
  return (
    <nav aria-label={t.nom} className="menu-espace">
      <ul>
        {LIENS.map((lien) => (
          <li key={lien.href}>
            <Lien href={lien.href} aria-current={page === lien.href ? 'page' : undefined}>
              {t[lien.cle]}
            </Lien>
          </li>
        ))}
      </ul>
    </nav>
  );
}
