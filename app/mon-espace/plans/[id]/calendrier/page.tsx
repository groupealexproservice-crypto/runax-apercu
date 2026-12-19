import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { calendrierDuPlan, lundiDeLaSemaine } from '@/lib/domain/calendrier-plan';
import { formaterKm } from '@/lib/domain/formats';
import { comparerSeance, LIBELLES_COMPARAISON } from '@/lib/domain/prevu-realise';
import { formaterTemps } from '@/lib/domain/temps';
import { dateDuJour } from '@/lib/domain/validation';
import { journalDe } from '@/lib/serveur/journal';
import { planDe } from '@/lib/serveur/plans-enregistres';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Calendrier du plan',
  robots: { index: false, follow: false },
};

const FORMAT_JOUR = new Intl.DateTimeFormat('fr-CA', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** Date au format AAAA-MM-JJ, affichée en UTC : le fuseau du navigateur ne décale pas le jour. */
function jourLisible(texte: string): string {
  return FORMAT_JOUR.format(new Date(`${texte}T00:00:00Z`));
}

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ debut?: string | string[] }>;
}

export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const { debut } = await searchParams;
  const usager = await exigerUsager(`/mon-espace/plans/${id}/calendrier`);
  // Un plan qui n'appartient pas à cette personne est traité comme inexistant.
  const enregistre = await planDe(usager.id, id);
  if (!enregistre) notFound();
  const journal = await journalDe(usager.id);
  const aujourdhui = dateDuJour(new Date());

  const saisie = typeof debut === 'string' ? debut : '';
  const lundi = saisie === '' ? null : lundiDeLaSemaine(saisie);
  const semaines = lundi !== null ? calendrierDuPlan(enregistre.plan, lundi) : null;

  return (
    <>
      <PageHero
        kicker="Mon espace"
        title="Calendrier du plan"
        lead={enregistre.titre}
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { href: '/mon-espace/plans', label: 'Mes plans' },
          { href: `/mon-espace/plans/${enregistre.id}`, label: 'Plan enregistré' },
          { label: 'Calendrier' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <p>
            <Badge variant="example">Exemple : à valider par un entraîneur avant usage</Badge>
          </p>
          <form method="get" className="form">
            <label className="field">
              <span>Lundi de la première semaine</span>
              <input className="input" type="date" name="debut" defaultValue={saisie} />
            </label>
            <p className="field__hint">
              Chaque séance est placée au jour prévu. Si la date choisie n’est pas un lundi, la semaine commence au
              lundi précédent. Le calendrier ne tient pas compte de vos autres engagements et n’envoie aucun rappel.
            </p>
            <div className="btn-row">
              <button type="submit" className="btn btn--primary">
                Afficher le calendrier
              </button>
            </div>
          </form>

          {saisie !== '' && lundi === null ? (
            <p className="form-status form-status--error" role="alert">
              Date invalide : indiquez une date complète.
            </p>
          ) : null}

          {semaines && lundi !== null ? (
            <>
              <p>La semaine 1 commence le {jourLisible(lundi)}.</p>
              {semaines.map((semaine) => (
                <article key={semaine.numero} className="plan-semaine">
                  <h2>
                    Semaine {semaine.numero}
                    {semaine.allegee ? ' · allégée' : ''}
                  </h2>
                  <p>
                    Du {jourLisible(semaine.debut)} au {jourLisible(semaine.fin)}.
                  </p>
                  <ol>
                    {semaine.seances.map((seance) => {
                      const comparaison = comparerSeance(seance, journal, aujourdhui);
                      return (
                        <li key={seance.date}>
                          <time dateTime={seance.date}>{jourLisible(seance.date)}</time> : {seance.titre} · prévu{' '}
                          {seance.dureeMin} min · {LIBELLES_COMPARAISON[comparaison.etat]}
                          {comparaison.dureeRealiseeS !== null && comparaison.distanceRealiseeM !== null
                            ? ` · réalisé ${formaterTemps(comparaison.dureeRealiseeS)}, ${formaterKm(comparaison.distanceRealiseeM)} km`
                            : ''}
                        </li>
                      );
                    })}
                  </ol>
                </article>
              ))}
            </>
          ) : null}

          <div className="btn-row">
            <Link className="btn btn--ghost" href={`/mon-espace/plans/${enregistre.id}`}>
              Retour au plan
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
