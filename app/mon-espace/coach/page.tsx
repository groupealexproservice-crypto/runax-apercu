import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { CouvertureAlertes } from '@/components/coaching/CouvertureAlertes';
import { DecisionAlerte } from '@/components/coaching/DecisionAlerte';
import { EnsembleAthletes } from '@/components/coaching/EnsembleAthletes';
import { TraceSvg } from '@/components/espace/TraceSvg';
import { Lien } from '@/components/i18n/Langue';
import { ChampTexte } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { lundiDeLaSemaine } from '@/lib/domain/calendrier-plan';
import { libelleStatutAffectation } from '@/lib/domain/coaching';
import { uneFois } from '@/lib/domain/comptage';
import { semainesDe } from '@/lib/domain/fenetres';
import { formaterKm } from '@/lib/domain/formats';
import { libelleChargeEtat } from '@/lib/science';
import { libelleAlerte, signauxEnAttente } from '@/lib/domain/pilotage';
import { libelleSommeil } from '@/lib/domain/recuperation';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '@/lib/domain/validation';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesEspaceCoach } from '@/lib/i18n/textes/espace-coach';
import { athletesDeCoach, estCoach, type AthleteDeCoach } from '@/lib/serveur/coaching';
import { ensemblePourCoach, journalPourCoach } from '@/lib/serveur/journal';
import { alertesDesAthletes } from '@/lib/serveur/pilotage';
import { empreinteDesAcces } from '@/lib/serveur/acces-coach';
import { bilansPourCoach } from '@/lib/serveur/recuperation';
import { exigerUsager } from '@/lib/serveur/vue';

type AlertesOuvertes = Awaited<ReturnType<typeof alertesDesAthletes>> extends Map<string, infer A> ? A : never;
type JournalLu = NonNullable<Awaited<ReturnType<typeof journalPourCoach>>>;
type BilansLus = Awaited<ReturnType<typeof bilansPourCoach>>;

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesEspaceCoach[await langueDeLaRequete()].athletes.metaTitre,
    robots: { index: false, follow: false },
  };
}

/** Un paramètre répété dans l'adresse (« ?q=a&q=b ») compte comme absent. */
const unSeul = (valeur: string | string[] | undefined): string => (typeof valeur === 'string' ? valeur : '');

/**
 * Les athlètes du coach, et le résumé d'une personne suivie : charge, volume, sommeil, alerte à examiner, semaine en
 * cours et dernière sortie. Avant l'accord de l'athlète, seul son pseudo est montré.
 */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ athlete?: string | string[]; q?: string | string[] }>;
}) {
  const usager = await exigerUsager('/mon-espace/coach');
  if (!(await estCoach(usager.id))) notFound();
  const parametres = await searchParams;
  const langue = await langueDeLaRequete();
  const { espace, athletes: t } = textesEspaceCoach[langue];
  const recherche = unSeul(parametres.q).trim();
  const athleteDemande = unSeul(parametres.athlete);
  // Une passe lit l'empreinte des accès, puis les données. Si un partage, un accord ou un suivi change pendant
  // la requête, rien de cette passe n'est rendu : la page relit et répond encore 200, avec A et sans B.
  const lire = async () => {
    const acces = await empreinteDesAcces(usager.id);
    const listeInitiale = await athletesDeCoach(usager.id);
    const suivis = listeInitiale.filter(
      (a) => a.statut === 'active' && a.athletePseudo.toLowerCase().includes(recherche.toLowerCase()),
    );
    const choixInitial = suivis.find((a) => a.affectationId === athleteDemande) ?? suivis[0];
    const sorties = choixInitial ? ((await journalPourCoach(usager.id, choixInitial.athleteId)) ?? []) : [];
    // Le coach ne lit que la durée du sommeil, et rien sans l'accord « recuperation » de l'athlète.
    const bilans = choixInitial ? await bilansPourCoach(usager.id, choixInitial.athleteId) : [];
    const ensemble = await ensemblePourCoach(usager.id);
    const alertes = await alertesDesAthletes(usager.id);
    const encoreCoach = await estCoach(usager.id);
    const athletes = await athletesDeCoach(usager.id);
    const stable = (await empreinteDesAcces(usager.id)) === acces;
    return { choixInitial, sorties, bilans, ensemble, alertes, encoreCoach, athletes, stable };
  };
  let lu = await lire();
  // Un retrait unique peut tomber pendant la relecture : trois passes bornent la même réponse.
  for (let passe = 0; passe < 3 && !lu.stable; passe++) lu = await lire();
  if (!lu.stable) redirect(await adresseDansLaLangue('/mon-espace/coach'));
  if (!lu.encoreCoach) notFound();
  const { choixInitial, sorties, bilans, ensemble, alertes, athletes } = lu;
  const visibles = athletes.filter((a) => a.athletePseudo.toLowerCase().includes(recherche.toLowerCase()));
  const choisi = visibles.find(
    (a) =>
      a.statut === 'active' &&
      a.affectationId === choixInitial?.affectationId &&
      a.athleteId === choixInitial.athleteId,
  );
  const lignes = athletes.flatMap(({ affectationId, debut }) => {
    const lue = ensemble.get(affectationId);
    return lue ? [{ ...lue, affectationId, debut, alertes: alertes.get(affectationId)?.length ?? 0 }] : [];
  });
  const adresse = (a: AthleteDeCoach) =>
    `/mon-espace/coach?${new URLSearchParams({ athlete: a.affectationId, ...(recherche ? { q: recherche } : {}) })}`;

  return (
    <>
      <PageHero
        kicker={espace}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: espace },
        ]}
      />
      <section className="sec">
        {athletes.length === 0 ? (
          <div className="wrap pile">
            <p className="callout">{t.aucun}</p>
          </div>
        ) : (
          <div className="wrap pile">
            <div className="cockpit">
              <section className="pile" aria-labelledby="liste-titre">
                <h2 id="liste-titre" className="carte-titre">
                  {t.liste}
                </h2>
                {/* Sans adresse d'envoi, le formulaire revient à la page en cours, dans sa langue. */}
                <form method="get" role="search" className="form">
                  <ChampTexte
                    id="recherche-athlete"
                    nom="q"
                    label={t.recherche}
                    defaut={recherche}
                    autoComplete="off"
                  />
                  <div className="btn-row">
                    <button type="submit" className="btn btn--sm btn--ghost">
                      {t.chercher}
                    </button>
                  </div>
                </form>
                {visibles.length === 0 ? (
                  <p>{t.aucunResultat}</p>
                ) : (
                  <ul className="liste-sorties">
                    {visibles.map((a) => (
                      <li key={a.affectationId}>
                        <article className="carte-sortie">
                          <p className="carte-sortie__meta">
                            {libelleStatutAffectation(a.statut, langue)} ·{' '}
                            {accorder(t.publies, a.nbProgrammesPublies, langue)}
                          </p>
                          <h3 className="carte-sortie__titre">
                            {a.statut === 'active' ? (
                              <Lien
                                href={adresse(a)}
                                aria-current={a.affectationId === choisi?.affectationId ? 'true' : undefined}
                              >
                                {a.athletePseudo}
                              </Lien>
                            ) : (
                              a.athletePseudo
                            )}
                          </h3>
                          {a.statut === 'active' ? (
                            <>
                              <Pastille
                                nombre={alertes.get(a.affectationId)?.length ?? 0}
                                debut={a.debut}
                                langue={langue}
                              />
                              <p>
                                <Lien href={`/mon-espace/coach/athletes/${a.affectationId}`}>{t.ouvrir}</Lien>
                              </p>
                            </>
                          ) : (
                            <p className="small">{t.enAttente}</p>
                          )}
                        </article>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              {choisi ? (
                <Resume
                  athlete={choisi}
                  alertes={alertes.get(choisi.affectationId) ?? []}
                  sorties={sorties}
                  bilans={bilans}
                  langue={langue}
                />
              ) : (
                <p className="callout">{t.choisir}</p>
              )}
            </div>
            {/* Un seul athlète : son résumé dit déjà tout. */}
            {lignes.length > 1 ? <EnsembleAthletes lignes={lignes} langue={langue} /> : null}
          </div>
        )}
      </section>
    </>
  );
}

/** Nombre d'alertes à examiner. Aucun niveau de risque n'est affiché : une alerte n'est pas un diagnostic. */
function Pastille({ nombre, debut, langue }: { nombre: number; debut: string | null; langue: Locale }) {
  const t = textesEspaceCoach[langue].alertes;
  const court = debut !== null && signauxEnAttente(debut, dateDuJour(new Date())).length > 0;
  // Des données qui manquent n'ont pas la couleur d'un bon résultat.
  const etat = nombre > 0 ? ' pastille-statut--ambre' : court ? ' pastille-statut--neutre' : '';
  return (
    <p className={`pastille-statut${etat}`}>
      {nombre > 0 ? accorder(t.ouvertes, nombre, langue) : court ? t.insuffisant : t.aucune}
    </p>
  );
}

/** Ce que le coach voit d'abord d'une personne suivie. Son journal est déjà sans fréquence cardiaque ni ressenti. */
function Resume({
  athlete,
  alertes,
  sorties,
  bilans,
  langue,
}: {
  athlete: AthleteDeCoach;
  alertes: AlertesOuvertes;
  sorties: JournalLu;
  bilans: BilansLus;
  langue: Locale;
}) {
  const { athletes: t, alertes: ta } = textesEspaceCoach[langue];
  const tr = getT(langue);
  const aujourdhui = dateDuJour(new Date());
  const semaine = semainesDe(sorties, aujourdhui, 1)[0];
  const lundi = lundiDeLaSemaine(aujourdhui) ?? aujourdhui;
  const nomDuJour = new Intl.DateTimeFormat(intlLocale[langue], { weekday: 'long', timeZone: 'UTC' });
  const premiere = alertes[0];
  // Une sortie notée à la main puis importée a deux enregistrements : elle compte et se nomme une fois, comme en charge.
  const comptees = uneFois(sorties);
  const derniere = comptees[0];
  const suivi = `/mon-espace/coach/athletes/${athlete.affectationId}`;

  return (
    <section className="pile" aria-labelledby="resume-titre">
      <h2 id="resume-titre">{athlete.athletePseudo}</h2>
      <div className="btn-row">
        <Lien className="btn btn--sm btn--primary" href={suivi}>
          {t.rediger}
        </Lien>
        <Lien className="btn btn--sm btn--ghost" href={`/mon-espace/messages/${athlete.athleteId}`}>
          {t.messages}
        </Lien>
      </div>
      <ul className="resume-grille">
        <li>
          <strong className={semaine?.chargeEtat === 'complete' ? undefined : 'mot'}>
            {semaine
              ? libelleChargeEtat(semaine.charge, semaine.chargeEtat, langue)
              : libelleChargeEtat(null, 'vide', langue)}
          </strong>
          <span>{t.charge}</span>
        </li>
        <li>
          <strong>{formaterKm(semaine?.distanceM ?? 0, langue)} km</strong>
          <span>{t.volume}</span>
        </li>
        <li>
          <strong>{comptees.length}</strong>
          <span>{t.sorties}</span>
        </li>
      </ul>
      <p>{remplir(t.sommeil, { texte: libelleSommeil(bilans, aujourdhui, langue) })}</p>

      <h3>{ta.titre}</h3>
      {premiere ? (
        <>
          <p className="small">{ta.explication}</p>
          <div className="callout callout--warn">
            <p>{libelleAlerte(premiere, langue)}</p>
            <DecisionAlerte key={premiere.id} alerteId={premiere.id} />
          </div>
          {alertes.length > 1 ? (
            <p>
              <Lien href={`${suivi}#alertes-titre`}>{accorder(ta.ouvertes, alertes.length, langue)}</Lien>
            </p>
          ) : null}
        </>
      ) : null}
      {athlete.debut ? (
        <CouvertureAlertes vide={!premiere} debut={athlete.debut} aujourdhui={aujourdhui} langue={langue} />
      ) : null}

      <h3>{textesEspace[langue].tableau.semaine.nom}</h3>
      <ol className="semaine-exemple">
        {[0, 1, 2, 3, 4, 5, 6].map((rang) => {
          const date = ajouterJoursIso(lundi, rang);
          const duJour = comptees.filter((sortie) => sortie.date === date);
          return (
            <li key={date} data-repos={duJour.length === 0 ? 'oui' : undefined}>
              <time className="semaine-exemple__jour" dateTime={date}>
                {nomDuJour.format(new Date(`${date}T00:00:00Z`))}
              </time>
              <span className="semaine-exemple__seance">
                {duJour.length === 0 ? t.rien : duJour.map((sortie) => sortie.titre).join(', ')}
              </span>
            </li>
          );
        })}
      </ol>

      {derniere ? (
        <>
          <h3>{t.derniere}</h3>
          <p>
            <Lien href={`/mon-espace/sorties/${derniere.id}`}>{derniere.titre}</Lien> ·{' '}
            {formaterDateLongue(derniere.date, langue)} · {formaterKm(derniere.distanceM, langue)} km
          </p>
          {derniere.traceGps ? (
            <TraceSvg trace={derniere.traceGps} titre={tr('run.route', { title: derniere.titre })} />
          ) : derniere.traceMasquee ? (
            <p>{tr('run.routeHidden')}</p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
