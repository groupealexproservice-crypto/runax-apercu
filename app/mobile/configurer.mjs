// Applique les permissions documentées aux projets locaux générés par Capacitor.
// Sans origine explicite, aucune version de distribution n'est créée.
import { readFileSync, writeFileSync } from 'node:fs';
const lire = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const ecrire = (f, s) => writeFileSync(new URL(f, import.meta.url), s);
const domaine = process.env.BENEX_APP_ORIGIN;
if (domaine) {
  const u = new URL(domaine);
  if (u.protocol !== 'https:' || domaine !== u.origin || !u.hostname.includes('.') || /remplacer|\.invalid$|\.test$/i.test(u.hostname)) {
    throw new Error('BENEX_APP_ORIGIN doit être une origine HTTPS valide sans chemin.');
  }
  const config = JSON.parse(lire('capacitor.config.json'));
  config.server.url = domaine;
  ecrire('capacitor.config.json', JSON.stringify(config, null, 2) + '\n');
} else if (process.env.NODE_ENV === 'production') {
  throw new Error('BENEX_APP_ORIGIN requis pour la distribution.');
}
const android = 'android/app/src/main/AndroidManifest.xml';
const ios = 'ios/App/App/Info.plist';
let xml = lire(android);
let plist = lire(ios);
if (!xml.includes('xmlns:tools=')) xml = xml.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ');
for (const permission of lire('permissions-android.xml.txt').match(/<uses-permission [^>]+\/>/g)) {
  const nom = permission.match(/android:name="([^"]+)"/)[1];
  if (!xml.includes('android:name="' + nom + '"')) xml = xml.replace('</manifest>', '    ' + permission + '\n</manifest>');
}
const iosPermissions = lire('permissions-ios.plist.txt').replace(/<!--[\s\S]*?-->/g, '');
for (const [bloc, cle] of iosPermissions.matchAll(/<key>([^<]+)<\/key>\s*(?:<string>[^<]*<\/string>|<array>[\s\S]*?<\/array>)/g)) {
  if (!plist.includes('<key>' + cle + '</key>')) plist = plist.replace(/<\/dict>\s*<\/plist>/, bloc + '\n</dict>\n</plist>');
}
ecrire(android, xml);
ecrire(ios, plist);
console.log('Permissions natives appliquées. Vérifier les capacités et signer sur les appareils cibles.');
