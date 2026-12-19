import type { Metadata } from 'next';
import Link from 'next/link';
import { AccordSante } from '@/components/compte/AccordSante';
import { FormulaireSuppression } from '@/components/compte/FormulaireSuppression';
import { PageHero } from '@/components/ui/PageHero';
import { accordActif, accordEnCours, TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';
import { consentementsDe } from '@/lib/serveur/consentements';
import { journalDe } from '@/lib/serveur/journal';
import { exigerUsager } from '@/lib/serveur/vue';

const formatDate = new Intl.DateTimeFormat('fr-CA', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'America/Montreal',
});

export const metadata: Metadata = {
  title: 'Confidentialité et données',
  robots: { index: false, follow: false },
};

export default async function Page() {
  // Ouverte même sans accord à la politique en vigueur : export, retrait d'un accord et suppression du compte.
  const usager = await exigerUsager('/mon-espace/confidentialite', { memeSansAccord: true });
  const [historique, journal] = await Promise.all([consentementsDe(usager.id), journalDe(usager.id)]);
  const actif = accordActif(historique, 'sante');
  const sortiesAvecFrequence = journal.filter((s) => s.fcMoyenne !== null || s.fcMax !== null).length;
  return (
    <>
      <PageHero
        kicker="Mon espace"
        title="Confidentialité et données"
        lead="Vous pouvez consulter vos données, les emporter ou supprimer votre compte."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { label: 'Confidentialité' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <section aria-labelledby="export-titre">
            <h2 id="export-titre">Exporter mes données</h2>
            <p>
              Un fichier JSON contient votre compte, vos sorties, vos commentaires, vos bravos, vos blocages et
              l’historique de vos accords. Le mot de passe et les jetons de session n’y figurent jamais.
            </p>
            <div className="btn-row">
              <a className="btn btn--primary" href="/mon-espace/export" download>
                Télécharger mes données (JSON)
              </a>
            </div>
          </section>

          <section aria-labelledby="sante-titre">
            <h2 id="sante-titre">Données de santé</h2>
            <p>
              Les fichiers de montre contiennent souvent la fréquence cardiaque. BENEX ATHLETIC ne la garde qu’avec
              votre accord exprès, et elle n’est visible que par vous.
            </p>
            <AccordSante
              accordeLe={actif ? formatDate.format(new Date(actif.accordeLe)) : null}
              aJour={accordEnCours(historique, 'sante') !== null}
              sortiesConcernees={sortiesAvecFrequence}
            />
          </section>

          <section aria-labelledby="accords-titre">
            <h2 id="accords-titre">Historique de mes accords</h2>
            {historique.length === 0 ? (
              <p className="small">Aucun accord particulier pour l’instant.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <caption>Accords donnés, avec la version du texte lu</caption>
                  <thead>
                    <tr>
                      <th scope="col">Accord</th>
                      <th scope="col">Version</th>
                      <th scope="col">Donné le</th>
                      <th scope="col">Retiré le</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historique.map((c) => (
                      <tr key={c.id}>
                        <td>{TEXTES_CONSENTEMENT[c.type].titre}</td>
                        <td>{c.version}</td>
                        <td>{formatDate.format(new Date(c.accordeLe))}</td>
                        <td>{c.retireLe ? formatDate.format(new Date(c.retireLe)) : 'En cours'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section aria-labelledby="visibilite-titre">
            <h2 id="visibilite-titre">Ce que voient les autres membres</h2>
            <ul className="liste-regles">
              <li>Vos sorties : seulement celles que vous partagez, avec leur titre, leurs chiffres et leurs notes.</li>
              <li>Votre profil : seulement s’il est public.</li>
              <li>
                Aucun tracé n’est montré aux autres membres. Le dessin gardé ne contient pas de coordonnées. Votre
                coach, pendant un suivi actif, peut le lire. Vous pouvez l’effacer depuis la sortie.
              </li>
              <li>Aucune donnée de santé : la fréquence cardiaque n’est jamais montrée aux membres ni aux coachs.</li>
            </ul>
          </section>

          <section aria-labelledby="suppression-titre">
            <h2 id="suppression-titre">Supprimer mon compte</h2>
            <p>
              La suppression efface votre compte, vos sorties, vos commentaires, vos bravos, vos blocages et
              l’historique de vos accords. Les signalements que vous avez envoyés sont retirés. Elle est définitive.
            </p>
            <FormulaireSuppression />
          </section>

          <p className="small">
            <Link href="/legal/confidentialite">Lire la politique de confidentialité</Link>
          </p>
        </div>
      </section>
    </>
  );
}
