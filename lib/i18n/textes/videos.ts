/**
 * Textes de la vidéothèque (/videos), par langue : en-tête de la page, filtres, tri, état de chaque entrée et
 * phrases du résultat. Même type dans les deux langues ; les marques « {nom} » sont remplies par la page (remplir).
 */
import type { Locale } from '@/lib/i18n/locales';
import type { ItemVideo, TriVideo } from '@/lib/domain/videotheque';

export interface TextesVideos {
  metaTitre: string;
  description: string;
  kicker: string;
  titre: string;
  lead: string;
  filtres: {
    zone: string;
    rechercher: string;
    exemple: string;
    theme: string;
    tousThemes: string;
    niveau: string;
    tousNiveaux: string;
    trier: string;
  };
  tri: Readonly<Record<Exclude<TriVideo, 'recent'>, string>>;
  niveaux: Readonly<Record<ItemVideo['niveau'], string>>;
  statuts: Readonly<Record<ItemVideo['statut'], string>>;
  /** « {n} sur {total} contenus prévus. » : une forme pour un seul contenu prévu, une pour plusieurs. */
  compte: { un: string; plusieurs: string };
  aucunePublication: string;
  aucunResultat: string;
  aucunMedia: string;
  meta: string;
  fiche: string;
}

export const textesVideos: Readonly<Record<Locale, TextesVideos>> = {
  fr: {
    metaTitre: 'Vidéothèque',
    description:
      "Les vidéos BENEX ATHLETIC prévues, avec leur état réel : à produire, exemple ou publiée. Aucune vidéo n'est publiée à ce jour.",
    kicker: 'Apprendre · Vidéos',
    titre: 'Vidéothèque',
    lead: "Les vidéos prévues. Aucune n'est encore tournée : chaque fiche indique son état réel et renvoie à un contenu écrit.",
    filtres: {
      zone: 'Filtrer la vidéothèque',
      rechercher: 'Rechercher',
      exemple: 'Ex. : cadence, fractionné',
      theme: 'Thème',
      tousThemes: 'Tous les thèmes',
      niveau: 'Niveau',
      tousNiveaux: 'Tous les niveaux',
      trier: 'Trier',
    },
    tri: {
      titre: 'Titre (A à Z)',
      'duree-croissante': 'Durée, la plus courte',
      'duree-decroissante': 'Durée, la plus longue',
    },
    niveaux: { debutant: 'Débutant', intermediaire: 'Intermédiaire', avance: 'Avancé', tous: 'Tous niveaux' },
    statuts: {
      'video-a-produire': 'Vidéo BENEX ATHLETIC à produire',
      exemple: 'Exemple',
      'video-runax': 'Vidéo BENEX ATHLETIC',
    },
    compte: { un: '{n} sur {total} contenu prévu.', plusieurs: '{n} sur {total} contenus prévus.' },
    aucunePublication:
      "Aucune vidéo BENEX ATHLETIC n'est publiée pour l'instant : chaque contenu renvoie à sa fiche écrite.",
    aucunResultat: 'Aucun contenu ne correspond à ces filtres. Essayez un autre mot, ou retirez un filtre.',
    aucunMedia: 'Aucun média publié',
    meta: 'Durée visée : {duree} min · {theme} · {niveau}',
    fiche: 'Lire la fiche écrite',
  },
  en: {
    metaTitre: 'Video library',
    description:
      'The planned BENEX ATHLETIC videos, with their real status: to be made, sample or published. No video is published to date.',
    kicker: 'Learn · Videos',
    titre: 'Video library',
    lead: 'The planned videos. None has been filmed yet: each entry shows its real status and leads to a written guide.',
    filtres: {
      zone: 'Filter the video library',
      rechercher: 'Search',
      exemple: 'E.g. cadence, intervals',
      theme: 'Topic',
      tousThemes: 'All topics',
      niveau: 'Level',
      tousNiveaux: 'All levels',
      trier: 'Sort',
    },
    tri: {
      titre: 'Title (A to Z)',
      'duree-croissante': 'Length, shortest first',
      'duree-decroissante': 'Length, longest first',
    },
    niveaux: { debutant: 'Beginner', intermediaire: 'Intermediate', avance: 'Advanced', tous: 'All levels' },
    statuts: {
      'video-a-produire': 'BENEX ATHLETIC video to be made',
      exemple: 'Sample',
      'video-runax': 'BENEX ATHLETIC video',
    },
    compte: { un: '{n} of {total} planned item.', plusieurs: '{n} of {total} planned items.' },
    aucunePublication: 'No BENEX ATHLETIC video is published for now: each item leads to its written guide.',
    aucunResultat: 'No item matches these filters. Try another word, or remove a filter.',
    aucunMedia: 'No media published',
    meta: 'Target length: {duree} min · {theme} · {niveau}',
    fiche: 'Read the written guide',
  },
};
