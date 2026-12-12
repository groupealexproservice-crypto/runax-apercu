import { useState } from 'preact/hooks';
import {
  chronoInitial,
  demarrer,
  ecoule,
  enMarche,
  formaterCentiemes,
  formaterEcart,
  pause,
  reinitialiser,
  tour,
  type EtatChrono,
} from '@/domain/chrono';
import { useHorloge } from './horloge';

export default function Chronometre() {
  const [etat, setEtat] = useState<EtatChrono>(chronoInitial);
  const [annonce, setAnnonce] = useState('');
  const marche = enMarche(etat);
  const maintenant = useHorloge(marche);
  const temps = ecoule(etat, marche ? maintenant : 0);
  const aDuTemps = etat.cumulMs > 0 || marche;
  const meilleur = etat.tours.length > 1 ? Math.min(...etat.tours.map((t) => t.dureeMs)) : null;

  const basculer = () => {
    const t = performance.now();
    if (marche) {
      const suivant = pause(etat, t);
      setEtat(suivant);
      setAnnonce(`En pause à ${formaterCentiemes(ecoule(suivant, t))}`);
    } else {
      setEtat(demarrer(etat, t));
      setAnnonce(etat.cumulMs > 0 ? 'Reprise' : 'Départ');
    }
  };
  const marquerTour = () => {
    const suivant = tour(etat, performance.now());
    setEtat(suivant);
    const dernier = suivant.tours.at(-1);
    if (dernier) setAnnonce(`Tour ${dernier.numero} : ${formaterCentiemes(dernier.dureeMs)}`);
  };
  const remettre = () => {
    setEtat(reinitialiser());
    setAnnonce('Chronomètre remis à zéro');
  };

  return (
    <div class="outil-chrono">
      <p class="affichage chiffres" aria-hidden="true">
        {formaterCentiemes(temps)}
      </p>
      <p class="visuellement-cache" role="status">
        {annonce}
      </p>
      <div class="commandes">
        <button type="button" class="bouton bouton--principal commande" onClick={basculer}>
          {marche ? 'Pause' : etat.cumulMs > 0 ? 'Reprendre' : 'Départ'}
        </button>
        <button type="button" class="bouton commande" onClick={marquerTour} disabled={!marche}>
          Tour
        </button>
        <button
          type="button"
          class="bouton commande"
          onClick={remettre}
          disabled={marche || !aDuTemps}
        >
          Remettre à zéro
        </button>
      </div>
      {etat.tours.length === 0 ? (
        <p class="vide">Les tours apparaîtront ici. Appuyez sur « Tour » pendant la course.</p>
      ) : (
        <div class="tableau" tabIndex={0} role="region" aria-label="Tours">
          <table>
            <thead>
              <tr>
                <th scope="col">Tour</th>
                <th scope="col">Durée</th>
                <th scope="col">Écart</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {[...etat.tours].reverse().map((t) => (
                <tr key={t.numero} class={t.dureeMs === meilleur ? 'meilleur' : undefined}>
                  <th scope="row">{t.numero}</th>
                  <td>
                    {formaterCentiemes(t.dureeMs)}
                    {t.dureeMs === meilleur && <span class="badge"> meilleur</span>}
                  </td>
                  <td>{t.ecartMs === null ? '–' : formaterEcart(t.ecartMs)}</td>
                  <td>{formaterCentiemes(t.totalMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
