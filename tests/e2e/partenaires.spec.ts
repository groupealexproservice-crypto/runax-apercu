import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { refuserTemoins, verifierAccessibilite } from './controles';
import { confirmerAdresseMembre, ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Partenaires (docs/partenaires.md) de bout en bout, sur ordinateur et sur téléphone : une marque écrit à l'équipe, signe,
 * confirme ce qu'elle offre ; une personne lit son code ; l'équipe lance un tirage d'essai ; l'accord se termine. Marque,
 * lot et code fictifs. Le tirage avec des personnes, qui demande une semaine passée à courir, est essayé par
 * tests/partages/concours-serveur.ts sur les deux stockages.
 */
const statut = (page: Page, texte: string) => page.getByRole('status').filter({ hasText: texte });
const volet = (page: Page, titre: string) =>
  page.locator('details', { has: page.locator('summary', { hasText: titre }) });

/** Challenge publié par l'équipe, commencé il y a trois semaines : ses premières semaines sont closes. Renvoie sa fiche. */
async function publierChallenge(admin: Page, adresse: string, titre: string): Promise<string> {
  const debut = ajouterJoursIso(dateDuJour(new Date()), -21);
  await admin.goto('/administration/challenges/nouveau');
  await admin.getByLabel('Adresse de la page').fill(adresse);
  await admin.getByLabel('Premier jour').fill(debut);
  await admin.getByLabel('Dernier jour').fill(ajouterJoursIso(debut, 41));
  for (const [langue, nom] of [
    ['français', titre],
    ['anglais', `Test in English, ${titre}`],
  ] as const) {
    await admin.getByLabel(`Titre en ${langue}`).fill(nom);
    await admin.getByLabel(`Accroche en ${langue}`).fill('Test.');
    await admin.getByLabel(`Description en ${langue}`).fill('Test.');
  }
  await admin.getByRole('button', { name: 'Créer le brouillon' }).click();
  await expect(admin).toHaveURL(/\?avis=cree$/);
  await admin.getByText('Publier le challenge', { exact: true }).click();
  await admin.getByRole('button', { name: 'Publier maintenant' }).click();
  await expect(statut(admin, 'Challenge publié')).toBeVisible();
  return new URL(admin.url()).pathname;
}

test('une marque écrit à l’équipe, signe et confirme ; une personne lit son code ; un essai de tirage ; puis l’accord finit', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(300_000);
  const suffixe = randomBytes(3).toString('hex');
  const marque = `Marque de test ${suffixe}`;
  const titre = `Challenge soutenu ${suffixe}`;
  const adresse = `/challenges/soutenu-${suffixe}`;
  const code = `TEST-${suffixe.toUpperCase()}`;
  const offre = `Livraison de test ${suffixe}`;
  const lot = `Gourde de test ${suffixe}`;
  const aujourdhui = dateDuJour(new Date());
  const courrielEquipe = `admin-partenaires-${testInfo.project.name}-r${testInfo.retry}@example.test`;

  const visite = await browser.newContext({
    ...testInfo.project.use,
    extraHTTPHeaders: { 'x-forwarded-for': `203.0.113.${10 + (randomBytes(1).readUInt8(0) % 200)}` },
  });
  const visiteur = await visite.newPage();
  const equipe = await ouvrirMembre(browser, testInfo, 'equipe', {}, courrielEquipe);
  const contact = await ouvrirMembre(browser, testInfo, 'marque');
  const coureur = await ouvrirMembre(browser, testInfo, 'soutenu');
  const admin = equipe.page;
  /** Page du challenge telle que le serveur l'envoie : ce que l'écran cacherait s'y lirait quand même. */
  const recu = async (page: Page) => (await page.request.get(adresse)).text();
  try {
    // 1. Une demande incomplète est refusée champ par champ, sans rien perdre ; complète, elle part.
    await visiteur.goto('/partenaires');
    await refuserTemoins(visiteur);
    await expect(visiteur.getByRole('heading', { name: 'Soutenir un challenge', level: 1 })).toBeVisible();
    await verifierAccessibilite(visiteur);
    await visiteur.getByRole('link', { name: 'Écrire à l’équipe' }).click();
    const courriel = visiteur.getByLabel('Adresse courriel');
    const idee = visiteur.getByLabel('Votre idée');
    const accord = visiteur.getByRole('checkbox', { name: /^J’accepte/ });
    await visiteur.getByLabel('Entreprise ou marque').fill(marque);
    await visiteur.getByLabel('Votre nom').fill('Personne de test');
    await courriel.fill('adresse-incomplete');
    await idee.fill('Offrir une gourde de test à une personne du challenge, à Montréal.');
    await expect(accord).not.toBeChecked();
    await visiteur.getByRole('button', { name: 'Envoyer la demande' }).click();
    await expect(courriel).toHaveAccessibleDescription(/Écrivez une adresse courriel complète\./);
    await expect(accord).toHaveAttribute('aria-invalid', 'true');
    await expect(visiteur.getByLabel('Entreprise ou marque')).toHaveValue(marque);
    await expect(idee).toHaveValue(/^Offrir une gourde/);
    await verifierAccessibilite(visiteur);
    await courriel.fill(`marque-${suffixe}@example.test`);
    await accord.check();
    await visiteur.getByRole('button', { name: 'Envoyer la demande' }).click();
    await expect(statut(visiteur, 'Votre demande est enregistrée.')).toBeVisible();
    await expect(accord).not.toBeChecked();
    await verifierAccessibilite(visiteur);

    // 2. L'équipe seule la lit. Traitée, puis effacée en deux gestes.
    expect((await admin.goto('/administration/partenaires'))?.status()).toBe(404);
    await confirmerAdresseMembre(admin, equipe.pseudo, courrielEquipe);
    await admin.goto('/administration/partenaires');
    const demande = admin.getByRole('listitem').filter({ hasText: `marque-${suffixe}@example.test` });
    await expect(demande).toContainText('Offrir une gourde de test');
    await verifierAccessibilite(admin);
    await demande.getByRole('button', { name: `Marquer comme traitée (${marque})` }).click();
    await expect(statut(admin, 'Demande marquée comme traitée.')).toBeVisible();
    await demande.getByText('Supprimer', { exact: true }).click();
    await verifierAccessibilite(admin);
    await demande.getByRole('button', { name: 'Supprimer la demande' }).click();
    await expect(statut(admin, 'Demande supprimée.')).toBeVisible();
    await expect(demande).toHaveCount(0);

    // 3. Une fiche : l'adresse sans https est refusée. Rien n'est public avant l'accord, dont la date ne peut être à venir.
    const ficheDuChallenge = await publierChallenge(admin, adresse.slice('/challenges/'.length), titre);
    await admin.goto('/administration/partenaires');
    await admin.getByLabel('Nom de la marque').fill(marque);
    await admin.getByLabel('Site', { exact: true }).fill('http://marque.example.test');
    await admin.getByLabel('Présentation en français').fill('Présentation de test.');
    await admin.getByLabel('Présentation en anglais').fill('Test introduction.');
    await admin.getByRole('button', { name: 'Créer la fiche' }).click();
    await expect(admin.getByLabel('Site', { exact: true })).toHaveAttribute('aria-invalid', 'true');
    await expect(admin.getByLabel('Nom de la marque')).toHaveValue(marque);
    await admin.getByLabel('Site', { exact: true }).fill('https://marque.example.test');
    await admin.getByRole('button', { name: 'Créer la fiche' }).click();
    await expect(admin).toHaveURL(/\/administration\/partenaires\/[0-9a-f-]{36}\?avis=creee$/);
    const fiche = new URL(admin.url()).pathname;
    await expect(admin.getByText('Un accès s’ouvre après un accord signé.')).toBeVisible();
    await verifierAccessibilite(admin);
    await admin.getByLabel('Date de signature').fill(ajouterJoursIso(aujourdhui, 1));
    await admin.getByLabel('Référence du document').fill('Accord de test, dossier 1');
    await admin.getByRole('button', { name: 'Noter l’accord signé' }).click();
    await expect(admin.getByLabel('Date de signature')).toHaveAttribute('aria-invalid', 'true');
    await expect(admin.getByLabel('Référence du document')).toHaveValue('Accord de test, dossier 1');
    await admin.getByLabel('Date de signature').fill(aujourdhui);
    await admin.getByRole('button', { name: 'Noter l’accord signé' }).click();
    await expect(statut(admin, 'Accord noté.')).toBeVisible();

    // 4. L'espace ne s'ouvre qu'à un compte dont l'adresse est confirmée. Avant, il dit comment devenir partenaire.
    await contact.page.goto('/mon-espace/partenaire');
    await expect(contact.page.getByText('Aucune marque n’est ouverte à votre compte.')).toBeVisible();
    await verifierAccessibilite(contact.page);
    const pseudo = admin.getByLabel('Ouvrir l’accès à un compte');
    await pseudo.fill(contact.pseudo);
    await admin.getByRole('button', { name: 'Ouvrir l’accès' }).click();
    await expect(admin.getByText('Ce compte n’a pas confirmé son adresse courriel.')).toBeVisible();
    await expect(pseudo).toHaveValue(contact.pseudo);
    await confirmerAdresseMembre(contact.page, contact.pseudo);
    await admin.getByRole('button', { name: 'Ouvrir l’accès' }).click();
    await expect(statut(admin, 'Accès ouvert')).toBeVisible();

    // 5. Relier le challenge, écrire ses textes, puis approuver. Un lot et un code, à confirmer par la marque.
    await admin.getByLabel('Relier un challenge').selectOption({ label: titre });
    await admin.getByRole('button', { name: 'Relier ce challenge' }).click();
    const partenariat = admin.getByRole('region', { name: titre, exact: true });
    await expect(partenariat.getByText('Avant d’approuver, il manque texte français et texte anglais.')).toBeVisible();
    await partenariat.getByLabel('Texte de la page du challenge, en français').fill('Texte de test approuvé.');
    await partenariat.getByLabel('Texte de la page du challenge, en anglais').fill('Approved test text.');
    await partenariat.getByLabel('Ce qui est convenu').fill('Une gourde de test, remise à Montréal.');
    await partenariat.getByRole('button', { name: 'Enregistrer les textes' }).click();
    await partenariat.getByRole('button', { name: 'Approuver le partenariat' }).click();
    await expect(statut(admin, 'Partenariat approuvé')).toBeVisible();
    await partenariat.getByText('Ajouter un lot', { exact: true }).click();
    await partenariat.getByLabel('Nom du lot en français').fill(lot);
    await partenariat.getByLabel('Nom du lot en anglais').fill(`Test bottle ${suffixe}`);
    await partenariat.getByLabel('Valeur d’un lot, en dollars').fill('24,50');
    await partenariat.getByRole('button', { name: 'Ajouter le lot' }).click();
    await expect(statut(admin, 'Lot ajouté.')).toBeVisible();
    await partenariat.getByText('Ajouter un code', { exact: true }).click();
    await partenariat.getByLabel('Code', { exact: true }).fill(code);
    await partenariat.getByLabel('Ce qu’il donne, en français').fill(offre);
    await partenariat.getByLabel('Ce qu’il donne, en anglais').fill(`Test delivery ${suffixe}`);
    await partenariat.getByLabel('Conditions en français').fill('Conditions de test.');
    await partenariat.getByLabel('Conditions en anglais').fill('Test conditions.');
    await partenariat.getByLabel('Premier jour').fill(aujourdhui);
    await partenariat.getByLabel('Dernier jour').fill(ajouterJoursIso(aujourdhui, 10));
    await partenariat.getByRole('button', { name: 'Ajouter le code' }).click();
    await expect(statut(admin, 'Code ajouté.')).toBeVisible();
    await verifierAccessibilite(admin);

    // 6. La marque s'affiche, avec la mention commerciale. Ni son lot ni son code : rien n'est confirmé.
    await visiteur.goto(adresse);
    await expect(visiteur.getByRole('heading', { name: marque })).toBeVisible();
    await expect(visiteur.getByText('Texte de test approuvé.')).toBeVisible();
    await expect(visiteur.getByText('Partenariat commercial : la marque soutient ce challenge')).toBeVisible();
    await expect(visiteur.getByRole('link', { name: `Site de ${marque}` })).toHaveAttribute('rel', /\bsponsored\b/);
    for (const cache of [lot, offre, code]) expect(await recu(visiteur)).not.toContain(cache);
    await verifierAccessibilite(visiteur);

    // 7. La marque confirme depuis son espace, où une petite somme ne s'écrit pas.
    await contact.page.goto('/mon-espace');
    await contact.page.getByRole('link', { name: 'Ouvrir l’espace partenaire' }).click();
    await expect(contact.page).toHaveURL(/\/mon-espace\/partenaire$/);
    const espace = contact.page.getByRole('region', { name: titre, exact: true });
    await expect(espace.getByText('Moins de 5', { exact: true }).first()).toBeVisible();
    await expect(espace.getByText('Non mesurées', { exact: true })).toBeVisible();
    await expect(espace.getByText('Une gourde de test, remise à Montréal.')).toBeVisible();
    await espace.getByRole('button', { name: `Confirmer qu’il est disponible (${lot})` }).click();
    await expect(statut(contact.page, 'C’est confirmé : l’équipe le voit.')).toBeVisible();
    await espace.getByRole('button', { name: `Confirmer qu’il est disponible (${offre})` }).click();
    await expect(espace.getByRole('button', { name: `Retirer la confirmation (${offre})` })).toBeVisible();
    const utilisations = espace.getByLabel('Utilisations, d’après vos ventes');
    await utilisations.fill('3,5');
    await espace.getByRole('button', { name: `Enregistrer (${offre})` }).click();
    await expect(utilisations).toHaveAccessibleDescription(/Écrivez un nombre entier/);
    await utilisations.fill('3');
    await espace.getByRole('button', { name: `Enregistrer (${offre})` }).click();
    await expect(statut(contact.page, 'Nombre enregistré.')).toBeVisible();
    await verifierAccessibilite(contact.page);

    // 8. Une personne lit d'abord qu'un code existe, puis son code, seulement quand elle le demande.
    const { page } = coureur;
    await confirmerAdresseMembre(page, coureur.pseudo);
    await page.goto(adresse);
    await expect(page.getByText('Rejoignez le challenge pour lire ce code.')).toBeVisible();
    await page.getByRole('button', { name: 'Rejoindre le challenge' }).click();
    const lireCode = page.getByRole('button', { name: `Lire mon code (${offre})` });
    await expect(lireCode).toBeVisible();
    expect(await recu(page)).toContain(offre);
    expect(await recu(page)).not.toContain(code);
    await verifierAccessibilite(page);
    await lireCode.click();
    await expect(statut(page, 'Voici votre code.')).toBeVisible();
    await expect(page.getByLabel('Votre code')).toHaveValue(code);
    await verifierAccessibilite(page);
    expect(await recu(visiteur)).not.toContain(code);

    // 9. La marque ne reçoit ni le pseudo de cette personne, ni le nombre un ; l'équipe lit le nombre.
    const espaceRecu = await (await contact.page.request.get('/mon-espace/partenaire')).text();
    expect(espaceRecu).toContain(offre);
    expect(espaceRecu).not.toContain(coureur.pseudo);
    await contact.page.reload();
    await expect(espace.getByRole('listitem').filter({ hasText: code })).toContainText(/Codes lus\s*Moins de 5/);
    await admin.goto(fiche);
    await expect(partenariat.getByText('Lu par 1 personne. Utilisé 3 fois, d’après la marque.')).toBeVisible();
    expect((await contact.page.goto(fiche))?.status()).toBe(404);

    // 10. Aucun concours réel ne s'ouvre. Un essai se fait sur une semaine close, se refait, et ne donne rien.
    await partenariat.getByRole('link', { name: 'Règles et tirages de ce challenge' }).click();
    await expect(admin.getByRole('heading', { name: 'Lots et tirages', level: 1 })).toBeVisible();
    const concours = admin.getByRole('region', { name: 'Concours réel', exact: true });
    await expect(concours.getByText('le réglage RUNAX_CONCOURS_REELS du serveur')).toBeVisible();
    await expect(concours.getByText('l’avis juridique')).toBeVisible();
    await expect(admin.getByRole('button', { name: 'Ouvrir maintenant' })).toHaveCount(0);
    await verifierAccessibilite(admin);
    await volet(admin, 'Noter cette validation (Avis juridique)').locator('summary').click();
    const avis = admin.getByRole('listitem').filter({ has: admin.getByRole('heading', { name: 'Avis juridique' }) });
    await avis.getByLabel('Référence du document').fill('Avis de test, sans valeur');
    await avis.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(avis.getByText(/^Notée le .+ : Avis de test, sans valeur$/)).toBeVisible();
    await expect(concours.getByText('l’avis juridique')).toHaveCount(0);
    const regles = admin.getByRole('region', { name: 'Règles du tirage', exact: true });
    await regles.getByLabel('Jours laissés pour répondre').fill('99');
    const quebec = regles.getByRole('checkbox', { name: /Québec/ });
    await quebec.check();
    await regles.getByRole('button', { name: 'Enregistrer les règles' }).click();
    await expect(regles.getByLabel('Jours laissés pour répondre')).toHaveAttribute('aria-invalid', 'true');
    await expect(quebec).toBeChecked();
    await regles.getByLabel('Jours laissés pour répondre').fill('7');
    await regles.getByRole('button', { name: 'Enregistrer les règles' }).click();
    await expect(statut(admin, 'Règles enregistrées.')).toBeVisible();
    await verifierAccessibilite(admin);
    const semaine = admin.getByRole('region', { name: 'Semaine 1', exact: true });
    await semaine.getByRole('button', { name: 'Lancer un essai (Semaine 1)' }).click();
    await expect(statut(admin, 'Essai fait. Aucun lot n’est donné et personne n’est prévenu.')).toBeVisible();
    await expect(semaine.getByText('0 personne dans la liste.')).toBeVisible();
    await expect(semaine.getByText(`Il reste sans gagnant : 1 × ${lot}.`)).toBeVisible();
    await semaine.getByText('Preuve du tirage', { exact: true }).click();
    await semaine.getByRole('button', { name: 'Refaire et comparer' }).click();
    await expect(statut(admin, 'Même liste et mêmes personnes')).toBeVisible();
    await expect(admin.getByText('Tirer au sort pour de vrai')).toHaveCount(0);
    await verifierAccessibilite(admin);
    expect(await recu(visiteur)).not.toContain(lot);
    expect((await page.goto(`${ficheDuChallenge}/concours`))?.status()).toBe(404);

    // 11. En anglais, sur le second serveur. Avec le stockage JSON, il a ses propres données : la marque n'y est pas.
    if (process.env.RUNAX_STOCKAGE?.trim() === 'postgres') {
      const anglais = `http://localhost:${PORT_LANGUES_E2E}/en`;
      await page.goto(`${anglais}/partenaires`);
      await expect(page.getByRole('heading', { name: 'Support a challenge', level: 1 })).toBeVisible();
      const actuelle = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: marque }) });
      await expect(actuelle).toContainText('Test introduction.');
      await verifierAccessibilite(page);
      await actuelle.getByRole('link', { name: `Test in English, ${titre}` }).click();
      await expect(page.getByText('Approved test text.')).toBeVisible();
      await expect(page.getByLabel('Your code')).toHaveValue(code);
      await verifierAccessibilite(page);
      await contact.page.goto(`${anglais}/mon-espace/partenaire`);
      await expect(contact.page.getByRole('heading', { name: 'Partner space', level: 1 })).toBeVisible();
      await verifierAccessibilite(contact.page);
    }

    // 12. La fin de l'accord retire la marque de partout et ferme son espace ; la fiche de l'équipe garde tout.
    await admin.goto(fiche);
    await admin.getByText('Terminer l’accord', { exact: true }).click();
    await verifierAccessibilite(admin);
    await admin.getByRole('button', { name: 'Terminer maintenant' }).click();
    await expect(statut(admin, 'Accord terminé : la marque a quitté les pages publiques')).toBeVisible();
    await expect(partenariat.getByText(lot, { exact: true })).toBeVisible();
    await verifierAccessibilite(admin);
    for (const cache of [marque, offre, code]) expect(await recu(coureur.page)).not.toContain(cache);
    await contact.page.goto('/mon-espace/partenaire');
    await expect(contact.page.getByText('Aucune marque n’est ouverte à votre compte.')).toBeVisible();
  } finally {
    await Promise.all([visite, equipe.contexte, contact.contexte, coureur.contexte].map((ouvert) => ouvert.close()));
  }
});
