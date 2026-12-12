/**
 * Enveloppe chaque tableau Markdown dans une région défilable au clavier, pour éviter tout
 * débordement horizontal sur les petits écrans. La région porte le titre de la section qui
 * la précède, pour que chaque repère ait un nom unique (critère axe « landmark-unique »).
 */
const texte = (noeud) =>
  noeud.type === 'text' ? noeud.value : (noeud.children ?? []).map(texte).join('');

export default function rehypeTableaux() {
  return (arbre) => {
    let dernierTitre = 'Tableau';
    const vus = new Map();
    const visiter = (noeud) => {
      if (!noeud.children) return;
      noeud.children = noeud.children.map((enfant) => {
        if (enfant.type === 'element' && /^h[1-6]$/.test(enfant.tagName)) {
          dernierTitre = texte(enfant).trim() || 'Tableau';
        }
        if (enfant.type === 'element' && enfant.tagName === 'table') {
          const rang = (vus.get(dernierTitre) ?? 0) + 1;
          vus.set(dernierTitre, rang);
          const nom = rang > 1 ? `${dernierTitre} (${rang})` : dernierTitre;
          return {
            type: 'element',
            tagName: 'div',
            properties: { className: ['tableau'], tabIndex: 0, role: 'region', ariaLabel: nom },
            children: [enfant],
          };
        }
        visiter(enfant);
        return enfant;
      });
    };
    visiter(arbre);
  };
}
