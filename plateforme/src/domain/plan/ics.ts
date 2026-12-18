/**
 * Export du plan au format iCalendar (RFC 5545) : un événement « toute la journée » par séance.
 * Aucun connecteur tiers : le fichier s'importe dans n'importe quel agenda.
 */
import { ajouterJours, type DateIso } from '../dates';
import type { Plan, SeancePlan } from './types';

export function echapperTexte(t: string): string {
  return t
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

const encodeur = new TextEncoder();

/** Plie une ligne à 75 octets au plus, sans couper un caractère UTF-8 (RFC 5545, 3.1). */
export function plierLigne(ligne: string): string[] {
  const lignes: string[] = [];
  let courante = '';
  let octets = 0;
  for (const car of ligne) {
    const n = encodeur.encode(car).length;
    const limite = lignes.length === 0 ? 75 : 74;
    if (octets + n > limite) {
      lignes.push(lignes.length === 0 ? courante : ` ${courante}`);
      courante = '';
      octets = 0;
    }
    courante += car;
    octets += n;
  }
  lignes.push(lignes.length === 0 ? courante : ` ${courante}`);
  return lignes;
}

const dateIcs = (d: DateIso) => d.replace(/-/g, '');
const horodatageIcs = (m: Date) =>
  m
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

const libellesEtat = {
  prevue: 'Prévue',
  faite: 'Faite',
  manquee: 'Manquée',
  reportee: 'Reportée',
} as const;

function evenement(plan: Plan, s: SeancePlan, stamp: string): string[] {
  const description = [
    ...s.blocs,
    s.intensite,
    `État : ${libellesEtat[s.etat]}.`,
    'Exemple. Plan à valider par un entraîneur.',
  ].join('\n');
  return [
    'BEGIN:VEVENT',
    `UID:${s.id}.${plan.id}@runax.ca`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dateIcs(s.date)}`,
    `DTEND;VALUE=DATE:${dateIcs(ajouterJours(s.date, 1))}`,
    `SUMMARY:${echapperTexte(`BENEX ATHLETIC · ${s.titre} (${s.dureeMin} min)`)}`,
    `DESCRIPTION:${echapperTexte(description)}`,
    'TRANSP:TRANSPARENT',
    `STATUS:${s.etat === 'manquee' ? 'CANCELLED' : 'CONFIRMED'}`,
    'END:VEVENT',
  ];
}

export function planVersIcs(plan: Plan, maintenant: Date): string {
  const stamp = horodatageIcs(maintenant);
  const lignes = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BENEX ATHLETIC//Plan d’entraînement//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${echapperTexte('BENEX ATHLETIC · Mon plan (exemple)')}`,
    ...plan.semaines.flatMap((s) => s.seances.flatMap((x) => evenement(plan, x, stamp))),
    'END:VCALENDAR',
  ];
  return lignes.flatMap(plierLigne).join('\r\n') + '\r\n';
}
