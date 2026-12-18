import { TOTP } from 'otpauth';
import { empreinte } from './securite.mjs';

export function facteurs(env) {
  let valeurs;
  try { valeurs = JSON.parse(env.BENEX_TOTP_JSON || '{}'); }
  catch { throw new Error('Configuration TOTP invalide.'); }
  if (!valeurs || typeof valeurs !== 'object' || Array.isArray(valeurs)) throw new Error('Format TOTP invalide.');
  const resultat = new Map();
  const vus = new Set();
  for (const [cle, valeur] of Object.entries(valeurs)) {
    const adresse = cle.trim().toLowerCase();
    if (!adresse.includes('@') || typeof valeur !== 'string' || !/^[A-Z2-7]{32}$/.test(valeur) ||
        vus.has(valeur) || resultat.has(adresse)) throw new Error('TOTP exige une clé Base32 distincte de 160 bits par compte.');
    resultat.set(adresse, new TOTP({ secret: valeur, digits: 6, period: 30 }));
    vus.add(valeur);
  }
  return resultat;
}

export function consommerCode(base, facteur, uid, code, timestamp = Date.now()) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return false;
  const delta = facteur.validate({ token: code, timestamp, window: 1 });
  if (delta === null) return false;
  const periode = Math.floor(timestamp / 30000) + delta;
  const cle = empreinte('totp:' + uid + ':' + periode);
  return base.run("INSERT OR IGNORE INTO jetons (empreinte, utilisateur_id, type, expire_le, utilise) VALUES (?, ?, 'totp', ?, 1)",
    cle, uid, (periode + 2) * 30000).changes === 1;
}
