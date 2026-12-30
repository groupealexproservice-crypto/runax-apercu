import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Lien } from '@/components/i18n/Langue';
import { ResultatObjectif } from '@/components/objectifs/FormulairesObjectif';
import { Repetitions } from '@/components/objectifs/Repetitions';
import {
  adresseObjectif,
  Echeance,
  EtiquettesObjectif,
  LectureResultat,
  tempsVise,
} from '@/components/objectifs/Objectifs';
import { GesteConfirme } from '@/components/ui/GesteConfirme';
import { PageHero } from '@/components/ui/PageHero';
import {
  abandonnerMonObjectif,
  reprendreMonObjectif,
  retirerMonResultat,
  supprimerMonObjectif,
} from '@/lib/actions/objectifs';
import { formaterKm } from '@/lib/domain/formats';
import { libelleDistance, nomObjectif, peutSeConclure } from '@/lib/domain/objectifs';
import { libelleTerrain } from '@/lib/domain/sorties';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesObjectifs } from '@/lib/i18n/textes/objectifs';
import { textesStrategie } from '@/lib/i18n/textes/strategie';
import { PAGE_STRATEGIE } from '@/lib/performance-lab/strategie';
import { objectifDe } from '@/lib/serveur/objectifs';
import { repetitionsDe } from '@/lib/serveur/repetitions-course';
import { strategiesDe } from '@/lib/serveur/strategies-course';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts, chemin dynamique), hors indexation ; le titre ne dit pas le nom de l'objectif. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesObjectifs[await langueDeLaRequete()].sortie.titre,
    robots: { index: false, follow: false },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(adresseObjectif(id));
  const langue = await langueDeLaRequete();
  const t = textesObjectifs[langue];
  const { gardees } = textesStrategie[langue].fiche;
  // L'objectif d'une autre personne est traité comme inexistant.
  const fiche = await objectifDe(usager.id, id);
  if (!fiche) notFound();
  const { objectif, sortie, candidates, suiviParLeLaboratoire, coachLaVoit } = fiche;
  // Une course seulement ; un but personnel n'a ni répétition ni stratégie.
  const repetees = await repetitionsDe(usager.id, id);
  const strategies = repetees
    ? (await strategiesDe(usager.id)).strategies.filter((s) => s.objectif.id === id).map((s) => s.strategie)
    : [];
  const maintenant = new Date();
  const nom = nomObjectif(objectif, langue);
  const date = formaterDateLongue(objectif.date, langue);
  const faits = [
    objectif.distanceM === null ? null : { nom: t.fiche.distance, valeur: libelleDistance(objectif.distanceM, langue) },
    objectif.objectifS === null ? null : { nom: t.fiche.tempsVise, valeur: tempsVise(objectif) },
    objectif.terrain === null ? null : { nom: t.fiche.terrain, valeur: libelleTerrain(objectif.terrain, langue) },
  ].filter((fait) => fait !== null);

  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={nom}
        lead={
          objectif.etat === 'prevu' ? (
            <Echeance objectif={objectif} langue={langue} maintenant={maintenant} />
          ) : (
            `${t.etats[objectif.etat]} · ${date}`
          )
        }
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/objectifs', label: t.metaTitre },
          { label: nom },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <EtiquettesObjectif objectif={objectif} suivie={suiviParLeLaboratoire} langue={langue} />
          <dl className="faits">
            {faits.map((fait) => (
              <div key={fait.nom}>
                <dt>{fait.nom}</dt>
                <dd>{fait.valeur}</dd>
              </div>
            ))}
          </dl>
          {objectif.note ? (
            <section aria-labelledby="note-titre">
              <h2 id="note-titre">{t.fiche.note}</h2>
              <p className="texte-libre">{objectif.note}</p>
            </section>
          ) : null}

          {objectif.etat === 'abandonne' ? null : (
            <section aria-labelledby="resultat-titre" className="pile">
              <h2 id="resultat-titre">{t.resultat.titre}</h2>
              {objectif.etat === 'prevu' && !peutSeConclure(objectif, maintenant) ? (
                <p>{remplir(t.resultat.attente, { date })}</p>
              ) : (
                <>
                  {candidates.length === 0 && objectif.nature === 'course' && objectif.etat === 'prevu' ? (
                    <p>
                      {t.resultat.aucuneCandidate}{' '}
                      <Lien href="/mon-espace/sorties/nouvelle">{t.resultat.ajouterSortie}</Lien>
                    </p>
                  ) : null}
                  <ResultatObjectif
                    objectif={{ id: objectif.id, version: objectif.version }}
                    note={objectif.etat === 'couru'}
                    temps={objectif.resultatS === null ? '' : formaterTemps(objectif.resultatS)}
                    // Une seule course à pied ce jour-là : elle est proposée, la personne confirme en enregistrant.
                    sortieId={
                      objectif.sortieId ??
                      (objectif.etat === 'prevu' && objectif.nature === 'course' && candidates.length === 1
                        ? (candidates[0]?.id ?? '')
                        : '')
                    }
                    candidates={candidates.map((s) => ({
                      valeur: s.id,
                      libelle: `${formaterDateLongue(s.date, langue)} · ${s.titre} · ${formaterKm(s.distanceM, langue)} km · ${formaterTemps(s.dureeS)}`,
                    }))}
                    avecTemps={objectif.distanceM !== null}
                  >
                    <LectureResultat objectif={objectif} sortie={sortie} langue={langue} />
                  </ResultatObjectif>
                </>
              )}
            </section>
          )}

          {strategies.length === 0 ? null : (
            <section aria-labelledby="strategies-titre" className="pile">
              <h2 id="strategies-titre">{gardees.titre}</h2>
              <p>{objectif.etat === 'couru' ? gardees.apres : gardees.avant}</p>
              <ul>
                {strategies.map((strategie) => (
                  <li key={strategie.id}>
                    <Lien href={`${PAGE_STRATEGIE}/${strategie.id}`}>{strategie.nom}</Lien> ·{' '}
                    {formaterTemps(strategie.tempsS)}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {repetees ? <Repetitions objectifId={objectif.id} {...repetees} langue={langue} /> : null}

          <section aria-labelledby="gestion-titre">
            <h2 id="gestion-titre">{t.gestion}</h2>
            <div className="btn-row">
              <Lien className="btn btn--ghost" href={`${adresseObjectif(objectif.id)}/modifier`}>
                {t.modifier}
              </Lien>
              {objectif.nature === 'course' ? (
                <Lien className="btn btn--ghost" href={PAGE_STRATEGIE}>
                  {textesStrategie[langue].metaTitre}
                </Lien>
              ) : null}
              {objectif.etat === 'abandonne' ? (
                <form action={reprendreMonObjectif}>
                  <input type="hidden" name="id" value={objectif.id} />
                  <button className="btn btn--primary" type="submit">
                    {t.reprendre}
                  </button>
                </form>
              ) : null}
            </div>
            {objectif.etat === 'couru' ? (
              <GesteConfirme
                action={retirerMonResultat}
                champs={{ id: objectif.id }}
                titre={t.resultat.retirer}
                avertissement={t.resultat.retirerIndice}
                bouton={t.resultat.retirerBouton}
              />
            ) : null}
            {objectif.etat === 'prevu' ? (
              <GesteConfirme
                action={abandonnerMonObjectif}
                champs={{ id: objectif.id }}
                titre={t.abandonner}
                avertissement={t.abandonnerIndice}
                bouton={t.abandonnerBouton}
              />
            ) : null}
            <GesteConfirme
              action={supprimerMonObjectif}
              champs={{ id: objectif.id }}
              titre={t.supprimer}
              avertissement={t.supprimerIndice}
              bouton={t.supprimerBouton}
            />
          </section>
          {coachLaVoit ? (
            <p className="small">
              {t.regards.coachVoitCelle} <Lien href="/mon-espace/coaching">{t.regards.lien}</Lien>
            </p>
          ) : null}
        </div>
      </section>
    </>
  );
}
