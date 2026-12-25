import { Lien } from '@/components/i18n/Langue';
import { Badge } from '@/components/ui/Badge';
import { departEnClair, repereDuJour } from '@/lib/domain/clubs';
import type { Locale } from '@/lib/i18n/locales';
import { accorder } from '@/lib/i18n/remplir';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import type { SortieDeClub } from '@/lib/serveur/sorties-club';

/** Le jour en repère : « dim. 27 déc. ». La phrase du départ le redit en toutes lettres : il n'est pas lu deux fois. */
export function RepereDuJour({ jour, langue }: { jour: string; langue: Locale }) {
  const repere = repereDuJour(jour, langue);
  return (
    <p className="repere-jour" aria-hidden="true">
      <span>{repere.semaine}</span>
      <strong>{repere.jour}</strong>
      <span>{repere.mois}</span>
    </p>
  );
}

/**
 * Sorties d'un club, la prochaine d'abord. Un membre y lit l'heure, le lieu, combien de personnes y vont et sa réponse ;
 * les autres, le titre et le jour. `club` : nom du club de chaque sortie, quand la liste en réunit plusieurs.
 */
export function Sorties({
  sorties,
  langue,
}: {
  sorties: readonly (SortieDeClub & { club?: string })[];
  langue: Locale;
}) {
  const t = textesClubs[langue].sorties;
  return (
    <ul className="sorties-club">
      {sorties.map((sortie) => (
        <li key={sortie.id} className={sortie.annulee ? 'sortie-club sortie-club--annulee' : 'sortie-club'}>
          <RepereDuJour jour={sortie.debutLe} langue={langue} />
          <div className="sortie-club__texte">
            <h3>
              {sortie.lieu === null ? (
                sortie.titre
              ) : (
                <Lien href={`/communaute/evenements/${sortie.id}`}>{sortie.titre}</Lien>
              )}
            </h3>
            <p>{departEnClair(sortie, langue)}</p>
            {sortie.lieu === null ? null : <p>{sortie.lieu}</p>}
            {sortie.club ? <p className="sortie-club__club">{sortie.club}</p> : null}
            {sortie.annulee ? (
              <p>
                <Badge variant="confirm">{t.annulee}</Badge>
              </p>
            ) : sortie.oui === null ? null : (
              <p className="sortie-club__etat">
                <strong>{sortie.maReponse ? t.reponse[sortie.maReponse] : t.sansReponse}</strong>
                {sortie.oui > 0 ? <span>{accorder(t.oui, sortie.oui, langue)}</span> : null}
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
