// Organisation d'une compétition (équipe BENEX ATHLETIC) : parcours et points de contrôle, chronométreur
// partenaire, dossards des inscrits, étapes préparation → en cours → provisoire → officiel,
// demandes de correction. Les temps ne se saisissent pas ici : seul le chronométreur les envoie.

import { api } from '../api.mjs';
import { etat } from '../etat.mjs';
import { entete, esc, erreurBloc, toast, confirmer } from '../ui.mjs';
import * as F from '../../../shared/format.mjs';

const ETAPES = { preparation: 'Préparation', en_cours: 'En cours', provisoire: 'Provisoire', officiel: 'Officiel' };
const SUIVANTE = { preparation: 'en_cours', en_cours: 'provisoire', provisoire: 'officiel' };

export default async function vue({ id: evenementId }) {
  if (etat.moi.role !== 'admin') return { redirection: `#/evenement/${evenementId}` };
  let e, c = null, corrections = [];
  try {
    e = await api(`/api/evenements/${evenementId}`);
    if (e.competition) {
      c = await api(`/api/competitions/${e.competition.id}/direct`).catch(() => null);
      corrections = await api(`/api/competitions/${e.competition.id}/corrections`).catch(() => []);
    }
  } catch (err) { return { html: `${entete('Organiser la compétition', { retour: '#/club/evenements' })}<div class="contenu">${erreurBloc(err)}</div>` }; }
  const statut = e.competition?.statut || null;
  const inscrits = (e.participants || []).filter((p) => p.statut === 'inscrit');
  const pointsDefaut = c?.points?.map((p) => `${p.id};${p.nom};${p.distanceM ?? ''}`).join('\n') || `arrivee;Arrivée;${e.distanceKm ? Math.round(e.distanceKm * 1000) : ''}`;

  return {
    html: `${entete('Organiser la compétition', { retour: `#/evenement/${evenementId}` })}<div class="contenu pile">
      <h3>${esc(e.titre)}</h3>
      <p class="message info petit">Les temps viennent uniquement du chronométreur partenaire (import par jeton, RUNAX_CHRONO_JETON). Sans partenaire, pas de direct : rien n’est saisi à la main.</p>
      ${statut ? `<p>Étape : <strong>${ETAPES[statut]}</strong>${statut !== 'preparation' ? ` · <a href="#/competition/${e.competition.id}">voir le direct</a>` : ''}</p>` : ''}
      ${!statut || statut === 'preparation' ? `<form class="bloc pile" data-parcours><h2 class="section">Parcours</h2>
        <div class="champ"><label for="cd">Distance (m)</label><input id="cd" name="distanceM" type="text" inputmode="numeric" value="${e.distanceKm ? Math.round(e.distanceKm * 1000) : ''}" required></div>
        <div class="champ"><label for="cc">Chronométreur partenaire</label><input id="cc" name="chronometreur" type="text" maxlength="80" value="${esc(c?.chronometreur || '')}" required></div>
        <div class="champ"><label for="cp">Points de contrôle, un par ligne, dans l’ordre : identifiant;nom;distance en m (le dernier = arrivée)</label><textarea id="cp" name="points" rows="4">${esc(pointsDefaut)}</textarea></div>
        <button class="btn" type="submit">${statut ? 'Mettre à jour le parcours' : 'Créer la compétition'}</button></form>` : ''}
      ${statut ? `<form class="bloc pile" data-dossards><h2 class="section">Dossards (${inscrits.length} inscrit${inscrits.length > 1 ? 's' : ''})</h2>
        <p class="petit doux">Une ligne par athlète inscrit : numéro;courriel du compte BENEX ATHLETIC.</p>
        <textarea name="liste" rows="4" aria-label="Dossards"></textarea><button class="btn contour" type="submit">Attribuer</button><div data-refus></div></form>` : ''}
      ${statut && SUIVANTE[statut] ? `<button class="btn" data-etape="${SUIVANTE[statut]}">Passer à l’étape « ${ETAPES[SUIVANTE[statut]]} »</button>` : ''}
      ${corrections.length ? `<section class="bloc pile"><h2 class="section">Demandes de correction</h2>${corrections.map((x) => `<div class="bloc compact pile"><p><strong>Dossard ${esc(x.dossard)}</strong> · ${esc(x.athlete.nom)} · ${F.dateHeure(x.creeLe)}</p><p class="petit">${esc(x.motif)}</p>
        ${x.statut === 'ouverte' ? `<input type="text" data-reponse="${x.id}" maxlength="500" placeholder="Réponse à l’athlète" aria-label="Réponse"><div class="boutons"><button class="btn petit" data-decision="acceptee" data-id="${x.id}">Accepter (transmettre au chronométreur)</button><button class="btn contour petit" data-decision="refusee" data-id="${x.id}">Refuser</button></div>` : `<p class="tres-petit doux">${x.statut === 'acceptee' ? 'Acceptée' : 'Refusée'}${x.reponse ? ` · ${esc(x.reponse)}` : ''}</p>`}</div>`).join('')}</section>` : ''}
    </div>`,
    apres(r) {
      const recharger = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
      r.querySelector('[data-parcours]')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const f = new FormData(ev.target);
        const points = String(f.get('points') || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [pid, nom, d] = l.split(';').map((x) => x?.trim()); return { id: pid, nom, distanceM: Number(d) || null }; });
        try { await api(`/api/evenements/${evenementId}/competition`, { methode: 'POST', corps: { distanceM: Number(f.get('distanceM')), chronometreur: f.get('chronometreur'), points, departLe: e.debut } }); toast('Parcours enregistré.'); recharger(); }
        catch (err) { toast(err.message, 'erreur'); }
      });
      r.querySelector('[data-dossards]')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const dossards = String(new FormData(ev.target).get('liste') || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [numero, courriel] = l.split(';').map((x) => x?.trim()); return { numero, courriel }; });
        try {
          const res = await api(`/api/competitions/${e.competition.id}/dossards`, { methode: 'POST', corps: { dossards } });
          toast(`${res.ok} dossard(s) attribué(s).`);
          ev.target.querySelector('[data-refus]').innerHTML = res.refus.map((x) => `<p class="message alerte petit">${esc(String(x.numero ?? ''))} : ${esc(x.raison)}</p>`).join('');
        } catch (err) { toast(err.message, 'erreur'); }
      });
      r.addEventListener('click', async (ev) => {
        const et = ev.target.closest('[data-etape]');
        if (et) {
          const officiel = et.dataset.etape === 'officiel';
          if (!(await confirmer(`Passer à « ${ETAPES[et.dataset.etape]} » ?`, officiel ? 'Les résultats deviennent officiels : chaque athlète est invité à les confirmer dans son plan. Après, seul le chronométreur peut envoyer une correction explicite.' : 'Les athlètes avec un dossard sont prévenus.'))) return;
          try { await api(`/api/competitions/${e.competition.id}/statut`, { methode: 'POST', corps: { statut: et.dataset.etape } }); recharger(); } catch (err) { toast(err.message, 'erreur'); }
          return;
        }
        const d = ev.target.closest('[data-decision]');
        if (!d) return;
        try { await api(`/api/corrections/${d.dataset.id}`, { methode: 'POST', corps: { decision: d.dataset.decision, reponse: r.querySelector(`[data-reponse="${d.dataset.id}"]`)?.value || '' } }); recharger(); } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
