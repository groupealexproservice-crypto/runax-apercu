import type { ReactNode } from 'react';
import type { EtatForm } from '@/lib/actions/formulaire';

/** Champs de formulaire accessibles : libellé lié, indice et erreur décrits, « invalide » signalé. */

function decrire(id: string, erreur?: string, indice?: ReactNode): string | undefined {
  const ids = [indice ? `${id}-indice` : null, erreur ? `${id}-erreur` : null].filter(Boolean);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

interface ChampBase {
  id: string;
  nom: string;
  label: ReactNode;
  erreur?: string;
  indice?: ReactNode;
  requis?: boolean;
  /** Langue du texte saisi, quand elle diffère de celle de la page (WCAG 3.1.2). */
  lang?: string;
}

export function ChampTexte({
  id,
  nom,
  label,
  erreur,
  indice,
  requis,
  type = 'text',
  defaut,
  ...attributs
}: ChampBase & {
  type?: 'text' | 'email' | 'password' | 'date' | 'time';
  defaut?: string;
  autoComplete?: string;
  inputMode?: 'text' | 'numeric' | 'decimal';
  maxLength?: number;
  placeholder?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {indice ? (
        <p id={`${id}-indice`} className="field__hint">
          {indice}
        </p>
      ) : null}
      <input
        id={id}
        name={nom}
        type={type}
        className="input"
        defaultValue={defaut}
        required={requis}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={decrire(id, erreur, indice)}
        {...attributs}
      />
      {erreur ? (
        <p id={`${id}-erreur`} className="field__error">
          {erreur}
        </p>
      ) : null}
    </div>
  );
}

export function ChampZone({
  id,
  nom,
  label,
  erreur,
  indice,
  requis,
  defaut,
  rows = 4,
  maxLength,
  lang,
}: ChampBase & { defaut?: string; rows?: number; maxLength?: number }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {indice ? (
        <p id={`${id}-indice`} className="field__hint">
          {indice}
        </p>
      ) : null}
      <textarea
        id={id}
        name={nom}
        className="textarea"
        rows={rows}
        defaultValue={defaut}
        required={requis}
        maxLength={maxLength}
        lang={lang}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={decrire(id, erreur, indice)}
      />
      {erreur ? (
        <p id={`${id}-erreur`} className="field__error">
          {erreur}
        </p>
      ) : null}
    </div>
  );
}

export function ChampChoix({
  id,
  nom,
  label,
  erreur,
  indice,
  requis,
  defaut,
  options,
  quandChange,
}: ChampBase & {
  defaut?: string;
  options: readonly { valeur: string; libelle: string }[];
  /** Le reste du formulaire dépend de ce choix. */
  quandChange?: (valeur: string) => void;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {indice ? (
        <p id={`${id}-indice`} className="field__hint">
          {indice}
        </p>
      ) : null}
      <select
        // Après un envoi, React remet le formulaire à ses valeurs par défaut ; une liste reprend alors le choix
        // présélectionné à son premier affichage, pas la nouvelle valeur renvoyée par le serveur. La clé la recrée
        // avec cette valeur, pour que le choix fait avant une erreur reste affiché.
        key={defaut ?? ''}
        id={id}
        name={nom}
        className="select"
        defaultValue={defaut}
        required={requis}
        onChange={quandChange && ((evenement) => quandChange(evenement.target.value))}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={decrire(id, erreur, indice)}
      >
        {options.map((o) => (
          <option key={o.valeur} value={o.valeur}>
            {o.libelle}
          </option>
        ))}
      </select>
      {erreur ? (
        <p id={`${id}-erreur`} className="field__error">
          {erreur}
        </p>
      ) : null}
    </div>
  );
}

export function ChampCase({
  id,
  nom,
  label,
  erreur,
  defaut,
}: {
  id: string;
  nom: string;
  label: ReactNode;
  erreur?: string;
  defaut?: boolean;
}) {
  return (
    <div className="field">
      <div className="check">
        <input
          id={id}
          name={nom}
          type="checkbox"
          defaultChecked={defaut}
          aria-invalid={erreur ? true : undefined}
          aria-describedby={erreur ? `${id}-erreur` : undefined}
        />
        <label htmlFor={id}>{label}</label>
      </div>
      {erreur ? (
        <p id={`${id}-erreur`} className="field__error">
          {erreur}
        </p>
      ) : null}
    </div>
  );
}

/** Cases d'une même question, sous leur légende ; l'indice et l'erreur portent sur le groupe entier. */
export function GroupeDeCases({
  id,
  legende,
  indice,
  erreur,
  children,
}: {
  id: string;
  legende: string;
  indice?: string;
  erreur?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="field groupe-cases" aria-describedby={decrire(id, erreur, indice)}>
      <legend className="legend">{legende}</legend>
      {indice ? (
        <p id={`${id}-indice`} className="field__hint">
          {indice}
        </p>
      ) : null}
      {children}
      {erreur ? (
        <p id={`${id}-erreur`} className="field__error">
          {erreur}
        </p>
      ) : null}
    </fieldset>
  );
}

/** Message global d'un formulaire : succès (annonce polie) ou erreur (annonce immédiate). */
export function MessageForm({ etat, id }: { etat: EtatForm; id: string }) {
  if (!etat.message) return null;
  const ok = etat.reussi === true;
  return (
    <p
      id={id}
      className={`form-status ${ok ? 'form-status--ok' : 'form-status--error'}`}
      role={ok ? 'status' : 'alert'}
    >
      {etat.message}
    </p>
  );
}
