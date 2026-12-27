/**
 * BENEX AI Coach — réponses déterministes à partir des données autorisées.
 * Aucun modèle externe n'est appelé tant qu'aucun fournisseur n'est configuré.
 * Les données Strava, la fréquence cardiaque et les bilans sans accord n'entrent jamais ici.
 */

import { formaterKm } from '@/lib/domain/formats';
import { formaterTemps } from '@/lib/domain/temps';
import type { Locale } from '@/lib/i18n/locales';
import { libelleConfiance } from '@/lib/science/libelles';
import type { InstantaneIntelligence } from './moteur';

export const QUESTION_MAX = 400;

export type IntentionCoach =
  | 'volume'
  | 'derniere'
  | 'prediction'
  | 'recuperation'
  | 'score'
  | 'risque'
  | 'plan'
  | 'sante'
  | 'incertaine'
  | 'inconnue';

export interface ReponseCoach {
  version: 1;
  intention: IntentionCoach;
  texte: string;
  sources: string[];
  fournisseur: 'regles';
  diagnostic: false;
}

/**
 * Mots de santé, sans accents, au début d'un mot : pluriels, accords et formes voisines compris. Dans le doute, le coach
 * renvoie vers un professionnel plutôt que de répondre sur l'entraînement. Une liste de mots reste incomplète : ce qu'elle
 * manque est repris par l'abstention (motInconnu). Ni l'une ni l'autre ne remplace l'avertissement affiché ou un humain.
 */
const SANTE = new RegExp(
  '(?<![a-z])(?:' +
    [
      'douleur|douloureu|bless(?:e|ure)|malad|malaise|vertige|etourdi|evanou|enceinte|grossesse|fievre|grippe',
      'medic|diagnos|tendinit|fractur|entorse|palpitation|infecti|chirurg|operation|poitrine',
      '(?:ai|as|a|fait|font|faire|avoir) (?:tres |trop |si |un peu |encore |toujours )?mal(?! dormi)(?![a-z])',
      'pas (?:tres |trop |vraiment )?bien(?! dormi)(?![a-z])',
      'injur|hurt|sick|dizz|faint|fever|sprain|sore(?![a-z])|pregnan|illness|surger|chest',
      '(?:pains?|painful|aches?|aching|ill)(?![a-z])',
      'crampe|enfle|gonfle|periostit|foulure|asthm|respirer|essouffl|engourd|saign|convuls',
      '(?:gene|sang)(?![a-z])|swollen|swelling|numb(?![a-z])|breathe|bleed|cramp',
    ].join('|') +
    ')',
);

/** Sans accents ni majuscules, apostrophes droites : les mêmes mots se reconnaissent, quel que soit le clavier. */
function plier(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/’/g, "'")
    .toLowerCase();
}

/**
 * Mots qu'une question d'entraînement emploie, sans accents. Un mot hors de cette liste peut dire une préoccupation de
 * santé que SANTE ne connaît pas (« mon genou craque ») : le coach s'abstient alors de répondre. Il se trompe donc plutôt
 * en demandant de reformuler. N'ajouter ici ni partie du corps, ni sensation, ni aliment, ni médicament.
 */
const CONNUS = new Set(
  (
    'a ai ait as au aux avait c avant avec avoir avons ca ce cela ces cet cette ceux chaque chez ci combien comme comment ' +
    'd dans de depuis des dois doit donc du elle elles en encore ensuite entre es est et etait etaient ete etre eu faire ' +
    'fais fait faut il ils j je jusqu l la le les leur ma mais me mes moi moins mon n ne ni non nos notre nous on ou par ' +
    'pas pendant peu peut peux plus pour pourquoi pouvoir prochain prochaine puis qu quand que quel quelle quelles quels ' +
    'qui quoi s sa sans se selon sera ses si son sont suis sur t ta te tes toi ton toujours tous tout toute toutes tres ' +
    'trop tu un une va vais vers veux voudrais vous y est-ce assez aussi bien bon bonne mieux nouveau nouvelle ' +
    'aujourd hui demain hier jour jours semaine semaines mois an annee ans matin soir heure heures minute minutes seconde ' +
    'secondes h min lundi mardi mercredi jeudi vendredi samedi dimanche dernier derniere dernieres derniers passe passee ' +
    'premier premiere deux trois quatre cinq six sept huit dix ' +
    'about am an and any are be been before by can could did do does down enough expect far fast for from get give go goal ' +
    'had has have high how i in is it last less long low m many more most much my next not number of or our out over per ' +
    'ready right run runs running ran s should since so than that the there this time to today tomorrow too up was week ' +
    'weeks weekly were what when which why will with would year yesterday you month months day days hour hours tell show me ' +
    'coach entrainement entrainements entraine entrainer training train course courses courir couru courue courus courues ' +
    'cours coureur coureuse race races runner sortie sorties seance seances plan plans programme programmes program ' +
    'programs workout workouts session sessions rythme allure allures vitesse pace paces speed distance distances volume ' +
    'volumes kilometre kilometres kilometrage kilometer kilometers mile miles mileage km metre metres denivele route piste ' +
    'sentier trail road track marathon marathons semi demi half chrono chronos temps record records objectif objectifs but ' +
    'viser vise cible finir finish prediction predictions predire predict estimation estimer estimate estimated score ' +
    'scores progression progresser progres progress improve improving indice index charge charges load risque risques risk ' +
    'risks signal signaux signals surveiller recuperation recuperer recovery recover recovered recovering sommeil dormi ' +
    'dormir dors nuit nuits sleep slept fatigue bilan bilans repos rest frequence cardiaque effort efforts intensite ' +
    'fractionne interval intervals intervalle intervalles tempo endurance facile faciles easy hard debutant debutante ' +
    'beginner niveau level adapte adaptee adapter adapt general generale moyen moyenne moyennes average total resume ' +
    'baisse baisser monte monter augmente augmenter augmentation hausse haut haute bas basse eleve elevee estelle suivre ' +
    'suivi suivante suivant prepare preparer preparation prepare prevu prevue prevus commencer commence start reprendre ' +
    'acheter souliers soulier chaussures shoes mal journal log strava donnees data bonjour merci hello thanks please stp svp'
  ).split(' '),
);

/** Premier mot de la question que le coach ne connaît pas, ou null. */
function motInconnu(q: string): string | null {
  return (q.match(/[a-z]+/g) ?? []).find((mot) => !CONNUS.has(mot)) ?? null;
}

export function intentionDe(question: string): IntentionCoach {
  const q = plier(question);
  if (SANTE.test(q)) return 'sante';
  const intention = intentionEntrainement(q);
  return intention !== 'inconnue' && motInconnu(q) !== null ? 'incertaine' : intention;
}

function intentionEntrainement(q: string): IntentionCoach {
  if (/(chrono|predi|race|10 ?km|marathon|semi)/.test(q)) return 'prediction';
  if (/(volume|kilom|km|semaine|week)/.test(q)) return 'volume';
  if (/(derniere|last run)/.test(q)) return 'derniere';
  if (/(recup|sommeil|dormi|fatigue|sleep|recover)/.test(q)) return 'recuperation';
  if (/(score|progression|indice)/.test(q)) return 'score';
  if (/(risque|signa(?:l|ux)|charge|risk|training load)/.test(q)) return 'risque';
  if (/(plan|seance|programme|workout)/.test(q)) return 'plan';
  return 'inconnue';
}

function km(metres: number, langue: Locale): string {
  const valeur = metres / 1000;
  return langue === 'en' ? `${valeur.toFixed(1)} km` : `${valeur.toFixed(1).replace('.', ',')} km`;
}

export function repondreCoach(question: string, instantane: InstantaneIntelligence, langue: Locale): ReponseCoach {
  const intention = intentionDe(question);
  const sources: string[] = ['journal'];
  const fr = langue !== 'en';

  if (intention === 'sante') {
    return {
      version: 1,
      intention,
      texte: fr
        ? 'Je ne pose aucun diagnostic. Si une douleur, une blessure ou un malaise vous inquiète, parlez-en à un professionnel de la santé. Je peux seulement relire votre journal d’entraînement.'
        : 'I do not make any diagnosis. If pain, an injury or feeling unwell worries you, speak with a health professional. I can only review your training log.',
      sources: [],
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'incertaine') {
    return {
      version: 1,
      intention,
      texte: fr
        ? 'Je n’ai pas compris toute votre question : je préfère ne pas répondre. Si elle concerne votre santé ou une sensation inhabituelle, parlez-en à un professionnel de la santé. Sinon, reposez-la plus simplement, par exemple « Quel est mon volume cette semaine ? ».'
        : 'I did not understand your whole question, so I would rather not answer. If it is about your health or an unusual sensation, speak with a health professional. Otherwise, ask it more simply, for example “What is my volume this week?”.',
      sources: [],
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'volume') {
    sources.push('hub');
    return {
      version: 1,
      intention,
      texte: fr
        ? `Sur les 7 derniers jours, le journal autorisé compte ${km(instantane.metres7, langue)} en ${instantane.seances7} séance${instantane.seances7 > 1 ? 's' : ''}. Les sorties Strava ne sont pas utilisées.`
        : `Over the last 7 days, the authorized log counts ${km(instantane.metres7, langue)} in ${instantane.seances7} session${instantane.seances7 === 1 ? '' : 's'}. Strava activities are not used.`,
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'derniere') {
    if (!instantane.derniere) {
      return {
        version: 1,
        intention,
        texte: fr ? 'Aucune sortie autorisée n’est encore dans le journal.' : 'No authorized run is in the log yet.',
        sources,
        fournisseur: 'regles',
        diagnostic: false,
      };
    }
    return {
      version: 1,
      intention,
      texte: fr
        ? `Dernière sortie autorisée : ${instantane.derniere.date}, ${km(instantane.derniere.distanceM, langue)}.`
        : `Last authorized run: ${instantane.derniere.date}, ${km(instantane.derniere.distanceM, langue)}.`,
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'prediction') {
    sources.push('race');
    const p = instantane.prediction;
    if (p.estimeS === null || p.distanceCibleM === null || p.basS === null || p.hautS === null) {
      return {
        version: 1,
        intention,
        texte: fr
          ? 'Estimation indisponible : effort autorisé, distance cible ou fourchette manquante. Une estimation n’est pas une promesse de résultat.'
          : 'Estimate unavailable: authorized effort, target distance or range missing. An estimate is not a promised result.',
        sources,
        fournisseur: 'regles',
        diagnostic: false,
      };
    }
    return {
      version: 1,
      intention,
      texte: fr
        ? `Estimation pour ${formaterKm(p.distanceCibleM, langue)} km : ${formaterTemps(p.estimeS)}, fourchette ${formaterTemps(p.basS)} à ${formaterTemps(p.hautS)}, confiance ${libelleConfiance(p.confiance, langue)}. Ce n’est pas un chrono garanti.`
        : `Estimate for ${formaterKm(p.distanceCibleM, langue)} km: ${formaterTemps(p.estimeS)}, range ${formaterTemps(p.basS)} to ${formaterTemps(p.hautS)}, confidence ${libelleConfiance(p.confiance, langue)}. This is not a guaranteed time.`,
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'recuperation') {
    sources.push('recuperation');
    if (instantane.recuperation.valeur === null) {
      return {
        version: 1,
        intention,
        texte: fr
          ? 'L’indice de récupération n’est pas calculé : il faut l’accord de récupération et au moins un bilan. Ce n’est pas un avis médical.'
          : 'The recovery index is not calculated: recovery consent and at least one check-in are required. This is not medical advice.',
        sources,
        fournisseur: 'regles',
        diagnostic: false,
      };
    }
    return {
      version: 1,
      intention,
      texte: fr
        ? `Indice de récupération estimé : ${instantane.recuperation.valeur}/100, confiance ${libelleConfiance(instantane.recuperation.confiance, langue)}. Bilan du ${instantane.recuperation.dateBilan ?? 'jour non renseigné'} et charge récente si disponible : ce n’est ni une mesure physiologique du jour ni un avis médical.`
        : `Estimated recovery index: ${instantane.recuperation.valeur}/100, confidence ${libelleConfiance(instantane.recuperation.confiance, langue)}. Check-in dated ${instantane.recuperation.dateBilan ?? 'unknown'} and recent load when available: not a physiological measurement today or medical advice.`,
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'score') {
    sources.push('performance');
    if (instantane.score.valeur === null) {
      return {
        version: 1,
        intention,
        texte: fr
          ? 'Le score de progression est indisponible : journal trop court ou donnée manquante.'
          : 'The progress score is unavailable: log too short or missing data.',
        sources,
        fournisseur: 'regles',
        diagnostic: false,
      };
    }
    return {
      version: 1,
      intention,
      texte: fr
        ? `Score de progression estimé : ${instantane.score.valeur}/100. La pondération est documentée ; ce n’est pas une note médicale.`
        : `Estimated progress score: ${instantane.score.valeur}/100. The weighting is documented; this is not a medical grade.`,
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'risque') {
    sources.push('risque');
    if (instantane.signaux.length === 0) {
      return {
        version: 1,
        intention,
        texte: fr
          ? 'Aucun signal inhabituel n’est relevé. L’absence de signal n’est pas une assurance.'
          : 'No unusual signal is flagged. The absence of a signal is not a guarantee.',
        sources,
        fournisseur: 'regles',
        diagnostic: false,
      };
    }
    return {
      version: 1,
      intention,
      texte: instantane.signaux.map((s) => (fr ? s.texte : s.texteEn)).join(' '),
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'plan') {
    sources.push('adaptatif');
    return {
      version: 1,
      intention,
      texte: fr ? instantane.adaptation.texte : instantane.adaptation.texteEn,
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  return {
    version: 1,
    intention: 'inconnue',
    texte: fr
      ? 'Je peux parler du volume, de la dernière sortie, d’une estimation de chrono, de la récupération, du score, des signaux de charge ou du plan. Je n’utilise ni Strava, ni la fréquence cardiaque.'
      : 'I can talk about volume, the last run, a time estimate, recovery, the score, load signals or the plan. I use neither Strava nor heart rate.',
    sources: [],
    fournisseur: 'regles',
    diagnostic: false,
  };
}

/** Fournisseur réellement actif. Sans clé, le moteur de règles reste le seul chemin. */
export function fournisseurCoach(env: Record<string, string | undefined> = process.env): {
  id: 'regles';
  externeDemande: boolean;
  externePret: false;
} {
  const demande = (env.RUNAX_IA_FOURNISSEUR ?? '').trim() !== '';
  return { id: 'regles', externeDemande: demande, externePret: false };
}
