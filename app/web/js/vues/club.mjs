// Club BENEX ATHLETIC et communauté : fil d'activité, adhésion au Club, sorties et événements, défis.

import { api } from '../api.mjs';
import { etat, unites, chargerMoi } from '../etat.mjs';
import { entete, icone, esc, toast, vide, erreurBloc, chargement, confirmer, dialogue, visuel, banniere } from '../ui.mjs';
import { carteActivite } from './accueil.mjs';
import { sport as sportDe } from '../../../shared/sports.mjs';
import { urlApi } from '../api.mjs';
import { discussionHtml, brancherDiscussion } from './discussion.mjs';
import * as F from '../../../shared/format.mjs';

const ONGLETS = [['fil', 'Fil'], ['club', 'Club'], ['groupes', 'Groupes'], ['evenements', 'Sorties'], ['defis', 'Défis']];
const MESURES = { distance: 'km', duree: 'h', sorties: 'sorties' };

export function carteEvenement(e) {
  const plein = e.places && e.inscrits >= e.places;
  return `<a class="bloc lien" href="#/evenement/${e.id}">
    ${e.photo ? `<img src="${urlApi(`/api/evenements/${e.id}/photo`)}" alt="" loading="lazy" style="border-radius:10px;aspect-ratio:16/9;object-fit:cover;width:100%">` : ''}
    <div class="ligne espace"><span class="etiquette ${e.type === 'sortie' ? 'info' : ''}">${e.type === 'sortie' ? 'Sortie de groupe' : e.type === 'stage' ? 'Stage' : 'Événement'}</span>
      ${e.annule ? '<span class="etiquette erreur">Annulé</span>' : e.monStatut === 'inscrit' ? '<span class="etiquette ok">Inscrit</span>' : e.monStatut === 'interesse' ? '<span class="etiquette">Intéressé</span>' : plein ? '<span class="etiquette alerte">Complet</span>' : ''}</div>
    <h3>${esc(e.titre)}</h3>
    <p class="petit">${icone('evenement')} ${F.dateLongue(e.debut)} à ${F.heure(e.debut)}<br>${icone('carte')} ${esc(e.lieu)}</p>
    <p class="doux petit">${[e.distanceKm ? `${F.distance(e.distanceKm * 1000)}` : '', e.niveau || '', e.reserveClub ? 'Réservé aux membres du Club' : '', `${e.inscrits} inscrit${e.inscrits > 1 ? 's' : ''}${e.places ? ` sur ${e.places}` : ''}`].filter(Boolean).map(esc).join(' · ')}</p></a>`;
}

export default async function vue({ onglet = 'fil' }) {
  const admin = etat.moi.role === 'admin';
  const tabs = `<div class="segment" role="tablist">${ONGLETS.map(([id, l]) => `<a href="#/club/${id}" role="tab" ${id === onglet ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</div>`;
  let suite = null;

  async function contenu(r) {
    const zone = r.querySelector('[data-zone]');
    try {
      if (onglet === 'fil') {
        let portee = 'tous';
        try { portee = sessionStorage.getItem('runax:portee') || 'tous'; } catch { /* ignoré */ }
        const fil = await api(`/api/fil?portee=${portee}`);
        suite = fil.curseur ?? null; // curseur keyset « publie_le:id » (l'ancien « suite » reste fourni par le serveur)
        zone.innerHTML = `<div class="puces"><button class="puce ${portee === 'abonnements' ? 'actif' : ''}" data-portee="abonnements">Mes abonnements</button><button class="puce ${portee === 'tous' ? 'actif' : ''}" data-portee="tous">Tout ce que je peux voir</button></div>
          <p class="doux petit">Seules les sorties que leurs auteurs ont choisi de publier apparaissent, selon leur visibilité, avec le début et la fin du tracé masqués.</p>
          ${fil.elements.length ? fil.elements.map((a) => carteActivite(a, { auteur: a.auteur, social: true })).join('') : `<div class="bloc">${vide('club', 'Le fil est vide pour l’instant', `Les sorties publiées par ${portee === 'abonnements' ? 'les membres que tu suis' : 'les membres'} apparaîtront ici. Pour publier la tienne, ouvre-la et choisis « Publier dans le fil ».`, '<a class="btn secondaire petit" href="#/relations/recherche">Trouver des membres</a>')}</div>`}
          ${suite ? '<button class="btn secondaire" data-action="plus">Voir plus</button>' : ''}`;
      }
      if (onglet === 'club') {
        const c = await api('/api/club');
        const statut = {
          membre: '<p class="message ok"><strong>Tu es membre du Club BENEX ATHLETIC.</strong> Tu vois les sorties réservées au Club et tu peux t’inscrire aux sorties de groupe.</p><button class="btn contour" data-action="quitter-club">Quitter le Club</button>',
          en_attente: `<p class="message alerte"><strong>Demande envoyée le ${F.dateLongue(c.demandeLe)}.</strong> Elle est en attente de validation par l’équipe BENEX ATHLETIC.</p><button class="btn contour" data-action="quitter-club">Annuler ma demande</button>`,
          refuse: '<p class="message erreur">Ta demande n’a pas été acceptée. Tu peux contacter BENEX ATHLETIC depuis la page Aide.</p><button class="btn secondaire" data-action="demander">Refaire une demande</button>',
        }[c.statut] || `<p class="petit">Rejoins le Club BENEX ATHLETIC : sorties encadrées, événements et défis entre membres. Ta demande est validée par l’équipe BENEX ATHLETIC.</p>
          <p class="petit doux">L’adhésion dans l’application ne déclenche aucun paiement. Si une cotisation s’applique, elle se règle sur la boutique BENEX ATHLETIC.</p>
          <button class="btn" data-action="demander">Demander à rejoindre le Club</button>`;
        zone.innerHTML = `${visuel('coach', `<h3>Club BENEX ATHLETIC</h3><p class="petit">${c.membres} membre${c.membres > 1 ? 's' : ''} validé${c.membres > 1 ? 's' : ''}</p>`, { hauteur: 220, position: 'center 30%' })}<section class="bloc">${statut}</section>
          ${c.stravaClub ? `<a class="bloc lien ligne" href="${esc(c.stravaClub)}" target="_blank" rel="noopener"><span class="flex1"><strong>Groupe BENEX ATHLETIC sur Strava</strong><br><span class="doux petit">Lien externe : s’ouvre sur le site de Strava. Aucune donnée n’est échangée avec BENEX ATHLETIC.</span></span>${icone('chevron', 'chevron')}</a>` : ''}
          ${admin && c.demandes?.length ? `<section class="bloc"><h2 class="section">Demandes en attente (${c.demandes.length})</h2>${c.demandes.map((d) => `<div class="ligne espace" style="padding:8px 0"><span class="flex1"><strong>${esc(d.utilisateur.nom)}</strong>${d.utilisateur.test ? ' <span class="etiquette test">Test</span>' : ''}<br><span class="doux petit">${esc(d.message || '')}</span></span>
            <button class="btn petit" data-decision="accepter" data-uid="${d.utilisateur.id}">Accepter</button><button class="btn petit contour" data-decision="refuser" data-uid="${d.utilisateur.id}">Refuser</button></div>`).join('')}</section>` : ''}
          ${c.statut === 'membre' || admin ? discussionHtml('club', 'Échanges du Club') : ''}
          <a class="bloc lien ligne" href="#/club/evenements"><span class="flex1"><strong>Sorties et événements</strong><br><span class="doux petit">Lieu, date, distance et niveau</span></span>${icone('chevron', 'chevron')}</a>
          <a class="bloc lien ligne" href="#/club/defis"><span class="flex1"><strong>Défis</strong><br><span class="doux petit">Individuels ou collectifs</span></span>${icone('chevron', 'chevron')}</a>`;
      }
      if (onglet === 'groupes') {
        const gs = await api('/api/groupes');
        const miens = gs.filter((g) => g.monStatut);
        const autres = gs.filter((g) => !g.monStatut);
        const carteG = (g) => `<a class="bloc lien ligne" href="#/groupe/${g.id}"><span class="avatar">${esc(g.nom[0].toUpperCase())}</span><span class="flex1"><strong>${esc(g.nom)}</strong><br><span class="doux petit">${g.membres} membre${g.membres > 1 ? 's' : ''} · ${g.prive ? 'sur demande' : 'ouvert'}${g.monStatut === 'en_attente' ? ' · demande envoyée' : ''}</span></span>${icone('chevron', 'chevron')}</a>`;
        zone.innerHTML = `<button class="btn secondaire" data-action="creer-groupe">${icone('plus')} Créer un groupe</button>
          <h2 class="section">Mes groupes</h2>${miens.length ? miens.map(carteG).join('') : '<p class="doux petit">Tu n’as rejoint aucun groupe.</p>'}
          <h2 class="section">Découvrir</h2>${autres.length ? autres.map(carteG).join('') : '<p class="doux petit">Aucun autre groupe pour l’instant.</p>'}
          <p class="tres-petit doux">Les groupes sont créés par des membres. Le Club BENEX ATHLETIC est l’espace officiel, validé par l’équipe.</p>`;
      }
      if (onglet === 'evenements') {
        const evs = await api('/api/evenements');
        zone.innerHTML = `${admin ? '<a class="btn secondaire" href="#/admin">Créer une sortie ou un événement</a>' : ''}
          ${evs.length ? evs.map(carteEvenement).join('') : `<div class="bloc">${vide('evenement', 'Aucune sortie programmée', 'Les sorties de groupe et événements du Club BENEX ATHLETIC apparaîtront ici dès que l’équipe les publiera.')}</div>`}`;
      }
      if (onglet === 'defis') {
        const defis = await api('/api/defis');
        const u = unites();
        const nombre = (v) => new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 2 }).format(v ?? 0);
        zone.innerHTML = `${admin ? '<a class="btn secondaire" href="#/admin">Créer un défi</a>' : ''}
          ${defis.length ? defis.map((d) => {
            const v = d.mode === 'collectif' ? d.totalCollectif : d.maValeur;
            const pct = v != null ? Math.min(100, Math.round((v / d.cible) * 100)) : 0;
            const unite = MESURES[d.mesure];
            return `<section class="bloc"><div class="ligne espace"><span class="etiquette ${d.mode === 'collectif' ? 'info' : ''}">${d.mode === 'collectif' ? 'Défi collectif' : 'Défi individuel'}</span><span class="doux petit">${F.jourIso(d.debut)} → ${F.jourIso(d.fin)}</span></div>
              <h3>${esc(d.titre)}</h3>${d.description ? `<p class="petit">${esc(d.description)}</p>` : ''}
              <p class="petit doux">Objectif : ${nombre(d.cible)} ${unite} · ${d.sports.map((s) => esc(sportDe(s)?.libelle || s)).join(', ')} · ${d.participants} participant${d.participants > 1 ? 's' : ''}</p>
              ${d.participe || d.mode === 'collectif' ? `<div class="progres" role="progressbar" aria-label="Progression du défi" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div><p class="petit">${d.mode === 'collectif' ? 'Total du groupe' : 'Ta progression'} : <strong>${nombre(v)} ${unite}</strong> (${pct} %)</p>` : ''}
              ${d.classement.length ? `<details><summary class="petit">Classement (participants visibles)</summary><ol style="margin:8px 0 0 20px" class="petit">${d.classement.map((c) => `<li>${esc(c.nom)} — ${nombre(c.valeur)} ${unite}</li>`).join('')}</ol></details>` : ''}
              ${d.participe ? `<button class="btn contour petit" data-quitter-defi="${d.id}">Quitter le défi</button>` : `<button class="btn petit" data-rejoindre="${d.id}">Participer</button>`}
            </section>`;
          }).join('') : `<div class="bloc">${vide('defi', 'Aucun défi en cours', 'Les défis proposés par BENEX ATHLETIC apparaîtront ici.')}</div>`}
          <p class="tres-petit doux">Le total d’un défi compte toutes tes sorties de la période, même privées : seul le total apparaît, jamais le tracé ni le lieu. Tu peux participer sans apparaître dans le classement.</p>`;
      }
      if (onglet === 'club') await brancherDiscussion(r, 'club');
    } catch (e) { zone.innerHTML = erreurBloc(e); zone.querySelector('[data-action=recharger]')?.addEventListener('click', () => contenu(r)); }
  }

  return {
    html: `${banniere({ photo: 'route', teinte: 'menthe', surtitre: 'Communauté', titre: 'Courir ensemble', texte: 'Club BENEX ATHLETIC, sorties de groupe, événements et défis.', actions: `<a class="btn-icone" href="#/decouvrir" aria-label="Découvrir des athlètes">${icone('globe')}</a><a class="btn-icone" href="#/invitations" aria-label="Invitations">${icone('drapeau')}</a><a class="btn-icone" href="#/relations/recherche" aria-label="Rechercher des membres${etat.moi.demandes ? ` (${etat.moi.demandes} demande${etat.moi.demandes > 1 ? 's' : ''})` : ''}">${icone('vous')}${etat.moi.demandes ? `<span class="pastille" aria-hidden="true" data-n="${etat.moi.demandes}"></span>` : ''}</a>
      <a class="btn-icone" href="#/messages" aria-label="Messages${etat.moi.messagesNonLus ? ` (${etat.moi.messagesNonLus} non lu${etat.moi.messagesNonLus > 1 ? 's' : ''})` : ''}">${icone('commentaire')}${etat.moi.messagesNonLus ? `<span class="pastille" aria-hidden="true" data-n="${etat.moi.messagesNonLus}"></span>` : ''}</a>
      <a class="btn-icone" href="#/notifications" aria-label="Notifications${etat.moi.notificationsNonLues ? ` (${etat.moi.notificationsNonLues} non lue${etat.moi.notificationsNonLues > 1 ? 's' : ''})` : ''}">${icone('cloche')}${etat.moi.notificationsNonLues ? `<span class="pastille" aria-hidden="true" data-n="${etat.moi.notificationsNonLues}"></span>` : ''}</a>` })}
      <div class="contenu">${tabs}<div class="pile" data-zone>${chargement()}</div></div>`,
    async apres(r) {
      await contenu(r);
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-action],[data-decision],[data-rejoindre],[data-quitter-defi],[data-bravo],[data-portee]');
        if (!b) return;
        try {
          if (b.dataset.portee) { try { sessionStorage.setItem('runax:portee', b.dataset.portee); } catch { /* ignoré */ } return contenu(r); }
          if (b.dataset.action === 'creer-groupe') {
            const v = await dialogue(`<h2>Créer un groupe</h2><form class="pile" data-g><div class="champ"><label for="gn">Nom</label><input id="gn" name="nom" type="text" maxlength="60"></div>
              <div class="champ"><label for="gd">Description</label><textarea id="gd" name="description" maxlength="600"></textarea></div>
              <label class="interrupteur"><span>Adhésion sur demande (groupe privé)</span><input type="checkbox" name="prive"></label>
              <p class="message erreur" data-err hidden></p><button class="btn" type="button" data-ok>Créer</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
            { monter: (d, fermer) => d.querySelector('[data-ok]').addEventListener('click', async () => {
              const f = new FormData(d.querySelector('[data-g]'));
              try { fermer((await api('/api/groupes', { methode: 'POST', corps: { nom: f.get('nom'), description: f.get('description'), prive: f.get('prive') === 'on' } })).id); }
              catch (x) { const z = d.querySelector('[data-err]'); z.textContent = x.message; z.hidden = false; }
            }) });
            if (v) location.hash = `#/groupe/${v}`;
            return;
          }
          if (b.dataset.bravo) {
            await api(`/api/activites/${b.dataset.bravo}/bravo`, { methode: b.getAttribute('aria-pressed') === 'true' ? 'DELETE' : 'POST' });
            return contenu(r);
          }
          if (b.dataset.action === 'plus' && suite) {
            b.disabled = true; b.setAttribute('aria-busy', 'true');
            // Une page peut revenir vide alors que le balayage n'est pas fini (sorties invisibles filtrées) : on poursuit un peu.
            let ajout = [];
            for (let essai = 0; essai < 3 && suite && !ajout.length; essai++) {
              const fil = await api(`/api/fil?curseur=${encodeURIComponent(suite)}&portee=${sessionStorage.getItem('runax:portee') || 'tous'}`);
              suite = fil.curseur ?? null; ajout = fil.elements;
            }
            b.insertAdjacentHTML('beforebegin', ajout.map((a) => carteActivite(a, { auteur: a.auteur, social: true })).join(''));
            b.disabled = false; b.removeAttribute('aria-busy');
            if (!suite) b.outerHTML = '<p class="tres-petit doux centre fin-fil">Tu as tout vu.</p>';
            return;
          }
          if (b.dataset.action === 'demander') {
            const message = await dialogue(`<h2>Rejoindre le Club BENEX ATHLETIC</h2><form class="pile"><div class="champ"><label for="m">Un mot pour l’équipe (facultatif)</label><textarea id="m" maxlength="300" placeholder="Ton niveau, tes disponibilités…"></textarea></div>
              <button class="btn" type="button" data-ok>Envoyer ma demande</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
            { monter: (d, fermer) => d.querySelector('[data-ok]').addEventListener('click', () => fermer({ message: d.querySelector('#m').value })) });
            if (!message) return;
            await api('/api/club/demande', { methode: 'POST', corps: message });
            await chargerMoi(); toast('Demande envoyée.'); return contenu(r);
          }
          if (b.dataset.action === 'quitter-club') {
            if (!(await confirmer('Quitter le Club ?', 'Tu pourras refaire une demande plus tard.', { oui: 'Confirmer' }))) return;
            await api('/api/club', { methode: 'DELETE' }); await chargerMoi(); return contenu(r);
          }
          if (b.dataset.decision) { await api(`/api/club/demandes/${b.dataset.uid}`, { methode: 'POST', corps: { decision: b.dataset.decision } }); toast('Décision enregistrée.'); return contenu(r); }
          if (b.dataset.rejoindre) {
            const visible = await confirmer('Participer au défi', 'Apparaître dans le classement avec ton nom et ton total ? (Ni tracé ni lieu ne sont montrés.)', { oui: 'Oui, apparaître', non: 'Participer sans apparaître' });
            await api(`/api/defis/${b.dataset.rejoindre}/participation`, { methode: 'POST', corps: { visible } }); return contenu(r);
          }
          if (b.dataset.quitterDefi) { await api(`/api/defis/${b.dataset.quitterDefi}/participation`, { methode: 'DELETE' }); return contenu(r); }
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
