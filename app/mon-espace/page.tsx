import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { formaterKm } from '@/lib/domain/formats';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { estCoach } from '@/lib/serveur/coaching';
import { profilDe } from '@/lib/serveur/comptes';
import { journalDe } from '@/lib/serveur/journal';
import { decisionsPourAuteur } from '@/lib/serveur/moderation';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesEspace[await langueDeLaRequete()].tableau;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace');
  const langue = await langueDeLaRequete();
  const t = textesEspace[langue].tableau;
  const sorties = await journalDe(usager.id);
  const distanceTotaleM = sorties.reduce((somme, s) => somme + s.distanceM, 0);
  const partagees = sorties.filter((s) => s.partage === 'membres').length;
  const derniere = sorties[0];
  const coach = await estCoach(usager.id);
  const profil = await profilDe(usager.id);
  const enVigueur = (await decisionsPourAuteur(usager.id, langue)).filter((x) => x.etat === 'en-vigueur');
  const masques = enVigueur.filter((x) => x.contenu.type !== 'membre').length;
  const surProfil = enVigueur.length - masques;

  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={remplir(t.titre, { pseudo: usager.pseudo })}
        lead={t.lead}
        crumbs={[{ href: '/', label: getT(langue)('nav.home') }, { label: textesEspace[langue].fil.espace }]}
      />
      <section className="sec">
        <div className="wrap pile">
          {profil && profil.courrielVerifieLe === null ? (
            <p className="callout callout--warn" role="note">
              <strong>{t.confirmerFort}</strong> {t.confirmerSuite}{' '}
              <Lien href="/mon-espace/securite">{t.nouveauLien}</Lien>
            </p>
          ) : null}
          {enVigueur.length > 0 ? (
            <p className="callout callout--warn" role="note">
              {masques > 0 ? (
                <>
                  <strong>{accorder(t.masques, masques, langue)}</strong> {t.parEquipe}{' '}
                </>
              ) : null}
              {surProfil > 0 ? (
                <>
                  <strong>{accorder(t.mesures, surProfil, langue)}</strong> {t.parDecision}{' '}
                </>
              ) : null}
              <Lien href="/mon-espace/moderation">{accorder(t.lireDecisions, enVigueur.length, langue)}</Lien>
            </p>
          ) : null}
          <div className="grid grid--3">
            <article className="card">
              <h2 className="carte-titre">{t.sorties}</h2>
              <p className="num">{sorties.length}</p>
              <p className="small">{remplir(t.partagees, { n: partagees })}</p>
            </article>
            <article className="card">
              <h2 className="carte-titre">{t.distance}</h2>
              <p className="num">{formaterKm(distanceTotaleM, langue)} km</p>
            </article>
            <article className="card">
              <h2 className="carte-titre">{t.derniere}</h2>
              {derniere ? (
                <>
                  <p>
                    <Lien href={`/mon-espace/sorties/${derniere.id}`}>{derniere.titre}</Lien>
                  </p>
                  <p className="small">{formaterDateLongue(derniere.date, langue)}</p>
                </>
              ) : (
                <p>{t.aucune}</p>
              )}
            </article>
          </div>
          <div className="btn-row">
            <Lien className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
              {t.ajouter}
            </Lien>
            <Lien className="btn btn--ghost" href="/outils/import">
              {t.importer}
            </Lien>
            <Lien className="btn btn--ghost" href="/mon-espace/plans">
              {t.plans}
            </Lien>
            <Lien className="btn btn--ghost" href="/mon-espace/coaching">
              {t.coaching}
            </Lien>
            {coach ? (
              <Lien className="btn btn--ghost" href="/mon-espace/coach">
                {t.coach}
              </Lien>
            ) : null}
          </div>
          <p className="small">{t.communaute}</p>
        </div>
      </section>
    </>
  );
}
