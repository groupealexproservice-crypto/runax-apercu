/**
 * Une personne sans navigateur : ouvre des pages, garde ses témoins et envoie les formulaires du site comme un
 * navigateur dont JavaScript est coupé. Les actions serveur de Next.js l'acceptent : la page porte ses champs cachés.
 * Sert aux répétitions sur ce poste (scripts/repeter-mise-en-ligne.mjs), jamais à un site public.
 */
import http from 'node:http';
import https from 'node:https';

const decoder = (texte) =>
  texte
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
const attribut = (balise, nom) => {
  const trouve = new RegExp(`\\s${nom}(?:="([^"]*)")?(?=[\\s/>])`, 'i').exec(balise);
  return trouve ? decoder(trouve[1] ?? '') : null;
};

/** Valeurs d'un formulaire tel qu'il est affiché : champs cachés, valeurs par défaut, choix déjà faits. */
export function champsDuFormulaire(html, nomDeChamp) {
  const formulaire = [...html.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/gi)]
    .map(([, contenu]) => contenu)
    .find((contenu) => new RegExp(`\\sname="${nomDeChamp}"`).test(contenu));
  if (formulaire === undefined) throw new Error(`Aucun formulaire avec le champ « ${nomDeChamp} » sur cette page.`);
  const champs = {};
  for (const [balise] of formulaire.matchAll(/<input\b[^>]*>/gi)) {
    const [nom, type] = [attribut(balise, 'name'), attribut(balise, 'type') ?? 'text'];
    if (!nom || ((type === 'checkbox' || type === 'radio') && attribut(balise, 'checked') === null)) continue;
    champs[nom] = attribut(balise, 'value') ?? (type === 'checkbox' || type === 'radio' ? 'on' : '');
  }
  for (const [, balise, contenu] of formulaire.matchAll(/(<textarea\b[^>]*>)([\s\S]*?)<\/textarea>/gi)) {
    champs[attribut(balise, 'name')] = decoder(contenu);
  }
  for (const [, balise, contenu] of formulaire.matchAll(/(<select\b[^>]*>)([\s\S]*?)<\/select>/gi)) {
    const options = [...contenu.matchAll(/<option\b[^>]*>/gi)].map(([option]) => option);
    const choisie = options.find((option) => attribut(option, 'selected') !== null) ?? options[0];
    champs[attribut(balise, 'name')] = choisie ? (attribut(choisie, 'value') ?? '') : '';
  }
  return champs;
}

export class Visiteur {
  #origine;
  #reseau;
  #temoins = new Map();

  /** `origine` : adresse publique jouée (https://runax.ca) ; `vers` et `autorite` : la façade locale qui la sert. */
  constructor(origine, { vers, autorite }) {
    if (vers.ip !== '127.0.0.1') throw new Error('Un visiteur de répétition ne va que sur ce poste.');
    this.#origine = new URL(origine);
    this.#reseau = { vers, autorite };
  }

  #demander(methode, chemin, corps, entetes = {}) {
    const { protocol, host, hostname, origin } = this.#origine;
    const { vers, autorite } = this.#reseau;
    const securise = protocol === 'https:';
    return new Promise((resoudre, rejeter) => {
      const requete = (securise ? https : http).request({
        host: vers.ip,
        port: securise ? vers.https : vers.http,
        servername: hostname,
        ca: autorite,
        agent: false,
        method: methode,
        path: chemin,
        timeout: 20_000,
        headers: {
          host,
          origin,
          cookie: [...this.#temoins].map(([nom, valeur]) => `${nom}=${valeur}`).join('; '),
          ...entetes,
        },
      });
      requete.on('timeout', () => requete.destroy(new Error(`${methode} ${chemin} : aucune réponse en 20 s`)));
      requete.on('error', rejeter);
      requete.on('response', (reponse) => {
        const morceaux = [];
        reponse.on('data', (morceau) => morceaux.push(morceau));
        reponse.on('end', () => {
          for (const temoin of reponse.headers['set-cookie'] ?? []) {
            const [, nom, valeur] = /^([^=]+)=([^;]*)/.exec(temoin);
            if (valeur === '' || /max-age=0|expires=thu, 01 jan 1970/i.test(temoin)) this.#temoins.delete(nom);
            else this.#temoins.set(nom, valeur);
          }
          resoudre({
            statut: reponse.statusCode,
            entetes: reponse.headers,
            texte: Buffer.concat(morceaux).toString('utf8'),
          });
        });
      });
      requete.end(corps);
    });
  }

  ouvrir(chemin) {
    return this.#demander('GET', chemin);
  }

  /** Ouvre la page, remplit le formulaire qui porte ces champs et l'envoie. Renvoie la réponse du serveur. */
  async envoyer(chemin, valeurs) {
    const page = await this.ouvrir(chemin);
    if (page.statut !== 200) throw new Error(`${chemin} répond ${page.statut} : formulaire introuvable.`);
    const corps = new FormData();
    for (const [nom, valeur] of Object.entries({
      ...champsDuFormulaire(page.texte, Object.keys(valeurs)[0]),
      ...valeurs,
    })) {
      corps.append(nom, valeur);
    }
    const envoi = new Response(corps);
    return this.#demander('POST', chemin, Buffer.from(await envoi.arrayBuffer()), {
      'content-type': envoi.headers.get('content-type'),
    });
  }
}
