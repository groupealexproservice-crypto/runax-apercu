/**
 * Ce que l'équipe doit savoir du prochain démarrage (`npm run revocations -- etat --alerter`, chaque heure).
 *
 * Un serveur en marche ne lit ses réglages qu'en démarrant : il ignore si l'ancre a été reportée depuis. Cette commande lit
 * ceux que le prochain démarrage lira. Rien ici ne ferme un service en marche : ses retraits partent toujours au témoin.
 */
import { formaterDateHeure } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { MessageCourriel } from '../courriel';
import type { Examen } from './stockage';

/**
 * Une ancre reportée chaque jour à la même heure a 25 heures au report suivant, sur 26 : plus tôt, ce courriel partirait
 * tous les jours. Il annonce donc un report en retard, une heure avant qu'il ne compte.
 */
const PREAVIS_MS = 60 * 60 * 1000;

const EN_MARCHE = 'Un serveur déjà en marche continue de servir et de noter les retraits.';
const REPORTER = [
  'Que faire : mettre la dernière ligne d’ancre du journal du serveur, entière, dans RUNAX_REVOCATIONS_ANCRE.',
  'Routine du jour : docs/operations/sec-p0b-gardiens-de-cles.md.',
];

/** Le message pour l'équipe, ou null s'il n'y a rien à faire. En français seulement, sans compte ni empreinte. */
export function avertissementDe(examen: Examen, maintenant: Date): Omit<MessageCourriel, 'a'> | null {
  const { refus, prouveJusquA, demarrageJusquA } = examen;
  const message = (sujet: string, ...lignes: string[]) => ({ sujet: `${MARQUE} : ${sujet}`, texte: lignes.join('\n') });
  if (refus !== null) {
    return message(
      'le prochain démarrage sera refusé',
      `Le contrôle du journal des révocations répond : ${refus}`,
      '',
      `${EN_MARCHE} S’il s’arrête, il ne redémarrera pas.`,
      '',
      'Que faire : chercher cette réponse dans docs/mise-en-ligne.md, « Témoin des révocations injoignable au redémarrage ».',
      'Ne pas redémarrer avant.',
    );
  }
  if (prouveJusquA === null) {
    // Un journal que rien n'exige n'a pas d'échéance : l'application, elle, exige toujours l'ancre (depots/index.ts).
    return message(
      'aucune ancre dans les réglages',
      'Rien ne prouve encore que le journal des révocations est entier. Le serveur démarre seulement tant que la première',
      'activation est autorisée.',
      '',
      ...REPORTER,
    );
  }
  if (demarrageJusquA === null || Date.parse(demarrageJusquA) - maintenant.getTime() > PREAVIS_MS) return null;
  return message(
    `ancre à reporter avant le ${formaterDateHeure(demarrageJusquA, 'fr')}`,
    `L’ancre des réglages expire à cette heure, celle de Montréal. ${EN_MARCHE}`,
    'S’il s’arrête ensuite, il ne redémarrera pas.',
    '',
    ...REPORTER,
  );
}
