import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Lien } from '@/components/i18n/Langue';
import { RavitaillementsEssayes } from '@/components/objectifs/Repetitions';
import { PrevuRealise, Repartition } from '@/components/performance/StrategieCourse';
import { RavitaillementsStrategie, RenommerStrategie } from '@/components/performance/StrategiesGardees';
import { GesteConfirme } from '@/components/ui/GesteConfirme';
import { PageHero } from '@/components/ui/PageHero';
import { supprimerMaStrategie } from '@/lib/actions/strategies-course';
import { nomObjectif } from '@/lib/domain/objectifs';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesPerformance } from '@/lib/i18n/textes/performance';
import { textesStrategie } from '@/lib/i18n/textes/strategie';
import { adresseStrategie, PAGE_STRATEGIE } from '@/lib/performance-lab/strategie';
import { saisieDepuis } from '@/lib/performance-lab/strategies-gardees';
import { repetitionsDe } from '@/lib/serveur/repetitions-course';
import { strategieDe } from '@/lib/serveur/strategies-course';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts, chemin dynamique), hors indexation ; le titre ne dit pas le nom donné. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesStrategie[await langueDeLaRequete()].fiche.metaTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`${PAGE_STRATEGIE}/${id}`);
  const langue = await langueDeLaRequete();
  // La stratégie d'une autre personne est traitée comme inexistante.
  const gardee = await strategieDe(usager.id, id);
  if (!gardee) notFound();
  const { strategie, objectif, comparaison, autres } = gardee;
  const repetitions = (await repetitionsDe(usager.id, objectif.id))?.repetitions ?? [];
  const textes = textesStrategie[langue];
  const t = textes.fiche;
  const cible = { id: strategie.id, version: strategie.version };
  const km = (metres: number) => String(metres / 1000).replace('.', langue === 'fr' ? ',' : '.');
  const realise = (
    <section aria-labelledby="realise-titre" className="pile">
      <h2 id="realise-titre">{t.realise.titre}</h2>
      <PrevuRealise comparaison={comparaison} langue={langue} />
      <p>
        <Lien href={`/mon-espace/objectifs/${objectif.id}`}>{t.objectif}</Lien>
      </p>
    </section>
  );
  return (
    <>
      <PageHero
        kicker={textes.kicker}
        title={strategie.nom}
        lead={remplir(t.course, {
          course: nomObjectif(objectif, langue),
          date: formaterDateLongue(objectif.date, langue),
        })}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/performance', label: textesPerformance[langue].metaTitre },
          { href: PAGE_STRATEGIE, label: textes.metaTitre },
          { label: strategie.nom },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {/* Avant la course, les allures d'abord ; après, le résultat. */}
          {comparaison === 'avant' ? null : realise}
          <Repartition course={strategie} langue={langue} />
          {comparaison === 'avant' ? realise : null}
          <section aria-labelledby="ravitaillements-titre" className="pile">
            <h2 id="ravitaillements-titre">{t.ravitaillements.titre}</h2>
            <p>{t.ravitaillements.aide}</p>
            <RavitaillementsEssayes objectifId={objectif.id} repetitions={repetitions} langue={langue} />
            <RavitaillementsStrategie
              cible={cible}
              items={strategie.ravitaillements.map(({ placeM, prevu, pris }) => ({ lieu: km(placeM), prevu, pris }))}
            />
          </section>
          {autres.length === 0 ? null : (
            <section aria-labelledby="autres-titre">
              <h2 id="autres-titre">{t.autres}</h2>
              <ul>
                {autres.map((autre) => (
                  <li key={autre.id}>
                    <Lien href={`${PAGE_STRATEGIE}/${autre.id}`}>{autre.nom}</Lien> · {formaterTemps(autre.tempsS)}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="gestion-titre" className="pile">
            <h2 id="gestion-titre">{t.gestion}</h2>
            <RenommerStrategie cible={cible} nom={strategie.nom} />
            <p>
              {t.reprendreAide}{' '}
              <Lien href={adresseStrategie(saisieDepuis(strategie, { km, temps: formaterTemps }))}>{t.reprendre}</Lien>
            </p>
            <GesteConfirme
              action={supprimerMaStrategie}
              champs={{ id: strategie.id }}
              titre={t.supprimer}
              avertissement={t.supprimerTexte}
              bouton={t.supprimerBouton}
            />
          </section>
        </div>
      </section>
    </>
  );
}
