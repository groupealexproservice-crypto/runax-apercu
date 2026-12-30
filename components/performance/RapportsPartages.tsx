import { datesDuRapport, titreDuRapport } from './RapportLibelles';
import { Lien } from '@/components/i18n/Langue';
import type { Locale } from '@/lib/i18n/locales';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import type { ResumeRapport } from '@/lib/serveur/lab-rapports';

/** Dans l'espace de l'athlète suivi : les rapports qu'il montre à ce coach, et eux seuls. */
export function RapportsPartages({
  affectationId,
  rapports,
  langue,
}: {
  affectationId: string;
  rapports: readonly ResumeRapport[];
  langue: Locale;
}) {
  const { coach: t, liste } = textesRapports[langue];
  return (
    <section className="pile" aria-labelledby="rapports-partages-titre">
      <h2 id="rapports-partages-titre">{t.titre}</h2>
      <p>{t.lead}</p>
      {rapports.length === 0 ? (
        <p>{t.vide}</p>
      ) : (
        <ul className="liste-simple">
          {rapports.map((rapport) => (
            <li key={rapport.id}>
              <Lien href={`/mon-espace/coach/rapports/${rapport.id}`}>{titreDuRapport(rapport, langue)}</Lien>
              <br />
              <span className="muted">{datesDuRapport(liste.ligne, rapport, langue)}</span>
            </li>
          ))}
        </ul>
      )}
      <p>
        <Lien className="btn btn--ghost" href={`/mon-espace/coach/athletes/${affectationId}/periodes`}>
          {t.periodes.titre}
        </Lien>
      </p>
    </section>
  );
}
