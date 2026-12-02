// Historique des sorties : recherche, filtre par sport, import d'une sortie depuis un fichier GPX.

import { api } from '../api.mjs';
import { etat, chargerActivites } from '../etat.mjs';
import { entete, icone, esc, vide, toast, dialogue } from '../ui.mjs';
import { carteActivite } from './accueil.mjs';
import { lireGpx, gpxVersTrace } from '../../../shared/gpx.mjs';
import { lireFit } from '../../../shared/fit.mjs';
import { resumer } from '../../../shared/track.mjs';
import { SPORTS, sport as sportDe } from '../../../shared/sports.mjs';
import { isoLocal } from '../../../shared/dates.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue() {
  const acts = await chargerActivites({ forcer: true });
  const sports = [...new Set(acts.map((a) => a.sport))];
  return {
    html: `${entete('Historique', { retour: '#/vous', actions: `<label class="btn-icone" aria-label="Importer un fichier de montre (FIT) ou GPX">${icone('telecharger')}<input type="file" accept=".gpx,.fit,application/gpx+xml,application/vnd.ant.fit,application/octet-stream" class="sr" data-gpx></label>` })}
    <div class="contenu">
      <p class="doux petit">${acts.length} sortie${acts.length > 1 ? 's' : ''}. Toutes tes sorties sont ici, privées ou partagées.</p>
      ${acts.length ? `<input type="search" placeholder="Rechercher par titre" data-recherche aria-label="Rechercher">
        <div class="puces"><button class="puce actif" data-filtre="">Toutes</button>${sports.map((s) => `<button class="puce" data-filtre="${s}">${esc(sportDe(s)?.libelle || s)}</button>`).join('')}</div>` : ''}
      <div class="pile" data-liste>${acts.length ? '' : `<div class="bloc">${vide('courir', 'Aucune sortie', 'Enregistre ta première sortie, ou importe un fichier GPX exporté de ta montre.', '<a class="btn" href="#/enregistrer" style="width:auto">Enregistrer une sortie</a>')}</div>`}</div>
    </div>`,
    apres(r) {
      let filtre = '', texte = '';
      const liste = r.querySelector('[data-liste]');
      function rendre() {
        if (!acts.length) return;
        const vis = acts.filter((a) => (!filtre || a.sport === filtre) && (!texte || a.titre.toLowerCase().includes(texte)));
        let mois = '';
        liste.innerHTML = vis.length ? vis.map((a) => {
          const m = new Intl.DateTimeFormat('fr-CA', { month: 'long', year: 'numeric' }).format(new Date(a.debut));
          const titre = m !== mois ? `<h2 class="section" style="margin-top:6px">${m}</h2>` : '';
          mois = m;
          return titre + carteActivite(a);
        }).join('') : '<p class="doux">Aucune sortie ne correspond.</p>';
      }
      rendre();
      r.querySelector('[data-recherche]')?.addEventListener('input', (e) => { texte = e.target.value.trim().toLowerCase(); rendre(); });
      r.addEventListener('click', (e) => {
        const b = e.target.closest('[data-filtre]');
        if (!b) return;
        filtre = b.dataset.filtre;
        r.querySelectorAll('[data-filtre]').forEach((x) => x.classList.toggle('actif', x === b));
        rendre();
      });
      r.querySelector('[data-gpx]').addEventListener('change', async (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f) return;
        try {
          const estFit = /\.fit$/i.test(f.name);
          const gpx = estFit ? lireFit(new Uint8Array(await f.arrayBuffer())) : lireGpx(await f.text());
          const choix = await dialogue(`<h2>Importer une sortie</h2>
            <p class="doux petit">Fichier ${estFit ? 'de montre (FIT)' : 'GPX'} « ${esc(f.name)} » : ${gpx.segments.reduce((s, x) => s + x.length, 0)} points. La distance est recalculée par RUNAX à partir des positions du fichier.</p>
            <form class="pile" data-imp>
              <div class="champ"><label for="t">Titre</label><input id="t" name="titre" type="text" maxlength="80" value="${esc(gpx.nom || (estFit ? 'Sortie importée de ma montre' : ''))}"></div>
              <div class="champ"><label for="s">Sport</label><select id="s" name="sport">${SPORTS.filter((s) => s.gps).map((s) => `<option value="${s.id}" ${gpx.sport === s.id ? 'selected' : ''}>${s.libelle}</option>`).join('')}</select></div>
              <div class="champ"><label for="v">Visibilité</label><select id="v" name="visibilite"><option value="prive">Privé</option><option value="club">Club RUNAX</option><option value="membres">Membres RUNAX</option></select></div>
              <button class="btn" type="button" data-ok>Importer</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
          { monter: (d, fermer) => d.querySelector('[data-ok]').addEventListener('click', () => fermer(Object.fromEntries(new FormData(d.querySelector('[data-imp]'))))) });
          if (!choix) return;
          const trace = gpxVersTrace(gpx, choix.sport);
          const res = resumer({ ...trace, candidats: [] });
          const id = crypto.randomUUID();
          const rep = await api('/api/activites', { methode: 'POST', corps: { id, trace, titre: choix.titre, visibilite: choix.visibilite, masquage: etat.moi.profil?.masquageDefaut ?? 200, source: estFit ? 'fit' : 'gpx', jour: isoLocal(trace.debut) } });
          if (rep.deja) { toast('Ce fichier est déjà importé : aucune sortie en double.'); location.hash = `#/activite/${rep.activite.id}`; return; }
          toast(rep.activite.aVerifier ? 'Importée. Une sortie proche existe déjà : choisis celle à garder.' : `Sortie importée : ${F.distance(res.distanceM)}.`);
          location.hash = `#/activite/${rep.activite.id}`;
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
