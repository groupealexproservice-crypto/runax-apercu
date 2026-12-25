import { libelleRole } from '@/components/clubs/libelles';
import { Lien } from '@/components/i18n/Langue';
import { presentationCourte } from '@/lib/domain/clubs';
import type { Locale } from '@/lib/i18n/locales';
import { accorder } from '@/lib/i18n/remplir';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import type { CarteClub as Club } from '@/lib/serveur/clubs';

/** Un club du catalogue : son nom, sa présentation, qui le voit, son effectif s'il se montre, et le rôle de la personne. */
export function CarteClub({ club, langue }: { club: Club; langue: Locale }) {
  const t = textesClubs[langue];
  return (
    <article className="card card--link carte-club">
      <h3>
        <Lien className="stretched" href={`/clubs/${club.slug}`}>
          {club.nom}
        </Lien>
      </h3>
      <p>{presentationCourte(club.description) || t.page.sansPresentation}</p>
      <p className="card__meta">
        {club.role ? <strong>{libelleRole({ role: club.role, estCreateur: club.estCreateur }, langue)}</strong> : null}
        <span>{t.acces[club.acces]}</span>
        {club.effectif === null ? null : <span>{accorder(t.effectif, club.effectif, langue)}</span>}
      </p>
    </article>
  );
}
