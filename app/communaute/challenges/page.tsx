import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { FormulaireCreation } from '@/components/social/FormulaireCreation';
import { ChampChoix, ChampTexte, ChampZone } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { actionCreerChallenge } from '@/lib/actions/social';
import { DESCRIPTION_SOCIALE_MAX, NOM_SOCIAL_MAX } from '@/lib/domain/social';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesSocial } from '@/lib/i18n/textes/social';
import { challengesVisibles, clubsVisibles } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesSocial[await langueDeLaRequete()].challenges.metaTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  const usager = await exigerUsager('/communaute/challenges');
  const langue = await langueDeLaRequete();
  const textes = textesSocial[langue];
  const t = textes.challenges;
  const [challenges, clubs] = await Promise.all([challengesVisibles(usager.id), clubsVisibles(usager.id)]);
  return (
    <>
      <PageHero
        kicker={textes.communaute}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/communaute', label: textes.communaute },
          { label: t.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {challenges.length === 0 ? (
            <p className="callout">{t.aucun}</p>
          ) : (
            <ul>
              {challenges.map((challenge) => (
                <li key={challenge.id}>
                  <Lien href={`/communaute/challenges/${challenge.id}`}>{challenge.titre}</Lien> ·{' '}
                  {remplir(t.periode, {
                    debut: formaterDateLongue(challenge.debut, langue),
                    fin: formaterDateLongue(challenge.fin, langue),
                  })}
                </li>
              ))}
            </ul>
          )}
          <h2>{t.creer}</h2>
          <FormulaireCreation action={actionCreerChallenge} libelle={t.bouton}>
            <ChampTexte
              id="challenge-titre"
              nom="titre"
              label={textes.champs.titre}
              requis
              maxLength={NOM_SOCIAL_MAX}
              indice={remplir(textes.champs.nomIndice, { max: NOM_SOCIAL_MAX })}
            />
            <ChampZone
              id="challenge-description"
              nom="description"
              label={textes.champs.description}
              maxLength={DESCRIPTION_SOCIALE_MAX}
              rows={3}
            />
            <ChampTexte id="challenge-debut" nom="debut" type="date" label={textes.champs.debut} requis />
            <ChampTexte id="challenge-fin" nom="fin" type="date" label={textes.champs.fin} requis />
            <ChampChoix
              id="challenge-club"
              nom="clubId"
              label={textes.champs.club}
              defaut=""
              options={[
                { valeur: '', libelle: textes.champs.sansClub },
                ...clubs.map((club) => ({ valeur: club.id, libelle: club.nom })),
              ]}
            />
          </FormulaireCreation>
        </div>
      </section>
    </>
  );
}
