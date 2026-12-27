'use client';

import { useId, useState } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import {
  NUTRIMENTS,
  libelleNutrimentDeclare,
  libelleNutritionDeclaree,
  syntheseNutritionDeclaree,
  type DeclarationNutrition,
} from '@/lib/domain/nutrition-declaree';
import { lireNombre } from '@/lib/domain/sorties';
import { intlLocale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesOutils } from '@/lib/i18n/textes/outils';

type Nutriment = (typeof NUTRIMENTS)[number];
interface Ligne {
  id: string;
  nom: string;
  quantite: string;
  unite: 'g' | 'mL';
  base: string;
  valeurs: Partial<Record<Nutriment, string>>;
}
const ALIMENTS_MAX = 20;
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
 * Addition de valeurs recopiées par la personne (lib/domain/nutrition-declaree.ts). Tout reste dans la page : aucun
 * envoi, aucun stockage, aucun repère ni conseil.
 */
export function EtiquettesNutrition() {
  const langue = useLangue();
  const t = textesOutils[langue].nutrition;
  const id = useId();
  const [lignes, setLignes] = useState<Ligne[]>([nouvelle(1)]);
  const [suivant, setSuivant] = useState(2);
  const [annonce, setAnnonce] = useState('');

  const changer = (cible: string, champs: Partial<Ligne>) =>
    setLignes((ls) => ls.map((l) => (l.id === cible ? { ...l, ...champs } : l)));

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
        valeurs: valeurs as Partial<Record<Nutriment, number | null>>,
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
                  maxLength={60}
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
        <div className="table-wrap">
          <table className="table">
            <caption>{t.legende}</caption>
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
