import { projectPassport, type PassportDraftV1 } from './passport';

export function emptyCareerForm() {
  return {
    prepare: false,
    chooseName: false,
    name: '',
    chooseDiscipline: false,
    discipline: '',
    chooseGoal: false,
    goalDiscipline: '',
    targetDate: '',
    goalDistance: '',
    chooseGoalTime: false,
    goalTime: '',
    chooseResult: false,
    resultDiscipline: '',
    resultDate: '',
    resultDistance: '',
    resultTime: '',
    method: '',
    state: '',
    chooseSource: false,
    source: '',
    chooseMilestone: false,
    milestoneDate: '',
    milestone: '',
    chooseInterest: false,
    interest: '',
  };
}

export type CareerFormState = ReturnType<typeof emptyCareerForm>;
export type CareerError = 'prepare' | 'empty' | 'name' | 'discipline' | 'goal' | 'result' | 'milestone' | 'interest';
export type PreparedCareer = { draft: PassportDraftV1; errors: [] } | { draft: null; errors: CareerError[] };

function digits(value: string): number | undefined {
  return value.length <= 7 && /^[0-9]+$/.test(value) && !/[^0-9]/.test(value) ? Number(value) : undefined;
}

const manual = (chosen: boolean) => ({ public: chosen === true, origin: 'manual' as const });

/** Adapte uniquement les champs manuels de ce formulaire. Si un choix est invalide, aucun export partiel. */
export function prepareCareerForm(form: CareerFormState, date: string): PreparedCareer {
  if (form.prepare !== true) return { draft: null, errors: ['prepare'] };
  const draft = projectPassport(
    {
      preparePublicDraft: true,
      publicName: { ...manual(form.chooseName), value: form.name },
      disciplines: [{ ...manual(form.chooseDiscipline), kind: form.discipline }],
      goals: [
        {
          ...manual(form.chooseGoal),
          discipline: form.goalDiscipline,
          targetDate: form.targetDate,
          distanceMetres: digits(form.goalDistance),
          targetDurationSeconds: { ...manual(form.chooseGoalTime), value: digits(form.goalTime) },
        },
      ],
      results: [
        {
          ...manual(form.chooseResult),
          discipline: form.resultDiscipline,
          date: form.resultDate,
          distanceMetres: digits(form.resultDistance),
          durationSeconds: digits(form.resultTime),
          method: form.method,
          state: form.state,
          source: { ...manual(form.chooseSource), kind: form.source },
        },
      ],
      milestones: [{ ...manual(form.chooseMilestone), kind: form.milestone, date: form.milestoneDate }],
      partnershipInterests: [{ ...manual(form.chooseInterest), kind: form.interest }],
    },
    date,
  );
  const errors: CareerError[] = [];
  if (form.chooseName === true && draft.publicName === undefined) errors.push('name');
  if (form.chooseDiscipline === true && !draft.disciplines) errors.push('discipline');
  if (form.chooseGoal === true && !draft.goals) errors.push('goal');
  if (form.chooseResult === true && !draft.results) errors.push('result');
  if (form.chooseMilestone === true && !draft.milestones) errors.push('milestone');
  if (form.chooseInterest === true && !draft.partnershipInterests) errors.push('interest');
  if (errors.length) return { draft: null, errors };
  if (
    !draft.publicName &&
    !draft.disciplines &&
    !draft.goals &&
    !draft.results &&
    !draft.milestones &&
    !draft.partnershipInterests
  ) {
    return { draft: null, errors: ['empty'] };
  }
  return { draft, errors: [] };
}
