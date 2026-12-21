import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { FormulairePartage } from '@/components/journal/FormulairePartage';
import { PageHero } from '@/components/ui/PageHero';
import { supprimerMaSortie } from '@/lib/actions/journal';
import { libelleType, peutPartager } from '@/lib/domain/sorties';
import { formaterKm } from '@/lib/domain/formats';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { sortieDeJournal } from '@/lib/serveur/journal';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts, chemin dynamique), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesEspace[await langueDeLaRequete()].sortie;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/sorties/${id}`);
  const sortie = await sortieDeJournal(usager.id, id);
  if (!sortie) notFound();
  const langue = await langueDeLaRequete();
  const textes = textesEspace[langue];
  const t = textes.sortie;
  const km = formaterKm(sortie.distanceM, langue);

  return (
    <>
      <PageHero
        kicker={libelleType(sortie.type, langue)}
        title={sortie.titre}
        lead={`${formaterDateLongue(sortie.date, langue)} · ${km} km · ${formaterTemps(sortie.dureeS)}`}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textes.fil.espace },
          { href: '/mon-espace/sorties', label: textes.fil.journal },
          { label: sortie.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <ul className="resume-grille">
            <li>
              <strong>{km} km</strong>
              <span>{t.distance}</span>
            </li>
            <li>
              <strong>{formaterTemps(sortie.dureeS)}</strong>
              <span>{t.duree}</span>
            </li>
            <li>
              <strong>{sortie.allure}</strong>
              <span>{t.allure}</span>
            </li>
            <li>
              <strong>{sortie.deniveleM === null ? '—' : `+${sortie.deniveleM} m`}</strong>
              <span>{t.denivele}</span>
            </li>
            {sortie.fcMoyenne !== null ? (
              <li>
                <strong>{sortie.fcMoyenne} bpm</strong>
                <span>{t.fcMoyenne}</span>
              </li>
            ) : null}
            {sortie.fcMax !== null ? (
              <li>
                <strong>{sortie.fcMax} bpm</strong>
                <span>{t.fcMax}</span>
              </li>
            ) : null}
            <li>
              <strong>{sortie.nbBravos}</strong>
              <span>{t.bravos}</span>
            </li>
            <li>
              <strong>{sortie.nbCommentaires}</strong>
              <span>{t.commentaires}</span>
            </li>
          </ul>

          <p className="small">{sortie.origine === 'fichier' ? t.origineFichier : t.origineSaisie}</p>
          {sortie.fcMoyenne !== null || sortie.fcMax !== null ? (
            <p className="small">
              {texteRiche(t.sante, {
                lien: (contenu) => <Lien href="/mon-espace/confidentialite#sante-titre">{contenu}</Lien>,
              })}
            </p>
          ) : null}

          {sortie.notes ? (
            <section aria-labelledby="notes-titre">
              <h2 id="notes-titre">{t.notes}</h2>
              <p className="texte-libre">{sortie.notes}</p>
            </section>
          ) : null}

          {sortie.masquee ? (
            <p className="callout callout--warn">
              {t.masquee} <Lien href="/mon-espace/moderation">{t.lireDecision}</Lien>
            </p>
          ) : null}

          <section aria-labelledby="partage-titre">
            <h2 id="partage-titre">{t.partage}</h2>
            <p>
              {sortie.partage === 'membres' && sortie.partageLe
                ? remplir(t.partageeDepuis, { date: formaterDateLongue(sortie.partageLe.slice(0, 10), langue) })
                : t.privee}
            </p>
            <FormulairePartage sortieId={sortie.id} partage={sortie.partage} autorise={peutPartager(sortie.origine)} />
            {sortie.partage === 'membres' ? (
              <p>
                <Lien href={`/communaute/sorties/${sortie.id}`}>{t.voirCommunaute}</Lien>
              </p>
            ) : null}
          </section>

          <section aria-labelledby="gestion-titre">
            <h2 id="gestion-titre">{t.gestion}</h2>
            <div className="btn-row">
              <Lien className="btn btn--ghost" href={`/mon-espace/sorties/${sortie.id}/modifier`}>
                {t.modifier}
              </Lien>
            </div>
            <details className="signalement">
              <summary>{t.supprimer}</summary>
              <form action={supprimerMaSortie} className="form">
                <input type="hidden" name="sortieId" value={sortie.id} />
                <p className="field__hint">{t.supprimerIndice}</p>
                <div className="btn-row">
                  <button type="submit" className="btn btn--ghost">
                    {t.supprimerBouton}
                  </button>
                </div>
              </form>
            </details>
          </section>
        </div>
      </section>
    </>
  );
}
