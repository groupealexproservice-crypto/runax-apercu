import { config } from '@/lib/config';
import { prixMensuel } from '@/lib/domain/taxes';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { ContenuPage } from './types';

/**
 * Pages de la rubrique de la marque en anglais, et sortie de groupe à Montréal de la rubrique Communauté : traduction
 * du texte français en vigueur (lib/contenu/runax.ts), section pour section et paragraphe pour paragraphe (vérifié par
 * tests/unit/langues.test.ts). Une modification du texte français se reporte ici dans le même commit. Vocabulaire des
 * pages légales anglaises (« activities », « My space », « Import a run ») ; le prix vient du code, comme dans les
 * conditions.
 *
 * La page Athlète et coach n'est pas traduite : son palmarès attend la validation du coach (docs/decisions.md,
 * « Rubrique RUNAX en anglais »). La sortie de Montréal garde sa marque « à confirmer » : ni lieu, ni jour, ni heure
 * (docs/decisions.md, « Communauté en anglais »). Servies seulement si l'anglais l'est (RUNAX_LANGUES) ; traduction à
 * relire (docs/a-confirmer.md, point 7).
 */
export const faqEn: ContenuPage = {
  href: '/faq',
  locale: 'en',
  kicker: 'Help',
  titre: 'Frequently asked questions',
  lead: 'Short answers to the most frequent questions.',
  sections: [
    {
      titre: 'Is the site free?',
      paragraphes: [
        `Part of the learning content is available without an account. Human coaching, at ${prixMensuel('en')} per month before tax, is not on sale yet: payment is not in service.`,
      ],
    },
    {
      titre: `Can I use ${MARQUE} on my phone?`,
      paragraphes: ["The site works in your phone's browser. No app is published on the App Store or on Google Play."],
    },
    {
      titre: 'Are the plans personalised?',
      paragraphes: [
        'The plans from the generator are sample structures. They do not take your medical history into account and must be validated by a coach.',
      ],
    },
    {
      titre: 'Can I connect my watch?',
      paragraphes: [
        'Not yet. The Import a run tool reads the GPX, TCX or FIT files that you export from your watch. Direct connections to a watch account are not open.',
      ],
    },
    {
      titre: 'What happens to my data?',
      paragraphes: [
        'Your activities are private by default. You choose what you share, and you can export your data and delete your account from My space. The privacy policy covers the rest. This text is a template to be validated by a lawyer before publication.',
      ],
    },
  ],
};

export const contactEn: ContenuPage = {
  href: '/contact',
  locale: 'en',
  kicker: 'Contact',
  titre: `Write to ${MARQUE}`,
  lead: 'The contact form is not open yet. In the meantime, here is the contact address.',
  etiquette: { variante: 'neutral', texte: 'Form coming soon' },
  sections: [
    {
      titre: 'Contact address',
      paragraphes: [
        config.contactEmail
          ? `Write to ${config.contactEmail}. Reply within a few business days.`
          : 'The contact address will be published once confirmed.',
      ],
    },
  ],
};

export const sortieMontrealEn: ContenuPage = {
  href: '/communaute/sortie-montreal',
  locale: 'en',
  parent: { href: '/communaute', titre: 'Community' },
  kicker: 'Community · Group run',
  titre: 'Free group run in Montréal',
  lead: 'An open group running session. The practical details are still to be confirmed.',
  etiquette: { variante: 'confirm', texte: 'To be confirmed' },
  sante: 'general',
  sections: [
    {
      titre: 'What we know',
      paragraphes: ['A free group running session, open to runners who are comfortable with a group pace.'],
    },
    {
      titre: 'Still to be confirmed',
      paragraphes: ['This information will be published here as soon as it is confirmed.'],
      liste: [
        'The meeting place.',
        'The day and time.',
        'The distances and paces for each group.',
        'The registration terms and the number of spots.',
      ],
    },
    {
      titre: 'Before you come',
      paragraphes: [
        'Wear clothing suited to the weather and bring water. You take part at your own risk, as with any physical activity. If you have doubts about your health, see a professional first.',
      ],
    },
    {
      titre: 'Registration',
      paragraphes: ['Registration is not open yet. This page will be updated as soon as the information is confirmed.'],
    },
  ],
};

export const runaxEn: ContenuPage[] = [faqEn, contactEn, sortieMontrealEn];
