// Publier une sortie dans le fil (action séparée de l'enregistrement) ou modifier sa publication.

import { api } from '../api.mjs';
import { etat, chargerActivites, unites as unitesAffichage } from '../etat.mjs';
import { entete, icone, toast, esc, erreurBloc } from '../ui.mjs';
import { creerCarte } from '../carte.mjs';
import { preparerPhoto } from '../photo.mjs';
import { masquer, RAYONS_MASQUAGE } from '../../../shared/confidentialite.mjs';
import { urlMedia, MAX_MEDIAS } from './activite.mjs';
import { suggererTitre, legendeProposee } from '../../../shared/presentation.mjs';
import { titreParDefaut } from '../../../shared/sports.mjs';

export default async function vue({ id }) {
  let a;
  try { a = await api(`/api/activites/${id}`); } catch (e) { return { html: `${entete('Publier', { retour: `#/activite/${id}` })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  if (!a.proprietaire) return { redirection: `#/activite/${id}` };
  const p = etat.moi.profil || {};
  const club = etat.moi.club === 'membre';
  const publique = p.profilPublic === true;
  const dejaPubliee = a.visibilite !== 'prive';
  const defaut = dejaPubliee ? a.visibilite : (p.visibiliteDefaut && p.visibiliteDefaut !== 'prive' ? p.visibiliteDefaut : 'abonnes');
  const choix = [
    ['abonnes', 'Mes abonnés', 'Les personnes que tu as acceptées comme abonnés.', true],
    ['club', 'Club BENEX ATHLETIC', club ? 'Les membres validés du Club.' : 'Réservé aux membres validés du Club : rejoins le Club pour publier ici.', club],
    ['membres', 'Tous les membres BENEX ATHLETIC', publique ? 'Toute personne ayant un compte BENEX ATHLETIC.' : 'Ton profil est privé : rends-le public dans Réglages › Confidentialité pour publier à tous les membres.', publique],
  ];
  const vis = choix.find((c) => c[0] === defaut && c[3]) ? defaut : 'abonnes';
  let carte = null;
  // Suggestions seulement quand les champs sont vides : on ne remplace jamais un texte écrit.
  const fuseau = p.fuseau || 'America/Toronto';
  const suggestions = {
    // Titre suggéré seulement s'il est encore le titre par défaut de BENEX ATHLETIC.
    titre: a.titre === titreParDefaut(a.sport, a.debut) ? suggererTitre({ debutMs: a.debut, fuseau, sport: a.sport }) : null,
    legende: a.legende ? '' : legendeProposee(a.resume, { unites: unitesAffichage() }),
  };
  const aCarte = a.trace.segments?.some((s) => s.length);

  return {
    html: `${entete(dejaPubliee ? 'Modifier la publication' : 'Publier', { retour: `#/activite/${id}` })}
    <div class="contenu">
      <form class="pile" data-pub novalidate>
        <div class="champ"><label for="t">Titre</label><input id="t" name="titre" type="text" maxlength="80" value="${esc(a.titre)}"></div>
        <div class="champ"><label for="d">Description</label><textarea id="d" name="legende" maxlength="2000" placeholder="Raconte ta sortie">${esc(a.legende || '')}</textarea></div>
        ${suggestions.titre || suggestions.legende ? `<section class="bloc compact pile suggestions" data-suggestions aria-label="Suggestions de présentation"><p class="petit doux">Suggestions, à reprendre ou à modifier. Rien n’est publié.</p>
          ${suggestions.titre ? `<button type="button" class="btn secondaire" data-suggerer="titre">Titre : « ${esc(suggestions.titre)} »</button>` : ''}
          ${suggestions.legende ? `<button type="button" class="btn secondaire" data-suggerer="legende">Description : ${esc(suggestions.legende)}</button>` : ''}
        </section>` : ''}
        <div class="champ"><span class="label">Album (${a.medias.length}/${MAX_MEDIAS})</span>
          ${a.medias.length ? `<div class="galerie">${a.medias.map((m, i) => `<figure><img src="${urlMedia(m)}" alt="Photo ${i + 1}"><button type="button" class="btn-icone" data-retirer="${m}" aria-label="Retirer la photo ${i + 1}">${icone('fermer')}</button></figure>`).join('')}</div>` : '<p class="petit doux">Aucune photo.</p>'}
          ${a.medias.length < MAX_MEDIAS ? `<label class="btn secondaire">${icone('photo')} Ajouter des photos<input type="file" accept="image/*" multiple class="sr" data-photos></label>` : ''}
          <p class="aide">${MAX_MEDIAS} photos au plus, 6 Mo chacune avant réduction. Métadonnées de position retirées.</p></div>
        <fieldset class="champ" style="border:0" data-champ="visibilite"><legend class="label">Qui peut voir la publication ?</legend><div class="choix">
          ${choix.map(([v, l, d, ok]) => `<label class="option" ${ok ? '' : 'style="opacity:.55"'}><input type="radio" name="visibilite" value="${v}" ${v === vis ? 'checked' : ''} ${ok ? '' : 'disabled'}><span><span class="t">${l}</span><br><span class="d">${d}</span></span></label>`).join('')}
        </div></fieldset>
        ${aCarte ? `<label class="interrupteur"><span>Afficher la carte du parcours</span><input type="checkbox" name="carteVisible" ${a.carteVisible !== false ? 'checked' : ''}></label>
          <div class="champ"><label for="m">Masquer le début et la fin</label><select id="m" name="masquage">${RAYONS_MASQUAGE.map((x) => `<option value="${x}" ${x === a.masquage ? 'selected' : ''}>${x ? `Rayon de ${x} m` : 'Ne rien masquer'}</option>`).join('')}</select>
            <p class="aide">Les points proches de ton départ et de ton arrivée ne sont jamais envoyés aux autres.</p></div>
          <h2 class="section">Ce que les autres verront</h2><div data-carte class="carte"></div><p class="petit doux" data-note-carte></p>` : ''}
        <p class="message petit">Rien n’est publié tant que tu n’appuies pas sur le bouton ci-dessous. Tu pourras modifier ou retirer la publication à tout moment.</p>
        <button class="btn" type="submit">${dejaPubliee ? 'Enregistrer les modifications' : 'Publier dans le fil'}</button>
      </form>
    </div>`,
    apres(r) {
      const form = r.querySelector('[data-pub]');
      r.querySelector('[data-suggestions]')?.addEventListener('click', (e) => {
        const b = e.target.closest('[data-suggerer]');
        if (!b) return;
        if (b.dataset.suggerer === 'titre') form.titre.value = suggestions.titre;
        if (b.dataset.suggerer === 'legende') form.legende.value = suggestions.legende;
        b.disabled = true;
      });
      function apercu() {
        if (!carte) return;
        const montrer = form.carteVisible?.checked;
        const rayon = Number(form.masquage?.value ?? 200);
        const m = montrer ? masquer(a.trace.segments, rayon) : [];
        carte.tracer(m); carte.marqueurs(m);
        const pleins = a.trace.segments.filter((s) => s.length);
        if (montrer && rayon && pleins.length) carte.zones([pleins[0][0], pleins[pleins.length - 1][pleins[pleins.length - 1].length - 1]], rayon);
        carte.ajuster(a.trace.segments);
        const note = r.querySelector('[data-note-carte]');
        note.textContent = !montrer ? 'Carte non affichée : les autres ne verront ni tracé ni lieu.'
          : !m.length ? 'Avec ce rayon, tout le tracé est masqué : les autres ne verront aucun point.' : 'Seule la partie du tracé hors des cercles orange sera visible.';
      }
      if (aCarte) { carte = creerCarte(r.querySelector('[data-carte]'), { boutons: false }); apercu(); }
      form.addEventListener('change', async (e) => {
        if (e.target.matches('[data-photos]')) {
          let n = 0;
          for (const f of [...e.target.files].slice(0, MAX_MEDIAS - a.medias.length)) {
            try { await api(`/api/activites/${a.id}/medias`, { methode: 'POST', brut: await preparerPhoto(f), type: 'image/jpeg' }); n++; } catch (err) { toast(err.message, 'erreur'); }
          }
          if (n) { await api(`/api/activites/${a.id}`, { methode: 'PATCH', corps: { titre: form.titre.value, legende: form.legende.value } }); window.dispatchEvent(new HashChangeEvent('hashchange')); }
          return;
        }
        apercu();
      });
      form.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-retirer]');
        if (!b) return;
        try { await api(`/api/activites/${a.id}/medias/${b.dataset.retirer}`, { methode: 'DELETE' }); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { toast(err.message, 'erreur'); }
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(form);
        if (!f.get('visibilite')) { toast('Choisis qui peut voir la publication.', 'erreur'); return; }
        try {
          await api(`/api/activites/${a.id}/publication`, { methode: 'POST', corps: {
            titre: f.get('titre'), legende: f.get('legende'), visibilite: f.get('visibilite'),
            carteVisible: aCarte ? form.carteVisible.checked : false, masquage: Number(f.get('masquage') ?? a.masquage),
          } });
          await chargerActivites({ forcer: true }).catch(() => {});
          toast(dejaPubliee ? 'Publication modifiée.' : 'Publiée dans le fil.');
          location.hash = `#/activite/${a.id}`;
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
    quitter() { carte?.detruire(); },
  };
}
