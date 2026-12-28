/**
 * Accords déjà donnés, sous un texte remplacé depuis. Chaque texte est gardé mot pour mot, avec le nom que la plateforme
 * portait alors : l'export rend à la personne ce qu'elle a réellement lu, et la preuve de son accord reste lisible.
 *
 * Rien ici ne vaut pour la version en vigueur (lib/domain/consentements.ts) : un accord ancien n'autorise rien de
 * nouveau, il est redemandé. Ces textes ne changent plus jamais ; tests/unit/consentements.test.ts en garde l'empreinte.
 * Une version absente d'ici n'a été présentée que pendant la construction, sous des textes qui ont varié : l'export ne
 * peut pas dire lequel a été lu, et le dit par `null`. Réservé au serveur : aucune page ne montre ces textes.
 */
import type { Locale } from '@/lib/i18n/locales';
import { TEXTES_CONSENTEMENT, type TexteConsentement, type TexteLu, type TypeConsentement } from './consentements';

const TEXTES_REMPLACES: Readonly<Record<TypeConsentement, readonly TexteConsentement[]>> = {
  sante: [
    {
      version: '2026-12-22',
      textes: {
        fr: {
          titre: 'Fréquence cardiaque de mes sorties importées',
          texte:
            'J’accepte que BENEX ATHLETIC garde la fréquence cardiaque moyenne et maximale des fichiers que j’importe, pour l’afficher dans mon journal. Ce sont des données de santé : elles ne sont visibles que par moi. Ni les autres membres, ni les coachs, ni l’assistant ne les voient, et elles ne servent à aucune autre fin. Je peux retirer cet accord à tout moment : les valeurs déjà gardées sont alors effacées.',
        },
        en: {
          titre: 'Heart rate of my imported activities',
          texte:
            'I agree that BENEX ATHLETIC keeps the average and maximum heart rate of the files I import, to show it in my log. This is health data: it is visible only to me. Neither other members, nor coaches, nor the assistant see it, and it serves no other purpose. I can withdraw this consent at any time: the values already kept are then erased.',
        },
      },
    },
  ],
  'avertissement-coaching': [
    {
      version: '2026-12-22',
      textes: {
        fr: {
          titre: 'Avertissement de responsabilité du coaching',
          texte:
            'Le coaching BENEX ATHLETIC est un accompagnement sportif. Il ne remplace ni un avis médical, ni un diagnostic, ni un traitement. Avant de commencer ou d’augmenter l’entraînement, en cas de douleur, de malaise, de maladie, de grossesse ou de blessure, je consulte un professionnel de la santé. Je reste seul juge de mon effort : j’adapte ou j’arrête une séance au moindre doute. Les allures et les plans proposés sont des repères, à valider avec mon coach.',
        },
        en: {
          titre: 'Coaching liability notice',
          texte:
            'BENEX ATHLETIC coaching is sports guidance. It replaces neither medical advice, nor a diagnosis, nor a treatment. Before starting or increasing training, in case of pain, feeling unwell, illness, pregnancy or injury, I see a health professional. I remain the judge of my effort: I adapt or stop a session at the slightest doubt. The paces and plans proposed are benchmarks, to be validated with my coach.',
        },
      },
    },
  ],
  recuperation: [
    {
      version: '2026-12-24',
      textes: {
        fr: {
          titre: 'Bilans de récupération et alertes de santé',
          texte:
            'J’accepte que BENEX ATHLETIC garde mes bilans de récupération (fatigue, durée et qualité du sommeil, note) et en tire des alertes de santé, avec mes séances et avec des mots comme « douleur » ou « blessure » dans le ressenti ou les notes de mes sorties. Ce sont des données de santé. Si un coach me suit, il en voit seulement la durée moyenne de mon sommeil et ces alertes, jamais mes réponses ni mes notes. Quand il confirme une alerte, un message automatique la cite dans notre conversation, que l’équipe peut aussi ouvrir. Ni les autres membres ni l’assistant ne les voient, et elles ne servent à aucune autre fin. Ces alertes ne sont pas un diagnostic. Je peux retirer cet accord à tout moment : mes bilans, ces alertes et les messages automatiques qui les citent sont alors effacés.',
        },
        en: {
          titre: 'Recovery check-ins and health alerts',
          texte:
            'I agree that BENEX ATHLETIC keeps my recovery check-ins (fatigue, sleep duration and quality, note) and derives health alerts from them, together with my sessions and with French words such as “douleur” (pain) or “blessure” (injury) in the “How it felt” or “Notes” fields of my runs. This is health data. If a coach follows me, all they see of it is my average sleep duration and these alerts, never my answers or my notes. When they confirm an alert, an automatic message quotes it in our conversation, which the team can also open. Neither other members nor the assistant see them, and they serve no other purpose. These alerts are not a diagnosis. I can withdraw this consent at any time: my check-ins, these alerts and the automatic messages that mention them are then erased.',
        },
      },
    },
  ],
};

/** Texte lu au moment d'un accord : celui de sa version et de sa langue, ou null si cette version n'est pas gardée. */
export function texteAccepte(type: TypeConsentement, version: string, langue: Locale): TexteLu | null {
  const versions = [TEXTES_CONSENTEMENT[type], ...TEXTES_REMPLACES[type]];
  return versions.find((texte) => texte.version === version)?.textes[langue] ?? null;
}
