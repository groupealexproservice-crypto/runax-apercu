import { expect, test } from '@playwright/test';
import { ADRESSES_BOUTIQUE } from '../../lib/domain/adresses-boutique';

/** Liens déjà partagés vers l'ancienne boutique de runax.ca, demandés au vrai serveur sans suivre les redirections. */
test('un ancien lien de la boutique ouvre sa page en français, en une redirection, ou répond 404 ici', async ({
  request,
}) => {
  const demander = async (adresse: string) => {
    const reponse = await request.get(adresse, { maxRedirects: 0 });
    return { statut: reponse.status(), vers: reponse.headers()['location'] ?? null, page: await reponse.text() };
  };
  for (const [ancienne, page] of Object.entries(ADRESSES_BOUTIQUE)) {
    const reponse = await demander(ancienne);
    expect({ ancienne, statut: reponse.statut, vers: reponse.vers }).toEqual({
      ancienne,
      statut: page === null ? 404 : 308,
      vers: page,
    });
    const affichee = page === null ? reponse : await demander(page);
    if (page !== null) expect({ page, statut: affichee.statut }).toEqual({ page, statut: 200 });
    if (page !== null) expect(affichee.page, page).toContain('<html lang="fr-CA"');
  }
});
