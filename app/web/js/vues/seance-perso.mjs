// Créer ma séance : composition par blocs, saisie rapide (« 6x800 r2' »), déroulé, enregistrement,
// et démarrage avec le même guidage que les séances RUNAX. Aucune allure cible n'est proposée :
// la consigne éventuelle est écrite par la personne.

import { api } from '../api.mjs';
import { unites } from '../etat.mjs';
import { entete, icone, esc, toast, confirmer, erreursChamps, erreurBloc, intensite, COULEURS_SEANCE } from '../ui.mjs';
import { typeSeance, totalEtapes } from '../../../shared/seances.mjs';
import {
  TYPES_PERSO, GENRES_BLOC, MODELES_PERSO, LIMITES, validerSeancePerso, etapesSeancePerso, analyserSaisieRapide,
  resumeSeancePerso, dureeCourteS, MENTION_PERSO, libelleType,
} from '../../../shared/seance-perso.mjs';
import { listeEtapes } from './seance.mjs';
import * as F from '../../../shared/format.mjs';

const UNITES = [['m', 'distance', 1], ['km', 'distance', 1000], ['s', 'duree', 1], ['min', 'duree', 60]];
const facteur = (u) => UNITES.find((x) => x[0] === u)?.[2] || 1;
const mesureDe = (u) => UNITES.find((x) => x[0] === u)?.[1] || 'duree';
const genre = (id) => GENRES_BLOC.find((g) => g.id === id);
function uniteDe(x) {
  if (!x) return 'min';
  if (x.mesure === 'distance') return x.valeur >= 1000 && x.valeur % 100 === 0 ? 'km' : 'm';
  return x.valeur >= 60 && x.valeur % 60 === 0 ? 'min' : 's';
}
const copie = (o) => JSON.parse(JSON.stringify(o));
const BLOC_DEFAUT = {
  echauffement: { genre: 'echauffement', mesure: 'duree', valeur: 600 },
  course: { genre: 'course', mesure: 'duree', valeur: 1200 },
  repetitions: { genre: 'repetitions', n: 6, effort: { mesure: 'distance', valeur: 400 }, recup: { mesure: 'duree', valeur: 90, marche: false } },
  recuperation: { genre: 'recuperation', mesure: 'duree', valeur: 180 },
  retour: { genre: 'retour', mesure: 'duree', valeur: 600 },
};

function champMesure(cle, x, libelle, { facultatif = false } = {}) {
  const u = uniteDe(x);
  const v = x && x.valeur ? +(x.valeur / facteur(u)).toFixed(2) : '';
  const id = `m-${cle.replace(/\./g, '-')}`;
  return `<div class="champ mesure" data-champ="${cle}"><label for="${id}">${libelle}${facultatif ? ' <span class="doux">(facultatif)</span>' : ''}</label>
    <div class="ligne"><input id="${id}" data-m="${cle}.v" type="number" inputmode="decimal" step="any" min="0" value="${v}" ${facultatif ? 'placeholder="aucune"' : 'required'}>
    <select data-m="${cle}.u" aria-label="Unité : ${esc(libelle)}">${UNITES.map(([k]) => `<option value="${k}" ${k === u ? 'selected' : ''}>${k}</option>`).join('')}</select></div></div>`;
}

function carteBloc(b, i, n) {
  const g = genre(b.genre);
  const outils = `<span class="outils">
    <button type="button" class="btn-icone petit" data-deplacer="-1" ${i === 0 ? 'disabled' : ''} aria-label="Monter le bloc ${i + 1}"><span style="display:inline-grid;transform:rotate(-90deg)">${icone('chevron')}</span></button>
    <button type="button" class="btn-icone petit" data-deplacer="1" ${i === n - 1 ? 'disabled' : ''} aria-label="Descendre le bloc ${i + 1}"><span style="display:inline-grid;transform:rotate(90deg)">${icone('chevron')}</span></button>
    <button type="button" class="btn-icone petit" data-retirer aria-label="Retirer le bloc ${i + 1}">${icone('poubelle')}</button></span>`;
  let corps;
  if (b.genre === 'repetitions') {
    corps = `<div class="grille-2">
        <div class="champ"><label for="n-${i}">Nombre</label><input id="n-${i}" name="blocs.${i}.n" data-k="n" type="number" inputmode="numeric" min="1" max="${LIMITES.repetitions[1]}" value="${b.n || ''}" required></div>
        ${champMesure(`blocs.${i}.effort`, b.effort, 'Chaque effort')}
      </div>
      <div class="grille-2">${champMesure(`blocs.${i}.recup`, b.recup, 'Récupération', { facultatif: true })}
        <label class="interrupteur" style="align-self:end"><span>En marchant</span><input type="checkbox" data-k="marche" ${b.recup?.marche ? 'checked' : ''}></label></div>
      <div class="champ"><label for="l-${i}">Nom de l’effort <span class="doux">(facultatif)</span></label><input id="l-${i}" data-k="libelle" maxlength="${LIMITES.libelle}" placeholder="Effort" value="${esc(b.libelle || '')}"></div>
      <div class="champ"><label for="c-${i}">Ta consigne <span class="doux">(facultatif)</span></label><input id="c-${i}" data-k="consigne" maxlength="${LIMITES.consigne}" placeholder="Par exemple : relâché, foulée rapide" value="${esc(b.consigne || '')}"></div>`;
  } else {
    corps = champMesure(`blocs.${i}`, b, b.genre === 'course' ? 'Durée ou distance' : 'Durée ou distance');
    if (b.genre === 'course') {
      corps += `<div class="champ"><label for="l-${i}">Nom du bloc <span class="doux">(facultatif)</span></label><input id="l-${i}" data-k="libelle" maxlength="${LIMITES.libelle}" placeholder="Bloc continu" value="${esc(b.libelle || '')}"></div>
        <div class="champ"><label for="c-${i}">Ta consigne <span class="doux">(facultatif)</span></label><input id="c-${i}" data-k="consigne" maxlength="${LIMITES.consigne}" placeholder="Par exemple : régulier, en aisance" value="${esc(b.consigne || '')}"></div>`;
    }
  }
  return `<li class="bloc-perso ${b.genre}" data-bloc="${i}" data-genre="${b.genre}" data-champ="blocs.${i}.bloc">
    <div class="ligne espace"><strong>${i + 1}. ${esc(g?.libelle || 'Bloc')}</strong>${outils}</div>${corps}</li>`;
}

/** Relit l'éditeur dans l'état (les valeurs restent celles saisies, même invalides, pour la validation). */
function lireBlocs(r) {
  return [...r.querySelectorAll('[data-bloc]')].map((li) => {
    const g = li.dataset.genre;
    const mesure = (cle) => {
      const brut = li.querySelector(`[data-m="${cle}.v"]`)?.value ?? '';
      const u = li.querySelector(`[data-m="${cle}.u"]`)?.value || 's';
      return brut === '' ? null : { mesure: mesureDe(u), valeur: Number(String(brut).replace(',', '.')) * facteur(u) };
    };
    const k = (n) => li.querySelector(`[data-k="${n}"]`);
    const i = li.dataset.bloc;
    if (g === 'repetitions') {
      const recup = mesure(`blocs.${i}.recup`);
      return { genre: g, n: Number(k('n').value), effort: mesure(`blocs.${i}.effort`) || { mesure: 'duree', valeur: NaN },
        recup: recup && recup.valeur > 0 ? { ...recup, marche: k('marche').checked } : null, libelle: k('libelle').value, consigne: k('consigne').value };
    }
    const m = mesure(`blocs.${i}`) || { mesure: 'duree', valeur: NaN };
    return g === 'course' ? { genre: g, ...m, libelle: k('libelle').value, consigne: k('consigne').value } : { genre: g, ...m };
  });
}

export default async function vue({ id }) {
  const u = unites();
  let s;
  if (id === 'nouvelle') s = { ...copie(MODELES_PERSO[0]), id: null };
  else {
    try { s = (await api(`/api/seances-perso/${encodeURIComponent(id)}`)).seance; } catch (e) {
      return { html: `${entete('Ma séance', { retour: '#/seances' })}<div class="contenu">${erreurBloc(e)}</div>` };
    }
  }
  const nouvelle = !s.id;
  return {
    html: `${entete(nouvelle ? 'Créer ma séance' : 'Ma séance', { retour: '#/seances' })}<div class="contenu">
      <section class="vedette" data-vedette></section>
      <form class="pile" data-form novalidate>
        ${nouvelle ? `<div class="champ"><span class="label">Partir d’un modèle</span><div class="puces">${MODELES_PERSO.map((m) => `<button type="button" class="puce" data-modele="${m.id}">${esc(m.nom)}</button>`).join('')}</div></div>` : ''}
        <div class="grille-2">
          <div class="champ"><label for="nom">Nom</label><input id="nom" name="nom" maxlength="${LIMITES.nom}" placeholder="Par exemple : 6 × 800 m" value="${esc(s.nom || '')}" required></div>
          <div class="champ"><label for="type">Type</label><select id="type" name="type">${TYPES_PERSO.map((t) => `<option value="${t}" ${t === s.type ? 'selected' : ''}>${esc(libelleType(t))}</option>`).join('')}</select></div>
        </div>
        <section class="pile"><h2 class="section">Composition</h2>
          <ol class="blocs-perso" data-blocs data-champ="blocs"></ol>
          <div class="champ" data-champ="rapide"><label for="rapide">Ajout rapide de répétitions</label>
            <div class="ligne"><input id="rapide" class="flex1" autocomplete="off" placeholder="6x800 r2'" aria-describedby="rapide-aide"><button type="button" class="btn petit" data-action="rapide">${icone('plus')} Ajouter</button></div>
            <p class="tres-petit doux" id="rapide-aide">Exemples : 6x800 r2' · 10x1' r1' · 3x2km r3min · 8x30s r30s marche</p></div>
          <div class="puces" aria-label="Ajouter un bloc">${GENRES_BLOC.map((g) => `<button type="button" class="puce" data-ajouter="${g.id}">${icone('plus')} ${esc(g.libelle)}</button>`).join('')}</div>
        </section>
        <section class="pile" data-deroule aria-live="polite"></section>
        <button class="btn" type="submit" data-action="enregistrer">${nouvelle ? 'Enregistrer ma séance' : 'Enregistrer les modifications'}</button>
        ${nouvelle ? '' : `<div class="boutons"><button type="button" class="btn contour petit" data-action="dupliquer">Dupliquer</button><button type="button" class="btn contour petit danger" data-action="supprimer">${icone('poubelle')} Supprimer</button></div>`}
        <p class="tres-petit doux">${MENTION_PERSO} Tes séances restent privées.</p>
      </form>
    </div>`,
    apres(r) {
      const form = r.querySelector('[data-form]');
      const zoneBlocs = r.querySelector('[data-blocs]');
      let modifie = false;
      const dessinerBlocs = () => { zoneBlocs.innerHTML = s.blocs.map((b, i) => carteBloc(b, i, s.blocs.length)).join(''); };
      const lire = () => {
        s.nom = form.querySelector('#nom').value;
        s.type = form.querySelector('#type').value;
        s.blocs = lireBlocs(r);
      };
      // L'aperçu et le démarrage n'exigent pas de nom ; l'enregistrement, si.
      const majApercu = () => {
        const { valeur, erreurs } = validerSeancePerso({ ...s, nom: s.nom?.trim() || 'Ma séance' });
        if (!s.nom?.trim()) erreurs.nom = 'Donne un nom à ta séance (par exemple « 6 × 800 m »).';
        const ok = !Object.keys(erreurs).filter((k) => k !== 'nom').length;
        const etapes = ok ? etapesSeancePerso(valeur) : [];
        const tot = totalEtapes(etapes);
        const t = typeSeance(s.type);
        const couleur = COULEURS_SEANCE[s.type];
        r.querySelector('[data-vedette]').style.setProperty('--couleur', couleur);
        r.querySelector('[data-vedette]').innerHTML = `<span class="petit">${esc(libelleType(s.type))} · ma séance</span>
          <h3 style="font-size:24px">${esc(s.nom || 'Séance sans nom')}</h3>
          <div class="ligne">${intensite(t?.intensite || 3, couleur)}<span class="doux petit">${ok ? esc(resumeSeancePerso(valeur, u)) : 'Complète les blocs pour voir le déroulé.'}</span></div>
          <div class="stats deux"><div class="stat"><div class="l">Durée en temps</div><div class="v">${tot.dureeS ? `${dureeCourteS(tot.dureeS)}` : '—'}</div></div>
            <div class="stat"><div class="l">Distance en efforts</div><div class="v">${tot.distanceM ? F.distance(tot.distanceM, u) : '—'}</div></div></div>
          <button type="button" class="btn" data-action="demarrer" ${ok ? '' : 'disabled'}>${icone('lecture')} Démarrer la séance</button>`;
        r.querySelector('[data-deroule]').innerHTML = ok
          ? `<h2 class="section">Déroulé · ${etapes.length} étape${etapes.length > 1 ? 's' : ''}</h2>${listeEtapes(etapes, u)}`
          : '';
        return { valeur, erreurs, ok, etapes };
      };
      const toutMettreAJour = () => { dessinerBlocs(); majApercu(); };
      toutMettreAJour();

      form.addEventListener('input', () => { modifie = true; lire(); majApercu(); });
      form.addEventListener('change', () => { lire(); majApercu(); });
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const li = b.closest('[data-bloc]');
        if (b.dataset.modele) {
          if (modifie && !(await confirmer('Remplacer ta composition ?', 'Les blocs saisis seront remplacés par ceux du modèle.', { oui: 'Remplacer' }))) return;
          const m = MODELES_PERSO.find((x) => x.id === b.dataset.modele);
          s = { ...s, ...copie(m), id: s.id };
          form.querySelector('#nom').value = m.nom;
          form.querySelector('#type').value = m.type;
          modifie = false;
          toutMettreAJour();
          return;
        }
        if (b.dataset.ajouter) {
          lire();
          if (s.blocs.length >= LIMITES.blocs) { toast(`${LIMITES.blocs} blocs au plus.`, 'erreur'); return; }
          // Un retour au calme reste en dernier : les nouveaux blocs se placent avant lui.
          const neuf = copie(BLOC_DEFAUT[b.dataset.ajouter]);
          const dernier = s.blocs[s.blocs.length - 1];
          if (b.dataset.ajouter !== 'retour' && dernier?.genre === 'retour') s.blocs.splice(s.blocs.length - 1, 0, neuf);
          else if (b.dataset.ajouter === 'echauffement') s.blocs.unshift(neuf);
          else s.blocs.push(neuf);
          modifie = true; toutMettreAJour();
          return;
        }
        if (b.dataset.action === 'rapide') {
          const champ = form.querySelector('#rapide');
          const bloc = analyserSaisieRapide(champ.value);
          if (!bloc) { erreursChamps(form, { rapide: 'Format non reconnu. Exemple : 6x800 r2\' (6 fois 800 m, 2 min de récupération).' }); return; }
          lire();
          if (s.blocs.length >= LIMITES.blocs) { toast(`${LIMITES.blocs} blocs au plus.`, 'erreur'); return; }
          const dernier = s.blocs[s.blocs.length - 1];
          if (dernier?.genre === 'retour') s.blocs.splice(s.blocs.length - 1, 0, bloc); else s.blocs.push(bloc);
          if (!form.querySelector('#nom').value.trim()) form.querySelector('#nom').value = s.nom = champ.value.trim().slice(0, LIMITES.nom);
          champ.value = '';
          erreursChamps(form, {});
          modifie = true; toutMettreAJour();
          return;
        }
        if (li && (b.dataset.deplacer || b.hasAttribute('data-retirer'))) {
          lire();
          const i = Number(li.dataset.bloc);
          if (b.hasAttribute('data-retirer')) s.blocs.splice(i, 1);
          else {
            const j = i + Number(b.dataset.deplacer);
            if (j < 0 || j >= s.blocs.length) return;
            [s.blocs[i], s.blocs[j]] = [s.blocs[j], s.blocs[i]];
          }
          modifie = true; toutMettreAJour();
          const cible = zoneBlocs.querySelector(`[data-bloc="${Math.min(i, s.blocs.length - 1)}"] button`);
          cible?.focus();
          return;
        }
        if (b.dataset.action === 'demarrer') {
          lire();
          const { valeur, erreurs, ok, etapes } = majApercu();
          if (!ok) { const { nom, ...autres } = erreurs; erreursChamps(form, autres); return; }
          sessionStorage.setItem('runax:seance-choisie', JSON.stringify({ source: 'perso', persoId: s.id, type: valeur.type, libelle: valeur.nom, etapes }));
          if (s.id) api(`/api/seances-perso/${encodeURIComponent(s.id)}/utilisee`, { methode: 'POST' }).catch(() => {});
          const { E, abandonner } = await import('../enregistreur.mjs');
          if (E.phase === 'preparation') await abandonner();
          location.hash = '#/enregistrer';
          return;
        }
        if (b.dataset.action === 'dupliquer') {
          lire();
          b.disabled = true;
          try {
            const res = await api('/api/seances-perso', { methode: 'POST', corps: { ...s, nom: `${s.nom} (copie)`.slice(0, LIMITES.nom) } });
            toast('Séance dupliquée.');
            location.hash = `#/seances/perso/${res.seance.id}`;
          } catch (err) { erreursChamps(form, err.details); toast(err.message, 'erreur'); b.disabled = false; }
          return;
        }
        if (b.dataset.action === 'supprimer') {
          if (!(await confirmer('Supprimer cette séance ?', 'Elle disparaît de « Mes séances ». Les sorties déjà faites avec elle restent dans ton historique.', { oui: 'Supprimer', danger: true }))) return;
          try { await api(`/api/seances-perso/${encodeURIComponent(s.id)}`, { methode: 'DELETE' }); toast('Séance supprimée.'); location.hash = '#/seances'; } catch (err) { toast(err.message, 'erreur'); }
        }
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        lire();
        const { valeur, erreurs } = majApercu();
        if (Object.keys(erreurs).length) { erreursChamps(form, erreurs); return; }
        erreursChamps(form, {});
        const bouton = form.querySelector('[data-action=enregistrer]');
        bouton.disabled = true;
        try {
          const res = await api(s.id ? `/api/seances-perso/${encodeURIComponent(s.id)}` : '/api/seances-perso', { methode: s.id ? 'PUT' : 'POST', corps: valeur });
          modifie = false;
          toast(s.id ? 'Séance mise à jour.' : 'Séance enregistrée dans « Mes séances ».');
          if (!s.id) location.replace(`#/seances/perso/${res.seance.id}`);
          else bouton.disabled = false;
        } catch (err) { erreursChamps(form, err.details); toast(err.message, 'erreur'); bouton.disabled = false; }
      });
    },
  };
}
