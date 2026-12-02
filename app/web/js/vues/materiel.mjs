// Matériel : chaussures (et autre équipement) avec le kilométrage réellement parcouru.
// Le seuil d'alerte est fixé par la personne ; RUNAX ne juge pas l'état d'une chaussure.
import { api } from '../api.mjs';
import { unites } from '../etat.mjs';
import { entete, visuel, esc, erreurBloc, vide, icone, toast, confirmer, erreursChamps } from '../ui.mjs';
import { TYPES_MATERIEL, REPERE_CHAUSSURES } from '../../../shared/materiel.mjs';
import { SPORTS, sport as sportDe } from '../../../shared/sports.mjs';
import * as F from '../../../shared/format.mjs';

const M_PAR_MILLE = 1609.344;
const versM = (v, u) => (v === '' || v == null ? null : Number(v) * (u === 'mi' ? M_PAR_MILLE : 1000));
const versUnite = (m, u) => (m == null ? '' : Math.round(m / (u === 'mi' ? M_PAR_MILLE : 1000)));
const SPORTS_MATERIEL = SPORTS.filter((s) => s.gps);

function barre(m, u) {
  if (!m.limiteM) return `<p class="petit doux">${F.distance(m.distanceM, u)} · pas de limite fixée</p>`;
  const pct = Math.min(100, Math.round((m.usure.ratio || 0) * 100));
  const etat = ['', 'bientot', 'atteinte'][m.usure.niveau];
  return `<div class="progres usure ${etat}" role="progressbar" aria-label="Kilométrage de ${esc(m.nom)} par rapport à la limite fixée" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
    <p class="petit"><strong>${F.distance(m.distanceM, u)}</strong> sur ${F.distance(m.limiteM, u)}${m.usure.niveau === 2 ? ' · <span class="etiquette erreur">Limite atteinte</span>' : m.usure.niveau === 1 ? ' · <span class="etiquette alerte">Bientôt</span>' : ''}</p>`;
}

function formulaire(m, u) {
  const t = m?.type || 'chaussures';
  return `<form class="pile" data-form-materiel novalidate>
    <div class="champ"><label for="m-nom">Nom</label><input id="m-nom" type="text" name="nom" maxlength="60" required value="${esc(m?.nom || '')}" placeholder="Ex. Chaussures de route"></div>
    <div class="champ"><label for="m-marque">Marque et modèle (facultatif)</label><input id="m-marque" type="text" name="marque" maxlength="60" value="${esc(m?.marque || '')}"></div>
    <div class="champ"><label for="m-type">Type</label><select id="m-type" name="type">${TYPES_MATERIEL.map((x) => `<option value="${x.id}" ${x.id === t ? 'selected' : ''}>${x.libelle}</option>`).join('')}</select></div>
    <fieldset class="champ" data-champ="sports" style="border:0;padding:0;margin:0"><legend class="label">Choisi automatiquement pour</legend>
      <div class="puces">${SPORTS_MATERIEL.map((s) => `<label class="puce"><input type="checkbox" name="sports" value="${s.id}" ${m ? (m.sports.includes(s.id) ? 'checked' : '') : (t === 'chaussures' && s.id === 'course' ? 'checked' : '')}>${esc(s.libelle)}</label>`).join('')}</div>
      <p class="tres-petit doux">Les nouvelles sorties de ces sports y sont associées ; tu peux changer sortie par sortie.</p></fieldset>
    <div class="champ"><label for="m-init">Déjà parcouru avant RUNAX (${F.uniteDistance(u)})</label><input id="m-init" name="distanceInitiale" type="number" min="0" step="1" inputmode="numeric" value="${m ? versUnite(m.distanceInitialeM, u) : 0}"></div>
    <div class="champ"><label for="m-limite">M’avertir à (${F.uniteDistance(u)}, facultatif)</label><input id="m-limite" name="limite" type="number" min="1" step="10" inputmode="numeric" value="${m ? versUnite(m.limiteM, u) : versUnite(700000, u)}">
      <p class="tres-petit doux">${REPERE_CHAUSSURES}</p></div>
    <button class="btn" type="submit">${m ? 'Enregistrer' : 'Ajouter'}</button>
  </form>`;
}

function lireFormulaire(form, u) {
  const f = new FormData(form);
  return { nom: f.get('nom'), marque: f.get('marque'), type: f.get('type'), sports: f.getAll('sports'), distanceInitialeM: versM(f.get('distanceInitiale') || 0, u), limiteM: versM(f.get('limite'), u) };
}

export default async function vue(params) {
  return params?.id ? fiche(params.id) : liste();
}

async function liste() {
  let donnees;
  try { donnees = await api('/api/materiel'); } catch (e) { return { html: `${entete('Matériel', { retour: '#/vous' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  const u = unites();
  const actifs = donnees.materiel.filter((m) => !m.retire), retires = donnees.materiel.filter((m) => m.retire);
  const carte = (m) => `<li><a class="element materiel-ligne" href="#/materiel/${m.id}"><span class="ico">${icone(m.type === 'velo' ? 'route' : 'courir')}</span>
    <span class="flex1"><strong>${esc(m.nom)}</strong>${m.marque ? `<br><span class="doux petit">${esc(m.marque)}</span>` : ''}
      ${m.sports.length ? `<br><span class="tres-petit doux">Par défaut : ${m.sports.map((s) => esc(sportDe(s)?.libelle || s)).join(', ')}</span>` : ''}${barre(m, u)}</span>${icone('chevron', 'chevron')}</a></li>`;
  return {
    html: `${entete('Matériel', { retour: '#/vous' })}<div class="contenu">
      ${visuel('materiel', '<h3>Tes chaussures</h3><p>Chaque sortie ajoute ses kilomètres à la paire choisie.</p>', { hauteur: 160 })}
      <p class="petit doux">Suis les kilomètres de tes chaussures : chaque sortie enregistrée s’ajoute à la paire choisie. Une sortie à vérifier (doublon possible) n’est pas comptée deux fois.</p>
      ${actifs.length ? `<section class="bloc compact"><ul class="liste">${actifs.map(carte).join('')}</ul></section>`
        : `<div class="bloc">${vide('courir', 'Aucun matériel', 'Ajoute ta paire de chaussures actuelle : RUNAX comptera ses kilomètres et t’avertira à la limite que tu choisis.')}</div>`}
      <section class="bloc"><h2 class="section">Ajouter</h2>${formulaire(null, u)}</section>
      ${retires.length ? `<details class="bloc"><summary>Retirés (${retires.length})</summary><ul class="liste">${retires.map(carte).join('')}</ul></details>` : ''}
    </div>`,
    apres(r) {
      const form = r.querySelector('[data-form-materiel]');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const b = form.querySelector('button[type=submit]'); b.disabled = true;
        try {
          const res = await api('/api/materiel', { methode: 'POST', corps: lireFormulaire(form, u) });
          toast('Matériel ajouté.');
          location.hash = `#/materiel/${res.materiel.id}`;
        } catch (err) { erreursChamps(form, err.details || {}); toast(err.message, 'erreur'); b.disabled = false; }
      });
    },
  };
}

async function fiche(id) {
  let d;
  try { d = await api(`/api/materiel/${encodeURIComponent(id)}`); } catch (e) { return { html: `${entete('Matériel', { retour: '#/materiel' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  const u = unites();
  const m = d.materiel;
  return {
    html: `${entete(m.nom, { retour: '#/materiel' })}<div class="contenu">
      <section class="bloc pile">
        ${m.marque ? `<p class="doux">${esc(m.marque)}</p>` : ''}
        ${m.retire ? `<p class="message info petit">Retiré le ${F.dateCourte(m.retireLe)} : n’est plus proposé pour les nouvelles sorties.</p>` : ''}
        <div class="stats vives">
          <div class="stat"><div class="l">Distance</div><div class="v">${F.distanceValeur(m.distanceM, u)}<small>${F.uniteDistance(u)}</small></div></div>
          <div class="stat"><div class="l">Sorties</div><div class="v">${m.nbSorties}</div></div>
          <div class="stat"><div class="l">Dernière</div><div class="v petit">${m.derniereSortie ? F.dateCourte(m.derniereSortie) : '—'}</div></div>
        </div>
        ${barre(m, u)}
        ${m.distanceInitialeM ? `<p class="tres-petit doux">Dont ${F.distance(m.distanceInitialeM, u)} déclarés avant RUNAX.</p>` : ''}
        ${m.usure.niveau === 2 ? '<p class="petit">Tu as atteint la limite que tu as fixée. Regarde l’usure de la semelle et ton ressenti : seuls eux disent s’il faut changer de paire.</p>' : ''}
      </section>
      <section class="bloc"><h2 class="section">Sorties (${d.sorties.length})</h2>
        ${d.sorties.length ? `<ul class="liste">${d.sorties.map((a) => `<li><a class="element" href="#/activite/${a.id}"><span class="flex1"><strong>${esc(a.titre)}</strong><br><span class="doux petit">${F.jourIso(a.jour)} · ${F.distance(a.distanceM, u)}${a.aVerifier ? ' · à vérifier, non comptée' : ''}</span></span>${icone('chevron', 'chevron')}</a></li>`).join('')}</ul>`
          : '<p class="petit doux">Aucune sortie associée pour l’instant.</p>'}</section>
      <section class="bloc"><h2 class="section">Modifier</h2>${formulaire(m, u)}</section>
      <div class="boutons">
        <button class="btn secondaire" data-action="retirer">${m.retire ? 'Remettre en service' : 'Retirer (je ne les utilise plus)'}</button>
        <button class="btn contour danger" data-action="supprimer">${icone('poubelle')} Supprimer</button>
      </div>
    </div>`,
    apres(r) {
      const form = r.querySelector('[data-form-materiel]');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await api(`/api/materiel/${m.id}`, { methode: 'PATCH', corps: lireFormulaire(form, u) });
          toast('Modifications enregistrées.');
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        } catch (err) { erreursChamps(form, err.details || {}); toast(err.message, 'erreur'); }
      });
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-action]');
        if (!b) return;
        try {
          if (b.dataset.action === 'retirer') {
            await api(`/api/materiel/${m.id}`, { methode: 'PATCH', corps: { retire: !m.retire } });
            toast(m.retire ? 'Remis en service.' : 'Retiré : les sorties passées gardent ce matériel.');
            window.dispatchEvent(new HashChangeEvent('hashchange'));
          } else if (b.dataset.action === 'supprimer') {
            if (!(await confirmer('Supprimer ce matériel ?', 'Les sorties restent dans ton historique, sans matériel associé. Pour garder son kilométrage, préfère « Retirer ».', { oui: 'Supprimer', danger: true }))) return;
            await api(`/api/materiel/${m.id}`, { methode: 'DELETE' });
            toast('Matériel supprimé.');
            location.hash = '#/materiel';
          }
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
