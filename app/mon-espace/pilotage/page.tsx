import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/ui/PageHero';
import { enregistrerPreference, voirRappel } from '@/lib/actions/pilotage';
import { formaterEntier } from '@/lib/domain/formats';
import { alerteOuverte } from '@/lib/domain/pilotage';
import { posteDe } from '@/lib/serveur/pilotage';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Poste de pilotage',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/pilotage');
  const poste = await posteDe(usager.id);
  const ouvertes = poste.alertes.filter((alerte) => alerteOuverte(alerte.statut));
  const nonLus = poste.rappels.filter((rappel) => rappel.luLe === null);

  return (
    <>
      <PageHero
        kicker="Poste de pilotage"
        title="Ce que le journal permet de dire"
        lead="Synthèse, alertes et rappels sont calculés sur les séances notées. Aucun modèle externe n’est appelé. Aucun programme n’est modifié tout seul."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { label: 'Poste de pilotage' },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          <h2>Synthèse des 7 derniers jours</h2>
          {poste.synthese.suffisant ? (
            <p>
              {poste.synthese.seancesRpe} séances avec un effort ressenti. Charge :{' '}
              {formaterEntier(poste.synthese.charge)} points.
            </p>
          ) : (
            <>
              <p>
                <strong>Données insuffisantes.</strong> {poste.synthese.seancesRpe} séance
                {poste.synthese.seancesRpe > 1 ? 's' : ''} avec un effort ressenti. Il en faut deux. Rien n’est estimé.
              </p>
              <p>
                <Link className="btn btn--primary" href="/mon-espace/sorties">
                  Compléter le RPE
                </Link>
              </p>
            </>
          )}

          <h2>Alertes</h2>
          {ouvertes.length === 0 ? (
            <p>Aucune alerte ouverte sur cette fenêtre.</p>
          ) : (
            <ul>
              {ouvertes.map((alerte) => (
                <li key={alerte.id}>
                  {alerte.detail}{' '}
                  {alerte.statut === 'a_valider_coach' ? 'En attente du coach.' : 'Détectée, sans coach actif.'}
                </li>
              ))}
            </ul>
          )}
          <p>Une alerte validée, ajustée ou ignorée ne change pas le programme. Le coach décide.</p>

          <h2>Rappels</h2>
          <form action={enregistrerPreference}>
            <p>
              <label>
                <input type="checkbox" name="actif" defaultChecked={poste.preference?.actif ?? false} /> Me rappeler si
                je n’ai pas noté de séance
              </label>
            </p>
            <p>
              <label>
                Délai en jours{' '}
                <input
                  name="delai"
                  type="number"
                  min={1}
                  max={14}
                  defaultValue={poste.preference?.delaiJours ?? 3}
                  required
                />
              </label>
            </p>
            <button className="btn btn--primary" type="submit">
              Enregistrer le rappel
            </button>
          </form>
          {nonLus.length === 0 ? (
            <p>Aucun rappel en attente.</p>
          ) : (
            <ul>
              {nonLus.map((rappel) => (
                <li key={rappel.id}>
                  {rappel.motif}{' '}
                  <form action={voirRappel}>
                    <input type="hidden" name="rappelId" value={rappel.id} />
                    <button className="btn btn--ghost" type="submit">
                      Marquer comme lu
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
