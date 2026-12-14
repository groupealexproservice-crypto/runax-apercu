'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Lien, useT } from '@/components/i18n/Langue';
import { CLE_TEMOINS, lireChoixTemoins, nouveauChoix, type ValeurChoix } from '@/lib/domain/temoins';

const OUVRIR = 'runax:temoins-ouvrir';
const CHANGER = 'runax:temoins-changement';

type Choix = ValeurChoix;

/** Choix encore valable (même version du bandeau, moins de six mois) ; sinon le bandeau redemande. */
function lireChoix(): Choix | null {
  try {
    return lireChoixTemoins(window.localStorage.getItem(CLE_TEMOINS), new Date())?.choix ?? null;
  } catch {
    return null;
  }
}

/** Garde le choix avec sa date et la version du bandeau : c'est la preuve du choix, dans ce navigateur seulement. */
function enregistrer(choix: Choix): void {
  try {
    window.localStorage.setItem(CLE_TEMOINS, JSON.stringify(nouveauChoix(choix, new Date())));
  } catch {
    // Stockage indisponible (navigation privée, données bloquées) : le choix vaut pour cette page seulement.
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

/** Au rendu serveur et pendant l'hydratation, le bandeau reste masqué ; il n'apparaît que si aucun choix n'existe. */
const choixServeur = (): Choix => 'accepte';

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
 */
export function CookieBanner() {
  const choixMemorise = useSyncExternalStore(abonner, lireChoix, choixServeur);
  const [choixSession, setChoixSession] = useState<Choix | null>(null);
  const [rouvert, setRouvert] = useState(false);
  const [detail, setDetail] = useState(false);
  const t = useT();

  useEffect(() => {
    const ouvrir = () => {
      setDetail(false);
      setRouvert(true);
    };
    window.addEventListener(OUVRIR, ouvrir);
    return () => window.removeEventListener(OUVRIR, ouvrir);
  }, []);

  const choix = choixMemorise ?? choixSession;
  if (choix !== null && !rouvert) return null;

  const choisir = (valeur: Choix) => {
    enregistrer(valeur);
    setChoixSession(valeur);
    setRouvert(false);
  };

  return (
    <section className="cookie" aria-labelledby="cookie-titre">
      <h2 id="cookie-titre">{t('cookies.title')}</h2>
      <p>{t('cookies.text')}</p>

      {detail ? (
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
      ) : null}

      <div className="cookie__actions">
        <button type="button" className="btn btn--primary btn--sm" onClick={() => choisir('accepte')}>
          {t('cookies.accept')}
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => choisir('refuse')}>
          {t('cookies.refuse')}
        </button>
      </div>
      <p style={{ marginTop: 12 }}>
        <button type="button" className="link-inline" aria-expanded={detail} onClick={() => setDetail((d) => !d)}>
          {detail ? t('cookies.hideDetails') : t('cookies.customize')}
        </button>
        {' · '}
        <Lien href="/legal/confidentialite">{t('cookies.policy')}</Lien>
      </p>
    </section>
  );
}
