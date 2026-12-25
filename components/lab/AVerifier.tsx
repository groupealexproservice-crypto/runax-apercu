import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesLab } from '@/lib/i18n/textes/lab';
import type { ProfilPerformance } from '@/lib/serveur/lab';

const SIGNALEMENTS_MONTRES = 5;

/** Ce qui peut fausser une conclusion : valeurs invraisemblables, mesures qui se contredisent, informations absentes. */
export function AVerifier({
  examen,
  ecarts,
  langue,
}: Pick<ProfilPerformance, 'examen' | 'ecarts'> & { langue: Locale }) {
  const t = textesLab[langue].profil.verifier;
  const { sorties, sansEffort, sansTerrain } = examen.manques;
  const reste = examen.aVerifier.length - SIGNALEMENTS_MONTRES;
  const manques =
    sorties === 0
      ? [t.aucuneCourse]
      : [
          ...(sansEffort > 0 ? [accorder(t.sansEffort, sansEffort, langue)] : []),
          ...(sansTerrain > 0 ? [accorder(t.sansTerrain, sansTerrain, langue)] : []),
          ...(examen.suffisant ? [] : [t.peu]),
        ];
  const rien = examen.aVerifier.length + ecarts.length + manques.length === 0;
  return (
    <section aria-labelledby="verifier-titre">
      <h2 id="verifier-titre">{t.titre}</h2>
      {rien ? (
        <p>{t.rien}</p>
      ) : (
        <ul className="liste-verifier">
          {ecarts.map(({ code }) => (
            <li key={code}>{t.ecarts[code]}</li>
          ))}
          {examen.aVerifier.slice(0, SIGNALEMENTS_MONTRES).map(({ code, sortieId, date }) => (
            <li key={`${sortieId}-${code}`}>
              {texteRiche(remplir(t.signalements[code], { date: formaterDateLongue(date, langue) }), {
                lien: (contenu) => <Lien href={`/mon-espace/sorties/${sortieId}`}>{contenu}</Lien>,
              })}
            </li>
          ))}
          {reste > 0 ? <li>{accorder(t.autres, reste, langue)}</li> : null}
          {manques.map((texte) => (
            <li key={texte}>{texte}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
