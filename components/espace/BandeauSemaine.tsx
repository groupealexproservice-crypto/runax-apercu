import { ajouterJoursIso } from '@/lib/domain/validation';

const LETTRES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;

function lundiDe(iso: string): string {
  const [annee, mois, jour] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(annee ?? 1970, (mois ?? 1) - 1, jour ?? 1));
  const semaine = date.getUTCDay();
  const delta = semaine === 0 ? -6 : 1 - semaine;
  return ajouterJoursIso(iso, delta);
}

/** Semaine civile lundi–dimanche. Une pastille verte marque un jour où une sortie est déjà au journal. */
export function BandeauSemaine({ aujourdhui, datesCourues }: { aujourdhui: string; datesCourues: readonly string[] }) {
  const lundi = lundiDe(aujourdhui);
  const courues = new Set(datesCourues);
  return (
    <ol className="semaine-jours" aria-label="Semaine en cours">
      {LETTRES.map((lettre, index) => {
        const date = ajouterJoursIso(lundi, index);
        const couru = courues.has(date);
        const actuel = date === aujourdhui;
        return (
          <li key={date} className={actuel ? 'jour--aujourdhui' : undefined}>
            <span className="lettre">{lettre}</span>
            <span className={couru ? 'pastille pastille--couru' : 'pastille'} />
            <span className="visually-hidden">
              {date}
              {couru ? ', sortie enregistrée' : ', aucune sortie'}
              {actuel ? ', aujourd’hui' : ''}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
