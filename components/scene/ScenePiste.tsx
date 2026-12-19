'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

function souscrireMouvement(rappel: () => void): () => void {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener('change', rappel);
  return () => media.removeEventListener('change', rappel);
}

function mouvementReduit(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Piste abstraite derrière le titre. Aucun chiffre.
 * La boucle s'arrête hors de l'écran, onglet masqué, mouvement réduit, ou sur le bouton.
 */
export function ScenePiste({ lire, pause: libellePause }: { lire: string; pause: string }) {
  const toileRef = useRef<HTMLCanvasElement>(null);
  const cadreRef = useRef<HTMLDivElement>(null);
  const pauseRef = useRef(false);
  const forceRef = useRef(false);
  const visibleRef = useRef(true);
  const relancerRef = useRef<() => void>(() => {});
  const [pause, setPause] = useState(false);
  const [force, setForce] = useState(false);
  const reduit = useSyncExternalStore(souscrireMouvement, mouvementReduit, () => false);
  const enLecture = !pause && (!reduit || force);

  useEffect(() => {
    const toile = toileRef.current;
    const cadre = cadreRef.current;
    if (!toile || !cadre) return;
    const contexte = toile.getContext('2d');
    if (!contexte) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let animation = 0;
    let actif = true;
    let largeur = 0;
    let hauteur = 0;

    const mesurer = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      largeur = toile.clientWidth;
      hauteur = toile.clientHeight;
      if (largeur === 0 || hauteur === 0) return;
      toile.width = Math.floor(largeur * ratio);
      toile.height = Math.floor(hauteur * ratio);
      contexte.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const dessiner = (temps: number) => {
      if (!actif || largeur === 0 || hauteur === 0) return;
      contexte.clearRect(0, 0, largeur, hauteur);
      const centreX = largeur * 0.74;
      const centreY = hauteur * 0.58;
      const rayonX = Math.min(largeur * 0.26, 300);
      const rayonY = Math.max(rayonX * 0.38, 36);
      contexte.lineWidth = 1;
      for (let anneau = 0; anneau < 5; anneau += 1) {
        contexte.strokeStyle = anneau === 0 ? 'rgba(245,244,241,0.28)' : 'rgba(245,244,241,0.12)';
        contexte.beginPath();
        contexte.ellipse(
          centreX,
          centreY,
          Math.max(rayonX - anneau * 16, 8),
          Math.max(rayonY - anneau * 7, 6),
          0,
          0,
          Math.PI * 2,
        );
        contexte.stroke();
      }
      const anime =
        !pauseRef.current &&
        visibleRef.current &&
        document.visibilityState === 'visible' &&
        (!media.matches || forceRef.current);
      const angle = anime ? ((temps % 9000) / 9000) * Math.PI * 2 : -0.6;
      const x = centreX + Math.cos(angle) * Math.max(rayonX - 32, 8);
      const y = centreY + Math.sin(angle) * Math.max(rayonY - 14, 6);
      contexte.fillStyle = 'rgba(255,96,56,0.92)';
      contexte.beginPath();
      contexte.arc(x, y, 3.5, 0, Math.PI * 2);
      contexte.fill();
      contexte.strokeStyle = 'rgba(255,96,56,0.4)';
      contexte.beginPath();
      contexte.arc(x, y, 11, 0, Math.PI * 2);
      contexte.stroke();
      if (anime) animation = requestAnimationFrame(dessiner);
    };

    const relancer = () => {
      cancelAnimationFrame(animation);
      mesurer();
      animation = requestAnimationFrame(dessiner);
    };
    relancerRef.current = relancer;

    const vue = new IntersectionObserver((entrees) => {
      visibleRef.current = entrees.some((entree) => entree.isIntersecting);
      relancer();
    });
    vue.observe(cadre);
    const taille = new ResizeObserver(relancer);
    taille.observe(toile);
    const surPreference = () => relancer();
    media.addEventListener('change', surPreference);
    document.addEventListener('visibilitychange', relancer);
    relancer();

    return () => {
      actif = false;
      cancelAnimationFrame(animation);
      vue.disconnect();
      taille.disconnect();
      media.removeEventListener('change', surPreference);
      document.removeEventListener('visibilitychange', relancer);
    };
  }, []);

  return (
    <div className="scene-piste-cadre" ref={cadreRef}>
      <canvas ref={toileRef} className="scene-piste" aria-hidden="true" />
      <button
        type="button"
        className="scene-commande btn btn--ghost"
        aria-pressed={enLecture}
        onClick={() => {
          if (enLecture) {
            pauseRef.current = true;
            setPause(true);
          } else {
            pauseRef.current = false;
            forceRef.current = true;
            setPause(false);
            setForce(true);
          }
          relancerRef.current();
        }}
      >
        {enLecture ? libellePause : lire}
      </button>
    </div>
  );
}
