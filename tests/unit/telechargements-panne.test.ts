/** Un téléchargement pendant une panne du stockage : une page qui se lit, dans la bonne langue, et rien d'autre n'est caché. */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { textesPannes } from '@/lib/i18n/textes/pannes';
import { ErreurConnexionPostgres } from '@/lib/serveur/erreurs';

const etat = vi.hoisted(() => ({ langue: 'fr' as 'fr' | 'en', erreur: null as unknown }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => etat.langue }));
vi.mock('@/lib/serveur/vue', () => ({
  usagerConnecte: async () => Promise.reject(etat.erreur),
  exigerUsager: async () => Promise.reject(etat.erreur),
}));

const { GET: json } = await import('@/app/mon-espace/export/route');
const { GET: lisible } = await import('@/app/mon-espace/export/lisible/route');
const { GET: carriere } = await import('@/app/mon-espace/carriere/document/route');
const { GET: rapport } = await import('@/app/mon-espace/performance/rapports/[id]/export/route');

const adresse = (langue: string) => new Request(`https://runax.example.test/mon-espace/export/lisible?lang=${langue}`);
const TELECHARGEMENTS: readonly [string, () => Promise<Response>, readonly ('fr' | 'en')[] | null][] = [
  ['données en JSON, une adresse pour les deux langues', () => json(), ['fr', 'en']],
  ['données lisibles', () => lisible(adresse(etat.langue)), null],
  ['passeport de carrière', () => carriere(), null],
  ['chiffres d’un rapport', () => rapport(adresse('fr'), { params: Promise.resolve({ id: 'rapport-fictif' }) }), null],
];

describe('téléchargements pendant une panne', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  it.each(TELECHARGEMENTS)('%s : la page dit quoi faire, sans rien de la personne', async (_nom, demander, langues) => {
    for (const langue of ['fr', 'en'] as const) {
      Object.assign(etat, { langue, erreur: new ErreurConnexionPostgres(new Error('connexion fictive coupée')) });
      const reponse = await demander();
      expect(reponse.status).toBe(503);
      expect(reponse.headers.get('Content-Disposition')).toBeNull();
      expect(reponse.headers.get('Cache-Control')).toBe('no-store');
      expect(reponse.headers.get('Retry-After')).toBe('120');
      const corps = await reponse.text();
      const attendues = langues ?? [langue];
      for (const l of ['fr', 'en'] as const) {
        const { titre, texte } = textesPannes[l].telechargement;
        for (const passage of [titre, texte])
          expect(corps.includes(passage), `${l} dans ${langue}`).toBe(attendues.includes(l));
      }
      expect(corps).not.toContain('connexion fictive');
    }
    expect(console.error).toHaveBeenCalled();
  });

  it.each(TELECHARGEMENTS)('%s : une redirection ou un défaut du code gardent leur chemin', async (_nom, demander) => {
    for (const erreur of [new Error('NEXT_REDIRECT'), new TypeError('défaut fictif')]) {
      etat.erreur = erreur;
      await expect(demander()).rejects.toBe(erreur);
    }
  });

  it('aucune adresse de téléchargement de l’espace membre n’échappe à cette règle', () => {
    const racine = path.resolve('app/mon-espace');
    const adresses = readdirSync(racine, { recursive: true, encoding: 'utf8' }).filter((f) =>
      /(^|\/)route\.ts$/.test(f),
    );
    expect(adresses).toHaveLength(TELECHARGEMENTS.length);
    for (const fichier of adresses)
      expect(readFileSync(path.join(racine, fichier), 'utf8')).toContain('telechargementSousPanne(');
  });
});
