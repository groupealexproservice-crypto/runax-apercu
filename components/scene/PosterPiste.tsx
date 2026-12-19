import Image from 'next/image';
import poster from './piste-poster.png';

/**
 * Première peinture du hero : une image statique, servie en AVIF ou WebP par le chargeur d'images.
 * La piste animée passe au-dessus, transparente, et n'est jamais l'élément de plus grande peinture.
 */
export function PosterPiste() {
  return <Image src={poster} alt="" priority fetchPriority="high" fill sizes="100vw" className="home-hero__poster" />;
}
