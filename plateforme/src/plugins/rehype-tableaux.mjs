/**
 * Enveloppe chaque tableau Markdown dans une région défilable au clavier,
 * pour éviter tout débordement horizontal sur les petits écrans.
 */
export default function rehypeTableaux() {
  return (arbre) => {
    const visiter = (noeud) => {
      if (!noeud.children) return;
      noeud.children = noeud.children.map((enfant) => {
        if (enfant.type === 'element' && enfant.tagName === 'table') {
          return {
            type: 'element',
            tagName: 'div',
            properties: {
              className: ['tableau'],
              tabIndex: 0,
              role: 'region',
              ariaLabel: 'Tableau',
            },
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
