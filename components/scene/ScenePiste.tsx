'use client';

import { useEffect, useRef } from 'react';

/**
 * Piste abstraite derrière le titre. Aucun chiffre : le texte de la page reste la seule information.
 * Le mouvement s'arrête si la personne le demande, ou si l'onglet est caché.
 */
export function ScenePiste() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const toile = ref.current;
    if (!toile) return;
    const contexte = toile.getContext('2d');
    if (!contexte) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cadre = 0;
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
      const angle = media.matches ? -0.6 : ((temps % 9000) / 9000) * Math.PI * 2;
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
      if (!media.matches && document.visibilityState === 'visible') cadre = requestAnimationFrame(dessiner);
    };

    const relancer = () => {
      cancelAnimationFrame(cadre);
      mesurer();
      cadre = requestAnimationFrame(dessiner);
    };

    const observer = new ResizeObserver(relancer);
    observer.observe(toile);
    media.addEventListener('change', relancer);
    document.addEventListener('visibilitychange', relancer);
    relancer();

    return () => {
      actif = false;
      cancelAnimationFrame(cadre);
      observer.disconnect();
      media.removeEventListener('change', relancer);
      document.removeEventListener('visibilitychange', relancer);
    };
  }, []);

  return <canvas ref={ref} className="scene-piste" aria-hidden="true" />;
}
