import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  CLE_TEMOINS,
  DUREE_CHOIX_MOIS,
  finDuChoix,
  lireChoixTemoins,
  mesureAutorisee,
  nouveauChoix,
  SCRIPT_BANDEAU,
  VERSION_TEMOINS,
} from '@/lib/domain/temoins';

const MAINTENANT = new Date('2026-12-13T12:00:00.000Z');

describe('choix de témoins', () => {
  it('garde la valeur, la version du bandeau et la date', () => {
    const choix = nouveauChoix('refuse', MAINTENANT);
    expect(choix).toEqual({ choix: 'refuse', version: VERSION_TEMOINS, date: '2026-12-13T12:00:00.000Z' });
    expect(lireChoixTemoins(JSON.stringify(choix), MAINTENANT)).toEqual(choix);
  });

  it(`redemande après ${DUREE_CHOIX_MOIS} mois, au jour près`, () => {
    const brut = JSON.stringify(nouveauChoix('accepte', MAINTENANT));
    expect(lireChoixTemoins(brut, new Date('2027-06-13T11:59:59.000Z'))).not.toBeNull();
    expect(lireChoixTemoins(brut, new Date('2027-06-13T12:00:00.000Z'))).toBeNull();
    // Fin de mois : un choix du 31 août échoit le dernier jour de février.
    expect(finDuChoix(new Date('2026-08-31T08:00:00.000Z')).toISOString()).toBe('2027-02-28T08:00:00.000Z');
  });

  it('redemande sans choix, pour un ancien choix sans date, une autre version ou une date future', () => {
    expect(lireChoixTemoins(null, MAINTENANT)).toBeNull();
    expect(lireChoixTemoins('accepte', MAINTENANT)).toBeNull();
    expect(lireChoixTemoins('{"choix":"accepte"}', MAINTENANT)).toBeNull();
    expect(lireChoixTemoins('[]', MAINTENANT)).toBeNull();
    expect(lireChoixTemoins('null', MAINTENANT)).toBeNull();
    const autreVersion = { ...nouveauChoix('accepte', MAINTENANT), version: '2026-01-01' };
    expect(lireChoixTemoins(JSON.stringify(autreVersion), MAINTENANT)).toBeNull();
    const futur = nouveauChoix('accepte', new Date('2026-12-14T12:00:00.000Z'));
    expect(lireChoixTemoins(JSON.stringify(futur), MAINTENANT)).toBeNull();
    const inconnu = { ...nouveauChoix('accepte', MAINTENANT), choix: 'peut-etre' };
    expect(lireChoixTemoins(JSON.stringify(inconnu), MAINTENANT)).toBeNull();
  });

  it('un outil de mesure ne se charge qu’avec un accord valable', () => {
    expect(mesureAutorisee(nouveauChoix('accepte', MAINTENANT))).toBe(true);
    expect(mesureAutorisee(nouveauChoix('refuse', MAINTENANT))).toBe(false);
    expect(mesureAutorisee(null)).toBe(false);
  });
});

describe('script du bandeau, exécuté pendant la lecture de la page', () => {
  interface Bandeau {
    hidden: boolean;
    onclick?: (evenement: { target: { closest: () => { value: string } | null } }) => void;
  }

  /** Exécute le script tel quel, avec un bandeau masqué par le serveur et le stockage donné. */
  function lirePage(stockage: Pick<Storage, 'getItem' | 'setItem'>) {
    const bandeau: Bandeau = { hidden: true };
    const documentElement = { dataset: {} as Record<string, string> };
    const document = {
      documentElement,
      querySelector: (selecteur: string) => (selecteur === '.cookie' ? bandeau : null),
    };
    vm.runInNewContext(SCRIPT_BANDEAU, { document, localStorage: stockage });
    const cliquer = (valeur: string | null) =>
      bandeau.onclick?.({ target: { closest: () => (valeur === null ? null : { value: valeur }) } });
    return { bandeau, page: documentElement.dataset, cliquer };
  }

  function stockageDe(entrees: Map<string, string>): Pick<Storage, 'getItem' | 'setItem'> {
    return {
      getItem: (cle) => entrees.get(cle) ?? null,
      setItem: (cle, valeur) => void entrees.set(cle, valeur),
    };
  }

  it('montre le bandeau à la première visite et garde un choix que l’application reconnaît', () => {
    for (const valeur of ['accepte', 'refuse'] as const) {
      const entrees = new Map<string, string>();
      const { bandeau, page, cliquer } = lirePage(stockageDe(entrees));
      expect(bandeau.hidden).toBe(false);
      // Un clic à côté des boutons ne décide rien.
      cliquer(null);
      expect(bandeau.hidden).toBe(false);
      expect(entrees.size).toBe(0);
      cliquer(valeur);
      expect(bandeau.hidden).toBe(true);
      expect([...entrees.keys()]).toEqual([CLE_TEMOINS]);
      const brut = entrees.get(CLE_TEMOINS)!;
      const lu = lireChoixTemoins(brut, new Date());
      expect(lu?.choix).toBe(valeur);
      // Même forme, champs compris, que le choix gardé par l'application.
      expect(JSON.parse(brut)).toEqual(nouveauChoix(valeur, new Date(lu!.date)));
      expect(page).toEqual({});
    }
  });

  it('laisse le bandeau masqué dès qu’un choix est gardé, même échu : l’application juge', () => {
    const echu = JSON.stringify(nouveauChoix('refuse', new Date('2020-01-01T00:00:00.000Z')));
    for (const garde of [echu, 'refuse', '']) {
      const { bandeau } = lirePage(stockageDe(new Map([[CLE_TEMOINS, garde]])));
      expect(bandeau).toEqual({ hidden: true });
    }
  });

  it('stockage refusé : demande, puis garde le choix pour la page seulement', () => {
    const refus = () => {
      throw new Error('stockage refusé');
    };
    const { bandeau, page, cliquer } = lirePage({ getItem: refus, setItem: refus });
    expect(bandeau.hidden).toBe(false);
    cliquer('refuse');
    expect(bandeau.hidden).toBe(true);
    expect(page).toEqual({ temoins: 'refuse' });
  });

  it('ne peut pas fermer la balise qui le porte', () => {
    expect(SCRIPT_BANDEAU).not.toMatch(/<[/!]/);
  });
});
