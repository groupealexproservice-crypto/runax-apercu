import { describe, expect, it } from 'vitest';
import { NUTRIMENTS } from '@/lib/domain/nutrition-declaree';
import {
  ALIMENTS_MAX,
  ecrireListe,
  lireListe,
  LISTE_OCTETS_MAX,
  NOM_ALIMENT_MAX,
  type AlimentSaisi,
} from '@/lib/domain/nutrition-fichier';

/** Liste d'étiquettes gardée sur l'appareil : ce qui est écrit se relit à l'identique, et rien n'est repris à moitié. */
const aliment = (champs: Partial<AlimentSaisi> = {}): AlimentSaisi => ({
  nom: 'Gel fictif',
  quantite: '40',
  unite: 'g',
  base: '100',
  ...champs,
  valeurs: { ...Object.fromEntries(NUTRIMENTS.map((n) => [n, ''])), ...champs.valeurs },
});
const LANGUES = ['fr', 'en'] as const;

describe('écrire puis relire', () => {
  const liste = [
    aliment({ valeurs: { glucides: '60,5', sodium: '0' } }),
    aliment({ nom: 'Boisson; "maison", citron', quantite: '500.25', unite: 'mL', base: '250' }),
    aliment({ nom: '=SOMME(A1:A9)', quantite: '-5', valeurs: { sucres: '+1', fibres: '@x' } }),
    aliment({ nom: "'Barre' du matin", quantite: '', valeurs: { proteines: 'beaucoup' } }),
    aliment({ nom: '', quantite: '10' }),
  ];

  it.each(LANGUES)('en %s, rend chaque champ tel que tapé : ni zéro ajouté, ni valeur corrigée', (langue) => {
    expect(lireListe(ecrireListe(liste, langue))).toEqual({ ok: true, aliments: liste });
  });

  it('un fichier français a des points-virgules, un anglais des virgules, et dix colonnes chacun', () => {
    const [francais = '', anglais = ''] = LANGUES.map((langue) => ecrireListe([aliment()], langue));
    expect(francais).toBe(
      '\ufeffAliment ou boisson;Quantité prise;Unité;Valeurs pour;Glucides (g);Sucres (g);Protéines (g);Lipides (g);Fibres (g);Sodium (mg)\r\nGel fictif;40;g;100;;;;;;\r\n',
    );
    expect(anglais.split('\r\n').map((ligne) => (ligne ? ligne.split(',').length : 0))).toEqual([10, 10, 0]);
  });

  it('aucune cellule ne peut passer pour une formule dans un tableur', () => {
    for (const langue of LANGUES) {
      const cellules = ecrireListe(liste, langue)
        .replace('\ufeff', '')
        .split(/[;,\r\n]+/);
      expect(cellules.filter((c) => /^"?[=+\-@]/.test(c))).toEqual([]);
    }
  });

  it('un aliment dont rien n’est écrit n’est pas gardé', () => {
    const vide = aliment({ nom: '  ', quantite: '' });
    expect(lireListe(ecrireListe([vide, aliment(), vide], 'fr'))).toEqual({ ok: true, aliments: [aliment()] });
    expect(lireListe(ecrireListe([vide], 'fr'))).toEqual({ ok: false, raison: 'vide' });
  });
});

describe('relire', () => {
  const texte = ecrireListe([aliment({ valeurs: { glucides: '60,5' } })], 'fr');

  it('accepte ce qu’un tableur réécrit : tout entre guillemets, sans marque de début, en colonnes ou avec une ligne vide', () => {
    const attendu = { ok: true, aliments: [aliment({ valeurs: { glucides: '60,5' } })] };
    const lignes = texte.replace('\ufeff', '').trimEnd().split('\r\n');
    const guillemets = lignes.map((l) =>
      l
        .split(';')
        .map((c) => `"${c}"`)
        .join(';'),
    );
    expect(lireListe(guillemets.join('\n'))).toEqual(attendu);
    expect(lireListe(texte.replaceAll(';', '\t'))).toEqual(attendu);
    expect(lireListe(`${texte}\r\n;;;;;;;;;\r\n`)).toEqual(attendu);
  });

  it('refuse tout le fichier à la première cellule inattendue', () => {
    const refus = { ok: false, raison: 'illisible' };
    const entete = texte.split('\r\n')[0] ?? '';
    const avec = (ligne: string) => lireListe(`${texte}${ligne}\r\n`);
    for (const contenu of ['', 'a;b\n1;2', '{"aliments":[]}', '\u0000PNG', entete.slice(0, -3), `x${entete}`]) {
      expect(lireListe(contenu), JSON.stringify(contenu.slice(0, 20))).toEqual(refus);
    }
    expect(avec('Gel;40;g;100;;;;;')).toEqual(refus);
    expect(avec('Gel;40;g;100;;;;;;;')).toEqual(refus);
    expect(avec('Gel;40;kg;100;;;;;;')).toEqual(refus);
    expect(avec(`${'x'.repeat(NOM_ALIMENT_MAX + 1)};40;g;100;;;;;;`)).toEqual(refus);
    expect(avec(`Gel;${'9'.repeat(21)};g;100;;;;;;`)).toEqual(refus);
    expect(avec('"Gel jamais fermé;40;g;100;;;;;;')).toEqual(refus);
    expect(avec(`${'x'.repeat(NOM_ALIMENT_MAX)};40;g;100;;;;;;`)).toMatchObject({ ok: true });
  });

  it('vingt aliments au plus, et la plus longue liste possible tient dans la taille permise', () => {
    const long = aliment({
      nom: '"'.repeat(NOM_ALIMENT_MAX),
      quantite: '9'.repeat(20),
      base: '9'.repeat(20),
      valeurs: Object.fromEntries(NUTRIMENTS.map((n) => [n, '9'.repeat(20)])),
    });
    const pleine = ecrireListe(Array(ALIMENTS_MAX).fill(long), 'fr');
    expect(new TextEncoder().encode(pleine).length).toBeLessThan(LISTE_OCTETS_MAX);
    expect(lireListe(pleine)).toMatchObject({ ok: true });
    expect(lireListe(ecrireListe(Array(ALIMENTS_MAX + 1).fill(long), 'fr'))).toEqual({ ok: false, raison: 'trop' });
  });
});
