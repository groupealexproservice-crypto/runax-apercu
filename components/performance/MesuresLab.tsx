'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, MessageForm } from '@/components/ui/Champs';
import { corrigerMesureAthlete, enregistrerMesureAthlete, retirerMesureAthlete } from '@/lib/actions/performance-lab';
import { PROVENANCES_MESURE_LAB, TYPES_MESURE_LAB } from '@/lib/domain/saisie-lab';
import { dateDuJour, formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesPerformance } from '@/lib/i18n/textes/performance';

export interface MesureLabVue {
  id: string;
  type: string;
  valeur: number;
  unite: string;
  provenance: string;
  mesureLe: string;
  corrigeeLe: string | null;
}

export function MesuresLab({ aujourdhui, mesures }: { aujourdhui: string; mesures: MesureLabVue[] }) {
  const langue = useLangue();
  const t = textesPerformance[langue].atelier;
  const id = useId();
  const [etatAjout, actionAjout, ajoutEnCours] = useActionState(enregistrerMesureAthlete, {});
  const [etatRetrait, actionRetrait, retraitEnCours] = useActionState(retirerMesureAthlete, {});
  const eAjout = etatAjout.erreurs ?? {};

  return (
    <section className="panel pile" aria-labelledby={`${id}-mesure`}>
      <h3 id={`${id}-mesure`}>{t.mesureTitre}</h3>
      <p>{t.mesureLead}</p>
      {mesures.length === 0 ? (
        <p>{t.aucuneMesure}</p>
      ) : (
        <ul className="liste-simple">
          {mesures.map((mesure) => (
            <li key={mesure.id}>
              <MesureLigne
                mesure={mesure}
                t={t}
                langue={langue}
                actionRetrait={actionRetrait}
                retraitEnCours={retraitEnCours}
              />
            </li>
          ))}
        </ul>
      )}
      <form action={actionAjout} className="form" noValidate>
        <ChampChoix
          id={`${id}-mesure-type`}
          nom="type"
          label={t.mesureType}
          requis
          defaut={etatAjout.valeurs?.type ?? TYPES_MESURE_LAB[0].type}
          options={TYPES_MESURE_LAB.map((item) => ({ valeur: item.type, libelle: t.mesureTypes.allure }))}
          erreur={eAjout.type}
        />
        <ChampTexte
          id={`${id}-mesure-valeur`}
          nom="valeur"
          label={t.mesureValeur}
          indice={t.mesureValeurIndice}
          requis
          defaut={etatAjout.valeurs?.valeur}
          erreur={eAjout.valeur}
          autoComplete="off"
        />
        <ChampTexte
          id={`${id}-mesure-date`}
          nom="date"
          type="date"
          label={t.date}
          requis
          defaut={etatAjout.valeurs?.date ?? aujourdhui}
          erreur={eAjout.date}
        />
        <ChampChoix
          id={`${id}-mesure-provenance`}
          nom="provenance"
          label={t.mesureProvenance}
          requis
          defaut={etatAjout.valeurs?.provenance ?? 'declaree'}
          options={PROVENANCES_MESURE_LAB.map((provenance) => ({
            valeur: provenance,
            libelle: t.mesureProvenances[provenance],
          }))}
          erreur={eAjout.provenance}
        />
        <button type="submit" className="btn btn--primary" disabled={ajoutEnCours}>
          {t.enregistrerMesure}
        </button>
        <MessageForm etat={etatAjout} id={`${id}-mesure-message`} />
      </form>
      <MessageForm etat={etatRetrait} id={`${id}-retrait-message`} />
    </section>
  );
}

function MesureLigne({
  mesure,
  t,
  langue,
  actionRetrait,
  retraitEnCours,
}: {
  mesure: MesureLabVue;
  t: (typeof textesPerformance)['fr']['atelier'];
  langue: Locale;
  actionRetrait: (formData: FormData) => void;
  retraitEnCours: boolean;
}) {
  const id = useId();
  const [etatCorrection, actionCorrection, correctionEnCours] = useActionState(corrigerMesureAthlete, {});
  const date = formaterDateLongue(dateDuJour(new Date(mesure.mesureLe)), langue);
  const type = mesure.type === 'allure' ? t.mesureTypes.allure : mesure.type;
  const provenance =
    mesure.provenance === 'mesuree' || mesure.provenance === 'declaree'
      ? t.mesureProvenances[mesure.provenance]
      : mesure.provenance;

  return (
    <div className="pile">
      <p>
        {remplir(t.ligneMesure, {
          date,
          type,
          valeur: String(mesure.valeur),
          unite: mesure.unite,
          provenance,
        })}
        {mesure.corrigeeLe ? ` · ${t.mesureCorrigee}` : ''}
      </p>
      <form action={actionCorrection} className="form" noValidate>
        <input type="hidden" name="mesureId" value={mesure.id} />
        <ChampTexte
          id={`${id}-correction`}
          nom="valeur"
          label={t.corrigerMesure}
          defaut={etatCorrection.valeurs?.valeur ?? String(mesure.valeur)}
          erreur={etatCorrection.erreurs?.valeur}
          autoComplete="off"
        />
        <button type="submit" className="btn btn--ghost" disabled={correctionEnCours}>
          {t.enregistrerCorrection}
        </button>
        <MessageForm etat={etatCorrection} id={`${id}-correction-message`} />
      </form>
      <form action={actionRetrait}>
        <input type="hidden" name="mesureId" value={mesure.id} />
        <button type="submit" className="btn btn--ghost" disabled={retraitEnCours}>
          {t.retirerMesure}
        </button>
      </form>
    </div>
  );
}
