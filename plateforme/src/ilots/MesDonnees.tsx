import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { dateLocale } from '@/domain/dates';
import { exporter, inventaire, toutSupprimer, type Entree } from '@/ilots/donnees';

const octets = (n: number) =>
  n < 1024
    ? `${n} o`
    : `${new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 1 }).format(n / 1024)} Ko`;

export default function MesDonnees() {
  const id = useId();
  const [pret, setPret] = useState(false);
  const [entrees, setEntrees] = useState<Entree[]>([]);
  const [confirmer, setConfirmer] = useState(false);
  const [message, setMessage] = useState('');
  const annuler = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setEntrees(inventaire());
    setPret(true);
  }, []);
  useEffect(() => {
    if (confirmer) annuler.current?.focus();
  }, [confirmer]);

  const telecharger = () => {
    const maintenant = new Date();
    const blob = new Blob([exporter(maintenant)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `runax-mes-donnees-${dateLocale(maintenant)}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Export prêt : le fichier JSON est dans vos téléchargements.');
  };

  const supprimer = () => {
    const n = toutSupprimer();
    setEntrees(inventaire());
    setConfirmer(false);
    setMessage(
      n > 0
        ? 'Toutes vos données BENEX ATHLETIC ont été supprimées de cet appareil. Le choix des témoins vous sera demandé de nouveau.'
        : 'Il n’y avait rien à supprimer.',
    );
  };

  if (!pret) return <p class="aide">Lecture des données de cet appareil…</p>;

  return (
    <div class="mes-donnees">
      <section class="bloc" aria-labelledby={`${id}-liste`}>
        <div class="bloc__tete">
          <h2 id={`${id}-liste`}>Ce qui est gardé sur cet appareil</h2>
        </div>
        {entrees.length > 0 ? (
          <div class="tableau" tabIndex={0} role="region" aria-label="Inventaire des données">
            <table>
              <caption>Données BENEX ATHLETIC dans le stockage de ce navigateur</caption>
              <thead>
                <tr>
                  <th scope="col">Contenu</th>
                  <th scope="col">Clé technique</th>
                  <th scope="col">Taille</th>
                </tr>
              </thead>
              <tbody>
                {entrees.map((e) => (
                  <tr key={e.cle}>
                    <th scope="row">{e.libelle}</th>
                    <td>
                      <code>{e.cle}</code>
                    </td>
                    <td class="chiffres">{octets(e.octets)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p class="vide">Aucune donnée BENEX ATHLETIC n’est gardée sur cet appareil.</p>
        )}
      </section>

      <section class="bloc" aria-labelledby={`${id}-actions`}>
        <div class="bloc__tete">
          <h2 id={`${id}-actions`}>Exporter ou supprimer</h2>
        </div>
        <p>
          L’export est un fichier JSON lisible, à garder ou à transmettre à un autre service. La
          suppression efface tout d’un coup : plan, suivi, sorties importées, records, progression
          dans les cours, préférences et choix des témoins.
        </p>
        <div class="commandes">
          <button
            type="button"
            class="bouton bouton--principal"
            onClick={telecharger}
            disabled={entrees.length === 0}
          >
            Exporter mes données
          </button>
          {!confirmer && (
            <button
              type="button"
              class="bouton bouton--discret"
              onClick={() => setConfirmer(true)}
              disabled={entrees.length === 0}
            >
              Tout supprimer
            </button>
          )}
        </div>
        {confirmer && (
          <div class="confirmation" role="alertdialog" aria-labelledby={`${id}-conf`}>
            <p id={`${id}-conf`}>
              Supprimer toutes vos données BENEX ATHLETIC de cet appareil ? Cette action est définitive.
            </p>
            <div class="commandes">
              <button type="button" class="bouton bouton--discret" onClick={supprimer}>
                Oui, tout supprimer
              </button>
              <button
                type="button"
                class="bouton bouton--discret"
                ref={annuler}
                onClick={() => setConfirmer(false)}
              >
                Annuler
              </button>
            </div>
          </div>
        )}
        <p class="aide" role="status">
          {message}
        </p>
      </section>
    </div>
  );
}
