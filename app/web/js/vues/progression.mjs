// Progression : volume par semaine ou par mois, records et meilleurs efforts, avancement du plan.
// Tout est calculé à partir des sorties enregistrées ; une période sans mesure affiche « — ».

import { etat, unites, chargerActivites, chargerPlan, aujourdhui, chargerMoi } from '../etat.mjs';
import { api } from '../api.mjs';
import { PERIODES_VOLUME, avancementVolume } from '../../../shared/materiel.mjs';
import { entete, visuel, esc, vide, icone, toast, erreursChamps } from '../ui.mjs';
import { histogramme } from '../graph.mjs';
import { periodes, evolution, records, totaux } from '../../../shared/stats.mjs';
import { reussites } from '../../../shared/reussites.mjs';
import { toutesSeances, statutSeance, objectif } from '../../../shared/plan.mjs';
import { joursEntre } from '../../../shared/dates.mjs';
import { chargeHebdo, tendanceCharge, texteTendance, MENTION_CHARGE } from '../../../shared/charge.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue() {
  const [acts, plan] = await Promise.all([chargerActivites({ forcer: true }), chargerPlan().catch(() => null)]);
  const u = unites();
  const auj = aujourdhui();
  let mode = 'semaine', mesure = 'distance';
  try { mode = sessionStorage.getItem('runax:progression') || 'semaine'; } catch { /* ignoré */ }
  const tot = totaux(acts, auj);
  const rec = records(acts);
  const incompletes = acts.filter((a) => !a.complet).length;
  const badges = reussites(acts);

  function blocPlan() {
    if (!plan) return '';
    const s = toutesSeances(plan).filter((x) => x.date <= auj);
    const faites = s.filter((x) => statutSeance(x, acts, auj).statut === 'realisee').length;
    const total = toutesSeances(plan).length;
    const course = plan.questionnaire?.dateObjectif;
    return `<section class="bloc"><div class="bloc-titre"><h2>Objectif : ${esc(objectif(plan.objectif)?.libelle)}</h2><a href="#/entrainement">Plan</a></div>
      <div class="progres" role="progressbar" aria-label="Séances du plan réalisées" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${faites}"><i style="width:${total ? Math.round((faites / total) * 100) : 0}%"></i></div>
      <p class="petit">${faites} séance${faites > 1 ? 's' : ''} réalisée${faites > 1 ? 's' : ''} sur ${total} prévues · ${s.length - faites} manquée${s.length - faites > 1 ? 's' : ''} à ce jour</p>
      ${course ? `<p class="petit doux">Course le ${F.jourIso(course)} : ${Math.max(0, joursEntre(auj, course))} jour(s) restants.</p>` : ''}</section>`;
  }

  // Objectif de volume personnel : avancement réel, jamais estimé.
  function blocObjectif() {
    const o = etat.moi.profil?.objectifVolume || null;
    const av = avancementVolume(acts, o, auj);
    const facteur = u === 'mi' ? 1609.344 : 1000;
    return `<section class="bloc pile" aria-labelledby="titre-objectif-volume"><div class="bloc-titre"><h2 id="titre-objectif-volume">Mon objectif de volume</h2></div>
      ${av ? jaugeVolume(av, u) : '<p class="petit doux">Fixe-toi une distance par semaine, par mois ou par année : RUNAX suit ton avancement avec tes sorties enregistrées.</p>'}
      <details ${av ? '' : 'open'}><summary>${av ? 'Modifier l’objectif' : 'Fixer un objectif'}</summary>
        <form class="pile" data-form-objectif novalidate style="margin-top:10px">
          <div class="grille-2">
            <div class="champ"><label for="ov-distance">Distance (${F.uniteDistance(u)})</label><input id="ov-distance" name="distance" type="number" min="1" step="1" inputmode="numeric" required value="${o ? Math.round(o.distanceM / facteur) : ''}"></div>
            <div class="champ"><label for="ov-periode">Période</label><select id="ov-periode" name="periode">${PERIODES_VOLUME.map((p) => `<option value="${p.id}" ${(o?.periode || 'semaine') === p.id ? 'selected' : ''}>${p.libelle}</option>`).join('')}</select></div>
          </div>
          <div class="champ"><label for="ov-portee">Sorties comptées</label><select id="ov-portee" name="portee"><option value="course" ${o?.portee !== 'tous' ? 'selected' : ''}>Course, trail et piste</option><option value="tous" ${o?.portee === 'tous' ? 'selected' : ''}>Tous les sports avec distance</option></select></div>
          <div class="boutons cote"><button class="btn" type="submit">Enregistrer</button>${o ? '<button class="btn contour" type="button" data-retirer-objectif>Retirer</button>' : ''}</div>
        </form></details></section>`;
  }

  // Réussites : obtenues en couleur, les autres avec leur progression réelle (jamais estimée).
  function valeurBadge(b, v) {
    if (b.unite === 'm') return F.distance(v, u);
    if (b.unite === 'semaine') return `${v} sem.`;
    return `${v} sortie${v > 1 ? 's' : ''}`;
  }
  function blocReussites() {
    const obtenues = badges.filter((b) => b.obtenue);
    const prochaine = badges.filter((b) => !b.obtenue).sort((a, b) => b.progression - a.progression)[0];
    return `<section class="bloc" aria-labelledby="titre-reussites"><div class="bloc-titre"><h2 id="titre-reussites">Réussites · ${obtenues.length}/${badges.length}</h2></div>
      ${prochaine ? `<div class="prochaine-reussite"><span class="tres-petit">Prochaine réussite</span><strong>${esc(prochaine.titre)}</strong>
        <div class="progres" role="progressbar" aria-label="Progression vers ${esc(prochaine.titre)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(prochaine.progression * 100)}"><i style="width:${Math.round(prochaine.progression * 100)}%"></i></div>
        <span class="petit">${valeurBadge(prochaine, prochaine.valeur)} sur ${valeurBadge(prochaine, prochaine.cible)}${prochaine.description ? ` · ${esc(prochaine.description)}` : ''}</span></div>` : ''}
      <ul class="badges">${badges.map((b) => `<li class="badge ${b.obtenue ? 'obtenu' : ''} f-${b.famille}"><span class="medaille" aria-hidden="true">${icone(b.obtenue ? 'defi' : 'cible')}</span>
        <span class="t">${esc(b.titre)}</span><span class="tres-petit doux">${b.obtenue ? 'Obtenue' : `${Math.round(b.progression * 100)} %`}</span><span class="sr">${b.obtenue ? '' : esc(b.description || '')}</span></li>`).join('')}</ul>
      <p class="tres-petit doux">Calculées uniquement à partir de tes sorties enregistrées : distances « d’une traite » sur des sorties complètes de course, trail ou piste ; une sortie à vérifier (doublon possible) ne compte pas. Visibles par toi seul.</p></section>`;
  }

  function rendre(r) {
    const liste = periodes(acts, mode, mode === 'mois' ? 12 : 12, auj);
    const val = (p) => (mesure === 'distance' ? (p.distanceM == null ? null : p.distanceM / (u === 'mi' ? 1609.344 : 1000)) : mesure === 'duree' ? (p.nb ? p.dureeMs / 3600e3 : null) : p.nb || null);
    const fmt = (v) => (mesure === 'sorties' ? String(Math.round(v)) : new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 1 }).format(v));
    const unite = mesure === 'distance' ? F.uniteDistance(u) : mesure === 'duree' ? 'h' : 'sorties';
    const ev = evolution(liste);
    const cours = liste[liste.length - 1];
    r.querySelector('[data-periodes]').innerHTML = `
      <div class="segment" role="group" aria-label="Période"><button type="button" data-mode="semaine" aria-pressed="${mode === 'semaine'}">Semaines</button><button type="button" data-mode="mois" aria-pressed="${mode === 'mois'}">Mois</button></div>
      <div class="puces">${[['distance', 'Distance'], ['duree', 'Temps'], ['sorties', 'Sorties']].map(([k, l]) => `<button class="puce ${k === mesure ? 'actif' : ''}" data-mesure="${k}">${l}</button>`).join('')}</div>
      <div class="stats vives">
        <div class="stat"><div class="l">${mode === 'mois' ? 'Ce mois-ci' : 'Cette semaine'}</div><div class="v">${cours.distanceM != null ? F.distanceValeur(cours.distanceM, u) : '—'}<small>${cours.distanceM != null ? F.uniteDistance(u) : ''}</small></div></div>
        <div class="stat"><div class="l">Temps</div><div class="v">${cours.nb ? F.dureeCourte(cours.dureeMs) : '—'}</div></div>
        <div class="stat"><div class="l">Sorties</div><div class="v">${cours.nb}</div></div>
      </div>
      ${histogramme(liste.map((p) => ({ libelle: p.libelle, valeur: val(p), actif: p.enCours })), { format: fmt, unite })}
      <p class="petit doux">${ev ? `Dernière ${mode === 'mois' ? 'période' : 'semaine'} complète : ${F.distance(ev.derniere.distanceM, u)}, ${ev.ecartM >= 0 ? '+' : ''}${Math.round(ev.ratio * 100)} % par rapport à la précédente.` : 'Comparaison disponible quand deux périodes complètes ont une distance mesurée.'}</p>
      <ul class="liste">${liste.slice().reverse().slice(0, 6).map((p) => `<li class="ligne espace" style="padding:8px 0"><span>${p.enCours ? `${esc(p.libelle)} (en cours)` : esc(p.libelle)}</span><span>${p.distanceM != null ? F.distance(p.distanceM, u) : '—'}</span><span class="doux">${p.nb ? F.dureeCourte(p.dureeMs) : '—'}</span><span class="doux">${p.nb} sortie${p.nb > 1 ? 's' : ''}</span></li>`).join('')}</ul>`;
  }

  /** Charge d'entraînement : durée × effort ressenti, par semaine, et tendance sur 4 semaines. */
  function blocCharge() {
    const hebdo = chargeHebdo(acts, auj, { semaines: 8 });
    const t = tendanceCharge(acts, auj);
    const notees = hebdo.reduce((n, w) => n + w.notees, 0);
    const sans = hebdo.reduce((n, w) => n + w.sansEffort, 0);
    const classe = { 'hausse-forte': 'alerte', hausse: 'info', baisse: 'info', stable: 'ok' }[t.niveau] || 'info';
    return `<section class="bloc pile" aria-labelledby="titre-charge"><div class="bloc-titre"><h2 id="titre-charge">Charge d’entraînement</h2></div>
      ${notees ? `<div class="stats deux"><div class="stat"><div class="l">7 derniers jours</div><div class="v">${t.aigue}<small> pts</small></div></div>
          <div class="stat"><div class="l">Moyenne sur 4 semaines</div><div class="v">${t.chronique || '—'}<small>${t.chronique ? ' pts' : ''}</small></div></div></div>
        ${histogramme(hebdo.map((w) => ({ libelle: new Date(`${w.lundi}T12:00`).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' }), valeur: w.charge, actif: w.enCours })), { unite: 'pts' })}
        <p class="message ${classe} petit">${esc(texteTendance(t))}</p>`
      : '<p class="petit doux">Note l’effort ressenti (1 à 10) à la fin de tes sorties, ou depuis la page d’une sortie : ta charge et sa tendance apparaîtront ici.</p>'}
      ${sans ? `<p class="tres-petit doux">${sans} sortie${sans > 1 ? 's' : ''} des 8 dernières semaines sans effort noté : non comptée${sans > 1 ? 's' : ''} dans la charge.</p>` : ''}
      <p class="tres-petit doux">Charge d’une sortie = durée en minutes × effort ressenti. ${MENTION_CHARGE}</p></section>`;
  }

  return {
    html: `${entete('Progression', { retour: '#/vous' })}
    <div class="contenu">
      ${visuel('progression', '<h3>Ta progression</h3><p>Volume, records et réussites calculés depuis tes sorties.</p>', { hauteur: 160 })}
      ${acts.length ? `
      <a class="carte-annee" href="#/bilan">${icone('progression')}<span class="flex1"><strong>Ton année ${auj.slice(0, 4)} en chiffres</strong><br><span class="petit">Meilleur mois, régularité, meilleurs temps, habitudes</span></span>${icone('chevron')}</a>
      <section class="bloc" data-periodes></section>
      ${incompletes ? `<p class="message alerte petit">${incompletes} sortie${incompletes > 1 ? 's' : ''} incomplète${incompletes > 1 ? 's' : ''} : comptée${incompletes > 1 ? 's' : ''} dans le volume, jamais dans les records.</p>` : ''}
      ${blocPlan()}
      <section class="bloc"><div class="bloc-titre"><h2>Records personnels</h2></div>
        ${rec.efforts.length ? `<div class="grille-2">${rec.efforts.map((e) => `<a class="record" href="#/activite/${e.activiteId}"><span class="d">${esc(e.libelle)}</span><span class="v">${F.duree(e.dureeMs)}</span><span class="tres-petit doux">${F.allure(e.dureeMs / 1000 / (e.distanceM / 1000), u)} · ${esc(F.jourIso(e.jour))}</span></a>`).join('')}</div>`
          : '<p class="doux petit">Pas encore de record : ils viennent des sorties complètes de course à pied ou de trail, mesurées par GPS, sur une portion continue (sans pause ni perte de signal).</p>'}
        ${rec.plusLongue ? `<a class="element" href="#/activite/${rec.plusLongue.id}"><span class="flex1">Plus longue sortie</span><strong>${F.distance(rec.plusLongue.distanceM, u)}</strong></a>` : ''}
        ${rec.plusDuree ? `<a class="element" href="#/activite/${rec.plusDuree.id}"><span class="flex1">Plus longue durée</span><strong>${F.duree(rec.plusDuree.dureeMs)}</strong></a>` : ''}
      </section>
      ${blocCharge()}
      ${blocObjectif()}
      ${blocReussites()}
      <section class="bloc"><div class="bloc-titre"><h2>Depuis le début</h2></div>
        <div class="stats"><div class="stat"><div class="l">Distance</div><div class="v">${tot.distanceM != null ? F.distanceValeur(tot.distanceM, u) : '—'}<small>${tot.distanceM != null ? F.uniteDistance(u) : ''}</small></div></div>
        <div class="stat"><div class="l">Temps</div><div class="v">${F.dureeCourte(tot.dureeMs)}</div></div>
        <div class="stat"><div class="l">Sorties</div><div class="v">${tot.nb}</div></div></div>
        <p class="petit doux">Série en cours : ${tot.serieSemaines} semaine${tot.serieSemaines > 1 ? 's' : ''} consécutive${tot.serieSemaines > 1 ? 's' : ''} avec au moins une sortie.</p>
      </section>`
      : `${blocPlan()}${blocObjectif()}<div class="bloc">${vide('progression', 'Ta progression commence ici', 'Les graphiques, totaux et records se remplissent avec tes sorties enregistrées. Rien n’est estimé ni inventé.', '<a class="btn" href="#/enregistrer" style="width:auto">Enregistrer une sortie</a>')}</div>`}
    </div>`,
    apres(r) {
      const formObj = r.querySelector('[data-form-objectif]');
      const enregistrerObjectif = async (objectifVolume) => {
        try {
          await api('/api/profil', { methode: 'PUT', corps: { profil: { objectifVolume } } });
          await chargerMoi();
          toast(objectifVolume ? 'Objectif enregistré.' : 'Objectif retiré.');
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        } catch (err) { erreursChamps(formObj, err.details || {}); toast(err.message, 'erreur'); }
      };
      formObj?.addEventListener('submit', (e) => {
        e.preventDefault();
        const f = new FormData(formObj);
        const v = Number(f.get('distance'));
        if (!(v > 0)) { erreursChamps(formObj, { distance: 'Indique une distance.' }); return; }
        enregistrerObjectif({ periode: f.get('periode'), distanceM: Math.round(v * (u === 'mi' ? 1609.344 : 1000)), portee: f.get('portee') });
      });
      r.querySelector('[data-retirer-objectif]')?.addEventListener('click', () => enregistrerObjectif(null));
      if (!acts.length) return;
      rendre(r);
      r.addEventListener('click', (e) => {
        const m = e.target.closest('[data-mode]');
        const k = e.target.closest('[data-mesure]');
        if (m) { mode = m.dataset.mode; try { sessionStorage.setItem('runax:progression', mode); } catch { /* ignoré */ } rendre(r); }
        if (k) { mesure = k.dataset.mesure; rendre(r); }
      });
    },
  };
}

/** Jauge d'avancement vers l'objectif de volume (partagée avec l'Accueil). */
export function jaugeVolume(av, u, { pause = false } = {}) {
  const pct = Math.min(100, Math.round(av.ratio * 100));
  const lib = { semaine: 'cette semaine', mois: 'ce mois-ci', annee: 'cette année' }[av.periode];
  const enAvance = av.distanceM >= av.attenduM;
  return `<div class="jauge-volume">
    <div class="ligne espace"><span class="petit"><strong>${F.distance(av.distanceM, u)}</strong> sur ${F.distance(av.cibleM, u)} ${lib}</span><span class="etiquette ${av.atteint ? 'ok' : ''}">${pct} %</span></div>
    <div class="progres" role="progressbar" aria-label="Objectif de volume ${lib}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
    <p class="tres-petit doux">${av.atteint ? 'Objectif atteint.' : pause ? 'Objectif en pause : tu as signalé une douleur ou un malaise.' : `Reste ${F.distance(av.resteM, u)} en ${av.joursRestants + 1} jour${av.joursRestants + 1 > 1 ? 's' : ''} · ${enAvance ? 'en avance sur le rythme' : 'un peu en dessous du rythme'}`}${av.portee === 'tous' ? ' · tous sports' : ' · course, trail, piste'}</p>
  </div>`;
}
