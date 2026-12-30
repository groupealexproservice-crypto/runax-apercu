/**
 * Ce que l'équipe doit savoir du prochain démarrage (`npm run revocations -- etat --alerter --toutes-les 15`).
 *
 * Un serveur en marche ne lit ses réglages qu'en démarrant : il ignore si l'ancre a été reportée depuis. Cette commande lit
 * ceux que le prochain démarrage lira. Rien ici ne ferme un service en marche : ses retraits partent toujours au témoin.
 */
import { formaterDateHeure } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { MessageCourriel } from '../courriel';
import { ErreurConfigurationRevocations } from './configuration';
import type { Examen } from './stockage';

const MINUTE_MS = 60_000;
/**
 * Une ancre reportée chaque jour à la même heure a 25 heures au report suivant, sur 26 : plus tôt, ce courriel partirait
 * tous les jours. Il annonce donc un report en retard, dans la dernière heure avant qu'il ne compte. Le temps qui reste vraiment
 * dépend du planificateur : 60 minutes, moins sa cadence, moins son retard. Lancée une fois par heure, la commande peut donc
 * prévenir à la dernière minute (docs/operations/sec-p0b-journal-revocations.md, « Marge de l'avertissement »).
 */
const PREAVIS_MS = 60 * MINUTE_MS;

const CADENCES = ['5', '10', '15', '20', '30', '60'];

/** Minutes entre deux lancements par le planificateur. Absente : la commande est lancée à la main, et répond toujours. */
export function lireCadence(texte: string | undefined): number | undefined {
  if (texte === undefined) return undefined;
  if (!CADENCES.includes(texte)) {
    throw new ErreurConfigurationRevocations('Indiquez --toutes-les 5, 10, 15, 20, 30 ou 60 : des minutes.');
  }
  return Number(texte);
}

const EN_MARCHE = 'Un serveur déjà en marche continue de servir et de noter les retraits.';
const REPORTER = [
  'Que faire : mettre la dernière ligne d’ancre du journal du serveur, entière, dans RUNAX_REVOCATIONS_ANCRE.',
  'Routine du jour : docs/operations/sec-p0b-gardiens-de-cles.md.',
];

/**
 * Le message pour l'équipe, ou null s'il n'y a rien à dire. En français seulement, sans compte ni empreinte.
 *
 * Dans la dernière heure de l'ancre, chaque lancement prévient : un envoi perdu se rattrape au suivant. Un état qui dure ne se
 * redit qu'au premier lancement de chaque heure : quatre courriels par heure pendant des jours ne se liraient plus.
 */
export function avertissementDe(
  examen: Examen,
  maintenant: Date,
  cadenceMin?: number,
): Omit<MessageCourriel, 'a'> | null {
  const { refus, prouveJusquA, demarrageJusquA } = examen;
  const dure = refus !== null || prouveJusquA === null;
  if (dure && cadenceMin !== undefined && maintenant.getTime() % (60 * MINUTE_MS) >= cadenceMin * MINUTE_MS)
    return null;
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
