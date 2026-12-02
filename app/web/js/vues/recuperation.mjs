// Récupération : séances de force, mobilité et récupération, et journal personnel des ressentis.
// Le journal est une auto-évaluation : RUNAX ne pose aucun diagnostic et ne prétend pas prévenir une blessure.

import { api } from '../api.mjs';
import { etat, chargerMoi, aujourdhui } from '../etat.mjs';
import { entete, visuel, icone, esc, toast, confirmer, COULEURS_SEANCE, erreurBloc } from '../ui.mjs';
import { courbe } from '../graph.mjs';
import { typeSeance } from '../../../shared/seances.mjs';
import * as F from '../../../shared/format.mjs';

const AVERTISSEMENT = 'Ce journal sert à suivre ce que tu ressens. Ce n’est pas un avis médical et RUNAX ne pose aucun diagnostic. Si une douleur est forte, dure plus de quelques jours, s’aggrave, ou s’accompagne d’un gonflement ou d’une gêne pour marcher, consulte un professionnel de santé.';

export default async function vue() {
  const consenti = !!etat.moi.profil?.consentementSante;
  let donnees = null, erreur = null;
  if (consenti) { try { donnees = await api('/api/ressentis'); } catch (e) { erreur = e; } }
  const tuiles = ['renforcement', 'mobilite', 'recuperation'].map((id) => {
    const t = typeSeance(id);
    return `<a class="tuile-seance" style="--couleur:${COULEURS_SEANCE[id]}" href="#/seances/${id}">${icone('sante', 'fond')}<span class="n">${esc(t.libelle)}</span><span class="d">${esc(t.effort)}</span></a>`;
  }).join('');

  function journal() {
    if (!consenti) {
      return `<section class="bloc"><h3>Journal des ressentis</h3>
        <p class="petit">Note une zone sensible (genou, mollet, tendon…) et son intensité de 0 à 10, puis suis son évolution.</p>
        <p class="petit doux">${AVERTISSEMENT}</p>
        <p class="petit doux">Ces données de santé restent privées : visibles par toi seul, jamais partagées, jamais montrées au coach sans ton accord, incluses dans l’export et supprimées avec ton compte. Tu peux désactiver le journal à tout moment.</p>
        <label class="option"><input type="checkbox" data-consentement><span>J’accepte que RUNAX enregistre ces ressentis sur mon compte, pour mon usage personnel.</span></label>
        <button class="btn" data-action="activer" disabled>Activer le journal</button></section>`;
    }
    if (erreur) return erreurBloc(erreur);
    const { zones, entrees } = donnees;
    const parZone = {};
    for (const e of entrees) (parZone[e.zone + (e.cote ? ` (${e.cote})` : '')] ||= []).push(e);
    return `<section class="bloc"><h3>Nouveau ressenti</h3>
      <form class="pile" data-ajout>
        <div class="champ"><label for="z">Zone</label><select id="z" name="zone" required><option value="">Choisis une zone</option>${zones.map((z) => `<option>${esc(z)}</option>`).join('')}</select></div>
        <div class="puces" role="radiogroup" aria-label="Côté">${[['gauche', 'Gauche'], ['droite', 'Droite'], ['les-deux', 'Les deux'], ['', 'Sans objet']].map(([v, l]) => `<label class="puce"><input type="radio" name="cote" value="${v}" ${v === '' ? 'checked' : ''}>${l}</label>`).join('')}</div>
        <div class="champ"><label for="i">Intensité ressentie : <strong data-val>3</strong> / 10</label><input id="i" name="intensite" type="range" min="0" max="10" value="3" style="accent-color:var(--rose)">
          <p class="aide">0 = rien, 10 = la pire douleur imaginable. Auto-évaluation.</p></div>
        <div class="champ"><label for="j">Jour</label><input id="j" name="jour" type="date" max="${aujourdhui()}" value="${aujourdhui()}"></div>
        <div class="champ"><label for="n">Description (facultatif)</label><textarea id="n" name="note" maxlength="500" placeholder="Quand ça apparaît, ce qui soulage…"></textarea></div>
        <button class="btn" type="submit">Enregistrer</button></form></section>
      ${Object.keys(parZone).length ? Object.entries(parZone).map(([z, l]) => {
        const pts = l.slice().reverse().slice(-12).map((e) => ({ libelle: F.jourIso(e.jour).replace(/^\S+ /, ''), valeur: e.intensite }));
        const dernier = l[0];
        const haut = dernier.intensite >= 7;
        return `<section class="bloc"><div class="ligne espace"><h3>${esc(z)}</h3><span class="etiquette ${haut ? 'erreur' : dernier.intensite >= 4 ? 'alerte' : 'ok'}">Dernier : ${dernier.intensite}/10</span></div>
          ${pts.length > 1 ? courbe(pts) : ''}
          ${haut ? '<p class="message alerte petit">Intensité élevée : réduis ou arrête l’effort qui la provoque et pense à consulter un professionnel de santé.</p>' : ''}
          <ul class="liste">${l.slice(0, 5).map((e) => `<li class="ligne espace" style="padding:8px 0"><span class="petit">${F.jourIso(e.jour)}</span><span>${e.intensite}/10</span><span class="flex1 doux petit" style="text-align:right">${esc(e.note || '')}</span><button class="btn-icone" data-suppr="${e.id}" aria-label="Supprimer">${icone('poubelle')}</button></li>`).join('')}</ul></section>`;
      }).join('') : '<p class="doux petit">Aucun ressenti noté.</p>'}
      <p class="tres-petit doux">${AVERTISSEMENT}</p>
      <button class="lien-btn" data-action="desactiver">Désactiver le journal</button>`;
  }

  return {
    html: `${entete('Récupération', { retour: '#/entrainement' })}<div class="contenu">
      ${visuel('recuperation', '<h3>Récupérer pour mieux courir</h3><p>Mobilité, étirements et journal de ressenti.</p>', { hauteur: 160 })}
      <section class="pile"><h2 class="section">Séances</h2><div class="tuiles-seances">${tuiles}</div></section>
      ${journal()}
    </div>`,
    apres(r) {
      r.querySelector('[data-consentement]')?.addEventListener('change', (e) => { r.querySelector('[data-action=activer]').disabled = !e.target.checked; });
      r.querySelector('[name=intensite]')?.addEventListener('input', (e) => { r.querySelector('[data-val]').textContent = e.target.value; });
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-action],[data-suppr]');
        if (!b) return;
        try {
          if (b.dataset.action === 'activer' || b.dataset.action === 'desactiver') {
            const actif = b.dataset.action === 'activer';
            if (!actif && !(await confirmer('Désactiver le journal ?', 'Tes ressentis déjà notés restent enregistrés (supprime-les un par un si tu le souhaites). Plus rien ne pourra être ajouté.', { oui: 'Désactiver' }))) return;
            await api('/api/profil', { methode: 'PUT', corps: { profil: { consentementSante: actif } } });
            await chargerMoi();
            window.dispatchEvent(new HashChangeEvent('hashchange'));
          }
          if (b.dataset.suppr && await confirmer('Supprimer ce ressenti ?', 'Action définitive.', { oui: 'Supprimer', danger: true })) {
            await api(`/api/ressentis/${b.dataset.suppr}`, { methode: 'DELETE' });
            window.dispatchEvent(new HashChangeEvent('hashchange'));
          }
        } catch (err) { toast(err.message, 'erreur'); }
      });
      r.querySelector('[data-ajout]')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.target));
        if (!f.zone) { toast('Choisis une zone.', 'erreur'); return; }
        try {
          await api('/api/ressentis', { methode: 'POST', corps: { ...f, intensite: Number(f.intensite), cote: f.cote || null } });
          toast('Ressenti enregistré.');
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
