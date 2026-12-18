// Boutique BENEX ATHLETIC : produits et panier lus dans la boutique Shopify ; le paiement se fait chez Shopify.
// Séparée des fonctions sportives : aucune donnée d'entraînement n'est envoyée à Shopify.

import { api } from '../api.mjs';
import { etat } from '../etat.mjs';
import { entete, icone, esc, toast, chargement, dialogue, visuel } from '../ui.mjs';

const CLE = 'runax:panier';
const lirePanier = () => { try { return JSON.parse(localStorage.getItem(CLE) || '[]'); } catch { return []; } };
const ecrirePanier = (p) => { try { localStorage.setItem(CLE, JSON.stringify(p)); } catch { /* stockage indisponible */ } };
const prix = (p) => new Intl.NumberFormat('fr-CA', { style: 'currency', currency: p.currencyCode }).format(Number(p.amount));

function offres() {
  const o = etat.config?.offres || [];
  if (!o.length) return '';
  return `<section class="pile"><h2 class="section">Coaching et formations</h2>${o.map((x) => `<div class="bloc compact"><div class="ligne espace"><strong>${x.type === 'coaching' ? 'Coaching · ' : ''}${esc(x.libelle)}</strong>
    <span>${x.prix ? `${x.prix} $ CA${x.periode === 'mois' ? ' / mois' : ''}` : x.prixListe?.length ? `${x.prixListe.join(' $, ')} $ CA` : x.prixMax ? `jusqu’à ${x.prixMax} $ CA` : ''}</span></div>
    ${x.contenu ? `<p class="petit doux">${esc(x.contenu)}</p>` : '<p class="petit doux">Contenu de la formule : renseigne-toi auprès de BENEX ATHLETIC (page Aide et contact).</p>'}</div>`).join('')}
    <p class="tres-petit doux">Tarifs fixés par BENEX ATHLETIC, ${esc(etat.config?.mentionTaxes || 'taxes applicables en sus')}. Le Club BENEX ATHLETIC est gratuit. La souscription et le paiement se font sur la boutique BENEX ATHLETIC, jamais dans l’application.</p></section>`;
}

export default async function vue() {
  let b;
  try { b = await api('/api/boutique'); } catch (e) { b = { configure: 'erreur', message: e.message }; }
  let panier = lirePanier();

  if (b.configure !== 'complet' || !b.produits) {
    return {
      html: `${entete('Boutique BENEX ATHLETIC', { retour: '#/vous' })}<div class="contenu">
        ${visuel('foret', '<h3>Vêtements techniques BENEX ATHLETIC</h3>', { hauteur: 220, position: 'right center' })}
        <section class="heros">
          ${b.configure === 'lien' || (b.configure === 'complet' && !b.produits) ? `<p class="doux">${b.erreur ? esc(b.erreur) : 'Le catalogue s’ouvre sur la boutique en ligne BENEX ATHLETIC.'} Le paiement se fait sur la boutique, sécurisé par Shopify.</p>
            <a class="btn" href="${esc(b.url)}" target="_blank" rel="noopener">${icone('boutique')} Ouvrir la boutique BENEX ATHLETIC</a>`
          : '<p class="doux">La boutique en ligne BENEX ATHLETIC n’est pas encore reliée à l’application. Elle sera accessible ici dès que BENEX ATHLETIC l’aura configurée.</p>'}
        </section>
        ${offres()}
      </div>`,
    };
  }

  const produits = b.produits;
  function majPanier(r) {
    const n = panier.reduce((s, l) => s + l.quantite, 0);
    const el = r.querySelector('[data-panier]');
    el.innerHTML = n ? `<button class="btn" data-action="voir-panier">${icone('boutique')} Panier (${n})</button>` : '';
  }
  return {
    html: `${entete('Boutique BENEX ATHLETIC', { retour: '#/vous' })}<div class="contenu">
      <p class="doux petit">Produits de la boutique BENEX ATHLETIC. Le paiement se fait sur la page sécurisée de Shopify ; BENEX ATHLETIC ne voit pas tes informations de paiement.</p>
      <div class="produits">${produits.map((p) => `<article class="produit">
        ${p.image ? `<img src="${esc(p.image.url)}&width=480" alt="${esc(p.image.alt)}" loading="lazy">` : '<div style="aspect-ratio:1;background:var(--surface-2)"></div>'}
        <div class="i"><span class="t">${esc(p.titre)}</span><span class="petit">${prix(p.prixMin)}${p.prixMax.amount !== p.prixMin.amount ? ` à ${prix(p.prixMax)}` : ''}</span>
          ${p.disponible ? `<button class="btn petit" data-produit="${esc(p.id)}">Choisir</button>` : '<span class="etiquette">Épuisé</span>'}</div></article>`).join('')}</div>
      <div data-panier style="position:sticky;bottom:calc(var(--nav) + var(--bas) + 10px)"></div>
      ${offres()}
    </div>`,
    apres(r) {
      majPanier(r);
      r.addEventListener('click', async (e) => {
        const bp = e.target.closest('[data-produit]');
        if (bp) {
          const p = produits.find((x) => x.id === bp.dataset.produit);
          const choix = await dialogue(`<h2>${esc(p.titre)}</h2>${p.description ? `<p class="petit doux">${esc(p.description.slice(0, 300))}</p>` : ''}
            <form class="pile"><div class="champ"><label for="v">Option</label><select id="v">${p.variantes.map((v) => `<option value="${esc(v.id)}" ${v.disponible ? '' : 'disabled'}>${esc(v.titre === 'Default Title' ? 'Unique' : v.titre)} — ${prix(v.prix)}${v.disponible ? '' : ' (épuisé)'}</option>`).join('')}</select></div>
            <div class="champ"><label for="q">Quantité</label><input id="q" type="number" min="1" max="10" value="1"></div>
            <button class="btn" type="button" data-ok>Ajouter au panier</button><a class="btn contour" href="${esc(p.url)}" target="_blank" rel="noopener">Voir sur la boutique</a></form>`,
          { monter: (d, fermer) => d.querySelector('[data-ok]').addEventListener('click', () => fermer({ variante: d.querySelector('#v').value, quantite: Math.max(1, Math.min(10, Number(d.querySelector('#q').value) || 1)) })) });
          if (choix) {
            const v = p.variantes.find((x) => x.id === choix.variante);
            const l = panier.find((x) => x.variante === choix.variante);
            if (l) l.quantite = Math.min(10, l.quantite + choix.quantite); else panier.push({ ...choix, titre: `${p.titre}${v.titre !== 'Default Title' ? ` — ${v.titre}` : ''}`, prix: v.prix });
            ecrirePanier(panier); majPanier(r); toast('Ajouté au panier.');
          }
          return;
        }
        if (e.target.closest('[data-action=voir-panier]')) {
          const total = panier.reduce((s, l) => s + Number(l.prix.amount) * l.quantite, 0);
          const v = await dialogue(`<h2>Panier</h2><ul class="liste">${panier.map((l, i) => `<li class="ligne espace" style="padding:8px 0"><span class="flex1">${esc(l.titre)} × ${l.quantite}</span><span>${prix({ ...l.prix, amount: Number(l.prix.amount) * l.quantite })}</span><button class="btn-icone" data-valeur="suppr-${i}" aria-label="Retirer">${icone('poubelle')}</button></li>`).join('')}</ul>
            <p class="ligne espace" style="margin:10px 0"><strong>Sous-total</strong><strong>${prix({ amount: total, currencyCode: panier[0]?.prix.currencyCode || 'CAD' })}</strong></p>
            <p class="petit doux">Taxes et livraison calculées par la boutique au paiement.</p>
            <div class="boutons"><button class="btn" data-valeur="payer">Passer au paiement sur la boutique</button><button class="btn contour" data-valeur="">Continuer mes achats</button></div>`);
          if (v?.startsWith('suppr-')) { panier.splice(Number(v.slice(6)), 1); ecrirePanier(panier); majPanier(r); }
          if (v === 'payer') {
            try {
              const res = await api('/api/boutique/panier', { methode: 'POST', corps: { lignes: panier.map((l) => ({ variante: l.variante, quantite: l.quantite })) } });
              panier = []; ecrirePanier(panier);
              location.href = res.checkoutUrl;
            } catch (err) { toast(err.message, 'erreur'); }
          }
        }
      });
    },
  };
}
