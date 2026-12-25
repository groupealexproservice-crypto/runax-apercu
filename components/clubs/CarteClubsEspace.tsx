import { Sorties } from '@/components/clubs/Sorties';
import { Lien } from '@/components/i18n/Langue';
import type { Locale } from '@/lib/i18n/locales';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import { mesClubs } from '@/lib/serveur/clubs';
import { prochainesSortiesDe } from '@/lib/serveur/sorties-club';

const SORTIES_MONTREES = 3;

/** Mon espace : les prochaines sorties des clubs de la personne ; sans club, où en trouver. */
export async function CarteClubsEspace({ usagerId, langue }: { usagerId: string; langue: Locale }) {
  const t = textesClubs[langue].espace;
  const clubs = await mesClubs(usagerId);
  const sorties = clubs.length === 0 ? [] : (await prochainesSortiesDe(usagerId)).slice(0, SORTIES_MONTREES);
  return (
    <article className="seance-jour pile">
      <h2>{t.titre}</h2>
      {clubs.length === 0 ? <p>{t.invitation}</p> : null}
      {clubs.length > 0 && sorties.length === 0 ? <p>{t.aucune}</p> : null}
      {sorties.length > 0 ? <Sorties sorties={sorties} langue={langue} /> : null}
      <div className="btn-row">
        {clubs.map((club) => (
          <Lien key={club.id} className="btn btn--ghost" href={`/clubs/${club.slug}`}>
            {club.nom}
          </Lien>
        ))}
        {clubs.length === 0 ? (
          <Lien className="btn btn--ghost" href="/clubs">
            {t.voir}
          </Lien>
        ) : null}
      </div>
    </article>
  );
}
