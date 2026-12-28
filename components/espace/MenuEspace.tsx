'use client';

import { useId, useRef, type ReactNode } from 'react';
import { Lien, useLangue, usePagePublique } from '@/components/i18n/Langue';
import { textesEspace } from '@/lib/i18n/textes/espace';
import {
  ESPACES_MEMBRE,
  espaceDeLaPage,
  groupesDePlus,
  type CleEspaceMembre,
  type PagesReservees,
} from '@/lib/navigation-membre';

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

function Icone({ de }: { de: keyof typeof ICONES }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      {ICONES[de]}
    </svg>
  );
}

/** Les pages de « Plus », rangées par usage. Chaque liste porte le nom de son groupe. */
function Groupes({ reservees, surLien }: { reservees: PagesReservees; surLien?: () => void }) {
  const textes = textesEspace[useLangue()];
  const { page } = usePagePublique();
  const id = useId();
  return groupesDePlus(reservees).map(({ cle, liens }) => (
    <div key={cle} className="menu-plus__groupe">
      <p id={`${id}${cle}`} className="menu-plus__titre">
        {textes.groupesPlus[cle]}
      </p>
      <ul aria-labelledby={`${id}${cle}`}>
        {liens.map((lien) => (
          <li key={lien.href}>
            <Lien href={lien.href} onClick={surLien} aria-current={page === lien.href ? 'page' : undefined}>
              {textes.menu[lien.cle]}
            </Lien>
          </li>
        ))}
      </ul>
    </div>
  ));
}

/**
 * Menu des membres, dans la langue de la page (lib/navigation-membre.ts) : cinq espaces, puis « Plus ». À partir de
 * 861 px, les groupes de « Plus » sont sous les espaces ; en dessous, les espaces sont au bas de l'écran et un bouton
 * ouvre les mêmes groupes dans un volet (app/styles/membre.css). La page en cours se reconnaît à son chemin français,
 * que l'adresse soit « /en/mon-espace » ou « /mon-espace » ; sur une page rangée dans un espace (une activité, par
 * exemple), l'espace reste marqué comme section en cours, et « Plus » pour les autres.
 */
export function MenuEspace(reservees: PagesReservees) {
  const textes = textesEspace[useLangue()];
  const { page } = usePagePublique();
  const enCours = espaceDeLaPage(page);
  const volet = useRef<HTMLDialogElement>(null);
  const titreDuVolet = useId();
  const fermer = () => volet.current?.close();
  return (
    <nav aria-label={textes.menu.nom} className="menu-espace">
      <ul className="menu-espace__espaces">
        {ESPACES_MEMBRE.map(({ cle, href }) => (
          <li key={cle}>
            <Lien href={href} aria-current={page === href ? 'page' : enCours === cle ? 'true' : undefined}>
              <Icone de={cle} />
              {textes.menu[cle]}
            </Lien>
          </li>
        ))}
        <li className="menu-espace__plus">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-current={enCours === null ? 'true' : undefined}
            onClick={() => volet.current?.showModal()}
          >
            <Icone de="plus" />
            {textes.menu.plus}
          </button>
        </li>
      </ul>
      <details className="menu-plus" open>
        <summary>{textes.menu.plus}</summary>
        <Groupes reservees={reservees} />
      </details>
      <dialog
        ref={volet}
        className="volet-plus"
        aria-labelledby={titreDuVolet}
        // Un geste à côté du volet le ferme, comme la touche Échap et son bouton.
        onClick={(evenement) => {
          if (evenement.target === evenement.currentTarget) fermer();
        }}
      >
        <div className="volet-plus__contenu">
          <div className="volet-plus__haut">
            <h2 id={titreDuVolet}>{textes.menu.plus}</h2>
            <button type="button" className="volet-plus__fermer" aria-label={textes.menu.fermer} onClick={fermer}>
              ×
            </button>
          </div>
          <Groupes reservees={reservees} surLien={fermer} />
        </div>
      </dialog>
    </nav>
  );
}

/** Sur téléphone, « Plus » a besoin de JavaScript : sans lui, les mêmes groupes sont en bas de chaque page. */
export function PlusSansScript(reservees: PagesReservees) {
  const textes = textesEspace[useLangue()];
  return (
    <noscript>
      <nav className="plus-sans-script wrap" aria-label={textes.menu.autres}>
        <Groupes reservees={reservees} />
      </nav>
    </noscript>
  );
}
