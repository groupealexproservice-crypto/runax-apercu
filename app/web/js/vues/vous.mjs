// Vous : profil, accès à la progression, à l'historique, aux cartes, aux réglages et à la boutique.

import { api, urlApi } from '../api.mjs';
import { etat, unites, chargerActivites, chargerMoi, urlPhotoMembre } from '../etat.mjs';
import { entete, icone, esc, avatar, confirmer, banniere, toast, urlCouverture } from '../ui.mjs';
import { preparerPhoto } from '../photo.mjs';
import { totaux } from '../../../shared/stats.mjs';
import { aujourdhui } from '../etat.mjs';
import { NIVEAUX } from '../../../shared/plan.mjs';
import * as F from '../../../shared/format.mjs';

const lien = (href, ic, lib, detail = '') => `<li><a class="element" href="${href}"><span class="ico">${icone(ic)}</span><span class="flex1">${lib}${detail ? `<br><span class="doux petit">${detail}</span>` : ''}</span>${icone('chevron', 'chevron')}</a></li>`;

export default async function vue() {
  const m = etat.moi;
  const acts = await chargerActivites().catch(() => []);
  const t = totaux(acts, aujourdhui());
  const u = unites();
  const club = { membre: 'Membre du Club RUNAX', en_attente: 'Adhésion au Club en attente', refuse: 'Adhésion au Club refusée' }[m.club] || 'Pas encore membre du Club';
  return {
    html: `${banniere({ photo: 'trail', image: m.couverture ? urlApi(urlCouverture(m.id, m.couverture)) : null, alt: 'Ta photo de couverture', teinte: 'nuit',
      actions: `<label class="btn-icone" aria-label="${m.couverture ? 'Changer' : 'Ajouter'} ma photo de couverture" title="Photo de couverture">${icone('photo')}<input type="file" accept="image/*" class="sr" data-envoi="couverture"></label>
        <a class="btn-icone" href="#/reglages" aria-label="Réglages">${icone('reglages')}</a>`,
      contenu: `<div class="profil-banniere"><label class="avatar-modifiable" aria-label="${m.photo ? 'Changer' : 'Ajouter'} ma photo de profil">${avatar({ ...m, initiale: m.nom[0] }, 'grand', m.photo ? urlPhotoMembre(m) + `?v=${Date.now()}` : null)}<span class="badge-photo">${icone('photo')}</span><input type="file" accept="image/*" class="sr" data-envoi="photo"></label>
        <div class="flex1"><h1>${esc(m.nom)}</h1><p class="petit">${esc(NIVEAUX.find((n) => n.id === m.profil?.niveau)?.libelle || 'Niveau non indiqué')} · ${esc(club)}</p>
        ${m.test || m.role !== 'membre' ? `<div class="puces" style="margin-top:6px">${m.test ? '<span class="etiquette">Compte de test</span>' : ''}${m.role !== 'membre' ? `<span class="etiquette">${m.role === 'admin' ? 'Équipe RUNAX' : 'Coach RUNAX'}</span>` : ''}</div>` : ''}</div></div>` })}
    <div class="contenu">
      ${!m.photo || !m.couverture ? `<section class="bloc compact pile personnaliser"><div class="ligne"><span class="ico-rond">${icone('photo')}</span><span class="flex1"><strong>Personnalise ton profil</strong><br><span class="petit doux">${!m.photo && !m.couverture ? 'Ajoute ta photo de profil et une photo de couverture.' : !m.photo ? 'Ajoute ta photo de profil.' : 'Ajoute une photo de couverture.'} Visibles selon la confidentialité de ton profil.</span></span></div>
        <div class="boutons cote">${!m.photo ? `<label class="btn secondaire petit">${icone('vous')} Photo de profil<input type="file" accept="image/*" class="sr" data-envoi="photo"></label>` : ''}${!m.couverture ? `<label class="btn secondaire petit">${icone('photo')} Couverture<input type="file" accept="image/*" class="sr" data-envoi="couverture"></label>` : ''}</div></section>` : ''}
      <div class="stats bloc compact">
        <a class="stat" href="#/relations/abonnes" style="text-decoration:none"><div class="l">Abonnés</div><div class="v" data-n="abonnes">…</div></a>
        <a class="stat" href="#/relations/abonnements" style="text-decoration:none"><div class="l">Abonnements</div><div class="v" data-n="abonnements">…</div></a>
        <a class="stat" href="#/relations/demandes" style="text-decoration:none"><div class="l">Demandes</div><div class="v">${m.demandes || 0}</div></a>
      </div>
      <div class="stats vives bloc compact">
        <div class="stat"><div class="l">Sorties</div><div class="v">${t.nb}</div></div>
        <div class="stat"><div class="l">Distance</div><div class="v">${t.distanceM != null ? F.distanceValeur(t.distanceM, u) : '—'}<small>${t.distanceM != null ? F.uniteDistance(u) : ''}</small></div></div>
        <div class="stat"><div class="l">Temps</div><div class="v">${t.nb ? F.dureeCourte(t.dureeMs) : '—'}</div></div>
      </div>
      <section class="bloc compact"><ul class="liste">
        ${lien('#/membre/moi', 'vous', 'Mon profil', m.profil?.profilPublic ? 'Profil public' : 'Profil privé : visible par tes abonnés')}
        ${lien('#/partage-profil', 'partager', 'Profil public et partage', 'Découvrir, invitations, lien de profil')}
        ${lien('#/messages', 'commentaire', `Messages${m.messagesNonLus ? ` (${m.messagesNonLus} non lu${m.messagesNonLus > 1 ? 's' : ''})` : ''}`)}
      </ul></section>
      <section class="bloc compact"><ul class="liste">
        ${lien('#/progression', 'progression', 'Progression et records', 'Semaines, mois, meilleurs efforts')}
        ${lien('#/historique', 'entrainement', 'Historique des sorties', 'Recherche, import GPX')}
        ${lien('#/cartes', 'carte', 'Cartes et parcours', 'Tes itinéraires et tracés')}
        ${lien('#/segments', 'drapeau', 'Segments', 'Tes portions de parcours chronométrées')}
        ${lien('#/materiel', 'courir', 'Matériel', 'Kilomètres de tes chaussures')}
        ${lien('#/recuperation', 'sante', 'Récupération et ressentis', 'Journal personnel, renforcement, mobilité')}
      </ul></section>
      <section class="bloc compact"><ul class="liste">
        ${lien('#/appareils', 'montre', 'Connexions', 'GPS, imports, agenda, montres et santé')}
        ${lien('#/reglages', 'reglages', 'Réglages', 'Profil, confidentialité, notifications, données')}
        ${lien('#/aide', 'aide', 'Aide et contact')}
        ${m.role === 'coach' || m.role === 'admin' ? lien('#/coach', 'coach', 'Espace coach', 'Validation des plans') : ''}
        ${m.role === 'admin' ? lien('#/admin', 'bouclier', 'Administration', 'Club, événements, défis, signalements') : ''}
      </ul></section>
      <section class="bloc compact"><ul class="liste">${lien('#/boutique', 'boutique', 'Boutique RUNAX', 'Vêtements et offres — paiement sur la boutique Shopify')}</ul></section>
      <button class="btn contour" data-action="deconnexion">Se déconnecter</button>
      <p class="tres-petit doux" style="text-align:center">RUNAX ${esc(etat.config?.version || '')}</p>
    </div>`,
    apres(r) {
      // Envoi direct de la photo de profil ou de couverture (redimensionnée, sans métadonnées).
      r.addEventListener('change', async (e) => {
        const cible = e.target.dataset?.envoi;
        if (!cible || !e.target.files?.length) return;
        try {
          const blob = await preparerPhoto(e.target.files[0]);
          await api(`/api/profil/${cible}`, { methode: 'PUT', brut: blob, type: 'image/jpeg' });
          await chargerMoi();
          toast(cible === 'couverture' ? 'Photo de couverture enregistrée.' : 'Photo de profil enregistrée.');
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        } catch (err) { toast(err.message, 'erreur'); }
      });
      api(`/api/membres/${m.id}`).then((p) => {
        r.querySelector('[data-n=abonnes]').textContent = p.compteurs.abonnes;
        r.querySelector('[data-n=abonnements]').textContent = p.compteurs.abonnements;
      }).catch(() => {});
      r.querySelector('[data-action=deconnexion]').addEventListener('click', async () => {
        const { nombreEnAttente } = await import('../sync.mjs');
        const n = await nombreEnAttente();
        if (!(await confirmer('Se déconnecter ?', n ? `${n} sortie(s) n’ont pas encore été envoyées : elles restent sur cet appareil et partiront à ta prochaine connexion.` : 'Tu pourras te reconnecter à tout moment.', { oui: 'Se déconnecter' }))) return;
        await api('/api/deconnexion', { methode: 'POST' }).catch(() => {});
        etat.moi = null; etat.activites = null; etat.plan = undefined;
        location.hash = '#/bienvenue';
      });
    },
  };
}
