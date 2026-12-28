'use client';

import { useActionState, type ReactNode } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { VoletDeGeste } from '@/components/ui/GesteConfirme';
import type { EtatForm } from '@/lib/actions/formulaire';
import { enregistrerMesEssais, enregistrerMonTest30, supprimerMonTest } from '@/lib/actions/zones';
import { formaterEntier } from '@/lib/domain/formats';
import { remplir } from '@/lib/i18n/remplir';
import { textesZones } from '@/lib/i18n/textes/zones';
import { CONTEXTE_MAX } from '@/lib/performance-lab/essais';

export interface TestAffiche {
  id: string;
  /** Texte du test, dans la langue de la page. */
  ligne: string;
  /** Pourquoi il ne donne aucune limite ; null s'il en donne une. */
  refus: string | null;
  supprimer: string;
}

/** Distances de l'étude de référence, du plus long au plus court : l'ordre dans lequel on les court. */
const DISTANCES_EXEMPLE = [3600, 2400, 1200] as const;

/** Protocole puis saisie, repliés. La réponse du serveur ouvre le volet : sans JavaScript, elle y serait cachée. */
function Volet({
  titre,
  protocole,
  etat,
  children,
}: {
  titre: string;
  protocole: string;
  etat: EtatForm;
  children: ReactNode;
}) {
  return (
    <details className="signalement" open={etat.message !== undefined}>
      <summary>{titre}</summary>
      <p>{protocole}</p>
      {children}
    </details>
  );
}

function FormulaireTest30({ bornes }: { bornes: { min: string; max: string } }) {
  const t = textesZones[useLangue()].terrain;
  const { cadre, id, v, e } = useFormulaire(enregistrerMonTest30, { date: '', distanceKm: '', conditions: '' });
  return (
    <Volet titre={t.test30} protocole={t.protocole30} etat={cadre.etat}>
      <Cadre cadre={cadre} libelle={t.enregistrer30}>
        <ChampTexte id={`${id}-date`} nom="date" type="date" label={t.date} defaut={v.date} erreur={e.date} />
        <ChampTexte
          id={`${id}-distance`}
          nom="distanceKm"
          label={t.distance30}
          indice={remplir(t.distance30Indice, bornes)}
          inputMode="decimal"
          maxLength={6}
          autoComplete="off"
          defaut={v.distanceKm}
          erreur={e.distanceKm}
        />
        <Conditions id={id} defaut={v.conditions} />
      </Cadre>
    </Volet>
  );
}

function Conditions({ id, defaut }: { id: string; defaut: string }) {
  const t = textesZones[useLangue()].terrain;
  return (
    <ChampTexte
      id={`${id}-conditions`}
      nom="conditions"
      label={t.conditions}
      maxLength={CONTEXTE_MAX}
      autoComplete="off"
      defaut={defaut}
    />
  );
}

function FormulaireEssais() {
  const langue = useLangue();
  const t = textesZones[langue].terrain;
  const { cadre, id, v, e } = useFormulaire<Record<string, string>>(enregistrerMesEssais, {});
  return (
    <Volet titre={t.essais} protocole={t.protocoleEssais} etat={cadre.etat}>
      <Cadre cadre={cadre} libelle={t.enregistrerEssais}>
        <ChampTexte id={`${id}-date`} nom="date" type="date" label={t.date} defaut={v.date} erreur={e.date} />
        {DISTANCES_EXEMPLE.map((exemple, i) => {
          const n = i + 1;
          return (
            <div className="champs-cote-a-cote" key={n}>
              <ChampTexte
                id={`${id}-distance${n}`}
                nom={`distance${n}`}
                label={remplir(t.distanceEssai, { n })}
                indice={remplir(t.distanceEssaiIndice, { exemple: formaterEntier(exemple, langue) })}
                inputMode="numeric"
                maxLength={6}
                autoComplete="off"
                defaut={v[`distance${n}`]}
                erreur={e[`distance${n}`]}
              />
              <ChampTexte
                id={`${id}-duree${n}`}
                nom={`duree${n}`}
                label={remplir(t.dureeEssai, { n })}
                indice={t.dureeEssaiIndice}
                maxLength={8}
                autoComplete="off"
                defaut={v[`duree${n}`]}
                erreur={e[`duree${n}`]}
              />
            </div>
          );
        })}
        <Conditions id={id} defaut={v.conditions ?? ''} />
      </Cadre>
    </Volet>
  );
}

/** Le message d'une suppression vit ici : la ligne qui portait le geste a disparu. */
export function TestsTerrain({ tests, bornes }: { tests: TestAffiche[]; bornes: { min: string; max: string } }) {
  const t = textesZones[useLangue()];
  const [etat, supprimer, enCours] = useActionState(supprimerMonTest, {});
  return (
    <>
      <FormulaireTest30 bornes={bornes} />
      <FormulaireEssais />
      <MessageForm etat={etat} id="tests-terrain-message" />
      <h3>{t.terrain.gardes}</h3>
      {tests.length === 0 ? <p>{t.terrain.aucun}</p> : <p className="small">{t.terrain.erreur}</p>}
      {tests.length > 0 ? (
        <ul className="liste-gestion">
          {tests.map((test) => (
            <li key={test.id}>
              <p>{test.ligne}</p>
              {test.refus ? <p className="small">{test.refus}</p> : null}
              <VoletDeGeste
                envoyer={supprimer}
                enCours={enCours}
                champs={{ id: test.id }}
                titre={test.supprimer}
                avertissement={t.terrain.supprimerAvertissement}
                bouton={t.seuils.supprimerBouton}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
