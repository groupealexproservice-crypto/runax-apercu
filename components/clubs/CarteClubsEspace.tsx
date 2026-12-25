import { Sorties } from '@/components/clubs/Sorties';
import { Lien } from '@/components/i18n/Langue';
import type { Locale } from '@/lib/i18n/locales';
import { accorder } from '@/lib/i18n/remplir';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import { avisDe } from '@/lib/serveur/avis';
import { mesClubs } from '@/lib/serveur/clubs';
import { prochainesSortiesDe } from '@/lib/serveur/sorties-club';

const SORTIES_MONTREES = 3;

/** Mon espace : les prochaines sorties des clubs de la personne et ses notifications non lues ; sans club, où en trouver. */
export async function CarteClubsEspace({ usagerId, langue }: { usagerId: string; langue: Locale }) {
  const t = textesClubs[langue].espace;
  const clubs = await mesClubs(usagerId);
  const nonLus = (await avisDe(usagerId)).filter((avis) => !avis.lu).length;
  const sorties = clubs.length === 0 ? [] : (await prochainesSortiesDe(usagerId)).slice(0, SORTIES_MONTREES);
  return (
    <article className="seance-jour pile">
      <h2>{t.titre}</h2>
      {clubs.length === 0 ? <p>{t.invitation}</p> : null}
      {clubs.length > 0 && sorties.length === 0 ? <p>{t.aucune}</p> : null}
      {sorties.length > 0 ? <Sorties sorties={sorties} langue={langue} /> : null}
      {nonLus > 0 ? <p>{accorder(t.avis, nonLus, langue)}</p> : null}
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
        {nonLus > 0 ? (
          <Lien className="btn btn--ghost" href="/mon-espace/notifications">
            {t.lireAvis}
          </Lien>
        ) : null}
      </div>
    </article>
  );
}
