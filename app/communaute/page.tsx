import type { Metadata } from 'next';
import { NomDeMembre } from '@/components/communaute/NomDeMembre';
import { CarteSortie } from '@/components/espace/CarteSortie';
import { EtatVide } from '@/components/espace/EtatVide';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { AVIS_MEMBRE_BLOQUE } from '@/lib/domain/communaute';
import { libelleNature } from '@/lib/domain/sorties';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCommunaute } from '@/lib/i18n/textes/communaute';
import { filCommunautaire } from '@/lib/serveur/communaute';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts) : titre, description et adresse canonique dans la langue de la requête. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesCommunaute[langue];
  return {
    title: t.metaTitre,
    description: t.description,
    alternates: alternatesDe('/communaute', langue, config.langues),
  };
}

/**
 * Les liens suivent la langue de la page (Lien) : la page d'une sortie partagée, le profil d'un membre, le journal et la
 * nouvelle sortie sont traduits. Titres et pseudos restent ceux des membres. Après un blocage, la personne revient ici :
 * l'avis le confirme et dit où le lever.
 */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[]; avis?: string | string[] }>;
}) {
  const { page, avis } = await searchParams;
  const langue = await langueDeLaRequete();
  const t = textesCommunaute[langue];
  const usager = await usagerCourant();
  const fil = usager ? await filCommunautaire(vueDe(usager), Number(typeof page === 'string' ? page : '1')) : null;

  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.titre}
        lead={t.lead}
        crumbs={[{ href: '/', label: getT(langue)('nav.home') }, { label: t.metaTitre }]}
      />
      <section className="sec">
        <div className="wrap pile">
          {usager && avis === AVIS_MEMBRE_BLOQUE ? (
            <p className="form-status form-status--ok" role="status">
              {texteRiche(t.blocage.fait, {
                lien: (contenu) => <Lien href="/mon-espace/profil#bloques-titre">{contenu}</Lien>,
              })}
            </p>
          ) : null}
          {usager ? (
            <div className="btn-row">
              <Lien className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
                {t.membre.ajouter}
              </Lien>
              <Lien className="btn btn--ghost" href="/mon-espace/sorties">
                {t.membre.journal}
              </Lien>
              <Lien className="btn btn--ghost" href="/clubs">
                {t.membre.clubs}
              </Lien>
              <Lien className="btn btn--ghost" href="/challenges">
                {t.membre.collectifs}
              </Lien>
              <Lien className="btn btn--ghost" href="/communaute/challenges">
                {t.membre.challenges}
              </Lien>
              <Lien className="btn btn--ghost" href="/communaute/evenements">
                {t.membre.evenements}
              </Lien>
            </div>
          ) : (
            <div className="callout">
              <p>{t.invitation.texte}</p>
              <div className="btn-row">
                <Lien className="btn btn--primary" href="/compte/inscription">
                  {t.invitation.creer}
                </Lien>
                <Lien className="btn btn--ghost" href="/compte/connexion?suite=/communaute">
                  {t.invitation.connecter}
                </Lien>
              </div>
            </div>
          )}

          {fil ? (
            fil.elements.length === 0 ? (
              <EtatVide espace="communaute" texte={t.filVide} />
            ) : (
              <ul className="liste-sorties">
                {fil.elements.map((c) => (
                  <li key={c.id}>
                    <CarteSortie
                      niveau={2}
                      href={`/communaute/sorties/${c.id}`}
                      titre={c.titre}
                      type={libelleNature(c, langue)}
                      date={c.date}
                      distanceM={c.distanceM}
                      dureeS={c.dureeS}
                      allure={c.allure}
                      langue={langue}
                      pied={
                        <span>
                          {t.carte.par} <NomDeMembre pseudo={c.auteur.pseudo} profilOuvert={c.auteur.profilOuvert} /> ·{' '}
                          {accorder(t.carte.bravos, c.nbBravos, langue)} ·{' '}
                          {accorder(t.carte.commentaires, c.nbCommentaires, langue)}
                        </span>
                      }
                    />
                  </li>
                ))}
              </ul>
            )
          ) : null}

          {fil && fil.pages > 1 ? (
            <nav aria-label={t.pagination.nom} className="pagination">
              {fil.page > 1 ? <Lien href={`/communaute?page=${fil.page - 1}`}>{t.pagination.precedente}</Lien> : null}
              <span>{remplir(t.pagination.position, { page: fil.page, pages: fil.pages })}</span>
              {fil.page < fil.pages ? (
                <Lien href={`/communaute?page=${fil.page + 1}`}>{t.pagination.suivante}</Lien>
              ) : null}
            </nav>
          ) : null}
        </div>
      </section>

      {usager ? null : (
        <section className="sec sec--tight" aria-labelledby="collectifs-titre">
          <div className="wrap pile">
            <h2 id="collectifs-titre">{t.collectifs.titre}</h2>
            <p>{t.collectifs.texte}</p>
            <p>
              <Lien href="/challenges">{t.collectifs.lien}</Lien>
            </p>
          </div>
        </section>
      )}

      <section className="sec sec--tight" aria-labelledby="regles-titre">
        <div className="wrap pile">
          <h2 id="regles-titre">{t.regles.titre}</h2>
          <ul className="liste-regles">
            {t.regles.liste.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="montreal-titre">
        <div className="wrap pile">
          <h2 id="montreal-titre">{t.montreal.titre}</h2>
          <p>
            {t.montreal.texte} <Badge variant="confirm">{getT(langue)('labels.toConfirm')}</Badge>
          </p>
          <p>
            <Lien href="/communaute/sortie-montreal">{t.montreal.lien}</Lien>
          </p>
        </div>
      </section>
    </>
  );
}
