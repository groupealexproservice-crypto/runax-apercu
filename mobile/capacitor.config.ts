/**
 * Enveloppe native prévue (Capacitor), non activée.
 *
 * Le site web reste la source unique : cette configuration décrit seulement comment une coquille iOS / Android
 * chargerait la même origine, sans dupliquer le serveur ni casser l'application installable du navigateur.
 * Aucun projet Xcode ou Gradle n'est généré tant que BENEX ATHLETIC n'autorise pas la publication en magasin.
 *
 * L'adresse n'est pas figée ici : elle vient de NEXT_PUBLIC_SITE_URL au moment de l'emballage.
 */
const adresse = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

const config = {
  appId: 'ca.runax.benexathletic',
  appName: 'BENEX ATHLETIC',
  webDir: 'out',
  server: {
    url: adresse,
    cleartext: adresse.startsWith('http://'),
    androidScheme: 'https',
  },
  ios: {
    contentInset: 'automatic',
    preferredContentMode: 'mobile',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
