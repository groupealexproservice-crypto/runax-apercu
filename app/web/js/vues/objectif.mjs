// Formulaire de l'athlète (objectif, pratique, semaine, récapitulatif), puis génération immédiate du plan.
// Les réponses sont gardées en brouillon sur l'appareil tant que le plan n'est pas créé.

import { api } from '../api.mjs';
import { etat, chargerPlan, aujourdhui } from '../etat.mjs';
import { entete, esc, toast, erreursChamps, vignette, MENTION_VISUEL, COULEURS_SEANCE } from '../ui.mjs';
import { OBJECTIFS, NIVEAUX, FREQUENCES, objectif, distanceObjectif } from '../../../shared/plan.mjs';
import { libellePhase } from '../../../shared/bibliotheque.mjs';
import { typeSeance } from '../../../shared/seances.mjs';
import { DISTANCES_REFERENCE, lireTemps } from '../../../shared/forme.mjs';
import { JOURS } from '../../../shared/dates.mjs';
import * as F from '../../../shared/format.mjs';

const IMAGES_OBJECTIF = { reprise: 'groupe', premier5k: 'route', '5k': 'route', '10k': 'route', semi: 'route', marathon: 'route', piste: 'piste', trail: 'trail', general: 'groupe', recuperation: 'groupe' };
const CLE_BROUILLON = 'runax:brouillon-objectif';
const lireBrouillon = () => { try { return JSON.parse(localStorage.getItem(CLE_BROUILLON) || 'null'); } catch { return null; } };
const ecrireBrouillon = (r) => { try { localStorage.setItem(CLE_BROUILLON, JSON.stringify(r)); } catch { /* stockage indisponible */ } };
const effacerBrouillon = () => { try { localStorage.removeItem(CLE_BROUILLON); } catch { /* rien */ } };
const tempsTexte = (s) => (s ? (s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`) : '');

/** Lignes « repères » : allure observée, allure d'objectif, repère indicatif. */
export function blocReperes(reperes, u = 'km') {
  if (!reperes) return '';
  const lignes = [];
  if (reperes.observee) {
    const o = reperes.observee;
    lignes.push(`<li><strong>Allure observée</strong> · ${F.distance(o.distanceM, u)} en ${tempsTexte(o.tempsS)} = ${F.allure(o.allureSecKm, u)}, soit ${F.vitesse(o.allureSecKm, u)}<br><span class="tres-petit doux">Performance déclarée${o.date ? ` le ${F.jourIso(o.date)}` : ''}${o.contexte ? ` · ${esc(o.contexte)}` : ''}.</span></li>`);
  }
  if (reperes.objectif) {
    const o = reperes.objectif;
    lignes.push(`<li><strong>Allure d’objectif</strong> · ${F.distance(o.distanceM, u)} en ${tempsTexte(o.tempsS)} = ${F.allure(o.allureSecKm, u)}</li>`);
  }
  lignes.push(reperes.indicative
    ? '<li><strong>Allures d’entraînement</strong> · repères indicatifs calculés par BENEX ATHLETIC, affichés sur chaque séance. Seul un coach BENEX ATHLETIC peut les valider.</li>'
    : '<li><strong>Allures d’entraînement</strong> · sans chrono de référence, les séances se suivent en durée et en effort perçu.</li>');
  return `<ul class="pile petit" style="margin-left:18px">${lignes.join('')}</ul>`;
}

export default async function vue() {
  const premier = location.hash.includes('premier=1');
  const plan = await chargerPlan().catch(() => null);
  const q0 = plan?.questionnaire || {};
  const p = etat.moi.profil || {};
  const u = p.unites || 'km';
  const rep = lireBrouillon() || {
    objectif: q0.objectif || null, intention: q0.intention || 'finir', objectifTemps: q0.objectifTemps || '', dateObjectif: q0.dateObjectif || '', duree: q0.duree || 'annee',
    niveau: q0.niveau || p.niveau || null, frequence: q0.frequence || null, volumeMin: q0.volumeMin ?? '', plusLongueMin: q0.plusLongueMin ?? '', contexteLongue: q0.contexteLongue || '',
    perfDistance: q0.performance?.distanceM || '', perfTemps: q0.performance?.tempsS || '', perfDate: q0.performance?.date || '',
    jours: q0.jours || p.jours || [], jourLong: q0.jourLong ?? null, creneaux: q0.creneaux || {}, distanceMax: q0.distanceMax || {}, renfo: q0.renfo ?? false,
  };
  let etape = 1, apercu = null;
  const titre = ['', 'Ton objectif', 'Ta pratique', 'Ta semaine', 'Récapitulatif'];

  function corps() {
    const obj = objectif(rep.objectif);
    const distObj = rep.objectif ? distanceObjectif(rep.objectif) : null;
    if (etape === 1) return `<p class="doux">Choisis ce que tu prépares. Tout reste modifiable.</p>
      <div class="choix" data-champ="objectif">${OBJECTIFS.map((o) => `<label class="option"><input type="radio" name="objectif" value="${o.id}" ${rep.objectif === o.id ? 'checked' : ''}><span><span class="t">${o.libelle}</span><br><span class="d">${o.resume}</span></span>${vignette(IMAGES_OBJECTIF[o.id])}</label>`).join('')}</div>
      <p class="tres-petit doux">${MENTION_VISUEL}.</p>
      <fieldset class="champ" style="border:0" data-champ="intention"><legend class="label">Ton intention</legend><div class="puces">
        <label class="puce"><input type="radio" name="intention" value="finir" ${rep.intention !== 'chrono' ? 'checked' : ''}>Finir</label>
        <label class="puce"><input type="radio" name="intention" value="chrono" ${rep.intention === 'chrono' ? 'checked' : ''}>Viser un chrono</label></div></fieldset>
      <div class="champ"><label for="ot">Chrono visé (si tu vises un chrono)</label><input id="ot" name="objectifTemps" inputmode="numeric" placeholder="ex. 28:00 ou 1:55:00" value="${esc(tempsTexte(Number(rep.objectifTemps)) || '')}">
        <p class="aide">${distObj ? `Sur ${F.distance(distObj, u)}. ` : ''}Un chrono s’applique à une distance de course (5 km à marathon).</p></div>
      <div class="champ"><label for="d">Date de la course ou de fin</label><input id="d" name="dateObjectif" type="date" min="${aujourdhui()}" value="${esc(rep.dateObjectif)}"><p class="aide">Laisse vide pour « sans date ».</p></div>
      <fieldset class="champ" style="border:0" data-champ="duree"><legend class="label">Sans date : durée du plan</legend><div class="puces">
        <label class="puce"><input type="radio" name="duree" value="annee" ${rep.duree !== 'auto' ? 'checked' : ''}>Un an (52 semaines)</label>
        <label class="puce"><input type="radio" name="duree" value="auto" ${rep.duree === 'auto' ? 'checked' : ''}>Durée conseillée${obj ? ` (${obj.semaines} sem.)` : ''}</label></div></fieldset>`;
    if (etape === 2) return `<fieldset class="champ" style="border:0" data-champ="niveau"><legend class="label">Ton niveau</legend><div class="choix">${NIVEAUX.map((n) => `<label class="option"><input type="radio" name="niveau" value="${n.id}" ${rep.niveau === n.id ? 'checked' : ''}><span><span class="t">${n.libelle}</span><br><span class="d">${n.resume}</span></span></label>`).join('')}</div></fieldset>
      <fieldset class="champ" style="border:0" data-champ="frequence"><legend class="label">Sorties par semaine, ces quatre dernières semaines</legend><div class="puces">${FREQUENCES.map((f) => `<label class="puce"><input type="radio" name="frequence" value="${f.id}" ${rep.frequence === f.id ? 'checked' : ''}>${f.libelle}</label>`).join('')}</div></fieldset>
      <div class="champ"><label for="vm">Temps de course par semaine, en minutes (facultatif)</label><input id="vm" name="volumeMin" type="number" inputmode="numeric" min="0" max="1500" value="${esc(rep.volumeMin)}"></div>
      <div class="champ"><label for="pl">Ta plus longue sortie récente, en minutes</label><input id="pl" name="plusLongueMin" type="number" inputmode="numeric" min="0" max="600" value="${esc(rep.plusLongueMin)}"><p class="aide">0 si tu n’as pas couru récemment.</p></div>
      <div class="champ"><label for="cl">Contexte de cette sortie (facultatif)</label><input id="cl" name="contexteLongue" maxlength="80" placeholder="ex. plat, en groupe, chaleur" value="${esc(rep.contexteLongue)}"></div>
      <details class="bloc" ${rep.perfTemps ? 'open' : ''}><summary><strong>Chrono de référence (facultatif)</strong></summary>
        <p class="petit doux" style="margin:8px 0">Une course ou un effort récent et mesuré. Sans référence, les séances se font en durée et en effort perçu.</p>
        <div class="champ" data-champ="performance"><label for="pd">Distance</label><select id="pd" name="perfDistance"><option value="">Aucune</option>${DISTANCES_REFERENCE.map((d) => `<option value="${d.m}" ${Number(rep.perfDistance) === d.m ? 'selected' : ''}>${d.libelle}</option>`).join('')}</select></div>
        <div class="champ"><label for="pt">Temps</label><input id="pt" name="perfTemps" inputmode="numeric" placeholder="ex. 1:00:00 ou 60:00" value="${esc(tempsTexte(Number(rep.perfTemps)))}"></div>
        <div class="champ"><label for="pdt">Date</label><input id="pdt" name="perfDate" type="date" max="${aujourdhui()}" value="${esc(rep.perfDate)}"></div></details>`;
    if (etape === 3) return `<fieldset class="champ" style="border:0" data-champ="jours"><legend class="label">Jours disponibles (2 à 6)</legend><div class="puces">${JOURS.map((j, i) => `<label class="puce"><input type="checkbox" name="jours" value="${i}" ${rep.jours.includes(i) ? 'checked' : ''}>${j}</label>`).join('')}</div></fieldset>
      <div class="bloc pile" data-champ="creneaux"><strong>Temps maximal par jour</strong><p class="petit doux">Chaque séance complète (échauffement et retour au calme compris) doit tenir dans ce créneau. La distance maximale est facultative.</p>
        ${JOURS.map((j, i) => `<div class="ligne" data-creneau="${i}" ${rep.jours.includes(i) ? '' : 'hidden'} style="gap:8px;align-items:center"><span style="width:84px">${j}</span>
          <input aria-label="Minutes au plus le ${j}" name="creneau-${i}" type="number" inputmode="numeric" min="15" max="300" placeholder="min" value="${esc(rep.creneaux[i] ?? '')}" style="width:90px">
          <input aria-label="Kilomètres au plus le ${j}" name="distmax-${i}" type="number" inputmode="decimal" min="1" max="60" placeholder="km max" value="${esc(rep.distanceMax[i] ?? '')}" style="width:90px"></div>`).join('')}</div>
      <div class="champ"><label for="jl">Jour de la sortie la plus longue</label><select id="jl" name="jourLong"><option value="">Au choix de BENEX ATHLETIC</option>${JOURS.map((j, i) => `<option value="${i}" ${rep.jourLong === i ? 'selected' : ''}>${j}</option>`).join('')}</select></div>
      <label class="option"><input type="checkbox" name="renfo" ${rep.renfo ? 'checked' : ''}><span><span class="t">Ajouter du renforcement</span><br><span class="d">En option, dans le temps restant d’un footing facile (environ 8 min).</span></span></label>`;
    if (etape === 4 && apercu) {
      const sem1 = apercu.semaines.find((s) => s.seances.length) || apercu.semaines[0];
      const phases = [];
      for (const s of apercu.semaines) { const ph = s.phase === 'recuperation' ? phases.at(-1)?.phase : s.phase; if (!phases.length || phases.at(-1).phase !== ph) phases.push({ phase: ph, de: s.numero, a: s.numero }); else phases.at(-1).a = s.numero; }
      return `<div class="message info"><strong>Plan IA actif dès la validation.</strong> Construit par les règles BENEX ATHLETIC à partir de tes réponses. Les allures sont des repères indicatifs : seule une validation réelle d’un coach BENEX ATHLETIC les confirme.</div>
      <div class="bloc"><h3>${esc(objectif(apercu.objectif).libelle)} · ${apercu.semaines.length} semaines</h3><p class="doux petit">Du ${F.jourAnnee(apercu.debut)} au ${F.jourAnnee(apercu.fin)}${apercu.modele === '5k-52-3' ? ' · programme BENEX ATHLETIC « 5 km sur un an, trois créneaux »' : ''}</p>
        <div class="phases">${phases.map((x) => `<span class="phase ${x.phase}" style="flex:${x.a - x.de + 1}">${esc(libellePhase(x.phase))}<small>S${x.de}–${x.a}</small></span>`).join('')}</div></div>
      <section class="bloc"><h2 class="section">Repères</h2>${blocReperes(apercu.reperes, u)}</section>
      <h2 class="section">Première semaine</h2>
      <div class="pile">${sem1.seances.map((s) => `<div class="seance" style="--couleur:${COULEURS_SEANCE[s.type]}"><div class="date"><div class="j">${F.jourIso(s.date).slice(0, 3)}</div><div class="n">${Number(s.date.slice(8))}</div></div><div class="flex1"><div class="t">${esc(s.libelle || typeSeance(s.type).libelle)}</div><div class="doux petit">${s.dureeMin ? `${s.dureeMin} min au total` : 'Course'} · effort ${esc(typeSeance(s.type).effort)}</div>${s.ajustement ? `<p class="tres-petit" style="margin-top:4px">${esc(s.ajustement)}</p>` : ''}</div></div>`).join('')}</div>
      <details class="bloc"><summary><strong>Pourquoi ce plan ?</strong></summary><ul style="margin:10px 0 0 18px" class="petit">${apercu.hypotheses.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>`;
    }
    return '';
  }

  function lire(form) {
    const f = new FormData(form);
    if (etape === 1) {
      rep.objectif = f.get('objectif');
      rep.intention = f.get('intention') || 'finir';
      const t = String(f.get('objectifTemps') || '').trim();
      rep.objectifTemps = t ? lireTemps(t) : '';
      rep.dateObjectif = f.get('dateObjectif') || '';
      rep.duree = f.get('duree') || 'annee';
    }
    if (etape === 2) {
      rep.niveau = f.get('niveau'); rep.frequence = f.get('frequence');
      rep.volumeMin = f.get('volumeMin') === '' ? '' : Number(f.get('volumeMin'));
      rep.plusLongueMin = f.get('plusLongueMin') === '' ? '' : Number(f.get('plusLongueMin'));
      rep.contexteLongue = String(f.get('contexteLongue') || '').trim();
      rep.perfDistance = f.get('perfDistance') ? Number(f.get('perfDistance')) : '';
      const t = String(f.get('perfTemps') || '').trim();
      rep.perfTemps = t ? lireTemps(t) : '';
      rep.perfDate = f.get('perfDate') || '';
    }
    if (etape === 3) {
      rep.jours = f.getAll('jours').map(Number);
      rep.jourLong = f.get('jourLong') === '' || f.get('jourLong') == null ? null : Number(f.get('jourLong'));
      rep.creneaux = {}; rep.distanceMax = {};
      for (const j of rep.jours) {
        const c = f.get(`creneau-${j}`); if (c) rep.creneaux[j] = Number(c);
        const d = f.get(`distmax-${j}`); if (d) rep.distanceMax[j] = Number(d);
      }
      rep.renfo = f.get('renfo') === 'on';
    }
    ecrireBrouillon(rep);
  }

  function verifier(form) {
    const e = {};
    if (etape === 1) {
      if (!rep.objectif) e.objectif = 'Choisis un objectif.';
      if (rep.intention === 'chrono' && !rep.objectifTemps) e.objectifTemps = 'Indique le chrono visé, au format 28:00 ou 1:55:00.';
      if (Number.isNaN(rep.objectifTemps)) e.objectifTemps = 'Format attendu : 28:00 ou 1:55:00.';
      if (rep.objectifTemps && !distanceObjectif(rep.objectif)) e.objectifTemps = 'Un chrono demande une distance de course : choisis 5 km, 10 km, semi ou marathon.';
    }
    if (etape === 2) {
      if (!rep.niveau) e.niveau = 'Choisis ton niveau.';
      if (!rep.frequence) e.frequence = 'Indique tes sorties récentes.';
      if (rep.plusLongueMin === '' || !(rep.plusLongueMin >= 0)) e.plusLongueMin = 'Indique une durée en minutes (0 si aucune).';
      if ((rep.perfDistance && !rep.perfTemps) || Number.isNaN(rep.perfTemps)) e.perfTemps = 'Indique le temps, au format 60:00 ou 1:00:00.';
      if (rep.perfTemps && !rep.perfDistance) e.performance = 'Choisis la distance de ce chrono.';
    }
    if (etape === 3) {
      if (rep.jours.length < 2 || rep.jours.length > 6) e.jours = 'Choisis de 2 à 6 jours.';
      if (rep.jourLong != null && !rep.jours.includes(rep.jourLong)) rep.jourLong = null;
    }
    erreursChamps(form, e);
    return !Object.keys(e).length;
  }

  const questionnaire = () => ({
    objectif: rep.objectif, niveau: rep.niveau, frequence: rep.frequence, plusLongueMin: Number(rep.plusLongueMin),
    volumeMin: rep.volumeMin === '' ? null : rep.volumeMin, contexteLongue: rep.contexteLongue || null,
    jours: rep.jours, jourLong: rep.jourLong, creneaux: rep.creneaux, distanceMax: rep.distanceMax, renfo: rep.renfo,
    dateObjectif: rep.dateObjectif || null, duree: rep.dateObjectif ? 'auto' : rep.duree,
    intention: distanceObjectif(rep.objectif) ? rep.intention : null, objectifTemps: rep.intention === 'chrono' && rep.objectifTemps ? rep.objectifTemps : null,
    performance: rep.perfDistance && rep.perfTemps ? { distanceM: rep.perfDistance, tempsS: rep.perfTemps, date: rep.perfDate || null, source: 'declaree' } : null,
    debut: aujourdhui(),
  });

  function rendre(r) {
    r.querySelector('[data-zone]').innerHTML = `
      <div class="etapes-progres">${[1, 2, 3, 4].map((i) => `<i class="${i <= etape ? 'on' : ''}"></i>`).join('')}</div>
      <h2 class="grand">${titre[etape]}</h2>
      <form class="pile" novalidate>${corps()}<p class="message erreur" data-general hidden></p>
        <div class="boutons commandes-bas">${etape < 4 ? `<button class="btn" type="submit">${etape === 3 ? 'Voir le récapitulatif' : 'Continuer'}</button>` : '<button class="btn" type="submit">Générer mon plan</button><button class="btn contour" type="button" data-retour-debut>Corriger mes réponses</button>'}
        ${etape > 1 && etape < 4 ? '<button class="btn contour" type="button" data-precedent>Précédent</button>' : ''}
        ${premier && etape === 1 ? '<a class="btn contour" href="#/accueil">Plus tard</a>' : ''}</div></form>`;
    window.scrollTo(0, 0);
  }

  return {
    sansNav: premier,
    html: `${entete(plan ? 'Changer d’objectif' : 'Ton plan', { retour: premier ? null : '#/entrainement' })}<div class="contenu" data-zone></div>`,
    apres(r) {
      rendre(r);
      r.addEventListener('change', (e) => {
        if (e.target.name === 'jours') r.querySelector(`[data-creneau="${e.target.value}"]`).hidden = !e.target.checked;
      });
      r.addEventListener('click', (e) => {
        if (e.target.closest('[data-precedent]')) { lire(r.querySelector('form')); etape--; rendre(r); }
        if (e.target.closest('[data-retour-debut]')) { etape = 1; rendre(r); }
      });
      r.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const gen = form.querySelector('[data-general]');
        gen.hidden = true;
        if (etape < 4) {
          lire(form);
          if (!verifier(form)) return;
          if (etape < 3) { etape++; rendre(r); return; }
          try {
            apercu = (await api('/api/plan', { methode: 'POST', corps: { questionnaire: questionnaire(), apercu: true } })).plan;
            etape = 4; rendre(r);
          } catch (err) {
            if (err.details && Object.keys(err.details).length) {
              const champsEtape = { 1: ['objectif', 'dateObjectif', 'objectifTemps', 'intention', 'duree'], 2: ['niveau', 'frequence', 'plusLongueMin', 'volumeMin', 'performance'], 3: ['jours', 'jourLong', 'creneaux', 'distanceMax'] };
              const cible = [1, 2, 3].find((i) => Object.keys(err.details).some((k) => champsEtape[i].includes(k)));
              if (cible && cible !== etape) { etape = cible; rendre(r); }
              erreursChamps(r.querySelector('form'), err.details);
              const g = r.querySelector('[data-general]');
              g.textContent = Object.values(err.details).join(' '); g.hidden = false;
              return;
            }
            gen.textContent = err.message; gen.hidden = false;
          }
          return;
        }
        const btn = form.querySelector('[type=submit]');
        btn.disabled = true;
        try {
          if (!etat.moi.profil?.fuseau) {
            const fuseau = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Toronto';
            await api('/api/profil', { methode: 'PUT', corps: { profil: { fuseau } } }).catch(() => {});
            etat.moi.profil = { ...etat.moi.profil, fuseau };
          }
          await api('/api/plan', { methode: 'POST', corps: { questionnaire: questionnaire(), cle: `creation-${crypto.randomUUID()}` } });
          effacerBrouillon();
          await chargerPlan({ forcer: true });
          toast('Ton plan est prêt.');
          location.hash = '#/accueil';
        } catch (err) { gen.textContent = err.message; gen.hidden = false; btn.disabled = false; }
      });
    },
  };
}
