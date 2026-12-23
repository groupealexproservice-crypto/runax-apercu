import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { FormulaireCreation } from '@/components/social/FormulaireCreation';
import { ChampTexte, ChampZone } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { actionCreerEvenement } from '@/lib/actions/social';
import { DESCRIPTION_SOCIALE_MAX, NOM_SOCIAL_MAX } from '@/lib/domain/social';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesSocial } from '@/lib/i18n/textes/social';
import { evenementsVisibles } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesSocial[await langueDeLaRequete()].evenements.metaTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  const usager = await exigerUsager('/communaute/evenements');
  const langue = await langueDeLaRequete();
  const textes = textesSocial[langue];
  const t = textes.evenements;
  const evenements = await evenementsVisibles(usager.id);
  return (
    <>
      <PageHero
        kicker={textes.communaute}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/communaute', label: textes.communaute },
          { label: t.metaTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {evenements.length === 0 ? (
            <p className="callout">{t.aucun}</p>
          ) : (
            <ul>
              {evenements.map((evenement) => (
                <li key={evenement.id}>
                  <Lien href={`/communaute/evenements/${evenement.id}`}>{evenement.titre}</Lien> ·{' '}
                  {remplir(t.ligne, { lieu: evenement.lieu, date: formaterDateLongue(evenement.debutLe, langue) })}
                </li>
              ))}
            </ul>
          )}
          <h2>{t.creer}</h2>
          <FormulaireCreation action={actionCreerEvenement} libelle={t.bouton}>
            <ChampTexte
              id="evenement-titre"
              nom="titre"
              label={textes.champs.titre}
              requis
              maxLength={NOM_SOCIAL_MAX}
              indice={remplir(textes.champs.nomIndice, { max: NOM_SOCIAL_MAX })}
            />
            <ChampTexte id="evenement-lieu" nom="lieu" label={textes.champs.lieu} requis maxLength={NOM_SOCIAL_MAX} />
            <ChampTexte id="evenement-date" nom="debutLe" type="date" label={textes.champs.date} requis />
            <ChampZone
              id="evenement-description"
              nom="description"
              label={textes.champs.description}
              maxLength={DESCRIPTION_SOCIALE_MAX}
              rows={3}
            />
          </FormulaireCreation>
        </div>
      </section>
    </>
  );
}
