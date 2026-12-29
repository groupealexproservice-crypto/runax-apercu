import { SEUIL_PUBLIC } from '@/lib/domain/campagnes';
import { config } from '@/lib/config';
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { lignesConservation } from '@/lib/domain/conservation';
import { REGLES_COMMUNAUTE, REGLES_COMMUNAUTE_EN } from '@/lib/domain/moderation';
import { prixMensuel } from '@/lib/domain/taxes';
import { formaterDateLongue } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { ContenuPage } from './types';

/**
 * Pages légales en anglais : traduction du texte français en vigueur (`legal`, lib/contenu/runax.ts), section pour
 * section et paragraphe pour paragraphe (vérifié par tests/unit/langues.test.ts). Une modification du texte français
 * se reporte ici dans le même commit. Le vocabulaire est celui des brouillons anglais de docs/juridique et des durées
 * de conservation (« activities », « username », « profile description ») ; les écrans gardent leur nom dans
 * l'interface anglaise (« My space », « Import a run »). Les durées, les règles de la communauté et le prix viennent du
 * code, comme en français.
 *
 * Servies seulement si l'anglais l'est (RUNAX_LANGUES) ; traduction à relire, avec le texte français, par le juriste
 * (docs/a-confirmer.md, docs/decisions.md « Pages légales en anglais »).
 */
const avisModele = 'Template to be validated by a lawyer before publication. Translation to be reviewed.';
const versionEnVigueur = `Version of ${formaterDateLongue(POLITIQUE_VERSION, 'en')}.`;
const planDuSite = { href: '/plan-du-site', titre: 'Site map' };

export const legalEn: ContenuPage[] = [
  {
    href: '/legal/confidentialite',
    locale: 'en',
    parent: planDuSite,
    kicker: 'Legal',
    titre: 'Privacy policy',
    lead: `What data, why, for how long, and what your rights are. ${versionEnVigueur}`,
    etiquette: { variante: 'confirm', texte: avisModele },
    sections: [
      {
        titre: 'Person in charge',
        paragraphes: [
          config.privacyOfficer.name && config.privacyOfficer.email
            ? `Person in charge of the protection of personal information: ${config.privacyOfficer.name}, ${config.privacyOfficer.email}.`
            : 'Person in charge of the protection of personal information: to be designated before the site opens (PRIVACY_OFFICER_NAME and PRIVACY_OFFICER_EMAIL variables).',
        ],
      },
      {
        titre: 'Data collected',
        paragraphes: [
          'To create an account: a public username, an email address and a password. The password is never stored in plain text: only a hash computed with a key derivation algorithm (scrypt) is kept.',
          'To check the minimum age, which depends on the country (13 to 16): your country or region of residence and your date of birth. Only the country and the minimum age applied are kept; your date of birth is not stored.',
          'Your email address is used to sign in and to receive messages about the security of your account: a link to confirm the address, a link to choose a new password, a notice when the password is changed, a link to confirm a new address, a notice sent to the old address with a link to restore it if it was not you, and a notice sent to the address replaced by such a restoration. You choose their language (French or English). Only if you ask for it, an email also tells you about a change, a cancellation or a reminder of a run in your clubs, without details. No newsletter or advertising is sent.',
          "If you record activities: the date, type, sport, terrain, title, distance, duration, elevation gain and the notes you enter. An activity is private by default. For an activity read from a file or tracked live, the start time and your device's time zone are kept too, to count it on the right day and to spot the same one twice; no one else sees them.",
          'If you take part in the community: your username, your profile description, whether your profile is public, the activities you share, kudos, your comments and your reports.',
          "If the team hides one of your posts or takes a measure on your profile: the moderation decision (content or measure concerned, rule applied, the team's explanation, dates), then any appeal you make and the team's response. For a measure on a profile, the decision also keeps the removed username, while the decision is in force, so that no one else takes it, and the removed profile description, for the duration of the appeal, so that it can be given back to you.",
          `GPX, TCX and FIT files imported into the Import a run tool are analyzed in your browser and are never sent to ${MARQUE}. Before the first import, you choose whether their GPS positions may be used for calculations (distance, pace per kilometre, profile, route); without your consent, no position is used in any calculation or display. If you save the run, the following are kept: the date and the start time, the figures of the session (distance, duration, elevation gain, cadence, laps, time per kilometre) and a fingerprint of the file, used only to spot a duplicate.`,
          `Health data: the heart rate (average and maximum) from an imported file is kept only with your express consent, given in My space › Privacy and data. Without this consent, it is never sent to ${MARQUE}. You can withdraw your consent at any time: the stored values are then erased.`,
          'Consents: each specific consent (health data, recovery check-ins, coaching liability notice) is kept with its date and the version of the text read, even after it is withdrawn, as proof for as long as the account exists.',
          `GPS positions: no latitude or longitude is sent to ${MARQUE} or saved, whether the run comes from a file or from live tracking. Live tracking asks for your location only after you agree. If you save a run with its positions, your browser turns them into a drawing of the route, without coordinates, without the first and last 200 metres and without your privacy zones; only this drawing is sent and kept. A track of 600 m or less gives no drawing. The shape of the drawing may still let someone who knows the place recognize it: you can delete the drawing alone, without deleting the run.`,
          'If a coach follows you: the messages in your thread (author, text, date). Automatic messages sent when your coach confirms an alert are marked as such.',
          'Recovery check-ins: your fatigue, sleep and a note are kept only with your express “recovery” consent, given in My space. A health alert comes from these check-ins and your sessions, or from French words such as “douleur” (pain) in the notes of a run. Without this consent, no check-in is kept and no health alert is calculated. When you withdraw it, check-ins, health alerts and the automatic messages citing them are erased.',
          'Training load: the weekly load, alerts (rising load, repeated high effort, no session in 7 days) and reminders, if you ask for them, are calculated automatically from the sessions you log. They are guides, not medical advice; no decision is made without a person.',
          'Run recap: a month or a year of running, calculated from your log each time you open it, with no copy kept. Its image is drawn in your browser and is never sent to us; if you share it, it goes to the app you choose. Activities imported from Strava never appear on this image.',
          'Your shoes, if you describe any: the name of each pair, the kilometres already run and the pair worn for each run. No one else sees them.',
          'A camp you are interested in, if you say so: the team sees your username, your email address, the language of the page and the date.',
          'Runner profile: your discipline, goal, level and availability are used to suggest Academy modules. This profile stays private: your coach does not see it.',
          'Academy quizzes: your answers, your result and the date of each attempt. No one else sees them, and you can erase them.',
          'Clubs, challenges and events: what you create (name, description, dates, place and time), your memberships, your role and your sign-ups. A confirmed email address is needed to create one, and to join a club. In a club: your posts, your replies to runs (yes, maybe or no), the invitations you create, of which only a hash of the link is kept, and, if someone running the club removes you, that removal and its date. Who actually came to a run is never recorded. Rankings and a club’s consistency count only shared activities, never activities imported from Strava.',
          'Notifications from your clubs and your challenges: their type, their date and what they are about, without any text. You choose in My space which ones you receive. An email repeats them only if you ask for it, and gives no detail.',
          'Group challenges, run by the team: the date you joined or left, the version and the language of the rules you read, then, for each activity in the period, whether it counts and why. A confirmed email address is needed to take part; you can leave at any time. Activities imported from Strava never count.',
          'Partners of a group challenge: when you ask for a code offered by a brand, the site keeps which one and when. If the team opens a brand’s space to your account, it keeps that access and its date.',
          'Draws, for a trial by the team or a contest: the list of people who completed the week is calculated, then forgotten; the site keeps only their number and a hash of the list. For each person drawn, it keeps the prize and the step: to check, checked, prize accepted, prize received, or set aside with the reason.',
          'A brand’s request, from the Partners page: the company, your name, your email address, your message, the language and the version of the agreement you read. Only the team reads it.',
          'Team indicators: a few overall numbers, calculated each time they are opened from sign-up dates, the log, completed weeks and codes read. They tell how many accounts run in their first week, come back or complete a week. A proportion is shown only from five accounts up, no number says who it is about, and none is kept. Activities imported from Strava never count in them.',
          'Second factor, if you turn it on: your authenticator app secret, kept on the server, and your backup codes, kept as a hash. They are never shown to the team.',
        ],
      },
      {
        titre: 'Cookies and session',
        paragraphes: [
          'A session cookie (runax-session) keeps you signed in for 30 days. It is necessary for the account to work; it is used neither for advertising nor for audience measurement. On the server, only a hash of the session is kept.',
          'No audience measurement or advertising tool is installed. The cookie banner lets you refuse non-essential cookies. Your choice is remembered in your browser, with its date, for six months; you are then asked again.',
          `So that ${MARQUE} can be installed as an app and show a page when there is no connection, your browser keeps a copy of this offline page and of the site's technical files (scripts, styles, fonts). These files are the same for everyone and contain no information about you: no page of your space or of the community is kept on your device. You can erase them by deleting the site's data in your browser.`,
          `At your request, the Import a run tool also keeps your choice about GPS positions and your privacy zones in your browser. None of this is sent to ${MARQUE}; you can erase it at any time from the tool.`,
          `The light or dark theme you choose is kept in your browser (runax-theme). Nothing is sent to ${MARQUE}.`,
        ],
      },
      {
        titre: 'Who sees what',
        paragraphes: [
          'A private activity is visible only to you. A shared activity is visible to signed-in members, in the community feed. People who are not signed in see no member activities.',
          `The ${MARQUE} team views a private activity only when it is the subject of an open report. A reported activity or comment may be hidden by the team. On a reported profile, the team may replace the username with a neutral username or remove the profile description; the rest of the profile and the activities do not change.`,
          "When content is hidden or a measure is taken on a profile, the person concerned reads the rule applied and the team's explanation in My space › Moderation, and can appeal. The person who reported is never named to the person concerned, and sees only the outcome of the report, without the explanation addressed to the person concerned.",
          'You can block a member: they no longer see your activities, your comments or your profile, and vice versa.',
          `A club chooses who sees it: everyone, even without an account, site members, or its own members only. A person who is not a member reads its name, its description, the title and day of its upcoming runs, and the number of its members from ${SEUIL_PUBLIC}. Club members also see the place and time of the runs and, for each member, their username, their role, their posts, their “yes” or “maybe” replies, and the number of weeks, over the last four, in which they shared a run. Its administration also sees who was removed from it. An invitation shows the club’s name and description to anyone who has the link. The list of public clubs is offered to search engines; the clubs’ own pages are not.`,
          `The total of a group challenge adds up distances, including those of your private activities, without names or routes. The sums are published only from ${SEUIL_PUBLIC} participants. No page shows who takes part, and the team sees only numbers, except the username of people drawn.`,
          `A brand that supports a challenge reads totals, from ${SEUIL_PUBLIC} people: sign-ups, active people, activities, kilometres, completed weeks and codes read. It never receives a name, a username, an address, an activity or health data. Its mention on the challenge page is the same for everyone.`,
          `The drawing of the route is visible to you, and to your coach while coaching is active. The ${MARQUE} team can open it only for a shared or reported activity, and each viewing is recorded in its log. It is never shown to members.`,
          'A coach who follows you sees your username, their programmes, your logged sessions (title, date, distance, duration, pace, elevation, effort), your saved plans, your timed tests, your target race and the runs you tick in the performance lab, your training alerts (rising load, repeated high effort, no session in 7 days), your messages and the route drawing; your average sleep duration and your health alerts only with the “recovery” consent. They see neither your email, heart rate, notes, check-in details, runner profile nor your activities imported from Strava. What they will see is shown to you before you accept the coaching.',
          `The ${MARQUE} team can read or write in an athlete–coach thread when needed; each read and each write is recorded in its log, and its messages show as coming from the team.`,
          `Heart rate is visible only to you, even on a shared activity: neither members, nor coaches, nor the ${MARQUE} team can see it.`,
        ],
      },
      {
        titre: 'Export and deletion',
        paragraphes: [
          'From My space, you can download your data as a JSON file, including the history of your consents, the stored heart rate, your recovery check-ins, your messages, the clubs, challenges and events you created or joined, your posts, your invitations, your replies and your notifications, your part in group challenges, the partner codes you read, your access to a brand, the draws your account came out of, your requests of interest in a camp, your Academy quiz attempts, your reports with their outcome, and the moderation decisions concerning your content or your profile, with the removed username and profile description while they are kept. The export contains neither your password nor the hash of your sessions, nor the names of the people who reported your content.',
          'You can edit your profile and your activities at any time. Deleting your account removes your sessions, your activities, their comments and kudos, your shoes, your check-ins, your alerts, your messages with a coach, the challenges and events you created, your club posts, your invitations, your replies to runs and your notifications, the partner codes you read, your access to a brand, your requests of interest in a camp, your quiz attempts, your blocks, your own reports, the moderation decisions concerning your content or your profile, the history of your consents, and pending links and emails. A club you are responsible for passes to the member with the highest role, then to the longest-standing one; with no other member, it is deleted. The runs you proposed to a club stay with it, with no link to you. In a group challenge, your kilometres from weeks still open leave the total; those of closed weeks stay in a sum that points to no one. Your place in a draw stays, with no link to you.',
        ],
      },
      {
        titre: 'Retention',
        paragraphes: [
          'Each piece of data is kept only as long as its purpose requires. What belongs to your account goes with it; the rest has a fixed period, at the end of which the server deletes it automatically. A moderation decision remains in force for as long as the account of the person concerned exists, to allow appeals and responses to access requests.',
        ],
        liste: lignesConservation('en'),
      },
      {
        titre: 'After the account is deleted',
        paragraphes: [
          'Reports that other members made about your content are kept, without that content, until the end of their retention period, for moderation.',
          "The team log keeps a record of the deletion, with its date and the account's internal identifier, without the username or email address, so that it can be proven that the deletion was done.",
          'Your data may remain in encrypted backup copies until they are rotated. If a copy is restored, the deletion of your account is applied again before the service is put back online.',
          'No connection to Strava is active. If such a connection is opened, its data will neither be shared with other members nor used by artificial intelligence.',
        ],
      },
      {
        titre: 'Your rights',
        paragraphes: [
          "Under Québec's Law 25, you can request access to your personal information, its correction or its deletion, and withdraw your consent, subject to legal requirements.",
        ],
      },
      {
        titre: 'Hosting',
        paragraphes: ['The hosting location will be specified when the site goes live.'],
      },
    ],
  },
  {
    href: '/legal/conditions',
    locale: 'en',
    parent: planDuSite,
    kicker: 'Legal',
    titre: 'Terms of use',
    lead: `The rules for accessing the site and the subscription, pending their final version. ${versionEnVigueur}`,
    etiquette: { variante: 'confirm', texte: avisModele },
    sections: [
      {
        titre: 'Purpose',
        paragraphes: [`These terms govern access to the ${MARQUE} site and its content.`],
      },
      {
        titre: 'Subscription',
        paragraphes: [
          `Human coaching is offered by subscription, at ${prixMensuel('en')} per month, plus taxes (GST and QST in Québec). It is not on sale yet. The cancellation terms will be published before payments open.`,
        ],
      },
      {
        titre: 'Content',
        paragraphes: [
          'The content is for information. It replaces neither a coach nor a health professional. Plans are examples until they are validated.',
        ],
      },
      {
        titre: 'Group challenges',
        paragraphes: [
          `A group challenge is run by the ${MARQUE} team. Its rules, dated and numbered, are published on its page and add to these terms; a new version applies only to activities still to come. Taking part is free, and everyone remains the judge of their own effort.`,
          'A brand may support a challenge: its page names it, with the mention of a commercial partnership. A code is offered by the brand, under the conditions written next to it. A prize can only be won if the challenge page announces a contest and its rules; one chance per person and per draw, whatever the distance run. A sample challenge gives nothing to win.',
        ],
      },
      {
        titre: 'Clubs and events between members',
        paragraphes: [
          `A club, a challenge between members or an event is created by a member, not by the ${MARQUE} team. The person who proposes a club run or an event is responsible for its place, its running, its safety and the permits it needs. No entry fee is collected on the site.`,
          'A club’s leaders and administration can remove a post; its administration gives roles and can remove a person from the club. The person removed is told about it and cannot come back until the removal is lifted. When the person responsible leaves or deletes their account, the club passes to the member with the highest role, then to the longest-standing one; with no other member, it is deleted.',
        ],
      },
      {
        titre: 'Community rules',
        paragraphes: [
          'Shared activities, comments, profiles, clubs and their posts, challenges and events follow these rules. A removal decision always cites one of them.',
        ],
        liste: REGLES_COMMUNAUTE.map(
          (r) => `${REGLES_COMMUNAUTE_EN[r.id].libelle}: ${REGLES_COMMUNAUTE_EN[r.id].description}`,
        ),
      },
      {
        titre: 'Reporting, removal and appeal',
        paragraphes: [
          `Any signed-in member can report an activity, a comment, a profile, a club, a club post, a challenge or an event from the page concerned. Each report is examined by a person on the ${MARQUE} team: no automated tool decides on a removal.`,
          "If content breaks a rule, the team hides it. If a profile breaks a rule through its username or profile description, the team replaces the username with a neutral username, removes the profile description, or both; the removed username cannot be taken by anyone, including the person concerned, while the decision is in force. The person concerned receives a notice by email, without details, and reads the statement of reasons in My space › Moderation: the content or measure concerned, the rule applied and the team's explanation. The name of the person who reported is never disclosed.",
          'The person concerned can appeal the decision once, free of charge, from My space, within six months of the decision. A person on the team re-examines the content or the profile and responds on the same page; if the appeal is upheld, the content is restored, or the original username and profile description are given back, except those the person has replaced in the meantime. If it is rejected, the removed profile description is erased.',
          `The person who reported follows the status of the report in My space › Moderation: under review, content removed or measure taken on the profile, reviewed without removal, or decision lifted after re-examination. To challenge a decision not to remove content, the person who reported can write to ${MARQUE} from the contact page.`,
          'These internal procedures do not deprive anyone of other remedies, in particular before the courts or, in the European Union, with a certified out-of-court dispute settlement body.',
        ],
      },
      {
        titre: 'Intellectual property',
        paragraphes: [`${MARQUE} content belongs to ${MARQUE}. Third-party elements are listed on the licences page.`],
      },
    ],
  },
  {
    href: '/legal/avertissement-sante',
    locale: 'en',
    parent: planDuSite,
    kicker: 'Legal · Health',
    titre: 'Health notice',
    lead: 'Health content is information. It makes no diagnosis.',
    etiquette: { variante: 'confirm', texte: avisModele },
    sante: 'general',
    sections: [
      {
        titre: 'Information, not diagnosis',
        paragraphes: [
          'Information on health, prevention and recovery is general. It replaces neither a diagnosis nor a treatment.',
        ],
      },
      {
        titre: 'Stop and see a professional',
        paragraphes: [
          'If you have pain, an injury, unusual shortness of breath, feel unwell, have palpitations or notice any worrying sign, stop exercising and see a health professional.',
        ],
      },
      {
        titre: 'Ask before you start',
        paragraphes: [
          "If you have a heart, respiratory or metabolic condition, if you are pregnant, or if you are returning to sport after a long break, ask your doctor's advice before following a plan.",
        ],
      },
    ],
  },
  {
    href: '/legal/licences',
    locale: 'en',
    parent: planDuSite,
    kicker: 'Legal',
    titre: 'Licences and credits',
    lead: 'The third-party elements used on the site and their licences.',
    sections: [
      {
        titre: 'Logo',
        paragraphes: [
          `The ${MARQUE} logo is a supplied file. Its outlines are used without modification; only its colour follows the theme of the page. The app icon uses its symbol.`,
        ],
      },
      {
        titre: 'Fonts',
        paragraphes: [
          'Barlow Condensed and Inter are used under the SIL Open Font License 1.1. The original English notices include copyright statements and the licence text.',
          'File sources: @fontsource/barlow-condensed (5.3.1) and @fontsource-variable/inter (5.3.2).',
        ],
        liens: [
          {
            href: '/licences/barlow-condensed-OFL-1.1.txt',
            texte: 'Barlow Condensed: original OFL 1.1 notice (English, text file)',
            hrefLang: 'en',
          },
          {
            href: '/licences/inter-OFL-1.1.txt',
            texte: 'Inter: original OFL 1.1 notice (English, text file)',
            hrefLang: 'en',
          },
        ],
      },
      {
        titre: 'Images and videos',
        paragraphes: [
          `No third-party photo or video is used at present. Media placeholders are marked "Photo to be provided" or "${MARQUE} video to be produced".`,
        ],
      },
    ],
  },
];
