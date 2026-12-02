// Bilan de l'année : distance, temps, régularité, meilleur mois, plus longue sortie, meilleurs temps,
// habitudes. Calculé sur l'appareil à partir des sorties enregistrées ; privé, partageable en image.

import { chargerActivites, unites, aujourdhui } from '../etat.mjs';
import { entete, esc, vide, icone, dialogue } from '../ui.mjs';
import { histogramme } from '../graph.mjs';
import { bilanAnnee, anneesDisponibles, anneeTerminee } from '../../../shared/bilan-annee.mjs';
import { sport as sportDe } from '../../../shared/sports.mjs';
import { tempsAnnee } from '../image-partage.mjs';
import * as F from '../../../shared/format.mjs';

const pourcent = (p) => `${Math.round(p * 100)} %`;
const leMoment = (n) => (n === 'nuit' ? 'la nuit' : n === 'après-midi' ? 'l’après-midi' : `le ${n}`);
// Une ou deux préférences à égalité : on les nomme ; au-delà, c'est réparti.
function preference(p, f = (x) => x) {
  if (p.noms.length > 2) return '<strong>Réparti</strong>';
  return `<strong>${p.noms.map((n) => esc(f(n))).join(' et ')}</strong><span class="doux petit">&nbsp;${pourcent(p.part)}${p.noms.length > 1 ? ' chacun' : ''}</span>`;
}

export default async function vue({ annee } = {}) {
  const acts = await chargerActivites().catch(() => []);
  const u = unites();
  const auj = aujourdhui();
  const annees = anneesDisponibles(acts);
  const choisie = Number(annee) || annees[0] || Number(auj.slice(0, 4));
  const b = bilanAnnee(acts, choisie);
  const enCours = !anneeTerminee(choisie, auj);
  const choixAnnees = annees.length > 1 ? `<nav class="puces" aria-label="Année">${annees.map((a) => `<a class="puce" href="#/bilan/${a}" ${a === choisie ? 'aria-current="page"' : ''}>${a}</a>`).join('')}</nav>` : '';
  if (!b) {
    return {
      html: `${entete('Ton année RUNAX', { retour: '#/progression' })}<div class="contenu">${choixAnnees}
        <div class="bloc">${vide('progression', `Aucune sortie en ${choisie}`, 'Ton bilan se remplit avec tes sorties enregistrées : rien n’est estimé ni inventé.', '<a class="btn" href="#/enregistrer" style="width:auto">Enregistrer une sortie</a>')}</div></div>`,
    };
  }
  const s = (n, mot, pluriel = `${mot}s`) => `${n} ${n > 1 ? pluriel : mot}`;
  const efforts = b.meilleursEfforts.slice(0, 6);
  return {
    html: `${entete('Ton année RUNAX', { retour: '#/progression' })}<div class="contenu">
      ${choixAnnees}
      <section class="bilan-annee heros-bilan">
        <span class="petit">${enCours ? `Année en cours · au ${F.jourIso(auj)}` : 'Ton année complète'}</span>
        <h2 class="annee">${b.annee}</h2>
        <div class="chiffres">
          <div><span class="l">Distance</span><span class="v">${b.distanceM != null ? `${F.distanceValeur(b.distanceM, u)}<small>${F.uniteDistance(u)}</small>` : '—'}</span></div>
          <div><span class="l">Sorties</span><span class="v">${b.nb}</span></div>
          <div><span class="l">Temps</span><span class="v">${esc(tempsAnnee(b.dureeMs))}</span></div>
          <div><span class="l">Jours actifs</span><span class="v">${b.joursActifs}</span></div>
        </div>
        <button class="btn" data-action="partager">${icone('partager')} Partager mon année</button>
      </section>

      <section class="bloc pile"><div class="bloc-titre"><h2>Régularité</h2></div>
        <div class="stats"><div class="stat"><div class="l">Semaines actives</div><div class="v">${b.semainesActives}<small>/52</small></div></div>
          <div class="stat"><div class="l">Plus longue série</div><div class="v">${b.serieSemaines}<small> sem.</small></div></div>
          ${b.distanceCourseM != null && b.distanceCourseM !== b.distanceM ? `<div class="stat"><div class="l">Course à pied</div><div class="v">${F.distanceValeur(b.distanceCourseM, u)}<small>${F.uniteDistance(u)}</small></div></div>` : ''}</div>
        <p class="petit doux">Plus longue série : ${s(b.serieSemaines, 'semaine')} d’affilée avec au moins une sortie.</p>
      </section>

      <section class="bloc pile"><div class="bloc-titre"><h2>Mois par mois</h2></div>
        ${histogramme(b.parMois.map((m) => ({ libelle: m.nom.slice(0, 3), valeur: m.distanceM || null, actif: b.meilleurMois?.mois === m.mois })), { format: (v) => F.distanceValeur(v, u), unite: F.uniteDistance(u) })}
        ${b.meilleurMois ? `<p class="petit"><strong>Meilleur mois : ${esc(b.meilleurMois.nom)}</strong>, ${F.distance(b.meilleurMois.distanceM, u)} en ${s(b.meilleurMois.nb, 'sortie')}.</p>` : ''}
        ${b.moisLePlusActif && b.moisLePlusActif.mois !== b.meilleurMois?.mois ? `<p class="petit doux">Mois le plus actif : ${esc(b.moisLePlusActif.nom)} (${s(b.moisLePlusActif.nb, 'sortie')}).</p>` : ''}
      </section>

      ${b.plusLongue || b.plusDuree ? `<section class="bloc pile"><div class="bloc-titre"><h2>Tes grandes sorties</h2></div>
        ${b.plusLongue ? `<a class="element" href="#/activite/${b.plusLongue.id}"><span class="flex1">Plus longue sortie<br><span class="doux petit">${esc(b.plusLongue.titre)} · ${F.jourIso(b.plusLongue.jour)}</span></span><strong>${F.distance(b.plusLongue.distanceM, u)}</strong></a>` : ''}
        ${b.plusDuree ? `<a class="element" href="#/activite/${b.plusDuree.id}"><span class="flex1">Plus longue durée<br><span class="doux petit">${esc(b.plusDuree.titre)} · ${F.jourIso(b.plusDuree.jour)}</span></span><strong>${F.duree(b.plusDuree.dureeMs)}</strong></a>` : ''}
        ${b.premiere ? `<a class="element" href="#/activite/${b.premiere.id}"><span class="flex1">Première sortie de l’année<br><span class="doux petit">${esc(b.premiere.titre)}</span></span><strong>${F.jourIso(b.premiere.jour).replace(/^\S+ /, '')}</strong></a>` : ''}
      </section>` : ''}

      ${efforts.length ? `<section class="bloc pile"><div class="bloc-titre"><h2>Meilleurs temps de l’année</h2></div>
        <div class="grille-2">${efforts.map((e) => `<a class="record" href="#/activite/${e.activiteId}"><span class="d">${esc(e.libelle)}</span><span class="v">${F.duree(e.dureeMs)}</span><span class="tres-petit doux">${F.jourIso(e.jour)}</span></a>`).join('')}</div>
        <p class="tres-petit doux">Sorties complètes de course ou de trail mesurées par GPS, comme pour tes records.</p></section>` : ''}

      <section class="bloc pile"><div class="bloc-titre"><h2>Tes habitudes</h2></div>
        <ul class="liste">
          <li class="element"><span class="flex1">Jour préféré${b.jourPrefere.noms.length > 2 ? '<br><span class="doux petit">aucun jour ne ressort</span>' : ''}</span>${preference(b.jourPrefere)}</li>
          <li class="element"><span class="flex1">Moment préféré${b.momentPrefere.noms.length > 2 ? '<br><span class="doux petit">aucun moment ne ressort</span>' : ''}</span>${preference(b.momentPrefere, leMoment)}</li>
          ${b.effortMoyen != null ? `<li class="element"><span class="flex1">Effort ressenti moyen<br><span class="doux petit">sur ${s(b.effortsNotes, 'sortie notée', 'sorties notées')}</span></span><strong>${String(b.effortMoyen).replace('.', ',')}/10</strong></li>` : ''}
        </ul></section>

      <section class="bloc pile"><div class="bloc-titre"><h2>Par activité</h2></div>
        <ul class="liste">${b.parSport.map((x) => `<li class="element"><span class="flex1">${esc(sportDe(x.sport)?.libelle || x.sport)}<br><span class="doux petit">${s(x.nb, 'sortie')} · ${esc(tempsAnnee(x.dureeMs))}</span></span><strong>${x.distanceM ? F.distance(x.distanceM, u) : ''}</strong></li>`).join('')}</ul></section>

      <p class="tres-petit doux">Calculé sur ton appareil, uniquement à partir de tes sorties enregistrées en ${b.annee} (les sorties « à vérifier » ne comptent pas). Ton bilan est privé : l’image n’est partagée que si tu le choisis.</p>
    </div>`,
    apres(r) {
      r.querySelector('[data-action=partager]')?.addEventListener('click', async (e) => {
        const bouton = e.currentTarget;
        bouton.disabled = true;
        try {
          const { creerImageBilan } = await import('../image-partage.mjs');
          const blob = await creerImageBilan(b, { unites: u, enCours });
          const url = URL.createObjectURL(blob);
          const fichier = new File([blob], `runax-bilan-${b.annee}.png`, { type: 'image/png' });
          const peutPartager = !!navigator.canShare?.({ files: [fichier] });
          await dialogue(`<h2>Partager mon année</h2><img src="${url}" alt="Image du bilan ${b.annee}" style="width:100%;border-radius:16px;margin:8px 0">
            <p class="tres-petit doux">Image créée sur ton appareil : chiffres de l’année seulement, sans carte ni tracé. Rien n’est publié dans RUNAX.</p>
            <div class="boutons">${peutPartager ? '<button class="btn" data-partager-image>Partager</button>' : ''}<a class="btn ${peutPartager ? 'contour' : ''}" href="${url}" download="${fichier.name}">Enregistrer l’image</a>
            <button class="btn contour" data-valeur="">Fermer</button></div>`, {
            monter: (d) => d.querySelector('[data-partager-image]')?.addEventListener('click', () => navigator.share({ files: [fichier], title: `Mon année ${b.annee}` }).catch(() => {})),
          });
          setTimeout(() => URL.revokeObjectURL(url), 60000);
        } finally { bouton.disabled = false; }
      });
    },
  };
}
