// Réglages : profil, confidentialité, notifications, voix, compte et sécurité, appareils connectés, données.

import { api, urlApi } from '../api.mjs';
import { etat, chargerMoi } from '../etat.mjs';
import { entete, icone, esc, toast, confirmer, avatar, erreursChamps, urlCouverture, chargement } from '../ui.mjs';
import { preparerPhoto } from '../photo.mjs';
import { etatPush, activerPush, desactiverPush, iPhoneNonInstalle } from '../push.mjs';
import { appliquerApparence } from '../apparence-module.mjs';
import { RAYONS_MASQUAGE } from '../../../shared/confidentialite.mjs';
import * as stock from '../stockage.mjs';
import * as F from '../../../shared/format.mjs';

const lien = (href, ic, lib, detail = '') => `<li><a class="element" href="${href}"><span class="ico">${icone(ic)}</span><span class="flex1">${lib}${detail ? `<br><span class="doux petit">${detail}</span>` : ''}</span>${icone('chevron', 'chevron')}</a></li>`;

async function enregistrerProfil(profil, message = 'Réglage enregistré.') {
  await api('/api/profil', { methode: 'PUT', corps: { profil } });
  await chargerMoi();
  toast(message);
}

export default async function vue({ page }) {
  const m = etat.moi;
  const p = m.profil || {};

  if (!page) {
    return {
      html: `${entete('Réglages', { retour: '#/vous' })}<div class="contenu">
        <section class="bloc compact"><ul class="liste">
          ${lien('#/configuration', 'courir', 'Profil sportif', 'Niveau, sports, jours, unités')}
          ${lien('#/reglages/photo', 'photo', 'Nom, photos et présentation')}
          ${lien('#/reglages/confidentialite', 'verrou', 'Confidentialité', 'Profil public ou privé, messages, masquage, blocages')}
          ${lien('#/reglages/notifications', 'cloche', 'Notifications et annonces vocales')}
          ${lien('#/reglages/apparence', 'lune', 'Apparence', 'Clair, sombre ou automatique')}
        </ul></section>
        <section class="bloc compact"><ul class="liste">
          ${lien('#/reglages/compte', 'bouclier', 'Compte et sécurité', 'Courriel, mot de passe')}
          ${lien('#/reglages/sessions', 'montre', 'Appareils connectés au compte')}
          ${lien('#/reglages/donnees', 'telecharger', 'Mes données', 'Télécharger ou supprimer')}
          ${lien('#/legal/confidentialite', 'verrou', 'Politique de confidentialité')}
          ${lien('#/legal/conditions', 'info', 'Conditions d’utilisation')}
          ${lien('#/appareils', 'sante', 'Montres et applications de santé')}
          ${lien('#/aide', 'aide', 'Aide, limites et contact')}
        </ul></section></div>`,
    };
  }

  if (page === 'photo') {
    return {
      html: `${entete('Nom et photos', { retour: '#/reglages' })}<div class="contenu">
        <section class="pile"><h2 class="section">Photo de couverture</h2>
          <div class="apercu-couverture">${m.couverture ? `<img src="${urlApi(urlCouverture(m.id, m.couverture))}" alt="Ta photo de couverture">` : '<span class="petit doux">Aucune : l’en-tête affiche un visuel RUNAX.</span>'}</div>
          <div class="ligne"><label class="btn secondaire petit">${icone('photo')} ${m.couverture ? 'Changer' : 'Ajouter une couverture'}<input type="file" accept="image/*" class="sr" data-couverture></label>
          ${m.couverture ? '<button class="lien-btn" data-action="retirer-couverture">Retirer la couverture</button>' : ''}</div>
          <p class="petit doux">En haut de ton Accueil et de ton profil. Visible par les personnes qui peuvent voir ton profil (selon ta confidentialité). Les métadonnées de l’image, dont la position, sont retirées.</p></section>
        <h2 class="section">Photo de profil</h2>
        <div class="ligne">${avatar({ ...m, initiale: m.nom[0] }, 'grand', m.photo ? `${urlApi(`/api/membres/${m.id}/photo`)}?v=${Date.now()}` : null)}
          <div class="pile flex1"><label class="btn secondaire petit">${icone('photo')} ${m.photo ? 'Changer' : 'Ajouter une photo'}<input type="file" accept="image/*" class="sr" data-photo></label>
          ${m.photo ? '<button class="lien-btn" data-action="retirer">Retirer la photo</button>' : ''}</div></div>
        <p class="petit doux">Facultative. Visible par les membres connectés quand tu partages une sortie ou commentes. Les métadonnées de l’image sont retirées.</p>
        <form class="pile" data-nom><div class="champ"><label for="n">Nom affiché</label><input id="n" name="nom" type="text" maxlength="40" value="${esc(m.nom)}"></div>
          <div class="champ"><label for="bio">Présentation (facultatif)</label><textarea id="bio" name="bio" maxlength="300" placeholder="Ton parcours, tes objectifs…">${esc(p.bio || '')}</textarea><p class="aide">Visible par ceux qui peuvent voir ton profil.</p></div>
          <button class="btn" type="submit">Enregistrer</button></form></div>`,
      apres(r) {
        r.querySelector('[data-photo]').addEventListener('change', async (e) => {
          try { const blob = await preparerPhoto(e.target.files[0]); await api('/api/profil/photo', { methode: 'PUT', brut: blob, type: 'image/jpeg' }); await chargerMoi(); toast('Photo enregistrée.'); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { toast(err.message, 'erreur'); }
        });
        r.querySelector('[data-action=retirer]')?.addEventListener('click', async () => { await api('/api/profil/photo', { methode: 'DELETE' }); await chargerMoi(); window.dispatchEvent(new HashChangeEvent('hashchange')); });
        r.querySelector('[data-couverture]').addEventListener('change', async (e) => {
          try { const blob = await preparerPhoto(e.target.files[0]); await api('/api/profil/couverture', { methode: 'PUT', brut: blob, type: 'image/jpeg' }); await chargerMoi(); toast('Photo de couverture enregistrée.'); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { toast(err.message, 'erreur'); }
        });
        r.querySelector('[data-action=retirer-couverture]')?.addEventListener('click', async () => { await api('/api/profil/couverture', { methode: 'DELETE' }); await chargerMoi(); toast('Couverture retirée.'); window.dispatchEvent(new HashChangeEvent('hashchange')); });
        r.querySelector('[data-nom]').addEventListener('submit', async (e) => {
          e.preventDefault();
          const f = new FormData(e.target);
          try { await api('/api/profil', { methode: 'PUT', corps: { nom: f.get('nom'), profil: { bio: f.get('bio') } } }); await chargerMoi(); toast('Profil enregistré.'); } catch (err) { erreursChamps(e.target, err.details); toast(err.message, 'erreur'); }
        });
      },
    };
  }

  if (page === 'confidentialite') {
    return {
      html: `${entete('Confidentialité', { retour: '#/reglages' })}<div class="contenu">
        <form class="pile" data-conf>
          <fieldset class="champ" style="border:0"><legend class="label">Mon profil</legend><div class="choix">
            <label class="option"><input type="radio" name="profilPublic" value="non" ${p.profilPublic !== true ? 'checked' : ''}><span><span class="t">Privé (par défaut)</span><br><span class="d">Seuls les abonnés que tu acceptes voient ton profil et tes publications.</span></span></label>
            <label class="option"><input type="radio" name="profilPublic" value="oui" ${p.profilPublic === true ? 'checked' : ''}><span><span class="t">Public</span><br><span class="d">Tout membre RUNAX voit ton profil et peut te suivre sans demande.</span></span></label>
          </div></fieldset>
          <fieldset class="champ" style="border:0"><legend class="label">Visibilité proposée quand tu publies une sortie</legend><div class="choix">
            ${[['abonnes', 'Mes abonnés', 'Les personnes que tu as acceptées.'], ['club', 'Club RUNAX', 'Les membres validés du Club.'], ['membres', 'Tous les membres RUNAX', 'Seulement si ton profil est public.']].map(([v, l, d]) => `<label class="option"><input type="radio" name="visibiliteDefaut" value="${v}" ${(p.visibiliteDefaut || 'abonnes') === v ? 'checked' : ''}><span><span class="t">${l}</span><br><span class="d">${d}</span></span></label>`).join('')}
          </div><p class="aide">Une sortie enregistrée reste privée. Elle n’est visible par d’autres que si tu la publies, et tu confirmes la visibilité à chaque publication.</p></fieldset>
          <div class="champ"><label for="msg">Qui peut m’envoyer des messages ?</label><select id="msg" name="messages">
            ${[['abonnements', 'Les personnes que je suis (par défaut)'], ['membres', 'Tous les membres'], ['personne', 'Personne']].map(([v, l]) => `<option value="${v}" ${(p.messages || 'abonnements') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
            <p class="aide">Une conversation à laquelle tu as déjà répondu reste ouverte. Un compte bloqué ne peut jamais t’écrire.</p></div>
          <div class="champ"><label for="mq">Masquer le début et la fin de mes tracés pour les autres</label><select id="mq" name="masquageDefaut">${RAYONS_MASQUAGE.map((x) => `<option value="${x}" ${x === (p.masquageDefaut ?? 200) ? 'selected' : ''}>${x ? `Rayon de ${x} m` : 'Ne rien masquer'}</option>`).join('')}</select></div>
          <button class="btn" type="submit">Enregistrer</button></form>
        <section class="bloc"><h3>Ce que RUNAX fait de ta position</h3><ul class="petit" style="margin-left:18px">
          <li>Elle est lue uniquement pendant une sortie que tu as démarrée, ou quand tu appuies sur « Me localiser » dans Cartes.</li>
          <li>Le tracé complet n’est visible que par toi. Les autres ne reçoivent jamais les points masqués autour du départ et de l’arrivée.</li>
          <li>Les photos sont envoyées sans leurs métadonnées de position.</li>
          <li>Les défis montrent un total, jamais un tracé ni un lieu.</li>
          <li>Aucune donnée n’est vendue ni envoyée à la boutique Shopify.</li>
          <li>Aucune position en direct n’est partagée : RUNAX ne propose pas de suivi en direct par des proches.</li></ul></section>
        <a class="bloc lien ligne" href="#/reglages/blocages"><span class="flex1"><strong>Comptes bloqués</strong><br><span class="doux petit">Voir et débloquer</span></span>${icone('chevron', 'chevron')}</a></div>`,
      apres(r) {
        r.querySelector('[data-conf]').addEventListener('submit', async (e) => {
          e.preventDefault();
          const f = new FormData(e.target);
          try { await enregistrerProfil({ profilPublic: f.get('profilPublic') === 'oui', visibiliteDefaut: f.get('visibiliteDefaut'), messages: f.get('messages'), masquageDefaut: Number(f.get('masquageDefaut')) }); } catch (err) { toast(err.message, 'erreur'); }
        });
      },
    };
  }

  if (page === 'blocages') {
    const liste = await api('/api/blocages');
    return {
      html: `${entete('Comptes bloqués', { retour: '#/reglages/confidentialite' })}<div class="contenu">
        <p class="doux petit">Un compte bloqué ne voit plus ton profil, tes sorties, tes commentaires et ne peut ni te suivre ni t’écrire. Il n’est pas prévenu.</p>
        ${liste.length ? `<ul class="liste bloc compact">${liste.map((m) => `<li class="ligne espace" style="padding:10px 0"><span>${esc(m.nom)}</span><button class="btn petit contour" data-debloquer="${m.id}">Débloquer</button></li>`).join('')}</ul>` : '<p class="doux">Aucun compte bloqué.</p>'}</div>`,
      apres(r) {
        r.addEventListener('click', async (e) => {
          const b = e.target.closest('[data-debloquer]');
          if (!b) return;
          try { await api(`/api/membres/${b.dataset.debloquer}/blocage`, { methode: 'DELETE' }); toast('Compte débloqué.'); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { toast(err.message, 'erreur'); }
        });
      },
    };
  }

  if (page === 'apparence') {
    let choix = 'auto';
    try { choix = localStorage.getItem('runax-apparence') || 'auto'; } catch { /* stockage indisponible */ }
    const opt = (v, t, d) => `<label class="option"><input type="radio" name="apparence" value="${v}" ${choix === v ? 'checked' : ''}><span><span class="t">${t}</span><br><span class="d">${d}</span></span></label>`;
    return {
      html: `${entete('Apparence', { retour: '#/reglages' })}<div class="contenu"><div class="choix">
        ${opt('auto', 'Automatique', 'Suit le réglage clair ou sombre de ton téléphone.')}${opt('clair', 'Aube (clair)', 'Fond lumineux, couleurs de l’aube.')}${opt('sombre', 'Nuit (sombre)', 'Fond bleu nuit, plus doux le soir et pour la batterie des écrans OLED.')}
        </div><p class="petit doux">Choix gardé sur cet appareil.</p></div>`,
      apres(r) {
        r.addEventListener('change', (e) => {
          if (e.target.name !== 'apparence') return;
          try { localStorage.setItem('runax-apparence', e.target.value); } catch { /* stockage indisponible */ }
          appliquerApparence();
          toast('Apparence enregistrée.');
        });
      },
    };
  }

  if (page === 'notifications') {
    const n = p.notifications || {};
    const v = p.voix || {};
    const inter = (nom, lib, val, groupe) => `<label class="interrupteur"><span>${lib}</span><input type="checkbox" data-${groupe}="${nom}" ${val ? 'checked' : ''}></label>`;
    return {
      html: `${entete('Notifications et voix', { retour: '#/reglages' })}<div class="contenu">
        <section class="bloc"><h3>Dans l’application</h3>
          ${inter('reactions', 'Réactions à mes sorties', n.reactions !== false, 'n')}${inter('commentaires', 'Commentaires et réponses', n.commentaires !== false, 'n')}
          ${inter('club', 'Club RUNAX', n.club !== false, 'n')}${inter('evenements', 'Sorties et événements', n.evenements !== false, 'n')}
        </section>
        <section class="bloc pile" data-push><h3>Sur ce téléphone</h3>${chargement()}</section>
        <section class="bloc"><h3>Annonces vocales pendant les sorties</h3>
          ${inter('active', 'Activer par défaut', !!v.active, 'v')}${inter('etapes', 'Étapes et intervalles', v.etapes !== false, 'v')}${inter('km', 'Chaque kilomètre (temps et allure)', v.km !== false, 'v')}
          <p class="petit doux">Utilisent la voix de ton appareil. Tu peux aussi les couper pendant une sortie.</p></section></div>`,
      async apres(r) {
        const zone = r.querySelector('[data-push]');
        const LIB = { coaching: 'Coaching : réponses et validations', messages: 'Messages privés', evenements: 'Sorties, événements, compétitions', club: 'Club RUNAX et groupes', communaute: 'Réactions, commentaires, abonnés', records: 'Nouveaux records et réussites', materiel: 'Usure de tes chaussures', rappels: 'Rappel de la séance du jour' };
        async function dessinerPush() {
          const [e, info] = await Promise.all([etatPush(), api('/api/push/abonnements').catch(() => ({ preferences: {}, appareils: [] }))]);
          const pr = info.preferences || {};
          const statut = !e.serveur ? '<p class="message info petit">Le serveur RUNAX n’a pas encore ses clés d’envoi : les notifications sur le téléphone ne sont pas disponibles pour l’instant.</p>'
            : !e.pris ? `<p class="message info petit">${window.Capacitor ? 'Application mobile : les notifications natives arriveront avec sa publication.' : 'Ce navigateur ne gère pas les notifications.'}</p>`
              : iPhoneNonInstalle() ? '<p class="message info petit">Sur iPhone, installe d’abord RUNAX sur l’écran d’accueil (Partager › Sur l’écran d’accueil, iOS 16.4 ou plus), puis ouvre-la depuis son icône.</p>' : '';
          zone.innerHTML = `<h3>Sur ce téléphone</h3>${statut}
            ${e.serveur && e.pris ? `<div class="ligne espace"><span class="petit">${e.abonne ? 'Notifications activées sur cet appareil.' : e.permission === 'denied' ? 'Notifications bloquées dans les réglages du téléphone ou du navigateur.' : 'Notifications désactivées sur cet appareil.'}</span><span class="etiquette ${e.abonne ? 'ok' : ''}">${e.abonne ? 'Activées' : 'Désactivées'}</span></div>
              <div class="boutons cote">${e.abonne ? '<button class="btn contour petit" data-push-action="off">Désactiver</button><button class="btn secondaire petit" data-push-action="essai">Envoyer un essai</button>' : '<button class="btn petit" data-push-action="on">Activer sur ce téléphone</button>'}</div>` : ''}
            ${Object.entries(LIB).map(([k, l]) => `<label class="interrupteur"><span>${l}</span><input type="checkbox" data-p="${k}" ${pr[k] ? 'checked' : ''}></label>`).join('')}
            <div class="champ"><label for="heure-rappel">Heure du rappel</label><input id="heure-rappel" type="time" data-p-heure value="${esc(pr.heure || '07:30')}"></div>
            <p class="petit doux">Le texte d’une notification reste court (« Alex t’a répondu »), sans le contenu des messages. Pas de rappel d’effort quand tu as signalé une douleur.${info.appareils?.length ? ` Appareils abonnés : ${info.appareils.length}.` : ''}</p>`;
        }
        dessinerPush().catch(() => { zone.innerHTML = '<h3>Sur ce téléphone</h3><p class="petit doux">État indisponible.</p>'; });
        zone.addEventListener('click', async (e) => {
          const b = e.target.closest('[data-push-action]');
          if (!b) return;
          b.disabled = true;
          try {
            if (b.dataset.pushAction === 'on') { await activerPush(); toast('Notifications activées sur ce téléphone.'); }
            if (b.dataset.pushAction === 'off') { await desactiverPush(); toast('Notifications désactivées sur ce téléphone.'); }
            if (b.dataset.pushAction === 'essai') { await api('/api/push/essai', { methode: 'POST' }); toast('Notification d’essai envoyée.'); }
            await dessinerPush();
          } catch (err) { toast(err.message, 'erreur'); b.disabled = false; }
        });
        zone.addEventListener('change', async (e) => {
          if (!e.target.matches('[data-p], [data-p-heure]')) return;
          e.stopPropagation();
          const push = {}; zone.querySelectorAll('[data-p]').forEach((x) => { push[x.dataset.p] = x.checked; });
          push.heure = zone.querySelector('[data-p-heure]').value || '07:30';
          try { await enregistrerProfil({ push }, 'Préférences enregistrées.'); } catch (err) { toast(err.message, 'erreur'); }
        });
        r.addEventListener('change', async (e) => {
          if (e.target.closest('[data-push]')) return;
          const notifications = {}; r.querySelectorAll('[data-n]').forEach((x) => { notifications[x.dataset.n] = x.checked; });
          const voix = {}; r.querySelectorAll('[data-v]').forEach((x) => { voix[x.dataset.v] = x.checked; });
          try { await enregistrerProfil({ notifications, voix }); } catch (err) { toast(err.message, 'erreur'); }
        });
      },
    };
  }

  if (page === 'compte') {
    return {
      html: `${entete('Compte et sécurité', { retour: '#/reglages' })}<div class="contenu">
        <section class="bloc"><h3>Courriel</h3><p>${esc(m.courriel)}</p>
          ${m.courrielVerifie ? '<span class="etiquette ok">Confirmé</span>' : '<p class="message alerte petit">Pas encore confirmé.</p><button class="btn secondaire" data-action="renvoyer">Renvoyer le lien de confirmation</button>'}
          ${etat.config?.courriel === 'console' ? '<p class="tres-petit doux">Serveur de test : les courriels ne sont pas envoyés, les liens apparaissent dans la console du serveur.</p>' : ''}</section>
        <form class="bloc pile" data-mdp novalidate><h3>Changer le mot de passe</h3>
          <div class="champ"><label for="a">Mot de passe actuel</label><input id="a" name="actuel" type="password" autocomplete="current-password"></div>
          <div class="champ"><label for="nv">Nouveau mot de passe</label><input id="nv" name="nouveau" type="password" autocomplete="new-password" minlength="8"><p class="aide">Au moins 8 caractères. Tes autres sessions seront fermées.</p></div>
          <button class="btn" type="submit">Changer le mot de passe</button></form></div>`,
      apres(r) {
        r.querySelector('[data-action=renvoyer]')?.addEventListener('click', async () => { try { await api('/api/compte/renvoyer-verification', { methode: 'POST' }); toast('Lien envoyé.'); } catch (err) { toast(err.message, 'erreur'); } });
        r.querySelector('[data-mdp]').addEventListener('submit', async (e) => {
          e.preventDefault();
          try { await api('/api/mot-de-passe', { methode: 'POST', corps: Object.fromEntries(new FormData(e.target)) }); e.target.reset(); toast('Mot de passe changé.'); } catch (err) { toast(err.message, 'erreur'); }
        });
      },
    };
  }

  if (page === 'sessions') {
    const liste = await api('/api/sessions');
    return {
      html: `${entete('Appareils connectés', { retour: '#/reglages' })}<div class="contenu">
        <p class="doux petit">Appareils et navigateurs où ton compte est ouvert. Ferme une session que tu ne reconnais pas.</p>
        <ul class="liste bloc compact">${liste.map((s) => `<li class="ligne espace" style="padding:10px 0"><span class="flex1"><strong>${esc(s.libelle)}</strong>${s.courante ? ' <span class="etiquette ok">Cet appareil</span>' : ''}<br><span class="doux petit">Ouverte le ${F.dateCourte(s.creeLe)} · vue le ${F.dateCourte(s.vuLe)}</span></span>
          ${s.courante ? '' : `<button class="btn petit contour" data-fermer="${s.id}">Fermer</button>`}</li>`).join('')}</ul></div>`,
      apres(r) {
        r.addEventListener('click', async (e) => {
          const b = e.target.closest('[data-fermer]');
          if (!b) return;
          try { await api(`/api/sessions/${b.dataset.fermer}`, { methode: 'DELETE' }); toast('Session fermée.'); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { toast(err.message, 'erreur'); }
        });
      },
    };
  }

  if (page === 'donnees') {
    return {
      html: `${entete('Mes données', { retour: '#/reglages' })}<div class="contenu">
        <section class="bloc"><h3>Télécharger mes données</h3><p class="petit doux">Un fichier JSON avec ton compte, tes sorties (tracés complets), plans, commentaires, inscriptions, défis, ressentis et parcours. Tes photos se téléchargent depuis chaque sortie.</p>
          <a class="btn secondaire" href="${urlApi('/api/mes-donnees')}" download="runax-mes-donnees.json">${icone('telecharger')} Télécharger</a></section>
        <section class="bloc"><h3>Supprimer mon compte</h3>
          <p class="petit">Suppression définitive et immédiate du compte, du profil, des sorties, photos, plans, commentaires, réactions, inscriptions, ressentis et parcours. Les sorties pas encore envoyées depuis cet appareil sont aussi effacées.</p>
          <form class="pile" data-suppr novalidate><div class="champ"><label for="mdp">Mot de passe</label><input id="mdp" name="motDePasse" type="password" autocomplete="current-password"><p class="aide">Saisis-le une dernière fois pour confirmer.</p></div>
          <p class="message erreur" data-err hidden></p><button class="btn danger" type="submit">Supprimer définitivement</button></form></section></div>`,
      apres(r) {
        r.querySelector('[data-suppr]').addEventListener('submit', async (e) => {
          e.preventDefault();
          const err = r.querySelector('[data-err]'); err.hidden = true;
          if (!(await confirmer('Supprimer ton compte ?', 'Cette action est définitive. Rien ne pourra être récupéré.', { oui: 'Supprimer mon compte', danger: true }))) return;
          try {
            await api('/api/compte', { methode: 'DELETE', corps: { motDePasse: new FormData(e.target).get('motDePasse') } });
            for (const f of await stock.tout('file').catch(() => [])) if (f.utilisateurId === m.id) await stock.effacer('file', f.id);
            const enCours = await stock.lire('enCours', 'courante').catch(() => null);
            if (enCours?.utilisateurId === m.id) await stock.effacer('enCours', 'courante');
            await stock.vider('cache').catch(() => {});
            etat.moi = null;
            toast('Ton compte a été supprimé.');
            location.hash = '#/bienvenue';
          } catch (x) { err.textContent = x.message; err.hidden = false; }
        });
      },
    };
  }
  return { redirection: '#/reglages' };
}
