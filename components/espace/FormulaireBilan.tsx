import { enregistrerBilan } from '@/lib/actions/recuperation';
import { FATIGUE_LIBELLES, SOMMEIL_LIBELLES } from '@/lib/domain/recuperation';

export function FormulaireBilan({ date }: { date: string }) {
  return (
    <form action={enregistrerBilan} className="bilan-jour">
      <input type="hidden" name="date" value={date} />
      <h2>Bilan du jour</h2>
      <fieldset>
        <legend>Fatigue</legend>
        {FATIGUE_LIBELLES.map((libelle, index) => (
          <label key={libelle}>
            <input type="radio" name="fatigue" value={String(index + 1)} /> {libelle}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Qualité de sommeil</legend>
        {SOMMEIL_LIBELLES.map((libelle, index) => (
          <label key={libelle}>
            <input type="radio" name="qualite" value={String(index + 1)} /> {libelle}
          </label>
        ))}
      </fieldset>
      <label>
        Durée de sommeil (optionnel, ex. 7 h 30)
        <input name="sommeil" type="text" inputMode="text" autoComplete="off" />
      </label>
      <label>
        Note (optionnel)
        <textarea name="note" maxLength={300} rows={3} />
      </label>
      <button className="btn btn--primary" type="submit">
        Enregistrer le bilan
      </button>
    </form>
  );
}
