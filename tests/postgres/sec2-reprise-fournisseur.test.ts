/**
 * Contre-lecture de SEC-P0-B : la base que le fournisseur rend à un instant passé n'a aucune marque. Elle se met en
 * quarantaine sans qu'une ligne change, et la commande ne peut pas fermer par erreur la base en service.
 */
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { mettreEnQuarantaine } from '@/lib/serveur/sauvegarde/mise-en-quarantaine';
import { etatReprisePostgres, marquerReprisePostgres } from '@/lib/serveur/sauvegarde/quarantaine-postgres';
import { decrireSiPostgres } from './aide';
import { Atelier, avecClient, empreinte, ouvrir, reprise, urlVers, type BaseJetable } from './sec2-aide-reprise';

const etat = (base: BaseJetable) => avecClient(base.url, etatReprisePostgres);

decrireSiPostgres('SEC-P0-B, contre-lecture : base rendue par le fournisseur', () => {
  const modeles = new Atelier();
  const atelier = new Atelier();
  let modele: BaseJetable;
  beforeAll(async () => {
    modele = await modeles.baseEnService();
  }, 120_000);
  afterEach(() => atelier.fermer());
  afterAll(() => modeles.fermer());

  const mettre = (base: BaseJetable, options: { essai?: boolean; urlEnService?: string } = {}) =>
    mettreEnQuarantaine({ url: base.url, baseConfirmee: base.nom, essai: false, ...options });

  it('simule d’abord, puis ferme la base au serveur sans changer une ligne ; la reprise peut commencer', async () => {
    const rendue = await atelier.cloner(modele);
    const avant = await empreinte(rendue.url);
    const commande = ['mettre-en-quarantaine', '--base', rendue.nom];
    expect(reprise(rendue.url, ...commande)).toMatchObject({
      code: 0,
      sortie: expect.stringContaining('Essai, rien n’est écrit'),
    });
    expect(await etat(rendue)).toBeNull();

    expect(reprise(rendue.url, ...commande, '--appliquer')).toMatchObject({
      code: 0,
      sortie: expect.stringContaining('aucune donnée modifiée'),
    });
    expect(await empreinte(rendue.url)).toBe(avant);
    expect(await ouvrir(rendue.url)).toEqual({ lecture: 'quarantaine', ecriture: 'quarantaine' });
    expect(reprise(rendue.url, 'fermer-acces', '--base', rendue.nom).code).toBe(0);
    expect(await mettre(rendue)).toMatchObject({ dejaFait: true });
  }, 60_000);

  it('refuse une base mal nommée, ouverte par un autre client, ou qui est celle du serveur sous une autre adresse', async () => {
    const base = await atelier.cloner(modele);
    await expect(mettre({ ...base, nom: modele.nom })).rejects.toThrow('La connexion désigne la base');
    await avecClient(base.url, async () => {
      await expect(mettre(base)).rejects.toThrow('1 autre(s) connexion(s) ouverte(s)');
      await expect(mettre(base, { essai: true })).rejects.toThrow('1 autre(s) connexion(s) ouverte(s)');
    });
    await expect(mettre(base, { urlEnService: urlVers(base.nom, '127.0.0.1') })).rejects.toThrow(
      'est celle de RUNAX_DATABASE_URL',
    );
    expect(await etat(base)).toBeNull();
    expect(await ouvrir(base.url)).toEqual({ lecture: '12 compte(s)', ecriture: '12 compte(s)' });
    // Une autre base du même serveur n'empêche rien.
    expect(await mettre(base, { urlEnService: modele.url })).toMatchObject({ dejaFait: false });
  }, 60_000);

  it('refuse une base sans données de la plateforme', async () => {
    const vide = await atelier.baseVierge();
    await expect(mettre(vide)).rejects.toThrow('aucune donnée de la plateforme');
    expect(await etat(vide)).toBeNull();
  });

  it('interrompue, elle se reprend sur le même contenu ; une autre restauration interrompue reste refusée', async () => {
    const base = await atelier.cloner(modele);
    const { sha256 } = await mettre(base, { essai: true });
    await avecClient(base.url, (client) => marquerReprisePostgres(client, base.nom, 'restauration', sha256));
    expect(await mettre(base)).toEqual({ sha256, dejaFait: false });
    expect(await etat(base)).toEqual({ etape: 'integrite', sha256 });

    const autre = await atelier.cloner(modele);
    await avecClient(autre.url, (client) => marquerReprisePostgres(client, autre.nom, 'restauration', 'd'.repeat(64)));
    await expect(mettre(autre)).rejects.toThrow('incomplète ou d’un autre contenu');
    expect(await etat(autre)).toMatchObject({ etape: 'restauration' });
  }, 60_000);
});
