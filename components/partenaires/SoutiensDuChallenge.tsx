import { CodePromotionnel } from './CodePromotionnel';
import { TIRAGE_FINAL, phrasesDuConcours } from '@/lib/domain/concours';
import { formaterMontant } from '@/lib/domain/taxes';
import { bornesSansRedite, formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesPartenaires } from '@/lib/i18n/textes/partenaires';
import type { LotPublic, OffrePublique, PartenairePublic, PartenairesDuChallenge } from '@/lib/serveur/partenaires';

const dansLaLangue = (langue: Locale) => (langue === 'fr' ? 'Fr' : 'En');

function Marque({ marque, langue }: { marque: PartenairePublic; langue: Locale }) {
  const t = textesPartenaires[langue].challenge;
  return (
    <li>
      <h3>{marque.nom}</h3>
      <p>{marque[`texte${dansLaLangue(langue)}`]}</p>
      {marque.demonstration ? <p className="small">{t.exemple}</p> : null}
      {marque.site ? (
        <p>
          <a className="link-arrow" href={marque.site} rel="sponsored noopener">
            {remplir(t.site, { nom: marque.nom })}
          </a>
        </p>
      ) : null}
    </li>
  );
}

function Code({
  offre,
  slug,
  inscrit,
  langue,
}: {
  offre: OffrePublique;
  slug: string;
  inscrit: boolean;
  langue: Locale;
}) {
  const t = textesPartenaires[langue].challenge.codes;
  const titre = offre[`titre${dansLaLangue(langue)}`];
  const quand = {
    'a-venir': remplir(t.ouvre, { debut: formaterDateLongue(offre.debut, langue) }),
    ouvert: remplir(t.valable, bornesSansRedite(offre.debut, offre.fin, langue)),
    fini: remplir(t.fini, { fin: formaterDateLongue(offre.fin, langue) }),
  }[offre.phase];
  return (
    <li className="offre">
      <h4>{titre}</h4>
      <p className="texte-libre">{offre[`conditions${dansLaLangue(langue)}`]}</p>
      <p className="small">
        {quand}. {t.acces[offre.acces]}. {remplir(t.de, { nom: offre.marque })}.
      </p>
      {offre.phase !== 'ouvert' ? null : offre.code !== null || offre.peutLire ? (
        <CodePromotionnel avantageId={offre.id} slug={slug} titre={titre} code={offre.code} />
      ) : (
        <p>{inscrit ? t.sortie : t.rejoindre}</p>
      )}
    </li>
  );
}

function Lot({ lot, langue }: { lot: LotPublic; langue: Locale }) {
  const t = textesPartenaires[langue].challenge.lots;
  const suffixe = dansLaLangue(langue);
  return (
    <li className="lot">
      <p className="lot__tirage">{lot.semaine === TIRAGE_FINAL ? t.final : remplir(t.semaine, { n: lot.semaine })}</p>
      <div>
        <h3>{lot[`titre${suffixe}`]}</h3>
        <p>
          {accorder(t.quantite, lot.quantite, langue)}
          {lot.valeurCents === null
            ? ''
            : ` ${remplir(t.valeur, { valeur: formaterMontant(lot.valeurCents, langue) })}`}
        </p>
        <p className="small">{remplir(t.de, { nom: lot.marque })}</p>
        {lot[`details${suffixe}`] === '' ? null : <p className="texte-libre">{lot[`details${suffixe}`]}</p>}
      </div>
    </li>
  );
}

/**
 * Marques, codes et lots d'un challenge (docs/partenaires.md). La mention dit que le partenariat est commercial. Les lots
 * ne viennent que d'un concours ouvert, ou d'un exemple qui le dit. `territoires` : noms de ceux que ses règles admettent.
 */
export function SoutiensDuChallenge({
  challenge,
  soutiens: { partenaires, avantages, lots, regles },
  inscrit,
  langue,
  territoires,
}: {
  challenge: { slug: string; demonstration: boolean };
  soutiens: PartenairesDuChallenge;
  inscrit: boolean;
  langue: Locale;
  territoires: readonly string[];
}) {
  if (partenaires.length === 0) return null;
  const t = textesPartenaires[langue].challenge;
  return (
    <>
      <section className="sec sec--tight sec-challenge" aria-labelledby="soutiens-titre">
        <div className="wrap pile">
          <h2 id="soutiens-titre">{t.titre}</h2>
          {challenge.demonstration ? null : <p className="small">{t.mention}</p>}
          <ul className="soutiens">
            {partenaires.map((marque) => (
              <Marque key={marque.id} marque={marque} langue={langue} />
            ))}
          </ul>
          {avantages.length > 0 ? (
            <>
              <h3>{t.codes.titre}</h3>
              <p>{t.codes.lead}</p>
              <ul className="offres">
                {avantages.map((offre) => (
                  <Code key={offre.id} offre={offre} slug={challenge.slug} inscrit={inscrit} langue={langue} />
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </section>
      {lots.length > 0 ? (
        <section className="sec sec--tight sec-challenge" aria-labelledby="lots-titre">
          <div className="wrap pile">
            <h2 id="lots-titre">{t.lots.titre}</h2>
            <p>{challenge.demonstration ? t.lots.exemple : t.lots.lead}</p>
            <ul className="lots">
              {lots.map((lot) => (
                <Lot key={lot.id} lot={lot} langue={langue} />
              ))}
            </ul>
            {regles ? (
              <>
                <h3>{t.lots.regles}</h3>
                <ul className="liste-regles">
                  {phrasesDuConcours(regles, langue, territoires).map((phrase) => (
                    <li key={phrase}>{phrase}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        </section>
      ) : null}
    </>
  );
}
