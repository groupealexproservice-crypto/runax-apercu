import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { FormulaireAvis } from '@/components/administration/FormulaireAvis';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { CONSERVATION } from '@/lib/domain/conservation';
import { MOT_CONFIRMATION_AVIS, VALIDITE_BROUILLON_JOURS } from '@/lib/domain/avis-incident';
import { formaterDateHeure } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { avisRecents, coordonneesResponsable, type ResumeAvis } from '@/lib/serveur/avis-incident';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Avis d’incident',
  robots: { index: false, follow: false },
};

const ETATS: Record<string, string> = {
  abandonne: 'Version abandonnée : rien n’est parti.',
};

function etatDe(avis: ResumeAvis): string {
  if (avis.statut === 'envoye' && avis.envoyeLe !== null) {
    const messages = avis.nombre ?? 0;
    const manques =
      avis.nonRecus > 0 ? `, dont ${avis.nonRecus} en échec ou annulé${avis.nonRecus > 1 ? 's' : ''}` : '';
    return `Envoyé le ${formaterDateHeure(avis.envoyeLe, 'fr')} · ${messages} message${messages > 1 ? 's' : ''}${manques}`;
  }
  return avis.perime
    ? `Version de plus de ${VALIDITE_BROUILLON_JOURS} jours, à refaire`
    : 'Préparé, à relire et envoyer';
}

export default async function Page({ searchParams }: { searchParams: Promise<{ etat?: string | string[] }> }) {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/avis');
  // Hors de l'équipe, la page n'existe pas : on ne confirme pas son existence.
  if (!usager.estAdmin) notFound();

  const { etat } = await searchParams;
  const etatTexte = typeof etat === 'string' ? ETATS[etat] : undefined;
  const avis = await avisRecents(vueDe(usager));

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Avis d’incident"
        lead="Aviser les personnes touchées par un incident de confidentialité qui présente un risque de préjudice sérieux."
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Avis d’incident' }]}
      />
      <section className="sec">
        <div className="wrap pile avis-bureau">
          {etatTexte ? <MessageForm etat={{ reussi: true, message: etatTexte }} id="etat-avis" /> : null}
          <p className="small">
            <Link href="/administration/signalements">Signalements</Link> ·{' '}
            <Link href="/administration/comptes">Comptes</Link> ·{' '}
            <Link href="/administration/journal">Journal des décisions</Link>
          </p>
          <div className="avis-bureau__grille pile">
            <div className="pile">
              <p>
                Cette page sert à l’étape « Aviser les personnes » de la procédure des incidents de confidentialité, une
                fois l’incident inscrit au registre des incidents et son évaluation faite. Elle n’envoie rien
                d’elle-même.
              </p>
              <ul className="liste-regles">
                <li>
                  Le texte s’écrit une fois, en français et en anglais : chaque compte le reçoit dans la langue de ses
                  courriels, avec les coordonnées de la personne responsable de la protection des renseignements
                  personnels.
                </li>
                <li>N’écrivez aucun renseignement sur une personne : le même texte part à tous les comptes visés.</li>
                <li>
                  Rien ne part avant la relecture : la page de l’avis montre le courriel tel qu’il partira, puis l’envoi
                  se confirme en écrivant {MOT_CONFIRMATION_AVIS}. Une version préparée s’envoie dans les{' '}
                  {VALIDITE_BROUILLON_JOURS} jours.
                </li>
                <li>
                  La plateforme garde le texte {CONSERVATION.avisIncidents.jours} jours après l’envoi : copiez-le dans
                  le registre des incidents, tenu hors de la plateforme.
                </li>
              </ul>
              {coordonneesResponsable() === null ? (
                <p className="callout callout--warn" role="note">
                  La personne responsable de la protection des renseignements personnels n’est pas désignée
                  (PRIVACY_OFFICER_EMAIL) : l’avis renverra à l’adresse de contact de {MARQUE}.
                </p>
              ) : null}
            </div>
            <div className="pile">
              <h2 className="carte-titre">Avis récents</h2>
              {avis.length === 0 ? (
                <p className="small">Aucun avis préparé ou envoyé pour l’instant.</p>
              ) : (
                <>
                  <p className="small">
                    Les heures sont celles de Montréal ; le registre des incidents les note en heure UTC.
                  </p>
                  <ul className="liste-sorties">
                    {avis.map((a) => (
                      <li key={a.id}>
                        <article className="carte-sortie">
                          <p className="carte-sortie__meta">
                            <time dateTime={a.creeLe}>Préparé le {formaterDateHeure(a.creeLe, 'fr')}</time>
                            {' · '}
                            {a.cible === 'tous' ? 'Tous les comptes' : 'Comptes choisis'}
                          </p>
                          <h3 className="carte-sortie__titre">
                            <Link href={`/administration/avis/${a.id}`}>{a.apercu}</Link>
                          </h3>
                          <p className="small">{etatDe(a)}</p>
                        </article>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <FormulaireAvis />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
