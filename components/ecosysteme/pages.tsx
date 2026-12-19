import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { CAMPS_PUBLIES, placesPrises, type Camp } from '@/lib/domain/camps';
import { syntheseCharge, type Charge } from '@/lib/domain/performance';
import { paiementPret } from '@/lib/domain/paiement';
import { PRIX_ABONNEMENT_HT_CENTS, formaterMontant } from '@/lib/domain/taxes';
import { ESPACES, HUB_HREF, TITRE_HUB, espaceParId, type Espace, type EspaceId } from '@/lib/ecosysteme/espaces';
import { positionnementDe, signatureDe } from '@/lib/ecosysteme/marque';
import { config } from '@/lib/config';
import { alternatesDe } from '@/lib/i18n/pages';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import type { Locale } from '@/lib/i18n/locales';
import { journalDe } from '@/lib/serveur/journal';
import { usagerCourant } from '@/lib/serveur/vue';

const ETAT: Record<Locale, Record<Espace['etat'], string>> = {
  fr: { apercu: 'En aperçu', moteur: 'Moteur prêt' },
  en: { apercu: 'Preview', moteur: 'Engine ready' },
};

const CHARGE: Record<Locale, Record<Charge, string>> = {
  fr: { vide: 'Aucune sortie', reprise: 'Reprise', hausse: 'Hausse', stable: 'Stable', baisse: 'Allègement' },
  en: { vide: 'No runs yet', reprise: 'Return', hausse: 'Higher', stable: 'Steady', baisse: 'Easier' },
};

function aujourdhuiToronto(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function creerPageEspace(id: EspaceId): {
  generateMetadata: () => Promise<Metadata>;
  Page: () => Promise<ReactNode>;
} {
  const espace = espaceParId(id);
  if (!espace) throw new Error(`Espace inconnu : ${id}`);
  return {
    async generateMetadata() {
      const langue = await langueDeLaRequete();
      return {
        title: espace.titre[langue],
        description: espace.resume[langue],
        alternates: alternatesDe(espace.href, langue, config.langues),
      };
    },
    async Page() {
      const langue = await langueDeLaRequete();
      return (
        <>
          <EnTete espace={espace} langue={langue} />
          <section className="sec">
            <div className="wrap">
              <p className="callout">
                <strong>{ETAT[langue][espace.etat]}</strong> — {espace.resume[langue]}
              </p>
              {espace.entree !== espace.href ? (
                <p>
                  <Lien className="btn btn--primary" href={espace.entree}>
                    {langue === 'en' ? 'Open this space' : 'Ouvrir cet espace'}
                  </Lien>
                </p>
              ) : null}
              {espace.id === 'camps' ? <BlocStages langue={langue} /> : null}
              {espace.id === 'performance' ? <BlocCharge langue={langue} /> : null}
              {espace.id === 'ai' ? <BlocAide langue={langue} /> : null}
            </div>
          </section>
        </>
      );
    },
  };
}

function EnTete({ espace, langue }: { espace: Espace; langue: Locale }) {
  const t = getT(langue);
  return (
    <PageHero
      kicker={langue === 'en' ? 'BENEX ATHLETIC' : 'BENEX ATHLETIC'}
      title={espace.titre[langue]}
      lead={espace.resume[langue]}
      crumbs={[
        { href: '/', label: t('nav.home') },
        { href: HUB_HREF, label: TITRE_HUB[langue] },
        { label: espace.titre[langue] },
      ]}
    />
  );
}

function BlocStages({ langue }: { langue: Locale }) {
  const camps = CAMPS_PUBLIES;
  return (
    <div className="panel">
      <h2>{langue === 'en' ? 'Open camps' : 'Stages ouverts'}</h2>
      {camps.length === 0 ? (
        <p>
          {langue === 'en'
            ? 'No camp is published. A fee is not charged until a price is approved.'
            : 'Aucun stage n’est publié. Aucun montant n’est encaissé tant qu’un prix n’est pas approuvé.'}
        </p>
      ) : (
        <ul>
          {camps.map((camp) => (
            <li key={camp.id}>
              <StageLigne camp={camp} langue={langue} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StageLigne({ camp, langue }: { camp: Camp; langue: Locale }) {
  const prises = placesPrises([], camp.id);
  const reste = Math.max(0, camp.places - prises);
  return (
    <span>
      {camp.nom} — {camp.lieu} — {reste}/{camp.places}
      {langue === 'en' ? ' places left' : ' places restantes'}
    </span>
  );
}

async function BlocCharge({ langue }: { langue: Locale }) {
  const usager = await usagerCourant();
  if (!usager) {
    return (
      <div className="panel">
        <h2>{langue === 'en' ? 'Your log' : 'Votre journal'}</h2>
        <p>
          {langue === 'en' ? 'Sign in to see your totals.' : 'Connectez-vous pour voir vos totaux.'}{' '}
          <Lien href="/compte/connexion">{langue === 'en' ? 'Sign in' : 'Se connecter'}</Lien>
        </p>
      </div>
    );
  }
  const sorties = await journalDe(usager.id);
  const synthese = syntheseCharge(
    sorties.map((s) => ({ date: s.date, distanceM: s.distanceM, dureeS: s.dureeS })),
    aujourdhuiToronto(),
  );
  const km = (metres: number) =>
    new Intl.NumberFormat(langue === 'en' ? 'en-CA' : 'fr-CA', { maximumFractionDigits: 1 }).format(metres / 1000);
  return (
    <div className="panel">
      <h2>{langue === 'en' ? 'From your log' : 'D’après votre journal'}</h2>
      <ul>
        <li>
          {langue === 'en' ? 'Runs' : 'Sorties'} : {synthese.sorties}
        </li>
        <li>
          {langue === 'en' ? 'Distance' : 'Distance'} : {km(synthese.distanceM)} km
        </li>
        <li>
          {langue === 'en' ? 'This week' : 'Cette semaine'} : {km(synthese.semaineM)} km
        </li>
        <li>
          {langue === 'en' ? 'Previous week' : 'Semaine précédente'} : {km(synthese.semainePrecedenteM)} km
        </li>
        <li>
          {langue === 'en' ? 'Reading' : 'Lecture'} : {CHARGE[langue][synthese.charge]}
        </li>
      </ul>
      <p>
        {langue === 'en'
          ? 'These are sums. They are not a medical reading and they do not set a target pace.'
          : 'Ce sont des sommes. Ce n’est pas une lecture médicale et cela ne fixe pas une allure cible.'}
      </p>
    </div>
  );
}

function BlocAide({ langue }: { langue: Locale }) {
  return (
    <div className="panel">
      <h2>{langue === 'en' ? 'What the aid does' : 'Ce que l’aide fait'}</h2>
      <p>
        {langue === 'en'
          ? 'It builds a sample plan from the answers you give. A coach still has to validate any target pace. No external model is called on this page.'
          : 'Elle construit un plan d’exemple à partir de vos réponses. Une allure cible reste à valider par un coach. Cette page n’appelle aucun modèle externe.'}
      </p>
    </div>
  );
}

export async function generateMetadataHub(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  return {
    title: TITRE_HUB[langue],
    description: positionnementDe(langue),
    alternates: alternatesDe(HUB_HREF, langue, config.langues),
  };
}

export async function PageHub() {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const prix = formaterMontant(PRIX_ABONNEMENT_HT_CENTS, langue);
  return (
    <>
      <PageHero
        kicker={positionnementDe(langue)}
        title={TITRE_HUB[langue]}
        lead={signatureDe(langue)}
        crumbs={[{ href: '/', label: t('nav.home') }, { label: TITRE_HUB[langue] }]}
      />
      <section className="sec">
        <div className="wrap">
          <p>
            {langue === 'en'
              ? `One account for every space. Human coaching is ${prix} per month before tax. ${
                  paiementPret(process.env)
                    ? 'Payment is open.'
                    : 'Payment is not open on this preview. No card is requested.'
                }`
              : `Un seul compte pour tous les espaces. Le coaching humain coûte ${prix} par mois, avant taxes. ${
                  paiementPret(process.env)
                    ? 'Le paiement est ouvert.'
                    : 'Le paiement n’est pas ouvert sur cet aperçu. Aucune carte n’est demandée.'
                }`}{' '}
            <Lien href="/abonnement">{langue === 'en' ? 'See the price' : 'Voir le prix'}</Lien>
          </p>
          <ul className="grid grid--4 espaces">
            {ESPACES.map((espace) => (
              <li key={espace.id}>
                <article className="card">
                  <p className="card__meta">
                    {espace.phase.toUpperCase()} · {ETAT[langue][espace.etat]}
                  </p>
                  <h2>
                    <Lien href={espace.href}>{espace.titre[langue]}</Lien>
                  </h2>
                  <p>{espace.resume[langue]}</p>
                </article>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
