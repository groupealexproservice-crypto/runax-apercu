// Plan de course : temps de passage au km (ou au mille) à partir du temps de référence de la personne
// (allure validée par son coach, chrono visé, objectif du plan, estimation depuis sa forme, ou un temps
// qu'elle choisit) et d'une stratégie. Utilisable ensuite pendant la sortie : annonces d'avance ou de retard.

import { chargerPlan, unites } from '../etat.mjs';
import { api } from '../api.mjs';
import { entete, esc, icone, toast } from '../ui.mjs';
import { toutesSeances, distanceObjectif } from '../../../shared/plan.mjs';
import {
  STRATEGIES, strategie, planAllure, referencesCourse, plusRapideQueEstimation, CONSEIL, MENTIONS, M_PAR_MILLE,
} from '../../../shared/strategie.mjs';
import { lireTemps } from '../../../shared/forme.mjs';
import { profilAltitude, morceauxPente, pentesPassages, ecartLongueur, MENTION_PENTE } from '../../../shared/denivele.mjs';
import * as F from '../../../shared/format.mjs';
import { E, choisirAllure } from '../enregistreur.mjs';

const DISTANCES = [{ m: 5000, l: '5 km' }, { m: 10000, l: '10 km' }, { m: 21097.5, l: 'Semi-marathon' }, { m: 42195, l: 'Marathon' }];
const cleMemo = (id) => `runax:plan-course:${id || 'libre'}`;
const temps = (s) => F.duree(s * 1000);
const STATUTS = { validee: ['Validé par le coach', 'ok'], objectif: ['Objectif non validé', 'info'], estimation: ['Estimation', 'info'], libre: ['Ton choix', 'info'] };

const virgule = (n) => String(n).replace('.', ',');
const signe = (n) => (n > 0 ? `+${virgule(n)}` : n < 0 ? `−${virgule(-n)}` : '0');

/** Profil d'altitude en SVG (petit graphique), avec une description textuelle. */
function svgProfil(pr) {
  const L = pr.longueurM, min = pr.altMinM, haut = Math.max(10, pr.altMaxM - min);
  const pas = Math.max(1, Math.floor(pr.points.length / 160));
  const pts = pr.points.filter((_, i) => i % pas === 0 || i === pr.points.length - 1)
    .map((p) => `${((p.d / L) * 300).toFixed(1)},${(76 - ((p.alt - min) / haut) * 64).toFixed(1)}`);
  return `<svg class="profil-altitude" viewBox="0 0 300 80" preserveAspectRatio="none" role="img" aria-label="Profil d’altitude : de ${pr.altMinM} à ${pr.altMaxM} m, montée cumulée ${pr.monteeM} m, descente cumulée ${pr.descenteM} m">
    <polygon points="0,80 ${pts.join(' ')} 300,80" class="aire"></polygon><polyline points="${pts.join(' ')}" class="ligne"></polyline></svg>`;
}

function lireMemo(id) { try { return JSON.parse(localStorage.getItem(cleMemo(id)) || '{}') || {}; } catch { return {}; } }
function ecrireMemo(id, v) { try { localStorage.setItem(cleMemo(id), JSON.stringify(v)); } catch { /* stockage indisponible */ } }

export default async function vue({ id } = {}) {
  let plan = null, parcoursListe = [];
  try { plan = await chargerPlan(); } catch { /* sans plan : le calculateur reste utilisable */ }
  try { parcoursListe = await api('/api/parcours'); } catch { /* hors ligne : sans parcours */ }
  const profils = new Map();
  const profilDe = (pid) => {
    if (!pid) return null;
    if (!profils.has(pid)) { const pc = parcoursListe.find((x) => x.id === pid); profils.set(pid, pc ? profilAltitude(pc) : null); }
    return profils.get(pid);
  };
  const seance = id && plan ? toutesSeances(plan).find((x) => x.id === id && x.type === 'competition') : null;
  if (id && !seance) return { redirection: '#/plan-course' };
  const u = unites();
  const pasM = u === 'mi' ? M_PAR_MILLE : 1000;
  const memo = lireMemo(id);
  const st = {
    distanceM: seance ? Number(seance.params.distanceM) : Number(memo.distanceM) || distanceObjectif(plan?.questionnaire?.objectif) || 10000,
    ref: memo.ref || null,
    libre: Number(memo.libre) || null,
    strategie: memo.strategie || (seance ? 'prudente' : 'reguliere'),
    parcoursId: parcoursListe.some((x) => x.id === memo.parcoursId) ? memo.parcoursId : '',
  };
  const enCours = E.phase === 'enregistrement';
  const retour = seance ? `#/entrainement/course/${encodeURIComponent(id)}` : '#/entrainement';

  const choixDistance = seance ? '' : `<div class="champ"><label for="pc-dist">Distance</label><select id="pc-dist" name="distance">
      ${DISTANCES.map((d) => `<option value="${d.m}" ${Math.abs(d.m - st.distanceM) < 1 ? 'selected' : ''}>${d.l}</option>`).join('')}
      <option value="autre" ${DISTANCES.some((d) => Math.abs(d.m - st.distanceM) < 1) ? '' : 'selected'}>Autre distance</option></select></div>
    <div class="champ" data-autre ${DISTANCES.some((d) => Math.abs(d.m - st.distanceM) < 1) ? 'hidden' : ''}><label for="pc-km">Distance (km)</label>
      <input id="pc-km" name="km" inputmode="decimal" value="${DISTANCES.some((d) => Math.abs(d.m - st.distanceM) < 1) ? '' : String(st.distanceM / 1000).replace('.', ',')}"></div>`;

  return {
    html: `${entete('Plan de course', { retour })}<div class="contenu pile">
      ${seance ? `<section class="bloc pile"><h2 class="section">${esc(seance.libelle || 'Course')}</h2>
        <p class="petit">${F.jourIso(seance.date)} · ${F.distance(seance.params.distanceM, u)}${seance.objectifPrincipal ? ' · objectif principal' : ''}</p></section>`
        : '<p class="petit doux">Choisis une distance et un temps : RUNAX calcule tes temps de passage. Pendant la sortie, l’annonce de chaque kilomètre dit ton avance ou ton retard.</p>'}
      <form class="pile" data-plan novalidate>
        ${choixDistance}
        <fieldset class="champ" style="border:0;padding:0"><legend class="label">Temps visé</legend><div class="choix" data-refs></div></fieldset>
        <fieldset class="champ" style="border:0;padding:0"><legend class="label">Stratégie</legend>
          <div class="puces">${STRATEGIES.map((s) => `<label class="puce"><input type="radio" name="strategie" value="${s.id}" ${s.id === st.strategie ? 'checked' : ''}>${esc(s.libelle)}</label>`).join('')}</div>
          <p class="petit doux" data-desc></p></fieldset>
        <div class="champ"><label for="pc-parcours">Parcours de la course (facultatif)</label>
          <select id="pc-parcours" name="parcours"><option value="">Aucun : terrain plat</option>
            ${parcoursListe.map((x) => { const ok = !!profilDe(x.id); return `<option value="${esc(x.id)}" ${x.id === st.parcoursId && ok ? 'selected' : ''} ${ok ? '' : 'disabled'}>${esc(x.nom)} · ${F.distance(x.distanceM, u)}${ok ? ` · montée ${profilDe(x.id).monteeM} m` : ' (sans altitudes)'}</option>`; }).join('')}</select>
          <p class="tres-petit doux">${parcoursListe.length ? 'Un parcours avec altitudes (GPX importé) adapte chaque passage au dénivelé.' : 'Importe le GPX de ta course dans <a href="#/cartes">Cartes et parcours</a> pour adapter les passages au dénivelé.'}</p></div>
      </form>
      <div data-resultat aria-live="polite"></div>
    </div>`,
    apres(r) {
      const form = r.querySelector('[data-plan]');
      let refs = [], courant = null;

      function rendreRefs() {
        refs = referencesCourse(plan, { distanceM: st.distanceM, seance });
        if (!st.ref || (st.ref !== 'libre' && !refs.some((x) => x.id === st.ref))) st.ref = refs[0]?.id || 'libre';
        r.querySelector('[data-refs]').innerHTML = `${refs.map((x) => `<label class="option"><input type="radio" name="ref" value="${x.id}" ${st.ref === x.id ? 'checked' : ''}>
            <span><span class="t">${esc(x.libelle)} · ${temps(x.tempsS)}</span><br><span class="d">${esc(x.mention)}${x.plage ? ` Plage validée : ${F.allureValeur(x.plage.minSecKm, u)} à ${F.allure(x.plage.maxSecKm, u)}.` : ''}</span></span></label>`).join('')}
          <label class="option"><input type="radio" name="ref" value="libre" ${st.ref === 'libre' ? 'checked' : ''}><span><span class="t">Autre temps</span><br><span class="d">${esc(MENTIONS.libre)}</span></span></label>
          <div class="champ" data-champ-libre ${st.ref === 'libre' ? '' : 'hidden'}><label for="pc-temps">Ton temps (h:min:s ou min:s)</label>
            <input id="pc-temps" name="temps" inputmode="numeric" placeholder="ex. 52:30" value="${st.libre ? temps(st.libre) : ''}"></div>
          ${refs.length ? '' : `<p class="petit doux">${plan ? 'Pas encore d’estimation pour cette distance : déclare une performance récente dans ton objectif pour en obtenir une.' : 'Crée ton plan avec une performance récente pour obtenir une estimation personnalisée.'}</p>`}`;
      }

      function rendreResultat() {
        const zone = r.querySelector('[data-resultat]');
        r.querySelector('[data-desc]').textContent = strategie(st.strategie).description;
        const ref = st.ref === 'libre' ? null : refs.find((x) => x.id === st.ref);
        const t = ref ? ref.tempsS : st.libre;
        courant = null;
        if (!t) { zone.innerHTML = '<p class="petit doux">Indique ton temps pour voir les passages.</p>'; return; }
        const pc = st.parcoursId ? parcoursListe.find((x) => x.id === st.parcoursId) : null;
        const pr = pc ? profilDe(pc.id) : null;
        const pente = pr ? morceauxPente(pr) : null;
        let p;
        try { p = planAllure({ distanceM: st.distanceM, tempsS: t, strategie: st.strategie, pasM, pente }); } catch (e) { zone.innerHTML = `<p class="message erreur petit">${esc(e.message)}</p>`; return; }
        const statut = ref ? ref.statut : 'libre';
        courant = {
          distanceM: p.distanceM, tempsS: p.tempsS, strategie: p.strategie, statut, libelle: ref ? ref.libelle : 'Temps choisi', mention: ref ? ref.mention : MENTIONS.libre,
          ...(pr ? { pente: p.pente, parcoursId: pc.id, parcoursNom: pc.nom } : {}),
        };
        const pentes = pr ? pentesPassages(pr, p.distanceM, p.passages) : null;
        const blocParcours = pr ? `<div class="pile" data-profil>
            <p class="petit"><strong>${esc(pc.nom)}</strong> · montée ${pr.monteeM} m · descente ${pr.descenteM} m · altitude ${pr.altMinM} à ${pr.altMaxM} m</p>
            ${svgProfil(pr)}
            ${ecartLongueur(pr, p.distanceM) > 0.03 ? `<p class="tres-petit doux">Le parcours mesure ${F.distance(pr.longueurM, u)} pour une course de ${F.distance(p.distanceM, u)} : son profil est ramené à la distance de course.</p>` : ''}
          </div>` : '';
        const rapide = ref?.id !== 'estimation' ? plusRapideQueEstimation(refs, t) : null;
        const [lib, cls] = STATUTS[statut];
        zone.innerHTML = `${rapide ? `<p class="message alerte petit">Ce temps est environ ${rapide.ecartPct} % plus rapide que ton estimation actuelle (${temps(rapide.estimationS)}). Le choix t’appartient ; un départ trop rapide se paie souvent en fin de course.</p>` : ''}
          <section class="bloc pile" data-imprimer aria-labelledby="t-passages">
            <div class="ligne espace"><h2 class="section" id="t-passages">Temps de passage</h2><span class="etiquette ${cls}">${lib}</span></div>
            <p class="petit"><strong>${F.distance(p.distanceM, u)} en ${temps(p.tempsS)}</strong> · allure moyenne ${F.allure(p.allureMoyenneSecKm, u)} · ${esc(strategie(p.strategie).libelle)}<br>
              <span class="doux">Mi-parcours : ${temps(p.moitie.tempsS)}</span></p>
            ${blocParcours}
            <div class="defile-x"><table class="tableau-suivi passages"><thead><tr><th scope="col">${u === 'mi' ? 'Mille' : 'Km'}</th>${pentes ? '<th scope="col">Pente</th>' : ''}<th scope="col">Allure <span class="doux">(min/${F.uniteDistance(u)})</span></th><th scope="col">Passage</th></tr></thead><tbody>
              ${p.passages.map((x, i) => `<tr${x.arrivee ? ' class="arrivee"' : ''}><th scope="row">${x.arrivee ? `Arrivée${x.partiel ? ` <span class="doux">(${F.distance(p.distanceM, u)})</span>` : ''}` : x.n}</th>${pentes ? `<td class="doux">${signe(pentes[i].penteMoyPct)} %</td>` : ''}<td>${F.allureValeur(x.allureSecKm, u)}</td><td><strong>${temps(x.tempsS)}</strong></td></tr>`).join('')}
            </tbody></table></div>
            <p class="tres-petit doux">${esc(courant.mention)} ${pr ? `${esc(MENTION_PENTE)} ` : ''}${esc(CONSEIL)}</p>
          </section>
          <div class="boutons"><button class="btn" type="button" data-courir>${icone('lecture')} ${enCours ? 'Utiliser pour la sortie en cours' : 'Courir avec ce plan'}</button>
            <button class="btn contour" type="button" data-imprimer-btn>Imprimer les temps de passage</button></div>`;
      }

      function memoriser() { ecrireMemo(id, { distanceM: st.distanceM, ref: st.ref, libre: st.libre, strategie: st.strategie, parcoursId: st.parcoursId }); }

      form.addEventListener('change', (e) => {
        const el = e.target;
        if (el.name === 'distance') {
          const autre = el.value === 'autre';
          r.querySelector('[data-autre]').hidden = !autre;
          if (!autre) { st.distanceM = Number(el.value); rendreRefs(); }
        } else if (el.name === 'km') {
          const km = Number(String(el.value).replace(',', '.'));
          if (km > 0) { st.distanceM = Math.round(km * 1000); rendreRefs(); }
        } else if (el.name === 'ref') {
          st.ref = el.value;
          r.querySelector('[data-champ-libre]').hidden = st.ref !== 'libre';
        } else if (el.name === 'temps') {
          const s = lireTemps(el.value);
          st.libre = Number.isFinite(s) && s > 0 ? s : null;
          if (!st.libre && el.value.trim()) toast('Temps illisible : écris par exemple 52:30 ou 1:45:00.', 'erreur');
        } else if (el.name === 'strategie') st.strategie = el.value;
        else if (el.name === 'parcours') st.parcoursId = el.value;
        memoriser();
        rendreResultat();
      });
      form.addEventListener('submit', (e) => e.preventDefault());
      r.addEventListener('click', (e) => {
        if (e.target.closest('[data-imprimer-btn]')) { window.print(); return; }
        if (!e.target.closest('[data-courir]') || !courant) return;
        if (enCours) { choisirAllure(courant); toast('Plan d’allure appliqué à la sortie en cours.'); location.hash = '#/enregistrer'; return; }
        try {
          sessionStorage.setItem('runax:allure-choisie', JSON.stringify(courant));
          if (courant.parcoursId) sessionStorage.setItem('runax:parcours-choisi', courant.parcoursId);
          if (seance) sessionStorage.setItem('runax:seance-choisie', JSON.stringify({ ...seance, source: 'plan' }));
        } catch { /* stockage indisponible */ }
        location.hash = '#/enregistrer';
      });
      rendreRefs();
      rendreResultat();
    },
  };
}
