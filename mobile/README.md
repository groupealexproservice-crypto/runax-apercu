# RUNAX mobile (squelette)

Squelette Expo / React Native pour iOS et Android. Aucune soumission aux magasins. Aucun compte développeur.

Le serveur actuel (base `40e88079`) n’expose pas encore l’API mobile à jetons. Le client appelle le contrat demandé à GROK-01 et affiche un état honnête si ces adresses répondent 404.

## Commandes

```bash
cd mobile
npm install
npm run qualite
npx expo start
```

`EXPO_PUBLIC_RUNAX_API_URL` peut pointer vers une recette. Sans cette variable, le client vise `https://runax.ca`. Au 2 janvier 2027, cette recette répond 401 (aperçu privé) : le client affiche alors un échec honnête, sans données inventées.

Pour un bundle web de contrôle : `npx expo export --platform web --output-dir dist`.

Les jetons vont dans le trousseau (`expo-secure-store`), jamais dans AsyncStorage.
