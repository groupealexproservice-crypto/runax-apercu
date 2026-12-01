// Choix de l'objectif et questionnaire, puis aperçu et activation du plan.

import { api } from '../api.mjs';
import { etat, chargerPlan, aujourdhui } from '../etat.mjs';
import { entete, esc, toast, erreursChamps, icone, vignette, MENTION_VISUEL, COULEURS_SEANCE } from '../ui.mjs';

const IMAGES_OBJECTIF = { reprise: 'groupe', premier5k: 'route', '5k': 'route', '10k': 'route', semi: 'route', marathon: 'route', piste: 'piste', trail: 'trail', general: 'groupe', recuperation: 'groupe' };
import { OBJECTIFS, NIVEAUX, FREQUENCES, LIBELLES_PHASES, objectif } from '../../../shared/plan.mjs';
import { typeSeance } from '../../../shared/seances.mjs';
import { JOURS } from '../../../shared/dates.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue() {
  const premier = location.hash.includes('premier=1');
  const plan = await chargerPlan().catch(() => null);
  const q0 = plan?.questionnaire || {};
  const p = etat.moi.profil || {};
  const rep = {
    objectif: q0.objectif || null, niveau: q0.niveau || p.niveau || null, frequence: q0.frequence || null,
    plusLongueMin: q0.plusLongueMin ?? '', jours: q0.jours || p.jours || [], jourLong: q0.jourLong ?? null, dateObjectif: q0.dateObjectif || '',
  };
  let etape = 1, apercu = null;

  const titre = ['', 'Ton objectif', 'Ton niveau', 'Tes disponibilités', 'Ta date de course', 'Ton plan'];

  function corps() {
    if (etape === 1) return `<p class="doux">Choisis ce que tu prépares. Le plan sera construit après quelques questions.</p>
      <div class="choix" data-champ="objectif">${OBJECTIFS.map((o) => `<label class="option"><input type="radio" name="objectif" value="${o.id}" ${rep.objectif === o.id ? 'checked' : ''}><span><span class="t">${o.libelle}</span><br><span class="d">${o.resume}</span></span>${vignette(IMAGES_OBJECTIF[o.id])}</label>`).join('')}</div>
      <p class="tres-petit doux">${MENTION_VISUEL}.</p>`;
    if (etape === 2) return `<fieldset class="champ" style="border:0" data-champ="niveau"><legend class="label">Ton niveau</legend><div class="choix">${NIVEAUX.map((n) => `<label class="option"><input type="radio" name="niveau" value="${n.id}" ${rep.niveau === n.id ? 'checked' : ''}><span><span class="t">${n.libelle}</span><br><span class="d">${n.resume}</span></span></label>`).join('')}</div></fieldset>
      <fieldset class="champ" style="border:0" data-champ="frequence"><legend class="label">Sorties par semaine, ces quatre dernières semaines</legend><div class="puces">${FREQUENCES.map((f) => `<label class="puce"><input type="radio" name="frequence" value="${f.id}" ${rep.frequence === f.id ? 'checked' : ''}>${f.libelle}</label>`).join('')}</div></fieldset>
      <div class="champ"><label for="pl">Ta plus longue sortie récente, en minutes</label><input id="pl" name="plusLongueMin" type="number" inputmode="numeric" min="0" max="600" value="${esc(rep.plusLongueMin)}"><p class="aide">0 si tu n’as pas couru récemment.</p></div>`;
    if (etape === 3) return `<fieldset class="champ" style="border:0" data-champ="jours"><legend class="label">Jours disponibles (2 à 6)</legend><div class="puces">${JOURS.map((j, i) => `<label class="puce"><input type="checkbox" name="jours" value="${i}" ${rep.jours.includes(i) ? 'checked' : ''}>${j}</label>`).join('')}</div></fieldset>
      ${['renfo', 'recuperation'].includes(rep.objectif) ? '' : `<div class="champ"><label for="jl">Jour de la sortie longue</label><select id="jl" name="jourLong"><option value="">Au choix de RUNAX</option>${JOURS.map((j, i) => `<option value="${i}" ${rep.jourLong === i ? 'selected' : ''}>${j}</option>`).join('')}</select></div>`}`;
    if (etape === 4) {
      const course = objectif(rep.objectif)?.course;
      return `<p class="doux">${course ? 'As-tu une date de course ? Le plan se termine ce jour-là, avec deux semaines plus légères avant.' : 'Tu peux fixer une date de fin, ou laisser RUNAX proposer une durée.'}</p>
      <div class="champ"><label for="d">Date ${course ? 'de la course' : 'de fin'}</label><input id="d" name="dateObjectif" type="date" min="${aujourdhui()}" value="${esc(rep.dateObjectif)}"><p class="aide">Laisse vide pour un plan sans date.</p></div>`;
    }
    if (etape === 5 && apercu) {
      return `<div class="message alerte"><strong>En attente de validation par le coach RUNAX.</strong> Ce plan est construit par les règles de RUNAX à partir de tes réponses. Aucune allure cible n’est fixée tant qu’un coach ne l’a pas validé.</div>
      <div class="bloc"><h3>${esc(objectif(apercu.objectif).libelle)} · ${apercu.semaines.length} semaines</h3><p class="doux petit">Du ${F.jourIso(apercu.debut)} au ${F.jourIso(apercu.fin)}</p>
        <h2 class="section">Réponses qui ont façonné ce plan</h2><ul style="margin-left:18px" class="petit">${apercu.hypotheses.map((h) => `<li>${esc(h)}</li>`).join('')}</ul></div>
      <h2 class="section">Première semaine</h2>
      <div class="pile">${apercu.semaines[0].seances.map((s) => `<div class="seance" style="--couleur:${COULEURS_SEANCE[s.type]}"><div class="date"><div class="j">${F.jourIso(s.date).slice(0, 3)}</div><div class="n">${Number(s.date.slice(8))}</div></div><div class="flex1"><div class="t">${esc(typeSeance(s.type).libelle)}</div><div class="doux petit">${s.dureeMin ? `${s.dureeMin} min` : 'Course'} · effort ${esc(typeSeance(s.type).effort)}</div></div></div>`).join('')}</div>
      <h2 class="section">Volume par semaine</h2>
      <ul class="liste">${apercu.semaines.map((s) => `<li class="ligne espace" style="padding:6px 0"><span>Semaine ${s.numero}</span><span class="doux petit">${esc(LIBELLES_PHASES[s.phase])}</span><span>${s.volumeMin} min</span><span class="doux petit">${s.seances.length} séances</span></li>`).join('')}</ul>`;
    }
    return '';
  }

  function lire(form) {
    const f = new FormData(form);
    if (etape === 1) rep.objectif = f.get('objectif');
    if (etape === 2) { rep.niveau = f.get('niveau'); rep.frequence = f.get('frequence'); rep.plusLongueMin = f.get('plusLongueMin') === '' ? '' : Number(f.get('plusLongueMin')); }
    if (etape === 3) { rep.jours = f.getAll('jours').map(Number); rep.jourLong = f.get('jourLong') === '' || f.get('jourLong') == null ? null : Number(f.get('jourLong')); }
    if (etape === 4) rep.dateObjectif = f.get('dateObjectif') || '';
  }

  function verifier(form) {
    const e = {};
    if (etape === 1 && !rep.objectif) e.objectif = 'Choisis un objectif.';
    if (etape === 2) {
      if (!rep.niveau) e.niveau = 'Choisis ton niveau.';
      if (!rep.frequence) e.frequence = 'Indique tes sorties récentes.';
      if (rep.plusLongueMin === '' || !(rep.plusLongueMin >= 0)) e.plusLongueMin = 'Indique une durée en minutes (0 si aucune).';
    }
    if (etape === 3) {
      if (rep.jours.length < 2 || rep.jours.length > 6) e.jours = 'Choisis de 2 à 6 jours.';
      if (rep.jourLong != null && !rep.jours.includes(rep.jourLong)) rep.jourLong = null;
    }
    erreursChamps(form, e);
    return !Object.keys(e).length;
  }

  const questionnaire = () => ({ ...rep, plusLongueMin: Number(rep.plusLongueMin), dateObjectif: rep.dateObjectif || null, debut: aujourdhui() });

  function rendre(r) {
    r.querySelector('[data-zone]').innerHTML = `
      <div class="etapes-progres">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= etape ? 'on' : ''}"></i>`).join('')}</div>
      <h2 class="grand">${titre[etape]}</h2>
      <form class="pile" novalidate>${corps()}<p class="message erreur" data-general hidden></p>
        <div class="boutons">${etape < 5 ? `<button class="btn" type="submit">${etape === 4 ? 'Voir mon plan' : 'Continuer'}</button>` : '<button class="btn" type="submit">Activer ce plan</button><button class="btn contour" type="button" data-retour-debut>Modifier mes réponses</button>'}
        ${etape > 1 && etape < 5 ? '<button class="btn contour" type="button" data-precedent>Précédent</button>' : ''}
        ${premier && etape === 1 ? '<a class="btn contour" href="#/accueil">Plus tard</a>' : ''}</div></form>`;
    window.scrollTo(0, 0);
  }

  return {
    sansNav: premier,
    html: `${entete(plan ? 'Changer d’objectif' : 'Objectif', { retour: premier ? null : '#/entrainement' })}<div class="contenu" data-zone></div>`,
    apres(r) {
      rendre(r);
      r.addEventListener('click', (e) => {
        if (e.target.closest('[data-precedent]')) { lire(r.querySelector('form')); etape--; rendre(r); }
        if (e.target.closest('[data-retour-debut]')) { etape = 1; rendre(r); }
      });
      r.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const gen = form.querySelector('[data-general]');
        gen.hidden = true;
        if (etape < 5) {
          lire(form);
          if (!verifier(form)) return;
          if (etape < 4) { etape++; rendre(r); return; }
          try {
            apercu = (await api('/api/plan', { methode: 'POST', corps: { questionnaire: questionnaire(), apercu: true } })).plan;
            etape = 5; rendre(r);
          } catch (err) {
            if (err.details?.dateObjectif) { erreursChamps(form, err.details); return; }
            gen.textContent = err.message; gen.hidden = false;
          }
          return;
        }
        const btn = form.querySelector('[type=submit]');
        btn.disabled = true;
        try {
          await api('/api/plan', { methode: 'POST', corps: { questionnaire: questionnaire() } });
          await chargerPlan({ forcer: true });
          toast('Ton plan est activé.');
          location.hash = '#/entrainement';
        } catch (err) { gen.textContent = err.message; gen.hidden = false; btn.disabled = false; }
      });
    },
  };
}
