import { useEffect, useState } from 'preact/hooks';
import { formaterMinutesSecondes, reprise, type EtatCours } from '@/domain/cours';
import { lireProgressionCours } from './stockage';

interface LeconSuivie {
  slug: string;
  titre: string;
  resume: string;
  dureeMin: number;
  aProduire: boolean;
  url: string;
}

const duree = (m: number) => (m < 1 ? 'moins d’une minute' : `${m} min`);
const libelleAction = {
  commencer: 'Commencer le cours',
  reprendre: 'Reprendre',
  revoir: 'Revoir le cours',
};

export default function SuiviCours({ cours, lecons }: { cours: string; lecons: LeconSuivie[] }) {
  const [etat, setEtat] = useState<EtatCours | undefined>(undefined);
  useEffect(() => setEtat(lireProgressionCours().cours[cours]), [cours]);

  const r = reprise({ lecons }, etat);
  return (
    <div class="suivi-cours">
      {r && (
        <p class="suivi-cours__action">
          <a class="bouton bouton--principal" href={r.lecon.url}>
            {libelleAction[r.action]}
          </a>
          {r.action === 'reprendre' && (
            <span class="aide">
              {r.lecon.titre}
              {r.positionS > 0 ? `, à ${formaterMinutesSecondes(r.positionS)}` : ''}
            </span>
          )}
        </p>
      )}
      <ol class="lecons" role="list">
        {lecons.map((l, i) => {
          const e = etat?.[l.slug];
          return (
            <li key={l.slug} class="lecon">
              <span class="lecon__numero" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <div class="lecon__corps">
                <h3 class="lecon__titre">
                  <a href={l.url}>
                    <span class="visuellement-cache">Leçon {i + 1} : </span>
                    {l.titre}
                  </a>
                </h3>
                <p>{l.resume}</p>
                <p class="lecon__meta">
                  {duree(l.dureeMin)}
                  {l.aProduire && ' · texte de la leçon, vidéo à produire'}
                  {e?.terminee && <span class="badge-etat">Terminée</span>}
                  {e && !e.terminee && e.positionS > 0 && (
                    <span class="badge-etat">En cours, {formaterMinutesSecondes(e.positionS)}</span>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
