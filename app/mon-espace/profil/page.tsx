import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { debloquerMembre } from '@/lib/actions/communaute';
import { FormulaireProfil } from '@/components/compte/FormulaireProfil';
import { BoutonDeGeste } from '@/components/ui/BoutonDeGeste';
import { PageHero } from '@/components/ui/PageHero';
import { careerText } from '@/lib/career/labels';
import { careerTrialAccount } from '@/lib/career/private-trial';
import { avisMesuresProfil } from '@/lib/domain/moderation';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesReglages } from '@/lib/i18n/textes/reglages';
import { blocagesDe, profilDe } from '@/lib/serveur/comptes';
import { mesuresSurMonProfil } from '@/lib/serveur/moderation';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesReglages[await langueDeLaRequete()].profil;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/profil');
  const langue = await langueDeLaRequete();
  const t = textesReglages[langue].profil;
  const [profil, bloques, mesures] = await Promise.all([
    profilDe(usager.id),
    blocagesDe(usager.id),
    mesuresSurMonProfil(usager.id),
  ]);

  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap pile page-bureau profil-bureau">
          <div className="pile">
            {mesures ? (
              <div className="callout" role="note">
                <p>{avisMesuresProfil(mesures, langue)}</p>
                <p>
                  <Lien href="/mon-espace/moderation">{t.lireDecision}</Lien>
                </p>
              </div>
            ) : null}
            {profil ? (
              <FormulaireProfil
                prenom={profil.prenom}
                pseudo={profil.pseudo}
                biographie={profil.biographie}
                profilPublic={profil.profilPublic}
              />
            ) : null}
            {careerTrialAccount(process.env, usager.courriel) ? (
              <p>
                <Lien href="/mon-espace/carriere/brouillon">{careerText(langue).link}</Lien>
              </p>
            ) : null}
            {profil?.profilPublic ? (
              <p className="small">
                {t.pagePublique}{' '}
                <Lien href={`/communaute/membres/${encodeURIComponent(profil.pseudo)}`}>{t.voirPage}</Lien>
              </p>
            ) : null}
          </div>

          <aside className="profil-bureau__cote pile">
            <section className="card" aria-labelledby="bloques-titre">
              <h2 id="bloques-titre">{t.bloques}</h2>
              {bloques.length === 0 ? (
                <p>{t.aucunBloque}</p>
              ) : (
                <ul className="liste-simple">
                  {bloques.map((b) => (
                    <li key={b.id}>
                      {/* Le retour est le chemin français : l'action le rend dans la langue de la page. */}
                      <BoutonDeGeste
                        action={debloquerMembre}
                        champs={{ cibleId: b.id, retour: '/mon-espace/profil' }}
                        className="btn btn--ghost btn--sm"
                        devant={<span>{b.pseudo}</span>}
                        enLigne
                      >
                        {t.debloquer}
                      </BoutonDeGeste>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </section>
    </>
  );
}
