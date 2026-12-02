// Bienvenue, inscription, connexion, mot de passe oublié, réinitialisation, vérification du courriel.

import { api } from '../api.mjs';
import { etat, chargerMoi, signaler } from '../etat.mjs';
import { entete, erreursChamps, toast, esc, dialogue } from '../ui.mjs';
import { DOCUMENTS, VERSION_LEGALE, STATUT_LEGAL } from '../legal.mjs';

const formulaire = (corps, bouton) => `<form class="pile" novalidate>${corps}<p class="message erreur" data-general hidden></p><button class="btn" type="submit">${bouton}</button></form>`;

function brancher(racine, envoyer) {
  const form = racine.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('[type=submit]');
    const gen = form.querySelector('[data-general]');
    gen.hidden = true; btn.disabled = true;
    try { await envoyer(Object.fromEntries(new FormData(form)), form); } catch (err) {
      erreursChamps(form, err.details);
      if (!err.details || !Object.keys(err.details).length) { gen.textContent = err.message; gen.hidden = false; }
    } finally { btn.disabled = false; }
  });
}

export default async function vue(params) {
  const action = params.action || 'bienvenue';

  if (action === 'bienvenue') {
    return {
      sansNav: true,
      html: `<section class="bienvenue photo">
        <img class="fond" src="img/visuels/bienvenue.webp" alt="">
        <img class="logo" src="img/logo-graphite.svg" alt="RUNAX">
        <h1>Cours. Mesure.<br><em>Progresse ensemble.</em></h1>
        <p class="doux">Enregistre tes sorties avec le GPS de ton téléphone, suis un plan adapté à ton objectif et retrouve le Club RUNAX.</p>
        <div class="boutons">
          <a class="btn" href="#/compte/inscription">Créer un compte</a>
          <a class="btn secondaire" href="#/compte/connexion">J’ai déjà un compte</a>
        </div>
        <p class="tres-petit doux">Ta position n’est utilisée que pendant une sortie que tu démarres. Tes sorties sont privées tant que tu ne choisis pas de les publier.</p>
        <p class="tres-petit doux">Photo : visuel d’ambiance RUNAX, ne représente pas des membres.</p>
        <p class="tres-petit"><a href="#/legal/confidentialite">Confidentialité</a> · <a href="#/legal/conditions">Conditions d’utilisation</a></p>
      </section>`,
    };
  }

  if (action === 'inscription') {
    return {
      sansNav: true,
      html: `${entete('Créer un compte', { retour: '#/bienvenue' })}<div class="contenu">
        ${formulaire(`
          <div class="champ"><label for="nom">Nom affiché</label><input id="nom" name="nom" type="text" autocomplete="name" maxlength="40" required>
            <p class="aide">Visible par les membres seulement si tu partages une sortie.</p></div>
          <div class="champ"><label for="courriel">Courriel</label><input id="courriel" name="courriel" type="email" autocomplete="email" required>
            <p class="aide">Sert à confirmer ton compte et à le récupérer.</p></div>
          <div class="champ"><label for="mdp">Mot de passe</label><input id="mdp" name="motDePasse" type="password" autocomplete="new-password" minlength="8" required>
            <p class="aide">Au moins 8 caractères.</p></div>
          <div class="champ" data-champ="conditions"><label class="option"><input type="checkbox" name="conditions" value="1">
            <span>J’accepte les <a href="#/legal/conditions" data-legal="conditions">conditions d’utilisation</a> et la <a href="#/legal/confidentialite" data-legal="confidentialite">politique de confidentialité</a> de RUNAX.</span></label></div>`, 'Créer mon compte')}
        <a class="btn contour" href="#/compte/connexion">J’ai déjà un compte</a>
      </div>`,
      apres(r) {
        // Lire les textes sans quitter le formulaire (rien de ce qui est saisi n'est perdu).
        r.addEventListener('click', (e) => {
          const l = e.target.closest('[data-legal]');
          if (!l) return;
          e.preventDefault();
          const d = DOCUMENTS[l.dataset.legal];
          dialogue(`<h2>${d.titre}</h2><p class="message alerte petit">${STATUT_LEGAL}</p><div class="texte-legal pile" style="max-height:60dvh;overflow:auto;margin:10px 0">${d.texte(etat.config?.contact)}</div><button class="btn" data-valeur="ok">Fermer</button>`);
        });
        brancher(r, async (d) => {
          await api('/api/inscription', { methode: 'POST', corps: { nom: d.nom, courriel: d.courriel, motDePasse: d.motDePasse, conditions: d.conditions === '1', versionConditions: VERSION_LEGALE } });
          await chargerMoi();
          location.hash = '#/configuration';
        });
      },
    };
  }

  if (action === 'connexion') {
    return {
      sansNav: true,
      html: `${entete('Connexion', { retour: '#/bienvenue' })}<div class="contenu">
        ${formulaire(`
          <div class="champ"><label for="courriel">Courriel</label><input id="courriel" name="courriel" type="email" autocomplete="email" required></div>
          <div class="champ"><label for="mdp">Mot de passe</label><input id="mdp" name="motDePasse" type="password" autocomplete="current-password" required></div>`, 'Se connecter')}
        <a class="btn contour" href="#/compte/oubli">Mot de passe oublié</a>
      </div>`,
      apres(r) {
        brancher(r, async (d) => {
          await api('/api/connexion', { methode: 'POST', corps: { courriel: d.courriel, motDePasse: d.motDePasse } });
          await chargerMoi();
          const { restaurer } = await import('../enregistreur.mjs');
          await restaurer();
          location.hash = etat.moi?.profil?.configure ? '#/accueil' : '#/configuration';
        });
      },
    };
  }

  if (action === 'oubli') {
    return {
      sansNav: true,
      html: `${entete('Mot de passe oublié', { retour: '#/compte/connexion' })}<div class="contenu">
        <p class="doux">Indique le courriel de ton compte : tu recevras un lien valable 1 heure pour choisir un nouveau mot de passe.</p>
        ${formulaire('<div class="champ"><label for="courriel">Courriel du compte</label><input id="courriel" name="courriel" type="email" autocomplete="email" required></div>', 'Envoyer le lien')}
        <div data-resultat></div>
        <a class="btn contour" href="#/compte/connexion">Retour à la connexion</a>
      </div>`,
      apres(r) {
        brancher(r, async (d) => {
          const res = await api('/api/mot-de-passe-oublie', { methode: 'POST', corps: { courriel: d.courriel } });
          r.querySelector('[data-resultat]').innerHTML = `<p class="message ok">${esc(res.message)}</p>${etat.config?.courriel === 'console' ? '<p class="message alerte">Serveur de test : aucun courriel n’est envoyé. Le lien apparaît dans la console du serveur.</p>' : ''}`;
        });
      },
    };
  }

  if (action === 'reinitialiser') {
    return {
      sansNav: true,
      html: `${entete('Nouveau mot de passe')}<div class="contenu">
        ${formulaire(`<div class="champ"><label for="mdp">Nouveau mot de passe</label><input id="mdp" name="motDePasse" type="password" autocomplete="new-password" minlength="8" required><p class="aide">Au moins 8 caractères.</p></div>
          <div class="champ"><label for="mdp2">Répète le mot de passe</label><input id="mdp2" name="confirmation" type="password" autocomplete="new-password" required></div>`, 'Enregistrer le mot de passe')}
      </div>`,
      apres(r) {
        brancher(r, async (d, form) => {
          if (d.motDePasse !== d.confirmation) { erreursChamps(form, { confirmation: 'Les deux mots de passe sont différents.' }); return; }
          await api('/api/reinitialiser', { methode: 'POST', corps: { jeton: params.jeton, motDePasse: d.motDePasse } });
          etat.moi = null;
          toast('Mot de passe enregistré. Toutes tes sessions ont été fermées : connecte-toi.');
          location.hash = '#/compte/connexion';
        });
      },
    };
  }

  if (action === 'verifie' || action === 'lien-invalide') {
    const ok = action === 'verifie';
    if (ok && etat.moi) { await chargerMoi(); signaler('moi'); }
    return {
      sansNav: !etat.moi,
      html: `${entete(ok ? 'Courriel confirmé' : 'Lien invalide')}<div class="contenu">
        <p class="message ${ok ? 'ok' : 'erreur'}">${ok ? 'Merci : ton adresse est confirmée.' : 'Ce lien est expiré ou a déjà servi. Depuis Réglages, tu peux demander un nouveau lien.'}</p>
        <a class="btn" href="${etat.moi ? '#/accueil' : '#/compte/connexion'}">Continuer</a></div>`,
    };
  }
  return { redirection: '#/bienvenue' };
}
