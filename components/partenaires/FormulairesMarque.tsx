'use client';

import { useActionState, useId } from 'react';
import { ChampCase, ChampChoix, ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { VoletDeGeste } from '@/components/ui/GesteConfirme';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import {
  enregistrerAccord,
  enregistrerCodeDeMarque,
  enregistrerLotDeMarque,
  enregistrerMarque,
  enregistrerPartenariat,
  gererDemande,
  gererMarque,
} from '@/lib/actions/partenaires-equipe';
import {
  ACCES_AVANTAGE,
  BRIEF_MAX,
  CODE_MAX,
  DETAILS_LOT_MAX,
  NOM_MARQUE_MAX,
  REFERENCE_MAX,
  SITE_MARQUE_MAX,
  TEXTE_PARTENAIRE_MAX,
  TITRE_LOT_MAX,
  type SaisieAvantage,
  type SaisieLot,
  type SaisieMarque,
  type SaisiePartenariat,
  type StatutPartenariat,
} from '@/lib/domain/partenaires';
import { ACCES_CODE } from './libelles';

/** Formulaires et listes de l'équipe pour les marques partenaires. En français seulement. */

const LANGUES = [
  { fin: 'Fr', nom: 'français', lang: undefined },
  { fin: 'En', nom: 'anglais', lang: 'en' },
] as const;

function Cache(champs: Readonly<Record<string, string>>) {
  return Object.entries(champs).map(([nom, valeur]) => <input key={nom} type="hidden" name={nom} value={valeur} />);
}

/** Nouvelle fiche, ou correction d'une fiche. L'étiquette d'exemple se choisit une fois : elle ne s'enlève plus. */
export function FormulaireMarque({ marqueId, valeurs }: { marqueId?: string; valeurs?: SaisieMarque }) {
  const { cadre, id, v, e } = useFormulaire(enregistrerMarque, {
    nom: '',
    site: '',
    presentationFr: '',
    presentationEn: '',
    demonstration: '',
    ...valeurs,
  });
  return (
    <Cadre cadre={cadre} libelle={marqueId ? 'Enregistrer la fiche' : 'Créer la fiche'}>
      {marqueId ? <Cache marqueId={marqueId} /> : null}
      <ChampTexte
        id={`${id}-nom`}
        nom="nom"
        label="Nom de la marque"
        defaut={v.nom}
        erreur={e.nom}
        maxLength={NOM_MARQUE_MAX}
        requis
      />
      <ChampTexte
        id={`${id}-site`}
        nom="site"
        label="Site"
        indice="Adresse complète, avec https://. Vide : aucun lien."
        defaut={v.site}
        erreur={e.site}
        maxLength={SITE_MARQUE_MAX}
      />
      {LANGUES.map(({ fin, nom, lang }) => (
        <ChampZone
          key={fin}
          id={`${id}-presentation${fin}`}
          nom={`presentation${fin}`}
          label={`Présentation en ${nom}`}
          indice="Lue sur la page Partenaires."
          lang={lang}
          defaut={v[`presentation${fin}`]}
          erreur={e[`presentation${fin}`]}
          maxLength={TEXTE_PARTENAIRE_MAX}
          rows={2}
        />
      ))}
      {marqueId ? null : (
        <ChampCase
          id={`${id}-exemple`}
          nom="demonstration"
          label="C’est un exemple : cette marque n’existe pas"
          defaut={v.demonstration === 'on'}
        />
      )}
    </Cadre>
  );
}

export function FormulaireAccord({ marqueId, libelle }: { marqueId: string; libelle: string }) {
  const { cadre, id, v, e } = useFormulaire(enregistrerAccord, { accordLe: '', accordReference: '' });
  return (
    <Cadre cadre={cadre} libelle={libelle}>
      <Cache marqueId={marqueId} />
      <ChampTexte
        id={`${id}-date`}
        nom="accordLe"
        type="date"
        label="Date de signature"
        defaut={v.accordLe}
        erreur={e.accordLe}
        requis
      />
      <ChampTexte
        id={`${id}-reference`}
        nom="accordReference"
        label="Référence du document"
        indice="Où l’équipe le garde. Le document lui-même ne se dépose pas ici."
        defaut={v.accordReference}
        erreur={e.accordReference}
        maxLength={REFERENCE_MAX}
        requis
      />
    </Cadre>
  );
}

export function FinDAccord({ marqueId }: { marqueId: string }) {
  const [etat, envoyer, enCours] = useActionState(gererMarque, {});
  return (
    <VoletDeGeste
      envoyer={envoyer}
      enCours={enCours}
      etat={etat}
      champs={{ marqueId, geste: 'terminer' }}
      titre="Terminer l’accord"
      avertissement="La marque quitte les pages publiques et ses accès se ferment. Ses textes, ses lots et ses codes restent dans cette fiche."
      bouton="Terminer maintenant"
    />
  );
}

/** Comptes à qui l'espace de la marque est ouvert. */
export function Acces({
  marqueId,
  acces,
}: {
  marqueId: string;
  acces: readonly { usagerId: string; pseudo: string; ligne: string }[];
}) {
  const [fermeture, fermer, enFermeture] = useActionState(gererMarque, {});
  const [ouverture, ouvrir, enOuverture] = useActionState(gererMarque, {});
  const id = useId();
  return (
    <>
      <ReponseDeListe etat={fermeture} />
      {acces.length === 0 ? (
        <p>Aucun compte n’y a accès.</p>
      ) : (
        <ul className="liste-gestion">
          {acces.map(({ usagerId, pseudo, ligne }) => (
            <li key={usagerId}>
              <p>
                <strong>{pseudo}</strong> <span className="small">{ligne}</span>
              </p>
              <form action={fermer}>
                <Cache marqueId={marqueId} id={usagerId} />
                <button
                  className="btn btn--ghost btn--sm"
                  type="submit"
                  name="geste"
                  value="fermer-acces"
                  disabled={enFermeture}
                  aria-label={`Fermer l’accès (${pseudo})`}
                >
                  Fermer l’accès
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <form action={ouvrir} className="form" noValidate>
        <Cache marqueId={marqueId} />
        <ChampTexte
          id={`${id}-pseudo`}
          nom="pseudo"
          label="Ouvrir l’accès à un compte"
          indice="Son pseudo entier. La personne doit avoir un compte, avec une adresse confirmée."
          defaut={ouverture.valeurs?.pseudo ?? ''}
          requis
        />
        <MessageForm etat={ouverture} id={`${id}-message`} />
        <div className="btn-row">
          <button className="btn btn--primary" type="submit" name="geste" value="ouvrir-acces" disabled={enOuverture}>
            Ouvrir l’accès
          </button>
        </div>
      </form>
    </>
  );
}

export function RelierChallenge({
  marqueId,
  challenges,
}: {
  marqueId: string;
  challenges: readonly { valeur: string; libelle: string }[];
}) {
  const [etat, envoyer, enCours] = useActionState(gererMarque, {});
  const id = useId();
  return (
    <form action={envoyer} className="form">
      <Cache marqueId={marqueId} />
      <ChampChoix
        id={`${id}-challenge`}
        nom="campagneId"
        label="Relier un challenge"
        defaut={etat.valeurs?.campagneId}
        options={challenges}
      />
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button className="btn btn--ghost" type="submit" name="geste" value="relier" disabled={enCours}>
          Relier ce challenge
        </button>
      </div>
    </form>
  );
}

/** Approuver un partenariat, ou le retirer des pages. La réponse se lit là où le bouton a changé. */
export function EtatDuPartenariat({
  marqueId,
  id,
  statut,
  texte,
  manques,
}: {
  marqueId: string;
  id: string;
  statut: StatutPartenariat;
  /** Où en est le partenariat, en une phrase. */
  texte: string;
  /** Ce qui manque avant d'approuver ; vide si rien. */
  manques: string;
}) {
  const [etat, envoyer, enCours] = useActionState(gererMarque, {});
  const champs = { marqueId, id };
  return (
    <>
      <p>{texte}</p>
      <ReponseDeListe etat={etat} />
      {statut === 'approuve' ? (
        <VoletDeGeste
          envoyer={envoyer}
          enCours={enCours}
          champs={{ ...champs, geste: 'retirer' }}
          titre="Retirer des pages"
          avertissement="Le texte, les lots et les codes de la marque quittent la page du challenge. Tout reste dans cette fiche."
          bouton="Retirer maintenant"
        />
      ) : manques === '' ? (
        <form action={envoyer}>
          <Cache {...champs} />
          <button className="btn btn--primary" type="submit" name="geste" value="approuver" disabled={enCours}>
            Approuver le partenariat
          </button>
        </form>
      ) : (
        <p className="callout">Avant d’approuver, il manque {manques}.</p>
      )}
    </>
  );
}

export function FormulairePartenariat({
  marqueId,
  partenariatId,
  valeurs,
}: {
  marqueId: string;
  partenariatId: string;
  valeurs: SaisiePartenariat;
}) {
  const { cadre, id, v, e } = useFormulaire(enregistrerPartenariat, { ...valeurs });
  return (
    <Cadre cadre={cadre} libelle="Enregistrer les textes">
      <Cache marqueId={marqueId} partenariatId={partenariatId} />
      {LANGUES.map(({ fin, nom, lang }) => (
        <ChampZone
          key={fin}
          id={`${id}-texte${fin}`}
          nom={`texte${fin}`}
          label={`Texte de la page du challenge, en ${nom}`}
          lang={lang}
          defaut={v[`texte${fin}`]}
          erreur={e[`texte${fin}`]}
          maxLength={TEXTE_PARTENAIRE_MAX}
          rows={2}
        />
      ))}
      <ChampZone
        id={`${id}-brief`}
        nom="brief"
        label="Ce qui est convenu"
        indice="Lu par l’équipe et par la marque seulement."
        defaut={v.brief}
        erreur={e.brief}
        maxLength={BRIEF_MAX}
        rows={4}
      />
    </Cadre>
  );
}

type Choix = readonly { valeur: string; libelle: string }[];

function FormulaireLot({
  marqueId,
  partenariatId,
  lotId,
  valeurs,
  tirages,
}: {
  marqueId: string;
  partenariatId: string;
  lotId?: string;
  valeurs?: SaisieLot;
  tirages: Choix;
}) {
  const { cadre, id, v, e } = useFormulaire(enregistrerLotDeMarque, {
    titreFr: '',
    titreEn: '',
    detailsFr: '',
    detailsEn: '',
    quantite: '1',
    valeur: '',
    semaine: tirages[0]?.valeur ?? '0',
    ...valeurs,
  });
  return (
    <Cadre cadre={cadre} libelle={lotId ? 'Enregistrer le lot' : 'Ajouter le lot'}>
      <Cache marqueId={marqueId} partenariatId={partenariatId} {...(lotId ? { lotId } : {})} />
      {LANGUES.map(({ fin, nom, lang }) => (
        <ChampTexte
          key={`titre${fin}`}
          id={`${id}-titre${fin}`}
          nom={`titre${fin}`}
          label={`Nom du lot en ${nom}`}
          lang={lang}
          defaut={v[`titre${fin}`]}
          erreur={e[`titre${fin}`]}
          maxLength={TITRE_LOT_MAX}
          requis
        />
      ))}
      {LANGUES.map(({ fin, nom, lang }) => (
        <ChampZone
          key={`details${fin}`}
          id={`${id}-details${fin}`}
          nom={`details${fin}`}
          label={`Détails en ${nom}`}
          lang={lang}
          defaut={v[`details${fin}`]}
          erreur={e[`details${fin}`]}
          maxLength={DETAILS_LOT_MAX}
          rows={2}
        />
      ))}
      <div className="champs-cote-a-cote">
        <ChampTexte
          id={`${id}-quantite`}
          nom="quantite"
          label="Nombre de lots"
          inputMode="numeric"
          defaut={v.quantite}
          erreur={e.quantite}
          requis
        />
        <ChampTexte
          id={`${id}-valeur`}
          nom="valeur"
          label="Valeur d’un lot, en dollars"
          inputMode="decimal"
          defaut={v.valeur}
          erreur={e.valeur}
        />
      </div>
      <ChampChoix
        id={`${id}-semaine`}
        nom="semaine"
        label="Tirage"
        defaut={v.semaine}
        erreur={e.semaine}
        options={tirages}
      />
    </Cadre>
  );
}

function FormulaireCode({
  marqueId,
  partenariatId,
  avantageId,
  valeurs,
}: {
  marqueId: string;
  partenariatId: string;
  avantageId?: string;
  valeurs?: SaisieAvantage;
}) {
  const { cadre, id, v, e } = useFormulaire(enregistrerCodeDeMarque, {
    titreFr: '',
    titreEn: '',
    conditionsFr: '',
    conditionsEn: '',
    code: '',
    debut: '',
    fin: '',
    acces: ACCES_AVANTAGE[0] as string,
    ...valeurs,
  });
  return (
    <Cadre cadre={cadre} libelle={avantageId ? 'Enregistrer le code' : 'Ajouter le code'}>
      <Cache marqueId={marqueId} partenariatId={partenariatId} {...(avantageId ? { avantageId } : {})} />
      <ChampTexte
        id={`${id}-code`}
        nom="code"
        label="Code"
        indice="Le même pour tous : lettres sans accent, chiffres et tirets."
        defaut={v.code}
        erreur={e.code}
        maxLength={CODE_MAX}
        requis
      />
      {LANGUES.map(({ fin, nom, lang }) => (
        <ChampTexte
          key={`titre${fin}`}
          id={`${id}-titre${fin}`}
          nom={`titre${fin}`}
          label={`Ce qu’il donne, en ${nom}`}
          lang={lang}
          defaut={v[`titre${fin}`]}
          erreur={e[`titre${fin}`]}
          maxLength={TITRE_LOT_MAX}
          requis
        />
      ))}
      {LANGUES.map(({ fin, nom, lang }) => (
        <ChampZone
          key={`conditions${fin}`}
          id={`${id}-conditions${fin}`}
          nom={`conditions${fin}`}
          label={`Conditions en ${nom}`}
          lang={lang}
          defaut={v[`conditions${fin}`]}
          erreur={e[`conditions${fin}`]}
          maxLength={DETAILS_LOT_MAX}
          rows={2}
          requis
        />
      ))}
      <div className="champs-cote-a-cote">
        <ChampTexte
          id={`${id}-debut`}
          nom="debut"
          type="date"
          label="Premier jour"
          defaut={v.debut}
          erreur={e.debut}
          requis
        />
        <ChampTexte id={`${id}-fin`} nom="fin" type="date" label="Dernier jour" defaut={v.fin} erreur={e.fin} requis />
      </div>
      <ChampChoix
        id={`${id}-acces`}
        nom="acces"
        label="Qui peut le lire"
        defaut={v.acces}
        erreur={e.acces}
        options={ACCES_AVANTAGE.map((acces) => ({ valeur: acces, libelle: ACCES_CODE[acces] }))}
      />
    </Cadre>
  );
}

export interface LigneOfferte<Saisie> {
  id: string;
  titre: string;
  /** Une phrase par information, dans l'ordre où elles se lisent. */
  lignes: readonly string[];
  confirme: boolean;
  valeurs: Saisie;
}

/** Une ligne de lot ou de code : ce qu'il est, sa confirmation, sa correction et son retrait. */
function LigneDeMarque<Saisie>({
  marqueId,
  type,
  ligne,
  envoyer,
  enCours,
  correction,
}: {
  marqueId: string;
  type: 'lot' | 'avantage';
  ligne: LigneOfferte<Saisie>;
  envoyer: (formData: FormData) => void;
  enCours: boolean;
  correction: React.ReactNode;
}) {
  const libelle = ligne.confirme ? 'Retirer la confirmation' : 'Noter la confirmation';
  return (
    <li>
      <div>
        <p>
          <strong>{ligne.titre}</strong>
        </p>
        {ligne.lignes.map((texte) => (
          <p key={texte} className="small">
            {texte}
          </p>
        ))}
      </div>
      <form action={envoyer}>
        <Cache marqueId={marqueId} type={type} id={ligne.id} />
        <button
          className="btn btn--ghost btn--sm"
          type="submit"
          name="geste"
          value={ligne.confirme ? 'deconfirmer' : 'confirmer'}
          disabled={enCours}
          aria-label={`${libelle} (${ligne.titre})`}
        >
          {libelle}
        </button>
      </form>
      <details className="signalement">
        <summary>
          Corriger<span className="visually-hidden"> ({ligne.titre})</span>
        </summary>
        <p className="field__hint">Une correction retire la confirmation : la marque avait confirmé l’ancien texte.</p>
        {correction}
        <VoletDeGeste
          envoyer={envoyer}
          enCours={enCours}
          champs={{ marqueId, id: ligne.id, geste: type === 'lot' ? 'supprimer-lot' : 'supprimer-code' }}
          titre="Supprimer"
          avertissement={
            type === 'lot'
              ? 'Le lot quitte cette fiche et la page du challenge.'
              : 'Le code quitte cette fiche et la page du challenge, avec le nombre de personnes qui l’ont lu.'
          }
          bouton="Supprimer définitivement"
        />
      </details>
    </li>
  );
}

export function LotsDuPartenariat({
  marqueId,
  partenariatId,
  lots,
  tirages,
}: {
  marqueId: string;
  partenariatId: string;
  lots: readonly LigneOfferte<SaisieLot>[];
  tirages: Choix;
}) {
  const [etat, envoyer, enCours] = useActionState(gererMarque, {});
  const cible = { marqueId, partenariatId, tirages };
  return (
    <>
      <ReponseDeListe etat={etat} />
      {lots.length === 0 ? (
        <p>Aucun lot.</p>
      ) : (
        <ul className="liste-gestion">
          {lots.map((lot) => (
            <LigneDeMarque
              key={lot.id}
              marqueId={marqueId}
              type="lot"
              ligne={lot}
              envoyer={envoyer}
              enCours={enCours}
              correction={<FormulaireLot {...cible} lotId={lot.id} valeurs={lot.valeurs} />}
            />
          ))}
        </ul>
      )}
      <details className="signalement">
        <summary>Ajouter un lot</summary>
        <FormulaireLot {...cible} />
      </details>
    </>
  );
}

export function CodesDuPartenariat({
  marqueId,
  partenariatId,
  codes,
}: {
  marqueId: string;
  partenariatId: string;
  codes: readonly LigneOfferte<SaisieAvantage>[];
}) {
  const [etat, envoyer, enCours] = useActionState(gererMarque, {});
  const cible = { marqueId, partenariatId };
  return (
    <>
      <ReponseDeListe etat={etat} />
      {codes.length === 0 ? (
        <p>Aucun code.</p>
      ) : (
        <ul className="liste-gestion">
          {codes.map((code) => (
            <LigneDeMarque
              key={code.id}
              marqueId={marqueId}
              type="avantage"
              ligne={code}
              envoyer={envoyer}
              enCours={enCours}
              correction={<FormulaireCode {...cible} avantageId={code.id} valeurs={code.valeurs} />}
            />
          ))}
        </ul>
      )}
      <details className="signalement">
        <summary>Ajouter un code</summary>
        <FormulaireCode {...cible} />
      </details>
    </>
  );
}

export interface DemandeAffichee {
  id: string;
  entreprise: string;
  nom: string;
  courriel: string;
  message: string;
  lang: string;
  /** « Reçue le 9 décembre 2026. Répondre en anglais. » */
  ligne: string;
  traitee: boolean;
}

/** Demandes du formulaire public. L'équipe répond depuis sa propre messagerie : le site n'écrit à personne. */
export function Demandes({ demandes }: { demandes: readonly DemandeAffichee[] }) {
  const [etat, envoyer, enCours] = useActionState(gererDemande, {});
  return (
    <>
      <ReponseDeListe etat={etat} />
      {demandes.length === 0 ? (
        <p>Aucune demande reçue.</p>
      ) : (
        <ul className="liste-gestion">
          {demandes.map((demande) => (
            <li key={demande.id}>
              <div>
                <h3>{demande.entreprise}</h3>
                <p>
                  {demande.nom}, <a href={`mailto:${demande.courriel}`}>{demande.courriel}</a>
                </p>
                <p className="small">{demande.ligne}</p>
                <p className="texte-libre" lang={demande.lang}>
                  {demande.message}
                </p>
              </div>
              {demande.traitee ? null : (
                <form action={envoyer}>
                  <Cache id={demande.id} />
                  <button
                    className="btn btn--ghost btn--sm"
                    type="submit"
                    name="geste"
                    value="traiter"
                    disabled={enCours}
                    aria-label={`Marquer comme traitée (${demande.entreprise})`}
                  >
                    Marquer comme traitée
                  </button>
                </form>
              )}
              <VoletDeGeste
                envoyer={envoyer}
                enCours={enCours}
                champs={{ id: demande.id, geste: 'supprimer' }}
                titre="Supprimer"
                avertissement="Le nom, l’adresse et le message sont effacés. Ce geste ne s’annule pas."
                bouton="Supprimer la demande"
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
