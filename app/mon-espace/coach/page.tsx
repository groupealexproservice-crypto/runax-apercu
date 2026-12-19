import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHero } from '@/components/ui/PageHero';
import { libelleStatutAffectation } from '@/lib/domain/coaching';
import { alerteOuverte } from '@/lib/domain/pilotage';
import { libelleSommeil } from '@/lib/domain/recuperation';
import { dateDuJour } from '@/lib/domain/validation';
import { deciderAlerteCoach } from '@/lib/actions/pilotage';
import { MOTIFS_IGNORE } from '@/lib/serveur/pilotage';
import { athletesDeCoach, estCoach } from '@/lib/serveur/coaching';
import { stockageDe } from '@/lib/serveur/depots';
import { suiviDesAthletes } from '@/lib/serveur/suivi';
import { journalPourCoach } from '@/lib/serveur/journal';
import { posteDe } from '@/lib/serveur/pilotage';
import { TraceSvg } from '@/components/espace/TraceSvg';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Espace coach',
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ athlete?: string; q?: string }> }) {
  const usager = await exigerUsager('/mon-espace/coach');
  if (!(await estCoach(usager.id))) notFound();
  const { athlete: athleteChoisi, q } = await searchParams;
  const athletes = await athletesDeCoach(usager.id);
  const recherche = (q ?? '').trim().toLowerCase();
  const visibles = athletes.filter((a) => recherche === '' || a.athletePseudo.toLowerCase().includes(recherche));
  const actif =
    visibles.find((a) => a.athleteId === athleteChoisi) ?? visibles.find((a) => a.statut === 'active') ?? visibles[0];
  const suivis = new Map((await suiviDesAthletes(usager.id, dateDuJour(new Date()))).map((s) => [s.athleteId, s]));
  const postes = new Map(
    await Promise.all(
      athletes
        .filter((athlete) => athlete.statut === 'active')
        .map(async (athlete) => [athlete.athleteId, await posteDe(athlete.athleteId)] as const),
    ),
  );
  const poste = actif?.statut === 'active' ? (postes.get(actif.athleteId) ?? null) : null;
  const sorties = actif?.statut === 'active' ? ((await journalPourCoach(usager.id, actif.athleteId)) ?? []) : [];
  const bilans =
    actif?.statut === 'active' ? await stockageDe().lire((d) => d.bilansRecuperation.deAthlete(actif.athleteId)) : [];
  const aujourdhui = dateDuJour(new Date());
  const volume7 = sorties
    .filter((sortie) => sortie.date > dateMoins(aujourdhui, 7) && sortie.date <= aujourdhui)
    .reduce((somme, sortie) => somme + sortie.distanceM, 0);
  const ouvertes = (poste?.alertes ?? []).filter((alerte) => alerteOuverte(alerte.statut));
  const prioritaire = ouvertes[0];

  return (
    <>
      <PageHero
        kicker="Espace coach"
        title="Mes athlètes"
        lead="Charge, volume et bilans saisis. La fréquence cardiaque n’est pas montrée. Un tracé, s’il existe, est un dessin sans coordonnées."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { label: 'Espace coach' },
        ]}
      />
      <section className="sec">
        <div className="wrap cockpit">
          <aside>
            <form method="get">
              <label>
                Rechercher
                <input name="q" defaultValue={q ?? ''} />
              </label>
            </form>
            {visibles.length === 0 ? (
              <p className="callout">Aucun athlète rattaché pour l’instant.</p>
            ) : (
              <ul className="liste-athletes">
                {visibles.map((a) => (
                  <li key={a.affectationId}>
                    <Link
                      href={`/mon-espace/coach?athlete=${a.athleteId}${recherche ? `&q=${encodeURIComponent(recherche)}` : ''}`}
                    >
                      <span className="avatar" aria-hidden="true">
                        {a.athletePseudo.slice(0, 2).toUpperCase()}
                      </span>
                      {a.athletePseudo}
                    </Link>
                    <Pastille alertes={postes.get(a.athleteId)?.alertes ?? []} />
                    <p className="small">{libelleStatutAffectation(a.statut)}</p>
                    {a.statut === 'active' ? (
                      <Link href={`/mon-espace/coach/athletes/${a.affectationId}`}>Ouvrir le suivi</Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </aside>
          <div>
            {actif && actif.statut === 'active' && poste ? (
              <>
                <div className="kpi-grille">
                  <article>
                    <p className="card__meta">Charge</p>
                    <p className="chiffre">{suivis.get(actif.athleteId)?.charge7 ?? 0}</p>
                  </article>
                  <article>
                    <p className="card__meta">Volume 7 j</p>
                    <p className="chiffre">{(volume7 / 1000).toFixed(1)} km</p>
                  </article>
                  <article>
                    <p className="card__meta">Récupération / sommeil</p>
                    <p>
                      {libelleSommeil(
                        bilans.map((bilan) => ({
                          date: bilan.dateBilan,
                          fatigue: bilan.fatigue,
                          sommeilMin: bilan.sommeilMin,
                          qualiteSommeil: bilan.qualiteSommeil,
                          note: bilan.note,
                        })),
                        aujourdhui,
                      )}
                    </p>
                  </article>
                  <article>
                    <p className="card__meta">Séances</p>
                    <p className="chiffre">{sorties.length}</p>
                  </article>
                </div>
                {prioritaire ? (
                  <div className="callout callout--warn" role="status">
                    <p>{prioritaire.detail}</p>
                    <div className="btn-row">
                      <form action={deciderAlerteCoach}>
                        <input type="hidden" name="athleteId" value={actif.affectationId} />
                        <input type="hidden" name="alerteId" value={prioritaire.id} />
                        <button className="btn btn--primary" type="submit" name="decision" value="validee">
                          Valider
                        </button>
                      </form>
                      <form action={deciderAlerteCoach}>
                        <input type="hidden" name="athleteId" value={actif.affectationId} />
                        <input type="hidden" name="correspondant" value={actif.athleteId} />
                        <input type="hidden" name="alerteId" value={prioritaire.id} />
                        <button className="btn btn--ghost" type="submit" name="decision" value="ajustee">
                          Ajuster
                        </button>
                      </form>
                      <form action={deciderAlerteCoach}>
                        <input type="hidden" name="athleteId" value={actif.affectationId} />
                        <input type="hidden" name="alerteId" value={prioritaire.id} />
                        <label>
                          Motif
                          <select name="note" required defaultValue="">
                            <option value="" disabled>
                              Choisir
                            </option>
                            {MOTIFS_IGNORE.map((motif) => (
                              <option key={motif} value={motif}>
                                {motif}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button className="btn btn--ghost" type="submit" name="decision" value="ignoree">
                          Ignorer
                        </button>
                      </form>
                    </div>
                    <p className="small">
                      Ajuster ouvre le brouillon. Rien n’est publié.{' '}
                      <Link href={`/mon-espace/coach/athletes/${actif.affectationId}`}>Modifier le programme</Link>
                    </p>
                  </div>
                ) : (
                  <p>Aucune alerte ouverte.</p>
                )}
                <ol className="grille-semaine">
                  {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((jour, index) => {
                    const date = dateSemaine(aujourdhui, index);
                    const duJour = sorties.filter((sortie) => sortie.date === date);
                    return (
                      <li key={jour}>
                        <p className="card__meta">{jour}</p>
                        <p>{duJour.length === 0 ? '—' : duJour.map((sortie) => sortie.titre).join(', ')}</p>
                      </li>
                    );
                  })}
                </ol>
                {sorties[0]?.traceGps ? (
                  <TraceSvg trace={sorties[0].traceGps} titre={`Tracé de ${sorties[0].titre}, sans fond de carte`} />
                ) : sorties[0]?.traceMasquee ? (
                  <p>Tracé masqué pour confidentialité</p>
                ) : null}
                <section aria-labelledby="fil-titre">
                  <h2 id="fil-titre">Fil avec {actif.athletePseudo}</h2>
                  <p>
                    <Link href={`/mon-espace/messages/${actif.athleteId}`}>Ouvrir le fil</Link>
                    {' · '}
                    <Link href={`/mon-espace/coach/athletes/${actif.affectationId}`}>Modifier le programme</Link>
                  </p>
                </section>
              </>
            ) : (
              <p className="callout">Choisissez un athlète dont le suivi est actif.</p>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function dateMoins(iso: string, jours: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - jours);
  return date.toISOString().slice(0, 10);
}

function dateSemaine(aujourdhui: string, index: number): string {
  const date = new Date(`${aujourdhui}T00:00:00Z`);
  const jour = date.getUTCDay();
  const delta = jour === 0 ? -6 : 1 - jour;
  date.setUTCDate(date.getUTCDate() + delta + index);
  return date.toISOString().slice(0, 10);
}

function Pastille({ alertes }: { alertes: { statut: string; code: string }[] }) {
  const ouvertes = alertes.filter((alerte) => alerte.statut === 'detectee' || alerte.statut === 'a_valider_coach');
  const rouge = ouvertes.some(
    (alerte) =>
      alerte.code === 'surcharge-combinee' || alerte.code === 'fatigue-persistante' || alerte.code === 'mots-cles',
  );
  const texte = ouvertes.length === 0 ? 'Faible' : rouge ? 'Élevé' : 'Modéré';
  const classe = ouvertes.length === 0 ? '' : rouge ? ' pastille-statut--rouge' : ' pastille-statut--ambre';
  return <p className={`pastille-statut${classe}`}>{texte}</p>;
}
