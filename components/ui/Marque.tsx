import { LOGO, TRACES_LOGO } from '@/lib/ecosysteme/logo-officiel';
import { MARQUE } from '@/lib/ecosysteme/marque';

/**
 * Logo officiel, dans la couleur du texte : lisible en thème sombre comme en thème clair. Un lecteur d'écran y lit le nom
 * de la plateforme, sauf si `muet` : le lien qui l'entoure le dit déjà, et il ne doit être lu qu'une fois.
 */
export function Marque({ muet = false }: { muet?: boolean }) {
  return (
    <svg
      className="marque"
      viewBox={`0 0 ${LOGO.largeur} ${LOGO.hauteur}`}
      {...(muet ? { 'aria-hidden': true } : { role: 'img', 'aria-label': MARQUE })}
      dangerouslySetInnerHTML={{ __html: TRACES_LOGO }}
    />
  );
}
