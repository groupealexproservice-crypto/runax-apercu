import Link from 'next/link';
import { periodeEnClair } from '@/components/campagnes/libelles';
import {
  Acces,
  CodesDuPartenariat,
  EtatDuPartenariat,
  FinDAccord,
  FormulaireAccord,
  FormulaireMarque,
  FormulairePartenariat,
  LotsDuPartenariat,
  RelierChallenge,
} from './FormulairesMarque';
import { ACCES_CODE, etatDeConfirmation, nomDuTirage } from './libelles';
import { TIRAGE_FINAL } from '@/lib/domain/concours';
import { formaterEntier } from '@/lib/domain/formats';
import { formaterMontant } from '@/lib/domain/taxes';
import { formaterDateLongue, formaterJour } from '@/lib/domain/validation';
import { accorder } from '@/lib/i18n/remplir';
import type { AvantageStocke, LotStocke } from '@/lib/serveur/modele-decrit';
import { nomsDesManques, type FicheMarque, type FichePartenariat } from '@/lib/serveur/partenaires';

/** Parties de la fiche d'une marque, pour l'équipe (app/administration/partenaires/[id]). En français seulement. */

type Fiche = { marque: FicheMarque };

export function AccordDeMarque({ marque }: Fiche) {
  const { statut, accordLe, accordReference, termineeLe } = marque;
  return (
    <section aria-labelledby="accord-titre">
      <h2 id="accord-titre">Accord</h2>
      {statut === 'active' && accordLe ? (
        <>
          <p>
            Signé le {formaterDateLongue(accordLe, 'fr')}. Référence : {accordReference}
          </p>
          <details className="signalement">
            <summary>Noter un nouvel accord</summary>
            <FormulaireAccord marqueId={marque.id} libelle="Noter ce nouvel accord" />
          </details>
          <FinDAccord marqueId={marque.id} />
        </>
      ) : (
        <>
          {statut === 'terminee' && termineeLe ? <p>Terminé le {formaterJour(termineeLe, 'fr')}.</p> : null}
          <p className="callout">Rien ne s’affiche au public avant un accord signé.</p>
          <FormulaireAccord marqueId={marque.id} libelle="Noter l’accord signé" />
        </>
      )}
    </section>
  );
}

export function AccesDeMarque({ marque }: Fiche) {
  return (
    <section aria-labelledby="acces-titre">
      <h2 id="acces-titre">Accès à l’espace partenaire</h2>
      {marque.statut === 'active' ? (
        <>
          <p>La marque y lit des totaux et confirme ses lots. Elle n’y voit aucun nom.</p>
          <Acces
            marqueId={marque.id}
            acces={marque.acces.map(({ usagerId, pseudo, ouvertLe }) => ({
              usagerId,
              pseudo,
              ligne: `depuis le ${formaterJour(ouvertLe, 'fr')}`,
            }))}
          />
        </>
      ) : (
        <p>Un accès s’ouvre après un accord signé.</p>
      )}
    </section>
  );
}

export function FicheDeMarque({ marque }: Fiche) {
  const { nom, site, presentationFr, presentationEn } = marque;
  return (
    <section aria-labelledby="fiche-titre">
      <h2 id="fiche-titre">Fiche</h2>
      <FormulaireMarque marqueId={marque.id} valeurs={{ nom, site: site ?? '', presentationFr, presentationEn }} />
    </section>
  );
}

function sansChallenge({ demonstration, partenariats }: FicheMarque): string {
  if (partenariats.length > 0) return 'Tous les challenges ouverts sont déjà reliés à cette marque.';
  return demonstration
    ? 'Aucun challenge d’exemple n’est ouvert.'
    : 'Aucun challenge à relier. Préparez d’abord un challenge.';
}

export function ChallengesDeMarque({ marque }: Fiche) {
  return (
    <section aria-labelledby="challenges-titre">
      <h2 id="challenges-titre">Challenges soutenus</h2>
      {marque.campagnesLibres.length > 0 ? (
        <RelierChallenge
          marqueId={marque.id}
          challenges={marque.campagnesLibres.map(({ id, titreFr, statut }) => ({
            valeur: id,
            libelle: statut === 'brouillon' ? `${titreFr} (brouillon)` : titreFr,
          }))}
        />
      ) : (
        <p>{sansChallenge(marque)}</p>
      )}
    </section>
  );
}

const enDollars = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');

function ligneDeLot(lot: LotStocke) {
  const nombre = accorder({ un: '{n} lot', plusieurs: '{n} lots' }, lot.quantite, 'fr');
  const valeur = lot.valeurCents === null ? '' : `, ${formaterMontant(lot.valeurCents)} chacun`;
  const tirage = lot.semaine === TIRAGE_FINAL ? 'tirage final' : `tirage de la semaine ${lot.semaine}`;
  return {
    id: lot.id,
    titre: lot.titreFr,
    lignes: [`${nombre}${valeur}, ${tirage}`, etatDeConfirmation(lot)],
    confirme: lot.confirmeLe !== null,
    valeurs: {
      titreFr: lot.titreFr,
      titreEn: lot.titreEn,
      detailsFr: lot.detailsFr,
      detailsEn: lot.detailsEn,
      quantite: String(lot.quantite),
      valeur: lot.valeurCents === null ? '' : enDollars(lot.valeurCents),
      semaine: String(lot.semaine),
    },
  };
}

function ligneDeCode(code: AvantageStocke & { remis: number }) {
  const { titreFr, titreEn, conditionsFr, conditionsEn, debut, fin, acces } = code;
  const lectures = accorder({ un: 'Lu par {n} personne', plusieurs: 'Lu par {n} personnes' }, code.remis, 'fr');
  return {
    id: code.id,
    titre: titreFr,
    lignes: [
      `${code.code}. ${periodeEnClair(code, 'fr')}. ${ACCES_CODE[acces]}.`,
      etatDeConfirmation(code),
      code.utilisations === null
        ? `${lectures}. Utilisations : la marque ne les a pas encore données.`
        : `${lectures}. Utilisé ${formaterEntier(code.utilisations, 'fr')} fois, d’après la marque.`,
    ],
    confirme: code.confirmeLe !== null,
    valeurs: { titreFr, titreEn, conditionsFr, conditionsEn, code: code.code, debut, fin, acces },
  };
}

function texteDeLEtat({ statut, approuveLe }: FichePartenariat): string {
  if (statut === 'approuve' && approuveLe) return `Approuvé le ${formaterJour(approuveLe, 'fr')}.`;
  return statut === 'retire' ? 'Retiré des pages.' : 'En préparation : rien ne s’affiche encore.';
}

/** Un challenge soutenu : ce qui s'affiche, ce qui est convenu, les lots et les codes. */
export function PartenariatDeMarque({ marque, partenariat }: Fiche & { partenariat: FichePartenariat }) {
  const { id, campagne, semaines, lots, avantages } = partenariat;
  const cible = { marqueId: marque.id, partenariatId: id };
  const tirages = [
    ...semaines.map((semaine) => {
      const periode = periodeEnClair(semaine, 'fr');
      return {
        valeur: String(semaine.numero),
        libelle: `${nomDuTirage(semaine.numero)}, ${periode.charAt(0).toLowerCase()}${periode.slice(1)}`,
      };
    }),
    { valeur: String(TIRAGE_FINAL), libelle: nomDuTirage(TIRAGE_FINAL) },
  ];
  return (
    <section aria-labelledby={`partenariat-${id}`}>
      <h2 id={`partenariat-${id}`}>{campagne.titreFr}</h2>
      <p>
        <Link href={`/challenges/${campagne.slug}`}>Voir la page du challenge</Link>
      </p>
      <EtatDuPartenariat
        marqueId={marque.id}
        id={id}
        statut={partenariat.statut}
        texte={texteDeLEtat(partenariat)}
        manques={partenariat.manques.length > 0 ? nomsDesManques(partenariat.manques) : ''}
      />
      <h3>Textes</h3>
      <FormulairePartenariat
        {...cible}
        valeurs={{ texteFr: partenariat.texteFr, texteEn: partenariat.texteEn, brief: partenariat.brief }}
      />
      <h3>Lots</h3>
      <p>
        <Link href={`/administration/challenges/${campagne.id}/concours`}>Règles et tirages de ce challenge</Link>
      </p>
      <LotsDuPartenariat {...cible} lots={lots.map(ligneDeLot)} tirages={tirages} />
      <h3>Codes</h3>
      <CodesDuPartenariat {...cible} codes={avantages.map(ligneDeCode)} />
    </section>
  );
}
