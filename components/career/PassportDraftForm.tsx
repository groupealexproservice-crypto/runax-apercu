'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import { emptyCareerForm, prepareCareerForm, type CareerError, type CareerFormState } from '@/lib/career/draft-form';
import { careerText } from '@/lib/career/labels';
import { passportLabels, type PassportDraftV1, type PassportLocale } from '@/lib/career/passport';

type BoolKey = { [K in keyof CareerFormState]: CareerFormState[K] extends boolean ? K : never }[keyof CareerFormState];
type TextKey = { [K in keyof CareerFormState]: CareerFormState[K] extends string ? K : never }[keyof CareerFormState];

export function PassportDraftForm({ locale, referenceDate }: { locale: PassportLocale; referenceDate: string }) {
  const id = useId();
  const t = careerText(locale);
  const labels = passportLabels(locale);
  const [form, setForm] = useState(emptyCareerForm);
  const [draft, setDraft] = useState<PassportDraftV1 | null>(null);
  const [errors, setErrors] = useState<CareerError[]>([]);

  useEffect(() => {
    function clearBeforeLeaving() {
      setForm(emptyCareerForm());
      setDraft(null);
      setErrors([]);
    }
    function restored(event: PageTransitionEvent) {
      if (event.persisted) {
        clearBeforeLeaving();
        // Une restauration de page en mémoire doit repasser par l'authentification serveur.
        window.location.reload();
      }
    }
    window.addEventListener('pagehide', clearBeforeLeaving);
    window.addEventListener('pageshow', restored);
    return () => {
      window.removeEventListener('pagehide', clearBeforeLeaving);
      window.removeEventListener('pageshow', restored);
    };
  }, []);

  function change<K extends keyof CareerFormState>(key: K, value: CareerFormState[K]) {
    setForm((before) => ({ ...before, [key]: value }));
    // Une nouvelle saisie invalide immédiatement l'ancien aperçu et son téléchargement.
    setDraft(null);
    setErrors([]);
  }

  function clear() {
    setForm(emptyCareerForm());
    setDraft(null);
    setErrors([]);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prepared = prepareCareerForm(form, referenceDate);
    setDraft(prepared.draft);
    setErrors(prepared.errors);
  }

  function download() {
    if (!draft) return;
    const prepared = prepareCareerForm(form, referenceDate);
    if (!prepared.draft) return;
    const blob = new Blob([JSON.stringify(prepared.draft, null, 2) + '\n'], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = locale === 'en' ? 'runax-passport-draft-v1.json' : 'runax-passeport-brouillon-v1.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function checkbox(key: BoolKey, text: string) {
    return (
      <label htmlFor={id + key} className="check">
        <input
          id={id + key}
          type="checkbox"
          checked={form[key]}
          onChange={(event) => change(key, event.target.checked)}
        />
        <span>{text}</span>
      </label>
    );
  }

  function input(
    key: TextKey,
    text: string,
    options: { type?: 'date' | 'text'; numeric?: boolean; maxLength?: number } = {},
  ) {
    return (
      <label htmlFor={id + key} className="field">
        <span>{text}</span>
        <input
          className="input"
          id={id + key}
          type={options.type ?? 'text'}
          autoComplete="off"
          inputMode={options.numeric ? 'numeric' : undefined}
          maxLength={options.maxLength ?? (options.numeric ? 7 : undefined)}
          value={form[key]}
          onChange={(event) => change(key, event.target.value)}
        />
      </label>
    );
  }

  function select(key: TextKey, text: string, entries: Record<string, string>) {
    return (
      <label htmlFor={id + key} className="field">
        <span>{text}</span>
        <select
          className="select"
          id={id + key}
          value={form[key]}
          onChange={(event) => change(key, event.target.value)}
        >
          <option value="">{t.select}</option>
          {Object.entries(entries).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  function errorFor(key: CareerError) {
    return errors.includes(key) ? id + '-error-' + key : undefined;
  }

  const json = draft ? JSON.stringify(draft, null, 2) : '';

  return (
    <>
      <p className="callout" role="note">
        {t.warning}
      </p>
      {/* Aucun champ n'a de name : aucun contenu personnel ne peut être soumis par navigation avant hydratation. */}
      <form className="form" data-testid="career-draft-form" aria-label={t.choices} noValidate onSubmit={submit}>
        {checkbox('prepare', t.preparation)}
        <h2>{t.choices}</h2>
        <fieldset
          className="form"
          aria-describedby={errorFor('name')}
          aria-invalid={errors.includes('name') || undefined}
        >
          <legend className="legend">{labels.publicName}</legend>
          {checkbox('chooseName', t.name)}
          {input('name', t.nameField, { maxLength: 60 })}
        </fieldset>
        <fieldset
          className="form"
          aria-describedby={errorFor('discipline')}
          aria-invalid={errors.includes('discipline') || undefined}
        >
          <legend className="legend">{labels.disciplines}</legend>
          {checkbox('chooseDiscipline', t.discipline)}
          {select('discipline', t.disciplineField, labels.discipline)}
        </fieldset>
        <fieldset
          className="form"
          aria-describedby={errorFor('goal')}
          aria-invalid={errors.includes('goal') || undefined}
        >
          <legend className="legend">{labels.goals}</legend>
          {checkbox('chooseGoal', t.goal)}
          {select('goalDiscipline', t.goalDiscipline, labels.discipline)}
          {input('targetDate', t.targetDate, { type: 'date' })}
          {input('goalDistance', t.goalDistance, { numeric: true })}
          {checkbox('chooseGoalTime', t.chooseGoalTime)}
          {input('goalTime', t.goalTime, { numeric: true })}
        </fieldset>
        <fieldset
          className="form"
          aria-describedby={errorFor('result')}
          aria-invalid={errors.includes('result') || undefined}
        >
          <legend className="legend">{labels.results}</legend>
          {checkbox('chooseResult', t.result)}
          {select('resultDiscipline', t.resultDiscipline, labels.discipline)}
          {input('resultDate', t.resultDate, { type: 'date' })}
          {input('resultDistance', t.resultDistance, { numeric: true })}
          {input('resultTime', t.resultTime, { numeric: true })}
          {select('method', t.method, labels.method)}
          {select('state', t.state, labels.state)}
          {checkbox('chooseSource', t.chooseSource)}
          {select('source', t.source, labels.source)}
        </fieldset>
        <fieldset
          className="form"
          aria-describedby={errorFor('milestone')}
          aria-invalid={errors.includes('milestone') || undefined}
        >
          <legend className="legend">{labels.milestones}</legend>
          {checkbox('chooseMilestone', t.milestone)}
          {select('milestone', t.milestoneKind, labels.milestone)}
          {input('milestoneDate', t.milestoneDate, { type: 'date' })}
        </fieldset>
        <fieldset
          className="form"
          aria-describedby={errorFor('interest')}
          aria-invalid={errors.includes('interest') || undefined}
        >
          <legend className="legend">{labels.partnershipInterests}</legend>
          {checkbox('chooseInterest', t.interest)}
          {select('interest', t.interestKind, labels.partnership)}
        </fieldset>
        {errors.length > 0 && (
          <div role="alert" className="callout callout--warn">
            <p>
              <strong>{t.errorsTitle}</strong>
            </p>
            <ul>
              {errors.map((error) => (
                <li key={error} id={id + '-error-' + error}>
                  {t.errors[error]}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="btn-row">
          <button type="submit" className="btn btn--primary">
            {t.prepare}
          </button>
          <button type="button" className="btn btn--ghost" onClick={clear}>
            {t.clear}
          </button>
        </div>
      </form>
      <section className="carte-verre pile" data-testid="career-draft-preview" aria-labelledby={id + '-preview'}>
        <h2 id={id + '-preview'}>{t.preview}</h2>
        <p role="status">{draft ? labels.status : t.empty}</p>
        {draft && (
          <>
            <pre aria-label={t.preview} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', margin: 0 }}>
              {json}
            </pre>
            <p>{t.downloadWarning}</p>
            <button type="button" className="btn btn--primary" onClick={download}>
              {t.download}
            </button>
          </>
        )}
      </section>
    </>
  );
}
