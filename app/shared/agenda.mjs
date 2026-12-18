// Export du plan au format iCalendar (RFC 5545) : seulement les séances BENEX ATHLETIC.
// UID stable par séance : une séance déplacée met à jour le même événement, sans doublon.
// Séances sans heure : événements « journée ». Course avec heure : instant UTC calculé dans le fuseau de l'épreuve.

import { ajouterJours } from './dates.mjs';
import { toutesSeances } from './plan.mjs';
import { typeSeance } from './seances.mjs';

/** Décalage (ms) du fuseau à un instant donné : heure locale − UTC. */
function decalage(ms, fuseau) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: fuseau, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms));
  const v = (t) => Number(p.find((x) => x.type === t).value);
  return Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'), v('second')) - ms;
}

/** Instant UTC (ms) d'une date et heure locales dans un fuseau IANA. */
export function versUtc(dateIso, heure, fuseau) {
  const [a, m, j] = dateIso.split('-').map(Number);
  const [hh, mm] = heure.split(':').map(Number);
  const local = Date.UTC(a, m - 1, j, hh, mm);
  let utc = local - decalage(local, fuseau);
  utc = local - decalage(utc, fuseau); // second passage : changement d'heure
  return utc;
}

const echapper = (t) => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const dateIcs = (iso) => iso.replace(/-/g, '');
const instantIcs = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** Plie les lignes à 75 octets (UTF-8), suite précédée d'une espace (RFC 5545 §3.1). */
const encodeur = new TextEncoder();
const taille = (t) => encodeur.encode(t).length;
function plier(ligne) {
  if (taille(ligne) <= 75) return ligne;
  const morceaux = [];
  let courant = '';
  for (const c of ligne) {
    const limite = morceaux.length ? 74 : 75;
    if (taille(courant + c) > limite) { morceaux.push(courant); courant = ''; }
    courant += c;
  }
  morceaux.push(courant);
  return morceaux.join('\r\n ');
}

/**
 * Calendrier .ics du plan. options : { maintenant (ms), domaine, depuis (AAAA-MM-JJ) }.
 * Les séances antérieures à « depuis » ne sont pas exportées (deux semaines d'historique par défaut).
 */
export function calendrierIcs(plan, { maintenant = Date.now(), domaine = 'runax.ca', depuis = null } = {}) {
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RUNAX//Plan d entrainement//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${echapper('BENEX ATHLETIC · mon plan')}`];
  const stamp = instantIcs(maintenant);
  for (const s of toutesSeances(plan || { semaines: [] })) {
    if (depuis && s.date < depuis) continue;
    if (s.dateAConfirmer) continue;
    const t = typeSeance(s.type);
    const titre = s.type === 'competition' ? `BENEX ATHLETIC · ${s.libelle || 'Course'}` : `BENEX ATHLETIC · ${s.libelle || t?.libelle || s.type}${s.dureeMin ? ` (${s.dureeMin} min)` : ''}`;
    const desc = [s.type === 'competition' ? 'Course' : `Effort ${t?.effort || ''}`, s.ajustement || '', 'Détail et guidage dans l’application BENEX ATHLETIC.'].filter(Boolean).join(' · ');
    l.push('BEGIN:VEVENT', `UID:${s.id}@${domaine}`, `DTSTAMP:${stamp}`, `SEQUENCE:${plan.version || 1}`);
    if (s.type === 'competition' && s.course?.heure && s.course?.fuseau) {
      const debut = versUtc(s.date, s.course.heure, s.course.fuseau);
      const duree = (s.dureeCourseEstimeeS || 3600) * 1000;
      l.push(`DTSTART:${instantIcs(debut)}`, `DTEND:${instantIcs(debut + duree)}`);
    } else {
      l.push(`DTSTART;VALUE=DATE:${dateIcs(s.date)}`, `DTEND;VALUE=DATE:${dateIcs(ajouterJours(s.date, 1))}`);
    }
    l.push(`SUMMARY:${echapper(titre)}`, `DESCRIPTION:${echapper(desc)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  l.push('END:VCALENDAR');
  return `${l.map(plier).join('\r\n')}\r\n`;
}
