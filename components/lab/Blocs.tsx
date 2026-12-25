import { TableauCompare } from './Comparaison';
import { insecable, lignesDesBlocs, periodeDuBloc } from './libelles';
import { dureeEnClair } from '@/components/recap/libelles';
import type { Bloc, ReserveBlocs } from '@/lib/domain/blocs';
import { formaterPeriodeBreve } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesLab } from '@/lib/i18n/textes/lab';

const EFFORTS = ['facile', 'soutenu', 'dur', 'inconnu'] as const;

/** Une barre par période : la part de chaque effort dans le temps de séance. La liste sous elle donne les minutes. */
function Efforts({ blocs, langue }: { blocs: readonly Bloc[]; langue: Locale }) {
  const { minutes: t, periode } = textesLab[langue].blocs;
  const presents = EFFORTS.filter((effort) => blocs.some((bloc) => bloc.minutes[effort] > 0));
  if (presents.length === 0) return null;
  const longueur = Math.max(...blocs.map((bloc) => EFFORTS.reduce((total, effort) => total + bloc.minutes[effort], 0)));
  return (
    <figure className="efforts">
      <figcaption>{t.titre}</figcaption>
      <ul className="efforts__legende">
        {presents.map((effort) => (
          <li key={effort} data-effort={effort}>
            {t[effort]}
          </li>
        ))}
      </ul>
      {blocs.map((bloc) => (
        <div key={bloc.debut} className="efforts__periode">
          <p>{periodeDuBloc(periode, bloc, langue)}</p>
          <div className="efforts__barre" aria-hidden="true">
            {presents.map((effort) =>
              bloc.minutes[effort] > 0 ? (
                <span
                  key={effort}
                  data-effort={effort}
                  style={{ width: `${((bloc.minutes[effort] / longueur) * 100).toFixed(2)}%` }}
                />
              ) : null,
            )}
          </div>
          <ul className="efforts__minutes">
            {presents.map((effort) => (
              <li key={effort}>
                {remplir(t.ligne, {
                  effort: t[effort],
                  duree: insecable(dureeEnClair(bloc.minutes[effort] * 60, langue)),
                })}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </figure>
  );
}

export function BlocsCompares({
  avant,
  apres,
  reserves,
  langue,
  id = 'blocs-legende',
  legende,
}: {
  avant: Bloc;
  apres: Bloc;
  reserves: readonly ReserveBlocs[];
  langue: Locale;
  id?: string;
  legende?: string;
}) {
  const t = textesLab[langue].blocs;
  const { ligne, ecart } = textesLab[langue].comparer;
  return (
    <>
      {reserves.length > 0 ? (
        <ul className="callout reserves">
          {reserves.map((reserve) => (
            <li key={reserve}>{t.reserves[reserve]}</li>
          ))}
        </ul>
      ) : null}
      <TableauCompare
        id={id}
        legende={legende ?? t.legende}
        entete={ligne}
        colonnes={[
          formaterPeriodeBreve(avant.debut, avant.fin, langue),
          formaterPeriodeBreve(apres.debut, apres.fin, langue),
        ]}
        ecart={ecart}
        lignes={lignesDesBlocs(avant, apres, langue)}
      />
      <p className="small">{t.aideCharge}</p>
      <Efforts blocs={[avant, apres]} langue={langue} />
    </>
  );
}
