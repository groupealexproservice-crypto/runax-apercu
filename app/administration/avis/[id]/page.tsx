import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { EnvoiAvis } from '@/components/administration/EnvoiAvis';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { LANGUES_AVIS, VALIDITE_BROUILLON_JOURS, type LangueAvis } from '@/lib/domain/avis-incident';
import { CONSERVATION } from '@/lib/domain/conservation';
import { formaterDateHeure } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { avisPourEquipe, coordonneesResponsable, PSEUDOS_AFFICHES } from '@/lib/serveur/avis-incident';
import { composerCourriel } from '@/lib/serveur/courriel/gabarits';
import type { StatutCourriel } from '@/lib/serveur/modele';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Avis d’incident',
  robots: { index: false, follow: false },
};

const TITRES_APERCU: Record<LangueAvis, string> = {
  fr: 'Courriel en français',
  en: 'Courriel en anglais',
};

/** Pseudo montré à la place de celui de chaque compte, dans l'aperçu. */
const PSEUDO_APERCU: Record<LangueAvis, string> = {
  fr: '[pseudo du compte]',
  en: '[account username]',
};

const LIBELLES_STATUT: Record<StatutCourriel, string> = {
  'en-attente': 'en attente',
  'en-cours': 'en cours d’envoi',
  envoye: 'envoyés',
  echec: 'en échec',
  annule: 'annulés',
};

function comptes(nombre: number): string {
  return `${nombre} compte${nombre > 1 ? 's' : ''}`;
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ etat?: string | string[] }>;
}) {
  const usager = await usagerCourant();
  const { id } = await params;
  if (!usager) redirect(`/compte/connexion?suite=/administration/avis/${encodeURIComponent(id)}`);
  // Hors de l'équipe, la page n'existe pas : on ne confirme pas son existence.
  if (!usager.estAdmin) notFound();

  const avis = await avisPourEquipe(vueDe(usager), id);
  if (!avis) notFound();
  const { etat } = await searchParams;
  const envoye = avis.statut === 'envoye';
  const responsable = coordonneesResponsable();
  // Mêmes coordonnées que la file d'envoi (lib/serveur/file-courriels.ts).
  const contact = config.contactEmail ?? `${config.siteUrlPresentation}/contact`;
  const apercus = LANGUES_AVIS.map((langue) => ({
    langue,
    ...composerCourriel('avis-incident', langue, {
      pseudo: PSEUDO_APERCU[langue],
      avis: avis.contenu[langue],
      responsable: responsable ?? undefined,
      contact,
    }),
  }));
  const autres = avis.cible === 'choisis' ? avis.nombre - avis.pseudos.length : 0;

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title={envoye ? 'Avis envoyé' : 'Relire l’avis'}
        lead={
          envoye
            ? 'Suivi de l’envoi. Le texte ne se modifie plus : une correction passe par un nouvel avis.'
            : 'Le courriel tel qu’il partira, dans chaque langue. Rien n’est parti tant que l’envoi n’est pas confirmé.'
        }
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration/avis', label: 'Avis d’incident' },
          { label: envoye ? 'Avis envoyé' : 'Relire l’avis' },
        ]}
      />
      <section className="sec">
        <div className="wrap pile avis-detail">
          {etat === 'envoye' && envoye ? (
            <MessageForm
              etat={{
                reussi: true,
                message: `Avis envoyé : ${avis.nombre} message${avis.nombre > 1 ? 's sont' : ' est'} dans la file d’envoi. Copiez le texte dans le registre des incidents.`,
              }}
              id="etat-avis"
            />
          ) : null}
          <p className="small">
            <Link href="/administration/avis">Tous les avis d’incident</Link> ·{' '}
            <Link href="/administration/journal">Journal des décisions</Link>
          </p>
          <ul className="liste-regles">
            <li>Préparé le {formaterDateHeure(avis.creeLe, 'fr')} (heure de Montréal)</li>
            {envoye && avis.envoyeLe !== null ? (
              <li>
                Envoyé le {formaterDateHeure(avis.envoyeLe, 'fr')} (heure de Montréal) : {avis.nombre} message
                {avis.nombre > 1 ? 's' : ''} mis en file
              </li>
            ) : (
              <li>
                Comptes visés :{' '}
                {avis.cible === 'tous'
                  ? `tous les comptes (${comptes(avis.nombre)} aujourd’hui)`
                  : `${comptes(avis.nombre)} de la liste`}
              </li>
            )}
            {!envoye && avis.envoyerAvant !== null && !avis.perime ? (
              <li>
                À envoyer avant le {formaterDateHeure(avis.envoyerAvant, 'fr')} (heure de Montréal) ; au-delà, la
                version est retirée
              </li>
            ) : null}
          </ul>
          {avis.pseudos.length > 0 ? (
            <p className="small">
              Comptes de la liste : {avis.pseudos.join(', ')}
              {autres > 0 ? ` (et ${autres} autres, au-delà des ${PSEUDOS_AFFICHES} premiers)` : ''}.
            </p>
          ) : null}
          {envoye && avis.bilan ? (
            <>
              <h2 className="carte-titre">Messages de l’avis</h2>
              <ul className="liste-regles">
                {(Object.keys(LIBELLES_STATUT) as StatutCourriel[]).map((statut) => (
                  <li key={statut}>
                    {avis.bilan?.[statut] ?? 0} {LIBELLES_STATUT[statut]}
                  </li>
                ))}
              </ul>
              <p className="small">
                Un message en échec ou annulé n’a pas atteint la personne : la procédure prévoit alors un avis public
                (section 3.4). Annulé par une reprise après sauvegarde, il ne repart pas : préparez un nouvel avis pour
                les mêmes comptes. Les messages traités restent comptés {CONSERVATION.courriels.jours} jours ; le texte
                de l’avis, {CONSERVATION.avisIncidents.jours} jours après l’envoi.
              </p>
            </>
          ) : null}
          {avis.perime ? (
            <p className="callout callout--warn" role="note">
              Cette version a plus de {VALIDITE_BROUILLON_JOURS} jours : elle ne peut plus partir. Préparez-en une
              nouvelle, relue avec les informations à jour.
            </p>
          ) : null}
          {responsable === null ? (
            <p className="callout callout--warn" role="note">
              La personne responsable de la protection des renseignements personnels n’est pas désignée
              (PRIVACY_OFFICER_EMAIL) : l’avis renvoie à l’adresse de contact de {MARQUE}.
            </p>
          ) : null}
          <div className="avis-apercus pile">
            {apercus.map((apercu) => (
              <section key={apercu.langue} aria-labelledby={`apercu-${apercu.langue}`}>
                <h2 id={`apercu-${apercu.langue}`} className="carte-titre">
                  {TITRES_APERCU[apercu.langue]}
                </h2>
                <p className="small">
                  Objet : <span lang={apercu.langue}>{apercu.sujet}</span>
                </p>
                <div className="apercu-courriel" lang={apercu.langue}>
                  {apercu.texte}
                </div>
              </section>
            ))}
          </div>
          {!envoye && !avis.perime ? <EnvoiAvis avisId={avis.id} nombre={avis.nombre} /> : null}
        </div>
      </section>
    </>
  );
}
