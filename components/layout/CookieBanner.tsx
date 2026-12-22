'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Lien, useT } from '@/components/i18n/Langue';
import { CLE_TEMOINS, lireChoixTemoins, nouveauChoix, type ValeurChoix } from '@/lib/domain/temoins';

const OUVRIR = 'runax:temoins-ouvrir';
const CHANGER = 'runax:temoins-changement';

type Choix = ValeurChoix;

/**
 * Choix encore valable (même version du bandeau, moins de six mois), ou, si le navigateur refuse le stockage, celui
 * fait sur cette page ; sinon le bandeau redemande.
 */
function lireChoix(): Choix | null {
  let garde: string | null = null;
  try {
    garde = window.localStorage.getItem(CLE_TEMOINS);
  } catch {
    // Stockage refusé : reste le choix fait sur cette page.
  }
  const { temoins } = document.documentElement.dataset;
  return lireChoixTemoins(garde, new Date())?.choix ?? (temoins === 'accepte' || temoins === 'refuse' ? temoins : null);
}

/** Garde le choix avec sa date et la version du bandeau : c'est la preuve du choix, dans ce navigateur seulement. */
function enregistrer(choix: Choix): void {
  try {
    window.localStorage.setItem(CLE_TEMOINS, JSON.stringify(nouveauChoix(choix, new Date())));
  } catch {
    // Stockage indisponible (navigation privée, données bloquées) : le choix vaut pour cette page seulement.
    document.documentElement.dataset.temoins = choix;
  }
  window.dispatchEvent(new Event(CHANGER));
}

function abonner(rappel: () => void): () => void {
  window.addEventListener('storage', rappel);
  window.addEventListener(CHANGER, rappel);
  return () => {
    window.removeEventListener('storage', rappel);
    window.removeEventListener(CHANGER, rappel);
  };
}

/** Au rendu serveur et pendant l'hydratation, le choix n'est pas connu : le bandeau est dans la page, masqué. */
const choixServeur = () => 'inconnu' as const;

/** Bouton du pied de page : rouvre le bandeau pour modifier son choix à tout moment. */
export function CookieSettingsButton() {
  const t = useT();
  return (
    <button type="button" className="ftr__cookie-btn" onClick={() => window.dispatchEvent(new Event(OUVRIR))}>
      {t('footer.cookies')}
    </button>
  );
}

/**
 * Bandeau de témoins. Refuser est aussi simple qu'accepter. Aucun témoin non essentiel n'est installé :
 * le choix est mémorisé seulement pour ne pas redemander, et redemandé après six mois ou si le bandeau change
 * (lib/domain/temoins.ts).
 *
 * Le serveur envoie le bandeau masqué ; à la première visite, ScriptTemoins le montre et répond aux deux boutons avant
 * que l'application soit chargée. Les détails s'ouvrent sans elle (details). Sans JavaScript, il reste masqué : le
 * choix ne pourrait pas être gardé, et rien n'est installé.
 */
export function CookieBanner() {
  const choix = useSyncExternalStore<Choix | 'inconnu' | null>(abonner, lireChoix, choixServeur);
  const [rouvert, setRouvert] = useState(false);
  const bandeau = useRef<HTMLElement>(null);
  const origine = useRef<Element | null>(null);
  const t = useT();

  useEffect(() => {
    const ouvrir = () => {
      origine.current = document.activeElement;
      setRouvert(true);
    };
    window.addEventListener(OUVRIR, ouvrir);
    return () => window.removeEventListener(OUVRIR, ouvrir);
  }, []);

  // Rouvert depuis le pied de page, le bandeau est loin de là dans la page : il reçoit le focus, puis le rend.
  useEffect(() => {
    if (rouvert) bandeau.current?.focus();
  }, [rouvert]);

  if ((choix === 'accepte' || choix === 'refuse') && !rouvert) return null;

  const choisir = (valeur: Choix) => {
    enregistrer(valeur);
    setRouvert(false);
    if (rouvert && origine.current instanceof HTMLElement) origine.current.focus();
  };

  return (
    // suppressHydrationWarning : ScriptTemoins a pu montrer le bandeau, et la personne ouvrir les détails, avant React.
    // data-nosnippet : les moteurs de recherche ne citent pas ce texte, présent dans chaque page.
    <section
      ref={bandeau}
      className="cookie"
      aria-labelledby="cookie-titre"
      tabIndex={-1}
      hidden={choix === 'inconnu'}
      data-nosnippet=""
      suppressHydrationWarning
    >
      <h2 id="cookie-titre">{t('cookies.title')}</h2>
      <p>{t('cookies.text')}</p>
      <div className="cookie__actions">
        <button type="button" value="accepte" className="btn btn--primary btn--sm" onClick={() => choisir('accepte')}>
          {t('cookies.accept')}
        </button>
        <button type="button" value="refuse" className="btn btn--ghost btn--sm" onClick={() => choisir('refuse')}>
          {t('cookies.refuse')}
        </button>
      </div>
      <div className="cookie__liens">
        <details suppressHydrationWarning>
          <summary>
            <span className="link-inline cookie__ouvrir">{t('cookies.customize')}</span>
            <span className="link-inline cookie__fermer">{t('cookies.hideDetails')}</span>
          </summary>
          <div className="cookie__cats">
            <div className="cookie__cat">
              <strong>{t('cookies.essential')}</strong>
              <p>{t('cookies.essentialText')}</p>
            </div>
            <div className="cookie__cat">
              <strong>{t('cookies.audience')}</strong>
              <p>{t('cookies.audienceText')}</p>
            </div>
          </div>
        </details>
        <p>
          <span aria-hidden="true">{' · '}</span>
          <Lien href="/legal/confidentialite">{t('cookies.policy')}</Lien>
        </p>
      </div>
    </section>
  );
}
