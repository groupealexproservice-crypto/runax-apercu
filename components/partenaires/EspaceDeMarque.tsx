import { periodeEnClair } from '@/components/campagnes/libelles';
import { Tableau } from '@/components/campagnes/FicheEquipe';
import { Lien } from '@/components/i18n/Langue';
import { Badge } from '@/components/ui/Badge';
import { Confirmation, Utilisations } from './GestesDeMarque';
import { SEUIL_PUBLIC } from '@/lib/domain/campagnes';
import { TIRAGE_FINAL } from '@/lib/domain/concours';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { formaterMontant } from '@/lib/domain/taxes';
import { bornesSansRedite, formaterDateLongue, formaterJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesPartenaires } from '@/lib/i18n/textes/partenaires';
import type { EspaceDeMarque as Espace, PartenariatDeMarque } from '@/lib/serveur/partenaires';

/** Ce qu'une marque lit de ses challenges (app/mon-espace/partenaire) : des sommes, jamais une personne. */

const dansLaLangue = (langue: Locale) => (langue === 'fr' ? 'Fr' : 'En');

function etatDeConfirmation(
  { confirmeLe, confirmePar }: { confirmeLe: string | null; confirmePar: 'marque' | 'equipe' | null },
  langue: Locale,
): string {
  const t = textesPartenaires[langue].espace.confirmation;
  if (confirmeLe === null) return t.attendue;
  return remplir(confirmePar === 'marque' ? t.parMarque : t.parEquipe, { date: formaterJour(confirmeLe, langue) });
}

function Totaux({ partenariat: { chiffres }, langue }: { partenariat: PartenariatDeMarque; langue: Locale }) {
  const t = textesPartenaires[langue].espace.chiffres;
  const personnes = (nombre: number | null) =>
    nombre === null ? remplir(t.moins, { n: SEUIL_PUBLIC }) : formaterEntier(nombre, langue);
  const faits = [
    [t.inscrits, personnes(chiffres.inscrits)],
    [t.actifs, personnes(chiffres.actifs)],
    [t.sorties, chiffres.sorties === null ? t.masque : formaterEntier(chiffres.sorties, langue)],
    [t.km, chiffres.metres === null ? t.masque : `${formaterKm(chiffres.metres, langue)} km`],
    [t.visites, t.nonMesurees],
  ];
  return (
    <>
      <h3>{t.titre}</h3>
      <dl className="facts">
        {faits.map(([nom, valeur]) => (
          <div key={nom}>
            <dt>{nom}</dt>
            <dd className="num">{valeur}</dd>
          </div>
        ))}
      </dl>
      <p className="small">{remplir(t.note, { n: SEUIL_PUBLIC })}</p>
    </>
  );
}

function Semaines({ partenariat: { id, semaines }, langue }: { partenariat: PartenariatDeMarque; langue: Locale }) {
  if (semaines.length === 0) return null;
  const { espace, challenge } = textesPartenaires[langue];
  return (
    <Tableau
      id={`semaines-${id}`}
      legende={espace.semaines.legende}
      colonnes={[espace.semaines.semaine, espace.semaines.personnes]}
    >
      {semaines.map((semaine) => {
        const periode = periodeEnClair(semaine, langue);
        return (
          <tr key={semaine.numero}>
            <th scope="row">
              {remplir(challenge.lots.semaine, { n: semaine.numero })}, {periode.charAt(0).toLowerCase()}
              {periode.slice(1)}
            </th>
            <td>
              {semaine.validees === null
                ? remplir(espace.chiffres.moins, { n: SEUIL_PUBLIC })
                : formaterEntier(semaine.validees, langue)}
            </td>
          </tr>
        );
      })}
    </Tableau>
  );
}

function Lots({ partenariat: { lots }, langue }: { partenariat: PartenariatDeMarque; langue: Locale }) {
  const { espace, challenge } = textesPartenaires[langue];
  return (
    <>
      <h3>{espace.lots.titre}</h3>
      {lots.length === 0 ? (
        <p>{espace.lots.vide}</p>
      ) : (
        <ul className="liste-gestion">
          {lots.map((lot) => {
            const titre = lot[`titre${dansLaLangue(langue)}`];
            return (
              <li key={lot.id}>
                <div>
                  <p>
                    <strong>{titre}</strong>
                  </p>
                  <p className="small">
                    {lot.semaine === TIRAGE_FINAL
                      ? challenge.lots.final
                      : remplir(challenge.lots.semaine, { n: lot.semaine })}
                    . {accorder(challenge.lots.quantite, lot.quantite, langue)}
                    {lot.valeurCents === null
                      ? ''
                      : ` ${remplir(challenge.lots.valeur, { valeur: formaterMontant(lot.valeurCents, langue) })}`}
                  </p>
                  <p className="small">{etatDeConfirmation(lot, langue)}</p>
                </div>
                <Confirmation type="lot" id={lot.id} titre={titre} confirme={lot.confirmeLe !== null} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function Codes({ partenariat: { avantages }, langue }: { partenariat: PartenariatDeMarque; langue: Locale }) {
  const { espace, challenge } = textesPartenaires[langue];
  const t = espace.codes;
  return (
    <>
      <h3>{t.titre}</h3>
      {avantages.length === 0 ? (
        <p>{t.vide}</p>
      ) : (
        <ul className="liste-gestion">
          {avantages.map((code) => {
            const titre = code[`titre${dansLaLangue(langue)}`];
            return (
              <li key={code.id}>
                <div>
                  <p>
                    <strong>{titre}</strong>
                  </p>
                  <p className="small">
                    {code.code}. {remplir(challenge.codes.valable, bornesSansRedite(code.debut, code.fin, langue))}.{' '}
                    {challenge.codes.acces[code.acces]}.
                  </p>
                  <p className="small">{etatDeConfirmation(code, langue)}</p>
                  <dl className="fait-seul">
                    <dt>{t.lus}</dt>
                    <dd className="num">
                      {code.remis === null
                        ? remplir(espace.chiffres.moins, { n: SEUIL_PUBLIC })
                        : formaterEntier(code.remis, langue)}
                    </dd>
                  </dl>
                </div>
                <Confirmation type="avantage" id={code.id} titre={titre} confirme={code.confirmeLe !== null} />
                <Utilisations
                  avantageId={code.id}
                  titre={titre}
                  nombre={code.utilisations === null ? '' : String(code.utilisations)}
                />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function Partenariat({ partenariat, langue }: { partenariat: PartenariatDeMarque; langue: Locale }) {
  const t = textesPartenaires[langue].espace;
  const suffixe = dansLaLangue(langue);
  const { id, statut, brief, challenge } = partenariat;
  const texte = partenariat[`texte${suffixe}`];
  return (
    <section aria-labelledby={`partenariat-${id}`}>
      <h2 id={`partenariat-${id}`}>{challenge[`titre${suffixe}`]}</h2>
      <p>
        {periodeEnClair(challenge, langue)}. {t.statuts[statut]}
      </p>
      {challenge.publie ? (
        <p>
          <Lien className="link-arrow" href={`/challenges/${challenge.slug}`}>
            {t.voir}
          </Lien>
        </p>
      ) : null}
      <Totaux partenariat={partenariat} langue={langue} />
      <Semaines partenariat={partenariat} langue={langue} />
      <Lots partenariat={partenariat} langue={langue} />
      <Codes partenariat={partenariat} langue={langue} />
      <h3>{t.texte}</h3>
      <p>{texte === '' ? t.aucunTexte : texte}</p>
      <h3>{t.convenu}</h3>
      <p className="texte-libre">{brief === '' ? t.aucunConvenu : brief}</p>
    </section>
  );
}

export function EspaceDeMarque({ marque, langue }: { marque: Espace; langue: Locale }) {
  const t = textesPartenaires[langue].espace;
  return (
    <>
      <p>
        <strong>{marque.nom}</strong> {marque.demonstration ? <Badge variant="example">{t.exemple}</Badge> : null}{' '}
        {remplir(t.accord, { date: formaterDateLongue(marque.accordLe, langue) })}
      </p>
      {marque.partenariats.length === 0 ? <p>{t.aucunPartenariat}</p> : null}
      {marque.partenariats.map((partenariat) => (
        <Partenariat key={partenariat.id} partenariat={partenariat} langue={langue} />
      ))}
    </>
  );
}
