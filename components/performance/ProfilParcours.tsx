/** Profil d'altitude d'un parcours lu dans un fichier, avec la fin de chaque tronçon. Le tableau des tronçons dit les nombres. */
import { formaterEntier } from '@/lib/domain/formats';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesStrategie } from '@/lib/i18n/textes/strategie';
import type { Troncon } from '@/lib/performance-lab/strategie';

/** Hauteur que le dessin couvre au moins, en mètres : un parcours presque plat n'y ressemble pas à une montagne. */
const HAUTEUR_MIN_M = 100;

export function ProfilParcours({
  profil,
  troncons,
  langue,
}: {
  profil: readonly number[];
  troncons: readonly Troncon[];
  langue: Locale;
}) {
  const t = textesStrategie[langue].profil;
  const [min, max] = [Math.min(...profil), Math.max(...profil)];
  const hauteur = Math.max(max - min, HAUTEUR_MIN_M) * 1.1;
  const ligne = profil
    .map((altitude, i) => {
      const [x, y] = [(100 * i) / (profil.length - 1), 100 - (100 * (altitude - min)) / hauteur];
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join('');
  const finDe = (rang: number) => troncons.slice(0, rang).reduce((somme, { distanceM }) => somme + distanceM, 0);
  const fins = troncons.slice(1).map((_, i) => `M${((100 * finDe(i + 1)) / finDe(troncons.length)).toFixed(2)} 0V100`);
  const marques = { min: formaterEntier(min, langue), max: formaterEntier(max, langue) };
  return (
    <figure className="profil-parcours">
      <svg
        className="profil-svg"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        role="img"
        aria-label={remplir(t.image, marques)}
      >
        <path d={`${ligne}V100H0Z`} fill="var(--accent-soft)" />
        <path d={fins.join('')} stroke="var(--muted)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        <path d={ligne} fill="none" stroke="var(--accent-ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="small">{remplir(t.legende, marques)}</figcaption>
    </figure>
  );
}
