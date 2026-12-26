'use client';

import { useActionState, useId } from 'react';
import { BoutonCoaching } from '@/components/coaching/BoutonCoaching';
import { useLangue } from '@/components/i18n/Langue';
import { ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import { proposerAvisCoachLab, publierAvisCoachLab } from '@/lib/actions/performance-lab';
import { AVIS_MAX } from '@/lib/performance-lab/coaching';
import { formaterDateLongue } from '@/lib/domain/validation';
import { textesEspaceCoach } from '@/lib/i18n/textes/espace-coach';

export function AvisLabCoach({
  affectationId,
  aujourdhui,
  avis,
}: {
  affectationId: string;
  aujourdhui: string;
  avis: { id: string; texte: string; date: string; statut: 'brouillon' | 'publie' }[];
}) {
  const langue = useLangue();
  const t = textesEspaceCoach[langue].avisLab;
  const id = useId();
  const [etat, action, enCours] = useActionState(proposerAvisCoachLab, {});
  const erreurs = etat.erreurs ?? {};

  return (
    <section className="pile" aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`}>{t.titre}</h2>
      <p>{t.lead}</p>
      {avis.length === 0 ? (
        <p>{t.aucun}</p>
      ) : (
        <ul className="liste-sorties">
          {avis.map((item) => (
            <li key={item.id}>
              <article className="carte-sortie">
                <p className="carte-sortie__meta">
                  {item.statut === 'publie' ? t.publie : t.brouillon} · {formaterDateLongue(item.date, langue)}
                </p>
                <p>{item.texte}</p>
                {item.statut === 'brouillon' ? (
                  <BoutonCoaching
                    action={publierAvisCoachLab}
                    champs={{ affectationId, avisId: item.id }}
                    libelle={t.publier}
                  />
                ) : null}
              </article>
            </li>
          ))}
        </ul>
      )}
      <form action={action} className="form" noValidate>
        <input type="hidden" name="affectationId" value={affectationId} />
        <ChampTexte
          id={`${id}-date`}
          nom="date"
          type="date"
          label={t.date}
          requis
          defaut={etat.valeurs?.date ?? aujourdhui}
          erreur={erreurs.date}
        />
        <ChampZone
          id={`${id}-texte`}
          nom="texte"
          label={t.texte}
          requis
          defaut={etat.valeurs?.texte}
          erreur={erreurs.texte}
          maxLength={AVIS_MAX}
        />
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {t.enregistrer}
        </button>
        <MessageForm etat={etat} id={`${id}-message`} />
      </form>
    </section>
  );
}
