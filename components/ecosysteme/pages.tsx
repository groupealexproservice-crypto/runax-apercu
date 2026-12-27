import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { CAMPS_PUBLIES, placesPrises } from '@/lib/domain/camps';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { resumeChargeJournal } from '@/lib/domain/charge-journal-resume';
import { formaterTemps } from '@/lib/domain/temps';
import { libelleChargeEtat } from '@/lib/science/libelles';
import { paiementPret } from '@/lib/domain/paiement';
import { syntheseCharge } from '@/lib/domain/performance';
import { dateDuJour } from '@/lib/domain/validation';
import { ESPACES, HUB_HREF, TITRE_HUB, espaceParId, type Espace, type EspaceId } from '@/lib/ecosysteme/espaces';
import { MARQUE, positionnementDe, signatureDe } from '@/lib/ecosysteme/marque';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspaces } from '@/lib/i18n/textes/espaces';
import { journalEtActivitesChargeDe } from '@/lib/serveur/journal';
import { usagerCourant } from '@/lib/serveur/vue';

/** État à écrire pour un espace. L'aperçu est celui du site entier : il se tait quand le site est ouvert. */
function etatDe(espace: Espace, langue: Locale): string | null {
  if (espace.etat === 'apercu' && config.indexable) return null;
  return textesEspaces[langue].etats[espace.etat];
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
      const etat = etatDe(espace, langue);
      return (
        <>
          <PageHero
            kicker={MARQUE}
            title={espace.titre[langue]}
            lead={espace.resume[langue]}
            crumbs={[
              { href: '/', label: getT(langue)('nav.home') },
              { href: HUB_HREF, label: TITRE_HUB[langue] },
              { label: espace.titre[langue] },
            ]}
          >
            {etat ? (
              <p>
                <Badge>{etat}</Badge>
              </p>
            ) : null}
          </PageHero>
          <div className="sec">
            <div className="wrap pile">
              {espace.entree !== espace.href ? (
                <p>
                  <Lien className="btn btn--primary" href={espace.entree}>
                    {textesEspaces[langue].ouvrir}
                  </Lien>
                </p>
              ) : null}
              {espace.id === 'camps' ? <BlocStages langue={langue} /> : null}
              {espace.id === 'performance' ? <BlocCharge langue={langue} /> : null}
              {espace.id === 'ai' ? <BlocAide langue={langue} /> : null}
            </div>
          </div>
        </>
      );
    },
  };
}

function Bloc({ id, titre, children }: { id: string; titre: string; children: ReactNode }) {
  return (
    <section className="panel pile" aria-labelledby={id}>
      <h2 id={id}>{titre}</h2>
      {children}
    </section>
  );
}

function BlocStages({ langue }: { langue: Locale }) {
  const t = textesEspaces[langue].stages;
  return (
    <Bloc id="stages-titre" titre={t.titre}>
      {CAMPS_PUBLIES.length === 0 ? (
        <p>{t.aucun}</p>
      ) : (
        <ul className="liste-simple">
          {CAMPS_PUBLIES.map((camp) => {
            const reste = Math.max(0, camp.places - placesPrises([], camp.id));
            return (
              <li key={camp.id}>
                <strong>{camp.nom}</strong>, {camp.lieu}. {reste > 0 ? accorder(t.places, reste, langue) : t.complet}
              </li>
            );
          })}
        </ul>
      )}
    </Bloc>
  );
}

async function BlocCharge({ langue }: { langue: Locale }) {
  const t = textesEspaces[langue];
  const usager = await usagerCourant();
  if (!usager) {
    return (
      <Bloc id="journal-titre" titre={t.journal.titre}>
        <p>{texteRiche(t.journal.connexion, { lien: (texte) => <Lien href="/compte/connexion">{texte}</Lien> })}</p>
      </Bloc>
    );
  }
  const { journal: sorties, activitesCharge } = await journalEtActivitesChargeDe(usager.id);
  const aujourdhui = dateDuJour(new Date());
  const synthese = syntheseCharge(sorties, aujourdhui);
  const resume = resumeChargeJournal(activitesCharge, aujourdhui);
  const charge = resume.charge;
  const chiffres = [
    [new Intl.NumberFormat(intlLocale[langue]).format(synthese.sorties), t.totaux.sorties],
    [`${formaterKm(synthese.distanceM, langue)} km`, t.totaux.distance],
    [`${formaterKm(synthese.semaineM, langue)} km`, t.totaux.semaine],
    [`${formaterKm(synthese.semainePrecedenteMemeJourM, langue)} km`, t.totaux.memeJour],
    [`${formaterKm(synthese.semainePrecedenteM, langue)} km`, t.totaux.precedente],
  ] as const;
  return (
    <Bloc id="journal-titre" titre={t.totaux.titre}>
      <ul className="resume-grille">
        {chiffres.map(([valeur, libelle]) => (
          <li key={libelle}>
            <strong>{valeur}</strong>
            <span>{libelle}</span>
          </li>
        ))}
      </ul>
      <p>{t.totaux.lecture[synthese.charge]}</p>
      <div className="pile">
        <h3>{t.resumeCharge.titre}</h3>
        <p>{remplir(t.resumeCharge.duree, { duree: formaterTemps(resume.dureeS) })}</p>
        <p>
          {remplir(t.resumeCharge.charge, {
            charge:
              charge.etat === 'vide' ? t.resumeCharge.vide : libelleChargeEtat(charge.valeur, charge.etat, langue),
          })}
        </p>
        <p>
          {remplir(t.resumeCharge.couverture, {
            connues: formaterEntier(charge.connues, langue),
            total: formaterEntier(charge.connues + charge.inconnues, langue),
          })}
        </p>
        <p className="small">{t.resumeCharge.note}</p>
      </div>
      <p className="small">{t.totaux.note}</p>
    </Bloc>
  );
}

function BlocAide({ langue }: { langue: Locale }) {
  const t = textesEspaces[langue].aide;
  return (
    <Bloc id="aide-titre" titre={t.titre}>
      <p>{t.texte}</p>
      <p>
        <Lien href="/mon-espace/intelligence">
          {langue === 'en' ? 'Open training intelligence' : 'Ouvrir l’intelligence d’entraînement'}
        </Lien>
      </p>
    </Bloc>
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
  const t = textesEspaces[langue];
  return (
    <>
      <PageHero
        kicker={positionnementDe(langue)}
        title={TITRE_HUB[langue]}
        lead={signatureDe(langue)}
        crumbs={[{ href: '/', label: getT(langue)('nav.home') }, { label: TITRE_HUB[langue] }]}
      />
      <section className="sec">
        <div className="wrap pile">
          <p>
            {t.introduction} {paiementPret(process.env) ? null : `${t.paiementCoupe} `}
            <Lien href="/abonnement">{t.voirCoaching}</Lien>
          </p>
          <section aria-labelledby="parcours-titre">
            <h2 id="parcours-titre">{t.parcours.titre}</h2>
            <ul className="liste-simple">
              <li>
                <Lien href="/mon-espace/sorties">{t.parcours.journal}</Lien>
              </li>
              <li>
                <Lien href="/mon-espace/performance">{t.parcours.performance}</Lien>
              </li>
              <li>
                <Lien href="/mon-espace/plans">{t.parcours.plans}</Lien>
              </li>
              <li>
                <Lien href="/mon-espace/coach">{t.parcours.coach}</Lien>
              </li>
              <li>
                <Lien href="/mon-espace/partenaire">{t.parcours.partenaire}</Lien>
              </li>
              <li>
                <Lien href="/reseau-professionnels">{t.parcours.reseau}</Lien>
              </li>
            </ul>
          </section>
          <section aria-labelledby="application-titre">
            <h2 id="application-titre">{t.application.titre}</h2>
            <p>{t.application.texte}</p>
          </section>
          <ul className="grid grid--4 espaces">
            {ESPACES.map((espace) => {
              const etat = etatDe(espace, langue);
              return (
                <li key={espace.id}>
                  <article className="card">
                    <h2>
                      <Lien href={espace.href}>{espace.titre[langue]}</Lien>
                    </h2>
                    <p>{espace.resume[langue]}</p>
                    {etat ? <p className="card__meta">{etat}</p> : null}
                  </article>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </>
  );
}
