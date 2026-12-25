import { FormulaireSortieClub } from '@/components/clubs/FormulairesClub';
import { GestesDeSortie } from '@/components/clubs/GestesDeSortie';
import { Reponses } from '@/components/clubs/Reponses';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { NomDeMembre } from '@/components/communaute/NomDeMembre';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { departEnClair } from '@/lib/domain/clubs';
import { nomDuFuseau } from '@/lib/domain/fuseaux';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { accorder } from '@/lib/i18n/remplir';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import type { NomVu } from '@/lib/serveur/social';
import type { PageSortieClub } from '@/lib/serveur/sorties-club';

/** Noms de ceux qui viennent, ou viennent peut-être. */
function Noms({ titre, noms }: { titre: string; noms: readonly NomVu[] }) {
  if (noms.length === 0) return null;
  return (
    <div>
      <h3>{titre}</h3>
      <ul className="noms">
        {noms.map((nom) => (
          <li key={nom.pseudo}>
            <NomDeMembre pseudo={nom.pseudo} profilOuvert={nom.profilOuvert} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Page d'une sortie de club, pour ses membres : quand, où, sa réponse, qui vient. Une sortie à venir se corrige ou
 * s'annule ; annulée ou passée, elle peut être supprimée.
 */
export function SortieDuClub({ vue, langue }: { vue: PageSortieClub; langue: Locale }) {
  const textes = textesClubs[langue];
  const t = textes.sortie;
  const { sortie, club } = vue;
  const ouverte = !vue.annulee && !vue.commencee;
  const personne = vue.oui.length + vue.peutEtre.length + vue.non === 0;
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={sortie.titre}
        lead={departEnClair(sortie, langue)}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/clubs', label: textes.catalogue.metaTitre },
          { href: `/clubs/${club.slug}`, label: club.nom },
          { label: sortie.titre },
        ]}
      >
        {ouverte ? null : (
          <p className="callout callout--warn" role="note">
            {vue.annulee ? t.annulee : t.commencee}
          </p>
        )}
        <dl className="faits faits--longs">
          <div>
            <dt>{t.faits.lieu}</dt>
            <dd>{sortie.lieu}</dd>
          </div>
          <div>
            <dt>{t.faits.heure}</dt>
            <dd>{nomDuFuseau(sortie.fuseau, langue)}</dd>
          </div>
          <div>
            <dt>{t.faits.club}</dt>
            <dd>
              <Lien href={`/clubs/${club.slug}`}>{club.nom}</Lien>
            </dd>
          </div>
        </dl>
      </PageHero>
      <section className="sec">
        <div className="wrap--narrow pile">
          {sortie.description ? <p className="texte-libre">{sortie.description}</p> : null}
          {ouverte ? (
            <section aria-labelledby="reponse">
              <h2 id="reponse">{t.question}</h2>
              <Reponses evenementId={sortie.id} maReponse={vue.maReponse} />
            </section>
          ) : null}
          <section aria-labelledby="qui-vient">
            <h2 id="qui-vient">{t.qui}</h2>
            {personne ? <p>{t.personne}</p> : null}
            <Noms titre={accorder(t.oui, vue.oui.length, langue)} noms={vue.oui} />
            <Noms titre={accorder(t.peutEtre, vue.peutEtre.length, langue)} noms={vue.peutEtre} />
            {vue.non > 0 ? <p>{accorder(t.non, vue.non, langue)}</p> : null}
          </section>
          {ouverte ? <p className="callout">{t.prudence}</p> : null}
          {vue.gerable ? (
            <section aria-labelledby="modifier">
              <h2 id="modifier">{ouverte ? t.modifier : t.supprimer}</h2>
              {ouverte ? <p>{t.modifierLead}</p> : null}
              {ouverte ? <FormulaireSortieClub sortie={sortie} fuseau={sortie.fuseau} /> : null}
              <GestesDeSortie evenementId={sortie.id} aVenir={ouverte} />
            </section>
          ) : null}
          {vue.estAuteur ? null : <FormulaireSignalement cibleType="evenement" cibleId={sortie.id} />}
        </div>
      </section>
    </>
  );
}
