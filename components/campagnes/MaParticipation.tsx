import { FormulaireDepart } from '@/components/campagnes/FormulaireParticipation';
import { jourDuChallenge } from '@/components/campagnes/libelles';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesCampagnes } from '@/lib/i18n/textes/campagnes';
import type { MaParticipation as Participation, MaSortieComptee, PageCampagne } from '@/lib/serveur/campagnes';

/** Sorties montrées d'emblée ; les autres sont dans un volet. */
const SORTIES_VISIBLES = 8;

function ListeSorties({ sorties, langue }: { sorties: readonly MaSortieComptee[]; langue: Locale }) {
  const t = textesCampagnes[langue];
  return (
    <ul className="sorties-jugees">
      {sorties.map((sortie) => (
        <li key={sortie.sortieId}>
          <Lien href={`/mon-espace/sorties/${sortie.sortieId}`}>
            {sortie.date === null || sortie.distanceM === null
              ? t.moi.deplacee
              : remplir(t.moi.sortie, {
                  km: formaterKm(sortie.distanceM, langue),
                  date: formaterDateLongue(sortie.date, langue),
                })}
          </Lien>
          <span className={sortie.raison === null ? 'sorties-jugees__oui' : 'sorties-jugees__non'}>
            {sortie.raison === null ? t.moi.comptee : t.raisons[sortie.raison]}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Ce que la personne inscrite lit d'elle-même, et d'elle seule. */
export function MaParticipation({
  challenge,
  moi,
  langue,
}: {
  challenge: PageCampagne;
  moi: Participation;
  langue: Locale;
}) {
  const t = textesCampagnes[langue].moi;
  const active = moi.statut === 'active';
  const validees = moi.semaines.filter((semaine) => semaine.admissible).length;
  const autres = moi.sorties.slice(SORTIES_VISIBLES);
  return (
    <>
      <p>{active ? remplir(t.depuis, { date: jourDuChallenge(moi.inscritLe, challenge, langue) }) : t.quittee}</p>
      <dl className="facts">
        <div>
          <dt>{t.distance}</dt>
          <dd className="num">{formaterKm(moi.metres, langue)} km</dd>
        </div>
        <div>
          <dt>{t.sorties}</dt>
          <dd className="num">{formaterEntier(moi.comptees, langue)}</dd>
        </div>
        <div>
          <dt>{t.semaines}</dt>
          <dd className="num">{remplir(t.semainesValeur, { n: validees, total: moi.semaines.length })}</dd>
        </div>
      </dl>
      {moi.sorties.length === 0 ? (
        active && challenge.phase === 'en-cours' ? (
          <p className="callout">{t.vide}</p>
        ) : null
      ) : (
        <>
          <h3>{t.listeTitre}</h3>
          <ListeSorties sorties={moi.sorties.slice(0, SORTIES_VISIBLES)} langue={langue} />
          {autres.length > 0 ? (
            <details className="signalement">
              <summary>{accorder(t.autres, autres.length, langue)}</summary>
              <ListeSorties sorties={autres} langue={langue} />
            </details>
          ) : null}
        </>
      )}
      {active && challenge.phase !== 'terminee' ? (
        <p className="small">
          {texteRiche(t.notifications, { lien: (contenu) => <Lien href="/mon-espace/notifications">{contenu}</Lien> })}
        </p>
      ) : null}
      <FormulaireDepart campagneId={challenge.id} slug={challenge.slug} inscrit={active} />
    </>
  );
}
