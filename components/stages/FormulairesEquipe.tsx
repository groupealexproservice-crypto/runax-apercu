'use client';

import { useActionState } from 'react';
import { ChampChoix, ChampTexte, ChampZone } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { enregistrerJours, enregistrerStage, noterEcrit } from '@/lib/actions/stages-equipe';
import { SLUG_MAX } from '@/lib/domain/campagnes';
import { libelleNiveau } from '@/lib/domain/camps-interet';
import { FUSEAUX_PROPOSES, nomDuFuseau } from '@/lib/domain/fuseaux';
import {
  champDuJour,
  LONGUEURS_JOUR,
  LONGUEURS_STAGE,
  NIVEAUX_STAGE,
  TEXTES_JOUR,
  type JourStage,
  type SaisieStage,
} from '@/lib/domain/stages';

/** Formulaires de l'équipe pour les stages. Pages d'administration en français seulement. */

const TEXTES = [
  { champ: 'titre', libelle: 'Titre' },
  { champ: 'resume', libelle: 'Résumé', indice: 'Une phrase, dans le catalogue et les résultats de recherche.' },
  { champ: 'lieu', libelle: 'Lieu', indice: 'Ville et pays. L’adresse exacte peut rester dans la description.' },
  { champ: 'description', libelle: 'Description', lignes: 5 },
  {
    champ: 'encadrement',
    libelle: 'Organisation et encadrement',
    indice: 'Qui organise, qui encadre, avec quels titres vérifiés.',
    lignes: 4,
  },
  {
    champ: 'conditions',
    libelle: 'Conditions',
    indice: 'Âge, matériel, assurance, annulation. Aucune somme d’argent : rien ne se vend ici.',
    lignes: 5,
  },
] as const;

const LANGUES = [
  { suffixe: 'Fr', nom: 'français', lang: undefined },
  { suffixe: 'En', nom: 'anglais', lang: 'en' },
] as const;

export function FormulaireStage({
  stageId,
  vuLe,
  valeurs,
  publie = false,
}: {
  stageId?: string;
  /** État affiché : le serveur refuse la correction s'il a changé depuis. */
  vuLe?: string;
  valeurs: SaisieStage;
  publie?: boolean;
}) {
  const { cadre, id, v, e } = useFormulaire(enregistrerStage, valeurs);
  return (
    <Cadre cadre={cadre} libelle={stageId ? 'Enregistrer la fiche' : 'Créer le brouillon'}>
      {stageId ? <input type="hidden" name="stageId" value={stageId} /> : null}
      {vuLe ? <input type="hidden" name="vuLe" value={vuLe} /> : null}
      {publie ? (
        <input type="hidden" name="slug" value={valeurs.slug} />
      ) : (
        <ChampTexte
          id={`${id}-slug`}
          nom="slug"
          label="Adresse de la page"
          indice={`Elle suit « /espaces/camps/ » : lettres sans accent, chiffres et traits d’union, ${SLUG_MAX} caractères au plus. Vide, elle vient du titre français.`}
          defaut={v.slug}
          erreur={e.slug}
          maxLength={SLUG_MAX}
        />
      )}
      <div className="grid grid--2">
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
      <div className="grid grid--2">
        <ChampChoix
          id={`${id}-fuseau`}
          nom="fuseau"
          label="Heure locale"
          defaut={v.fuseau}
          erreur={e.fuseau}
          options={[...new Set([...FUSEAUX_PROPOSES, valeurs.fuseau])].map((fuseau) => ({
            valeur: fuseau,
            libelle: nomDuFuseau(fuseau, 'fr'),
          }))}
        />
        <ChampChoix
          id={`${id}-niveau`}
          nom="niveau"
          label="Niveau"
          defaut={v.niveau}
          erreur={e.niveau}
          options={NIVEAUX_STAGE.map((niveau) => ({ valeur: niveau, libelle: libelleNiveau(niveau, 'fr') }))}
        />
      </div>
      <div className="grid grid--2">
        <ChampTexte
          id={`${id}-places`}
          nom="places"
          label="Places"
          indice="Nombre annoncé sur la page."
          inputMode="numeric"
          defaut={v.places}
          erreur={e.places}
        />
        <ChampTexte
          id={`${id}-demandesMax`}
          nom="demandesMax"
          label="Nombre maximal de demandes"
          indice="Vide : sans limite. Il ne se montre pas au public."
          inputMode="numeric"
          defaut={v.demandesMax}
          erreur={e.demandesMax}
        />
      </div>
      <ChampTexte
        id={`${id}-contact`}
        nom="contact"
        type="email"
        label="Adresse de contact"
        indice="Publique, sur la page du stage. Un parent ou un tuteur écrit ici pour une personne mineure."
        defaut={v.contact}
        erreur={e.contact}
      />
      {LANGUES.map(({ suffixe, nom, lang }) => (
        <fieldset key={suffixe} className="form">
          <legend className="carte-titre">Textes en {nom}</legend>
          {TEXTES.map((texte) => {
            const champ = `${texte.champ}${suffixe}` as const;
            const commun = {
              id: `${id}-${champ}`,
              nom: champ,
              label: `${texte.libelle} en ${nom}`,
              indice: 'indice' in texte ? texte.indice : undefined,
              lang,
              defaut: v[champ],
              erreur: e[champ],
              maxLength: LONGUEURS_STAGE[texte.champ],
            };
            return 'lignes' in texte ? (
              <ChampZone key={champ} {...commun} rows={texte.lignes} />
            ) : (
              <ChampTexte key={champ} {...commun} requis={champ === 'titreFr'} />
            );
          })}
        </fieldset>
      ))}
    </Cadre>
  );
}

/** Programme de chaque jour. Une journée laissée vide reste à écrire ; elle empêche la publication. */
export function FormulaireProgramme({
  stageId,
  vuLe,
  jours,
}: {
  stageId: string;
  vuLe: string;
  /** Toutes les journées du stage, avec leur date en clair. */
  jours: readonly (JourStage & { date: string })[];
}) {
  const depart = Object.fromEntries(
    jours.flatMap((jour) => TEXTES_JOUR.map((champ) => [champDuJour(jour.numero, champ), jour[champ]])),
  );
  const { cadre, id, v, e } = useFormulaire(enregistrerJours, depart);
  return (
    <Cadre cadre={cadre} libelle="Enregistrer le programme">
      <input type="hidden" name="stageId" value={stageId} />
      <input type="hidden" name="vuLe" value={vuLe} />
      <input type="hidden" name="jours" value={jours.length} />
      {jours.map(({ numero, date }) => (
        <fieldset key={numero} className="form">
          <legend className="carte-titre">
            Jour {numero}, {date}
          </legend>
          {LANGUES.map(({ suffixe, nom, lang }) => {
            const [titre, texte] = [champDuJour(numero, `titre${suffixe}`), champDuJour(numero, `texte${suffixe}`)];
            return (
              <div key={suffixe} className="form">
                <ChampTexte
                  id={`${id}-${titre}`}
                  nom={titre}
                  label={`Titre du jour ${numero} en ${nom}`}
                  lang={lang}
                  defaut={v[titre]}
                  erreur={e[titre]}
                  maxLength={LONGUEURS_JOUR.titre}
                />
                <ChampZone
                  id={`${id}-${texte}`}
                  nom={texte}
                  label={`Programme du jour ${numero} en ${nom}`}
                  lang={lang}
                  defaut={v[texte]}
                  erreur={e[texte]}
                  maxLength={LONGUEURS_JOUR.texte}
                  rows={4}
                />
              </div>
            );
          })}
        </fieldset>
      ))}
    </Cadre>
  );
}

/** « Je lui ai écrit », dans la ligne d'une personne ; elle voit cette note sur la page du stage. */
export function NoteDeContact({
  stageId,
  usagerId,
  pseudo,
  ecritLe,
}: {
  stageId: string;
  usagerId: string;
  pseudo: string;
  /** Jour noté, en clair ; null si rien n'est noté. */
  ecritLe: string | null;
}) {
  const [etat, envoyer, enCours] = useActionState(noterEcrit, {});
  const libelle = ecritLe ? 'Retirer la note' : 'Noter que je lui ai écrit';
  return (
    <div>
      {ecritLe ? <p>Écrit le {ecritLe}</p> : null}
      <form action={envoyer}>
        <input type="hidden" name="stageId" value={stageId} />
        <input type="hidden" name="usagerId" value={usagerId} />
        <button
          className="btn btn--sm btn--ghost"
          type="submit"
          name="geste"
          value={ecritLe ? 'retirer' : 'ecrit'}
          disabled={enCours}
          aria-label={`${libelle} (${pseudo})`}
        >
          {libelle}
        </button>
      </form>
      <ReponseDeListe etat={etat} />
    </div>
  );
}
