'use client';

import { useId, useRef, useState } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import {
  NUTRIMENTS,
  libelleNutrimentDeclare,
  libelleNutritionDeclaree,
  syntheseNutritionDeclaree,
  type DeclarationNutrition,
} from '@/lib/domain/nutrition-declaree';
import { fuseauDeLAppareil, jourDans } from '@/lib/domain/fuseaux';
import {
  ALIMENTS_MAX,
  ecrireListe,
  estVide,
  lireListe,
  LISTE_OCTETS_MAX,
  NOM_ALIMENT_MAX,
  type AlimentSaisi,
  type NutrimentSaisi,
  type RefusListe,
} from '@/lib/domain/nutrition-fichier';
import { lireNombre } from '@/lib/domain/sorties';
import { intlLocale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesNutrition } from '@/lib/i18n/textes/nutrition';
import { textesOutils } from '@/lib/i18n/textes/outils';

interface Ligne extends AlimentSaisi {
  id: string;
}
const nouvelle = (n: number): Ligne => ({
  id: `aliment-${n}`,
  nom: '',
  quantite: '',
  unite: 'g',
  base: '100',
  valeurs: {},
});

/** Champ vide : valeur inconnue (null). Texte qui n'est pas un nombre : undefined. */
function lire(brut: string | undefined): number | null | undefined {
  return !brut?.trim() ? null : (lireNombre(brut) ?? undefined);
}

/**
 * Addition de valeurs recopiées par la personne (lib/domain/nutrition-declaree.ts). Tout reste dans la page : aucun envoi,
 * aucun repère ni conseil. La seule trace gardée est le fichier que la personne enregistre elle-même sur son appareil.
 */
export function EtiquettesNutrition() {
  const langue = useLangue();
  const t = textesOutils[langue].nutrition;
  const id = useId();
  const [lignes, setLignes] = useState<Ligne[]>([nouvelle(1)]);
  const [suivant, setSuivant] = useState(2);
  const [annonce, setAnnonce] = useState('');
  const [bilan, setBilan] = useState<{ texte: string; refus: boolean } | null>(null);
  const reprises = useRef(0);
  const garde = textesNutrition[langue];

  const changer = (cible: string, champs: Partial<Ligne>) =>
    setLignes((ls) => ls.map((l) => (l.id === cible ? { ...l, ...champs } : l)));

  const enregistrer = () => {
    const nombre = lignes.filter((l) => !estVide(l)).length;
    if (!nombre) return setBilan({ texte: garde.rien, refus: true });
    const adresse = URL.createObjectURL(new Blob([ecrireListe(lignes, langue)], { type: 'text/csv;charset=utf-8' }));
    const lien = document.createElement('a');
    lien.href = adresse;
    // Date de l'appareil, année d'abord : les fichiers se rangent dans l'ordre.
    lien.download = remplir(garde.nomFichier, { date: jourDans(new Date(), fuseauDeLAppareil()) });
    document.body.append(lien);
    lien.click();
    lien.remove();
    window.setTimeout(() => URL.revokeObjectURL(adresse), 1000);
    setBilan({ texte: remplir(garde.enregistree, { nombre: accorder(garde.aliment, nombre, langue) }), refus: false });
  };

  const reprendre = async (fichier: File | undefined) => {
    if (!fichier) return;
    const refuser = (raison: RefusListe) => setBilan({ texte: garde.refus[raison], refus: true });
    if (fichier.size > LISTE_OCTETS_MAX) return refuser('illisible');
    const lue = lireListe(await fichier.text().catch(() => ''));
    if (!lue.ok) return refuser(lue.raison);
    if (lignes.filter((l) => !estVide(l)).length + lue.aliments.length > ALIMENTS_MAX) return refuser('trop');
    // Rien de ce qui est déjà écrit ne se perd, même pendant la lecture : la liste s'ajoute, les cases vides lui laissent la place.
    const reprise = ++reprises.current;
    const nouvelles = lue.aliments.map((a, i) => ({ ...a, id: `reprise-${reprise}-${i + 1}` }));
    setLignes((ls) => [...ls.filter((l) => !estVide(l)), ...nouvelles]);
    setBilan({
      texte: remplir(garde.reprise, { nombre: accorder(garde.aliment, lue.aliments.length, langue) }),
      refus: false,
    });
  };

  let invalide = false;
  const declarations: DeclarationNutrition[] = [];
  for (const l of lignes) {
    const quantite = lire(l.quantite);
    const base = lire(l.base);
    const valeurs = Object.fromEntries(NUTRIMENTS.map((n) => [n, lire(l.valeurs[n])]));
    if (quantite === undefined || !base || Object.values(valeurs).includes(undefined)) {
      invalide = true;
      continue;
    }
    // Un aliment laissé vide n'est pas une déclaration.
    if (quantite === null && Object.values(valeurs).every((v) => v === null)) continue;
    declarations.push({
      id: l.id,
      quantite,
      unite: l.unite,
      etiquette: {
        source: 'etiquette-declaree',
        base: { type: 'portion', unite: l.unite, taille: base },
        valeurs: valeurs as Partial<Record<NutrimentSaisi, number | null>>,
      },
    });
  }
  const synthese = syntheseNutritionDeclaree(declarations);
  const nombre = new Intl.NumberFormat(intlLocale[langue], { maximumFractionDigits: 1 });

  return (
    <div className="outil">
      {lignes.map((l, i) => {
        const nom = l.nom.trim() || remplir(t.aliment, { n: i + 1 });
        const champ = (
          cle: string,
          label: string,
          valeur: string,
          ecrire: (v: string) => void,
          options: Champ = {},
        ) => (
          <ChampNombre
            id={`${id}-${l.id}-${cle}`}
            label={label}
            valeur={valeur}
            ecrire={ecrire}
            erreur={
              options.positif ? (lire(valeur) ? null : t.baseInvalide) : lire(valeur) === undefined ? t.invalide : null
            }
            aide={options.aide}
          />
        );
        return (
          <fieldset key={l.id} className="field pile">
            <legend className="legend">{nom}</legend>
            <div className="outil__grille">
              <label className="field" htmlFor={`${id}-${l.id}-nom`}>
                <span>{t.nom}</span>
                <input
                  id={`${id}-${l.id}-nom`}
                  className="input"
                  type="text"
                  maxLength={NOM_ALIMENT_MAX}
                  value={l.nom}
                  onChange={(e) => changer(l.id, { nom: e.target.value })}
                  autoComplete="off"
                />
              </label>
              {champ('quantite', `${t.quantite} (${l.unite})`, l.quantite, (v) => changer(l.id, { quantite: v }))}
              <label className="field" htmlFor={`${id}-${l.id}-unite`}>
                <span>{t.unite}</span>
                <select
                  id={`${id}-${l.id}-unite`}
                  className="select"
                  value={l.unite}
                  onChange={(e) => changer(l.id, { unite: e.target.value === 'mL' ? 'mL' : 'g' })}
                >
                  <option value="g">g</option>
                  <option value="mL">mL</option>
                </select>
              </label>
              {champ('base', `${t.base} (${l.unite})`, l.base, (v) => changer(l.id, { base: v }), {
                positif: true,
                aide: t.aideBase,
              })}
            </div>
            <div className="pile" role="group" aria-label={t.valeurs} aria-describedby={`${id}-${l.id}-aide`}>
              <p id={`${id}-${l.id}-aide`} className="outil__etiquette">
                {t.aideValeurs}
              </p>
              <div className="outil__grille">
                {NUTRIMENTS.map((n) => {
                  const { texte, unite } = libelleNutrimentDeclare(n, langue);
                  return (
                    <div key={n}>
                      {champ(n, `${texte} (${unite})`, l.valeurs[n] ?? '', (v) =>
                        changer(l.id, { valeurs: { ...l.valeurs, [n]: v } }),
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            {lignes.length > 1 ? (
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => {
                  setLignes((ls) => ls.filter((x) => x.id !== l.id));
                  setAnnonce(t.retire);
                  document.getElementById(`${id}-ajouter`)?.focus();
                }}
              >
                {remplir(t.retirer, { nom })}
              </button>
            ) : null}
          </fieldset>
        );
      })}
      <button
        id={`${id}-ajouter`}
        type="button"
        className="btn btn--ghost"
        aria-disabled={lignes.length >= ALIMENTS_MAX}
        onClick={() => {
          if (lignes.length >= ALIMENTS_MAX) return;
          setLignes((ls) => [...ls, nouvelle(suivant)]);
          setSuivant((n) => n + 1);
          setAnnonce(remplir(t.ajoute, { n: lignes.length + 1 }));
        }}
      >
        {t.ajouter}
      </button>
      <p className="visually-hidden" role="status">
        {annonce}
      </p>

      {invalide ? (
        <p className="form-status form-status--error" role="alert">
          {t.corriger}
        </p>
      ) : synthese.etat === 'abstention' ? (
        <p className="form-status form-status--error" role="alert">
          {libelleNutritionDeclaree('abstention', langue).etat}
        </p>
      ) : (
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="etiquettes-legende">
          <table className="table">
            <caption id="etiquettes-legende">{t.legende}</caption>
            <thead>
              <tr>
                <th scope="col">{t.colonnes.nutriment}</th>
                <th scope="col">{t.colonnes.somme}</th>
                <th scope="col">{t.colonnes.etat}</th>
              </tr>
            </thead>
            <tbody>
              {NUTRIMENTS.map((n) => {
                const m = synthese.nutriments[n];
                const { texte, unite } = libelleNutrimentDeclare(n, langue);
                return (
                  <tr key={n}>
                    <th scope="row">{texte}</th>
                    <td>{m.valeur === null ? '—' : `${nombre.format(m.valeur)} ${unite}`}</td>
                    <td>
                      {libelleNutritionDeclaree(m.etat, langue).etat}
                      {m.etat === 'partielle'
                        ? ` (${remplir(t.connues, { connues: m.connues, total: m.connues + m.inconnues })})`
                        : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <section className="pile" aria-labelledby={`${id}-garder`}>
        <h2 id={`${id}-garder`} className="h3">
          {garde.titre}
        </h2>
        <p>{garde.explication}</p>
        <p>
          <button type="button" className="btn btn--ghost" onClick={enregistrer}>
            {garde.enregistrer}
          </button>
        </p>
        <div className="zone-import">
          <label htmlFor={`${id}-fichier`}>
            <strong>{garde.reprendre}</strong>
          </label>
          <input
            id={`${id}-fichier`}
            type="file"
            accept=".csv,text/csv"
            aria-describedby={`${id}-fichier-aide`}
            onChange={(e) => {
              const champ = e.target;
              // Vidé après lecture : le même fichier peut être repris une seconde fois.
              void reprendre(champ.files?.[0]).finally(() => {
                champ.value = '';
              });
            }}
          />
          <p id={`${id}-fichier-aide`} className="outil__etiquette">
            {garde.aide}
          </p>
        </div>
        <div role="status">
          {bilan ? (
            <p className={bilan.refus ? 'form-status form-status--error' : 'form-status form-status--ok'}>
              {bilan.texte}
            </p>
          ) : null}
        </div>
      </section>

      <p className="outil__etiquette">{libelleNutritionDeclaree('vide', langue).limite}</p>
      <p className="outil__etiquette">{t.note}</p>
      <p className="outil__etiquette">{t.local}</p>
    </div>
  );
}

interface Champ {
  positif?: boolean;
  aide?: string;
}

function ChampNombre({
  id,
  label,
  valeur,
  ecrire,
  erreur,
  aide,
}: {
  id: string;
  label: string;
  valeur: string;
  ecrire: (valeur: string) => void;
  erreur: string | null;
  aide?: string;
}) {
  const decrit = [aide ? `${id}-aide` : null, erreur ? `${id}-erreur` : null].filter(Boolean).join(' ');
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input"
        type="text"
        inputMode="decimal"
        value={valeur}
        onChange={(e) => ecrire(e.target.value)}
        aria-invalid={erreur !== null}
        aria-describedby={decrit || undefined}
        autoComplete="off"
      />
      {aide ? (
        <p id={`${id}-aide`} className="field__hint">
          {aide}
        </p>
      ) : null}
      {erreur ? (
        <p id={`${id}-erreur`} className="field__error">
          {erreur}
        </p>
      ) : null}
    </div>
  );
}
