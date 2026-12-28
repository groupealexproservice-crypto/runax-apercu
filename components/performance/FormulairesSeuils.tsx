'use client';

import { useActionState } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { VoletDeGeste } from '@/components/ui/GesteConfirme';
import { enregistrerMesSeuils, supprimerMaMesure } from '@/lib/actions/zones';
import { remplir } from '@/lib/i18n/remplir';
import { textesZones } from '@/lib/i18n/textes/zones';

export interface SeuilsAffiches {
  id: string;
  /** Texte de la mesure, dans la langue de la page. */
  ligne: string;
  corrigee: string | null;
  date: string;
  dateLongue: string;
  seuil1KmH: string;
  seuil2KmH: string;
}

export interface AutreMesureAffichee {
  id: string;
  ligne: string;
  supprimer: string;
}

/** Ajoute une paire de seuils, ou corrige celle qui est donnée. */
function FormulaireSeuils({ seuils, bornes }: { seuils?: SeuilsAffiches; bornes: { min: string; max: string } }) {
  const t = textesZones[useLangue()].seuils;
  const { cadre, id, v, e } = useFormulaire(enregistrerMesSeuils, {
    date: seuils?.date ?? '',
    seuil1KmH: seuils?.seuil1KmH ?? '',
    seuil2KmH: seuils?.seuil2KmH ?? '',
  });
  return (
    <Cadre cadre={cadre} libelle={seuils ? t.corrigerBouton : t.enregistrer}>
      {seuils ? <input type="hidden" name="id" value={seuils.id} /> : null}
      <ChampTexte id={`${id}-date`} nom="date" type="date" label={t.date} defaut={v.date} erreur={e.date} />
      <div className="champs-cote-a-cote">
        <ChampTexte
          id={`${id}-premier`}
          nom="seuil1KmH"
          label={t.premier}
          indice={remplir(t.indice, bornes)}
          inputMode="decimal"
          maxLength={5}
          autoComplete="off"
          defaut={v.seuil1KmH}
          erreur={e.seuil1KmH}
        />
        <ChampTexte
          id={`${id}-second`}
          nom="seuil2KmH"
          label={t.second}
          indice={remplir(t.indice, bornes)}
          inputMode="decimal"
          maxLength={5}
          autoComplete="off"
          defaut={v.seuil2KmH}
          erreur={e.seuil2KmH}
        />
      </div>
    </Cadre>
  );
}

/** Le message d'une suppression vit ici : la ligne qui portait le geste a disparu. */
export function MesuresGardees({
  seuils,
  autres,
  bornes,
}: {
  seuils: SeuilsAffiches[];
  autres: AutreMesureAffichee[];
  bornes: { min: string; max: string };
}) {
  const t = textesZones[useLangue()];
  const [etat, supprimer, enCours] = useActionState(supprimerMaMesure, {});
  return (
    <>
      <FormulaireSeuils bornes={bornes} />
      <MessageForm etat={etat} id="mesures-message" />
      <h3>{t.seuils.gardes}</h3>
      {seuils.length === 0 ? <p>{t.seuils.aucun}</p> : null}
      {seuils.length > 0 ? (
        <ul className="liste-gestion">
          {seuils.map((s) => (
            <li key={s.id}>
              <p>{s.ligne}</p>
              {s.corrigee ? <p className="small">{s.corrigee}</p> : null}
              <details className="signalement">
                <summary>{remplir(t.seuils.corriger, { date: s.dateLongue })}</summary>
                <FormulaireSeuils seuils={s} bornes={bornes} />
              </details>
              <VoletDeGeste
                envoyer={supprimer}
                enCours={enCours}
                champs={{ id: s.id }}
                titre={remplir(t.seuils.supprimer, { date: s.dateLongue })}
                avertissement={t.seuils.supprimerAvertissement}
                bouton={t.seuils.supprimerBouton}
              />
            </li>
          ))}
        </ul>
      ) : null}
      {autres.length > 0 ? (
        <>
          <h3>{t.autres.titre}</h3>
          <p>{t.autres.intro}</p>
          <ul className="liste-gestion">
            {autres.map((mesure) => (
              <li key={mesure.id}>
                <p>{mesure.ligne}</p>
                <VoletDeGeste
                  envoyer={supprimer}
                  enCours={enCours}
                  champs={{ id: mesure.id }}
                  titre={mesure.supprimer}
                  avertissement={t.autres.supprimerAvertissement}
                  bouton={t.seuils.supprimerBouton}
                />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}
