'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CHOIX_PAR_DEFAUT, contenuDeLImage, elementsProposes, texteDeLImage } from './contenu-image';
import { attendrePolices, dessiner, TAILLE_RECAP } from './dessin';
import { useLangue } from '@/components/i18n/Langue';
import { GroupeDeCases } from '@/components/ui/Champs';
import type { Recap } from '@/lib/domain/recap';
import { remplir } from '@/lib/i18n/remplir';
import { textesRecap } from '@/lib/i18n/textes/recap';

function enPng(toile: HTMLCanvasElement, nom: string): Promise<File> {
  return new Promise((resoudre, rejeter) =>
    toile.toBlob(
      (image) =>
        image ? resoudre(new File([image], nom, { type: 'image/png' })) : rejeter(new Error('Image impossible.')),
      'image/png',
    ),
  );
}

function telecharger(fichier: File): void {
  const adresse = URL.createObjectURL(fichier);
  const lien = document.createElement('a');
  lien.href = adresse;
  lien.download = fichier.name;
  lien.click();
  // Le navigateur lit le fichier après le clic : l'adresse vit encore un peu.
  setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
}

/** Vrai si cet appareil sait ouvrir ses applications avec une image. */
function saitPartager(): boolean {
  const essai = new File([], 'essai.png', { type: 'image/png' });
  return typeof navigator.canShare === 'function' && navigator.canShare({ files: [essai] });
}

/** La réponse de l'appareil ne change pas pendant la visite : rien à écouter. */
const sansSuite = () => () => {};

/**
 * Image verticale d'un récap. Elle se dessine ici, dans le navigateur : le serveur ne la reçoit jamais. La personne choisit
 * ce qu'elle montre, regarde l'aperçu, puis la garde ou l'ouvre dans une application.
 */
export function ImageRecap({ recap, pseudo }: { recap: Recap; pseudo: string }) {
  const langue = useLangue();
  const t = textesRecap[langue];
  const toile = useRef<HTMLCanvasElement>(null);
  const [choix, setChoix] = useState(CHOIX_PAR_DEFAUT);
  const [prete, setPrete] = useState(false);
  // Faux tant que la page vient du serveur, qui ne sait pas ce que l'appareil permet.
  const partage = useSyncExternalStore(sansSuite, saitPartager, () => false);
  const [echec, setEchec] = useState(false);
  const { genre, cle } = recap.periode;

  useEffect(() => {
    let actuel = true;
    const dessinerIci = async () => {
      const ctx = toile.current?.getContext('2d');
      if (!toile.current || !ctx) throw new Error('Toile absente.');
      const styles = getComputedStyle(toile.current);
      const polices = {
        titre: styles.getPropertyValue('--font-display').trim(),
        texte: styles.getPropertyValue('--font-text').trim(),
      };
      await attendrePolices(document.fonts, polices);
      if (!actuel) return;
      dessiner(ctx, contenuDeLImage(recap, choix, langue, pseudo), polices);
      setPrete(true);
    };
    dessinerIci().catch(() => actuel && setEchec(true));
    return () => {
      actuel = false;
    };
  }, [recap, choix, langue, pseudo]);

  async function donner(geste: (fichier: File) => void | Promise<void>) {
    try {
      if (!toile.current) return;
      await geste(await enPng(toile.current, remplir(t.image.fichier, { cle })));
      setEchec(false);
    } catch (erreur) {
      // Fermer la fenêtre de partage n'est pas une erreur.
      if (!(erreur instanceof DOMException && erreur.name === 'AbortError')) setEchec(true);
    }
  }

  return (
    <div className="image-recap">
      <canvas
        ref={toile}
        width={TAILLE_RECAP.largeur}
        height={TAILLE_RECAP.hauteur}
        className="image-recap__toile"
        role="img"
        aria-label={remplir(t.image.apercu, {
          contenu: texteDeLImage(recap, contenuDeLImage(recap, choix, langue, pseudo), langue),
        })}
      />
      <div className="image-recap__reglages">
        <GroupeDeCases id="image-recap" legende={t.image.choix}>
          {elementsProposes(recap).map((element) => (
            <div key={element} className="check">
              <input
                id={`image-${element}`}
                type="checkbox"
                checked={choix[element]}
                onChange={(e) => setChoix({ ...choix, [element]: e.target.checked })}
              />
              <label htmlFor={`image-${element}`}>
                {element === 'barres' ? t.barres.titre[genre] : t.image.elements[element]}
              </label>
            </div>
          ))}
        </GroupeDeCases>
        <p className="small">{t.image.prevenir}</p>
        <div className="btn-row">
          <button type="button" className="btn btn--primary" disabled={!prete} onClick={() => donner(telecharger)}>
            {t.image.telecharger}
          </button>
          {partage ? (
            <button
              type="button"
              className="btn btn--ghost"
              disabled={!prete}
              onClick={() => donner((fichier) => navigator.share({ files: [fichier] }))}
            >
              {t.image.partager}
            </button>
          ) : null}
        </div>
        {echec ? (
          <p role="alert" className="form-status form-status--error">
            {t.image.echec}
          </p>
        ) : null}
        <noscript>
          <p>{t.image.sansScript}</p>
        </noscript>
      </div>
    </div>
  );
}
