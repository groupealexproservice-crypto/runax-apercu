// Première configuration du profil sportif : seulement ce qui sert à l'application.

import { api } from '../api.mjs';
import { etat, chargerMoi } from '../etat.mjs';
import { entete, toast, esc } from '../ui.mjs';
import { NIVEAUX } from '../../../shared/plan.mjs';
import { SPORTS } from '../../../shared/sports.mjs';
import { JOURS } from '../../../shared/dates.mjs';

export default async function vue() {
  const p = etat.moi.profil || {};
  const coche = (liste, v) => (liste || []).includes(v) ? 'checked' : '';
  return {
    sansNav: !p.configure,
    html: `${entete(p.configure ? 'Profil sportif' : 'Ton profil', { retour: p.configure ? '#/reglages' : null })}
    <div class="contenu">
      ${p.configure ? '' : '<div class="etapes-progres"><i class="on"></i><i></i></div><p class="doux">Quelques repères pour adapter l’application. Tu pourras tout changer plus tard.</p>'}
      <form class="pile" novalidate>
        <fieldset class="champ" style="border:0"><legend class="label">Ton niveau actuel</legend><div class="choix">
          ${NIVEAUX.map((n) => `<label class="option"><input type="radio" name="niveau" value="${n.id}" ${p.niveau === n.id ? 'checked' : ''}><span><span class="t">${n.libelle}</span><br><span class="d">${n.resume}</span></span></label>`).join('')}
        </div></fieldset>
        <fieldset class="champ" style="border:0"><legend class="label">Tes sports</legend><div class="puces">
          ${SPORTS.map((s) => `<label class="puce"><input type="checkbox" name="sports" value="${s.id}" ${coche(p.sports, s.id)}>${s.libelle}</label>`).join('')}
        </div></fieldset>
        <fieldset class="champ" style="border:0"><legend class="label">Jours où tu peux t’entraîner</legend><div class="puces">
          ${JOURS.map((j, i) => `<label class="puce"><input type="checkbox" name="jours" value="${i}" ${coche(p.jours, i)}>${j}</label>`).join('')}
        </div><p class="aide">Servira à proposer ton plan. Facultatif ici.</p></fieldset>
        <fieldset class="champ" style="border:0"><legend class="label">Unités</legend><div class="choix deux">
          <label class="option"><input type="radio" name="unites" value="km" ${p.unites !== 'mi' ? 'checked' : ''}><span class="t">Kilomètres</span></label>
          <label class="option"><input type="radio" name="unites" value="mi" ${p.unites === 'mi' ? 'checked' : ''}><span class="t">Milles</span></label>
        </div></fieldset>
        <div class="champ"><label for="quartier">Quartier ou ville (facultatif)</label><input id="quartier" name="quartier" type="text" maxlength="60" value="${esc(p.quartier || '')}">
          <p class="aide">Jamais affiché publiquement. Aucune position précise n’est demandée ici.</p></div>
        <button class="btn" type="submit">${p.configure ? 'Enregistrer' : 'Continuer'}</button>
      </form>
    </div>`,
    apres(r) {
      r.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        const profil = {
          niveau: f.get('niveau') || null, sports: f.getAll('sports'), jours: f.getAll('jours').map(Number),
          unites: f.get('unites'), quartier: f.get('quartier'), configure: true,
        };
        try {
          await api('/api/profil', { methode: 'PUT', corps: { profil } });
          await chargerMoi();
          if (p.configure) { toast('Profil enregistré.'); location.hash = '#/reglages'; } else location.hash = '#/objectif?premier=1';
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
