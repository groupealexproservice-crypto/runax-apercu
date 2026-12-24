import { GestesConnexion } from '@/components/connexions/FormulairesConnexion';
import { formaterEntier } from '@/lib/domain/formats';
import { dateDuJour, formaterDateHeure, formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesReglages } from '@/lib/i18n/textes/reglages';
import type { EtatConnexion } from '@/lib/serveur/connexions';

/** Le connecteur d'essai et son état : ce qui est arrivé, ce qui attend, ce qui a échoué, qui a retiré l'accès. */
export function ConnecteurEssai({
  connexion,
  ouvert,
  langue,
}: {
  connexion: EtatConnexion | null;
  ouvert: boolean;
  langue: Locale;
}) {
  const t = textesReglages[langue].connexions.essai;
  const jour = (instant: string) => formaterDateLongue(dateDuJour(new Date(instant)), langue);
  const active = connexion?.statut === 'active';
  return (
    <article className="card">
      <h2 className="carte-titre">{t.titre}</h2>
      <p>
        <span className={`badge ${active ? 'badge--solid' : 'badge--confirm'}`}>
          {t.etats[connexion?.statut ?? 'absente']}
        </span>
      </p>
      <p>{t.description}</p>
      {connexion && active ? (
        <dl className="faits">
          <div>
            <dt>{t.compte}</dt>
            <dd>{connexion.compteExterne}</dd>
          </div>
          <div>
            <dt>{t.depuis}</dt>
            <dd>{jour(connexion.ouverteLe)}</dd>
          </div>
          <div>
            <dt>{t.dernier}</dt>
            <dd>
              {connexion.dernierMessageLe === null ? t.jamais : formaterDateHeure(connexion.dernierMessageLe, langue)}
            </dd>
          </div>
          <div>
            <dt>{t.sorties}</dt>
            <dd>{formaterEntier(connexion.sorties, langue)}</dd>
          </div>
        </dl>
      ) : null}
      {connexion?.retireePar && connexion.retireeLe ? (
        <p>
          {[
            remplir(t.retireePar[connexion.retireePar], { date: jour(connexion.retireeLe) }),
            connexion.sorties > 0 ? accorder(t.restent, connexion.sorties, langue) : '',
          ]
            .filter(Boolean)
            .join(' ')}
        </p>
      ) : null}
      {connexion && connexion.enAttente > 0 ? (
        <p className="callout">{accorder(t.enAttente, connexion.enAttente, langue)}</p>
      ) : null}
      {connexion && connexion.enEchec > 0 ? (
        <p className="callout callout--warn">{accorder(t.enEchec, connexion.enEchec, langue)}</p>
      ) : null}
      <GestesConnexion
        fournisseur="essai"
        statut={connexion?.statut ?? null}
        sorties={connexion?.sorties ?? 0}
        ouvert={ouvert}
      />
    </article>
  );
}
