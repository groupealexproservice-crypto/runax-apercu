/**
 * Remplace chaque marque « {nom} » d'un texte par sa valeur. Une marque sans valeur reste telle quelle : un oubli se
 * voit sur la page et dans les tests. Module pur, utilisable par le serveur et le navigateur.
 */
export function remplir(texte: string, valeurs: Readonly<Record<string, string | number>>): string {
  return texte.replace(/\{(\w+)\}/g, (marque, nom: string) => {
    const valeur = valeurs[nom];
    return valeur === undefined ? marque : String(valeur);
  });
}
