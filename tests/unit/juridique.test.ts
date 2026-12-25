/**
 * Brouillons juridiques (docs/juridique) : ils reprennent mot pour mot ce qui vient d'une source unique dans le code
 * (durées de conservation, âges minimaux par pays, règles de la communauté, textes des accords, prix). Un changement
 * fait d'un seul côté fait échouer ce test : il faut alors mettre les brouillons à jour, puis les faire relire.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { choixDePays, CODE_PAYS, lireConfigurationAges } from '@/lib/domain/age';
import { SEUIL_PUBLIC } from '@/lib/domain/campagnes';
import { lignesConservation } from '@/lib/domain/conservation';
import { VALIDATIONS_CONCOURS } from '@/lib/domain/concours';
import { TEXTES_CONSENTEMENT, TYPES_CONSENTEMENT } from '@/lib/domain/consentements';
import { REGLES_COMMUNAUTE, REGLES_COMMUNAUTE_EN } from '@/lib/domain/moderation';
import { ACCORD_DEMANDE } from '@/lib/domain/partenaires';
import { PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';
import { legal } from '@/lib/contenu/runax';
import { legalEn } from '@/lib/contenu/legal-en';
import { textesCoaching } from '@/lib/i18n/textes/coaching';
import { COMPARAISONS_MAX, MESURES_MAX, RAPPORTS_MAX } from '@/lib/serveur/lab';

vi.mock('server-only', () => ({}));

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const DOSSIER = join(RACINE, 'docs', 'juridique');

const BROUILLONS = {
  politique: { fr: 'politique-confidentialite.fr.md', en: 'privacy-policy.en.md' },
  conditions: { fr: 'conditions-utilisation.fr.md', en: 'terms-of-use.en.md' },
  mineurs: { fr: 'regles-mineurs.fr.md', en: 'minors-policy.en.md' },
  registre: { fr: 'registre-traitements.fr.md', en: 'record-of-processing.en.md' },
} as const;

type Langue = 'fr' | 'en';
const LANGUES: readonly Langue[] = ['fr', 'en'];
const MENTION: Record<Langue, string> = {
  fr: '**Brouillon à faire relire par un juriste. Ne pas publier tel quel.**',
  en: '**Draft for review by a lawyer. Do not publish as is.**',
};

function lire(nom: string): string {
  return readFileSync(join(DOSSIER, nom), 'utf8');
}

function lignes(texte: string): string[] {
  return texte.split('\n').map((ligne) => ligne.trimEnd());
}

/** Âges lus dans un tableau Markdown « | CODE | nom | âge | », par code de pays. */
function agesDuTableau(texte: string): Record<string, number> {
  const ages: Record<string, number> = {};
  for (const ligne of lignes(texte)) {
    const cellules = ligne.split('|').map((c) => c.trim());
    // « | A | B | C | » donne ['', 'A', 'B', 'C', ''].
    if (cellules.length !== 5) continue;
    const [, code = '', , age = ''] = cellules;
    if (!CODE_PAYS.test(code)) continue;
    ages[code] = Number.parseInt(age, 10);
  }
  return ages;
}

/**
 * Citation qui suit un titre en gras (« **titre** … »), après une ligne vide : ses lignes « > » mises bout à bout, comme
 * Prettier les coupe à 120 colonnes.
 */
function citationApres(texte: string, titre: string): string {
  const toutes = lignes(texte);
  const i = toutes.findIndex((ligne) => ligne.startsWith(`**${titre}**`));
  if (i < 0) throw new Error(`Titre introuvable : ${titre}`);
  const suite: string[] = [];
  for (const ligne of toutes.slice(i + 2)) {
    if (!ligne.startsWith('> ')) break;
    suite.push(ligne.slice(2));
  }
  return suite.join(' ');
}

/** Les brouillons gardent des espaces ordinaires ; la typographie se pose à l'affichage (lib/i18n/typographie.ts). */
const espacesOrdinaires = (texte: string) => texte.replaceAll('\u00a0', ' ');

/** Texte compris entre deux titres de section. */
function section(texte: string, debut: string, fin: string): string {
  const i = texte.indexOf(debut);
  const j = texte.indexOf(fin, i + debut.length);
  if (i < 0 || j < 0) throw new Error(`Section introuvable : ${debut} … ${fin}`);
  return texte.slice(i + debut.length, j);
}

describe('brouillons juridiques', () => {
  it('chaque document existe en français et en anglais, porte la mention de brouillon et renvoie à sa traduction', () => {
    for (const { fr, en } of Object.values(BROUILLONS)) {
      for (const langue of LANGUES) {
        const nom = langue === 'fr' ? fr : en;
        const autre = langue === 'fr' ? en : fr;
        const texte = lire(nom);
        expect(texte, nom).toContain(MENTION[langue]);
        expect(texte, nom).toContain(`\`${autre}\``);
      }
    }
  });

  it('les durées de conservation sont celles du code, mot pour mot, dans la politique et le registre', () => {
    for (const langue of LANGUES) {
      const attendues = lignesConservation(langue).map((ligne) => `- ${ligne}`);
      for (const nom of [BROUILLONS.politique[langue], BROUILLONS.registre[langue]]) {
        const presentes = lignes(lire(nom));
        for (const ligne of attendues) expect(presentes, `${nom} : ${ligne}`).toContain(ligne);
      }
    }
  });

  it('l’âge minimal par pays est celui du code, dans les deux langues, « Autre pays » compris', () => {
    const attendus = Object.fromEntries(choixDePays(lireConfigurationAges({})).map((p) => [p.code, p.age]));
    for (const langue of LANGUES) {
      expect(agesDuTableau(lire(BROUILLONS.mineurs[langue])), BROUILLONS.mineurs[langue]).toEqual(attendus);
    }
  });

  it('les règles de la communauté sont celles du code, mot pour mot, en français et en anglais', () => {
    const fr = lignes(lire(BROUILLONS.conditions.fr));
    for (const regle of REGLES_COMMUNAUTE) expect(fr).toContain(`- ${regle.libelle} : ${regle.description}`);
    const reglesFr = section(lire(BROUILLONS.conditions.fr), '## 8. Règles de la communauté', '## 9.');
    expect(lignes(reglesFr).filter((l) => l.startsWith('- '))).toHaveLength(REGLES_COMMUNAUTE.length);
    const en = lignes(lire(BROUILLONS.conditions.en));
    for (const regle of REGLES_COMMUNAUTE) {
      const { libelle, description } = REGLES_COMMUNAUTE_EN[regle.id];
      expect(en).toContain(`- ${libelle}: ${description}`);
    }
    const reglesEn = section(lire(BROUILLONS.conditions.en), '## 8. Community rules', '## 9.');
    expect(lignes(reglesEn).filter((l) => l.startsWith('- '))).toHaveLength(REGLES_COMMUNAUTE.length);
  });

  it('ce que voit un coach, dans les conditions, est la liste lue avant d’accepter un suivi, mot pour mot', () => {
    for (const langue of LANGUES) {
      const { ceQueVoit, ceQueNeVoitPas } = textesCoaching[langue];
      const texte = lignes(lire(BROUILLONS.conditions[langue]));
      for (const ligne of ceQueVoit) expect(texte).toContain(`  - ${espacesOrdinaires(ligne)}`);
      expect(texte.map((ligne) => ligne.trim())).toContain(espacesOrdinaires(ceQueNeVoitPas));
    }
  });

  it('les conditions, sur le site comme dans les brouillons, nomment tout ce qui se signale', () => {
    const publiees = {
      fr: legal.find((page) => page.href === '/legal/conditions'),
      en: legalEn.find((page) => page.href === '/legal/conditions'),
    };
    const cibles = {
      fr: 'une sortie, un commentaire, un profil, un club, une nouvelle de club, un challenge ou un événement',
      en: 'an activity, a comment, a profile, a club, a club post, a challenge or an event',
    };
    const soumis = {
      fr: 'Les sorties partagées, les commentaires, les profils, les clubs et leurs nouvelles, les challenges et les événements respectent ces règles.',
      en: 'Shared activities, comments, profiles, clubs and their posts, challenges and events follow these rules.',
    };
    for (const langue of LANGUES) {
      const brouillon = lire(BROUILLONS.conditions[langue]).replace(/\s+/g, ' ');
      const page = JSON.stringify(publiees[langue]?.sections);
      for (const texte of [brouillon, page]) {
        expect(texte).toContain(cibles[langue]);
        expect(texte).toContain(soumis[langue]);
      }
    }
  });

  it('heure de départ d’une sortie : gardée, dite dans la politique, et vue de la personne seulement', () => {
    const publiees = {
      fr: legal.find((page) => page.href === '/legal/confidentialite'),
      en: legalEn.find((page) => page.href === '/legal/confidentialite'),
    };
    const gardee = {
      fr: "l'heure de départ et le fuseau horaire de votre appareil",
      en: "the start time and your device's time zone",
    };
    const reservee = { fr: "personne d'autre ne", en: 'no one else sees them' };
    const registre = {
      fr: "heure de départ et fuseau horaire de l'appareil, que seule la personne voit",
      en: "start time and the device's time zone, which only the person sees",
    };
    const lisible = (texte: string) => texte.replace(/\s+/g, ' ').replaceAll('’', "'");
    for (const langue of LANGUES) {
      const page = lisible(JSON.stringify(publiees[langue]?.sections));
      const brouillon = lisible(lire(BROUILLONS.politique[langue]));
      for (const texte of [page, brouillon]) {
        expect(texte).toContain(gardee[langue]);
        expect(texte).toContain(reservee[langue]);
      }
      expect(lisible(lire(BROUILLONS.registre[langue]))).toContain(registre[langue]);
    }
  });

  it('challenges collectifs : leur règlement s’ajoute aux conditions publiées, et aucune protection des mineurs ne tombe', () => {
    const publiees = {
      fr: legal.find((page) => page.href === '/legal/conditions'),
      en: legalEn.find((page) => page.href === '/legal/conditions'),
    };
    const phrases = {
      fr: [
        "Un challenge collectif est proposé par l'équipe BENEX ATHLETIC.",
        "Son règlement, daté et numéroté, est publié sur sa page et s'ajoute à ces conditions ; une nouvelle version ne vaut que pour les sorties à venir.",
        'Participer est gratuit, et chaque personne reste juge de son effort.',
      ],
      en: [
        'A group challenge is run by the BENEX ATHLETIC team.',
        'Its rules, dated and numbered, are published on its page and add to these terms; a new version applies only to activities still to come.',
        'Taking part is free, and everyone remains the judge of their own effort.',
      ],
    };
    const mineurs = {
      fr: 'un challenge collectif ne montre jamais qui participe, ne classe personne',
      en: 'a group challenge never shows who takes part, ranks no one',
    };
    const lisible = (texte: string) => texte.replace(/\s+/g, ' ').replaceAll('’', "'");
    for (const langue of LANGUES) {
      const page = lisible(JSON.stringify(publiees[langue]?.sections));
      const brouillon = lisible(lire(BROUILLONS.conditions[langue]));
      for (const phrase of phrases[langue]) {
        expect(page).toContain(phrase);
        expect(brouillon).toContain(phrase);
      }
      expect(lisible(lire(BROUILLONS.mineurs[langue]))).toContain(mineurs[langue]);
    }
  });

  it('challenges collectifs : ce qui est gardé et ce qui se voit, au seuil du code, sur le site comme dans les brouillons', () => {
    const pages = {
      fr: legal.find((page) => page.href === '/legal/confidentialite'),
      en: legalEn.find((page) => page.href === '/legal/confidentialite'),
    };
    const phrases = {
      fr: [
        'la version et la langue du règlement que vous avez lu',
        'pour chaque sortie de la période, si elle compte et pourquoi',
        'additionne les distances, y compris celles de vos sorties privées, sans nom ni tracé',
        `Les sommes ne sont publiées qu'à partir de ${SEUIL_PUBLIC} participants.`,
        "Aucune page ne montre qui participe, et l'équipe ne voit que des nombres, sauf le pseudo des personnes sorties à un tirage au sort.",
        'ceux des semaines closes restent dans une somme qui ne désigne personne',
      ],
      en: [
        'the version and the language of the rules you read',
        'for each activity in the period, whether it counts and why',
        'adds up distances, including those of your private activities, without names or routes',
        `The sums are published only from ${SEUIL_PUBLIC} participants.`,
        'No page shows who takes part, and the team sees only numbers, except the username of people drawn.',
        'those of closed weeks stay in a sum that points to no one',
      ],
    };
    const lisible = (texte: string) => texte.replace(/\s+/g, ' ').replaceAll('’', "'");
    for (const langue of LANGUES) {
      const brouillon = lisible(lire(BROUILLONS.politique[langue]));
      const page = lisible(JSON.stringify(pages[langue]?.sections));
      for (const phrase of phrases[langue]) {
        expect(page, langue).toContain(phrase);
        expect(brouillon, langue).toContain(phrase);
      }
      expect(lire(BROUILLONS.registre[langue])).toMatch(/^### T23 — /m);
    }
  });

  it('clubs : ce qui est gardé, qui le voit et ce que devient un club, sur le site comme dans les brouillons', () => {
    const phrases = {
      confidentialite: {
        fr: [
          'vos réponses aux sorties (oui, peut-être ou non)',
          'les invitations que vous créez, dont seule une empreinte du lien est gardée',
          'Un courriel ne les double que si vous le demandez, et ne donne aucun détail.',
          `le titre et le jour de ses prochaines sorties, et le nombre de ses membres à partir de ${SEUIL_PUBLIC}`,
          "Les membres du club voient en plus le lieu et l'heure des sorties",
          'Une invitation montre le nom et la présentation du club à toute personne qui a le lien.',
          'La liste des clubs publics est proposée aux moteurs de recherche ; les pages des clubs ne le sont pas.',
          'passe au membre du plus haut rôle, puis au plus ancien',
          'Les sorties que vous avez proposées à un club lui restent, sans lien avec vous.',
        ],
        en: [
          'your replies to runs (yes, maybe or no)',
          'the invitations you create, of which only a hash of the link is kept',
          'An email repeats them only if you ask for it, and gives no detail.',
          `the title and day of its upcoming runs, and the number of its members from ${SEUIL_PUBLIC}`,
          'Club members also see the place and time of the runs',
          "An invitation shows the club's name and description to anyone who has the link.",
          "The list of public clubs is offered to search engines; the clubs' own pages are not.",
          'passes to the member with the highest role, then to the longest-standing one',
          'The runs you proposed to a club stay with it, with no link to you.',
        ],
      },
      conditions: {
        fr: [
          'La personne qui propose une sortie de club ou un événement répond de son lieu, de son déroulement, de sa sécurité et des autorisations nécessaires.',
          "La personne retirée en est prévenue ; elle ne peut pas revenir tant que ce retrait n'est pas levé.",
          'le club passe au membre du plus haut rôle, puis au plus ancien ; sans autre membre, il est supprimé.',
        ],
        en: [
          'The person who proposes a club run or an event is responsible for its place, its running, its safety and the permits it needs.',
          'The person removed is told about it and cannot come back until the removal is lifted.',
          'the club passes to the member with the highest role, then to the longest-standing one; with no other member, it is deleted.',
        ],
      },
    };
    const brouillons = { confidentialite: BROUILLONS.politique, conditions: BROUILLONS.conditions };
    const lisible = (texte: string) => texte.replace(/\s+/g, ' ').replaceAll('’', "'");
    for (const sujet of ['confidentialite', 'conditions'] as const) {
      const pages = { fr: legal, en: legalEn };
      for (const langue of LANGUES) {
        const page = pages[langue].find(({ href }) => href === `/legal/${sujet}`);
        const publiee = lisible(JSON.stringify(page?.sections));
        const brouillon = lisible(lire(brouillons[sujet][langue]));
        for (const phrase of phrases[sujet][langue]) {
          expect(publiee, `${sujet}, ${langue}`).toContain(phrase);
          expect(brouillon, brouillons[sujet][langue]).toContain(phrase);
        }
      }
    }
    // Les deux registres disent la même durée, et les deux séries de règles pour les mineurs ce qu'un visiteur voit d'un club.
    for (const langue of LANGUES) {
      expect(lisible(lire(BROUILLONS.registre[langue]))).toContain(phrases.confidentialite[langue][7]);
      expect(lisible(lire(BROUILLONS.mineurs[langue]))).toContain(
        langue === 'fr' ? 'jamais un pseudo, un lieu ni une heure' : 'never a username, a place or a time',
      );
    }
  });

  it('partenaires et tirages : ce que lit une marque, ce qui est gardé, et la même chose sur le site et dans les brouillons', () => {
    const phrases = {
      confidentialite: {
        fr: [
          'quand vous demandez un code offert par une marque, le site garde lequel et à quelle date',
          "le site n'en garde que le nombre et une empreinte",
          "l'entreprise, votre nom, votre adresse courriel, votre message, la langue et la version de l'accord que vous avez lu",
          `Une marque qui soutient un challenge lit des totaux, à partir de ${SEUIL_PUBLIC} personnes`,
          'Elle ne reçoit jamais un nom, un pseudo, une adresse, une sortie ni une donnée de santé.',
          'les codes de partenaires que vous avez lus, vos accès à une marque, les tirages où votre compte est sorti',
          'Votre place dans un tirage au sort reste, sans lien avec vous.',
        ],
        en: [
          'when you ask for a code offered by a brand, the site keeps which one and when',
          'the site keeps only their number and a hash of the list',
          'the company, your name, your email address, your message, the language and the version of the agreement you read',
          `A brand that supports a challenge reads totals, from ${SEUIL_PUBLIC} people`,
          'It never receives a name, a username, an address, an activity or health data.',
          'the partner codes you read, your access to a brand, the draws your account came out of',
          'Your place in a draw stays, with no link to you.',
        ],
      },
      conditions: {
        fr: [
          "sa page la nomme, avec la mention d'un partenariat commercial",
          'Un lot ne se gagne que si la page du challenge annonce un concours et ses règles',
          'une seule chance par personne et par tirage, quelle que soit la distance courue',
        ],
        en: [
          'its page names it, with the mention of a commercial partnership',
          'A prize can only be won if the challenge page announces a contest and its rules',
          'one chance per person and per draw, whatever the distance run',
        ],
      },
    };
    const brouillons = { confidentialite: BROUILLONS.politique, conditions: BROUILLONS.conditions };
    const lisible = (texte: string) => texte.replace(/\s+/g, ' ').replaceAll('’', "'");
    for (const sujet of ['confidentialite', 'conditions'] as const) {
      const pages = { fr: legal, en: legalEn };
      for (const langue of LANGUES) {
        const publiee = lisible(JSON.stringify(pages[langue].find(({ href }) => href === `/legal/${sujet}`)?.sections));
        const brouillon = lisible(lire(brouillons[sujet][langue]));
        for (const phrase of phrases[sujet][langue]) {
          expect(publiee, `${sujet}, ${langue}`).toContain(phrase);
          expect(brouillon, brouillons[sujet][langue]).toContain(phrase);
        }
      }
    }
    // Le registre a une fiche par traitement ; l'accord du formulaire y est mot pour mot, avec sa version.
    const titres = { fr: 'Demande de partenariat', en: 'Partnership request' };
    for (const langue of LANGUES) {
      const registre = lire(BROUILLONS.registre[langue]);
      for (const fiche of ['T25', 'T26', 'T27']) expect(registre).toMatch(new RegExp(`^### ${fiche} — `, 'm'));
      expect(registre).toContain(`**${titres[langue]}** (version ${ACCORD_DEMANDE.version})`);
      expect(citationApres(registre, titres[langue])).toBe(ACCORD_DEMANDE.textes[langue]);
      // Le nombre de validations qui bloquent un concours réel est celui du code.
      expect(lisible(registre)).toContain(
        langue === 'fr'
          ? `${VALIDATIONS_CONCOURS.length} validations écrites`
          : `${VALIDATIONS_CONCOURS.length} written validations`,
      );
    }
    expect(lire('efvp.fr.md')).toContain('fiches T1 à T29');
    expect(lire('pia.en.md')).toContain('entries T1 to T29');
  });

  it('indicateurs de l’équipe : la même phrase sur le site et dans les brouillons, et une fiche au registre', () => {
    const phrases = {
      fr: [
        "calculés à chaque ouverture à partir des dates d'inscription, du journal, des semaines validées et des codes lus",
        "Une proportion ne s'affiche qu'à partir de cinq comptes, aucun nombre ne dit de qui il s'agit, et rien n'en est gardé",
        "Les activités importées de Strava n'y comptent jamais",
      ],
      en: [
        'calculated each time they are opened from sign-up dates, the log, completed weeks and codes read',
        'A proportion is shown only from five accounts up, no number says who it is about, and none is kept',
        'Activities imported from Strava never count in them',
      ],
    };
    expect(SEUIL_PUBLIC).toBe(5);
    const lisible = (texte: string) => texte.replace(/\s+/g, ' ').replaceAll('’', "'");
    const pages = { fr: legal, en: legalEn };
    for (const langue of LANGUES) {
      const page = pages[langue].find(({ href }) => href === '/legal/confidentialite');
      for (const phrase of phrases[langue]) {
        expect(lisible(JSON.stringify(page?.sections)), langue).toContain(phrase);
        expect(lisible(lire(BROUILLONS.politique[langue])), BROUILLONS.politique[langue]).toContain(phrase);
      }
      expect(lire(BROUILLONS.registre[langue])).toMatch(/^### T28 — .*[\s\S]*`lib\/serveur\/indicateurs\.ts`/m);
    }
  });

  it('récap de course : calculé sans copie, image faite chez la personne ; la même phrase sur le site et dans les brouillons', () => {
    const phrases = {
      fr: [
        'un mois ou une année de course, calculés à partir de votre journal à chaque ouverture, sans en garder de copie',
        "Son image se dessine dans votre navigateur et ne nous est jamais envoyée ; si vous la partagez, elle va à l'application que vous choisissez",
        'Les sorties importées de Strava ne figurent jamais sur cette image',
      ],
      en: [
        'a month or a year of running, calculated from your log each time you open it, with no copy kept',
        'Its image is drawn in your browser and is never sent to us; if you share it, it goes to the app you choose',
        'Activities imported from Strava never appear on this image',
      ],
    };
    const lisible = (texte: string) => texte.replace(/\s+/g, ' ').replaceAll('’', "'");
    const pages = { fr: legal, en: legalEn };
    for (const langue of LANGUES) {
      const page = pages[langue].find(({ href }) => href === '/legal/confidentialite');
      for (const phrase of phrases[langue]) {
        expect(lisible(JSON.stringify(page?.sections)), langue).toContain(phrase);
        expect(lisible(lire(BROUILLONS.politique[langue])), BROUILLONS.politique[langue]).toContain(phrase);
      }
      // Rien n'est gardé : le récap est un usage du journal (T5), pas un traitement de plus.
      expect(lire(BROUILLONS.registre[langue])).toMatch(/`lib\/serveur\/journal\.ts`.*`lib\/serveur\/recap\.ts`/);
    }
  });

  it('Performance Lab : ce qui est gardé, qui le voit et ce que le retrait efface, sur le site comme dans les brouillons', () => {
    const phrases = {
      fr: [
        'des temps estimés et des comparaisons de sorties, calculés à partir de votre journal',
        "Un temps estimé s'affiche toujours comme tel, avec sa marge",
        "Les sorties importées de Strava n'y entrent jamais",
        "elles ne sont gardées qu'avec votre accord exprès « Performance Lab »",
        'La valeur de chaque mesure, vos notes et vos rapports sont chiffrés dans la base, avec une clé gardée ailleurs',
        "Au retrait de l'accord, vos mesures et les rapports qui en reprennent sont effacés",
      ],
      en: [
        'estimated times and comparisons between runs, calculated from your log',
        'An estimated time is always shown as such, with its margin',
        'Activities imported from Strava never enter it',
        'they are kept only with your express “Performance Lab” consent',
        'The value of each measurement, your notes and your reports are encrypted in the database, with a key kept elsewhere',
        'When you withdraw your consent, your measurements and the reports that include them are erased',
      ],
    };
    const vue = {
      fr: "Ni les membres, ni les coachs, ni les marques, ni l'équipe BENEX ATHLETIC ne le voient.",
      en: 'Neither members, nor coaches, nor brands, nor the BENEX ATHLETIC team can see it.',
    };
    const personne = {
      fr: 'votre Performance Lab (mesures, météo notée, comparaisons et rapports)',
      en: 'your Performance Lab (measurements, noted weather, comparisons and reports)',
    };
    const lisible = (texte: string) => texte.replace(/\s+/g, ' ').replaceAll('’', "'");
    const pages = { fr: legal, en: legalEn };
    for (const langue of LANGUES) {
      const page = lisible(
        JSON.stringify(pages[langue].find(({ href }) => href === '/legal/confidentialite')?.sections),
      );
      const politique = lisible(lire(BROUILLONS.politique[langue]));
      for (const phrase of phrases[langue]) {
        expect(page, langue).toContain(phrase);
        expect(politique, BROUILLONS.politique[langue]).toContain(phrase);
      }
      expect(page, langue).toContain(vue[langue]);
      // Rendu à la personne dans son export, et cité dans la ligne « personne, sauf vous » du brouillon.
      expect(page, langue).toContain(personne[langue]);
      expect(politique, BROUILLONS.politique[langue]).toContain(personne[langue]);
      const registre = lire(BROUILLONS.registre[langue]);
      expect(registre).toMatch(/^### T29 — Performance Lab .*[\s\S]*`lib\/serveur\/lab\.ts`/m);
      // Les nombres du registre sont ceux du code.
      for (const max of [MESURES_MAX, COMPARAISONS_MAX, RAPPORTS_MAX]) {
        expect(section(registre, '### T29', '## 4.')).toMatch(new RegExp(`\\b${max} `));
      }
    }
  });

  it('second facteur : son secret est dit chiffré partout, comme le code le garde', () => {
    const lisible = (texte: string) => texte.replace(/\s+/g, ' ');
    for (const langue of LANGUES) {
      const registre = section(lire(BROUILLONS.registre[langue]), '### T21', '### T22');
      expect(registre).toContain('AES-256-GCM');
      expect(registre).toContain('`lib/serveur/coffre.ts`');
      const mot = langue === 'fr' ? 'gardé chiffré sur le serveur' : 'kept encrypted on the server';
      expect(lisible(lire(BROUILLONS.politique[langue]))).toContain(mot);
      expect(JSON.stringify(langue === 'fr' ? legal : legalEn)).toContain(mot);
    }
  });

  it('les textes des accords et leur version sont ceux du code, dans chaque langue', () => {
    const fr = lire(BROUILLONS.registre.fr);
    const en = lire(BROUILLONS.registre.en);
    for (const type of TYPES_CONSENTEMENT) {
      const { version, textes } = TEXTES_CONSENTEMENT[type];
      expect(fr).toContain(`> ${textes.fr.texte}`);
      expect(fr).toContain(`**${textes.fr.titre}** (type \`${type}\`, version ${version})`);
      expect(citationApres(fr, textes.fr.titre)).toBe(textes.fr.texte);
      // Le texte anglais présenté sur la page anglaise est celui du registre anglais, mot pour mot.
      expect(en).toContain(`**${textes.en.titre}** (type \`${type}\`, version ${version})`);
      expect(citationApres(en, textes.en.titre)).toBe(textes.en.texte);
    }
    // L'avertissement du coaching cité dans les conditions est à la version du code.
    const versionCoaching = TEXTES_CONSENTEMENT['avertissement-coaching'].version;
    expect(lire(BROUILLONS.conditions.fr)).toContain(`version ${versionCoaching}`);
    expect(lire(BROUILLONS.conditions.en)).toContain(`version ${versionCoaching}`);
  });

  it('le prix de l’abonnement reste celui du code, avec la phrase déjà publiée', () => {
    const dollars = PRIX_ABONNEMENT_HT_CENTS / 100;
    expect(dollars).toBe(35);
    expect(lire(BROUILLONS.conditions.fr)).toContain(
      `L'abonnement mensuel est proposé à ${dollars} $ CA HT par mois, taxes en sus (TPS et TVQ au Québec).`,
    );
    expect(lire(BROUILLONS.conditions.en)).toContain(`CA$${dollars} per month before taxes`);
  });

  it('chaque fichier du dépôt cité entre accents graves existe', () => {
    const noms = ['README.md', ...Object.values(BROUILLONS).flatMap((b) => [b.fr, b.en])];
    for (const nom of noms) {
      const texte = lire(nom);
      for (const [, chemin = ''] of texte.matchAll(
        /`((?:app|components|lib|tests|scripts|docs|public|db)\/[^`\s]*)`/g,
      )) {
        expect(existsSync(join(RACINE, chemin)), `${nom} cite ${chemin}`).toBe(true);
      }
      for (const [, voisin = ''] of texte.matchAll(/`([a-z-]+\.(?:fr|en)\.md)`/g)) {
        expect(existsSync(join(DOSSIER, voisin)), `${nom} cite ${voisin}`).toBe(true);
      }
    }
  });
});
