// Bienvenue, inscription, connexion, mot de passe oublié, réinitialisation, vérification du courriel.

import { api } from '../api.mjs';
import { etat, chargerMoi, signaler } from '../etat.mjs';
import { entete, erreursChamps, toast, esc, logo, icone } from '../ui.mjs';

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
        <img class="fond" src="img/visuels/groupes.jpg" alt="">
        <span class="mention-visuel">Visuel d’ambiance BENEX ATHLETIC, ne représente pas des membres</span>
        ${logo()}
        <p class="devise" lang="en">THE COMPLETE RUNNING ECOSYSTEM</p>
        <h1 lang="en">Train smarter.<br>Run stronger.<br><em>Go further.</em></h1>
        <p class="doux">Enregistre tes sorties avec le GPS de ton téléphone, suis un plan adapté à ton objectif et retrouve le Club BENEX ATHLETIC.</p>
        <div class="boutons">
          <a class="btn" href="#/compte/inscription">Créer un compte</a>
          <a class="btn contour" href="#/compte/connexion">J’ai déjà un compte</a>
        </div>
        <p class="tres-petit doux">Ta position n’est utilisée que pendant une sortie que tu démarres. Tes sorties sont privées tant que tu ne choisis pas de les publier.</p>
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
            <p class="aide">Au moins 8 caractères. Évite un mot de passe courant ou ton adresse courriel : ils sont refusés.</p></div>
          <div class="champ" data-champ="conditions"><label class="option"><input type="checkbox" name="conditions" value="1">
            <span>J’accepte les conditions d’utilisation et la politique de confidentialité de BENEX ATHLETIC.</span></label>
            <p class="aide liens-legaux"><a href="#/legal/conditions">Conditions d’utilisation</a> · <a href="#/legal/confidentialite">Politique de confidentialité</a></p></div>`, 'Créer mon compte')}
        <a class="btn contour" href="#/compte/connexion">J’ai déjà un compte</a>
      </div>`,
      apres(r) {
        brancher(r, async (d) => {
          const rep = await api('/api/inscription', { methode: 'POST', corps: { nom: d.nom, courriel: d.courriel, motDePasse: d.motDePasse, conditions: d.conditions === '1' } });
          // Inscription discrète (option serveur) : même réponse que l'adresse soit libre ou déjà prise, sans session.
          if (rep?.verificationRequise) {
            try { sessionStorage.setItem('runax:courriel-envoye', d.courriel); } catch { /* stockage indisponible */ }
            location.hash = '#/compte/verifier-courriel';
            return;
          }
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
          <div class="champ"><label for="mdp">Mot de passe</label><input id="mdp" name="motDePasse" type="password" autocomplete="current-password" required></div>
          <div class="champ"><label for="code">Code de sécurité si activé / Security code if enabled</label><input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6"></div>`, 'Se connecter')}
        <a class="btn contour" href="#/compte/oubli">Mot de passe oublié</a>
      </div>`,
      apres(r) {
        brancher(r, async (d) => {
          await api('/api/connexion', { methode: 'POST', corps: { courriel: d.courriel, code: d.code, motDePasse: d.motDePasse } });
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
        ${formulaire(`<div class="champ"><label for="mdp">Nouveau mot de passe</label><input id="mdp" name="motDePasse" type="password" autocomplete="new-password" minlength="8" required><p class="aide">Au moins 8 caractères. Évite un mot de passe courant ou ton adresse courriel : ils sont refusés.</p></div>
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

  if (action === 'verifier-courriel') {
    let adresse = '';
    try { adresse = sessionStorage.getItem('runax:courriel-envoye') || ''; } catch { /* stockage indisponible */ }
    return {
      sansNav: true,
      html: `${entete('Vérifie ta boîte courriel', { retour: '#/compte/inscription' })}<div class="contenu">
        <section class="bloc etape-courriel" aria-labelledby="vc-t">
          <span class="pastille-ico grande">${icone('courriel')}</span>
          <h2 id="vc-t">Un courriel est en route</h2>
          <p>${adresse ? `Si l’adresse <strong>${esc(adresse)}</strong> peut être utilisée, ` : 'Si cette adresse peut être utilisée, '}tu vas recevoir un message de BENEX ATHLETIC avec un lien pour confirmer ton compte.</p>
          <ol class="etapes-courriel petit">
            <li>Ouvre le courriel « Confirme ton courriel BENEX ATHLETIC ».</li>
            <li>Touche le bouton de confirmation (valable 7 jours).</li>
            <li>Reviens te connecter avec ton mot de passe.</li></ol>
          <p class="tres-petit doux">Rien après quelques minutes ? Regarde dans les indésirables. Si tu avais déjà un compte avec cette adresse, le message te l’indique et propose de réinitialiser ton mot de passe.</p>
        </section>
        <a class="btn" href="#/compte/connexion">Aller à la connexion</a>
        <a class="btn contour" href="#/compte/inscription">Modifier l’adresse</a></div>`,
    };
  }

  // Lien reçu par courriel : le jeton est dans le fragment (#/compte/verifier/…) ; envoi au serveur en POST.
  if (action === 'verifier') {
    return {
      sansNav: true,
      html: `${entete('Confirmation du courriel')}<div class="contenu">
        <section class="bloc etape-courriel" aria-labelledby="verif-t" aria-busy="true">
          <span class="pastille-ico grande">${icone('courriel')}</span>
          <h2 id="verif-t">Confirmation en cours</h2>
          <p class="doux">Un instant : BENEX ATHLETIC confirme ton adresse…</p>
        </section></div>`,
      async apres() {
        try {
          await api('/api/compte/verifier', { methode: 'POST', corps: { jeton: params.jeton } });
          if (etat.moi) { await chargerMoi(); signaler('moi'); }
          location.replace('#/compte/verifie');
        } catch {
          location.replace('#/compte/lien-invalide');
        }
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
